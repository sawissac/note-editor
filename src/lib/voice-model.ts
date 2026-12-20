import * as React from "react";

import {
  VOICE_MODEL_CACHE,
  VOICE_MODEL_ID,
  VOICE_SAMPLE_RATE,
  type VoiceModelRequest,
  type VoiceModelResponse,
} from "@/lib/voice-model-protocol";
import VoiceModelWorker from "@/lib/voice-model-worker?worker";

/**
 * Speech to text on the device. Records the microphone, then Whisper small
 * (English, through Transformers.js in `@/lib/voice-model-worker`) writes
 * the words. Nothing is sent anywhere except the one-time download of the
 * model (~249 MB) and the ONNX runtime from Hugging Face and jsDelivr; both
 * stay in the Cache API after that.
 *
 * The model loads on the first dictation of a session, or ahead of it with
 * {@link loadVoiceModel}. {@link useVoiceModel} gives its download state to
 * the status bar.
 */

export type VoiceModelState =
  | { phase: "idle" }
  /** `progress` is 0–1 over the model files, null until sizes are known. */
  | { phase: "loading"; progress: number | null }
  | { phase: "ready" }
  | { phase: "error"; message: string };

let state: VoiceModelState = { phase: "idle" };
const listeners = new Set<() => void>();

function setState(next: VoiceModelState) {
  state = next;
  for (const fn of listeners) fn();
}

/** The model's load state, for the status bar. */
export function useVoiceModel() {
  return React.useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

type Settle<T> = {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
};

let worker: Worker | null = null;
/** The running (or finished) load; null before one and after a failure. */
let loading: Promise<void> | null = null;
let settleLoad: Settle<void> | null = null;
const transcriptions = new Map<number, Settle<string>>();
let nextId = 0;

function failLoad(message: string) {
  loading = null;
  setState({ phase: "error", message });
  settleLoad?.reject(new Error(`Couldn't load the voice model: ${message}`));
  settleLoad = null;
}

/** Ends the worker and fails whatever waited on it. */
function stopWorker(error: Error) {
  worker?.terminate();
  worker = null;
  loading = null;
  settleLoad?.reject(error);
  settleLoad = null;
  for (const job of transcriptions.values()) job.reject(error);
  transcriptions.clear();
}

function connect() {
  if (worker) return worker;
  const next = new VoiceModelWorker();
  next.onmessage = ({ data }: MessageEvent<VoiceModelResponse>) => {
    switch (data.type) {
      case "progress":
        setState({
          phase: "loading",
          progress: data.total ? Math.min(data.loaded / data.total, 1) : null,
        });
        break;
      case "ready":
        setState({ phase: "ready" });
        settleLoad?.resolve();
        settleLoad = null;
        break;
      case "load-error":
        failLoad(data.message);
        break;
      case "text":
      case "transcribe-error": {
        const job = transcriptions.get(data.id);
        transcriptions.delete(data.id);
        if (data.type === "text") job?.resolve(data.text);
        else job?.reject(new Error(`Transcription failed: ${data.message}`));
        break;
      }
    }
  };
  next.onerror = (event) => {
    const message = event.message || "The voice model stopped.";
    setState({ phase: "error", message });
    stopWorker(new Error(message));
  };
  worker = next;
  return next;
}

// Audio is copied, not transferred: a decoded channel's buffer belongs to its
// AudioBuffer.
const send = (message: VoiceModelRequest) => connect().postMessage(message);

/**
 * Downloads (first time) or opens (from the cache) the model. Settles when
 * it can transcribe; a failed load can be tried again.
 */
export function loadVoiceModel(): Promise<void> {
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      settleLoad = { resolve, reject };
    });
    // Callers may start a load without waiting for it.
    loading.catch(() => undefined);
    setState({ phase: "loading", progress: null });
    send({ type: "load" });
  }
  return loading;
}

/** Whether the model's files are in the cache (downloaded before). */
async function isVoiceModelCached() {
  if (!("caches" in self) || !(await caches.has(VOICE_MODEL_CACHE))) {
    return false;
  }
  const cache = await caches.open(VOICE_MODEL_CACHE);
  const ours = `/${VOICE_MODEL_ID}/`;
  const files = (await cache.keys()).filter((request) =>
    new URL(request.url).pathname.includes(ours),
  );
  // Config, tokenizer and the two ONNX files at least.
  return files.some((request) =>
    new URL(request.url).pathname.endsWith(".onnx"),
  );
}

