import {
  IconCommand,
  IconCircleCheck,
  IconCircleX,
  IconStack2,
  IconFilePlus,
  IconFileSearch,
  IconFolderPlus,
  IconHelp,
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCopy,
  IconCornerDownLeft,
  IconLoader2,
  IconAlarm,
  IconDice5,
  IconMathFunction,
  IconMessageQuestion,
  IconPalette,
  IconSearch,
  IconTransform,
  IconWand,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { TextSwap } from "@/components/craft/swap";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from "@/components/ui/command";
import { Toggle } from "@/components/ui/toggle";
import { Kbd } from "@/components/ui/kbd";
import { MatchArt } from "@/components/empty-art";
import { ScrollRow } from "@/components/scroll-row";
import { EmptyState } from "@/components/empty-state";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  extensionOf,
  type FileKind,
  KIND_LABEL,
  kindOf,
  suggestFileNames,
} from "@/lib/file-types";
import { fuzzyMatch } from "@/lib/fuzzy";
import { enter, exit, glide, quick } from "@/lib/motion";
import {
  createAtPath,
  openFile,
  planCreate,
  revealInExplorer,
} from "@/store/actions";
import type { FsNode, NodeType } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import {
  getPath,
  getTargetFolderId,
  useDisabledKinds,
} from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import { setActiveTheme } from "@/lib/color-themes";
import {
  askInNewChat,
  canAskAbout,
  hasKeyFile,
  parseAskCommand,
} from "@/features/workspace/ask-command";
import {
  convertNode,
  parseConvertCommand,
} from "@/features/workspace/convert-command";
import {
  AltKey,
  Highlight,
  IS_MAC,
  PaletteEmpty,
  PaletteItem,
  parentOf,
  QuickKeyContext,
  quickKeyValues,
  usagePart,
} from "@/features/workspace/quick-open-parts";
import {
  AskMode,
  ConvertMode,
  RandomMode,
  ThemeMode,
  TimerMode,
} from "@/features/workspace/QuickOpenTools";
import {
  createRandomFile,
  parseRandomCommand,
  planRandomTarget,
} from "@/features/workspace/random-command";
import {
  applyThemeFile,
  parseThemeCommand,
  themeEntries,
} from "@/features/workspace/theme-command";
import {
  createTimerFile,
  parseTimerCommand,
  planTimerTarget,
  startQuickTimer,
} from "@/features/workspace/timer-command";
import { KeyCaps } from "@/features/workspace/KeyCaps";
import { effectiveKeys, GLOBAL_SHORTCUTS } from "@/lib/keymap";
import {
  buildCommands,
  type PaletteCommand,
} from "@/features/workspace/palette-commands";
import {
  type ContentHit,
  openContentHit,
  useContentSearch,
} from "@/features/workspace/use-content-search";
import { parseCreateCommand } from "@/features/workspace/create-command";
import {
  type ChainStep,
  parseChainCommand,
  planChain,
  runChain,
} from "@/features/workspace/chain-command";
import {
  createLinkFile,
  type Entry,
  linkQuery,
  type LinkCommand,
  type LinkPick,
  parseLinkCommand,
  planLink,
  sourceSuggestions,
  type Suggestion,
  targetExtensions,
  targetSuggestions,
} from "@/features/workspace/link-command";
import {
  createMathFile,
  type MathCommand,
  mathQuery,
  parseMathCommand,
  planMathTarget,
  useMathEval,
} from "@/features/workspace/math-command";

type Mode = "files" | "commands" | "content" | "help";

const PREFIX: Record<Exclude<Mode, "files">, string> = {
  commands: ":",
  content: "#",
  help: "?",
};

const PLACEHOLDER: Record<Mode, string> = {
  files: "Find or create a file…",
  commands: "Run a command…",
  content: "Search in files…",
  help: "Pick a mode…",
};

/**
 * Commands that turn into a chip at the start of the field once typed with
 * a space (`:math ` → [ƒx math]), so the field holds only their argument.
 * The chip shows `file`'s type icon (so it matches the file it makes), or
 * `icon` for a command with no file type of its own.
 */
type Token = {
  id: string;
  prefix: string;
  file?: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  placeholder: string;
};

const TOKENS: readonly Token[] = [
  {
    id: "cmd",
    prefix: ":cmd ",
    icon: IconStack2,
    placeholder: "create a.json and link a.json with a.yml",
  },
  {
    id: "create",
    prefix: ":create ",
    icon: IconFilePlus,
    placeholder: "notes.md, docs/todo.md, drafts/…",
  },
  {
    id: "math",
    prefix: ":math ",
    file: "calc.math",
    placeholder: "1 + 1, 5 km to mile, 20% of 80…",
  },
  {
    id: "link",
    prefix: ":link ",
    file: "sync.link",
    placeholder: "source with target,target",
  },
  {
    id: "convert",
    prefix: ":convert ",
    icon: IconTransform,
    placeholder: "Filter formats: yaml, csv, pdf…",
  },
  {
    id: "theme",
    prefix: ":theme ",
    file: "app.theme",
    placeholder: "Filter themes…",
  },
  {
    id: "timer",
    prefix: ":timer ",
    file: "quick.timer",
    placeholder: "25m focus, 1h 30m, 90s…",
  },
  {
    id: "random",
    prefix: ":random ",
    file: "pick.random",
    placeholder: "pizza, sushi, tacos · 1-100 · 6",
  },
  {
    id: "ask",
    prefix: ":ask ",
    file: "ask.chat",
    placeholder: "Ask anything…",
  },
];

/** The command token `query` starts with, and what follows it. */
function tokenOf(query: string): { token: Token; rest: string } | null {
  for (const token of TOKENS) {
    if (query.toLowerCase().startsWith(token.prefix)) {
      return { token, rest: query.slice(token.prefix.length) };
    }
  }
  return null;
}

const MAX_FILES = 60;
const MAX_FOLDERS = 8;

function modeOf(query: string): { mode: Mode; term: string } {
  for (const [mode, prefix] of Object.entries(PREFIX)) {
    if (query.startsWith(prefix)) {
      return { mode: mode as Mode, term: query.slice(prefix.length).trim() };
    }
  }
  return { mode: "files", term: query.trim() };
}

/** Safety net if the dialog's exit animation never reports its end. */
const EXIT_FALLBACK_MS = 400;

/** What Enter does in each mode, for the footer's key hints. */
const ENTER_LABEL: Record<Mode, string> = {
  files: "open",
  commands: "run",
  content: "open",
  help: "pick",
};

type Ranked<T> = {
  item: T;
  score: number;
  nameIdx?: number[];
  pathIdx?: number[];
};

/** Fuzzy-ranks nodes: a name hit outranks a path-only hit. */
function rankNodes(
  list: Array<{ node: FsNode; path: string }>,
  term: string,
  bonus: (node: FsNode) => number,
): Ranked<{ node: FsNode; path: string }>[] {
  const out: Ranked<{ node: FsNode; path: string }>[] = [];
  for (const entry of list) {
    const byName = fuzzyMatch(term, entry.node.name);
    if (byName) {
      out.push({
        item: entry,
        score: byName.score + 500 + bonus(entry.node),
        nameIdx: byName.indices,
      });
      continue;
    }
    const byPath = fuzzyMatch(term, entry.path);
    if (byPath)
      out.push({
        item: entry,
        score: byPath.score + bonus(entry.node),
        pathIdx: byPath.indices,
      });
  }
  return out.sort(
    (a, b) =>
      b.score - a.score || b.item.node.updatedAt - a.item.node.updatedAt,
  );
}

