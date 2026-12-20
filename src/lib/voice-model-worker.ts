import {
  type AutomaticSpeechRecognitionPipeline,
  env,
  pipeline,
} from "@huggingface/transformers";

import {
  VOICE_MODEL_CACHE,
  VOICE_MODEL_ID,
  type VoiceModelRequest,
  type VoiceModelResponse,
} from "@/lib/voice-model-protocol";

/**
 * Speech to text on the device: Whisper small (English) through
 * Transformers.js, off the main thread. The model (~249 MB, 8-bit) and the
 * ONNX runtime's WASM come down once and stay in the Cache API under
 * {@link VOICE_MODEL_CACHE}. `@/lib/voice-model` drives this worker.
 */

env.allowLocalModels = false;
env.useBrowserCache = true;
env.cacheKey = VOICE_MODEL_CACHE;

const post = (message: VoiceModelResponse) => self.postMessage(message);
const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

let loading: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

/**
 * Drops the files of models this app no longer uses (the smaller Whisper
 * models used before), so an old download doesn't sit in the browser.
 */
async function pruneOtherModels() {
  if (!("caches" in self)) return;
  const cache = await caches.open(VOICE_MODEL_CACHE);
  const ours = `/${VOICE_MODEL_ID}/`;
  for (const request of await cache.keys()) {
    const { hostname, pathname } = new URL(request.url);
    if (hostname.endsWith("huggingface.co") && !pathname.includes(ours)) {
      await cache.delete(request);
    }
  }
}

function load() {
  if (!loading) void pruneOtherModels().catch(() => undefined);
  loading ??= pipeline("automatic-speech-recognition", VOICE_MODEL_ID, {
    device: "wasm",
    dtype: "q8",
    progress_callback: (info) => {
      if (info.status === "progress_total") {
        post({ type: "progress", loaded: info.loaded, total: info.total });
      }
    },
  }).then(
    (asr) => {
      post({ type: "ready" });
      return asr;
    },
    (error: unknown) => {
      loading = null;
      post({ type: "load-error", message: messageOf(error) });
      throw error;
    },
  );
  return loading;
}

/** Whisper's notes for sound that isn't speech: `[BLANK_AUDIO]`, `(music)`. */
const NOT_SPEECH = /\[[^\]]*\]|\([^)]*\)/g;

self.onmessage = async ({ data }: MessageEvent<VoiceModelRequest>) => {
  if (data.type === "load") {
    void load().catch(() => undefined);
    return;
  }
  try {
    const asr = await load();
    const output = await asr(data.audio, {
      // Longer than Whisper's 30 s window: slide over it in overlapping parts.
      chunk_length_s: 30,
      stride_length_s: 5,
      // Noisy audio can send Whisper into a loop ("you're my son, you're my
      // son, …") until the token limit; no 4-word run may repeat.
      no_repeat_ngram_size: 4,
    });
    const text = (Array.isArray(output) ? output[0] : output).text;
    post({
      type: "text",
      id: data.id,
      text: text.replace(NOT_SPEECH, " ").replace(/\s+/g, " ").trim(),
    });
  } catch (error) {
    post({ type: "transcribe-error", id: data.id, message: messageOf(error) });
  }
};
