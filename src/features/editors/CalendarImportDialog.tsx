import "@/styles/calendar-import.css";

import {
  IconAlertTriangle,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconSparkles,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileUploadDropzone } from "@/components/ui/file-upload";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type CalendarEvent,
  COLOR_HEX,
  EVENT_COLORS,
  type EventColor,
} from "@/lib/calendar";
import {
  buildCalendarAiPrompt,
  type ImportMode,
  type ImportParseResult,
  parseImportText,
  planImport,
} from "@/lib/calendar-import";
import { cn } from "@/lib/cn";

/** Files the dropzone takes. `.calendar` files carry no MIME type, so the
 * extension list does the matching. */
const IMPORT_ACCEPT = {
  "application/json": [".json", ".calendar"],
  "text/calendar": [".ics"],
};

/** Placeholder for the "What should it make?" field. */
const EXAMPLE_REQUEST = "Public holidays in Thailand for 2027";

/** One-tap starting points for the AI request. */
function quickRequests(year: number) {
  return [
    {
      id: "holidays",
      label: "Public holidays",
      text: `Public holidays in my country for ${year}`,
    },
    {
      id: "school",
      label: "School terms",
      text: `School term dates and breaks for ${year}`,
    },
    {
      id: "observances",
      label: "Observances",
      text: `Religious and cultural observances for ${year}`,
    },
  ];
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Renders the calendar's Import dialog: drop or pick a `.calendar`, `.json`
 * or `.ics` file, or paste its text, then add its events to the calendar or
 * replace every event with them. A "Generate with AI" section builds a
 * copy-ready prompt that asks any AI chat for events in the `.calendar`
 * format (public holidays, school terms, fixtures…), so its reply can be
 * pasted straight back in. Reach for it from {@link CalendarPane}'s file bar;
 * the `.ics` download is the opposite direction.
 *
 * @remarks
 * Status: stable — Type: feature dialog
 *
 * State & behavior: `open` is controlled by the caller. The form state (text,
 * mode, colour, AI request) lives in an inner component that unmounts when
 * the dialog closes, so every opening starts clean. Text is parsed 250ms
 * after the last change by `parseImportText` (ical.js is lazy-loaded for
 * `.ics`); a stale parse never overwrites a newer one. `planImport` gives the
 * final event list and the duplicate count. The calendar is untouched until
 * Import is pressed.
 *
 * Variants:
 * - merge (default) — adds events, skipping ones already in the calendar.
 * - replace — the calendar becomes exactly the imported events; a warning
 *   line names how many current events go.
 *
 * Composition: compacto `Dialog`, `FileUploadDropzone`, `ToggleGroup`,
 * `Collapsible`, `Button`. Requires no provider.
 *
 * Accessibility: Radix dialog (focus trap, Esc closes, title + description
 * wired). Colour swatches are a `radiogroup` of `radio`s. Parse errors are a
 * `role="alert"` line; the status line is `aria-live="polite"`.
 *
 * Test ids: root `calendar-import-dialog`, header `calendar-import-dialog-header`
 * (close X `…-header-close-button`), dropzone `calendar-import-dialog-dropzone`
 * (file input `…-dropzone-input`), `calendar-import-dialog-paste-input`,
 * `calendar-import-dialog-status-message`, `calendar-import-dialog-error-message`,
 * `calendar-import-dialog-mode-merge-button`, `calendar-import-dialog-mode-replace-button`,
 * `calendar-import-dialog-color-file-button`, `calendar-import-dialog-color-<color>-button`,
 * `calendar-import-dialog-ai-trigger`, `calendar-import-dialog-ai-chip-<id>-button`,
 * `calendar-import-dialog-ai-request-input`, `calendar-import-dialog-ai-prompt-output`,
 * `calendar-import-dialog-copy-button`, `calendar-import-dialog-cancel-button`,
 * `calendar-import-dialog-import-button`.
 *
 * CSS classes: block `calendar-import` (body), elements `__section`,
 * `__label`, `__help`, `__paste`, `__status` (`--ready`, `--error`),
 * `__warning`, `__swatches`, `__swatch` (`--selected`), `__file-color`
 * (`--selected`), `__ai`, `__ai-trigger`, `__ai-chevron` (`--open`),
 * `__ai-body`, `__chips`, `__chip`, `__request`, `__prompt`,
 * `__prompt-actions`.
 *
 * Edge cases:
 * - Empty text → no status line, Import disabled.
 * - Every event already present (merge), or nothing parsed → Import disabled.
 * - A rejected file type → error line; the paste box keeps its text.
 * - Clipboard unavailable → the Copy button stays "Copy prompt"; the prompt
 *   box can still be selected by hand.
 *
 * Dependencies: `@/lib/calendar-import`, `@tabler/icons-react`.
 *
 * @example
 * ```tsx
 * <CalendarImportDialog
 *   open={importOpen}
 *   onOpenChange={setImportOpen}
 *   events={doc.events}
 *   onImport={(next) => commit(() => next)}
 * />
 * ```
 */
export function CalendarImportDialog({
  open,
  onOpenChange,
  events,
  onImport,
}: CalendarImportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[min(560px,92vw)]"
        data-testid="calendar-import-dialog"
      >
        <DialogHeader data-testid="calendar-import-dialog-header">
          <DialogTitle>Import events</DialogTitle>
        </DialogHeader>
        <ImportForm
          events={events}
          onImport={(next) => {
            onImport(next);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export type CalendarImportDialogProps = {
  /** Whether the dialog is showing. */
  open: boolean;
  /**
   * Fires when the dialog asks to open or close — Esc, the X, Cancel, a
   * click on the scrim, and `false` right after a successful import.
   * @param open - the requested state
   */
  onOpenChange: (open: boolean) => void;
  /** The calendar's current events: the base for merging and duplicates. */
  events: CalendarEvent[];
  /**
   * Fires once when Import is pressed, before the dialog closes.
   * @param next - the calendar's complete new event list (merged or replaced)
   */
  onImport: (next: CalendarEvent[]) => void;
};

type Parsed = { text: string; result?: ImportParseResult; error?: string };

/** The dialog's body and footer. Mounted only while the dialog is open. */
function ImportForm({
  events,
  onImport,
}: {
  events: CalendarEvent[];
  onImport: (next: CalendarEvent[]) => void;
}) {
  const [text, setText] = React.useState("");
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [parsed, setParsed] = React.useState<Parsed | null>(null);
  const [mode, setMode] = React.useState<ImportMode>("merge");
  const [color, setColor] = React.useState<EventColor | undefined>(undefined);

  React.useEffect(() => {
    if (!text.trim()) return;
    let live = true;
    const timer = window.setTimeout(() => {
      parseImportText(text).then(
        (result) => live && setParsed({ text, result }),
        (error: unknown) =>
          live &&
          setParsed({
            text,
            error: error instanceof Error ? error.message : String(error),
          }),
      );
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [text]);

  const hasText = Boolean(text.trim());
  const current = hasText && parsed?.text === text ? parsed : null;
  const result = current?.result;
  const plan = React.useMemo(
    () => (result ? planImport(events, result.events, mode, color) : null),
    [events, result, mode, color],
  );
  const error = fileError ?? current?.error ?? null;

  const status = (() => {
    if (!hasText || error) return null;
    if (!result || !plan) return "Reading…";
    if (!result.events.length) return "No events found in this text.";
    const parts = [
      `${plural(result.events.length, "event")} found in ${result.source === "ics" ? ".ics" : "JSON"}`,
    ];
    if (mode === "merge" && plan.duplicates)
      parts.push(`${plan.duplicates} already in this calendar`);
    if (result.skipped)
      parts.push(`${result.skipped} skipped (unreadable dates)`);
    return parts.join(" · ");
  })();

  const count = plan?.added ?? 0;
  const canImport = Boolean(plan) && count > 0;

  return (
    <>
      <DialogBody>
        <div className="calendar-import">
          <DialogDescription className="calendar-import__help">
            Bring in events from a <code>.calendar</code> file, its JSON, or an{" "}
            <code>.ics</code> file from Apple Calendar, Google Calendar or
            Outlook.
          </DialogDescription>

          <FileUploadDropzone
            data-testid="calendar-import-dialog-dropzone"
            accept={IMPORT_ACCEPT}
            multiple={false}
            maxFiles={1}
            maxSize={10 * 1024 * 1024}
            title={fileName ? `Loaded ${fileName}` : "Click or drop a file"}
            hint=".calendar, .json or .ics — up to 10 MB"
            onFilesAdded={([file]) => {
              if (!file) return;
              setFileError(null);
              void file.text().then(
                (value) => {
                  setFileName(file.name);
                  setText(value);
                },
                () => setFileError(`Could not read ${file.name}.`),
              );
            }}
            onFilesRejected={(rejections) =>
              setFileError(
                `Not imported: ${rejections.map((r) => r.file.name).join(", ")} — use a .calendar, .json or .ics file.`,
              )
            }
          />

          <textarea
            className="calendar-import__paste"
            placeholder="…or paste JSON / .ics text here"
            aria-label="Calendar text to import"
            spellCheck={false}
            value={text}
            data-testid="calendar-import-dialog-paste-input"
            onChange={(e) => {
              setText(e.target.value);
              setFileName(null);
              setFileError(null);
            }}
          />

          {error ? (
            <p
              role="alert"
              className="calendar-import__status calendar-import__status--error"
              data-testid="calendar-import-dialog-error-message"
            >
              {error}
            </p>
          ) : status ? (
            <p
              aria-live="polite"
              className={cn(
                "calendar-import__status",
                count > 0 && "calendar-import__status--ready",
              )}
              data-testid="calendar-import-dialog-status-message"
            >
              {status}
            </p>
          ) : null}

          <div className="calendar-import__section">
            <span className="calendar-import__label">Mode</span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              value={mode}
              aria-label="Import mode"
              onValueChange={(next) => next && setMode(next as ImportMode)}
            >
              <ToggleGroupItem
                value="merge"
                data-testid="calendar-import-dialog-mode-merge-button"
              >
                Add to calendar
              </ToggleGroupItem>
              <ToggleGroupItem
                value="replace"
                data-testid="calendar-import-dialog-mode-replace-button"
              >
                Replace all events
              </ToggleGroupItem>
            </ToggleGroup>
            {mode === "replace" && events.length ? (
              <p className="calendar-import__warning">
                <IconAlertTriangle className="size-3.5" aria-hidden />
                Removes the {plural(events.length, "event")} now in this
                calendar.
              </p>
            ) : null}
          </div>

          <div className="calendar-import__section">
            <span className="calendar-import__label">Colour</span>
            <div
              className="calendar-import__swatches"
              role="radiogroup"
              aria-label="Colour for imported events"
            >
              <button
                type="button"
                role="radio"
                aria-checked={color === undefined}
                data-testid="calendar-import-dialog-color-file-button"
                className={cn(
                  "calendar-import__file-color",
                  color === undefined &&
                    "calendar-import__file-color--selected",
                )}
                onClick={() => setColor(undefined)}
              >
                As in file
              </button>
              {EVENT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  data-testid={`calendar-import-dialog-color-${c}-button`}
                  className={cn(
                    "calendar-import__swatch",
                    color === c && "calendar-import__swatch--selected",
                  )}
                  style={{
                    background: COLOR_HEX[c],
                    ["--tw-ring-color" as string]: COLOR_HEX[c],
                  }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>

          <AiPromptSection />
        </div>
      </DialogBody>

      <DialogFooter>
        <DialogClose asChild>
          <Button
            variant="outline"
            data-testid="calendar-import-dialog-cancel-button"
          >
            Cancel
          </Button>
        </DialogClose>
        <Button
          disabled={!canImport}
          data-testid="calendar-import-dialog-import-button"
          onClick={() => plan && onImport(plan.events)}
        >
          {mode === "replace" && plan
            ? `Replace with ${plural(count, "event")}`
            : `Import ${plural(count, "event")}`}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * "Generate with AI": a collapsed section that turns a one-line request into
 * a full prompt (format rules included) for any AI chat, with a Copy button.
 */
function AiPromptSection() {
  const [open, setOpen] = React.useState(false);
  const [request, setRequest] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const year = new Date().getFullYear() + 1;
  const prompt = React.useMemo(() => buildCalendarAiPrompt(request), [request]);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="calendar-import__ai"
    >
      <CollapsibleTrigger
        className="calendar-import__ai-trigger"
        data-testid="calendar-import-dialog-ai-trigger"
      >
        <IconSparkles className="size-3.5" aria-hidden />
        Generate with AI
        <IconChevronRight
          aria-hidden
          className={cn(
            "calendar-import__ai-chevron",
            open && "calendar-import__ai-chevron--open",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="calendar-import__ai-body">
        <p className="calendar-import__help">
          Ask any AI chat to make the events — public holidays, school terms,
          fixtures — then paste its reply above.
        </p>
        <div className="calendar-import__chips">
          {quickRequests(year).map((q) => (
            <button
              key={q.id}
              type="button"
              className="calendar-import__chip"
              data-testid={`calendar-import-dialog-ai-chip-${q.id}-button`}
              onClick={() => setRequest(q.text)}
            >
              {q.label}
            </button>
          ))}
        </div>
        <input
          className="calendar-import__request"
          aria-label="What should it make?"
          placeholder={EXAMPLE_REQUEST}
          value={request}
          data-testid="calendar-import-dialog-ai-request-input"
          onChange={(e) => setRequest(e.target.value)}
        />
        <textarea
          readOnly
          className="calendar-import__prompt"
          aria-label="Prompt to copy"
          value={prompt}
          data-testid="calendar-import-dialog-ai-prompt-output"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="calendar-import__prompt-actions">
          <span className="calendar-import__help">
            Paste this into ChatGPT, Claude, Gemini…
          </span>
          <Button
            variant="outline"
            size="xs"
            data-testid="calendar-import-dialog-copy-button"
            onClick={() =>
              void navigator.clipboard?.writeText(prompt).then(
                () => setCopied(true),
                () => undefined,
              )
            }
          >
            {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
            {copied ? "Copied" : "Copy prompt"}
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
