import { IconArrowRight, IconPlus } from "@tabler/icons-react";
import { Search } from "lucide-react";
import { m } from "motion/react";
import { Tabs } from "radix-ui";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap } from "@/components/craft/swap";
import { Input } from "@/components/ui/input";
import type { GuidePick } from "@/features/editors/string-builder/assist";
import {
  COMMON_PIECES,
  GUIDE_EXAMPLES,
  GUIDE_RULES,
} from "@/features/editors/string-builder/guide-content";
import { TemplateCode } from "@/features/editors/string-builder/TemplateCode";
import { cn } from "@/lib/cn";
import { enter, glide } from "@/lib/motion";
import { isCoarsePointer } from "@/lib/use-media-query";
import {
  CHANGERS,
  changerExample,
  changerSample,
  MAKERS,
  pieceCode,
  type StringPiece,
} from "@/lib/string-functions";

export type GuideTab = "pieces" | "changes" | "examples" | "basics";

/** For buttons elsewhere in the panel that lead into the guide. */
export type BuilderGuideHandle = {
  /** Opens a tab at its first group, ready to search. */
  show: (tab: GuideTab) => void;
};

const TABS: { id: GuideTab; label: string; hint?: string }[] = [
  // What a click does in these two depends on the cursor: see `targets`.
  { id: "pieces", label: "Insert" },
  { id: "changes", label: "Change" },
  {
    id: "examples",
    label: "Examples",
    hint: "Ready-made templates. Click one to put it at your cursor.",
  },
  {
    id: "basics",
    label: "How to use",
    hint: "The whole language in seven rules. Click one to try it.",
  },
];

/** Groups that are not headings of the pieces themselves. */
const COMMON = "Common";
const ALL = "All";

/** One thing the guide lists. */
type GuideRow = {
  /** Unique over the whole guide; also part of its test id. */
  id: string;
  tab: GuideTab;
  group?: string;
  /** Listed under {@link COMMON} too. */
  common?: boolean;
  title: string;
  text: string;
  pick: GuidePick;
  /** What a click writes; for a piece it is only named in the tooltip. */
  code: React.ReactNode;
  tip?: string;
  result?: React.ReactNode;
  /** Everything the search looks at, in small letters. */
  words: string;
};

const words = (...parts: (string | undefined)[]) =>
  parts.filter(Boolean).join(" ").toLowerCase();

function pieceRow(piece: StringPiece): GuideRow {
  const code = pieceCode(piece);
  return {
    id: `${piece.kind}-${piece.name.toLowerCase()}`,
    tab: piece.kind === "make" ? "pieces" : "changes",
    group: piece.group,
    common: COMMON_PIECES.has(piece.name),
    title: piece.label,
    text: piece.summary,
    pick: { kind: "piece", piece },
    code: null,
    tip: piece.kind === "make" ? `{{ ${code} }}` : `| ${code}`,
    result:
      piece.kind === "make" ? (
        piece.example
      ) : (
        <>
          {piece.from === undefined ? null : (
            <>
              <span className="builder-guide__before">
                {changerSample(piece)}
              </span>
              <IconArrowRight
                className="builder-guide__arrow"
                aria-label="becomes"
              />
            </>
          )}
          {changerExample(piece)}
        </>
      ),
    words: words(
      piece.name,
      piece.label,
      piece.summary,
      piece.group,
      ...(piece.aliases ?? []),
    ),
  };
}

const REPEAT_ROW: GuideRow = {
  id: "repeat",
  tab: "pieces",
  common: true,
  title: "Repeat text",
  text: "Writes your selected text, or the piece at your cursor, several times.",
  pick: { kind: "repeat" },
  code: null,
  tip: "{{ repeat(3) }} … {{ end }}",
  result: "a, a, a",
  words: words("repeat again loop times lines copies list rows"),
};

