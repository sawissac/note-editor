import {
  CaseSensitive,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Regex,
  Replace,
  ReplaceAll,
  WholeWord,
  X,
} from "lucide-react";
import { AnimatePresence, m, useAnimate } from "motion/react";
import * as React from "react";

import { Unfold } from "@/components/unfold";
import {
  buildPattern,
  type FindCount,
  type FindQuery,
  livePanes,
  paneSources,
  replacementFor,
  type SearchPane,
  type SearchSource,
  subscribeRegistry,
} from "@/features/editors/dual-search/core";
import { cn } from "@/lib/cn";
import { enter, exit, glide, quick } from "@/lib/motion";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { uiActions } from "@/store/ui-slice";

/** Quiet time after an edit before results refresh. */
const REFRESH_MS = 120;
/** A search-result jump waits this long for its file's pane. */
const JUMP_WAIT_MS = 5000;
/** …and keeps re-landing on its match this long (late editor sources). */
const JUMP_HOLD_MS = 1200;
/** How long "Replaced 4 in 2 files" stays up. */
const STATUS_MS = 2600;

/**
 * Dual search: one find & replace bar over every editor pane on screen —
 * both halves of a split at once, or the single open file. Opened with
 * ⌘/Ctrl+F (⌘/Ctrl+⌥+F with the replace row), rebindable in `app.keymap`.
 *
 * Matches are counted per pane (a chip per file, which also takes a pane
 * out of the search); Enter / Shift+Enter step through them across both
 * panes in reading order. Replace rewrites the current match, Replace all
 * every match in every included pane. Text an editor owns (Markdown, code)
 * is replaced through that editor, so it is undoable and saves as usual;
 * other panes replace inside their text fields, and text they only display
 * is found but left alone (the chip says how much).
 *
 * Results follow edits live. The query and toggles outlive the bar, so
 * reopening it picks up where you left off.
 *
 * Search-result jumps (`uiActions.findSeeded`, from the explorer's
 * "Search inside files" and quick open's `#` mode) open the bar with the
 * result's text and land on its occurrence in that file's pane once the
 * pane has rendered.
 *
 * Keys in the bar: Enter / Shift+Enter next / previous, ⌥C / ⌥W / ⌥R match
 * case / whole word / regex, Esc closes (focus goes back where it was). In
 * the replace field: Enter replaces, ⌘/Ctrl+Enter replaces all.
 *
 * CSS: BEM block `dual-search` (`src/styles/dual-search.css`), plus the
 * `::highlight(dual-search)` layer and Monaco's `dual-search-mark`.
 *
 * Test ids: `dual-search-*` (see data-test-id-list.md).
 */
export function DualSearchBar() {
  const find = useAppSelector((s) => s.ui.find);
  const [query, setQuery] = React.useState<FindQuery>({
    text: "",
    matchCase: false,
    wholeWord: false,
    regex: false,
  });
  const [replacement, setReplacement] = React.useState("");
  const [excluded, setExcluded] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );
  return (
    <AnimatePresence>
      {find.open ? (
        <Bar
          key="dual-search"
          seq={find.seq}
          replaceOpen={find.replace}
          query={query}
          onQuery={setQuery}
          replacement={replacement}
          onReplacement={setReplacement}
          excluded={excluded}
          onExcluded={setExcluded}
        />
      ) : null}
    </AnimatePresence>
  );
}

type PaneResult = {
  pane: SearchPane;
  included: boolean;
  sources: { source: SearchSource; count: FindCount }[];
  total: number;
  replaceable: number;
};

type Hit = { source: SearchSource; local: number };

