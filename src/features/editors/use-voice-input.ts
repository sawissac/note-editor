import * as React from "react";
import { flushSync } from "react-dom";

import { runAi } from "@/lib/ai-run";
import {
  assertSpeechAvailable,
  dictateInBrowser,
  type Dictation,
} from "@/lib/browser-speech";
import {
  type ChatMessage,
  type ChatProvider,
  providerInfo,
} from "@/lib/chat-doc";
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
 * both providers: the browser's speech recognition writes the words, then
 * the provider's default model (`openrouter/free`, or Gemini's flash model)
 * works out what was meant and rewrites them. No audio is sent to the AI.
 * If the rewrite fails, the words are used as they were recognized and
 * `error` says so.
 *
 * Changing the provider or key, or leaving the chat, throws a running
 * dictation away and frees the microphone.
 *
 * @param options.apiKey - The chosen key; without one `available` is false.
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
  const runRef = React.useRef<Run | null>(null);
  // A dictation outlives the render it began in; it ends with the newest.
  const latestRef = React.useRef({ getContext, onText });
  latestRef.current = { getContext, onText };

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
    setError(null);
    try {
      // Before asking for the microphone: no prompt where dictation can't work.
      assertSpeechAvailable();
      // The stream only draws the voice line. Phones give the microphone to
      // one user at a time, and the browser's recognizer needs it, so there
      // the line stays flat.
      const shared = !window.matchMedia("(pointer: coarse)").matches;
      if (shared && navigator.mediaDevices?.getUserMedia) {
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
      run.dictation = dictateInBrowser();
      setStream(run.stream ?? null);
      setStatus("recording");

      let text = await run.dictation.text;
      let problem: string | null = null;
      if (!text.trim()) throw new Error("No speech was heard. Try again.");
      try {
        text = await rewrite(
          text,
          latestRef.current.getContext(),
          provider,
          apiKey,
          signal,
        );
      } catch (cause) {
        problem = `Not rewritten, check the text: ${messageOf(cause)}`;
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
    if (!run?.dictation) return;
    setStatus("transcribing");
    run.dictation.stop();
    stopTracks(run.stream);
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
