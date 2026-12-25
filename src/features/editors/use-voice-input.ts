import * as React from "react";
import { flushSync } from "react-dom";

import { runAi } from "@/lib/ai-run";
import {
  type ChatMessage,
  type ChatProvider,
  providerInfo,
} from "@/lib/chat-doc";
import { getDictationMode } from "@/lib/dictation-mode";
import {
  assertRecordingAvailable,
  decodeSpeech,
  loadVoiceModel,
  preloadCachedVoiceModel,
  recordSpeech,
  speechSeconds,
  type SpeechRecording,
  transcribeSpeech,
  useVoiceModel,
} from "@/lib/voice-model";
import { dictationPrompt } from "@/system-prompts";

/**
 * `transcribing`: Whisper is writing the words (and may still be loading).
 * `rewriting`: the AI is turning them into the message that was meant.
 */
export type VoiceStatus = "recording" | "transcribing" | "rewriting";

/**
 * The rewrite gives up after this long and the words are used as heard:
 * free OpenRouter models can sit in a queue.
 */
const REWRITE_TIMEOUT_MS = 20_000;
/** A failed or timed-out rewrite is tried again this many times. */
export const REWRITE_RETRIES = 2;
/** Pause before each retry. */
const RETRY_PAUSE_MS = 1_000;

/** Waits `ms`, or rejects at once when `signal` aborts. */
function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** One press of the microphone, from asking for it to the finished text. */
type Run = {
  abort: AbortController;
  stream?: MediaStream;
  recording?: SpeechRecording;
};

/** Shorter than this, a recording is a slip of the finger, not speech. */
const MIN_SPEECH_SECONDS = 0.3;

function stopTracks(stream: MediaStream | undefined) {
  stream?.getTracks().forEach((track) => track.stop());
}

function messageOf(error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Allow the microphone for this site to dictate.";
  }
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "No microphone was found.";
  }
  return error instanceof Error ? error.message : "Dictation failed.";
}

/** What the dictation is about, to tell misheard words from meant ones. */
export type DictationContext = {
  messages: readonly ChatMessage[];
  /** Already in the message box. */
  draft: string;
};

const CONTEXT_MESSAGES = 4;
const CONTEXT_CHARS = 800;

function contextBlocks({ messages, draft }: DictationContext) {
  const recent = messages
    .filter((m) => !m.error && m.content.trim())
    .slice(-CONTEXT_MESSAGES)
    .map(
      (m) =>
        `${m.role === "user" ? "User" : "Assistant"}: ${m.content.trim().slice(0, CONTEXT_CHARS)}`,
    );
  return [
    ...(recent.length
      ? [`<conversation>\n${recent.join("\n\n")}\n</conversation>`]
      : []),
    ...(draft.trim()
      ? [`<draft>\n${draft.trim().slice(-CONTEXT_CHARS)}\n</draft>`]
      : []),
  ];
}

/** The message the speaker meant, rewritten from what was recognized. */
async function rewrite(
  raw: string,
  context: DictationContext,
  provider: ChatProvider,
  apiKey: string,
  signal: AbortSignal,
) {
  const text = await runAi({
    key: { provider, key: apiKey, name: "" },
    // Always the provider's default (`openrouter/free`, `gemini-2.5-flash`),
    // whatever model the chat or feature uses.
    model: providerInfo(provider).defaultModel,
    system: await dictationPrompt(),
    turns: [
      ...contextBlocks(context),
      `<dictation>\n${raw}\n</dictation>`,
    ].join("\n\n"),
    // OpenRouter only: think first. Gemini's flash model thinks on its own.
    ...(provider === "openrouter" ? { reasoning: "medium" as const } : {}),
    signal,
  });
  return text.replace(/<\/?dictation>/g, "").trim();
}

/**
 * English dictation on the chat's (or feature's) own key, the same way for
 * both providers: the microphone is recorded, Whisper small writes the words
 * on the device (`@/lib/voice-model`, Transformers.js), then — in the
 * `enhanced` dictation mode (`@/lib/dictation-mode`) — the provider's
 * default model (`openrouter/free`, or Gemini's flash model) works out what
 * was meant and rewrites them. In `normal` mode Whisper's words are used
 * as they are. No audio leaves the device. The first
 * dictation downloads the model (~249 MB, once; the status bar shows it).
 * If the rewrite fails, the words are used as they were recognized and
 * `error` says so.
 *
 * Changing the provider or key, or leaving the chat, throws a running
 * dictation away and frees the microphone.
 *
 * @param options.apiKey - The chosen key; without one `available` is false.
 *   `available` is also false while the model downloads, so no microphone
 *   button shows until it can be used.
 * @param options.getContext - Read when the words are in, for the rewrite.
 * @param options.onText - Called with the finished text, after `status` is
 *   back to null, so the message box can take focus again. `needsCheck` is
 *   true when the rewrite failed and the words are only as recognized.
 */