/** Stand-in for the nodes while the palette is closed (keeps one reference). */
const NO_NODES: Record<string, FsNode> = {};

/**
 * ⌘/Ctrl+P quick open — one box, four modes picked by the first character:
 *
 * - (none) fuzzy-find files and folders by name or path; when nothing
 *   matches exactly, offers to create the typed name or path (missing
 *   folders included, `.md` when no extension is given).
 * - `:` run a workspace / file / tab command (also ⌘/Ctrl+Shift+P).
 * - `#` search the text inside every text file (also ⌘/Ctrl+Shift+F).
 * - `?` list the modes.
 *
 * Actions that move focus elsewhere (rename, create, dialogs) run once the
 * palette has closed, so its focus return does not steal it back.
 *
 * Keys: ↑↓ select, ↵ acts on the selected row (it shows a ↵ cap), ⌥1…⌥9
 * act on the first nine rows directly (each shows its key), esc closes.
 *
 * Motion: the panel scales in from the top and fades out with its results
 * still in place; the result list eases to its new height; the selection
 * fill and the footer's mode pill glide between rows (shared `layoutId`);
 * switching mode cross-fades the results; untyped lists stagger their rows
 * in. Reduced motion keeps only fades.
 *
 * CSS: BEM block `quick-open` (`src/styles/quick-open.css`).
 */
