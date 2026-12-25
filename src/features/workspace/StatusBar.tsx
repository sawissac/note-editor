import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconCommand,
  IconFiles,
  IconFolder,
  IconKeyboard,
  IconLoader2,
  IconMicrophone,
  IconPointer,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { ShimmerText } from "@/components/craft/shimmer-text";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Progress } from "@/components/ui/progress";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { effectiveKeys, formatChord, GLOBAL_SHORTCUTS } from "@/lib/keymap";
import { cn } from "@/lib/cn";
import { useEditorCursor } from "@/lib/editor-cursor";
import { useEditorCounts } from "@/lib/editor-counts";
import { useEditorStats } from "@/lib/editor-stats";
import { loadVoiceModel, useVoiceModel } from "@/lib/voice-model";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath, selectNodeCounts } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

const SHORTCUT_SHEET = GLOBAL_SHORTCUTS.find((s) => s.id === "shortcuts")!;

/** A count whose digits pop in as it changes, with its noun. */
function Count({ n, one, many }: { n: number; one: string; many: string }) {
  return (
    <>
      <NumberPop value={n} /> {n === 1 ? one : many}
    </>
  );
}

/**
 * The open file's size, after its last edit: line count, then "{..}: 300"
 * characters. Nothing until its editor reports (non-text panes never do).
 */
function FileStats({ fileId }: { fileId: string }) {
  const stats = useEditorStats(fileId);
  if (!stats) return null;
  return (
    <>
      <span
        className="status-bar__item"
        data-testid="status-bar-line-count"
        title="Lines in this file"
      >
        <Count n={stats.lines} one="line" many="lines" />
      </span>
      <span
        className="status-bar__item"
        data-testid="status-bar-char-count"
        title={`${stats.chars.toLocaleString()} ${stats.chars === 1 ? "character" : "characters"} in this file`}
      >
        <span aria-hidden className="status-bar__label">
          {"{..}:"}
        </span>
        <NumberPop value={stats.chars} />
      </span>
    </>
  );
}

/**
 * What the open file's editor reports it is made of — "5 Notes · 1 Chain"
 * for a `.prompter` board (`@/lib/editor-counts`). Nothing for editors
 * that report no counts.
 */
