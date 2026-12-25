import "@/styles/dictation.css";

import { AnimatePresence } from "motion/react";
import { flushSync } from "react-dom";

import type { AiKey } from "@/lib/ai-run";
import {
  type DictationContext,
  useVoiceInput,
} from "@/features/editors/use-voice-input";
import { MicButton } from "@/features/editors/MicButton";
import { VoiceInput } from "@/features/editors/VoiceInput";
import type { DictationMode } from "@/lib/dictation-mode";

export type Dictation = ReturnType<typeof useVoiceInput>;

const NO_CONTEXT: DictationContext = { messages: [], draft: "" };

/**
 * Speech to text for the small AI features (Ask AI, the Mermaid AI bar, the
 * prompt form), on the same key they run on: {@link useVoiceInput} with the
 * provider and key taken from `aiKey`. Whisper writes what it heard, on the
 * device; in Enhanced mode ({@link MicButton}'s menu) the provider's default
 * model (`openrouter/free`, Gemini's flash model) rewrites it. Unavailable
 * without a key.
 *
 * @param options.aiKey - The feature's key (`useAiKey` / `useAiSetup`).
 * @param options.getContext - What is already written, for the rewrite.
 * @param options.onText - The finished text; `needsCheck` when the rewrite
 *   failed and the words are only as recognized.
 */
export function useDictation({
  aiKey,
  getContext,
  onText,
}: {
  aiKey: AiKey | null | undefined;
  getContext?: () => DictationContext;
  onText: (text: string, needsCheck: boolean) => void;
}): Dictation {
  return useVoiceInput({
    provider: aiKey?.provider ?? "gemini",
    apiKey: aiKey?.key,
    getContext: getContext ?? (() => NO_CONTEXT),
    onText,
  });
}

/**
 * The microphone that starts a dictation, as a {@link MicButton} with its
 * Normal / Enhanced mode menu. Renders nothing without a key or while a
 * dictation runs (the {@link DictationOverlay} has the controls then).
 *
 * @param props.voice - From {@link useDictation}.
 * @param props.testId - Prefix for the test ids (`<testId>-button`,
 *   `<testId>-mode-button`, …).
 * @param props.disabled - E.g. while a reply streams.
 * @param props.label - What a press does, for the name and tooltip.
 * @param props.onModeChange - After a mode was picked.
 */
export function DictateButton({
  voice,
  testId,
  disabled = false,
  label = "Dictate in English",
  onModeChange,
}: {
  voice: Dictation;
  testId: string;
  disabled?: boolean;
  label?: string;
  onModeChange?: (mode: DictationMode) => void;
}) {
  if (!voice.available || voice.status) return null;
  return (
    <MicButton
      testId={testId}
      label={label}
      needsModel={voice.needsModel}
      disabled={disabled}
      onPress={() => void voice.start()}
      onModeChange={onModeChange}
    />
  );
}

/**
 * The recording line ({@link VoiceInput}) laid over an input while a
 * dictation runs. The parent places it (`className`, usually absolute over
 * a relative box) and gets focus back through `onCancel`.
 *
 * @param props.voice - From {@link useDictation}.
 * @param props.className - Places the line over the input.
 * @param props.onCancel - After the dictation was thrown away.
 */
export function DictationOverlay({
  voice,
  className,
  onCancel,
}: {
  voice: Dictation;
  className?: string;
  onCancel?: () => void;
}) {
  return (
    <AnimatePresence>
      {voice.status ? (
        <VoiceInput
          key="voice"
          className={className}
          compact
          stream={voice.stream}
          transcribing={voice.status !== "recording"}
          onCancel={() => {
            flushSync(voice.cancel);
            onCancel?.();
          }}
          onDone={voice.finish}
        />
      ) : null}
    </AnimatePresence>
  );
}

/**
 * A dictation's error (no microphone, nothing heard, rewrite failed).
 *
 * CSS block: `dictation-error` (`src/styles/dictation.css`).
 */
export function DictationError({
  voice,
  testId,
}: {
  voice: Dictation;
  testId: string;
}) {
  if (!voice.error) return null;
  return (
    <p role="alert" className="dictation-error" data-testid={testId}>
      {voice.error}
    </p>
  );
}

/** Whether a key event comes from inside a running dictation's line. */
export function isFromDictation(event: Event) {
  const target = event.target;
  return target instanceof Element && Boolean(target.closest(".voice-input"));
}

/** Text joined to what is already in a box, on a new paragraph. */
export function appendSpoken(current: string, spoken: string) {
  const typed = current.trimEnd();
  return typed ? `${typed}\n\n${spoken}` : spoken;
}

export type { DictationContext };