export function QuickOpen() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const open = useAppSelector((s) => s.ui.quickOpen);
  const prefix = useAppSelector((s) => s.ui.quickOpenPrefix);
  // Stays true through the exit animation, so the panel fades out with its
  // results in place instead of emptying first.
  const [shown, setShown] = React.useState(open);
  if (open && !shown) setShown(true);
  React.useEffect(() => {
    if (open || !shown) return;
    const timer = setTimeout(() => setShown(false), EXIT_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [open, shown]);

  // Nodes are only read while the panel is open or animating out; the
  // component stays mounted while closed.
  const nodes = useAppSelector((s) =>
    s.ui.quickOpen || shown ? s.fs.nodes : NO_NODES,
  );
  const selectedId = useAppSelector((s) => s.fs.selectedId);
  const openIds = useAppSelector((s) => s.tabs.openIds);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const [query, setQuery] = React.useState(prefix);
  const pending = React.useRef<(() => void) | null>(null);
  /** Set by `runAfterClose`: the closing dialog must not take focus back. */
  const handoff = React.useRef(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  // Each opening starts from its prefix. Reset during render (not in an
  // effect) so the first frame never shows the previous query.
  const [session, setSession] = React.useState({ open, prefix });
  if (session.open !== open || session.prefix !== prefix) {
    setSession({ open, prefix });
    if (open) setQuery(prefix);
  }

  /** Switches mode from a click, keeping the caret in the search field. */
  const switchTo = (next: string) => {
    setQuery(next);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // ⌘P / ⌘⇧P / ⌘⇧F are global shortcuts (see `useGlobalShortcuts`).

  const { mode, term } = modeOf(query);
  const tokened = tokenOf(query);
  const content = useContentSearch(nodes, term, shown && mode === "content");
  const mathCmd = mode === "commands" ? parseMathCommand(term) : null;
  const mathEval = useMathEval(mathCmd?.expr ?? "", shown && mathCmd !== null);

  const entries = React.useMemo(() => {
    if (!shown) return [];
    return Object.values(nodes).map((node) => ({
      node,
      path: getPath(nodes, node.id).join("/"),
    }));
  }, [shown, nodes]);

  // Rows change only when this component renders (query, files, hits), so
  // re-read their order after each render; set state only when it changed.
  const [quickKeys, setQuickKeys] = React.useState<ReadonlyMap<string, number>>(
    () => new Map(),
  );
  React.useLayoutEffect(() => {
    const values = quickKeyValues(listRef.current);
    const same =
      values.length === quickKeys.size &&
      values.every((v, i) => quickKeys.get(v) === i + 1);
    if (!same) setQuickKeys(new Map(values.map((v, i) => [v, i + 1])));
  });

  // CommandDialog renders its sr-only title outside the panel; mount it only
  // while open (or animating out) so the hidden heading does not linger.
  if (!open && !shown) return null;

  const close = () => dispatch(uiActions.quickOpenSet(false));

  const flushPending = () => {
    const next = pending.current;
    pending.current = null;
    next?.();
  };

  /** Closes, then runs `fn` once the dialog has let go of focus. */
  const runAfterClose = (fn: () => void) => {
    pending.current = fn;
    handoff.current = true;
    close();
    // Fallback in case the close-focus hook never fires.
    setTimeout(flushPending, EXIT_FALLBACK_MS);
  };

  const goTo = (id: string) => {
    dispatch(openFile(id));
    close();
  };

  const baseId = getTargetFolderId(nodes, selectedId);
  const active = activeId ? nodes[activeId] : undefined;
  const inCommands = mode === "commands";
  const chainSteps = inCommands ? parseChainCommand(term) : null;
  const createName = inCommands ? parseCreateCommand(term) : null;
  const linkCmd = inCommands ? parseLinkCommand(term) : null;
  const convertCmd = inCommands ? parseConvertCommand(term) : null;
  const themeCmd = inCommands ? parseThemeCommand(term) : null;
  const timerCmd = inCommands ? parseTimerCommand(term) : null;
  const randomCmd = inCommands ? parseRandomCommand(term) : null;
  const askCmd = inCommands ? parseAskCommand(term) : null;
  const mathTarget = mathCmd?.target
    ? planMathTarget(nodes, baseId, mathCmd.target)
    : null;
  const timerTarget = timerCmd?.target
    ? planTimerTarget(nodes, baseId, timerCmd.target)
    : null;
  const randomTarget = randomCmd?.target
    ? planRandomTarget(nodes, baseId, randomCmd.target)
    : null;
  /** Which argument command the box holds, for the body's cross-fade. */
  const tool = chainSteps
    ? "cmd"
    : createName !== null
      ? "create"
      : mathCmd
        ? "math"
        : linkCmd
          ? "link"
          : convertCmd
            ? "convert"
            : themeCmd
              ? "theme"
              : timerCmd
                ? "timer"
                : randomCmd
                  ? "random"
                  : askCmd
                    ? "ask"
                    : null;
  const enterLabel = chainSteps
    ? "run"
    : createName !== null
      ? "create"
      : mathCmd
        ? mathTarget?.ok
          ? "create"
          : "copy"
        : linkCmd
          ? "complete"
          : convertCmd
            ? "convert"
            : themeCmd
              ? "apply"
              : timerCmd
                ? timerTarget?.ok
                  ? "create"
                  : "start"
                : randomCmd
                  ? randomTarget?.ok
                    ? "create"
                    : "copy"
                  : askCmd
                    ? "ask"
                    : ENTER_LABEL[mode];
  const body = chainSteps ? (
    <ChainMode
      steps={chainSteps}
      nodes={nodes}
      baseId={baseId}
      onRun={() =>
        runAfterClose(() => void dispatch(runChain(baseId, chainSteps)))
      }
    />
  ) : createName !== null ? (
    <CreateMode
      name={createName}
      nodes={nodes}
      baseId={baseId}
      onOpen={goTo}
      onCreate={(path, type) =>
        runAfterClose(() => void dispatch(createAtPath(baseId, path, type)))
      }
    />
  ) : mathCmd ? (
    <MathMode
      cmd={mathCmd}
      result={mathEval}
      target={mathTarget}
      onComplete={switchTo}
      onCreate={(name) =>
        runAfterClose(
          () => void dispatch(createMathFile(baseId, name, mathCmd.expr)),
        )
      }
    />
  ) : linkCmd ? (
    <LinkMode
      cmd={linkCmd}
      nodes={nodes}
      entries={entries}
      onComplete={switchTo}
      onCreate={(sourceId, picks) =>
        runAfterClose(() => void dispatch(createLinkFile(sourceId, picks)))
      }
    />
  ) : convertCmd ? (
    <ConvertMode
      cmd={convertCmd}
      node={active?.type === "file" ? active : undefined}
      onConvert={(target, ready) => {
        if (!active) return;
        runAfterClose(
          () => void dispatch(convertNode(active.id, target, ready)),
        );
      }}
    />
  ) : themeCmd ? (
    <ThemeMode
      cmd={themeCmd}
      themes={themeEntries(entries)}
      onApply={(id) => {
        void dispatch(applyThemeFile(id));
        close();
      }}
      onDefault={() => {
        setActiveTheme(null);
        close();
      }}
      onComplete={switchTo}
    />
  ) : timerCmd ? (
    <TimerMode
      cmd={timerCmd}
      target={timerTarget}
      onStart={(label, ms) => {
        // Inside the key press, so the chime may play later.
        startQuickTimer(label, ms);
        close();
      }}
      onCreate={(name, label, ms) =>
        runAfterClose(
          () => void dispatch(createTimerFile(baseId, name, label, ms)),
        )
      }
      onComplete={switchTo}
    />
  ) : randomCmd ? (
    <RandomMode
      cmd={randomCmd}
      target={randomTarget}
      onComplete={switchTo}
      onCreate={(name, values) =>
        runAfterClose(
          () => void dispatch(createRandomFile(baseId, name, values)),
        )
      }
    />
  ) : askCmd ? (
    <AskMode
      cmd={askCmd}
      about={canAskAbout(active) ? active : undefined}
      hasKeys={hasKeyFile(nodes)}
      onAsk={(aboutId) =>
        runAfterClose(
          () => void dispatch(askInNewChat(baseId, askCmd.question, aboutId)),
        )
      }
    />
  ) : mode === "commands" ? (
    <CommandsMode
      term={term}
      commands={buildCommands(store.getState(), dispatch)}
      onRun={runAfterClose}
      onComplete={switchTo}
    />
  ) : mode === "content" ? (
    <ContentMode
      term={term}
      hits={content.hits}
      busy={content.busy}
      nodes={nodes}
      // After the palette has closed and handed focus back, so the find
      // bar the jump opens keeps the caret.
      onOpenHit={(hit) =>
        runAfterClose(() => dispatch(openContentHit(hit, term)))
      }
    />
  ) : mode === "help" ? (
    <HelpMode onPick={switchTo} />
  ) : (
    <FilesMode
      term={term}
      entries={entries}
      nodes={nodes}
      openIds={openIds}
      baseId={baseId}
      onOpen={goTo}
      onReveal={(id) => runAfterClose(() => dispatch(revealInExplorer(id)))}
      onCreate={(path, type) =>
        runAfterClose(() => void dispatch(createAtPath(baseId, path, type)))
      }
    />
  );

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => dispatch(uiActions.quickOpenSet(next))}
      title="Quick open"
      description="Go to a file, create one, run a command or search inside files"
      className="quick-open"
      contentProps={{
        "data-testid": "quick-open-dialog",
        overlayClassName: "quick-open__overlay",
        // ⌥1…⌥9 picks the numbered row, as if it were clicked. `code`, not
        // `key`: on a Mac ⌥1 types "¡".
        onKeyDown: (e) => {
          const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
          if (!digit || !e.altKey || e.metaKey || e.ctrlKey) return;
          const row = e.currentTarget.querySelector<HTMLElement>(
            `[cmdk-item][data-quick-key="${digit}"]`,
          );
          if (!row) return;
          e.preventDefault();
          row.click();
        },
        onAnimationEnd: (e) => {
          if (!open && e.target === e.currentTarget) setShown(false);
        },
        // Radix selects the field's text on open, so typing would wipe a
        // ":" / "#" prefix — put the caret after it instead.
        onOpenAutoFocus: (e) => {
          const input = inputRef.current;
          if (!input) return;
          e.preventDefault();
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        },
        onCloseAutoFocus: (e) => {
          if (!handoff.current) return;
          e.preventDefault();
          handoff.current = false;
          flushPending();
        },
      }}
      commandProps={{ shouldFilter: false, loop: true }}
      density="compact"
    >
      <CommandInput
        ref={inputRef}
        data-testid="quick-open-search-input"
        placeholder={tokened?.token.placeholder ?? PLACEHOLDER[mode]}
        value={tokened ? tokened.rest : query}
        onValueChange={(next) =>
          setQuery(tokened ? tokened.token.prefix + next : next)
        }
        // Backspace in an empty field turns the chip back into its text
        // (`:math`), so it can be edited or deleted like any other text.
        onKeyDown={(e) => {
          if (tokened && tokened.rest === "" && e.key === "Backspace") {
            e.preventDefault();
            setQuery(tokened.token.prefix.trimEnd());
          }
        }}
        leading={
          <AnimatePresence initial={false}>
            {tokened ? (
              <m.span
                key={tokened.token.id}
                className="quick-open__token"
                data-testid={`quick-open-${tokened.token.id}-token`}
                initial={{ opacity: 0, scale: 0.85, x: -4 }}
                animate={{ opacity: 1, scale: 1, x: 0, transition: quick }}
                exit={{ opacity: 0, scale: 0.85, transition: exit }}
              >
                {tokened.token.icon ? (
                  <tokened.token.icon
                    aria-hidden
                    className="quick-open__token-icon"
                  />
                ) : (
                  <FileIcon
                    name={tokened.token.file ?? ""}
                    unsized
                    className="quick-open__token-icon"
                  />
                )}
                {tokened.token.id}
              </m.span>
            ) : null}
          </AnimatePresence>
        }
      />
      <CommandList
        ref={listRef}
        className="quick-open__list"
        data-testid="quick-open-result-list"
      >
        {/* Each mode fades in rather than snapping over the last one. */}
        <m.div
          key={tool ?? mode}
          className="quick-open__body"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0, transition: quick }}
        >
          <QuickKeyContext value={quickKeys}>{body}</QuickKeyContext>
        </m.div>
      </CommandList>
      <footer className="quick-open__footer">
        <ScrollRow
          className="quick-open__rail"
          contentClassName="quick-open__track"
          label="footer"
          testId="quick-open-footer"
        >
          <ModeHint
            testId="quick-open-files-button"
            label="Files"
            active={mode === "files"}
            onClick={() => switchTo("")}
          />
          <ModeHint
            testId="quick-open-commands-button"
            label="Commands"
            prefix=":"
            active={mode === "commands"}
            onClick={() => switchTo(":")}
          />
          <ModeHint
            testId="quick-open-search-button"
            label="Search in files"
            prefix="#"
            active={mode === "content"}
            onClick={() => switchTo("#")}
          />
          <ModeHint
            testId="quick-open-help-button"
            label="Help"
            prefix="?"
            active={mode === "help"}
            onClick={() => switchTo("?")}
          />
          {/* Key hints give way to the status while `#` mode searches. */}
          <AnimatePresence initial={false} mode="wait">
            {mode === "content" && content.busy ? (
              <m.span
                key="busy"
                className="quick-open__status"
                data-testid="quick-open-busy-message"
                initial={{ opacity: 0, x: 4 }}
                animate={{ opacity: 1, x: 0, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
              >
                <IconLoader2 aria-hidden className="quick-open__spinner" />
                Searching…
              </m.span>
            ) : (
              <m.span
                key="keys"
                aria-hidden
                className="quick-open__keys"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
              >
                <span className="quick-open__shortcut quick-open__shortcut--extra">
                  <Kbd className="quick-open__cap">
                    <IconArrowUp className="quick-open__glyph" />
                  </Kbd>
                  <Kbd className="quick-open__cap">
                    <IconArrowDown className="quick-open__glyph" />
                  </Kbd>
                  select
                </span>
                <span className="quick-open__shortcut">
                  <Kbd className="quick-open__cap">
                    <IconCornerDownLeft className="quick-open__glyph" />
                  </Kbd>
                  {enterLabel}
                </span>
                <span className="quick-open__shortcut">
                  <AltKey />
                  <Kbd className="quick-open__cap">1</Kbd>
                  <span className="quick-open__range">–</span>
                  <Kbd className="quick-open__cap">9</Kbd>
                  jump
                </span>
                <span className="quick-open__shortcut quick-open__shortcut--extra">
                  <Kbd>esc</Kbd>
                  close
                </span>
              </m.span>
            )}
          </AnimatePresence>
        </ScrollRow>
      </footer>
    </CommandDialog>
  );
}

function ModeHint({
  testId,
  label,
  prefix,
  active,
  onClick,
}: {
  testId: string;
  label: string;
  prefix?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Toggle
      size="sm"
      data-testid={testId}
      pressed={active}
      className="quick-open__hint"
      onPressedChange={onClick}
    >
      {/* One pill slides between the modes. */}
      {active ? (
        <m.span
          aria-hidden
          layoutId="quick-open-mode-pill"
          transition={glide}
          className="quick-open__pill"
        />
      ) : null}
      {prefix ? <Kbd className="quick-open__key">{prefix}</Kbd> : null}
      {label}
    </Toggle>
  );
}

/* ── Files ──────────────────────────────────────────────────────────── */

function FilesMode({
  term,
  entries,
  nodes,
  openIds,
  baseId,
  onOpen,
  onReveal,
  onCreate,
}: {
  term: string;
  entries: Array<{ node: FsNode; path: string }>;
  nodes: Record<string, FsNode>;
  openIds: string[];
  baseId: string | null;
  onOpen: (id: string) => void;
  onReveal: (id: string) => void;
  onCreate: (path: string, type: NodeType) => void;
}) {
  const files = entries.filter((e) => e.node.type === "file");
  const disabledKinds = useDisabledKinds();

  if (!term) {
    const recent = [...files].sort(
      (a, b) => b.node.updatedAt - a.node.updatedAt,
    );
    const tabs = openIds.flatMap((id) =>
      recent.filter((e) => e.node.id === id),
    );
    const rest = recent
      .filter((e) => !openIds.includes(e.node.id))
      .slice(0, MAX_FILES);
    return (
      <>
        <PaletteEmpty
          title="No files yet"
          hint="Type a name, like notes or todo.md, and press Enter to create it."
          testId="quick-open-empty-message"
        />
        {tabs.length ? (
          <CommandGroup heading="Open tabs">
            {/* The heading says they are open — no per-row marker. */}
            {tabs.map(({ node, path }, i) => (
              <FileItem
                key={node.id}
                node={node}
                path={path}
                index={i}
                onOpen={onOpen}
              />
            ))}
          </CommandGroup>
        ) : null}
        {rest.length ? (
          <CommandGroup heading="Recently edited">
            {rest.map(({ node, path }, i) => (
              <FileItem
                key={node.id}
                node={node}
                path={path}
                index={tabs.length + i}
                onOpen={onOpen}
              />
            ))}
          </CommandGroup>
        ) : null}
      </>
    );
  }

  const openBonus = (n: FsNode) => (openIds.includes(n.id) ? 50 : 0);
  const fileHits = rankNodes(files, term, openBonus).slice(0, MAX_FILES);
  const folderHits = rankNodes(
    entries.filter((e) => e.node.type === "folder"),
    term,
    () => 0,
  ).slice(0, MAX_FOLDERS);

  // A path already taken by the same kind of node is listed above — no row.
  const creates = createOptions(nodes, baseId, term, disabledKinds).filter(
    (c) => !c.existingId,
  );
  const createGroup = creates.length ? (
    <CommandGroup
      heading={`Create in ${creates[0].location || "workspace root"}`}
    >
      {creates.map((c) => (
        <CreateItem
          key={`${c.type}:${c.path}`}
          option={c}
          onCreate={onCreate}
        />
      ))}
    </CommandGroup>
  ) : null;
  const nothingFound = !fileHits.length && !folderHits.length;

  return (
    <>
      <PaletteEmpty
        title={<>No files match “{term}”</>}
        hint="Check the spelling, or type a full name to create it."
        testId="quick-open-empty-message"
      />
      {/* With no match, Create goes first so Enter makes the file. */}
      {nothingFound ? createGroup : null}
      {fileHits.length ? (
        <CommandGroup heading="Files">
          {fileHits.map(({ item, nameIdx, pathIdx }) => (
            <FileItem
              key={item.node.id}
              node={item.node}
              path={item.path}
              nameIdx={nameIdx}
              pathIdx={pathIdx}
              isOpen={openIds.includes(item.node.id)}
              onOpen={onOpen}
            />
          ))}
        </CommandGroup>
      ) : null}
      {folderHits.length ? (
        <CommandGroup heading="Folders">
          {folderHits.map(({ item, nameIdx, pathIdx }) => (
            <PaletteItem
              key={item.node.id}
              value={`folder:${item.node.id}`}
              data-testid={`quick-open-folder-item-${item.node.id}`}
              onSelect={() => onReveal(item.node.id)}
            >
              <FolderIcon open={false} />
              <span className="quick-open__label">
                <Highlight text={item.node.name} indices={nameIdx} />
              </span>
              <span className="quick-open__detail">
                {pathIdx ? (
                  <Highlight text={item.path} indices={pathIdx} />
                ) : (
                  parentOf(item.path)
                )}
              </span>
            </PaletteItem>
          ))}
        </CommandGroup>
      ) : null}
      {nothingFound ? null : createGroup}
    </>
  );
}

function FileItem({
  node,
  path,
  nameIdx,
  pathIdx,
  isOpen,
  index,
  onOpen,
}: {
  node: FsNode;
  path: string;
  nameIdx?: number[];
  pathIdx?: number[];
  /** Marks a search hit that is already open in a tab. */
  isOpen?: boolean;
  /** Entrance stagger position; see {@link PaletteItem}. */
  index?: number;
  onOpen: (id: string) => void;
}) {
  return (
    <PaletteItem
      value={`file:${node.id}`}
      index={index}
      data-testid={`quick-open-file-item-${node.id}`}
      onSelect={() => onOpen(node.id)}
    >
      <FileIcon name={node.name} />
      <span className="quick-open__label">
        <Highlight text={node.name} indices={nameIdx} />
        {isOpen ? (
          <span
            role="img"
            aria-label="Open in a tab"
            title="Open in a tab"
            className="quick-open__dot"
          />
        ) : null}
      </span>
      <span className="quick-open__detail">
        {pathIdx ? <Highlight text={path} indices={pathIdx} /> : parentOf(path)}
      </span>
    </PaletteItem>
  );
}

type CreateOption = {
  type: NodeType;
  path: string;
  name: string;
  location: string;
  newFolders: number;
  error: string | null;
  existingId: string | null;
};

/**
 * The create rows for a typed term: `notes` → `notes.md` + folder `notes`;
 * `notes.c` → `notes.csv`; `a/b/` → folder `a/b`. A path already taken by
 * the same kind of node gives an "open" row instead.
 */
function createOptions(
  nodes: Record<string, FsNode>,
  baseId: string | null,
  term: string,
  disabledKinds: ReadonlySet<FileKind>,
): CreateOption[] {
  const folderOnly = term.endsWith("/");
  const slash = term.lastIndexOf("/", folderOnly ? term.length - 2 : undefined);
  const dir = term.slice(0, slash + 1);
  const leaf = term
    .slice(slash + 1)
    .replace(/\/$/, "")
    .trim();
  if (!leaf) return [];

  const make = (path: string, type: NodeType): CreateOption => {
    const plan = planCreate(nodes, baseId, path, type);
    return {
      type,
      path,
      name: plan.name,
      location: plan.location,
      newFolders: plan.folders.length,
      error: plan.error,
      existingId: plan.existingId,
    };
  };

  if (folderOnly) return [make(term, "folder")];

  // Every creatable format the typed name can still become: `notes` → all,
  // `notes.c` → `.csv`, `notes.md` (complete) → just itself.
  const completions = suggestFileNames(leaf, disabledKinds);
  const files = completions.length
    ? completions.map((name) => make(dir + name, "file"))
    : [make(dir + leaf, "file")];
  // A dotted name is clearly a file; otherwise a folder is just as likely,
  // so it sits right under the default (.md) row.
  return leaf.includes(".")
    ? files
    : [files[0], make(dir + leaf, "folder"), ...files.slice(1)];
}

function CreateItem({
  option,
  onCreate,
}: {
  option: CreateOption;
  onCreate: (path: string, type: NodeType) => void;
}) {
  const isFile = option.type === "file";
  const qualifier = isFile
    ? `file-item-${extensionOf(option.name) || "none"}`
    : "folder-item";
  const extra = option.newFolders
    ? ` · +${option.newFolders} folder${option.newFolders > 1 ? "s" : ""}`
    : "";
  return (
    <PaletteItem
      value={`create-${option.type}:${option.path}`}
      data-testid={`quick-open-create-${qualifier}`}
      disabled={Boolean(option.error)}
      onSelect={() => onCreate(option.path, option.type)}
    >
      {isFile ? (
        <FileIcon name={option.name} />
      ) : (
        <IconFolderPlus aria-hidden />
      )}
      <span className="quick-open__label">
        <strong className="quick-open__name">{option.name}</strong>
      </span>
      {option.error ? (
        <span
          className="quick-open__error"
          data-testid={`quick-open-create-${qualifier}-error-message`}
        >
          {option.error}
        </span>
      ) : (
        <span className="quick-open__detail">
          {isFile ? KIND_LABEL[kindOf(option.name)] : "Folder"}
          {extra}
        </span>
      )}
    </PaletteItem>
  );
}

/* ── Commands ───────────────────────────────────────────────────────── */

function CommandsMode({
  term,
  commands,
  onRun,
  onComplete,
}: {
  term: string;
  commands: PaletteCommand[];
  onRun: (fn: () => void) => void;
  onComplete: (query: string) => void;
}) {
  const overrides = useAppSelector((s) => s.settings.keymap);
  /** The chord bound to the global shortcut with this id, if any. */
  const keysOf = (id: string) => {
    const shortcut = GLOBAL_SHORTCUTS.find((s) => s.id === id);
    return shortcut ? effectiveKeys(shortcut, overrides) : "";
  };
  const ranked = commands
    .flatMap((command) => {
      if (!term)
        return [{ command, score: 0, idx: undefined as number[] | undefined }];
      const byLabel = fuzzyMatch(term, command.label, { strict: true });
      if (byLabel)
        return [{ command, score: byLabel.score + 300, idx: byLabel.indices }];
      const byKeyword = command.keywords
        ? fuzzyMatch(term, command.keywords, { strict: true })
        : null;
      return byKeyword
        ? [{ command, score: byKeyword.score, idx: undefined }]
        : [];
    })
    .sort((a, b) => b.score - a.score);

  const groups = term
    ? [{ heading: "Commands", items: ranked }]
    : (["File", "Tabs", "Workspace"] as const).map((g) => ({
        heading: g,
        items: ranked.filter((r) => r.command.group === g),
      }));
  // Stagger only the full, untyped list, in on-screen order.
  const order = new Map(
    groups.flatMap((g) => g.items).map((r, i) => [r.command.id, i]),
  );

  return (
    <>
      <PaletteEmpty
        title={<>No commands match “{term}”</>}
        hint="Check the spelling, or start with one of these:"
        actions={
          <>
            {[
              ":create ",
              ":link ",
              ":cmd ",
              ":math ",
              ":timer ",
              ":ask ",
              "?",
            ].map((q) => (
              <button
                key={q}
                type="button"
                className="quick-open__suggest"
                data-testid={`quick-open-empty-${q.replace(/\W/g, "") || "help"}-button`}
                onClick={() => onComplete(q)}
              >
                {q.trim()}
              </button>
            ))}
          </>
        }
        testId="quick-open-empty-message"
      />
      {groups.map((group) =>
        group.items.length ? (
          <CommandGroup key={group.heading} heading={group.heading}>
            {group.items.map(({ command, idx }) => (
              <PaletteItem
                key={command.id}
                value={`cmd:${command.id}`}
                index={term ? undefined : order.get(command.id)}
                data-testid={`quick-open-command-item-${command.id}`}
                onSelect={() =>
                  command.complete !== undefined
                    ? onComplete(command.complete)
                    : onRun(command.run)
                }
              >
                <command.icon aria-hidden />
                <span className="quick-open__label">
                  <Highlight text={command.label} indices={idx} />
                </span>
                {keysOf(command.id) ? (
                  <KeyCaps chord={keysOf(command.id)} />
                ) : null}
              </PaletteItem>
            ))}
          </CommandGroup>
        ) : null,
      )}
    </>
  );
}

/* ── :cmd ───────────────────────────────────────────────────────────── */

/**
 * `:cmd step and step` — lists each step with what it will do (or why it
 * can't), checked in order so later steps see earlier ones' files; Enter
 * runs them all once every step is ready.
 */
function ChainMode({
  steps,
  nodes,
  baseId,
  onRun,
}: {
  steps: ChainStep[];
  nodes: Record<string, FsNode>;
  baseId: string | null;
  onRun: () => void;
}) {
  const plans = planChain(nodes, baseId, steps);
  const problems = plans.filter((p) => p.error).length;
  const ready = plans.length > 0 && problems === 0;

  return (
    <>
      <div
        className="quick-open__usage"
        data-testid="quick-open-cmd-usage-message"
      >
        cmd <span className={usagePart(true)}>command</span> and{" "}
        <span className={usagePart(false)}>command</span> …
        <span className="quick-open__detail">steps: create, link</span>
      </div>
      <PaletteEmpty
        title="Chain commands with “and”"
        hint="Like: create money.json and link money.json with money.yml"
        testId="quick-open-empty-message"
      />
      {plans.length ? (
        <CommandGroup heading="Run">
          <PaletteItem
            value="cmd:run"
            data-testid="quick-open-cmd-run-item"
            disabled={!ready}
            onSelect={onRun}
          >
            <IconStack2 aria-hidden />
            <span className="quick-open__label">
              <strong className="quick-open__name">
                Run {plans.length} command{plans.length > 1 ? "s" : ""}
              </strong>
            </span>
            <span className="quick-open__detail">
              {ready
                ? "in order, left to right"
                : `fix ${problems} step${problems > 1 ? "s" : ""} first`}
            </span>
          </PaletteItem>
        </CommandGroup>
      ) : null}
      {plans.length ? (
        <CommandGroup heading="Steps">
          {plans.map((plan, i) => (
            <PaletteItem
              key={i}
              value={`cmd:step:${i}`}
              data-testid={`quick-open-cmd-step-item-${i}`}
              disabled
            >
              {plan.error ? (
                <IconCircleX aria-hidden />
              ) : (
                <IconCircleCheck aria-hidden />
              )}
              <span className="quick-open__label">
                <strong className="quick-open__name">
                  {i + 1}. {plan.step.kind}
                </strong>
              </span>
              {plan.error ? (
                <span
                  className="quick-open__error"
                  data-testid={`quick-open-cmd-step-item-${i}-error-message`}
                >
                  {plan.error}
                </span>
              ) : (
                <span className="quick-open__detail">{plan.summary}</span>
              )}
            </PaletteItem>
          ))}
        </CommandGroup>
      ) : null}
    </>
  );
}

/* ── :create ────────────────────────────────────────────────────────── */

/**
 * `:create name` — makes a file (or, with a trailing `/`, a folder) in the
 * selected folder, the same rows as typing a new name in file mode: `notes`
 * → `notes.md` first, then every other format; `a/b/c.md` adds the missing
 * folders. A name already taken offers to open that file instead.
 */
function CreateMode({
  name,
  nodes,
  baseId,
  onOpen,
  onCreate,
}: {
  name: string;
  nodes: Record<string, FsNode>;
  baseId: string | null;
  onOpen: (id: string) => void;
  onCreate: (path: string, type: NodeType) => void;
}) {
  const disabledKinds = useDisabledKinds();
  const options = createOptions(nodes, baseId, name, disabledKinds);
  const location =
    options[0]?.location ||
    planCreate(nodes, baseId, "untitled", "file").location ||
    "workspace root";
  const existing = options.flatMap((o) => {
    const node = o.existingId ? nodes[o.existingId] : undefined;
    return node?.type === "file" ? [node] : [];
  });
  const creates = options.filter((o) => !o.existingId);

  return (
    <>
      <div
        className="quick-open__usage"
        data-testid="quick-open-create-usage-message"
      >
        create <span className={usagePart(true)}>name</span>
        <span className="quick-open__detail">
          in {location} · no extension makes .md · end with / for a folder
        </span>
      </div>
      <PaletteEmpty
        title="Type a name to create"
        hint="Like notes.md, todo, or docs/plan.md — missing folders are made too."
        testId="quick-open-empty-message"
      />
      {existing.length ? (
        <CommandGroup heading="Already exists">
          {existing.map((node) => (
            <PaletteItem
              key={node.id}
              value={`create-open:${node.id}`}
              data-testid={`quick-open-create-open-item-${node.id}`}
              onSelect={() => onOpen(node.id)}
            >
              <FileIcon name={node.name} />
              <span className="quick-open__label">
                <strong className="quick-open__name">{node.name}</strong>
              </span>
              <span className="quick-open__detail">Open</span>
            </PaletteItem>
          ))}
        </CommandGroup>
      ) : null}
      {creates.length ? (
        <CommandGroup heading={`Create in ${location}`}>
          {creates.map((c) => (
            <CreateItem
              key={`${c.type}:${c.path}`}
              option={c}
              onCreate={onCreate}
            />
          ))}
        </CommandGroup>
      ) : null}
    </>
  );
}

/* ── :link ──────────────────────────────────────────────────────────── */

/**
 * `:link source with target,target` — completes the segment being typed with
 * the files it accepts (sources first, then the targets that source can
 * write, existing or new), and creates the `.link` file.
 */
function LinkMode({
  cmd,
  nodes,
  entries,
  onComplete,
  onCreate,
}: {
  cmd: LinkCommand;
  nodes: Record<string, FsNode>;
  entries: Entry[];
  onComplete: (query: string) => void;
  onCreate: (sourceId: string, picks: LinkPick[]) => void;
}) {
  const plan = planLink(nodes, entries, cmd);
  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-link-usage-message"
    >
      link{" "}
      <span className={usagePart(cmd.stage === "source" || !plan.source)}>
        source
      </span>{" "}
      with{" "}
      <span
        className={usagePart(cmd.stage === "target" && Boolean(plan.source))}
      >
        target,target
      </span>
      <span className="quick-open__detail">
        {plan.source
          ? `${plan.source.name} writes ${targetExtensions(plan.source)}`
          : "sources: .env .json .toml .yaml .yml .math .md .calendar"}
      </span>
    </div>
  );

  if (!plan.source) {
    const typed = cmd.stage === "source" ? cmd.partial : cmd.sourceText;
    const suggestions = sourceSuggestions(entries, typed);
    return (
      <>
        {usage}
        {cmd.stage === "target" && plan.sourceError ? (
          <div
            className="quick-open__notice"
            data-testid="quick-open-link-source-error-message"
          >
            {plan.sourceError}
          </div>
        ) : null}
        <PaletteEmpty
          title="No file here can be a link source"
          hint="Sources are .env .json .toml .yaml .yml .math .md and .calendar files."
          testId="quick-open-empty-message"
        />
        {suggestions.length ? (
          <CommandGroup heading="Source — the file targets are written from">
            {suggestions.map((s) => (
              <SuggestionItem
                key={suggestionKey(s)}
                suggestion={s}
                onSelect={(token) => onComplete(linkQuery(token, []))}
              />
            ))}
          </CommandGroup>
        ) : null}
      </>
    );
  }

  const source = plan.source;
  const suggestions = targetSuggestions(
    nodes,
    entries,
    source,
    plan,
    cmd.partial,
  );
  const errors = plan.targets.flatMap((t) => (t.kind === "error" ? [t] : []));
  // A half-typed segment is not a problem while something still completes it.
  const typing = cmd.partial ? plan.targets.at(-1) : undefined;
  const shownErrors = errors.filter(
    (e) => e !== typing || suggestions.length === 0,
  );
  const picks = plan.targets.flatMap((t): LinkPick[] =>
    t.kind === "existing"
      ? [{ id: t.node.id }]
      : t.kind === "new"
        ? [{ name: t.name }]
        : [],
  );
  const ready = picks.length > 0 && errors.length === 0;
  const summary = plan.targets
    .flatMap((t) =>
      t.kind === "existing"
        ? [t.node.name]
        : t.kind === "new"
          ? [`${t.name} (new)`]
          : [],
    )
    .join(", ");

  const runGroup = (
    <CommandGroup heading="Create">
      <PaletteItem
        value="link:create"
        data-testid="quick-open-link-create-item"
        disabled={!ready}
        onSelect={() => onCreate(source.id, picks)}
      >
        <FileIcon name="new.link" />
        <span className="quick-open__label">
          <strong className="quick-open__name">Create link</strong>
        </span>
        <span className="quick-open__detail">
          {ready
            ? `${source.name} → ${summary}`
            : errors.length
              ? `fix or finish “${errors[0]!.text}” first`
              : "pick at least one target below"}
        </span>
      </PaletteItem>
    </CommandGroup>
  );

  // Enter runs as soon as the line is complete; until then the suggestions
  // lead, so Enter completes the segment being typed.
  return (
    <>
      {usage}
      {ready ? runGroup : null}
      {shownErrors.length ? (
        <CommandGroup heading="Problems">
          {shownErrors.map((e, i) => (
            <PaletteItem
              key={`${e.text}:${i}`}
              value={`link:error:${i}`}
              data-testid={`quick-open-link-error-item-${i}`}
              disabled
            >
              <FileIcon name={e.text} />
              <span className="quick-open__label">{e.text}</span>
              <span className="quick-open__error">{e.message}</span>
            </PaletteItem>
          ))}
        </CommandGroup>
      ) : null}
      {suggestions.length ? (
        <CommandGroup heading={`Targets ${source.name} can write`}>
          {suggestions.map((s) => (
            <SuggestionItem
              key={suggestionKey(s)}
              suggestion={s}
              onSelect={(token) =>
                onComplete(
                  `${linkQuery(cmd.sourceText, [...cmd.targetTexts, token])},`,
                )
              }
            />
          ))}
        </CommandGroup>
      ) : null}
      {ready ? null : runGroup}
    </>
  );
}

