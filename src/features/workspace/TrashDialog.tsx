import { IconArrowBackUp, IconTrash, IconTrashX } from "@tabler/icons-react";
import { formatDistanceToNow } from "date-fns";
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
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  emptyTrash,
  purgeTrashEntries,
  restoreTrashEntry,
} from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { TRASH_DAYS, type TrashEntry } from "@/store/trash-slice";
import { uiActions } from "@/store/ui-slice";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Everything deleted in the last {@link TRASH_DAYS} days, newest first. Each
 * delete is one row — a folder brings its contents along — with Restore and
 * "Delete forever". Entries older than that are purged at start-up.
 *
 * Test ids: `trash-dialog`, `trash-dialog-list`, `trash-dialog-row-<id>`,
 * `trash-dialog-restore-button-<id>`, `trash-dialog-purge-button-<id>`,
 * `trash-dialog-empty-message`, `trash-dialog-empty-button`.
 *
 * CSS: BEM block `trash-dialog` (`src/styles/trash.css`).
 */
export function TrashDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.trashOpen);
  const entries = useAppSelector((s) => s.trash.entries);
  // Two-step "Empty trash": the first click arms it.
  const [confirmEmpty, setConfirmEmpty] = React.useState(false);
  if (!open && confirmEmpty) setConfirmEmpty(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => dispatch(uiActions.trashOpenSet(next))}
    >
      <DialogContent className="w-[min(560px,92vw)]" data-testid="trash-dialog">
        <DialogHeader>
          <DialogTitle>Trash</DialogTitle>
          <DialogDescription className="trash-dialog__lead">
            Deleted files wait here for {TRASH_DAYS} days, then are removed for
            good.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="trash-dialog__body">
          {entries.length ? (
            <ul className="trash-dialog__list" data-testid="trash-dialog-list">
              {entries.map((entry) => (
                <TrashRow key={entry.id} entry={entry} />
              ))}
            </ul>
          ) : (
            <p
              className="trash-dialog__empty"
              data-testid="trash-dialog-empty-message"
            >
              The trash is empty.
            </p>
          )}
        </DialogBody>
        {entries.length ? (
          <DialogFooter>
            <Button
              type="button"
              variant="destructive"
              data-testid="trash-dialog-empty-button"
              onClick={() => {
                if (!confirmEmpty) {
                  setConfirmEmpty(true);
                  return;
                }
                setConfirmEmpty(false);
                void dispatch(emptyTrash());
              }}
            >
              <IconTrashX aria-hidden />
              {confirmEmpty
                ? "Click again to delete everything forever"
                : "Empty trash"}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TrashRow({ entry }: { entry: TrashEntry }) {
  const dispatch = useAppDispatch();
  const roots = entry.rootIds
    .map((id) => entry.nodes.find((n) => n.id === id))
    .filter((n) => n !== undefined);
  const first = roots[0];
  const inside = entry.nodes.length - roots.length;
  const left = Math.max(
    0,
    Math.ceil((entry.deletedAt + TRASH_DAYS * DAY_MS - Date.now()) / DAY_MS),
  );
  if (!first) return null;

  return (
    <li
      className="trash-dialog__row"
      data-testid={`trash-dialog-row-${entry.id}`}
    >
      <span className="trash-dialog__icon" aria-hidden>
        {first.type === "folder" ? (
          <FolderIcon open={false} />
        ) : (
          <FileIcon name={first.name} />
        )}
      </span>
      <span className="trash-dialog__text">
        <span className="trash-dialog__name" title={entry.paths.join("\n")}>
          {roots.length === 1
            ? first.name
            : `${first.name} + ${roots.length - 1} more`}
        </span>
        <span className="trash-dialog__meta">
          {entry.paths[0]}
          {inside > 0 ? ` · ${inside} inside` : ""} · deleted{" "}
          {formatDistanceToNow(entry.deletedAt, { addSuffix: true })} · {left}{" "}
          {left === 1 ? "day" : "days"} left
        </span>
      </span>
      <Button
        type="button"
        variant="outline"
        size="xs"
        data-testid={`trash-dialog-restore-button-${entry.id}`}
        onClick={() => dispatch(restoreTrashEntry(entry.id))}
      >
        <IconArrowBackUp aria-hidden />
        Restore
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Delete ${first.name} forever`}
        title="Delete forever"
        data-testid={`trash-dialog-purge-button-${entry.id}`}
        onClick={() => void dispatch(purgeTrashEntries([entry.id]))}
      >
        <IconTrash aria-hidden />
      </Button>
    </li>
  );
}