function FileCounts({ fileId }: { fileId: string }) {
  const counts = useEditorCounts(fileId);
  if (!counts?.items.length) return null;
  return (
    <span className="status-bar__item" data-testid="status-bar-editor-counts">
      {counts.items.map((item, index) => (
        <React.Fragment key={item.id}>
          {index ? (
            <span aria-hidden className="status-bar__sep">
              ·
            </span>
          ) : null}
          <span
            className="status-bar__count"
            data-testid={`status-bar-${item.id}-count`}
            title={item.title}
          >
            <Count n={item.n} one={item.one} many={item.many} />
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}

/**
 * The caret in the open file's editor: "Ln 1, Col 2 (10 selected)". The
 * selection part only while something is selected. Markdown notes report
 * their caret as a line / column of the Markdown source, even in rich text.
 */
function CursorPosition({ fileId }: { fileId: string }) {
  const cursor = useEditorCursor(fileId);
  if (!cursor || (cursor.line === undefined && !cursor.selected)) return null;
  return (
    <span
      className="status-bar__item status-bar__cursor"
      data-testid="status-bar-cursor"
      aria-live="polite"
    >
      {cursor.line !== undefined
        ? `Ln ${cursor.line}, Col ${cursor.column ?? 1}`
        : null}
      {cursor.selected ? (
        <span className="status-bar__selected">
          ({cursor.selected} selected)
        </span>
      ) : null}
    </span>
  );
}

/**
 * The speech-to-text model (Whisper small, `@/lib/voice-model`) while it
 * downloads or opens, with its progress; a retry button when that failed.
 * Nothing once it is ready or before the first dictation.
 */
function VoiceModelStatus() {
  const model = useVoiceModel();
  if (model.phase === "loading") {
    const { progress } = model;
    const downloading = progress !== null && progress < 1;
    return (
      <span
        className="status-bar__item status-bar__voice-model"
        role="status"
        data-testid="status-bar-voice-model-progress"
        title="Speech-to-text model (~249 MB): downloads once, then stays in this browser"
      >
        <IconMicrophone aria-hidden className="status-bar__icon" />
        {downloading ? (
          `Voice model ${Math.round(progress * 100)}%`
        ) : (
          <ShimmerText>Preparing voice model…</ShimmerText>
        )}
        <Progress
          size="sm"
          value={downloading ? progress * 100 : null}
          aria-label="Voice model download"
          className="status-bar__progress"
        />
      </span>
    );
  }
  if (model.phase === "error") {
    return (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        data-testid="status-bar-voice-model-retry-button"
        title={`The voice model didn't load: ${model.message} Click to try again.`}
        className="status-bar__action status-bar__action--error"
        onClick={() => void loadVoiceModel()}
      >
        <IconAlertTriangle aria-hidden className="status-bar__icon" />
        Voice model failed · Retry
      </Button>
    );
  }
  return null;
}

/**
 * Bottom strip. Left, with a file open: its type, folder, save state and
 * last edit. With nothing open: the workspace's file / folder counts and
 * the item selected in the explorer, so the strip never sits empty.
 * Folder and last edit drop out below `md`. Right: the voice model's
 * download (while it loads, or a retry when it failed), Trash (while it
 * holds anything; a dot marks it, no count), the shortcuts cheat sheet and
 * "Open file" (quick open), packed together with no gap. "Open file" is a
 * label plus its ⌘P caps. With a text editor open, two separate readouts:
 * its size (`FileStats`: lines and "{..}:" characters, `@/lib/editor-stats`)
 * after the last edit, what the editor is made of (`FileCounts`: "5 Notes ·
 * 1 Chain", `@/lib/editor-counts`), and its caret (`CursorPosition`: "Ln 1, Col 2
 * (10 selected)", `@/lib/editor-cursor`) left of Trash.
 *
 * Motion: counts pop their changed digits in (`NumberPop`). The save state
 * does not animate — it changes icon and word in place, like every other
 * item on the strip.
 *
 * CSS: BEM block `status-bar` (`src/styles/status-bar.css`).
 */
export function StatusBar() {
  const dispatch = useAppDispatch();
  const node = useAppSelector((s) =>
    s.tabs.activeId ? s.fs.nodes[s.tabs.activeId] : undefined,
  );
  const isMac = navigator.platform.toLowerCase().includes("mac");
  const mod = isMac ? "⌘" : "Ctrl+";
  const edited = node ? new Date(node.updatedAt) : undefined;
  const folder = useAppSelector((s) => {
    const id = s.tabs.activeId ? s.fs.nodes[s.tabs.activeId]?.parentId : null;
    return id ? getPath(s.fs.nodes, id).join("/") : "";
  });
  const saveState = useAppSelector((s) =>
    s.tabs.activeId ? s.ui.saveState[s.tabs.activeId] : undefined,
  );
  const counts = useAppSelector(selectNodeCounts);
  const selected = useAppSelector((s) =>
    s.fs.selectedId ? s.fs.nodes[s.fs.selectedId] : undefined,
  );
  const trashCount = useAppSelector((s) => s.trash.entries.length);
  const saveFace =
    saveState === "saving"
      ? "saving"
      : saveState === "error"
        ? "error"
        : "saved";
  const shortcutsKeys = useAppSelector((s) =>
    effectiveKeys(SHORTCUT_SHEET, s.settings.keymap),
  );

  return (
    <footer className="status-bar" data-testid="status-bar">
      {node && edited ? (
        <>
          <span
            className="status-bar__item"
            title="File type — decides which editor opens"
          >
            <FileIcon name={node.name} />
            {KIND_LABEL[kindOf(node.name)]}
          </span>
          <span
            className="status-bar__item status-bar__item--minor"
            data-testid="status-bar-folder"
            title={`In ${folder ? `/${folder}` : "the workspace root"}`}
          >
            <IconFolder aria-hidden className="status-bar__icon" />
            {/* No leading "/": beside the icon it reads as a second,
                taller glyph and knocks the pair off-centre. */}
            {folder || "/"}
          </span>
          <span
            className={cn(
              "status-bar__item",
              saveState === "error" && "status-bar__item--error",
            )}
            data-testid="status-bar-save-state"
            aria-live="polite"
          >
            {saveFace === "saving" ? (
              <IconLoader2 aria-hidden className="status-bar__icon" />
            ) : saveFace === "error" ? (
              <IconAlertTriangle aria-hidden className="status-bar__icon" />
            ) : (
              <IconCircleCheck aria-hidden className="status-bar__icon" />
            )}
            {saveFace === "saving"
              ? "Saving…"
              : saveFace === "error"
                ? "Not saved"
                : "Saved"}
          </span>
          <span
            className="status-bar__item status-bar__item--minor"
            title={`Last edited ${edited.toLocaleString()}`}
          >
            <IconClock aria-hidden className="status-bar__icon" />
            Edited {edited.toLocaleString()}
          </span>
          <FileStats fileId={node.id} />
          <FileCounts fileId={node.id} />
        </>
      ) : (
        <>
          <span
            className="status-bar__item"
            data-testid="status-bar-workspace-count"
            title="In this workspace"
          >
            <IconFiles aria-hidden className="status-bar__icon" />
            {counts.files || counts.folders ? (
              <>
                <Count n={counts.files} one="file" many="files" /> ·{" "}
                <Count n={counts.folders} one="folder" many="folders" />
              </>
            ) : (
              "Empty workspace"
            )}
          </span>
          {selected ? (
            <span
              className="status-bar__item status-bar__item--minor"
              data-testid="status-bar-selected"
              title="Selected in the explorer"
            >
              <IconPointer aria-hidden className="status-bar__icon" />
              {selected.type === "folder" ? (
                <IconFolder aria-hidden className="status-bar__icon" />
              ) : (
                <FileIcon name={selected.name} />
              )}
              {selected.name}
            </span>
          ) : null}
        </>
      )}
      <span className="status-bar__spacer" />
      <VoiceModelStatus />
      <span className="status-bar__actions">
        {node ? <CursorPosition fileId={node.id} /> : null}
        {trashCount ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-testid="status-bar-trash-button"
            aria-label={`Trash, ${trashCount} ${trashCount === 1 ? "item" : "items"}`}
            title={`Trash — ${trashCount} deleted ${trashCount === 1 ? "item" : "items"}, restorable for 30 days`}
            className="status-bar__action status-bar__action--badged"
            onClick={() => dispatch(uiActions.trashOpenSet(true))}
          >
            <IconTrash aria-hidden className="status-bar__icon" />
            {/* Notification dot: the trash holds something. */}
            <span
              aria-hidden
              className="status-bar__badge"
              data-testid="status-bar-trash-indicator"
            />
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          data-testid="status-bar-shortcuts-button"
          aria-label="Keyboard shortcuts"
          title={`Keyboard shortcuts (${shortcutsKeys ? `${formatChord(shortcutsKeys).join(isMac ? "" : "+")} or ` : ""}?)`}
          className="status-bar__action"
          onClick={() => dispatch(uiActions.shortcutsOpenSet(true))}
        >
          <IconKeyboard aria-hidden className="status-bar__icon" />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              data-testid="status-bar-quick-open-button"
              aria-label={`Open file (${mod}P)`}
              className="status-bar__action"
              onClick={() => dispatch(uiActions.quickOpenSet(true))}
            >
              Open file
              {/* Square caps, like the palette's own key hints. */}
              <span aria-hidden className="status-bar__keys">
                {isMac ? (
                  <Kbd className="status-bar__key">
                    <IconCommand className="status-bar__glyph" />
                  </Kbd>
                ) : (
                  <Kbd className="status-bar__key status-bar__key--wide">
                    Ctrl
                  </Kbd>
                )}
                <Kbd className="status-bar__key">P</Kbd>
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            Find or create files · : commands · # search in files · :math
            calculate
          </TooltipContent>
        </Tooltip>
      </span>
    </footer>
  );
}
