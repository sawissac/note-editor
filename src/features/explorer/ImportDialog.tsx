import "@/styles/import-review.css";

import {
  IconAlertTriangle,
  IconArrowLeft,
  IconFolder,
  IconFolderOpen,
  IconUpload,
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
import { FileUpload } from "@/components/ui/file-upload";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  setPendingImport,
  usePendingImport,
} from "@/features/explorer/import-queue";
import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import {
  BINARY_KINDS,
  IMPORT_ACCEPT,
  KIND_LABEL,
  kindOf,
} from "@/lib/file-types";
import { imageFormatOf } from "@/lib/image-formats";
import {
  entriesFromFiles,
  type ImportChoice,
  type ImportPlanRow,
  planImport,
  targetLabel,
} from "@/lib/import-entries";
import { formatBytes } from "@/lib/workspace-index";
import { applyImport } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";

const CHOICE_LABEL: Record<ImportChoice, string> = {
  keep: "Keep both",
  replace: "Replace",
  skip: "Skip",
};

/** Image rows get a thumbnail; past this many, only icons (memory). */
const MAX_THUMBS = 80;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Import files — or whole folders — from the computer into a folder of the
 * workspace, in two steps:
 *
 * 1. Pick: drop or pick files, or "Choose folder…" for a folder tree.
 * 2. Review: every incoming file, grouped by the folder it lands in, with
 *    its icon, type, size and a preview (a thumbnail for pictures, the
 *    first line of a text file). Unsupported files are shown greyed and
 *    left out. A name already taken where it lands is flagged: Keep both
 *    (numbered copy), Replace (the old content stays in version history)
 *    or Skip — per row, or for every clash at once. Import applies it.
 *
 * Folder trees are recreated under the target; a folder that already
 * exists there is reused, so its contents merge. A drop that brings a
 * folder or a clashing name opens this dialog on the review step
 * (`routeImport`, `@/features/explorer/import-queue`).
 *
 * Open state: `ui.importParentId` (`undefined` = closed). The files under
 * review live in the import queue, not in Redux.
 *
 * Test ids: `import-dialog`, `import-upload`, `import-dialog-folder-button`,
 * `import-dialog-summary-message`, `import-dialog-error-message`,
 * `import-dialog-list`, `import-dialog-row-<key>`,
 * `import-dialog-row-<key>-choice-trigger`,
 * `import-dialog-all-choice-trigger`, `import-dialog-back-button`,
 * `import-dialog-import-button`.
 *
 * CSS: BEM block `import-review` (`src/styles/import-review.css`).
 */
