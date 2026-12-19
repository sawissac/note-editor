import "@/styles/code-block.css";
import { EditorView } from "@codemirror/view";
import {
  type CodeBlockEditorDescriptor,
  type CodeBlockEditorProps,
  codeBlockLanguages$,
  CodeMirrorEditor,
  readOnly$,
  useCellValues,
  useCodeBlockEditorContext,
} from "@mdxeditor/editor";
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconTextWrap,
  IconTrash,
} from "@tabler/icons-react";
import { $createParagraphNode, $getNodeByKey } from "lexical";
import * as React from "react";

import { IconSwap } from "@/components/craft/swap";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";

/** Blocks longer than this open folded, with a "Show all" button. */
const FOLD_LINES = 24;
const COPIED_MS = 1600;

/**
 * A fenced code block in the Markdown editor and the chat composer: a slim
 * header (searchable language picker, wrap, copy, delete) over MDXEditor's
 * own CodeMirror. ```math fences use {@link MATH_BLOCK_DESCRIPTOR} instead.
 *
 * @remarks
 * Status: stable — Type: editor block
 *
 * State & behavior: the code and language live in the Lexical node; only
 * wrap, fold and "copied" are local, so they reset when the note reopens.
 * A block over 24 lines opens folded and unfolds when its code is focused.
 * Picking a language puts the caret back in the code. Escape leaves the
 * block for the line below, since Tab indents.
 *
 * Variants:
 * - folded — long block, height capped, "Show all" at the bottom.
 * - unwrapped — long lines scroll sideways.
 * - read-only — language is plain text, no delete.
 *
 * Accessibility: header controls are native buttons with names; wrap sets
 * `aria-pressed`; the copied state is announced through a live region.
 *
 * Test ids: `code-block`, `code-block-language-trigger`,
 * `code-block-language-input`, `code-block-language-list`,
 * `code-block-language-<key>-item`, `code-block-wrap-button`,
 * `code-block-copy-button`, `code-block-delete-button`,
 * `code-block-fold-button`.
 *
 * CSS block: `code-block` (`src/styles/code-block.css`).
 *
 * Edge cases: a fence in a language outside the list keeps it and shows it
 * as written.
 */
