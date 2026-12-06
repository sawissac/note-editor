import "@/styles/history-dialog.css";

import { IconHistory, IconRestore } from "@tabler/icons-react";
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
  listSnapshots,
  readSnapshot,
  type SnapshotMeta,
} from "@/lib/file-history";
import { storage, type FileContent } from "@/lib/storage";
import { restoreSnapshot } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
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
 * Test ids: `history-dialog`, `history-dialog-list`,
 * `history-dialog-item-<at>`, `history-dialog-diff-content`,
 * `history-dialog-empty-message`, `history-dialog-restore-button`.
 *
 * CSS: BEM block `history-dialog` (`src/styles/history-dialog.css`).
 */
export function HistoryDialog() {
  const dispatch = useAppDispatch();
  const fileId = useAppSelector((s) => s.ui.historyFileId);
  const node = useAppSelector((s) =>
    s.ui.historyFileId ? s.fs.nodes[s.ui.historyFileId] : undefined,
  );
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [content, setContent] = React.useState<FileContent | null>(null);
  const [restoring, setRestoring] = React.useState(false);

  // Load the list (after flushing the open editor) each time it opens.
  React.useEffect(() => {
    setLoaded(null);
    setSelected(null);
    setContent(null);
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
  const picked = snapshots.find((s) => s.key === selected);
  const newest = snapshots[0];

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
                  <SnapshotDiff before={content} after={loaded.current} />
                ) : null}
              </div>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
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

/**
 * Line diff of a snapshot against the current file. Long unchanged runs
 * fold to a "… n unchanged lines" row.
 */
function SnapshotDiff({
  before,
  after,
}: {
  before: FileContent | null;
  after: FileContent | null;
}) {
  const rows = React.useMemo<Row[] | null>(() => {
    if (typeof before !== "string" || typeof after !== "string") return null;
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
        for (const text of lines)
          out.push({ type: "line", kind: "same", text });
        continue;
      }
      const head = out.length ? lines.slice(0, CONTEXT) : [];
      const tail = lines.slice(-CONTEXT);
      for (const text of head) out.push({ type: "line", kind: "same", text });
      out.push({
        type: "fold",
        count: lines.length - head.length - tail.length,
      });
      for (const text of tail) out.push({ type: "line", kind: "same", text });
    }
    return out;
  }, [before, after]);

  if (before == null) {
    return <p className="history-dialog__empty">Loading this version…</p>;
  }
  if (!rows) {
    return (
      <p className="history-dialog__empty">
        <IconHistory aria-hidden className="history-dialog__empty-icon" />
        This file is stored as bytes, so there is no line-by-line preview.
        Restore it to see this version in the editor.
      </p>
    );
  }
  const changes = rows.filter((r) => r.type === "line" && r.kind !== "same");
  if (!changes.length) {
    return (
      <p className="history-dialog__empty">
        This version is the same as the file now.
      </p>
    );
  }
  return (
    <>
      <p className="history-dialog__legend">
        <span className="history-dialog__legend-item history-dialog__legend-item--removed">
          − only in this version
        </span>
        <span className="history-dialog__legend-item history-dialog__legend-item--added">
          + only in the file now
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
