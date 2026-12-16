import "@/styles/chat-save-dialog.css";

import {
  IconCheck,
  IconFileText,
  IconFolderPlus,
  IconLayoutGrid,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { FolderIcon } from "@/lib/file-icons";
import type { ChatDoc } from "@/lib/chat-doc";
import {
  linkedTranscript,
  markdownFileName,
  saveChatTranscript,
  transcriptNameProblem,
} from "@/features/editors/chat-save";
import { createAtPath, planCreate } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { getPath, selectChildrenMap } from "@/store/selectors";

/** A folder the note can go in: the top level (`id` null) or a folder. */
type Place = {
  id: string | null;
  name: string;
  /** Full path, what the filter matches ("" for the top level). */
  path: string;
  depth: number;
};

/**
 * "Save conversation" for a `.chat` file: pick a folder from the
 * workspace's folder tree (filterable; "New folder" makes one inside the
 * picked folder, `a/b` making both), name the note, and Save writes the
 * conversation there as Markdown (see `chat-save.ts`). When the chat was
 * saved before, the dialog starts on that note, and saving under the same
 * folder and name updates it.
 *
 * CSS: BEM block `chat-save-dialog` (`src/styles/chat-save-dialog.css`).
 *
 * @param props.open - Whether the dialog shows.
 * @param props.chatId - Workspace id of the `.chat` file.
 * @param props.chatName - Its file name, for the default note name.
 * @param props.doc - The conversation to save.
 * @param props.onClose - Closed without saving (Cancel, X, Esc).
 * @param props.onSaved - The note was written; the dialog closes itself.
 *
 * Test ids: `chat-save-dialog`, `chat-save-dialog-name-input`,
 * `chat-save-dialog-search-input`, `chat-save-dialog-folder-<id|root>-item`,
 * `chat-save-dialog-new-folder-button`, `chat-save-dialog-new-folder-input`,
 * `chat-save-dialog-new-folder-create-button`,
 * `chat-save-dialog-new-folder-cancel-button`, `chat-save-dialog-path`,
 * `chat-save-dialog-error-message`, `chat-save-dialog-cancel-button`,
 * `chat-save-dialog-save-button`.
 */
export function ChatSaveDialog({
  open,
  chatId,
  chatName,
  doc,
  onClose,
  onSaved,
}: {
  open: boolean;
  chatId: string;
  chatName: string;
  doc: ChatDoc;
  onClose: () => void;
  onSaved: (note: FsNode) => void;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const children = useAppSelector(selectChildrenMap);
  const linked = linkedTranscript(nodes, doc);

  const [folderId, setFolderId] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [newFolder, setNewFolder] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const folderInputRef = React.useRef<HTMLInputElement>(null);

  // Each opening starts over: on the saved note when there is one, else
  // next to the chat, named after it.
  const [openedFor, setOpenedFor] = React.useState(false);
  if (open !== openedFor) {
    setOpenedFor(open);
    if (open) {
      const chat = nodes[chatId];
      setFolderId(linked ? linked.parentId : (chat?.parentId ?? null));
      setName(linked ? linked.name : `${chatName.replace(/\.chat$/i, "")}.md`);
      setQuery("");
      setNewFolder(null);
      setSaving(false);
      setSaveError(null);
    }
  }

  // A picked folder that was deleted meanwhile falls back to the top level.
  const folder = folderId && nodes[folderId] ? folderId : null;

  const places = React.useMemo<Place[]>(() => {
    const out: Place[] = [{ id: null, name: "Top level", path: "", depth: 0 }];
    const walk = (parent: string, path: string, depth: number) => {
      for (const child of children.get(parent) ?? []) {
        if (child.type !== "folder") continue;
        const here = path ? `${path}/${child.name}` : child.name;
        out.push({ id: child.id, name: child.name, path: here, depth });
        walk(child.id, here, depth + 1);
      }
    };
    walk("", "", 1);
    return out;
  }, [children]);
  const filtering = query.trim() !== "";

  const fileName = markdownFileName(name);
  const nameProblem = name.trim()
    ? transcriptNameProblem(nodes, folder, name, linked)
    : null;
  const replacing =
    !!linked &&
    linked.parentId === folder &&
    linked.name.toLowerCase() === fileName.toLowerCase();
  const target = [...getPath(nodes, folder), fileName || "…"].join(" / ");

  const folderPlan =
    newFolder !== null && newFolder.trim()
      ? planCreate(nodes, folder, newFolder, "folder")
      : null;
  const createFolder = () => {
    if (!folderPlan) return;
    if (folderPlan.existingId) {
      // Already there: just pick it.
      setFolderId(folderPlan.existingId);
      setNewFolder(null);
      return;
    }
    if (folderPlan.error) return;
    const made = dispatch(createAtPath(folder, newFolder ?? "", "folder"));
    if (!made) return;
    setFolderId(made.id);
    setNewFolder(null);
    setQuery("");
    nameRef.current?.focus();
  };

  const canSave = !!name.trim() && !nameProblem && !saving;
  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError(null);
    const result = await dispatch(
      saveChatTranscript({ chatId, doc, parentId: folder, name }),
    );
    setSaving(false);
    if ("error" in result) {
      setSaveError(result.error);
      return;
    }
    onSaved(result.node);
  };

  const error = saveError ?? nameProblem;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <DialogContent
        className="chat-save-dialog"
        data-testid="chat-save-dialog"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          nameRef.current?.select();
        }}
        // Esc while naming a new folder closes that row, not the dialog.
        onEscapeKeyDown={(e) => {
          if (newFolder === null) return;
          e.preventDefault();
          setNewFolder(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>Save conversation</DialogTitle>
          <DialogDescription className="chat-save-dialog__description">
            Writes the chat as a Markdown note that links back to it.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="chat-save-dialog__body">
          <label className="chat-save-dialog__field">
            <span className="chat-save-dialog__label">File name</span>
            <Input
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaveError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void save();
                }
              }}
              placeholder="Conversation.md"
              spellCheck={false}
              aria-invalid={!!nameProblem || undefined}
              data-testid="chat-save-dialog-name-input"
            />
          </label>

          <div className="chat-save-dialog__field">
            <div className="chat-save-dialog__folder-bar">
              <span className="chat-save-dialog__label">Folder</span>
              {newFolder === null ? (
                <button
                  type="button"
                  className="chat-save-dialog__new-folder"
                  data-testid="chat-save-dialog-new-folder-button"
                  onClick={() => {
                    setNewFolder("");
                    requestAnimationFrame(() =>
                      folderInputRef.current?.focus(),
                    );
                  }}
                >
                  <IconFolderPlus
                    aria-hidden
                    className="chat-save-dialog__new-folder-icon"
                  />
                  New folder
                </button>
              ) : null}
            </div>

            {newFolder !== null ? (
              <div className="chat-save-dialog__create">
                <Input
                  ref={folderInputRef}
                  value={newFolder}
                  onChange={(e) => setNewFolder(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      createFolder();
                    }
                  }}
                  placeholder={`Folder name in ${getPath(nodes, folder).join(" / ") || "Top level"}`}
                  aria-label="New folder name"
                  aria-invalid={
                    !!(folderPlan?.error && !folderPlan.existingId) || undefined
                  }
                  spellCheck={false}
                  data-testid="chat-save-dialog-new-folder-input"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    !folderPlan ||
                    (!!folderPlan.error && !folderPlan.existingId)
                  }
                  data-testid="chat-save-dialog-new-folder-create-button"
                  onClick={createFolder}
                >
                  {folderPlan?.existingId ? "Pick" : "Create"}
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Cancel new folder"
                  data-testid="chat-save-dialog-new-folder-cancel-button"
                  onClick={() => setNewFolder(null)}
                >
                  <IconX aria-hidden />
                </Button>
              </div>
            ) : null}
            {folderPlan?.error && !folderPlan.existingId ? (
              <p className="chat-save-dialog__hint chat-save-dialog__hint--error">
                {folderPlan.error}
              </p>
            ) : null}

            <Command className="chat-save-dialog__command">
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder="Find a folder"
                data-testid="chat-save-dialog-search-input"
              />
              <CommandList className="chat-save-dialog__list">
                <CommandEmpty>No folder matches.</CommandEmpty>
                {places.map((place) => {
                  const chosen = place.id === folder;
                  return (
                    <CommandItem
                      key={place.id ?? "root"}
                      value={place.path || "Top level"}
                      onSelect={() => {
                        setFolderId(place.id);
                        setSaveError(null);
                      }}
                      title={place.path || "Top level"}
                      aria-current={chosen || undefined}
                      className={cn(
                        "chat-save-dialog__folder",
                        chosen && "chat-save-dialog__folder--chosen",
                      )}
                      data-testid={`chat-save-dialog-folder-${place.id ?? "root"}-item`}
                    >
                      <span
                        aria-hidden
                        className="chat-save-dialog__indent"
                        style={
                          {
                            "--depth": filtering ? 0 : place.depth,
                          } as React.CSSProperties
                        }
                      />
                      {place.id ? (
                        <FolderIcon open={chosen} />
                      ) : (
                        <IconLayoutGrid
                          aria-hidden
                          className="chat-save-dialog__root-icon"
                        />
                      )}
                      <span className="chat-save-dialog__folder-name">
                        {filtering && place.path ? place.path : place.name}
                      </span>
                      {chosen ? (
                        <IconCheck
                          aria-hidden
                          className="chat-save-dialog__chosen-icon"
                        />
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandList>
            </Command>
          </div>

          <p
            className="chat-save-dialog__path"
            title={target}
            data-testid="chat-save-dialog-path"
          >
            <IconFileText aria-hidden className="chat-save-dialog__path-icon" />
            <span className="chat-save-dialog__path-text">{target}</span>
            {replacing ? (
              <span className="chat-save-dialog__badge">
                Updates saved note
              </span>
            ) : null}
          </p>
          {error ? (
            <p
              className="chat-save-dialog__hint chat-save-dialog__hint--error"
              role="alert"
              data-testid="chat-save-dialog-error-message"
            >
              {error}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            data-testid="chat-save-dialog-cancel-button"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!canSave}
            data-testid="chat-save-dialog-save-button"
            onClick={() => void save()}
          >
            {saving ? "Saving…" : replacing ? "Update" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