function CodeBlockEditor(props: CodeBlockEditorProps) {
  const { code, language, nodeKey } = props;
  const { lexicalNode, parentEditor } = useCodeBlockEditorContext();
  const [readOnly, languages] = useCellValues(readOnly$, codeBlockLanguages$);
  const lineCount = React.useMemo(() => code.split("\n").length, [code]);
  const [wrapped, setWrapped] = React.useState(true);
  const [folded, setFolded] = React.useState(lineCount > FOLD_LINES);
  const [copied, setCopied] = React.useState(false);
  const headerRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  const isFolded = folded && lineCount > FOLD_LINES;
  const current = languages.keyMap[language] ?? language;
  const label =
    languages.items.find((item) => item.value === current)?.label ?? language;

  /** Header keys must not reach the rich-text editor around the block. */
  React.useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const stop = (event: KeyboardEvent) => event.stopPropagation();
    header.addEventListener("keydown", stop);
    return () => header.removeEventListener("keydown", stop);
  }, []);

  /** CodeMirror caches line heights; have it look again after a re-layout. */
  React.useEffect(() => {
    const dom = bodyRef.current?.querySelector<HTMLElement>(".cm-editor");
    if (dom) EditorView.findFromDOM(dom)?.requestMeasure();
  }, [wrapped, isFolded]);

  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const pickLanguage = (value: string) => {
    /** The library's "no language" item has a placeholder value. */
    const next = value === languages.keyMap[""] ? "" : value;
    parentEditor.update(() => lexicalNode.setLanguage(next));
    /** The editor is rebuilt for the new language; focus the new one. */
    setTimeout(() => {
      parentEditor.update(() => lexicalNode.getLatest().select());
    }, 50);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  /** Puts the caret in the text after the block, adding a line if needed. */
  const leave = (remove: boolean) => {
    (document.activeElement as HTMLElement | null)?.blur();
    parentEditor.update(
      () => {
        const node = $getNodeByKey(nodeKey);
        if (!node) return;
        if (node.getNextSibling()) {
          node.selectNext();
        } else {
          const paragraph = $createParagraphNode();
          node.insertAfter(paragraph);
          paragraph.select();
        }
        if (remove) node.remove();
      },
      { onUpdate: () => parentEditor.focus() },
    );
  };

  return (
    <div
      className={cn(
        "code-block",
        isFolded && "code-block--folded",
        !wrapped && "code-block--unwrapped",
      )}
      data-testid="code-block"
    >
      <div ref={headerRef} className="code-block__header">
        {readOnly ? (
          <span className="code-block__label">{label || "Plain text"}</span>
        ) : (
          <LanguagePicker
            label={label || "Plain text"}
            current={current}
            items={languages.items}
            onPick={pickLanguage}
          />
        )}
        <span className="code-block__hint" aria-hidden>
          Esc to leave
        </span>
        <span className="code-block__count">
          {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>
        <button
          type="button"
          className={cn(
            "code-block__action",
            wrapped && "code-block__action--active",
          )}
          title="Wrap long lines"
          aria-label="Wrap long lines"
          aria-pressed={wrapped}
          data-testid="code-block-wrap-button"
          onClick={() => setWrapped((on) => !on)}
        >
          <IconTextWrap className="code-block__icon" aria-hidden />
        </button>
        <button
          type="button"
          className={cn(
            "code-block__action",
            copied && "code-block__action--done",
          )}
          title="Copy code"
          aria-label="Copy code"
          data-testid="code-block-copy-button"
          onClick={() => void copy()}
        >
          <IconSwap id={copied ? "done" : "copy"}>
            {copied ? (
              <IconCheck className="code-block__icon" aria-hidden />
            ) : (
              <IconCopy className="code-block__icon" aria-hidden />
            )}
          </IconSwap>
        </button>
        {readOnly ? null : (
          <button
            type="button"
            className="code-block__action code-block__action--danger"
            title="Delete code block"
            aria-label="Delete code block"
            data-testid="code-block-delete-button"
            onClick={() => leave(true)}
          >
            <IconTrash className="code-block__icon" aria-hidden />
          </button>
        )}
        <span className="code-block__status" role="status">
          {copied ? "Copied" : ""}
        </span>
      </div>
      <div
        ref={bodyRef}
        className="code-block__body"
        onFocus={() => setFolded(false)}
        onKeyDownCapture={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
          const target = event.target as HTMLElement;
          /** Escape first closes CodeMirror's own search bar or suggestions. */
          if (
            target.closest(".cm-panel") ||
            bodyRef.current?.querySelector(".cm-tooltip-autocomplete")
          ) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          leave(false);
        }}
      >
        <CodeMirrorEditor {...props} />
      </div>
      {lineCount > FOLD_LINES ? (
        <button
          type="button"
          className="code-block__fold"
          aria-expanded={!isFolded}
          data-testid="code-block-fold-button"
          onClick={() => setFolded(!isFolded)}
        >
          {isFolded ? `Show all ${lineCount} lines` : "Show less"}
          <IconChevronDown className="code-block__chevron" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

/** The header's language button and its searchable list. */
function LanguagePicker({
  label,
  current,
  items,
  onPick,
}: {
  /** Name of the current language, shown on the button. */
  label: string;
  /** Canonical key of the current language; its row gets the check mark. */
  current: string;
  /** Languages on offer. */
  items: Array<{ value: string; label: string }>;
  /**
   * Fires when a language other than the current one is chosen.
   * @param value - the chosen item's canonical key
   */
  onPick: (value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="code-block__language"
          title="Change language"
          aria-label={`Language: ${label}`}
          data-testid="code-block-language-trigger"
        >
          {label}
          <IconChevronDown className="code-block__icon" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 overflow-hidden p-0">
        <Command>
          <CommandInput
            placeholder="Find a language…"
            data-testid="code-block-language-input"
          />
          <CommandList
            className="max-h-64 p-1"
            data-testid="code-block-language-list"
          >
            <CommandEmpty>No language found.</CommandEmpty>
            {items.map((item) => (
              <CommandItem
                key={item.value}
                value={item.label}
                keywords={[item.value]}
                data-testid={`code-block-language-${item.value}-item`}
                onSelect={() => {
                  setOpen(false);
                  if (item.value !== current) onPick(item.value);
                }}
              >
                {item.label}
                {item.value === current ? (
                  <IconCheck className="ml-auto" aria-hidden />
                ) : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Registers {@link CodeBlockEditor} for every fence: ahead of MDXEditor's own
 * CodeMirror block (priority 1), behind math (10). Needs `codeMirrorPlugin`
 * for the language list and theme.
 */
export const CODE_BLOCK_DESCRIPTOR: CodeBlockEditorDescriptor = {
  priority: 5,
  match: () => true,
  Editor: CodeBlockEditor,
};
