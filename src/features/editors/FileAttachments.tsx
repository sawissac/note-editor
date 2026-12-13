import { IconPaperclip, IconPlus, IconX } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileIcon } from "@/lib/file-icons";
import type { FileAttachment } from "@/lib/file-attachments";
import { openFile } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";

/** Add, open, and remove workspace-file attachments on a planner item. */
export function FileAttachments({
  attachments = [],
  onChange,
  testIdPrefix,
}: {
  attachments?: FileAttachment[];
  onChange: (attachments: FileAttachment[] | undefined) => void;
  testIdPrefix: string;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((state) => state.fs.nodes);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const resolveFile = React.useCallback(
    (attachment: FileAttachment) => {
      const direct = nodes[attachment.fileId];
      if (direct?.type === "file") return direct;
      return Object.values(nodes).find(
        (node) =>
          node.type === "file" &&
          getPath(nodes, node.id).join("/") === attachment.path,
      );
    },
    [nodes],
  );
  const attachedIds = React.useMemo(
    () =>
      new Set(
        attachments.flatMap((attachment) => [
          attachment.fileId,
          resolveFile(attachment)?.id,
        ]),
      ),
    [attachments, resolveFile],
  );
  const attachedPaths = React.useMemo(
    () => new Set(attachments.map((attachment) => attachment.path)),
    [attachments],
  );
  const availableFiles = Object.values(nodes)
    .filter(
      (node) =>
        node.type === "file" &&
        !attachedIds.has(node.id) &&
        !attachedPaths.has(getPath(nodes, node.id).join("/")),
    )
    .map((node) => ({ node, path: getPath(nodes, node.id).join("/") }))
    .filter(({ node, path }) =>
      `${node.name} ${path}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => a.path.localeCompare(b.path));

  const attach = (fileId: string, path: string) => {
    onChange([...attachments, { fileId, path }]);
    setPickerOpen(false);
    setSearch("");
  };

  return (
    <section
      className="flex min-w-0 flex-col gap-1.5"
      aria-label="File attachments"
      data-testid={`${testIdPrefix}-attachments`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-app-dim flex items-center gap-1.5 text-xs">
          <IconPaperclip aria-hidden className="size-3.5" />
          Attachments{attachments.length ? ` · ${attachments.length}` : ""}
        </span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          data-testid={`${testIdPrefix}-add-attachment-button`}
          onClick={() => setPickerOpen(true)}
        >
          <IconPlus aria-hidden />
          Add file
        </Button>
      </div>
      {attachments.length ? (
        <ul className="flex min-w-0 flex-col gap-0.5">
          {attachments.map((attachment) => {
            const node = resolveFile(attachment);
            const path = node
              ? getPath(nodes, node.id).join("/")
              : attachment.path;
            return (
              <li
                key={attachment.fileId}
                className="flex min-w-0 items-center gap-1"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="min-w-0 flex-1 justify-start"
                  disabled={!node}
                  title={node ? `Open ${path}` : `File unavailable: ${path}`}
                  data-testid={`${testIdPrefix}-attachment-${attachment.fileId}-open-button`}
                  onClick={() => node && dispatch(openFile(node.id))}
                >
                  <FileIcon name={node?.name ?? path} />
                  <span className="truncate">{path}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${path}`}
                  title={`Remove ${path}`}
                  data-testid={`${testIdPrefix}-attachment-${attachment.fileId}-remove-button`}
                  onClick={() => {
                    const next = attachments.filter(
                      (item) => item.fileId !== attachment.fileId,
                    );
                    onChange(next.length ? next : undefined);
                  }}
                >
                  <IconX aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-app-dim m-0 text-[11px]">No files attached</p>
      )}

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent
          className="w-[min(30rem,92vw)]"
          data-testid={`${testIdPrefix}-attachment-picker-dialog`}
        >
          <DialogHeader>
            <DialogTitle>Attach a workspace file</DialogTitle>
            <DialogDescription>
              Choose any file in the workspace. You can attach more files later.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex min-h-0 flex-col gap-2">
            <Input
              autoFocus
              value={search}
              aria-label="Search workspace files"
              placeholder="Search files…"
              data-testid={`${testIdPrefix}-attachment-picker-search-input`}
              onChange={(event) => setSearch(event.target.value)}
            />
            <ScrollArea className="h-64 min-h-0">
              <div className="flex flex-col gap-0.5 pr-2">
                {availableFiles.map(({ node, path }) => (
                  <Button
                    key={node.id}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full min-w-0 justify-start"
                    title={path}
                    data-testid={`${testIdPrefix}-attachment-picker-option-${node.id}-button`}
                    onClick={() => attach(node.id, path)}
                  >
                    <FileIcon name={node.name} />
                    <span className="truncate">{path}</span>
                  </Button>
                ))}
                {!availableFiles.length ? (
                  <p
                    className="text-app-dim m-0 px-2 py-3 text-xs"
                    data-testid={`${testIdPrefix}-attachment-picker-empty-message`}
                  >
                    No matching files
                  </p>
                ) : null}
              </div>
            </ScrollArea>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </section>
  );
}