function suggestionKey(s: Suggestion) {
  return s.kind === "existing" ? s.entry.node.id : `new:${s.name}`;
}

function SuggestionItem({
  suggestion: s,
  onSelect,
}: {
  suggestion: Suggestion;
  onSelect: (token: string) => void;
}) {
  if (s.kind === "new") {
    return (
      <PaletteItem
        value={`link:new:${s.name}`}
        data-testid={`quick-open-link-new-item-${s.name}`}
        onSelect={() => onSelect(s.name)}
      >
        <FileIcon name={s.name} />
        <span className="quick-open__label">{s.name}</span>
        <span className="quick-open__badge">new</span>
        <span className="quick-open__detail">{s.label}</span>
      </PaletteItem>
    );
  }
  const { node, path } = s.entry;
  return (
    <PaletteItem
      value={`link:file:${node.id}`}
      data-testid={`quick-open-link-file-item-${node.id}`}
      onSelect={() => onSelect(s.token)}
    >
      <FileIcon name={node.name} />
      <span className="quick-open__label">
        <Highlight text={node.name} indices={s.idx} />
      </span>
      <span className="quick-open__detail">{parentOf(path)}</span>
    </PaletteItem>
  );
}

/* ── :math ──────────────────────────────────────────────────────────── */

/** Examples offered before anything is typed; a click fills them in. */
const MATH_TRIES = ["1 + 1", "5 km to mile", "20% of 80"] as const;

