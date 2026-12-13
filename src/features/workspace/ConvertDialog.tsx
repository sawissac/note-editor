import "@/styles/convert-dialog.css";

import {
  IconAlertTriangle,
  IconCheck,
  IconCircleDashed,
  IconInfoCircle,
  IconLoader2,
  IconTransform,
  IconX,
} from "@tabler/icons-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  convertNode,
  convertOutput,
  readConvertInput,
} from "@/features/workspace/convert-command";
import { cn } from "@/lib/cn";
import { convertCaveats } from "@/lib/convert-caveats";
import {
  type ConvertTarget,
  convertTargetsOf,
  convertedName,
} from "@/lib/convert-targets";
import { FileIcon } from "@/lib/file-icons";
import { kindOf } from "@/lib/file-types";
import { IMAGE_FORMATS, type ImageFormat } from "@/lib/image-formats";
import type { FileContent } from "@/lib/storage";
import { formatBytes } from "@/lib/workspace-index";
import { revealInExplorer } from "@/store/actions";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { fsActions, type FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Lines of a text output shown in the preview. */
const PREVIEW_LINES = 300;
/** Files checked at once in a batch. */
const POOL = 4;

type Status =
  "checking" | "ready" | "blocked" | "converting" | "done" | "failed";

type Entry = {
  status: Status;
  /** Why it can't convert, or why it failed. */
  message?: string;
  /** Size of the source as stored. */
  sourceSize?: number;
  /** Finished output (eager targets, or a preview already made). */
  output?: FileContent;
  /** The copy, once converted. */
  copyId?: string;
};

const sizeOf = (c: FileContent | null | undefined) =>
  c == null ? 0 : typeof c === "string" ? c.length : c.byteLength;

/** Targets every file in `files` converts to, in the first file's order. */
function commonTargets(files: FsNode[]): ConvertTarget[] {
  if (!files.length) return [];
  const [first, ...rest] = files;
  const lists = rest.map(
    (f) => new Set(convertTargetsOf(f.name).map((t) => t.id)),
  );
  return convertTargetsOf(first.name).filter((t) =>
    lists.every((ids) => ids.has(t.id)),
  );
}

/** Runs `task` over `items`, `limit` at a time. */
async function pool<T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await task(items[next++]);
    }),
  );
}

/**
 * Convert preview and batch conversion, for one file or many.
 *
 * @remarks
 * Opened by `ui.convertRequest` (`uiActions.convertRequested`): from a
 * file's "Convert to" menu (one file, target picked), the multi-selection
 * menu, or the Workspace hub's Batch convert section.
 *
 * State & behavior: the target list holds the targets every requested file
 * shares. Picking one checks each file (`checkTargets`: quick text
 * conversions run right away and keep their output); the selected file's
 * output is previewed — text as its first lines, images as a picture, PDF
 * in a frame — with "What may change" notes (`@/lib/convert-caveats`) and
 * the size before and after. Convert adds each copy next to its source;
 * the source is never changed. One file: the copy opens and the dialog
 * closes. Several: copies are made without opening, selected in the
 * explorer, and a summary stays until closed.
 *
 * Variants: single file (no file list); batch (file list with a status per
 * file: checking, ready, can't convert, converting, done, failed).
 *
 * Accessibility: the file list is a listbox-like set of buttons with
 * `aria-current` on the previewed one; statuses carry text, not only icons.
 *
 * Test ids: `convert-dialog` (root), `convert-dialog-target-select`,
 * `convert-dialog-file-list`, `convert-dialog-file-<id>-button`,
 * `convert-dialog-preview-content`, `convert-dialog-caveats-list`,
 * `convert-dialog-error-message`, `convert-dialog-summary-message`,
 * `convert-dialog-convert-button`, `convert-dialog-reveal-button`.
 *
 * CSS classes: block `convert-dialog` (`src/styles/convert-dialog.css`).
 *
 * Edge cases:
 * - Files deleted while open are dropped from the list.
 * - No shared target → an explanation instead of the picker.
 * - A slow target (PDF, images, Word/Excel sources) is converted for the
 *   preview only for the file on screen; the rest convert on Convert.
 */