/**
 * Loads the model ahead of the first press, but only from the cache: never
 * starts a download the user didn't ask for.
 */
export async function preloadCachedVoiceModel() {
  if (state.phase !== "idle") return;
  if (await isVoiceModelCached().catch(() => false)) {
    if (state.phase === "idle") void loadVoiceModel();
  }
}

/**
 * The transcription running now; the next one waits for it. Whisper runs one
 * at a time (a chat dictation and an `.audio` transcript can overlap).
 */
let queue: Promise<unknown> = Promise.resolve();

/** The words in `audio` (mono, 16 kHz), loading the model first if needed. */
export function transcribeSpeech(audio: Float32Array) {
  const run = queue.then(async () => {
    await loadVoiceModel();
    const id = ++nextId;
    return new Promise<string>((resolve, reject) => {
      transcriptions.set(id, { resolve, reject });
      send({ type: "transcribe", id, audio });
    });
  });
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Throws the cached model away and downloads it again, e.g. when a broken
 * download keeps failing. A dictation waiting on the model fails.
 */
export async function redownloadVoiceModel() {
  stopWorker(
    new Error("The voice model is downloading again. Try once it's done."),
  );
  setState({ phase: "loading", progress: null });
  if ("caches" in self) {
    await caches.delete(VOICE_MODEL_CACHE).catch(() => false);
  }
  return loadVoiceModel();
}

/* ---- Recording ------------------------------------------------------- */

/** One recording of the microphone, until stopped. */
export type SpeechRecording = {
  /** What was recorded, once stopped. Rejects on {@link discard}. */
  audio: Promise<Blob>;
  stop: () => void;
  /** Stops and throws the recording away. */
  discard: () => void;
};

/** Throws, with a message for the user, where recording can't work. */
export function assertRecordingAvailable() {
  if (
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === "undefined"
  ) {
    throw new Error("This browser can't record from the microphone.");
  }
}

/** Records `stream` until stopped. The caller stops its tracks. */
export function recordSpeech(stream: MediaStream): SpeechRecording {
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  let settle!: Settle<Blob>;
  const audio = new Promise<Blob>((resolve, reject) => {
    settle = { resolve, reject };
  });
  audio.catch(() => undefined);
  let discarded = false;

  recorder.ondataavailable = ({ data }) => {
    if (data.size) chunks.push(data);
  };
  recorder.onstop = () => {
    if (!discarded)
      settle.resolve(new Blob(chunks, { type: recorder.mimeType }));
  };
  recorder.onerror = () => settle.reject(new Error("Recording failed."));
  recorder.start();

  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  return {
    audio,
    stop,
    discard: () => {
      discarded = true;
      stop();
      settle.reject(new DOMException("Discarded", "AbortError"));
    },
  };
}

/** A recording as Whisper takes it: mono samples at 16 kHz. */
export async function decodeSpeech(blob: Blob) {
  // An offline context decodes and resamples without opening an output.
  const context = new OfflineAudioContext(1, 1, VOICE_SAMPLE_RATE);
  const buffer = await context
    .decodeAudioData(await blob.arrayBuffer())
    .catch(() => {
      throw new Error(
        blob.size
          ? "Couldn't read the recording. Try again."
          : "No speech was heard. Try again.",
      );
    });
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0);
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) {
      mono[i] += channel[i] / buffer.numberOfChannels;
    }
  }
  return mono;
}

/**
 * A decoded sound as Whisper takes it: folded to mono and resampled to
 * 16 kHz (an `.audio` clip's source, already decoded at its own rate).
 */
export async function speechFromBuffer(buffer: AudioBuffer) {
  const length = Math.max(1, Math.ceil(buffer.duration * VOICE_SAMPLE_RATE));
  // One output channel: Web Audio averages the channels into it.
  const context = new OfflineAudioContext(1, length, VOICE_SAMPLE_RATE);
  const node = context.createBufferSource();
  node.buffer = buffer;
  node.connect(context.destination);
  node.start();
  return (await context.startRendering()).getChannelData(0);
}

/** Seconds of audio in Whisper's input. */
export const speechSeconds = (audio: Float32Array) =>
  audio.length / VOICE_SAMPLE_RATE;