/**
 * `:math 1 + 1` shows the answer (Enter copies it); `:math 1 + 1 > name`
 * creates `name.math` holding the expression. The answer row stays first
 * until a file is named, then the create row leads so Enter makes it.
 */
function MathMode({
  cmd,
  result,
  target,
  onComplete,
  onCreate,
}: {
  cmd: MathCommand;
  result: ReturnType<typeof useMathEval>;
  target: ReturnType<typeof planMathTarget> | null;
  onComplete: (query: string) => void;
  onCreate: (name: string) => void;
}) {
  const [copied, setCopied] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 1400);
    return () => clearTimeout(timer);
  }, [copied]);

  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-math-usage-message"
    >
      math <span className={usagePart(cmd.target === null)}>expression</span>{" "}
      &gt; <span className={usagePart(cmd.target !== null)}>file.math</span>
      <span className="quick-open__detail">units · % · functions</span>
    </div>
  );

  if (!cmd.expr) {
    return (
      <>
        {usage}
        <div
          className="quick-open__notice"
          data-testid="quick-open-math-hint-message"
        >
          Try{" "}
          {MATH_TRIES.map((expr) => (
            <button
              key={expr}
              type="button"
              className="quick-open__suggest"
              data-testid={`quick-open-math-try-${expr.replace(/\W+/g, "-")}-button`}
              onClick={() => onComplete(mathQuery(expr))}
            >
              {expr}
            </button>
          ))}
        </div>
      </>
    );
  }

  const canCopy = result.state === "value";
  const answerKey =
    result.state === "value" ? `v:${result.display}` : result.state;
  const answerText =
    result.state === "value"
      ? result.display
      : result.state === "loading"
        ? "…"
        : result.state === "graph"
          ? "ƒ(x)"
          : result.state === "error"
            ? result.message
            : "";
  const kind =
    result.state === "value" || result.state === "graph"
      ? result.kind
      : "Expression";
  const reading =
    canCopy && copied === result.copy ? (
      <>
        <SuccessCheck className="quick-open__glyph" />
        <TextSwap>Copied</TextSwap>
      </>
    ) : result.state === "value" ? (
      result.reading
    ) : result.state === "graph" ? (
      "Curve — save to plot"
    ) : result.state === "error" ? (
      (result.hint ?? "Error")
    ) : (
      "…"
    );

  // Calculator card: the expression and its answer side by side, split by
  // a hairline the arrow interrupts; a pill under each names it — the
  // operation ("Sum") and the answer in words ("Two"). The answer and its
  // pill slide in afresh whenever they change.
  const answerRow = (
    <CommandGroup heading="Calculator">
      <PaletteItem
        value="math:answer"
        variant="card"
        data-testid="quick-open-math-answer-item"
        disabled={!canCopy}
        onSelect={() => {
          if (result.state !== "value") return;
          void navigator.clipboard?.writeText(result.copy);
          setCopied(result.copy);
        }}
      >
        <div className="quick-open__calc">
          <div className="quick-open__calc-side">
            <span className="quick-open__calc-value" title={cmd.expr}>
              {cmd.expr}
            </span>
            <span className="quick-open__calc-pill">{kind}</span>
          </div>
          <div aria-hidden className="quick-open__calc-split">
            <span className="quick-open__calc-rule" />
            <IconArrowRight className="quick-open__calc-arrow" />
            <span className="quick-open__calc-rule" />
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            <m.div
              key={answerKey}
              className="quick-open__calc-side"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: quick }}
              exit={{ opacity: 0, y: -6, transition: exit }}
            >
              <span
                className={
                  result.state === "error"
                    ? "quick-open__calc-value quick-open__calc-value--error"
                    : "quick-open__calc-value"
                }
                data-testid="quick-open-math-answer-message"
                title={answerText}
              >
                {answerText}
              </span>
              <span className="quick-open__calc-pill" aria-live="polite">
                {reading}
              </span>
            </m.div>
          </AnimatePresence>
        </div>
      </PaletteItem>
    </CommandGroup>
  );

  const saveGroup = (
    <CommandGroup heading="Save">
      {target ? (
        <PaletteItem
          value="math:create"
          data-testid="quick-open-math-create-item"
          disabled={!target.ok}
          onSelect={() => target.ok && onCreate(target.name)}
        >
          <FileIcon name={target.name} />
          <span className="quick-open__label">
            <strong className="quick-open__name">Create {target.name}</strong>
          </span>
          {target.ok ? (
            <span className="quick-open__detail">opens with {cmd.expr}</span>
          ) : (
            <span
              className="quick-open__error"
              data-testid="quick-open-math-create-item-error-message"
            >
              {target.message}
            </span>
          )}
        </PaletteItem>
      ) : (
        <PaletteItem
          value="math:save"
          data-testid="quick-open-math-save-item"
          disabled={cmd.target === ""}
          onSelect={() => onComplete(mathQuery(cmd.expr, ""))}
        >
          <IconFilePlus aria-hidden />
          <span className="quick-open__label">Save to a .math file…</span>
          <span className="quick-open__detail">
            {cmd.target === ""
              ? "type a name after >, e.g. test"
              : `add > name, e.g. ${mathQuery(cmd.expr, "test.math").slice(1)}`}
          </span>
        </PaletteItem>
      )}
    </CommandGroup>
  );

  return (
    <>
      {usage}
      {target?.ok ? saveGroup : null}
      {answerRow}
      {target?.ok ? null : saveGroup}
    </>
  );
}

