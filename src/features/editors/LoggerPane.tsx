import "@/styles/logger-pane.css";
import {
  IconAlertTriangle,
  IconCheck,
  IconExternalLink,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import { baseNameLength, kindOf } from "@/lib/file-types";
import {
  isLogFileName,
  LOG_CATEGORIES,
  type LoggerDoc,
  type LogScope,
  parseLogger,
  serializeLogger,
} from "@/lib/logger-doc";
import * as ui from "@/lib/ui-styles";
import { storage } from "@/lib/storage";
import { addFileWithContent, openFile, saveContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";

/** Lines of the log shown under "Recent entries". */
const RECENT_LINES = 15;

/** The last {@link RECENT_LINES} lines of `target`, re-read as it grows. */
function useRecentLines(target: FsNode | undefined) {
  const [lines, setLines] = React.useState<string[] | null>(null);
  const id = target?.id;
  const at = target?.updatedAt;
  React.useEffect(() => {
    if (!id) {
      setLines(null);
      return;
    }
    let live = true;
    void storage.getContent(id).then((content) => {
      if (!live) return;
      const text = typeof content === "string" ? content : "";
      setLines(text.split("\n").filter(Boolean).slice(-RECENT_LINES));
    });
    return () => {
      live = false;
    };
  }, [id, at]);
  return lines;
}

/** A file's or folder's icon. */
function NodeIcon({ node }: { node: FsNode }) {
  return node.type === "folder" ? (
    <FolderIcon open={false} />
  ) : (
    <FileIcon name={node.name} />
  );
}

/**
 * "Which files": every file, or only picked files and folders (a folder
 * counts everything inside it). Logs and loggers can't be picked — their
 * own changes are never logged.
 */
function WatchSection({
  doc,
  nodes,
  onChange,
}: {
  doc: LoggerDoc;
  nodes: Record<string, FsNode>;
  onChange: (next: Pick<LoggerDoc, "scope" | "files">) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const pathOf = (fileId: string) => getPath(nodes, fileId).join("/");
  const picked = doc.files
    .map((fileId) => nodes[fileId])
    .filter((n): n is FsNode => Boolean(n));
  const pickedIds = new Set(doc.files);
  const options = Object.values(nodes)
    .filter(
      (n) =>
        !pickedIds.has(n.id) &&
        !(
          n.type === "file" &&
          (isLogFileName(n.name) || kindOf(n.name) === "logger")
        ),
    )
    .map((n) => ({ node: n, path: pathOf(n.id) }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const setFiles = (files: string[]) => onChange({ scope: doc.scope, files });

  return (
    <section className="logger-pane__section">
      <h2 className="logger-pane__label">Which files</h2>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        spacing={0}
        aria-label="Which files to log"
        value={doc.scope}
        onValueChange={(value) => {
          if (value) onChange({ scope: value as LogScope, files: doc.files });
        }}
      >
        <ToggleGroupItem value="all" data-testid="logger-pane-scope-all-button">
          All files
        </ToggleGroupItem>
        <ToggleGroupItem
          value="picked"
          data-testid="logger-pane-scope-picked-button"
        >
          Only files I pick
        </ToggleGroupItem>
      </ToggleGroup>

      {doc.scope === "picked" ? (
        <>
          {picked.length ? (
            <ul
              className="logger-pane__files"
              data-testid="logger-pane-watch-list"
            >
              {picked.map((node) => (
                <li
                  key={node.id}
                  className="logger-pane__watched"
                  data-testid={`logger-pane-watch-${node.id}-row`}
                >
                  <NodeIcon node={node} />
                  <span className="logger-pane__path">
                    {pathOf(node.id)}
                    {node.type === "folder" ? (
                      <span className="logger-pane__path-note">
                        {" "}
                        and everything inside
                      </span>
                    ) : null}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="logger-pane__remove"
                    aria-label={`Stop logging ${node.name}`}
                    title={`Stop logging ${node.name}`}
                    data-testid={`logger-pane-watch-${node.id}-remove-button`}
                    onClick={() =>
                      setFiles(doc.files.filter((f) => f !== node.id))
                    }
                  >
                    <IconX className="logger-pane__icon" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="logger-pane__empty">
              Pick at least one file or folder — nothing is logged until you do.
            </p>
          )}
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="logger-pane__add"
                data-testid="logger-pane-watch-add-button"
              >
                <span className="logger-pane__add-icon">
                  <IconPlus className="logger-pane__icon" />
                </span>
                Add a file or folder
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="logger-pane__picker">
              <Command className="logger-pane__picker-command">
                <CommandInput
                  placeholder="Search files and folders…"
                  data-testid="logger-pane-watch-search-input"
                />
                <CommandList className="logger-pane__picker-list">
                  <CommandEmpty className="logger-pane__picker-empty">
                    No file or folder matches.
                  </CommandEmpty>
                  <CommandGroup>
                    {options.map(({ node, path }) => (
                      <CommandItem
                        key={node.id}
                        // Paths are unique, so they double as cmdk's value.
                        value={path}
                        className="logger-pane__picker-option"
                        data-testid={`logger-pane-watch-option-${node.id}`}
                        onSelect={() => {
                          setFiles([...doc.files, node.id]);
                          setOpen(false);
                        }}
                      >
                        <NodeIcon node={node} />
                        <span className="logger-pane__path">{path}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </>
      ) : null}
    </section>
  );
}

/**
 * Editor for `.logger` files. Pick a `.log` file and the logger appends one
 * line to it for each thing the user does — files created, renamed, moved
 * or deleted, tabs opened and closed, files edited, sidebar / quick open /
 * import / export — whether or not this file is open (`logger-runtime.ts`).
 * Each kind of action can be turned off, the logger can watch only picked
 * files and folders, and the whole logger can be paused.
 *
 * Test ids: `logger-pane`, `logger-pane-status-message`,
 * `logger-pane-enabled-switch`, `logger-pane-file-list`,
 * `logger-pane-file-<fileId>-option`, `logger-pane-new-log-button`,
 * `logger-pane-missing-message`, `logger-pane-scope-all-button`,
 * `logger-pane-scope-picked-button`, `logger-pane-watch-list`,
 * `logger-pane-watch-<fileId>-row`, `logger-pane-watch-<fileId>-remove-button`,
 * `logger-pane-watch-add-button`, `logger-pane-watch-search-input`,
 * `logger-pane-watch-option-<fileId>`, `logger-pane-<category>-switch`,
 * `logger-pane-open-log-button`, `logger-pane-recent-list`.
 *
 * CSS: BEM block `logger-pane` (`src/styles/logger-pane.css`).
 */
export default function LoggerPane({ id, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const [doc, setDoc] = React.useState<LoggerDoc>(() =>
    parseLogger(typeof content === "string" ? content : ""),
  );
  const persist = React.useCallback(
    (next: LoggerDoc) => {
      setDoc(next);
      void dispatch(saveContent(id, serializeLogger(next)));
    },
    [dispatch, id],
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeLogger(doc))),
  );

  const nodes = useAppSelector((s) => s.fs.nodes);
  const self = nodes[id];
  const pathOf = (fileId: string) => getPath(nodes, fileId).join("/");
  const logFiles = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && isLogFileName(n.name))
        .sort((a, b) =>
          getPath(nodes, a.id)
            .join("/")
            .localeCompare(getPath(nodes, b.id).join("/")),
        ),
    [nodes],
  );
  const target = logFiles.find((n) => n.id === doc.target);
  const missing = Boolean(doc.target && !target);
  const recent = useRecentLines(target);

  const createLog = async () => {
    const base = self
      ? self.name.slice(0, baseNameLength(self.name))
      : "activity";
    const node = await dispatch(
      addFileWithContent(
        `${base || "activity"}.log`,
        self?.parentId ?? null,
        "",
        {
          open: false,
        },
      ),
    );
    persist({ ...doc, target: node.id });
  };

  const watching = doc.files.filter((fileId) => nodes[fileId]).length;
  const picking = doc.scope === "picked";
  const status = !target
    ? "Pick a log file"
    : !doc.enabled
      ? "Paused"
      : picking && !watching
        ? "Pick files to log"
        : picking
          ? `Logging ${watching} picked to ${target.name}`
          : `Logging to ${target.name}`;
  const active = Boolean(target && doc.enabled && (!picking || watching));

  return (
    <div className="logger-pane" data-testid="logger-pane">
      <FileBarSlot>
        <span
          className={
            active
              ? "logger-pane__status logger-pane__status--on"
              : "logger-pane__status"
          }
          data-testid="logger-pane-status-message"
        >
          {status}
        </span>
        <label className="logger-pane__toggle">
          <Switch
            size="sm"
            checked={doc.enabled}
            onCheckedChange={(enabled) => persist({ ...doc, enabled })}
            data-testid="logger-pane-enabled-switch"
          />
          Logging
        </label>
      </FileBarSlot>

      <div className="logger-pane__body">
        <section className="logger-pane__section">
          <h2 className="logger-pane__label">Log file</h2>
          {missing ? (
            <p
              className="logger-pane__notice"
              data-testid="logger-pane-missing-message"
            >
              <IconAlertTriangle aria-hidden className="logger-pane__icon" />
              The log file was deleted or renamed — pick another one.
            </p>
          ) : null}
          {logFiles.length ? (
            <ul
              className="logger-pane__files"
              role="radiogroup"
              aria-label="Log file"
              data-testid="logger-pane-file-list"
            >
              {logFiles.map((file) => {
                const picked = file.id === doc.target;
                return (
                  <li key={file.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      className={
                        picked
                          ? "logger-pane__file logger-pane__file--picked"
                          : "logger-pane__file"
                      }
                      data-testid={`logger-pane-file-${file.id}-option`}
                      onClick={() => persist({ ...doc, target: file.id })}
                    >
                      <span
                        className={
                          picked
                            ? "logger-pane__radio logger-pane__radio--on"
                            : "logger-pane__radio"
                        }
                      >
                        {picked ? (
                          <IconCheck className="logger-pane__icon" />
                        ) : null}
                      </span>
                      <FileIcon name={file.name} />
                      <span className="logger-pane__path">
                        {pathOf(file.id)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="logger-pane__empty">
              No .log files in this workspace yet.
            </p>
          )}
          {/* Same shape as a file row, so it reads as "one more option". */}
          <button
            type="button"
            className="logger-pane__add"
            data-testid="logger-pane-new-log-button"
            onClick={() => void createLog()}
          >
            <span className="logger-pane__add-icon">
              <IconPlus className="logger-pane__icon" />
            </span>
            Create a new .log file
          </button>
        </section>

        <WatchSection
          doc={doc}
          nodes={nodes}
          onChange={(next) => persist({ ...doc, ...next })}
        />

        <section className="logger-pane__section">
          <h2 className="logger-pane__label">What to log</h2>
          <ul className="logger-pane__events">
            {LOG_CATEGORIES.map((cat) => {
              // Workspace actions are about no file: picked files leave them out.
              const off = picking && cat.id === "workspace";
              return (
                <li key={cat.id}>
                  <label
                    className={
                      off
                        ? "logger-pane__event logger-pane__event--off"
                        : "logger-pane__event"
                    }
                  >
                    <span className="logger-pane__event-text">
                      <span className="logger-pane__event-name">
                        {cat.label}
                      </span>
                      <span className="logger-pane__event-hint">
                        {off
                          ? "Not about a file — logged only with All files"
                          : cat.hint}
                      </span>
                    </span>
                    <Switch
                      size="sm"
                      disabled={off}
                      checked={doc.events[cat.id] && !off}
                      onCheckedChange={(on) =>
                        persist({
                          ...doc,
                          events: { ...doc.events, [cat.id]: on },
                        })
                      }
                      data-testid={`logger-pane-${cat.id}-switch`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {target ? (
          <section className="logger-pane__section">
            <div className="logger-pane__section-head">
              <h2 className="logger-pane__label">Recent entries</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={ui.paneToolbarBtn}
                data-testid="logger-pane-open-log-button"
                onClick={() => dispatch(openFile(target.id))}
              >
                <IconExternalLink />
                Open {target.name}
              </Button>
            </div>
            {recent && recent.length ? (
              <ol
                className="logger-pane__recent"
                data-testid="logger-pane-recent-list"
              >
                {recent.map((line, i) => (
                  <li key={`${i}:${line}`} className="logger-pane__line">
                    {line}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="logger-pane__empty">
                {doc.enabled
                  ? "Nothing logged yet — your next action will show up here."
                  : "Logging is paused."}
              </p>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
