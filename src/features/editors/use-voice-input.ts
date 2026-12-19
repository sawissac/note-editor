import * as React from "react";
import { flushSync } from "react-dom";

import { runAi } from "@/lib/ai-run";
import {
  deferred,
  dictateInBrowser,
  type Dictation,
} from "@/lib/browser-speech";
import { type ChatMessage, type ChatProvider, providerInfo } from "@/lib/chat-doc";
import { transcribeWithGemini } from "@/lib/gemini-transcribe";
import { dictationPrompt } from "@/system-prompts";

export type VoiceStatus = "recording" | "transcribing";

/** One press of the microphone, from asking for it to the finished text. */
type Run = {
  abort: AbortController;
  stream?: MediaStream;
  dictation?: Dictation;
};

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

/** Records `stream`; Gemini turns the recording into text once stopped. */
function dictateWithGemini(
  stream: MediaStream,
  options: { apiKey: string; model: string },
  onStopped: () => void,
): Dictation {
  const type = ["audio/webm;codecs=opus", "audio/mp4"].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : {});
  const chunks: BlobPart[] = [];
  const { promise, resolve, reject } = deferred<string>();
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.onerror = () => reject(new Error("The recording could not be read."));
  // Also when the recorder stops by itself (microphone unplugged).
  recorder.onstop = () => {
    onStopped();
    const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
    transcribeWithGemini({ ...options, audio }).then(resolve, reject);
  };
  recorder.start();
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  return {
    text: promise,
    stop,
    discard: () => {
      recorder.onstop = null;
      stop();
      reject(new DOMException("Discarded", "AbortError"));
    },
  };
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
  apiKey: string,
  signal: AbortSignal,
) {
  const text = await runAi({
    key: { provider: "openrouter", key: apiKey, name: "" },
    // Always auto, whatever the chat's model: OpenRouter picks one that fits.
    model: providerInfo("openrouter").defaultModel,
    system: await dictationPrompt(),
    turns: [
      ...contextBlocks(context),
      `<dictation>\n${raw}\n</dictation>`,
    ].join("\n\n"),
    reasoning: "medium",
    signal,
  });
  return text.replace(/<\/?dictation>/g, "").trim();
}

/**
 * English dictation for the chat's message box, on the chat's own key. With Gemini
 * the recording itself is transcribed; with OpenRouter the browser's speech
 * recognition writes the words and `openrouter/auto` works out what was meant
 * and rewrites them (if that fails, the words are used as they were
 * recognized and `error` says so).
 *
 * Changing the provider or key, or leaving the chat, throws a running
 * dictation away and frees the microphone.
 *
 * @param options.apiKey - The chosen key; without one `available` is false.
 * @param options.model - The chat's model, which transcribes for Gemini.
 * @param options.getContext - Read when the words are in, for the rewrite.
 * @param options.onText - Called with the finished text, after `status` is
 *   back to null, so the message box can take focus again.
 */
export function useVoiceInput({
  provider,
  apiKey,
  model,
  getContext,
  onText,
}: {
  provider: ChatProvider;
  apiKey: string | undefined;
  model: string;
  getContext: () => DictationContext;
  onText: (text: string) => void;
}) {
  const [status, setStatus] = React.useState<VoiceStatus | null>(null);
  /** What the voice line draws; null where it can't be had (see `start`). */
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const runRef = React.useRef<Run | null>(null);

  const cancel = React.useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    runRef.current = null;
    run.abort.abort();
    run.dictation?.discard();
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
    const run: Run = { abort: new AbortController() };
    runRef.current = run;
    const { signal } = run.abort;
    const isGemini = provider === "gemini";
    setError(null);
    try {
      // Phones give the microphone to one user at a time, and the browser's
      // recognizer needs it, so there the voice line stays flat.
      const shared = !window.matchMedia("(pointer: coarse)").matches;
      if (isGemini || shared) {
        if (
          !navigator.mediaDevices?.getUserMedia ||
          (isGemini && !window.MediaRecorder)
        ) {
          throw new Error("Audio recording is not supported in this browser.");
        }
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        // Cancelled while the browser asked for permission.
        if (signal.aborted) {
          stopTracks(opened);
          return;
        }
        run.stream = opened;
      }
      run.dictation =
        isGemini && run.stream
          ? dictateWithGemini(run.stream, { apiKey, model }, () => {
              stopTracks(run.stream);
              setStatus("transcribing");
            })
          : dictateInBrowser();
      setStream(run.stream ?? null);
      setStatus("recording");

      let text = await run.dictation.text;
      let problem: string | null = null;
      if (!text.trim()) throw new Error("No speech was heard. Try again.");
      if (!isGemini) {
        try {
          text = await rewrite(text, getContext(), apiKey, signal);
        } catch (cause) {
          problem = `Not rewritten, check the text: ${messageOf(cause)}`;
        }
      }
      if (signal.aborted) return;
      runRef.current = null;
      flushSync(() => {
        setStatus(null);
        setError(problem);
      });
      onText(text);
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
    if (!run?.dictation) return;
    setStatus("transcribing");
    run.dictation.stop();
    // Gemini's recorder still needs the stream until it has stopped.
    if (provider !== "gemini") stopTracks(run.stream);
  };

  return {
    available: Boolean(apiKey),
    status,
    stream,
    error,
    start,
    finish,
    cancel,
  };
}
