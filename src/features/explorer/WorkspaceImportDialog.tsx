import {
  IconAlertTriangle,
  IconFolderPlus,
  IconRefresh,
  IconReplace,
  IconX,
} from "@tabler/icons-react";
import { format } from "date-fns";
import * as React from "react";

import { Button } from "@/components/ui/button";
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
import { FileUpload } from "@/components/ui/file-upload";
import {
  parseWorkspaceBackup,
  summarizeBackup,
  type WorkspaceBackup,
} from "@/lib/workspace-backup";
import { importWorkspace, type WorkspaceImportMode } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";

/** Backups carry every file inline as base64 — allow big ones. */
const MAX_BACKUP_SIZE = 500 * 1024 * 1024;

type Picked = { name: string; backup: WorkspaceBackup };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Restores a workspace backup made by "Export workspace backup". The user
 * picks the `.json`, sees what it holds, then either adds it as a new
 * folder next to the current files or replaces the whole workspace (tree,
 * tabs, contents and localStorage — the page reloads after).
 *
 * Open state lives in `ui.workspaceImportOpen`; the import itself is the
 * `importWorkspace` thunk.
 *
 * Test ids: `workspace-import-dialog` (root), `-upload`, `-summary-message`,
 * `-error-message`, `-merge-button`, `-replace-button`, `-repick-button`,
 * `-cancel-button`.
 *
 * CSS: BEM block `workspace-import` (src/styles/workspace-import.css).
 */
export function WorkspaceImportDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.workspaceImportOpen);
  const [picked, setPicked] = React.useState<Picked | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<WorkspaceImportMode | null>(null);

  const reset = () => {
    setPicked(null);
    setError(null);
    setBusy(null);
  };

  const close = () => {
    dispatch(uiActions.workspaceImportSet(false));
    reset();
  };

  const pick = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      setPicked({ name: file.name, backup: parseWorkspaceBackup(await file.text()) });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file could not be read.");
    }
  };

  const run = async (mode: WorkspaceImportMode) => {
    if (!picked) return;
    setBusy(mode);
    const count = await dispatch(importWorkspace(picked.backup, mode));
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
        className="workspace-import w-[min(640px,94vw)]"
        data-testid="workspace-import-dialog"
      >
        <DialogHeader className="px-5 py-3">
          <DialogTitle>Import workspace backup</DialogTitle>
        </DialogHeader>
        <DialogBody className="workspace-import__body px-5 py-4">
          {picked && summary ? (
            <>
              <div
                className="workspace-import__summary"
                data-testid="workspace-import-summary-message"
              >
                <span className="workspace-import__file-name">{picked.name}</span>
                <span className="workspace-import__meta">
                  {summary.exportedAt && !Number.isNaN(summary.exportedAt.getTime())
                    ? `Exported ${format(summary.exportedAt, "PPp")} · `
                    : ""}
                  {plural(summary.files, "file")} · {plural(summary.folders, "folder")}
                </span>
              </div>
              <DialogDescription className="workspace-import__help">
                <strong className="workspace-import__strong">Add as folder</strong>{" "}
                copies the backup into a new folder at the root and keeps
                everything you have now.
              </DialogDescription>
              <p className="workspace-import__warning">
                <IconAlertTriangle className="workspace-import__warning-icon" />
                <span>
                  <strong className="workspace-import__strong">Replace workspace</strong>{" "}
                  swaps every file, tab and setting in this browser for the
                  backup's, then reloads. This can't be undone — export a
                  backup first if you might need the current files.
                </span>
              </p>
            </>
          ) : (
            <>
              <DialogDescription className="workspace-import__help">
                Pick a <strong className="workspace-import__strong">.json</strong>{" "}
                backup made with “Export workspace backup”.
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
        <DialogFooter className="px-5 py-3">
          {picked ? (
            <>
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
                disabled={busy !== null}
                onClick={() => void run("merge")}
                data-testid="workspace-import-merge-button"
              >
                <IconFolderPlus />
                {busy === "merge" ? "Adding…" : "Add as folder"}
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
            </>
          ) : (
            <DialogClose asChild>
              <Button variant="outline" data-testid="workspace-import-cancel-button">
                <IconX />
                Cancel
              </Button>
            </DialogClose>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