function Bar({
  seq,
  replaceOpen,
  query,
  onQuery,
  replacement,
  onReplacement,
  excluded,
  onExcluded,
}: {
  seq: number;
  replaceOpen: boolean;
  query: FindQuery;
  onQuery: React.Dispatch<React.SetStateAction<FindQuery>>;
  replacement: string;
  onReplacement: (value: string) => void;
  excluded: ReadonlySet<string>;
  onExcluded: (value: ReadonlySet<string>) => void;
}) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const findRef = React.useRef<HTMLInputElement>(null);
  const replaceRef = React.useRef<HTMLInputElement>(null);
  const returnFocus = React.useRef<HTMLElement | null>(null);
  const [shakeScope, shake] = useAnimate<HTMLDivElement>();
  const [results, setResults] = React.useState<PaneResult[]>([]);
  const [current, setCurrent] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [registryVersion, setRegistryVersion] = React.useState(0);
  const hits = React.useRef<Hit[]>([]);
  const rows = React.useRef<PaneResult[]>([]);
  const currentRef = React.useRef<number | null>(null);

  /**
   * A search-result jump waiting for its file's pane (`ui.find.seed`). It
   * is applied on every run until it has held for {@link JUMP_HOLD_MS}
   * (editors register late and recount), and dropped after
   * {@link JUMP_WAIT_MS} if the pane never shows a match.
   */
  const jump = React.useRef<{
    fileId: string;
    index: number;
    until: number;
    appliedAt: number | null;
  } | null>(null);

  // Latest inputs for the search engine below, which runs from callbacks.
  const live = React.useRef({ query, excluded });
  live.current = { query, excluded };

  /**
   * Searches every included pane and repaints. `reset` starts again at the
   * first match (a new query); otherwise the current index is kept.
   * `reveal` scrolls the current match into view — never on a background
   * refresh, so typing in an editor with the bar open does not jump.
   */
  const run = React.useCallback(
    ({ reset, reveal }: { reset: boolean; reveal: boolean }) => {
      const { query, excluded } = live.current;
      const built = buildPattern(query);
      const pattern = built instanceof RegExp ? built : null;
      setError(built && !(built instanceof RegExp) ? built.error : null);
      const next: PaneResult[] = [];
      const flat: Hit[] = [];
      for (const pane of livePanes()) {
        const included = !excluded.has(pane.key);
        const row: PaneResult = {
          pane,
          included,
          sources: [],
          total: 0,
          replaceable: 0,
        };
        for (const source of paneSources(pane)) {
          const count = source.find(included ? pattern : null);
          row.sources.push({ source, count });
          row.total += count.total;
          row.replaceable += count.replaceable;
          for (let i = 0; i < count.total; i++) flat.push({ source, local: i });
        }
        next.push(row);
      }
      hits.current = flat;
      rows.current = next;
      let index = reset ? 0 : (currentRef.current ?? 0);
      const pending = jump.current;
      const now = Date.now();
      if (
        pending &&
        (now > pending.until ||
          (pending.appliedAt !== null &&
            now - pending.appliedAt > JUMP_HOLD_MS))
      ) {
        jump.current = null;
      } else if (pending) {
        let offset = 0;
        for (const row of next) {
          if (row.pane.key === pending.fileId && row.total > 0) {
            index = offset + Math.min(pending.index, row.total - 1);
            reveal = true;
            pending.appliedAt ??= now;
            break;
          }
          offset += row.total;
        }
      }
      index = flat.length ? Math.min(index, flat.length - 1) : -1;
      const chosen = index < 0 ? null : index;
      currentRef.current = chosen;
      setCurrent(chosen);
      setResults(next);
      paintAll(next, chosen === null ? null : flat[chosen], reveal);
    },
    [],
  );

  const paintAll = (rows: PaneResult[], hit: Hit | null, reveal: boolean) => {
    for (const row of rows) {
      for (const { source } of row.sources) {
        const mine = hit?.source === source;
        source.paint(mine ? hit.local : null, reveal && mine);
      }
    }
  };

  const goTo = (index: number) => {
    // Stepping by hand ends a pending jump.
    jump.current = null;
    const flat = hits.current;
    if (!flat.length) {
      void shake(
        shakeScope.current,
        { x: [0, -5, 5, -3, 0] },
        { duration: 0.28 },
      );
      return;
    }
    const wrapped = (index + flat.length) % flat.length;
    currentRef.current = wrapped;
    setCurrent(wrapped);
    paintAll(rows.current, flat[wrapped], true);
  };

  // Panes and editors coming and going (split opened, editor mounted).
  React.useEffect(
    () => subscribeRegistry(() => setRegistryVersion((v) => v + 1)),
    [],
  );

  // Follow edits: every source reports content changes; refresh after a
  // short quiet spell. Cleanup clears every pane's paint when the bar closes.
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => run({ reset: false, reveal: false }),
        REFRESH_MS,
      );
    };
    const offs = livePanes().flatMap((pane) =>
      paneSources(pane).map((source) => source.subscribe(schedule)),
    );
    run({ reset: false, reveal: false });
    return () => {
      clearTimeout(timer);
      for (const off of offs) off();
    };
  }, [registryVersion, run]);

  // A new query or toggle: search again from the first match.
  React.useEffect(() => {
    run({ reset: true, reveal: true });
  }, [query, excluded, run]);

  // Each ⌘F: seed from the selection, focus and select the find field.
  React.useEffect(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      !active.closest(".dual-search") &&
      active !== document.body
    ) {
      returnFocus.current = active;
    }
    const jumpSeed = store.getState().ui.find.seed;
    if (jumpSeed) {
      // Opened from a search result: find its text, land on its match.
      jump.current = {
        fileId: jumpSeed.fileId,
        index: jumpSeed.index,
        until: Date.now() + JUMP_WAIT_MS,
        appliedAt: null,
      };
      onQuery({
        text: jumpSeed.text,
        matchCase: false,
        wholeWord: false,
        regex: false,
      });
      dispatch(uiActions.findSeedHandled());
    } else {
      const seed = selectionSeed();
      if (seed) onQuery((q) => ({ ...q, text: seed }));
    }
    requestAnimationFrame(() => {
      findRef.current?.focus();
      findRef.current?.select();
    });
  }, [seq, onQuery, store, dispatch]);

  React.useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), STATUS_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const close = () => {
    dispatch(uiActions.findClosed());
    const back = returnFocus.current;
    if (back?.isConnected) back.focus({ preventScroll: true });
  };

  const toggle = (key: "matchCase" | "wholeWord" | "regex") =>
    onQuery((q) => ({ ...q, [key]: !q[key] }));

  const currentHit = current === null ? null : hits.current[current];
  const canReplaceCurrent =
    !!currentHit && currentHit.source.canReplace(currentHit.local);
  const total = hits.current.length;
  const replaceableTotal = results.reduce(
    (sum, row) => sum + (row.included ? row.replaceable : 0),
    0,
  );

  const replaceOne = () => {
    if (!currentHit || !canReplaceCurrent) return;
    const before = hits.current.length;
    currentHit.source.replace(
      currentHit.local,
      replacementFor(query, replacement),
    );
    run({ reset: false, reveal: true });
    // The replacement still matches (say "a" → "aa"): step past it.
    if (hits.current.length >= before && currentRef.current !== null) {
      goTo(currentRef.current + 1);
    }
  };

  const replaceAll = () => {
    if (!replaceableTotal) return;
    const text = replacementFor(query, replacement);
    let done = 0;
    let files = 0;
    for (const row of results) {
      if (!row.included) continue;
      let inPane = 0;
      for (const { source, count } of row.sources) {
        if (count.replaceable) inPane += source.replaceAll(text);
      }
      done += inPane;
      if (inPane) files++;
    }
    setStatus(
      `Replaced ${done} ${done === 1 ? "match" : "matches"} in ${files} ${files === 1 ? "file" : "files"}`,
    );
    run({ reset: true, reveal: false });
  };

  const onFieldKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.altKey && !e.metaKey && !e.ctrlKey) {
      const option = { KeyC: "matchCase", KeyW: "wholeWord", KeyR: "regex" }[
        e.code
      ] as "matchCase" | "wholeWord" | "regex" | undefined;
      if (option) {
        e.preventDefault();
        toggle(option);
      }
    }
  };

  const countLabel = error
    ? "Invalid pattern"
    : !query.text
      ? ""
      : total
        ? `${(current ?? 0) + 1} of ${total}`
        : "No results";

  return (
    <m.div
      role="search"
      aria-label="Find in open files"
      className="dual-search"
      data-testid="dual-search-bar"
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
      exit={{ opacity: 0, y: -6, scale: 0.97, transition: exit }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          close();
        }
      }}
    >
      <div className="dual-search__row">
        <button
          type="button"
          className="dual-search__button"
          aria-label={replaceOpen ? "Hide replace" : "Show replace"}
          aria-expanded={replaceOpen}
          title={replaceOpen ? "Hide replace" : "Show replace (⌘⌥F)"}
          data-testid="dual-search-replace-toggle-button"
          onClick={() => dispatch(uiActions.findReplaceSet(!replaceOpen))}
        >
          <m.span
            className="dual-search__chevron"
            animate={{ rotate: replaceOpen ? 90 : 0 }}
            transition={glide}
          >
            <ChevronRight aria-hidden className="dual-search__icon" />
          </m.span>
        </button>
        <div
          ref={shakeScope}
          className={cn(
            "dual-search__field",
            (error || (query.text && !total)) && "dual-search__field--invalid",
          )}
        >
          <input
            ref={findRef}
            className="dual-search__input"
            placeholder="Find in open files"
            aria-label="Find"
            aria-invalid={!!error}
            spellCheck={false}
            value={query.text}
            data-testid="dual-search-find-input"
            onChange={(e) => onQuery((q) => ({ ...q, text: e.target.value }))}
            onKeyDown={(e) => {
              onFieldKey(e);
              if (e.key === "Enter") {
                e.preventDefault();
                goTo((current ?? -1) + (e.shiftKey ? -1 : 1));
              }
            }}
          />
          <OptionButton
            label="Match case (⌥C)"
            active={query.matchCase}
            testId="dual-search-case-button"
            onClick={() => toggle("matchCase")}
          >
            <CaseSensitive aria-hidden className="dual-search__icon" />
          </OptionButton>
          <OptionButton
            label="Whole word (⌥W)"
            active={query.wholeWord}
            testId="dual-search-word-button"
            onClick={() => toggle("wholeWord")}
          >
            <WholeWord aria-hidden className="dual-search__icon" />
          </OptionButton>
          <OptionButton
            label="Regular expression (⌥R)"
            active={query.regex}
            testId="dual-search-regex-button"
            onClick={() => toggle("regex")}
          >
            <Regex aria-hidden className="dual-search__icon" />
          </OptionButton>
        </div>
        <span
          className={cn(
            "dual-search__count",
            countLabel && !total && "dual-search__count--empty",
          )}
          aria-live="polite"
          title={error ?? undefined}
          data-testid="dual-search-count"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={countLabel}
              className="dual-search__count-text"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: quick }}
              exit={{ opacity: 0, y: -6, transition: exit }}
            >
              {countLabel}
            </m.span>
          </AnimatePresence>
        </span>
        <button
          type="button"
          className="dual-search__button"
          aria-label="Previous match"
          title="Previous match (⇧Enter)"
          disabled={!total}
          data-testid="dual-search-prev-button"
          onClick={() => goTo((current ?? 0) - 1)}
        >
          <ChevronUp aria-hidden className="dual-search__icon" />
        </button>
        <button
          type="button"
          className="dual-search__button"
          aria-label="Next match"
          title="Next match (Enter)"
          disabled={!total}
          data-testid="dual-search-next-button"
          onClick={() => goTo((current ?? -1) + 1)}
        >
          <ChevronDown aria-hidden className="dual-search__icon" />
        </button>
        <button
          type="button"
          className="dual-search__button"
          aria-label="Close"
          title="Close (Esc)"
          data-testid="dual-search-close-button"
          onClick={close}
        >
          <X aria-hidden className="dual-search__icon" />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {replaceOpen ? (
          <Unfold
            key="replace"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: enter }}
            exit={{ height: 0, opacity: 0, transition: exit }}
            onAnimationComplete={() => replaceRef.current?.focus()}
          >
            <div className="dual-search__row dual-search__row--replace">
              <div className="dual-search__field">
                <input
                  ref={replaceRef}
                  className="dual-search__input"
                  placeholder={
                    query.regex ? "Replace ($1 for groups)" : "Replace"
                  }
                  aria-label="Replace"
                  spellCheck={false}
                  value={replacement}
                  data-testid="dual-search-replace-input"
                  onChange={(e) => onReplacement(e.target.value)}
                  onKeyDown={(e) => {
                    onFieldKey(e);
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (e.metaKey || e.ctrlKey) replaceAll();
                    else replaceOne();
                  }}
                />
              </div>
              <button
                type="button"
                className="dual-search__action"
                title={
                  currentHit && !canReplaceCurrent
                    ? "This match is display text — it can be found, not replaced"
                    : "Replace this match (Enter)"
                }
                disabled={!canReplaceCurrent}
                data-testid="dual-search-replace-button"
                onClick={replaceOne}
              >
                <Replace aria-hidden className="dual-search__icon" />
                Replace
              </button>
              <button
                type="button"
                className="dual-search__action"
                title="Replace every match in both files (⌘Enter)"
                disabled={!replaceableTotal}
                data-testid="dual-search-replace-all-button"
                onClick={replaceAll}
              >
                <ReplaceAll aria-hidden className="dual-search__icon" />
                All
              </button>
            </div>
          </Unfold>
        ) : null}
      </AnimatePresence>

      {results.length ? (
        <div className="dual-search__panes">
          {results.map((row, i) => (
            <PaneChip
              key={row.pane.key}
              index={i}
              row={row}
              active={
                !!currentHit &&
                row.sources.some((s) => s.source === currentHit.source)
              }
              onToggle={() => {
                const next = new Set(excluded);
                if (next.has(row.pane.key)) next.delete(row.pane.key);
                else next.add(row.pane.key);
                onExcluded(next);
              }}
            />
          ))}
          <AnimatePresence>
            {status ? (
              <m.span
                key={status}
                role="status"
                className="dual-search__status"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
              >
                {status}
              </m.span>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}
    </m.div>
  );
}

function OptionButton({
  label,
  active,
  testId,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  testId: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "dual-search__option",
        active && "dual-search__option--active",
      )}
      aria-label={label}
      aria-pressed={active}
      title={label}
      data-testid={testId}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * One pane's tally: the file name and its match count. Pressing it takes
 * the pane out of the search (and back). The pane holding the current
 * match is marked; matches that can only be found, not replaced, are
 * counted separately.
 */
function PaneChip({
  index,
  row,
  active,
  onToggle,
}: {
  index: number;
  row: PaneResult;
  active: boolean;
  onToggle: () => void;
}) {
  const findOnly = row.total - row.replaceable;
  return (
    <m.button
      layout
      transition={glide}
      type="button"
      className={cn(
        "dual-search__pane",
        active && "dual-search__pane--current",
        !row.included && "dual-search__pane--excluded",
      )}
      aria-pressed={row.included}
      title={
        row.included
          ? `Searching ${row.pane.label} — press to leave it out`
          : `Leaving out ${row.pane.label} — press to search it`
      }
      data-testid={`dual-search-pane-${index}-button`}
      onClick={onToggle}
    >
      <span className="dual-search__pane-name">{row.pane.label}</span>
      {row.included ? (
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span
            key={row.total}
            className="dual-search__pane-count"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: glide }}
            exit={{ opacity: 0, scale: 0.6, transition: exit }}
          >
            {row.total}
          </m.span>
        </AnimatePresence>
      ) : (
        <span className="dual-search__pane-note">off</span>
      )}
      {row.included && findOnly > 0 ? (
        <span
          className="dual-search__pane-note"
          title={`${findOnly} in display text — found, not replaceable`}
        >
          {findOnly} read-only
        </span>
      ) : null}
    </m.button>
  );
}

/** A short single-line selection to seed the find field with. */
function selectionSeed() {
  for (const pane of livePanes()) {
    for (const source of paneSources(pane)) {
      const text = source.selectedText?.() ?? "";
      if (text && text.length <= 200 && !/[\r\n]/.test(text)) return text;
    }
  }
  return "";
}
