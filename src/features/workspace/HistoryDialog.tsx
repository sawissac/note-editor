import "@/styles/history-dialog.css";

import {
  IconDownload,
  IconHistory,
  IconLoader2,
  IconRestore,
} from "@tabler/icons-react";
import { diffLines } from "diff";
import { format, formatDistanceToNow } from "date-fns";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveOpenEditors } from "@/features/editors/pane-context";
import { cn } from "@/lib/cn";
import {
  baseNameLength,
  BINARY_KINDS,
  downloadPayload,
  kindOf,
} from "@/lib/file-types";
import {
  AUDIO_FORMATS,
  isAudioProject,
  sniffAudioFormat,
} from "@/lib/audio-formats";
import { IMAGE_FORMATS, sniffImageFormat } from "@/lib/image-formats";
import {
  listSnapshots,
  readSnapshot,
  type SnapshotMeta,
} from "@/lib/file-history";
import { downloadFile, storage, type FileContent } from "@/lib/storage";
import { restoreSnapshot } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Unchanged lines shown around each change; longer runs fold. */
const CONTEXT = 3;

type Loaded = {
  snapshots: SnapshotMeta[];
  current: FileContent | null;
};

/**
 * Version history of one file: the snapshots kept while it was edited
 * (`@/lib/file-history`), newest first. Picking one shows what changed
 * between it and the file as it is now — lines only in that version in
 * red, lines only in the current file in green — and Restore brings it
 * back. The current content is kept as a snapshot first, so a restore can
 * itself be undone from here.
 *
 * Every format is compared: text files line by line; images side by side
 * (this version / the other); Word, Excel, Slides, PDF and other stored
 * bytes through their extracted text (`fileAsText`), line by line, with a
 * note that formatting isn't compared. "Compare with" switches the other
 * side between the file now and the version before the picked one.
 * "Download" saves the picked version, its name stamped with its time.
 *
 * Test ids: `history-dialog`, `history-dialog-list`,
 * `history-dialog-item-<at>`, `history-dialog-diff-content`,
 * `history-dialog-empty-message`, `history-dialog-restore-button`,
 * `history-dialog-compare-now-button`,
 * `history-dialog-compare-previous-button`,
 * `history-dialog-download-button`, `history-dialog-images-content`,
 * `history-dialog-text-note-message`.
 *
 * CSS: BEM block `history-dialog` (`src/styles/history-dialog.css`).
 */
