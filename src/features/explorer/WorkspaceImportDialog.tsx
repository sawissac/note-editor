import {
  IconAlertTriangle,
  IconChevronRight,
  IconFolderPlus,
  IconRefresh,
  IconReplace,
} from "@tabler/icons-react";
import { format } from "date-fns";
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
import { cn } from "@/lib/cn";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  backupFileSize,
  parseWorkspaceBackup,
  summarizeBackup,
  type WorkspaceBackup,
} from "@/lib/workspace-backup";
import { formatBytes } from "@/lib/workspace-index";
import { importWorkspace, type WorkspaceImportMode } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { compareNodes } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Backups carry every file inline as base64 — allow big ones. */
const MAX_BACKUP_SIZE = 500 * 1024 * 1024;

/** Bigger trees start with every folder folded. */
const FOLD_ABOVE = 40;

type Picked = { name: string; backup: WorkspaceBackup };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Restores a workspace backup made by "Export workspace backup". The user
 * picks the `.json`, then sees what it holds before anything is written:
 * its whole tree, folders foldable, with each file's type icon and size and
 * a checkbox per row (a folder's box covers everything inside it and shows
 * mixed when only part is picked). Then either:
 *
 * - **Add selected as folder** — copies only the checked rows (and the
 *   folders on the way to them) into a new folder at the root, keeping
 *   everything you have now. Links between the imported files are
 *   re-pointed so they keep working; tags merge by name.
 * - **Replace workspace** — swaps the whole workspace (tree, tabs, tags,
 *   contents and localStorage) for the backup's; the page reloads after.
 *   Always the whole backup, whatever is checked.
 *
 * Open state lives in `ui.workspaceImportOpen`; the import itself is the
 * `importWorkspace` thunk.
 *
 * Test ids: `workspace-import-dialog` (root), `-upload`, `-summary-message`,
 * `-error-message`, `-tree-list`, `-row-<id>`, `-row-<id>-checkbox`,
 * `-row-<id>-toggle-button`, `-select-all-button`, `-select-none-button`,
 * `-merge-button`, `-replace-button`, `-repick-button`.
 *
 * CSS: BEM block `workspace-import` (src/styles/workspace-import.css).
 */
