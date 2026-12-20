import {
  IconAlertTriangle,
  IconExternalLink,
  IconMarkdown,
  IconRefresh,
  IconSparkles,
  IconSubtitles,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { preloadCachedVoiceModel, useVoiceModel } from "@/lib/voice-model";
import { FileBarSlotProvider } from "@/features/editors/file-bar-slot";
import { MarkdownSkeleton } from "@/features/editors/MarkdownSkeleton";

/** Whisper writing the words, then AI correcting them; null when idle. */
export type TranscriptPhase = "transcribing" | "correcting" | null;

// MDXEditor is heavy; it loads the first time a transcript is shown.
const MarkdownEditor = React.lazy(() =>
  import("@/features/editors/MarkdownEditor").then((m) => ({
    default: m.MarkdownEditor,
  })),
);

/**
 * The `.audio` pane's transcript side panel, on the right of the clips,
 * opened by Transcribe in the file bar. Transcribe runs Whisper (small,
 * English, Transformers.js) over the joined clips on the device, then —
 * when the workspace has a Gemini or OpenRouter key — AI corrects the
 * words (misheard words, punctuation, paragraphs), streaming in here; the
 * result opens in the Markdown editor, where it can be edited further.
 * Selecting text there offers the pane's floating Ask AI (which can replace
 * the selection), and the file bar's Ask AI reads the whole transcript.
 * Save as Markdown writes it into a note next to the file. Rendered by
 * {@link AudioEditor}.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: stateless; the transcript lives in the `.audio` file
 * (`AudioProject.transcript`, with Whisper's own words kept for Correct
 * with AI) and is written to the file as soon as it arrives; edits go up
 * through `onChange` (autosaved, outside the clips' undo). The file opens
 * with the panel showing when it has a transcript. Clear asks once more,
 * inline, before it removes the transcript. The editor is keyed by
 * `editorKey`, so a new transcription remounts it with the new text. The
 * Markdown editor's own toolbar renders inside the panel, not in the file
 * bar (the bar belongs to the audio editor). The first transcription
 * downloads the model (~249 MB, once; the status bar shows it too).
 *
 * Accessibility: a labelled complementary region with a close button;
 * progress is a polite status line; the stale note is a status line too.
 *
 * Test ids: root `audio-transcript-panel`,
 * `audio-transcript-panel-close-button`,
 * `audio-transcript-panel-transcribe-button`,
 * `audio-transcript-panel-again-button`,
 * `audio-transcript-panel-correct-button`,
 * `audio-transcript-panel-clear-button`,
 * `audio-transcript-panel-clear-confirm-button`,
 * `audio-transcript-panel-clear-cancel-button`,
 * `audio-transcript-panel-clear-message`,
 * `audio-transcript-panel-source-message`,
 * `audio-transcript-panel-correction-message`,
 * `audio-transcript-panel-save-button`,
 * `audio-transcript-panel-open-button`,
 * `audio-transcript-panel-status-message`,
 * `audio-transcript-panel-stale-message`,
 * `audio-transcript-panel-silent-message`,
 * `audio-transcript-panel-editor`, `audio-transcript-panel-hint-message`.
 *
 * CSS classes: block `audio-side` and its `__head`, `__title`, `__close`,
 * `__body`, `__intro`, `__intro-text`, `__status`, `__correction`, `__bar`,
 * `__confirm`, `__confirm-text`, `__source`, `__stale`, `__silent`,
 * `__editor`, `__hint` elements (`src/styles/audio-pane.css`).
 *
 * Edge cases:
 * - No clips → Transcribe is off.
 * - The clips changed since the transcript was written → a note offers
 *   Transcribe again (which replaces the text, edits included).
 * - No speech heard → says so instead of an empty editor.
 * - No AI key → the words stay as heard, and a line says how to get them
 *   corrected. A failed correction does the same (the editor shows a
 *   notice in the dock).
 * - Correct with AI and Transcribe again replace the text, edits included.
 *
 * @example
 * ```tsx
 * <AudioTranscriptPanel
 *   markdown={project.transcript?.markdown}
 *   editorKey={1}
 *   phase={null}
 *   correction=""
 *   fixedBy="gemini-2.5-flash"
 *   canCorrect
 *   hasAiKey
 *   stale={false}
 *   canTranscribe
 *   disabled={false}
 *   noteName={undefined}
 *   isDark={false}
 *   onTranscribe={transcribe}
 *   onChange={setMarkdown}
 *   onCorrect={correct}
 *   onClear={clear}
 *   onSave={saveNote}
 *   onOpenNote={openNote}
 *   onClose={() => setOpen(false)}
 * />
 * ```
 */
export function AudioTranscriptPanel({
  markdown,
  editorKey,
  phase,
  correction,
  fixedBy,
  canCorrect,
  hasAiKey,
  stale,
  canTranscribe,
  disabled,
  noteName,
  isDark,
  onTranscribe,
  onChange,
  onCorrect,
  onClear,
  onSave,
  onOpenNote,
  onClose,
}: AudioTranscriptPanelProps) {
  const model = useVoiceModel();
  /** Clear was pressed once: ask before the transcript goes. */
  const [confirmClear, setConfirmClear] = React.useState(false);
  const correctionRef = React.useRef<HTMLPreElement>(null);
  // Keep the newest streamed words in view.
  React.useEffect(() => {
    const box = correctionRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [correction]);
  // Opens a model downloaded before, so Transcribe doesn't wait for it;
  // never starts a download.
  React.useEffect(() => {
    void preloadCachedVoiceModel();
  }, []);

  const status =
    phase === "correcting"
      ? "Correcting the words with AI…"
      : phase !== "transcribing"
        ? null
        : model.phase === "loading"
          ? `Downloading the speech-to-text model${
              model.progress === null
                ? ""
                : ` (${Math.round(model.progress * 100)}%)`
            }… ~249 MB, only the first time.`
          : "Transcribing the audio… Long audio takes a while.";

  return (
    <aside
      className="audio-side"
      aria-label="Transcript"
      data-testid="audio-transcript-panel"
    >
      <div className="audio-side__head">
        <IconSubtitles aria-hidden className="pane-icon" />
        <span className="audio-side__title">Transcript</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="audio-side__close"
          aria-label="Close the transcript"
          title="Close"
          data-testid="audio-transcript-panel-close-button"
          onClick={onClose}
        >
          <IconX aria-hidden />
        </Button>
      </div>

      <div className="audio-side__body">
        {status ? (
          <>
            <p
              className="audio-side__status"
              role="status"
              data-testid="audio-transcript-panel-status-message"
            >
              {status}
            </p>
            {phase === "correcting" && correction ? (
              <pre
                ref={correctionRef}
                className="audio-side__correction"
                aria-hidden
                data-testid="audio-transcript-panel-correction-message"
              >
                {correction}
              </pre>
            ) : null}
          </>
        ) : markdown === undefined ? (
          <div className="audio-side__intro">
            <p className="audio-side__intro-text">
              Turn everything the clips say, in their order, into text you can
              edit, ask AI about and save as a note. It runs on this device.
            </p>
            <Button
              type="button"
              size="sm"
              disabled={!canTranscribe || disabled}
              data-testid="audio-transcript-panel-transcribe-button"
              onClick={onTranscribe}
            >
              <IconSubtitles aria-hidden className="pane-icon" />
              Transcribe
            </Button>
            {model.phase !== "ready" ? (
              <p className="audio-side__intro-text">
                The first time downloads the speech-to-text model (~249 MB).
              </p>
            ) : null}
            <p className="audio-side__intro-text">
              {hasAiKey
                ? "Then AI corrects misheard words, punctuation and paragraphs."
                : "Add a key in a .gemini or .openrouter file to have AI correct the words afterwards."}
            </p>
          </div>
        ) : (
          <>
            <div className="audio-side__bar">
              <Button
                type="button"
                variant="outline"
                size="sm"
                title="Transcribe the clips again (replaces the text)"
                disabled={!canTranscribe || disabled}
                data-testid="audio-transcript-panel-again-button"
                onClick={onTranscribe}
              >
                <IconRefresh aria-hidden className="pane-icon" />
                Transcribe again
              </Button>
              {canCorrect ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title="Have AI correct the words Whisper heard (replaces the text)"
                  disabled={disabled}
                  data-testid="audio-transcript-panel-correct-button"
                  onClick={onCorrect}
                >
                  <IconSparkles aria-hidden className="pane-icon" />
                  {fixedBy ? "Correct again" : "Correct with AI"}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                title={
                  noteName
                    ? `Write this transcript into ${noteName}`
                    : "Save this transcript as a Markdown note next to the audio file"
                }
                disabled={!markdown.trim() || disabled}
                data-testid="audio-transcript-panel-save-button"
                onClick={onSave}
              >
                <IconMarkdown aria-hidden className="pane-icon" />
                {noteName ? "Update note" : "Save as Markdown"}
              </Button>
              {noteName ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Open ${noteName}`}
                  title={`Open ${noteName}`}
                  data-testid="audio-transcript-panel-open-button"
                  onClick={onOpenNote}
                >
                  <IconExternalLink aria-hidden />
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear the transcript"
                title="Clear the transcript"
                aria-expanded={confirmClear}
                disabled={disabled}
                data-testid="audio-transcript-panel-clear-button"
                onClick={() => setConfirmClear(true)}
              >
                <IconTrash aria-hidden />
              </Button>
            </div>
            {confirmClear ? (
              <div
                className="audio-side__confirm"
                role="alertdialog"
                aria-label="Clear the transcript?"
                data-testid="audio-transcript-panel-clear-message"
              >
                <span className="audio-side__confirm-text">
                  Clear the transcript? Your edits are lost; a saved note stays.
                </span>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  autoFocus
                  data-testid="audio-transcript-panel-clear-confirm-button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClear();
                  }}
                >
                  Clear
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="audio-transcript-panel-clear-cancel-button"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : null}
            {markdown.trim() ? (
              <p
                className="audio-side__source"
                data-testid="audio-transcript-panel-source-message"
              >
                {fixedBy
                  ? `Corrected by AI (${fixedBy}). Check names and numbers.`
                  : hasAiKey
                    ? "As Whisper heard it."
                    : "As Whisper heard it. Add a key in a .gemini or .openrouter file to have AI correct it."}
              </p>
            ) : null}
            {stale ? (
              <p
                className="audio-side__stale"
                role="status"
                data-testid="audio-transcript-panel-stale-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                The clips changed since this was transcribed. Transcribe again
                to update it.
              </p>
            ) : null}
            {markdown.trim() ? (
              <div
                className="audio-side__editor"
                data-testid="audio-transcript-panel-editor"
              >
                {/* No file bar slot here: the Markdown toolbar stays in the
                    panel instead of joining the audio editor's file bar. */}
                <FileBarSlotProvider slot={null}>
                  <React.Suspense fallback={<MarkdownSkeleton />}>
                    <MarkdownEditor
                      key={editorKey}
                      markdown={markdown}
                      isDark={isDark}
                      onChange={onChange}
                    />
                  </React.Suspense>
                </FileBarSlotProvider>
              </div>
            ) : (
              <p
                className="audio-side__silent"
                data-testid="audio-transcript-panel-silent-message"
              >
                No speech was heard in the clips.
              </p>
            )}
          </>
        )}
      </div>

      <p
        className="audio-side__hint"
        data-testid="audio-transcript-panel-hint-message"
      >
        English only. Select text to ask AI about it, or use Ask AI in the file
        bar for the whole transcript.
      </p>
    </aside>
  );
}

export type AudioTranscriptPanelProps = {
  /** The transcript; undefined until the clips are first transcribed. */
  markdown: string | undefined;
  /** Changes with each new transcription, to reload the editor. */
  editorKey: number;
  /** Whisper or the AI correction running; null when idle. */
  phase: TranscriptPhase;
  /** The AI's corrected text so far, while `phase` is "correcting". */
  correction: string;
  /** The model that corrected the transcript; undefined: as heard. */
  fixedBy: string | undefined;
  /** A key exists and Whisper's words are kept: Correct with AI works. */
  canCorrect: boolean;
  /** The workspace has a Gemini or OpenRouter key. */
  hasAiKey: boolean;
  /** The clips changed since the transcript was written. */
  stale: boolean;
  /** There are clips to transcribe. */
  canTranscribe: boolean;
  /** Something is loading, exporting or recording: no actions for now. */
  disabled: boolean;
  /** The note the transcript was saved to, while it exists. */
  noteName: string | undefined;
  isDark: boolean;
  /** Transcribe the joined clips (again). */
  onTranscribe: () => void;
  /** The transcript as edited in the Markdown editor. */
  onChange: (markdown: string) => void;
  /** Have AI correct Whisper's words again (replaces the text). */
  onCorrect: () => void;
  /** Remove the transcript from the file. */
  onClear: () => void;
  /** Write the transcript into the Markdown note (made on first save). */
  onSave: () => void;
  /** Open the saved note. */
  onOpenNote: () => void;
  onClose: () => void;
};