export function HistoryDialog() {
  const dispatch = useAppDispatch();
  const filePath = useAppSelector((s) =>
    s.ui.historyFileId
      ? getPath(s.fs.nodes, s.ui.historyFileId).join(" / ")
      : "",
  );
  const fileId = useAppSelector((s) => s.ui.historyFileId);
  const node = useAppSelector((s) =>
    s.ui.historyFileId ? s.fs.nodes[s.ui.historyFileId] : undefined,
  );
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [content, setContent] = React.useState<FileContent | null>(null);
  const [restoring, setRestoring] = React.useState(false);
  /** The other side of the comparison: the file now, or the version before. */
  const [compare, setCompare] = React.useState<"now" | "previous">("now");
  const [previous, setPrevious] = React.useState<FileContent | null>(null);

  // Load the list (after flushing the open editor) each time it opens.
  React.useEffect(() => {
    setLoaded(null);
    setSelected(null);
    setContent(null);
    setCompare("now");
    if (!fileId) return;
    let live = true;
    void (async () => {
      await saveOpenEditors([fileId]);
      const [snapshots, current] = await Promise.all([
        listSnapshots(fileId),
        storage.getContent(fileId),
      ]);
      if (!live) return;
      const newestFirst = [...snapshots].reverse();
      setLoaded({ snapshots: newestFirst, current });
      // Start on the newest snapshot that differs from now (if the newest
      // is the current content, the one before it).
      setSelected(newestFirst[1]?.key ?? newestFirst[0]?.key ?? null);
    })();
    return () => {
      live = false;
    };
  }, [fileId]);

  React.useEffect(() => {
    setContent(null);
    if (!selected) return;
    let live = true;
    void readSnapshot(selected).then((c) => {
      if (live) setContent(c);
    });
    return () => {
      live = false;
    };
  }, [selected]);

  const close = () => dispatch(uiActions.historyOpened(null));
  const snapshots = loaded?.snapshots ?? [];
  const pickedIndex = snapshots.findIndex((s) => s.key === selected);
  const picked = snapshots[pickedIndex];
  const newest = snapshots[0];
  // Newest first, so the version before the picked one is the next entry.
  const older = pickedIndex >= 0 ? snapshots[pickedIndex + 1] : undefined;
  const olderKey = compare === "previous" ? older?.key : undefined;

  React.useEffect(() => {
    setPrevious(null);
    if (!olderKey) return;
    let live = true;
    void readSnapshot(olderKey).then((c) => {
      if (live) setPrevious(c);
    });
    return () => {
      live = false;
    };
  }, [olderKey]);

  const vsPrevious = compare === "previous" && !!older;
  const name = node?.name ?? "";

  const download = async () => {
    if (!picked || content == null || !node) return;
    const target = await downloadPayload(node.name, content);
    const cut = baseNameLength(target.name);
    const stamp = format(picked.at, "yyyy-MM-dd-HHmm");
    downloadFile(
      `${target.name.slice(0, cut)}-${stamp}${target.name.slice(cut)}`,
      target.content,
      target.mime,
    );
  };

  return (
    <Dialog open={!!fileId} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent
        className="w-[min(920px,94vw)]"
        data-testid="history-dialog"
      >
        <DialogHeader>
          <DialogTitle>Version history · {node?.name}</DialogTitle>
          <DialogDescription className="history-dialog__lead">
            Kept in this browser while you edit — a new version at most every
            five minutes.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="history-dialog__body">
          {!loaded ? (
            <p className="history-dialog__empty">Loading…</p>
          ) : !snapshots.length ? (
            <p
              className="history-dialog__empty"
              data-testid="history-dialog-empty-message"
            >
              No earlier versions yet. They are kept from now on, as you edit
              this file.
            </p>
          ) : (
            <div className="history-dialog__columns">
              <ul
                className="history-dialog__list"
                data-testid="history-dialog-list"
                aria-label="Versions"
              >
                {snapshots.map((snap) => {
                  const isNow =
                    snap === newest && sameAsCurrent(snap, loaded.current);
                  return (
                    <li key={snap.key}>
                      <button
                        type="button"
                        className={cn(
                          "history-dialog__item",
                          snap.key === selected &&
                            "history-dialog__item--selected",
                        )}
                        aria-current={snap.key === selected || undefined}
                        data-testid={`history-dialog-item-${snap.at}`}
                        onClick={() => setSelected(snap.key)}
                      >
                        <span className="history-dialog__item-time">
                          {formatDistanceToNow(snap.at, { addSuffix: true })}
                          {isNow ? (
                            <span className="history-dialog__badge">Now</span>
                          ) : null}
                        </span>
                        <span className="history-dialog__item-meta">
                          {format(snap.at, "d MMM, HH:mm")} ·{" "}
                          {formatSize(snap.size, loaded.current)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div
                className="history-dialog__preview"
                data-testid="history-dialog-diff-content"
              >
                {picked ? (
                  <>
                    <div className="history-dialog__compare">
                      <span className="history-dialog__compare-label">
                        Compare with
                      </span>
                      <button
                        type="button"
                        className={cn(
                          "history-dialog__compare-option",
                          !vsPrevious &&
                            "history-dialog__compare-option--active",
                        )}
                        aria-pressed={!vsPrevious}
                        data-testid="history-dialog-compare-now-button"
                        onClick={() => setCompare("now")}
                      >
                        The file now
                      </button>
                      <button
                        type="button"
                        className={cn(
                          "history-dialog__compare-option",
                          vsPrevious &&
                            "history-dialog__compare-option--active",
                        )}
                        aria-pressed={vsPrevious}
                        disabled={!older}
                        title={
                          older ? undefined : "This is the oldest version kept"
                        }
                        data-testid="history-dialog-compare-previous-button"
                        onClick={() => setCompare("previous")}
                      >
                        The version before
                      </button>
                    </div>
                    {vsPrevious ? (
                      <SnapshotCompare
                        name={name}
                        path={filePath}
                        before={previous}
                        after={content}
                        beforeLabel="the version before"
                        afterLabel="this version"
                      />
                    ) : (
                      <SnapshotCompare
                        name={name}
                        path={filePath}
                        before={content}
                        after={loaded.current}
                        beforeLabel="this version"
                        afterLabel="the file now"
                      />
                    )}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            data-testid="history-dialog-download-button"
            disabled={!picked || content == null}
            onClick={() => void download()}
          >
            <IconDownload aria-hidden />
            Download this version
          </Button>
          <Button
            type="button"
            data-testid="history-dialog-restore-button"
            disabled={!picked || content == null || restoring}
            onClick={async () => {
              if (!fileId || !picked) return;
              setRestoring(true);
              await dispatch(restoreSnapshot(fileId, picked.key));
              setRestoring(false);
              close();
            }}
          >
            <IconRestore aria-hidden />
            Restore this version
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function sameAsCurrent(snap: SnapshotMeta, current: FileContent | null) {
  if (current == null) return false;
  const size =
    typeof current === "string" ? current.length : current.byteLength;
  return snap.size === size;
}

function formatSize(size: number, current: FileContent | null) {
  if (typeof current === "string") {
    return `${size.toLocaleString()} ${size === 1 ? "character" : "characters"}`;
  }
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

type Row =
  | { type: "line"; kind: "same" | "added" | "removed"; text: string }
  | { type: "fold"; count: number };

/** Builds the diff rows; long unchanged runs fold. */
function diffRows(before: string, after: string): Row[] {
  const out: Row[] = [];
  for (const part of diffLines(before, after)) {
    const lines = part.value.replace(/\n$/, "").split("\n");
    if (part.added || part.removed) {
      for (const text of lines) {
        out.push({
          type: "line",
          kind: part.added ? "added" : "removed",
          text,
        });
      }
      continue;
    }
    if (lines.length <= CONTEXT * 2 + 1) {
      for (const text of lines) out.push({ type: "line", kind: "same", text });
      continue;
    }
    const head = out.length ? lines.slice(0, CONTEXT) : [];
    const tail = lines.slice(-CONTEXT);
    for (const text of head) out.push({ type: "line", kind: "same", text });
    out.push({ type: "fold", count: lines.length - head.length - tail.length });
    for (const text of tail) out.push({ type: "line", kind: "same", text });
  }
  return out;
}

/**
 * Compares two versions of any format: text line by line, images side by
 * side, other stored bytes through their extracted text.
 */
function SnapshotCompare({
  name,
  path,
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  name: string;
  path: string;
  before: FileContent | null;
  after: FileContent | null;
  beforeLabel: string;
  afterLabel: string;
}) {
  if (before == null) {
    return <p className="history-dialog__empty">Loading this version…</p>;
  }
  if (typeof before === "string" && typeof after === "string") {
    return (
      <SnapshotDiff
        before={before}
        after={after}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
      />
    );
  }
  const kind = kindOf(name);
  if (kind === "image") {
    return (
      <ImageCompare
        before={before}
        after={after}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
      />
    );
  }
  if (kind === "audio") {
    return (
      <AudioCompare
        before={before}
        after={after}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
      />
    );
  }
  return (
    <ExtractedDiff
      name={name}
      path={path}
      before={before}
      after={after}
      beforeLabel={beforeLabel}
      afterLabel={afterLabel}
      binary={BINARY_KINDS.has(kind)}
    />
  );
}

/** An object URL for an image version, revoked when it changes. */
function useImageUrl(content: FileContent | null) {
  const url = React.useMemo(() => {
    if (content == null) return null;
    const format =
      content instanceof ArrayBuffer ? sniffImageFormat(content) : "svg";
    // TIFF and HEIC can't be drawn by the browser.
    if (!format || format === "tiff" || format === "heic") return null;
    return URL.createObjectURL(
      new Blob([content], { type: IMAGE_FORMATS[format].mime }),
    );
  }, [content]);
  React.useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

/** Two image versions side by side. */
function ImageCompare({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before: FileContent;
  after: FileContent | null;
  beforeLabel: string;
  afterLabel: string;
}) {
  const left = useImageUrl(before);
  const right = useImageUrl(after);
  const side = (
    url: string | null,
    label: string,
    content: FileContent | null,
  ) => (
    <figure className="history-dialog__figure">
      <figcaption className="history-dialog__caption">
        {label} · {formatBytes(content)}
      </figcaption>
      <div className="history-dialog__canvas">
        {url ? (
          <img src={url} alt={label} className="history-dialog__image" />
        ) : (
          <p className="history-dialog__empty">
            {content == null
              ? "Nothing stored."
              : "This format can't be previewed here."}
          </p>
        )}
      </div>
    </figure>
  );
  return (
    <div
      className="history-dialog__images"
      data-testid="history-dialog-images-content"
    >
      {side(left, capitalize(beforeLabel), before)}
      {side(right, capitalize(afterLabel), after)}
    </div>
  );
}

/**
 * An object URL to play an audio version, revoked when it changes. A clip
 * list is joined into a WAV first (the audio libraries load for that), so
 * its URL arrives a moment later.
 */
function useAudioUrl(content: FileContent | null) {
  const [made, setMade] = React.useState<{
    content: FileContent | null;
    url: string;
  } | null>(null);
  React.useEffect(() => {
    if (!(content instanceof ArrayBuffer) || !content.byteLength) return;
    let live = true;
    let url: string | null = null;
    const show = (blob: Blob) => {
      if (!live) return;
      url = URL.createObjectURL(blob);
      setMade({ content, url });
    };
    if (isAudioProject(content)) {
      void import("@/lib/audio-mix")
        .then((mix) => mix.previewBytes(content))
        .then((blob) => blob && show(blob))
        .catch(() => undefined);
    } else {
      const format = sniffAudioFormat(content);
      show(
        new Blob([content], {
          type: format ? AUDIO_FORMATS[format].mime : "audio/*",
        }),
      );
    }
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [content]);
  // A URL made for earlier content is stale until the new one lands.
  return made?.content === content ? made.url : null;
}

/** Two audio versions, each with its own player. */
function AudioCompare({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before: FileContent;
  after: FileContent | null;
  beforeLabel: string;
  afterLabel: string;
}) {
  const left = useAudioUrl(before);
  const right = useAudioUrl(after);
  const side = (
    url: string | null,
    label: string,
    content: FileContent | null,
    testId: string,
  ) => (
    <figure className="history-dialog__figure">
      <figcaption className="history-dialog__caption">
        {label} · {formatBytes(content)}
      </figcaption>
      <div className="history-dialog__canvas">
        {url ? (
          <audio
            controls
            preload="metadata"
            src={url}
            aria-label={label}
            className="history-dialog__audio"
            data-testid={testId}
          />
        ) : content instanceof ArrayBuffer && isAudioProject(content) ? (
          <p className="history-dialog__empty">Joining the clips…</p>
        ) : (
          <p className="history-dialog__empty">Nothing stored.</p>
        )}
      </div>
    </figure>
  );
  return (
    <div
      className="history-dialog__images"
      data-testid="history-dialog-audio-content"
    >
      {side(
        left,
        capitalize(beforeLabel),
        before,
        "history-dialog-before-audio",
      )}
      {side(right, capitalize(afterLabel), after, "history-dialog-after-audio")}
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function formatBytes(content: FileContent | null) {
  const size =
    content == null
      ? 0
      : typeof content === "string"
        ? content.length
        : content.byteLength;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Word, Excel, Slides, PDF…: both versions' text (as the PDF export and
 * Ask AI read it), compared line by line.
 */
function ExtractedDiff({
  name,
  path,
  before,
  after,
  beforeLabel,
  afterLabel,
  binary,
}: {
  name: string;
  path: string;
  before: FileContent;
  after: FileContent | null;
  beforeLabel: string;
  afterLabel: string;
  binary: boolean;
}) {
  const [texts, setTexts] = React.useState<
    { before: string; after: string } | "failed" | null
  >(null);
  React.useEffect(() => {
    setTexts(null);
    let live = true;
    void (async () => {
      try {
        const { fileAsText } = await import("@/lib/data-convert");
        const read = (content: FileContent | null) =>
          content == null
            ? Promise.resolve("")
            : fileAsText({ id: "history", name, content, path });
        const [b, a] = await Promise.all([read(before), read(after)]);
        if (live) setTexts({ before: b, after: a });
      } catch {
        if (live) setTexts("failed");
      }
    })();
    return () => {
      live = false;
    };
  }, [name, path, before, after]);

  if (texts === null) {
    return (
      <p className="history-dialog__empty">
        <IconLoader2 aria-hidden className="history-dialog__spin" />
        Reading the text of both versions…
      </p>
    );
  }
  if (texts === "failed") {
    return (
      <p className="history-dialog__empty">
        <IconHistory aria-hidden className="history-dialog__empty-icon" />
        This file is stored as bytes, and its text could not be read for a
        line-by-line preview. Restore or download it to see this version.
      </p>
    );
  }
  return (
    <>
      {binary ? (
        <p
          className="history-dialog__note"
          data-testid="history-dialog-text-note-message"
        >
          Comparing the text only — formatting, images and layout aren't
          compared.
        </p>
      ) : null}
      <SnapshotDiff
        before={texts.before}
        after={texts.after}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
      />
    </>
  );
}

/** Line diff of two texts. Long unchanged runs fold. */
function SnapshotDiff({
  before,
  after,
  beforeLabel,
  afterLabel,
}: {
  before: string;
  after: string;
  beforeLabel: string;
  afterLabel: string;
}) {
  const rows = React.useMemo(() => diffRows(before, after), [before, after]);
  const changes = rows.filter((r) => r.type === "line" && r.kind !== "same");
  if (!changes.length) {
    return (
      <p className="history-dialog__empty">
        {capitalize(beforeLabel)} is the same as {afterLabel}.
      </p>
    );
  }
  return (
    <>
      <p className="history-dialog__legend">
        <span className="history-dialog__legend-item history-dialog__legend-item--removed">
          − only in {beforeLabel}
        </span>
        <span className="history-dialog__legend-item history-dialog__legend-item--added">
          + only in {afterLabel}
        </span>
      </p>
      <pre className="history-dialog__diff">
        {rows.map((row, i) =>
          row.type === "fold" ? (
            <span key={i} className="history-dialog__fold">
              … {row.count} unchanged {row.count === 1 ? "line" : "lines"}
            </span>
          ) : (
            <span
              key={i}
              className={cn(
                "history-dialog__line",
                row.kind === "added" && "history-dialog__line--added",
                row.kind === "removed" && "history-dialog__line--removed",
              )}
            >
              <span className="history-dialog__sign" aria-hidden>
                {row.kind === "added"
                  ? "+"
                  : row.kind === "removed"
                    ? "−"
                    : " "}
              </span>
              {row.text || " "}
            </span>
          ),
        )}
      </pre>
    </>
  );
}
