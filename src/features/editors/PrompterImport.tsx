import "@/styles/prompter-import.css";

import {
  IconAlertTriangle,
  IconCheck,
  IconExternalLink,
  IconFileImport,
  IconSelector,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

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
import { usePressOutside } from "@/features/editors/use-press-outside";
import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { enter, EASE_STANDARD, exit, pop, quick } from "@/lib/motion";
import {
  type ImportProblem,
  isPrompterFile,
  listPromptFiles,
  type PromptFile,
  type PromptSources,
  type ResolvedImport,
} from "@/lib/prompt-import";
import type { PromptRef } from "@/lib/prompter-doc";

const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const folderOf = (path: string) =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";

/** What to do about an import that brings in nothing. */
const PROBLEM: Record<Exclude<ImportProblem, "unset">, string> = {
  missing: "This file is no longer in the workspace. Pick another one.",
  part: "This prompt is no longer in the file. Pick another one.",
  broken:
    "This file can\u2019t be read: its text has an error. Open it to fix it.",
  loop: "This file imports this board, so it can\u2019t be added here.",
  empty: "This prompt has no text yet. Write in its file and it shows here.",
};

/** One row of the picker: a whole file, or one prompt of it. */
type Row = {
  ref: PromptRef;
  /** File name, or the prompt's name when it is one of several. */
  title: string;
  hint: string;
  /** Under its file's own row. */
  inside: boolean;
};

/**
 * The rows for a file. One prompt: the file itself. Several chains: the
 * whole board, then each chain. Several entries of a `.prompt` library:
 * the entries only, as they are separate prompts.
 */
function rowsOf({ fileId, path, prompts }: PromptFile): Row[] {
  const ref = { fileId, path };
  const name = nameOf(path);
  const folder = folderOf(path);
  const board = isPrompterFile(path);
  if (prompts.length < 2) {
    const only = prompts[0];
    return [
      {
        ref: only && !board ? { ...ref, part: only.id } : ref,
        title: only && !board ? `${name} \u00b7 ${only.label}` : name,
        hint: only?.gist || "No text yet",
        inside: false,
      },
    ];
  }
  const each = prompts.map((prompt) => ({
    ref: { ...ref, part: prompt.id },
    title: prompt.label,
    hint: prompt.gist || "No text yet",
    inside: true,
  }));
  if (!board) return each;
  return [
    {
      ref,
      title: name,
      hint: [`All ${prompts.length} prompts`, folder]
        .filter(Boolean)
        .join(" \u00b7 "),
      inside: false,
    },
    ...each,
  ];
}

/** The searchable list of prompts to import. */
function PromptFileList({
  sources,
  selfId,
  value,
  testId,
  onPick,
}: {
  sources: PromptSources | null;
  selfId: string;
  value: PromptRef | undefined;
  testId: string;
  onPick: (ref: PromptRef) => void;
}) {
  const files = React.useMemo(
    () => (sources ? listPromptFiles(sources, selfId) : []),
    [sources, selfId],
  );
  return (
    <Command className="prompter-import__command">
      <CommandInput
        placeholder="Search prompts…"
        data-testid={`${testId}-search-input`}
      />
      <CommandList
        className="prompter-import__list"
        data-testid={`${testId}-list`}
      >
        <CommandEmpty className="prompter-import__none">
          {!sources
            ? "Reading prompt files…"
            : files.length
              ? "No prompt matches."
              : "No other prompt file yet. Make a .prompter or .prompt file, then pick it here."}
        </CommandEmpty>
        {files.map((file) => {
          const rows = rowsOf(file);
          const library = rows[0]?.inside;
          return (
            <CommandGroup
              key={file.fileId}
              className="prompter-import__group"
              // A library has no row of its own: its name heads the entries.
              heading={library ? file.path : undefined}
            >
              {file.broken ? (
                <CommandItem
                  value={`${file.path} ${file.fileId}`}
                  className="prompter-import__option"
                  disabled
                >
                  <FileIcon name={nameOf(file.path)} />
                  <span className="prompter-import__option-text">
                    <span className="prompter-import__option-title">
                      {nameOf(file.path)}
                    </span>
                    <span className="prompter-import__option-hint">
                      Can’t be read: its text has an error
                    </span>
                  </span>
                </CommandItem>
              ) : (
                rows.map((row) => {
                  const chosen =
                    value?.fileId === row.ref.fileId &&
                    value.part === row.ref.part;
                  return (
                    <CommandItem
                      key={row.ref.part ?? "all"}
                      // Unique (cmdk's identity), and searched as a whole.
                      value={`${file.path} ${row.title} ${row.hint} ${file.fileId} ${row.ref.part ?? ""}`}
                      className={cn(
                        "prompter-import__option",
                        row.inside && "prompter-import__option--inside",
                      )}
                      data-testid={`${testId}-${file.fileId}-${row.ref.part ?? "all"}-item`}
                      onSelect={() => onPick(row.ref)}
                    >
                      {row.inside ? null : (
                        <FileIcon name={nameOf(file.path)} />
                      )}
                      <span className="prompter-import__option-text">
                        <span className="prompter-import__option-title">
                          {row.title}
                        </span>
                        <span className="prompter-import__option-hint">
                          {row.hint}
                        </span>
                      </span>
                      {chosen ? (
                        <IconCheck
                          aria-hidden
                          className="prompter-import__option-check"
                        />
                      ) : null}
                    </CommandItem>
                  );
                })
              )}
            </CommandGroup>
          );
        })}
      </CommandList>
    </Command>
  );
}

/**
 * The inside of a prompt file node: which prompt it brings in (press to
 * pick another), what is wrong with it, if anything, and whether it is in
 * this board's prompt. The imported text itself shows only in the prompt.
 * It follows its file: when that is saved with new text, the node flashes.
 *
 * Test ids (`<testId>` from the caller): `<testId>-file-button`,
 * `<testId>-picker-search-input`, `<testId>-picker-list`,
 * `<testId>-picker-<fileId>-<part|all>-item`, `<testId>-problem-message`,
 * `<testId>-status-message`, `<testId>-open-button`.
 *
 * CSS: BEM block `prompter-import` (`src/styles/prompter-import.css`).
 * `nodrag` / `nowheel` / `nopan` are React Flow's behaviour hooks.
 */
export function PrompterImport({
  source,
  brought,
  sources,
  selfId,
  linked,
  open,
  onOpen,
  onPick,
  onOpenFile,
  testId,
}: {
  /** The prompt picked; `undefined` until there is one. */
  source: PromptRef | undefined;
  /** What it brings in; `undefined` while the files are read. */
  brought: ResolvedImport | undefined;
  sources: PromptSources | null;
  /** This board's file id: it can't import itself. */
  selfId: string;
  /** The node is on a chain, so its text is in the prompt. */
  linked: boolean;
  /** The picker is open. */
  open: boolean;
  onOpen: (open: boolean) => void;
  onPick: (ref: PromptRef) => void;
  onOpenFile: (fileId: string) => void;
  testId: string;
}) {
  const outside = usePressOutside(open, onOpen);
  // Right after another file is picked, what is read still belongs to the
  // one before.
  const file = brought?.file ?? null;
  if (
    !source ||
    brought?.problem === "unset" ||
    (file && file.fileId !== source.fileId && file.path !== source.path)
  ) {
    brought = undefined;
  }
  const path = brought?.file?.path ?? source?.path ?? "";
  const problem =
    brought?.problem && brought.problem !== "unset" ? brought.problem : null;
  const text = brought?.text ?? "";
  // Counts the changes to the picked prompt's text: each one flashes once.
  // Picking a prompt, and its first read, are not changes.
  const picked = source ? `${source.fileId}#${source.part ?? ""}` : "";
  const [seen, setSeen] = React.useState({ picked, text, times: 0 });
  if (seen.picked !== picked) setSeen({ picked, text: "", times: 0 });
  else if (brought && seen.text !== text) {
    setSeen({ picked, text, times: seen.times + (seen.text ? 1 : 0) });
  }

  return (
    <div className="prompter-import">
      <Popover open={open} onOpenChange={onOpen}>
        <PopoverTrigger asChild {...outside.trigger}>
          <button
            type="button"
            className={cn(
              "prompter-import__file",
              !source && "prompter-import__file--unset",
              problem && "prompter-import__file--problem",
              "nodrag nopan",
            )}
            title={path || undefined}
            data-testid={`${testId}-file-button`}
          >
            {source ? (
              <FileIcon name={nameOf(path)} />
            ) : (
              <IconFileImport aria-hidden className="prompter-import__icon" />
            )}
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span
                key={source ? `${path}#${source.part ?? ""}` : "unset"}
                className="prompter-import__name"
                initial={{ opacity: 0, y: "0.5em", filter: "blur(3px)" }}
                animate={{
                  opacity: 1,
                  y: "0em",
                  filter: "blur(0px)",
                  transition: enter,
                }}
                exit={{ opacity: 0, filter: "blur(3px)", transition: exit }}
              >
                <span className="prompter-import__title">
                  {source
                    ? nameOf(path) || "Unknown file"
                    : "Pick a prompt file"}
                </span>
                {brought?.label ? (
                  <span className="prompter-import__part">{brought.label}</span>
                ) : null}
              </m.span>
            </AnimatePresence>
            <IconSelector aria-hidden className="prompter-import__icon" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          {...outside.content}
          align="start"
          className="prompter-import__picker"
          aria-label="Pick a prompt file"
          // The board pans and zooms under it: follow the node.
          updatePositionStrategy="always"
          // React hands events of a portal to the node it came from; keys
          // and clicks in here are not meant for the board.
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <PromptFileList
            sources={sources}
            selfId={selfId}
            value={source}
            testId={`${testId}-picker`}
            onPick={(ref) => {
              onPick(ref);
              onOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>

      <AnimatePresence initial={false}>
        {problem || brought?.partial ? (
          <m.div
            key="body"
            className="prompter-import__body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: enter }}
            exit={{ height: 0, opacity: 0, transition: exit }}
          >
            {problem ? (
              <m.p
                key={problem}
                className={cn(
                  "prompter-import__notice",
                  problem !== "empty" && "prompter-import__notice--problem",
                )}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...pop, opacity: quick }}
                data-testid={`${testId}-problem-message`}
              >
                {PROBLEM[problem]}
              </m.p>
            ) : (
              <p className="prompter-import__partial">
                <IconAlertTriangle
                  aria-hidden
                  className="prompter-import__icon"
                />
                Part of it is left out: an import inside it is missing or leads
                back here.
              </p>
            )}
          </m.div>
        ) : null}
      </AnimatePresence>

      <footer className="prompter-import__foot">
        <span
          className={cn(
            "prompter-import__status",
            linked && text && "prompter-import__status--linked",
          )}
          data-testid={`${testId}-status-message`}
        >
          {linked
            ? text
              ? "In the prompt"
              : "Connected"
            : "Connect to a node to add it"}
        </span>
        {brought && file ? (
          <button
            type="button"
            className="prompter-import__open nodrag nopan"
            data-testid={`${testId}-open-button`}
            onClick={() => onOpenFile(file.fileId)}
          >
            Open file
            <IconExternalLink aria-hidden className="prompter-import__icon" />
          </button>
        ) : null}
      </footer>

      {seen.times ? (
        <m.span
          key={seen.times}
          aria-hidden
          className="prompter-import__flash"
          initial={{ opacity: 0.35 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: EASE_STANDARD }}
        />
      ) : null}
    </div>
  );
}

/** An imported prompt that is part of the prompt on the right. */
export type ImportChip = {
  /** The prompt file node. */
  id: string;
  path: string;
  label: string;
  /** It brings in nothing, or only part of it. */
  trouble: boolean;
};

/**
 * Over the prompt: the files that are part of it, as chips that pop in when
 * their node is connected and out when it is not. Pressing one shows its
 * node on the board.
 *
 * Test ids: `prompter-imports`, `prompter-imports-<nodeId>-button`.
 *
 * CSS: BEM block `prompter-imports` (`src/styles/prompter-import.css`).
 */
export function ImportChips({
  imports,
  onShow,
}: {
  imports: readonly ImportChip[];
  onShow: (id: string) => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {imports.length ? (
        <m.div
          key="imports"
          className="prompter-imports"
          role="group"
          aria-label="Imported prompts"
          data-testid="prompter-imports"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1, transition: enter }}
          exit={{ height: 0, opacity: 0, transition: exit }}
        >
          <div className="prompter-imports__row">
            <span className="prompter-imports__label">Imported</span>
            <AnimatePresence mode="popLayout" initial={false}>
              {imports.map((chip) => (
                <m.button
                  key={chip.id}
                  type="button"
                  layout="position"
                  className={cn(
                    "prompter-imports__chip",
                    chip.trouble && "prompter-imports__chip--trouble",
                  )}
                  title={
                    chip.trouble
                      ? `${chip.path}: not all of it is in the prompt`
                      : `${chip.path}: show it on the board`
                  }
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { ...pop, opacity: quick },
                  }}
                  exit={{ opacity: 0, scale: 0.5, transition: exit }}
                  whileTap={{ scale: 0.94 }}
                  data-testid={`prompter-imports-${chip.id}-button`}
                  onClick={() => onShow(chip.id)}
                >
                  {chip.trouble ? (
                    <IconAlertTriangle
                      aria-hidden
                      className="prompter-imports__icon"
                    />
                  ) : (
                    <IconFileImport
                      aria-hidden
                      className="prompter-imports__icon"
                    />
                  )}
                  <span className="prompter-imports__name">
                    {nameOf(chip.path) || "Unknown file"}
                    {chip.label ? ` \u00b7 ${chip.label}` : ""}
                  </span>
                </m.button>
              ))}
            </AnimatePresence>
          </div>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