export function WorkspaceImportDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.workspaceImportOpen);
  const [picked, setPicked] = React.useState<Picked | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<WorkspaceImportMode | null>(null);
  const [checked, setChecked] = React.useState<ReadonlySet<string>>(new Set());

  const reset = () => {
    setPicked(null);
    setError(null);
    setBusy(null);
    setChecked(new Set());
  };

  const close = () => {
    dispatch(uiActions.workspaceImportSet(false));
    reset();
  };

  const pick = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      const backup = parseWorkspaceBackup(await file.text());
      setPicked({ name: file.name, backup });
      setChecked(new Set(Object.keys(backup.workspace.fs.nodes)));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file could not be read.");
    }
  };

  const nodes = picked?.backup.workspace.fs.nodes;
  const allIds = React.useMemo(() => Object.keys(nodes ?? {}), [nodes]);
  const everything = allIds.length > 0 && allIds.every((id) => checked.has(id));
  const pickedFiles = allIds.filter(
    (id) => nodes?.[id]?.type === "file" && checked.has(id),
  );
  const pickedSize = pickedFiles.reduce(
    (sum, id) => sum + backupFileSize(picked?.backup.files[id]),
    0,
  );

  const run = async (mode: WorkspaceImportMode) => {
    if (!picked) return;
    setBusy(mode);
    const count = await dispatch(
      importWorkspace(picked.backup, mode, {
        only: mode === "merge" && !everything ? checked : undefined,
      }),
    );
    // `replace` reloads the page on success; nothing more to do here.
    if (mode === "merge" || count < 0) close();
  };

  const summary = picked ? summarizeBackup(picked.backup) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) close();
      }}
    >
      {/* Size and padding go through the primitives' className: their own
          utilities would beat an `@apply` in the components layer. */}
      <DialogContent
        className="workspace-import w-[min(680px,94vw)]"
        data-testid="workspace-import-dialog"
      >
        <DialogHeader className="px-5 py-3">
          <DialogTitle>Import workspace backup</DialogTitle>
        </DialogHeader>
        <DialogBody className="workspace-import__body px-5 py-4">
          {picked && summary && nodes ? (
            <>
              <div
                className="workspace-import__summary"
                data-testid="workspace-import-summary-message"
              >
                <span className="workspace-import__file-name">
                  {picked.name}
                </span>
                <span className="workspace-import__meta">
                  {summary.exportedAt &&
                  !Number.isNaN(summary.exportedAt.getTime())
                    ? `Exported ${format(summary.exportedAt, "PPp")} · `
                    : ""}
                  {plural(summary.files, "file")} ·{" "}
                  {plural(summary.folders, "folder")} ·{" "}
                  {formatBytes(summary.size)}
                  {summary.tags ? ` · ${plural(summary.tags, "tag")}` : ""}
                </span>
              </div>
              <div className="workspace-import__tree-bar">
                <span className="workspace-import__picked">
                  {plural(pickedFiles.length, "file")} picked ·{" "}
                  {formatBytes(pickedSize)}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setChecked(new Set(allIds))}
                  data-testid="workspace-import-select-all-button"
                >
                  All
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setChecked(new Set())}
                  data-testid="workspace-import-select-none-button"
                >
                  None
                </Button>
              </div>
              <BackupTree
                backup={picked.backup}
                checked={checked}
                onChecked={setChecked}
              />
              <DialogDescription className="workspace-import__help">
                <strong className="workspace-import__strong">
                  Add selected as folder
                </strong>{" "}
                copies the checked files into a new folder at the root and keeps
                everything you have now. Links between them keep working.
              </DialogDescription>
              <p className="workspace-import__warning">
                <IconAlertTriangle className="workspace-import__warning-icon" />
                <span>
                  <strong className="workspace-import__strong">
                    Replace workspace
                  </strong>{" "}
                  swaps every file, tab, tag and setting in this browser for the
                  whole backup's, then reloads. This can't be undone — export a
                  backup first if you might need the current files.
                </span>
              </p>
            </>
          ) : (
            <>
              <DialogDescription className="workspace-import__help">
                Pick a{" "}
                <strong className="workspace-import__strong">.json</strong>{" "}
                backup made with “Export workspace backup”. You'll see what it
                holds before anything is imported.
              </DialogDescription>
              <FileUpload
                data-testid="workspace-import-upload"
                accept={{ "application/json": [".json"] }}
                multiple={false}
                maxFiles={1}
                maxSize={MAX_BACKUP_SIZE}
                title="Click or drop a workspace backup"
                onFilesAdded={(files) => void pick(files)}
                onFilesRejected={(rejections) =>
                  setError(
                    `Not a backup file: ${rejections.map((r) => r.file.name).join(", ")}`,
                  )
                }
              />
            </>
          )}
          {error ? (
            <p
              role="alert"
              className="workspace-import__error"
              data-testid="workspace-import-error-message"
            >
              {error}
            </p>
          ) : null}
        </DialogBody>
        {/* No Cancel before a file is picked: the header's close button
            (and Esc) already dismiss the dialog. */}
        {picked ? (
          <DialogFooter className="px-5 py-3">
            <Button
              variant="ghost"
              disabled={busy !== null}
              onClick={reset}
              data-testid="workspace-import-repick-button"
            >
              <IconRefresh />
              Other file
            </Button>
            <Button
              variant="outline"
              disabled={busy !== null || checked.size === 0}
              onClick={() => void run("merge")}
              data-testid="workspace-import-merge-button"
            >
              <IconFolderPlus />
              {busy === "merge"
                ? "Adding…"
                : everything
                  ? "Add as folder"
                  : "Add selected as folder"}
            </Button>
            <Button
              variant="destructive"
              disabled={busy !== null}
              onClick={() => void run("replace")}
              data-testid="workspace-import-replace-button"
            >
              <IconReplace />
              {busy === "replace" ? "Restoring…" : "Replace workspace"}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * The backup's tree with a checkbox per row. A folder's box sets or clears
 * everything inside it, and shows mixed while only part is checked.
 */
function BackupTree({
  backup,
  checked,
  onChecked,
}: {
  backup: WorkspaceBackup;
  checked: ReadonlySet<string>;
  onChecked: (next: ReadonlySet<string>) => void;
}) {
  const nodes = backup.workspace.fs.nodes;
  const children = React.useMemo(() => {
    const map = new Map<string, FsNode[]>();
    for (const node of Object.values(nodes)) {
      const key = node.parentId ?? "";
      const list = map.get(key);
      if (list) list.push(node);
      else map.set(key, [node]);
    }
    for (const list of map.values()) list.sort(compareNodes);
    return map;
  }, [nodes]);
  const [folded, setFolded] = React.useState<ReadonlySet<string>>(() =>
    Object.keys(nodes).length > FOLD_ABOVE
      ? new Set(
          Object.values(nodes)
            .filter((n) => n.type === "folder")
            .map((n) => n.id),
        )
      : new Set(),
  );

  /** The node and everything under it. */
  const under = (id: string) => {
    const out = [id];
    for (let i = 0; i < out.length; i++) {
      for (const child of children.get(out[i]) ?? []) out.push(child.id);
    }
    return out;
  };

  const stateOf = (node: FsNode): "on" | "off" | "mixed" => {
    if (node.type === "file") return checked.has(node.id) ? "on" : "off";
    const ids = under(node.id);
    const on = ids.filter((id) => checked.has(id)).length;
    return on === 0 ? "off" : on === ids.length ? "on" : "mixed";
  };

  const toggle = (node: FsNode) => {
    const next = new Set(checked);
    const turnOn = stateOf(node) !== "on";
    for (const id of under(node.id)) {
      if (turnOn) next.add(id);
      else next.delete(id);
    }
    // A row picked inside a folder brings the folders on the way along.
    if (turnOn) {
      let parent = node.parentId ? nodes[node.parentId] : undefined;
      while (parent) {
        next.add(parent.id);
        parent = parent.parentId ? nodes[parent.parentId] : undefined;
      }
    }
    onChecked(next);
  };

  const rows: { node: FsNode; depth: number }[] = [];
  const walk = (parent: string, depth: number) => {
    for (const node of children.get(parent) ?? []) {
      rows.push({ node, depth });
      if (node.type === "folder" && !folded.has(node.id)) {
        walk(node.id, depth + 1);
      }
    }
  };
  walk("", 0);

  return (
    <ul
      className="workspace-import__tree"
      aria-label="Backup contents"
      data-testid="workspace-import-tree-list"
    >
      {rows.map(({ node, depth }) => {
        const state = stateOf(node);
        const isFolder = node.type === "folder";
        const isFolded = folded.has(node.id);
        const fileCount = isFolder
          ? under(node.id).filter((id) => nodes[id]?.type === "file").length
          : 0;
        return (
          <li
            key={node.id}
            className={cn(
              "workspace-import__row",
              state === "off" && "workspace-import__row--off",
            )}
            style={{ "--depth": depth } as React.CSSProperties}
            data-testid={`workspace-import-row-${node.id}`}
          >
            {isFolder ? (
              <button
                type="button"
                className="workspace-import__toggle"
                aria-label={
                  isFolded ? `Open ${node.name}` : `Fold ${node.name}`
                }
                aria-expanded={!isFolded}
                data-testid={`workspace-import-row-${node.id}-toggle-button`}
                onClick={() => {
                  const next = new Set(folded);
                  if (isFolded) next.delete(node.id);
                  else next.add(node.id);
                  setFolded(next);
                }}
              >
                <IconChevronRight
                  aria-hidden
                  className={cn(
                    "workspace-import__chevron",
                    !isFolded && "workspace-import__chevron--open",
                  )}
                />
              </button>
            ) : (
              <span className="workspace-import__spacer" aria-hidden />
            )}
            <Check
              state={state}
              label={node.name}
              testId={`workspace-import-row-${node.id}-checkbox`}
              onToggle={() => toggle(node)}
            />
            {isFolder ? (
              <FolderIcon open={!isFolded} />
            ) : (
              <FileIcon name={node.name} />
            )}
            <span className="workspace-import__name">{node.name}</span>
            <span className="workspace-import__size">
              {isFolder
                ? plural(fileCount, "file")
                : formatBytes(backupFileSize(backup.files[node.id]))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A native checkbox that can show the mixed state. */
function Check({
  state,
  label,
  testId,
  onToggle,
}: {
  state: "on" | "off" | "mixed";
  label: string;
  testId: string;
  onToggle: () => void;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === "mixed";
  }, [state]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="workspace-import__check"
      checked={state === "on"}
      aria-checked={state === "mixed" ? "mixed" : state === "on"}
      aria-label={`Import ${label}`}
      data-testid={testId}
      onChange={onToggle}
    />
  );
}