export function ConvertDialog() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const request = useAppSelector((s) => s.ui.convertRequest);
  const nodes = useAppSelector((s) => s.fs.nodes);

  // The request's files as they are now (deleted ones dropped). Ids are
  // fixed per request, so this only re-derives when the tree changes.
  const ids = request?.ids;
  const files = React.useMemo(
    () =>
      (ids ?? [])
        .map((id) => store.getState().fs.nodes[id])
        .filter((n): n is FsNode => n?.type === "file"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, store],
  );
  const targets = React.useMemo(() => commonTargets(files), [files]);

  const [targetId, setTargetId] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [entries, setEntries] = React.useState<Record<string, Entry>>({});
  const [phase, setPhase] = React.useState<"idle" | "converting" | "done">(
    "idle",
  );

  // A new request: start from its target (or the first one) and file.
  const [forRequest, setForRequest] = React.useState(request);
  if (forRequest !== request) {
    setForRequest(request);
    const wanted = targets.find((t) => t.id === request?.targetId);
    setTargetId(wanted?.id ?? targets[0]?.id ?? null);
    setSelected(files[0]?.id ?? null);
    setEntries({});
    setPhase("idle");
  }

  const target = targets.find((t) => t.id === targetId) ?? null;
  const batch = files.length > 1;

  const patch = React.useCallback(
    (id: string, next: Partial<Entry>) =>
      setEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...next } })),
    [],
  );

  // Check every file against the target.
  React.useEffect(() => {
    if (!target || !files.length) return;
    let live = true;
    setEntries(
      Object.fromEntries(files.map((f) => [f.id, { status: "checking" }])),
    );
    setPhase("idle");
    void (async () => {
      const { checkTargets } = await import("@/lib/data-convert");
      await pool(files, POOL, async (file) => {
        if (!live) return;
        try {
          const input = await readConvertInput(store.getState, file);
          const check = (await checkTargets(input, [target]))[target.id];
          if (!live) return;
          patch(
            file.id,
            check?.ok
              ? {
                  status: "ready",
                  output: check.output,
                  sourceSize: sizeOf(input.content),
                }
              : {
                  status: "blocked",
                  message: check?.message ?? "Can't convert.",
                  sourceSize: sizeOf(input.content),
                },
          );
        } catch (error) {
          if (live)
            patch(file.id, {
              status: "blocked",
              message: error instanceof Error ? error.message : String(error),
            });
        }
      });
    })();
    return () => {
      live = false;
    };
  }, [target, files, store, patch]);

  // A slow target: convert the file on screen for its preview.
  const current = selected ? entries[selected] : undefined;
  const needsPreview =
    !!selected &&
    !!target &&
    current?.status === "ready" &&
    current.output === undefined &&
    phase === "idle";
  const [previewing, setPreviewing] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!needsPreview || !selected || !target) return;
    const node = store.getState().fs.nodes[selected];
    if (!node) return;
    let live = true;
    setPreviewing(selected);
    void convertOutput(store.getState, node, target)
      .then((output) => {
        if (live) patch(selected, { output });
      })
      .catch((error: unknown) => {
        if (live)
          patch(selected, {
            status: "blocked",
            message: error instanceof Error ? error.message : String(error),
          });
      })
      .finally(() => {
        if (live) setPreviewing(null);
      });
    return () => {
      live = false;
      setPreviewing(null);
    };
  }, [needsPreview, selected, target, store, patch]);

  const close = () => {
    if (phase === "converting") return;
    dispatch(uiActions.convertRequested(null));
  };

  const ready = files.filter((f) => entries[f.id]?.status === "ready");
  const checking = files.some((f) => entries[f.id]?.status === "checking");
  const done = files.filter((f) => entries[f.id]?.status === "done");
  const failed = files.filter((f) => entries[f.id]?.status === "failed");
  const blocked = files.filter((f) => entries[f.id]?.status === "blocked");

  const run = async () => {
    if (!target || !ready.length) return;
    setPhase("converting");
    const copies: string[] = [];
    for (const file of ready) {
      patch(file.id, { status: "converting" });
      const outcome = await dispatch(
        convertNode(file.id, target, entries[file.id]?.output, {
          open: !batch,
          notice: false,
        }),
      );
      if (outcome.ok) {
        copies.push(outcome.id);
        patch(file.id, { status: "done", copyId: outcome.id });
      } else {
        patch(file.id, { status: "failed", message: outcome.message });
      }
    }
    setPhase("done");
    if (!batch && copies.length) {
      dispatch(uiActions.convertRequested(null));
      return;
    }
    if (copies.length) {
      dispatch(revealInExplorer(copies[0]));
      if (copies.length > 1) {
        dispatch(
          fsActions.selectionSet({ ids: copies, focusId: copies.at(-1)! }),
        );
      }
    }
  };

  const selectedNode = selected ? nodes[selected] : undefined;
  const title = batch
    ? `Convert ${files.length} files`
    : `Convert “${files[0]?.name ?? ""}”`;

  return (
    <Dialog open={request !== null} onOpenChange={(o) => (o ? null : close())}>
      <DialogContent
        className="w-[min(980px,95vw)]"
        data-testid="convert-dialog"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="convert-dialog__lead">
            Preview the converted copy before it is made. The original is never
            changed.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="convert-dialog__body">
          {!targets.length ? (
            <p className="convert-dialog__empty">
              {files.length
                ? "These files have no conversion in common. Select files of the same kind."
                : "Nothing to convert — the files are gone."}
            </p>
          ) : (
            <>
              <div className="convert-dialog__bar">
                <span className="convert-dialog__label">Convert to</span>
                <Select
                  value={targetId ?? undefined}
                  onValueChange={setTargetId}
                  disabled={phase === "converting"}
                >
                  <SelectTrigger
                    size="sm"
                    className="convert-dialog__select"
                    aria-label="Target format"
                    data-testid="convert-dialog-target-select"
                  >
                    <SelectValue placeholder="Pick a format" />
                  </SelectTrigger>
                  <SelectContent>
                    {targets.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {batch ? (
                  <span
                    className="convert-dialog__summary"
                    data-testid="convert-dialog-summary-message"
                    aria-live="polite"
                  >
                    {phase === "done"
                      ? `Converted ${done.length} of ${files.length}${failed.length ? ` · ${failed.length} failed` : ""}${blocked.length ? ` · ${blocked.length} skipped` : ""}`
                      : checking
                        ? "Checking…"
                        : `${ready.length} ready${blocked.length ? ` · ${blocked.length} can't convert` : ""}`}
                  </span>
                ) : null}
              </div>
              <div
                className={cn(
                  "convert-dialog__columns",
                  batch && "convert-dialog__columns--batch",
                )}
              >
                {batch ? (
                  <ul
                    className="convert-dialog__files"
                    data-testid="convert-dialog-file-list"
                    aria-label="Files to convert"
                  >
                    {files.map((file) => (
                      <li key={file.id}>
                        <FileRow
                          node={file}
                          entry={entries[file.id]}
                          path={getPath(nodes, file.parentId).join(" / ")}
                          current={file.id === selected}
                          onPick={() => setSelected(file.id)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {selectedNode && target ? (
                  <Preview
                    node={selectedNode}
                    target={target}
                    entry={current}
                    busy={previewing === selectedNode.id}
                  />
                ) : null}
              </div>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          {phase === "done" && batch ? (
            <>
              {done.length ? (
                <Button
                  variant="outline"
                  data-testid="convert-dialog-reveal-button"
                  onClick={() => {
                    const first = done[0] && entries[done[0].id]?.copyId;
                    if (first) dispatch(revealInExplorer(first));
                    close();
                  }}
                >
                  Show in explorer
                </Button>
              ) : null}
              <Button data-testid="convert-dialog-close-button" onClick={close}>
                Done
              </Button>
            </>
          ) : (
            <Button
              data-testid="convert-dialog-convert-button"
              disabled={!target || !ready.length || phase === "converting"}
              onClick={() => void run()}
            >
              {phase === "converting" ? (
                <IconLoader2 className="convert-dialog__spin" aria-hidden />
              ) : (
                <IconTransform aria-hidden />
              )}
              {phase === "converting"
                ? "Converting…"
                : batch
                  ? `Convert ${ready.length} file${ready.length === 1 ? "" : "s"}`
                  : "Convert"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_TEXT: Record<Status, string> = {
  checking: "Checking…",
  ready: "Ready",
  blocked: "Can't convert",
  converting: "Converting…",
  done: "Done",
  failed: "Failed",
};

/** One file in a batch: name, folder and status. */
function FileRow({
  node,
  entry,
  path,
  current,
  onPick,
}: {
  node: FsNode;
  entry: Entry | undefined;
  path: string;
  current: boolean;
  onPick: () => void;
}) {
  const status = entry?.status ?? "checking";
  const Icon =
    status === "done"
      ? IconCheck
      : status === "failed"
        ? IconX
        : status === "blocked"
          ? IconAlertTriangle
          : status === "ready"
            ? IconCircleDashed
            : IconLoader2;
  return (
    <button
      type="button"
      className={cn(
        "convert-dialog__file",
        current && "convert-dialog__file--current",
      )}
      aria-current={current || undefined}
      data-testid={`convert-dialog-file-${node.id}-button`}
      title={entry?.message ?? `${path ? `${path} / ` : ""}${node.name}`}
      onClick={onPick}
    >
      <FileIcon name={node.name} />
      <span className="convert-dialog__file-text">
        <span className="convert-dialog__file-name">{node.name}</span>
        <span className="convert-dialog__file-path">{path || "Top level"}</span>
      </span>
      <span
        className={cn(
          "convert-dialog__status",
          `convert-dialog__status--${status}`,
        )}
      >
        <Icon
          aria-hidden
          className={cn(
            "convert-dialog__status-icon",
            (status === "checking" || status === "converting") &&
              "convert-dialog__spin",
          )}
        />
        {STATUS_TEXT[status]}
      </span>
    </button>
  );
}

/** The selected file's converted output, notes and sizes. */
function Preview({
  node,
  target,
  entry,
  busy,
}: {
  node: FsNode;
  target: ConvertTarget;
  entry: Entry | undefined;
  busy: boolean;
}) {
  const kind = kindOf(node.name);
  const caveats = convertCaveats(kind, target.id);
  const output = entry?.output;
  return (
    <section
      className="convert-dialog__preview"
      data-testid="convert-dialog-preview-content"
      aria-label={`Preview of ${node.name} as ${target.label}`}
    >
      <p className="convert-dialog__names">
        <FileIcon name={node.name} />
        <span className="convert-dialog__name">{node.name}</span>
        <span className="convert-dialog__arrow" aria-hidden>
          →
        </span>
        <span className="convert-dialog__name">
          {convertedName(node.name, target.id)}
        </span>
        {entry?.sourceSize !== undefined ? (
          <span className="convert-dialog__sizes">
            {formatBytes(entry.sourceSize)}
            {output !== undefined ? ` → ${formatBytes(sizeOf(output))}` : ""}
          </span>
        ) : null}
      </p>
      {entry?.status === "blocked" || entry?.status === "failed" ? (
        <p
          role="alert"
          className="convert-dialog__error"
          data-testid="convert-dialog-error-message"
        >
          <IconAlertTriangle aria-hidden className="convert-dialog__icon" />
          {entry.message}
        </p>
      ) : null}
      <div className="convert-dialog__caveats">
        <span className="convert-dialog__caveats-title">
          <IconInfoCircle aria-hidden className="convert-dialog__icon" />
          What may change
        </span>
        <ul
          className="convert-dialog__caveats-list"
          data-testid="convert-dialog-caveats-list"
        >
          {caveats.map((note) => (
            <li key={note} className="convert-dialog__caveat">
              {note}
            </li>
          ))}
        </ul>
      </div>
      <div className="convert-dialog__output">
        {output !== undefined ? (
          <OutputView output={output} target={target} />
        ) : busy || entry?.status === "checking" || !entry ? (
          <p className="convert-dialog__empty">
            <IconLoader2 aria-hidden className="convert-dialog__spin" />
            Making the preview…
          </p>
        ) : entry.status === "done" ? (
          <p className="convert-dialog__empty">Converted.</p>
        ) : entry.status === "ready" ? (
          <p className="convert-dialog__empty">
            The preview appears once the copy is made.
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** An output as text, picture or PDF. */
function OutputView({
  output,
  target,
}: {
  output: FileContent;
  target: ConvertTarget;
}) {
  const mime = target.id.startsWith("img-")
    ? IMAGE_FORMATS[target.id.slice(4) as ImageFormat].mime
    : target.id === "pdf"
      ? "application/pdf"
      : null;
  const url = React.useMemo(
    () =>
      mime ? URL.createObjectURL(new Blob([output], { type: mime })) : null,
    [output, mime],
  );
  React.useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  if (url && target.id === "pdf") {
    return (
      <iframe src={url} title="PDF preview" className="convert-dialog__frame" />
    );
  }
  if (url) {
    return (
      <div className="convert-dialog__picture">
        <img
          src={url}
          alt="Converted image preview"
          className="convert-dialog__image"
        />
      </div>
    );
  }
  if (typeof output !== "string") {
    return (
      <p className="convert-dialog__empty">
        {formatBytes(output.byteLength)} of binary data — no text preview.
      </p>
    );
  }
  const lines = output.split("\n");
  const shown = lines.slice(0, PREVIEW_LINES);
  return (
    <>
      <p className="convert-dialog__counts">
        {lines.length.toLocaleString()} line{lines.length === 1 ? "" : "s"} ·{" "}
        {output.length.toLocaleString()} characters
        {lines.length > PREVIEW_LINES
          ? ` · first ${PREVIEW_LINES} lines shown`
          : ""}
      </p>
      <pre className="convert-dialog__text">{shown.join("\n") || " "}</pre>
    </>
  );
}