function guideRows(): GuideRow[] {
  return [
    REPEAT_ROW,
    ...MAKERS.map(pieceRow),
    ...CHANGERS.map(pieceRow),
    ...GUIDE_EXAMPLES.map((example): GuideRow => ({
      id: `example-${example.id}`,
      tab: "examples",
      title: example.title,
      text: example.text,
      pick: { kind: "code", code: example.code },
      code: <TemplateCode code={example.code.trimEnd()} />,
      words: words(example.title, example.text),
    })),
    ...GUIDE_RULES.map((rule): GuideRow => ({
      id: `rule-${rule.id}`,
      tab: "basics",
      title: rule.title,
      text: rule.text,
      pick: { kind: "code", code: rule.code },
      code: <TemplateCode code={rule.code} />,
      result: rule.result,
      words: words(rule.title, rule.text),
    })),
  ];
}

/** Rows arrive one after another when a tab opens. */
const LIST = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.022 } },
};
const ROW = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: enter },
};

/** Rows under their group headings, in the order they are listed. */
function grouped(rows: GuideRow[], heading: (row: GuideRow) => string) {
  const groups = new Map<string, GuideRow[]>();
  for (const row of rows) {
    const key = heading(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups];
}

/**
 * The list in the string builder's panel: every piece to insert and every
 * change, ready-made templates, and how the language works. Clicking any row
 * puts it into the text; the search looks through all of them.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: owns the open tab, the group, the search and the tick a
 * row shows after a click. Pieces and changes open on the common ones, with
 * their other groups as chips. The line above the list says what a click
 * will do at the cursor. While there is a search, matches from every tab are
 * listed under the tab's name; Enter picks the first one. Results of changes
 * are worked out by the changes themselves, so they are never out of date.
 * Memoized: the panel renders with every cursor move.
 *
 * Accessibility: a tab list with arrow-key navigation; chips are toggle
 * buttons; every row is a button.
 *
 * Test ids: `builder-guide-search-input`, `builder-guide-<tab>-tab`,
 * `builder-guide-target-message`, `builder-guide-group-<group>-button`,
 * `builder-guide-list`, `builder-guide-row-<id>`,
 * `builder-guide-empty-message`.
 *
 * CSS classes: BEM blocks `builder-guide` and `builder-chip`
 * (`src/styles/string-builder.css`).
 *
 * @example
 * ```tsx
 * <BuilderGuide
 *   ref={guide}
 *   insertTarget="Click one to put it at your cursor."
 *   changeTarget="Click one to add it to {{ name }}."
 *   onPick={insertAtCursor}
 * />
 * ```
 */
export const BuilderGuide = React.memo(function BuilderGuide({
  ref,
  insertTarget,
  changeTarget,
  onPick,
}: {
  ref?: React.Ref<BuilderGuideHandle>;
  /** What a click on a piece will do now, as a sentence. */
  insertTarget: string;
  /** What a click on a change will do now, as a sentence. */
  changeTarget: string;
  /**
   * Fires on a click on a row, and on Enter in the search.
   * @param pick - the piece or code to put into the text
   */
  onPick: (pick: GuidePick) => void;
}) {
  const [tab, setTab] = React.useState<GuideTab>("pieces");
  const [group, setGroup] = React.useState(COMMON);
  const search = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  const [picked, setPicked] = React.useState<string | null>(null);
  const marker = React.useId();
  const [rows] = React.useState(guideRows);

  React.useEffect(() => {
    if (!picked) return;
    const timer = setTimeout(() => setPicked(null), 1100);
    return () => clearTimeout(timer);
  }, [picked]);

  const open = (next: GuideTab) => {
    setTab(next);
    setGroup(COMMON);
    setQuery("");
  };
  React.useImperativeHandle(ref, () => ({
    show: (next) => {
      open(next);
      // On touch the keyboard would cover the list.
      if (!isCoarsePointer()) search.current?.focus();
    },
  }));

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const searching = terms.length > 0;
  const inTab = rows.filter((row) => row.tab === tab);
  const names = [...new Set(inTab.flatMap((row) => row.group ?? []))];
  const chips = searching || !names.length ? [] : [COMMON, ...names, ALL];
  const shown = searching
    ? rows.filter((row) => terms.every((term) => row.words.includes(term)))
    : chips.length === 0 || group === ALL
      ? inTab
      : inTab.filter((row) =>
          group === COMMON ? row.common : row.group === group,
        );
  const groups = grouped(shown, (row) => {
    if (searching) return TABS.find(({ id }) => id === row.tab)!.label;
    return group === ALL ? (row.group ?? "") : "";
  });
  const targets: Partial<Record<GuideTab, string>> = {
    pieces: insertTarget,
    changes: changeTarget,
  };
  const hint = searching
    ? `${shown.length} ${shown.length === 1 ? "match" : "matches"}. Enter picks the first.`
    : (targets[tab] ?? TABS.find(({ id }) => id === tab)!.hint);

  const pick = (row: GuideRow) => {
    setPicked(row.id);
    onPick(row.pick);
  };

  const list = (
    <m.div
      key={searching ? "search" : `${tab}-${group}`}
      className="builder-guide__list"
      data-testid="builder-guide-list"
      variants={LIST}
      initial="hidden"
      animate="shown"
    >
      {groups.map(([heading, items]) => (
        <div key={heading} className="builder-guide__group">
          {heading ? (
            <h3 className="builder-guide__group-title">{heading}</h3>
          ) : null}
          {items.map((row) => (
            <m.button
              key={row.id}
              type="button"
              className="builder-guide__row"
              data-testid={`builder-guide-row-${row.id}`}
              variants={ROW}
              title={row.tip}
              onClick={() => pick(row)}
            >
              <span className="builder-guide__name">
                <span className="builder-guide__title">{row.title}</span>
                {row.result && !row.code ? (
                  <span className="builder-guide__example">{row.result}</span>
                ) : null}
              </span>
              <IconSwap
                id={picked === row.id ? "done" : "add"}
                className={cn(
                  "builder-guide__add",
                  picked === row.id && "builder-guide__add--done",
                )}
              >
                {picked === row.id ? (
                  <SuccessCheck />
                ) : (
                  <IconPlus className="builder-guide__plus" aria-hidden />
                )}
              </IconSwap>
              <span className="builder-guide__text">{row.text}</span>
              {row.code ? (
                <span className="builder-guide__code">{row.code}</span>
              ) : null}
              {row.result && row.code ? (
                <span className="builder-guide__result">{row.result}</span>
              ) : null}
            </m.button>
          ))}
        </div>
      ))}
      {shown.length === 0 ? (
        <p
          className="builder-guide__empty"
          data-testid="builder-guide-empty-message"
        >
          Nothing matches “{query.trim()}”. Try a simpler word, like capital,
          number or date.
        </p>
      ) : null}
    </m.div>
  );

  return (
    <Tabs.Root
      className="builder-guide"
      value={tab}
      onValueChange={(next) => open(next as GuideTab)}
    >
      <div className="builder-guide__head">
        <Input
          ref={search}
          icon={Search}
          value={query}
          placeholder="Find a piece or a change"
          aria-label="Find a piece or a change"
          data-testid="builder-guide-search-input"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !searching || !shown[0]) return;
            event.preventDefault();
            pick(shown[0]);
          }}
        />
        <Tabs.List className="builder-guide__tabs" aria-label="Guide">
          {TABS.map(({ id, label }) => {
            const current = tab === id && !searching;
            return (
              <Tabs.Trigger
                key={id}
                value={id}
                className={cn(
                  "builder-guide__tab",
                  current && "builder-guide__tab--current",
                )}
                data-testid={`builder-guide-${id}-tab`}
                // Also leaves a search when its own tab is clicked.
                onClick={() => setQuery("")}
              >
                {current ? (
                  <m.span
                    layoutId={`${marker}-tab`}
                    className="builder-guide__marker"
                    transition={glide}
                  />
                ) : null}
                <span className="builder-guide__tab-label">{label}</span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>
      </div>
      <Tabs.Content value={tab} className="builder-guide__body" tabIndex={-1}>
        <p
          className="builder-guide__hint"
          data-testid="builder-guide-target-message"
        >
          {hint}
        </p>
        {chips.length ? (
          <div className="builder-guide__chips" role="group" aria-label="Show">
            {chips.map((name) => (
              <button
                key={name}
                type="button"
                className={cn(
                  "builder-chip",
                  group === name && "builder-chip--current",
                )}
                aria-pressed={group === name}
                data-testid={`builder-guide-group-${name.toLowerCase().replaceAll(" ", "-")}-button`}
                onClick={() => setGroup(name)}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}
        {list}
      </Tabs.Content>
    </Tabs.Root>
  );
});