/* ── Search in files ────────────────────────────────────────────────── */

function ContentMode({
  term,
  hits,
  busy,
  nodes,
  onOpenHit,
}: {
  term: string;
  hits: ReturnType<typeof useContentSearch>["hits"];
  busy: boolean;
  nodes: Record<string, FsNode>;
  /** Opens the hit's file and jumps to the match. */
  onOpenHit: (hit: ContentHit) => void;
}) {
  if (term.length < 2) {
    return (
      <div className="quick-open__intro">
        <EmptyState
          compact
          art={<MatchArt />}
          title="Search inside your files"
          testId="quick-open-content-hint-message"
        >
          Type 2+ characters. Word, Excel, PDF and secret files are skipped.
        </EmptyState>
      </div>
    );
  }
  const files = new Set(hits.map((h) => h.fileId)).size;
  return (
    <>
      {busy ? (
        <CommandEmpty>
          <span className="quick-open__notice">Searching…</span>
        </CommandEmpty>
      ) : (
        <PaletteEmpty
          title={<>Nothing inside your files matches “{term}”</>}
          hint="Search is case-insensitive; Word, Excel, PDF and secret files are skipped."
          testId="quick-open-empty-message"
        />
      )}
      {hits.length ? (
        <CommandGroup
          heading={`${hits.length} match${hits.length > 1 ? "es" : ""} in ${files} file${files > 1 ? "s" : ""}`}
        >
          {hits.map((hit) => {
            const node = nodes[hit.fileId];
            if (!node) return null;
            return (
              <PaletteItem
                key={hit.id}
                value={`hit:${hit.id}`}
                data-testid={`quick-open-content-item-${hit.id}`}
                onSelect={() => onOpenHit(hit)}
              >
                <FileIcon name={node.name} />
                <span className="quick-open__label quick-open__label--fixed">
                  {node.name}
                  <span className="quick-open__line">:{hit.line}</span>
                </span>
                <span className="quick-open__snippet">
                  {hit.text.slice(0, hit.start)}
                  <mark className="quick-open__match">
                    {hit.text.slice(hit.start, hit.end)}
                  </mark>
                  {hit.text.slice(hit.end)}
                </span>
              </PaletteItem>
            );
          })}
        </CommandGroup>
      ) : null}
    </>
  );
}