export function useVoiceInput({
  provider,
  apiKey,
  getContext,
  onText,
}: {
  provider: ChatProvider;
  apiKey: string | undefined;
  getContext: () => DictationContext;
  onText: (text: string, needsCheck: boolean) => void;
}) {
  const [status, setStatus] = React.useState<VoiceStatus | null>(null);
  /** What the voice line draws; null where it can't be had (see `start`). */
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  /** Whisper's own words, before the rewrite; for debugging. */
  const [heard, setHeard] = React.useState<string | null>(null);
  /** Which retry of the rewrite is running; 0 on the first try. */
  const [retry, setRetry] = React.useState(0);
  const runRef = React.useRef<Run | null>(null);
  const model = useVoiceModel();
  // A dictation outlives the render it began in; it ends with the newest.
  const latestRef = React.useRef({ getContext, onText });
  latestRef.current = { getContext, onText };

  const cancel = React.useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    runRef.current = null;
    run.abort.abort();
    run.recording?.discard();
    stopTracks(run.stream);
    setStatus(null);
  }, []);

  React.useEffect(
    () => () => {
      cancel();
      setError(null);
    },
    [provider, apiKey, cancel],
  );

  const start = async () => {
    if (!apiKey || runRef.current) return;
    // The microphone only opens once the model can transcribe. Until then a
    // press downloads it (the status bar shows it, the button hides), and
    // the user presses again when it is back.
    if (model.phase !== "ready") {
      setError(null);
      void loadVoiceModel();
      return;
    }
    const run: Run = { abort: new AbortController() };
    runRef.current = run;
    const { signal } = run.abort;
    setError(null);
    setHeard(null);
    setRetry(0);
    try {
      // Before asking for the microphone: no prompt where dictation can't work.
      assertRecordingAvailable();
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      // Cancelled while the browser asked for permission.
      if (signal.aborted) {
        stopTracks(opened);
        return;
      }
      run.stream = opened;
      run.recording = recordSpeech(opened);
      setStream(opened);
      setStatus("recording");

      const audio = await decodeSpeech(await run.recording.audio);
      if (signal.aborted) return;
      if (speechSeconds(audio) < MIN_SPEECH_SECONDS) {
        throw new Error("No speech was heard. Try again.");
      }
      let text = await transcribeSpeech(audio);
      if (signal.aborted) return;
      console.debug("[dictation] Whisper heard:", text);
      setHeard(text);
      if (!text.trim()) throw new Error("No speech was heard. Try again.");
      // Normal mode: Whisper's words as they are, no AI. Read now, so a
      // switch made while recording still counts.
      const enhance = getDictationMode() === "enhanced";
      if (enhance) setStatus("rewriting");
      let problem: string | null = null;
      for (let attempt = 0; enhance && attempt <= REWRITE_RETRIES; attempt++) {
        if (attempt) {
          setRetry(attempt);
          await pause(RETRY_PAUSE_MS, signal);
        }
        try {
          text = await rewrite(
            text,
            latestRef.current.getContext(),
            provider,
            apiKey,
            AbortSignal.any([signal, AbortSignal.timeout(REWRITE_TIMEOUT_MS)]),
          );
          problem = null;
          break;
        } catch (cause) {
          if (signal.aborted) return;
          const timedOut =
            cause instanceof DOMException && cause.name === "TimeoutError";
          console.debug(
            `[dictation] rewrite attempt ${attempt + 1} failed:`,
            cause,
          );
          problem = `Not rewritten after ${REWRITE_RETRIES + 1} tries, check the text: ${timedOut ? "the AI took too long." : messageOf(cause)}`;
        }
      }
      if (signal.aborted) return;
      runRef.current = null;
      flushSync(() => {
        setStatus(null);
        setError(problem);
      });
      latestRef.current.onText(text, problem !== null);
    } catch (cause) {
      if (signal.aborted) return;
      runRef.current = null;
      setStatus(null);
      setError(messageOf(cause));
    } finally {
      stopTracks(run.stream);
    }
  };

  /** Stops listening; the text follows through `onText`. */
  const finish = () => {
    const run = runRef.current;
    if (!run?.recording) return;
    setStatus("transcribing");
    run.recording.stop();
    stopTracks(run.stream);
  };

  // Downloaded before: open it from the cache now, so the microphone is
  // ready to record on the first press.
  React.useEffect(() => {
    if (apiKey) void preloadCachedVoiceModel();
  }, [apiKey]);

  return {
    // No microphone while the model downloads: the status bar shows it.
    available: Boolean(apiKey) && model.phase !== "loading",
    /** The model isn't loaded: a press downloads it instead of recording. */
    needsModel: model.phase !== "ready",
    status,
    stream,
    error,
    heard,
    retry,
    start,
    finish,
    cancel,
  };
}