export function ImportDialog() {
  const dispatch = useAppDispatch();
  const parentId = useAppSelector((s) => s.ui.importParentId);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const entries = usePendingImport();
  const [error, setError] = React.useState<string | null>(null);
  const [choices, setChoices] = React.useState<Record<string, ImportChoice>>(
    {},
  );
  const [busy, setBusy] = React.useState(false);
  const folderInput = React.useRef<HTMLInputElement>(null);
  const open = parentId !== undefined;
  const target = parentId ?? null;

  // Planned against the tree as it was when the files arrived, so the
  // flags don't flip while importing.
  const [planNodes, setPlanNodes] = React.useState(nodes);
  const [plannedFor, setPlannedFor] = React.useState(entries);
  if (plannedFor !== entries) {
    setPlannedFor(entries);
    setPlanNodes(nodes);
    setChoices({});
  }
  const rows = React.useMemo(
    () => (entries ? planImport(planNodes, entries, target) : []),
    [entries, planNodes, target],
  );

  const close = () => {
    dispatch(uiActions.importClosed());
    setPendingImport(null);
    setError(null);
    setChoices({});
    setBusy(false);
  };

  const supported = rows.filter((r) => r.supported);
  const conflicts = supported.filter((r) => r.conflict);
  const choiceOf = (row: ImportPlanRow): ImportChoice =>
    choices[row.key] ?? "keep";
  const going = supported.filter((r) => !r.conflict || choiceOf(r) !== "skip");
  const folderCount = new Set(
    supported.flatMap((r) =>
      r.entry.folders.map((_, i) => r.entry.folders.slice(0, i + 1).join("/")),
    ),
  ).size;
  const allChoice = conflicts.length
    ? conflicts.every((r) => choiceOf(r) === choiceOf(conflicts[0]))
      ? choiceOf(conflicts[0])
      : "mixed"
    : "keep";

  const setAll = (choice: ImportChoice) =>
    setChoices((prev) => {
      const next = { ...prev };
      for (const row of conflicts) {
        next[row.key] =
          choice === "replace" && row.conflict === "folder" ? "keep" : choice;
      }
      return next;
    });

  const run = async () => {
    setBusy(true);
    const result = await dispatch(applyImport(rows, choices, target));
    dispatch(
      uiActions.explorerNoticeSet(
        result.unsupported.length
          ? `Skipped unsupported: ${result.unsupported.join(", ")}`
          : null,
      ),
    );
    close();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) close();
      }}
    >
      <DialogContent
        className={entries ? "w-[min(760px,95vw)]" : "w-[min(520px,92vw)]"}
        data-testid="import-dialog"
      >
        <DialogHeader>
          <DialogTitle>
            {entries ? "Review import" : "Import files"}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="import-review">
          <DialogDescription className="import-review__help">
            Into{" "}
            <strong className="import-review__strong">
              {targetLabel(nodes, target)}
            </strong>
            , stored in this browser.{" "}
            {entries
              ? "Folders are recreated; existing folders of the same name are merged into."
              : "Pick files, or a whole folder to keep its structure."}
          </DialogDescription>
          {entries ? (
            <>
              <div
                className="import-review__summary"
                data-testid="import-dialog-summary-message"
              >
                <span>{plural(going.length, "file")} to import</span>
                {folderCount ? (
                  <span>{plural(folderCount, "folder")}</span>
                ) : null}
                {conflicts.length ? (
                  <span className="import-review__summary-warn">
                    {plural(conflicts.length, "name clash")}
                  </span>
                ) : null}
                {rows.length - supported.length ? (
                  <span>{rows.length - supported.length} unsupported</span>
                ) : null}
                {conflicts.length > 1 ? (
                  <span className="import-review__all">
                    For every clash
                    <Select
                      value={allChoice}
                      onValueChange={(v) => setAll(v as ImportChoice)}
                    >
                      <SelectTrigger
                        size="sm"
                        className="import-review__choice"
                        data-testid="import-dialog-all-choice-trigger"
                      >
                        <SelectValue placeholder="Mixed" />
                      </SelectTrigger>
                      <SelectContent>
                        {allChoice === "mixed" ? (
                          <SelectItem value="mixed" disabled>
                            Mixed
                          </SelectItem>
                        ) : null}
                        {(["keep", "replace", "skip"] as const).map((c) => (
                          <SelectItem key={c} value={c}>
                            {CHOICE_LABEL[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </span>
                ) : null}
              </div>
              <ReviewList
                rows={rows}
                choiceOf={choiceOf}
                onChoice={(key, c) =>
                  setChoices((prev) => ({ ...prev, [key]: c }))
                }
              />
            </>
          ) : (
            <>
              <FileUpload
                data-testid="import-upload"
                accept={IMPORT_ACCEPT}
                maxSize={100 * 1024 * 1024}
                title="Click or drop files to import"
                onFilesAdded={(files) => {
                  setError(null);
                  setPendingImport(entriesFromFiles(files));
                }}
                onFilesRejected={(rejections) =>
                  setError(
                    `Not imported: ${rejections.map((r) => r.file.name).join(", ")}`,
                  )
                }
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="import-review__folder-button"
                data-testid="import-dialog-folder-button"
                onClick={() => folderInput.current?.click()}
              >
                <IconFolderOpen />
                Choose folder…
              </Button>
              <input
                ref={folderInput}
                type="file"
                multiple
                className="import-review__folder-input"
                aria-hidden
                tabIndex={-1}
                {...{ webkitdirectory: "", directory: "" }}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (!files.length) return;
                  setError(null);
                  setPendingImport(entriesFromFiles(files));
                }}
              />
            </>
          )}
          {error ? (
            <p
              role="alert"
              className="import-review__error"
              data-testid="import-dialog-error-message"
            >
              {error}
            </p>
          ) : null}
        </DialogBody>
        {entries ? (
          <DialogFooter>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setPendingImport(null)}
              data-testid="import-dialog-back-button"
            >
              <IconArrowLeft />
              Other files
            </Button>
            <Button
              disabled={busy || going.length === 0}
              onClick={() => void run()}
              data-testid="import-dialog-import-button"
            >
              <IconUpload />
              {busy ? "Importing…" : `Import ${plural(going.length, "file")}`}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The review list: rows grouped under the folder they land in (relative
 * to the target), folders in path order.
 */
function ReviewList({
  rows,
  choiceOf,
  onChoice,
}: {
  rows: ImportPlanRow[];
  choiceOf: (row: ImportPlanRow) => ImportChoice;
  onChoice: (key: string, choice: ImportChoice) => void;
}) {
  const groups = React.useMemo(() => {
    const map = new Map<string, ImportPlanRow[]>();
    for (const row of rows) {
      const folder = row.entry.folders.join("/");
      const list = map.get(folder);
      if (list) list.push(row);
      else map.set(folder, [row]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [rows]);
  let thumbs = 0;
  return (
    <div className="import-review__list" data-testid="import-dialog-list">
      {groups.map(([folder, list]) => (
        <section key={folder || "/"} className="import-review__group">
          {folder ? (
            <p className="import-review__folder">
              <IconFolder aria-hidden className="import-review__folder-icon" />
              {folder.replaceAll("/", " / ")}
            </p>
          ) : null}
          {list.map((row) => {
            const thumb =
              row.supported &&
              imageFormatOf(row.entry.file.name) !== null &&
              thumbs++ < MAX_THUMBS;
            return (
              <ReviewRow
                key={row.key}
                row={row}
                thumb={thumb}
                choice={choiceOf(row)}
                onChoice={(c) => onChoice(row.key, c)}
              />
            );
          })}
        </section>
      ))}
    </div>
  );
}

/** One incoming file: icon or thumbnail, name, preview, type, size, clash. */
function ReviewRow({
  row,
  thumb,
  choice,
  onChoice,
}: {
  row: ImportPlanRow;
  thumb: boolean;
  choice: ImportChoice;
  onChoice: (choice: ImportChoice) => void;
}) {
  const { file } = row.entry;
  const kind = kindOf(row.name);
  return (
    <div
      className={cn(
        "import-review__row",
        !row.supported && "import-review__row--unsupported",
        row.supported &&
          row.conflict &&
          choice === "skip" &&
          "import-review__row--skipped",
      )}
      data-testid={`import-dialog-row-${row.key}`}
      title={row.path}
    >
      {thumb ? <Thumb file={file} /> : <FileIcon name={row.name} />}
      <span className="import-review__main">
        <span className="import-review__name">{row.name}</span>
        <span className="import-review__preview">
          {row.supported ? (
            <FirstLine file={file} kind={kind} />
          ) : (
            "Unsupported type — left out"
          )}
        </span>
      </span>
      <span className="import-review__meta">
        {row.supported ? KIND_LABEL[kind] : "—"} · {formatBytes(file.size)}
      </span>
      {row.supported && row.conflict ? (
        <span className="import-review__clash">
          <IconAlertTriangle
            aria-hidden
            className="import-review__clash-icon"
          />
          <span className="import-review__clash-label">
            {row.conflict === "folder" ? "Folder has this name" : "Exists"}
          </span>
          <Select
            value={choice}
            onValueChange={(v) => onChoice(v as ImportChoice)}
          >
            <SelectTrigger
              size="sm"
              className="import-review__choice"
              aria-label={`What to do with ${row.path}`}
              data-testid={`import-dialog-row-${row.key}-choice-trigger`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="keep">{CHOICE_LABEL.keep}</SelectItem>
              {row.existingId ? (
                <SelectItem value="replace">{CHOICE_LABEL.replace}</SelectItem>
              ) : null}
              <SelectItem value="skip">{CHOICE_LABEL.skip}</SelectItem>
            </SelectContent>
          </Select>
        </span>
      ) : null}
    </div>
  );
}

/** A picture's thumbnail; falls back to its icon if the browser can't draw it. */
function Thumb({ file }: { file: File }) {
  const [url, setUrl] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  if (failed || !url) return <FileIcon name={file.name} />;
  return (
    <img
      src={url}
      alt=""
      className="import-review__thumb"
      onError={() => setFailed(true)}
    />
  );
}

const SECRET = new Set(["env", "apikeys"]);

/** The first non-empty line of a text file (secrets never shown). */
function FirstLine({ file, kind }: { file: File; kind: string }) {
  const [line, setLine] = React.useState<string | null>(null);
  const text = !BINARY_KINDS.has(kind as never) && !SECRET.has(kind);
  React.useEffect(() => {
    if (!text) return;
    let live = true;
    void file
      .slice(0, 4096)
      .text()
      .then((head) => {
        if (!live) return;
        const first = head.split(/\r?\n/).find((l) => l.trim());
        setLine(first ? first.trim().slice(0, 140) : "Empty file");
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [file, text]);
  if (!text) return <>{SECRET.has(kind) ? "Secret values hidden" : ""}</>;
  return <>{line ?? ""}</>;
}
