import {
  IconChevronDown,
  IconFileText,
  IconPrompt,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { TextSwap } from "@/components/craft/swap";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { MentionFile } from "@/features/editors/ChatComposer";
import { cn } from "@/lib/cn";
import { enter, exit, pop, quick } from "@/lib/motion";
import {
  isPrompterFile,
  type PromptSources,
  readPromptFile,
} from "@/lib/prompt-import";

/** Stands for every prompt of the file in the chooser. */
const ALL = "all";

/** What is wrong with a prompt file, in a word or two, and in full. */
const NOTE = {
  broken: {
    short: "can\u2019t be read",
    long: "Its text has an error, so it is sent as a plain file",
  },
  empty: {
    short: "no text yet",
    long: "It has no prompt yet, so it is not sent",
  },
};

/** One file that goes along with the next message. */
function ContextChip({
  ref,
  file,
  sources,
  part,
  onPart,
  onRemove,
}: {
  /** Lets the list lift a leaving chip out of the row. */
  ref?: React.Ref<HTMLLIElement>;
  file: MentionFile;
  sources: PromptSources | null;
  part: string | undefined;
  onPart: (part: string | undefined) => void;
  onRemove: () => void;
}) {
  const slash = file.path.lastIndexOf("/");
  const isPrompt = isPrompterFile(file.path);
  const read = React.useMemo(
    () => (isPrompt && sources ? readPromptFile(file.id, sources) : null),
    [isPrompt, sources, file.id],
  );
  const prompts = read?.prompts ?? [];
  const chosen = prompts.find((p) => p.id === part);
  const note = !read
    ? null
    : read.broken
      ? NOTE.broken
      : (chosen ? [chosen] : prompts).some((p) => p.text.trim())
        ? null
        : NOTE.empty;
  const Icon = isPrompt ? IconPrompt : IconFileText;
  const testId = `chat-pane-context-${file.id}`;

  return (
    <m.li
      ref={ref}
      layout="position"
      className={cn(
        "chat-pane__context-item",
        isPrompt && "chat-pane__context-item--prompt",
        note && "chat-pane__context-item--trouble",
      )}
      title={note ? `${file.path}: ${note.long}` : file.path}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: { ...pop, opacity: quick },
      }}
      exit={{ opacity: 0, scale: 0.5, transition: exit }}
    >
      <Icon aria-hidden className="chat-pane__context-icon" />
      <span className="chat-pane__context-name">
        {file.path.slice(slash + 1)}
      </span>
      {note ? (
        <span
          className="chat-pane__context-note"
          data-testid={`${testId}-note-message`}
        >
          {note.short}
        </span>
      ) : null}
      {prompts.length > 1 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="chat-pane__context-part"
              aria-label={`Prompt to send from ${file.path}: ${chosen?.label ?? "all"}`}
              data-testid={`${testId}-part-button`}
            >
              <TextSwap>{chosen?.label ?? `All ${prompts.length}`}</TextSwap>
              <IconChevronDown
                aria-hidden
                className="chat-pane__context-remove-icon"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="top"
            className="chat-pane__context-menu"
            aria-label="Prompt to send"
          >
            <DropdownMenuRadioGroup
              value={chosen?.id ?? ALL}
              onValueChange={(value) =>
                onPart(value === ALL ? undefined : value)
              }
            >
              <DropdownMenuRadioItem
                value={ALL}
                data-testid={`${testId}-part-all-item`}
              >
                All {prompts.length} prompts
              </DropdownMenuRadioItem>
              {prompts.map((prompt) => (
                <DropdownMenuRadioItem
                  key={prompt.id}
                  value={prompt.id}
                  data-testid={`${testId}-part-${prompt.id}-item`}
                >
                  <span className="chat-pane__context-choice">
                    {prompt.label}
                    <span className="chat-pane__context-gist">
                      {prompt.gist || "No text yet"}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {slash > 0 ? (
        <span className="chat-pane__context-path">
          {file.path.slice(0, slash)}
        </span>
      ) : null}
      <button
        type="button"
        className="chat-pane__context-remove"
        aria-label={`Remove ${file.path} from context`}
        data-testid={`${testId}-remove-button`}
        onClick={onRemove}
      >
        <IconX aria-hidden className="chat-pane__context-remove-icon" />
      </button>
    </m.li>
  );
}

/**
 * Over the message box: the files that go along with the next message, as
 * chips that pop in and out. A `.prompter` file is tinted: the prompt it
 * makes is sent, not the file. When it makes several, its chip has a menu
 * to send only one of them.
 *
 * Test ids: `chat-pane-context`, `chat-pane-context-<fileId>-remove-button`,
 * `-part-button`, `-part-<promptId|all>-item`, `-note-message`.
 *
 * CSS: elements `chat-pane__context*` (`src/styles/chat-pane.css`).
 */
export function ChatContext({
  files,
  sources,
  parts,
  onPart,
  onRemove,
}: {
  files: readonly MentionFile[];
  /** The workspace's prompt files; `null` while they are read. */
  sources: PromptSources | null;
  /** By file id, the one prompt to send; missing sends them all. */
  parts: Readonly<Record<string, string | undefined>>;
  onPart: (fileId: string, part: string | undefined) => void;
  onRemove: (file: MentionFile) => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {files.length ? (
        <m.div
          key="context"
          className="chat-pane__context"
          role="group"
          aria-label="Files included as context"
          data-testid="chat-pane-context"
          // The margin takes back the composer's gap while it is closed.
          initial={{ height: 0, opacity: 0, marginBottom: -8 }}
          animate={{
            height: "auto",
            opacity: 1,
            marginBottom: 0,
            transition: enter,
          }}
          exit={{ height: 0, opacity: 0, marginBottom: -8, transition: exit }}
        >
          <ul className="chat-pane__context-list" aria-live="polite">
            <AnimatePresence mode="popLayout">
              {files.map((file) => (
                <ContextChip
                  key={file.id}
                  file={file}
                  sources={sources}
                  part={parts[file.id]}
                  onPart={(part) => onPart(file.id, part)}
                  onRemove={() => onRemove(file)}
                />
              ))}
            </AnimatePresence>
          </ul>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