/* ── Help ───────────────────────────────────────────────────────────── */

const MOD = IS_MAC ? "⌘" : "Ctrl+";

const HELP = [
  {
    id: "files",
    prefix: "",
    icon: IconSearch,
    label: "Go to a file or folder",
    detail: `${MOD}P · type any part of a name or path`,
  },
  {
    id: "create",
    prefix: "",
    icon: IconFilePlus,
    label: "Create a file or folder",
    detail:
      "type notes/2026/todo — missing folders are made too; no extension = .md",
  },
  {
    id: "commands",
    prefix: ":",
    icon: IconCommand,
    label: "Run a command",
    detail: `${MOD}⇧P · rename, duplicate, download, close tabs…`,
  },
  {
    id: "link",
    prefix: ":link ",
    icon: IconWand,
    label: "Link files",
    detail: "link config.json > config.yml,.env — keeps targets in step",
  },
  {
    id: "math",
    prefix: ":math ",
    icon: IconMathFunction,
    label: "Calculate",
    detail: "math 1 + 1 — Enter copies; add > test.math to save it",
  },
  {
    id: "convert",
    prefix: ":convert ",
    icon: IconTransform,
    label: "Convert the active file",
    detail: "convert yaml — adds the copy next to the file",
  },
  {
    id: "theme",
    prefix: ":theme ",
    icon: IconPalette,
    label: "Switch app theme",
    detail: "theme ocean — applies any .theme file of the workspace",
  },
  {
    id: "timer",
    prefix: ":timer ",
    icon: IconAlarm,
    label: "Start a timer",
    detail: "timer 25m focus — add > focus.timer to save it",
  },
  {
    id: "random",
    prefix: ":random ",
    icon: IconDice5,
    label: "Pick at random",
    detail: "random pizza, sushi, tacos · random 1-100 · random 6",
  },
  {
    id: "ask",
    prefix: ":ask ",
    icon: IconMessageQuestion,
    label: "Ask AI",
    detail: "ask why is the sky blue — answers in a new .chat",
  },
  {
    id: "content",
    prefix: "#",
    icon: IconFileSearch,
    label: "Search inside files",
    detail: `${MOD}⇧F · full-text across every text file`,
  },
] as const;

function HelpMode({ onPick }: { onPick: (query: string) => void }) {
  return (
    <CommandGroup heading="Modes">
      {HELP.map((h, i) => (
        <PaletteItem
          key={h.id}
          value={`help:${h.id}`}
          index={i}
          data-testid={`quick-open-help-item-${h.id}`}
          onSelect={() => onPick(h.prefix)}
        >
          <h.icon aria-hidden />
          {h.prefix ? <Kbd className="quick-open__key">{h.prefix}</Kbd> : null}
          <span className="quick-open__label">{h.label}</span>
          <span className="quick-open__detail">{h.detail}</span>
        </PaletteItem>
      ))}
      <PaletteItem
        value="help:close"
        index={HELP.length}
        data-testid="quick-open-help-item-close"
        onSelect={() => onPick("")}
      >
        <IconHelp aria-hidden />
        <span className="quick-open__label">Back to files</span>
      </PaletteItem>
    </CommandGroup>
  );
}
