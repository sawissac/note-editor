import {
  IconAlarm,
  IconArrowRight,
  IconArrowsShuffle,
  IconFilePlus,
  IconMessageQuestion,
  IconPalette,
  IconPaperclip,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap, TextSwap } from "@/components/craft/swap";
import { CommandGroup } from "@/components/ui/command";
import { getActiveThemeSource } from "@/lib/color-themes";
import {
  type ConvertGroup,
  type ConvertTarget,
  convertedName,
  convertTargetsOf,
} from "@/lib/convert-targets";
import { FileIcon } from "@/lib/file-icons";
import { fuzzyMatch } from "@/lib/fuzzy";
import { exit, quick } from "@/lib/motion";
import type { FileContent } from "@/lib/storage";
import { formatDuration } from "@/lib/timer-doc";
import type { FsNode } from "@/store/fs-slice";
import { type AskCommand, chatNameFor } from "@/features/workspace/ask-command";
import type { FileTargetPlan } from "@/features/workspace/command-target";
import {
  type ConvertCommand,
  useConvertChecks,
} from "@/features/workspace/convert-command";
import {
  Highlight,
  PaletteEmpty,
  PaletteItem,
  parentOf,
  usagePart,
} from "@/features/workspace/quick-open-parts";
import {
  describeSpec,
  drawRandom,
  type RandomCommand,
  randomQuery,
} from "@/features/workspace/random-command";
import type { ThemeCommand } from "@/features/workspace/theme-command";
import {
  type TimerCommand,
  timerLabel,
  timerQuery,
} from "@/features/workspace/timer-command";

/**
 * The argument commands of quick open that act on the app rather than on
 * files: `:convert`, `:theme`, `:timer`, `:random` and `:ask`. Each is a
 * mode of the `:` box (see `QuickOpen.tsx`), parsed by its own
 * `*-command.ts`. CSS: BEM block `quick-open`.
 */

type Entry = { node: FsNode; path: string };

/** Example chips shown before anything is typed; a click fills one in. */
function TryChips({
  testId,
  tries,
  onPick,
  children,
}: {
  testId: string;
  tries: ReadonlyArray<{ text: string; query: string }>;
  onPick: (query: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="quick-open__notice" data-testid={`${testId}-hint-message`}>
      {children ?? "Try"}{" "}
      {tries.map((t) => (
        <button
          key={t.text}
          type="button"
          className="quick-open__suggest"
          data-testid={`${testId}-try-${t.text.replace(/\W+/g, "-")}-button`}
          onClick={() => onPick(t.query)}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}

/** A `quick-open__notice` line (errors and hints between rows). */
function Notice({
  testId,
  children,
}: {
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="quick-open__notice" data-testid={testId}>
      {children}
    </div>
  );
}

/** Clears a "Copied" mark a moment after it is set. */
function useCopied() {
  const [copied, setCopied] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  return [copied, setCopied] as const;
}

/**
 * The `> name.ext` part of an argument command: a "Create name.ext" row
 * once a name is typed, else a row that adds `> ` to start one.
 */
function SaveGroup({
  testId,
  ext,
  target,
  typed,
  opensWith,
  example,
  onStart,
  onCreate,
}: {
  testId: string;
  ext: string;
  target: FileTargetPlan | null;
  /** What follows `>` (null: no `>` yet). */
  typed: string | null;
  /** Detail for the create row: what the new file holds. */
  opensWith: string;
  /** Detail for the start row: the full line with `> name`. */
  example: string;
  onStart: () => void;
  onCreate: (name: string) => void;
}) {
  return (
    <CommandGroup heading="Save">
      {target ? (
        <PaletteItem
          value={`${testId}:create`}
          data-testid={`quick-open-${testId}-create-item`}
          disabled={!target.ok}
          onSelect={() => target.ok && onCreate(target.name)}
        >
          <FileIcon name={target.name} />
          <span className="quick-open__label">
            <strong className="quick-open__name">Create {target.name}</strong>
          </span>
          {target.ok ? (
            <span className="quick-open__detail">{opensWith}</span>
          ) : (
            <span
              className="quick-open__error"
              data-testid={`quick-open-${testId}-create-item-error-message`}
            >
              {target.message}
            </span>
          )}
        </PaletteItem>
      ) : (
        <PaletteItem
          value={`${testId}:save`}
          data-testid={`quick-open-${testId}-save-item`}
          disabled={typed === ""}
          onSelect={onStart}
        >
          <IconFilePlus aria-hidden />
          <span className="quick-open__label">Save to a .{ext} file…</span>
          <span className="quick-open__detail">
            {typed === "" ? "type a name after >, e.g. test" : example}
          </span>
        </PaletteItem>
      )}
    </CommandGroup>
  );
}

/* ── :convert ───────────────────────────────────────────────────────── */

const CONVERT_GROUPS: Record<ConvertGroup, string> = {
  data: "Data",
  document: "Document",
  image: "Image",
  pdf: "PDF",
};

/**
 * `:convert` lists the formats the active file converts to (filtered by
 * what is typed); Enter adds the converted copy next to the file. Quick text
 * conversions are tried as the list opens, so one that can't hold the data
 * shows disabled with its reason.
 */
export function ConvertMode({
  cmd,
  node,
  onConvert,
}: {
  cmd: ConvertCommand;
  /** The active file, if any. */
  node: FsNode | undefined;
  onConvert: (target: ConvertTarget, ready: FileContent | undefined) => void;
}) {
  const targets = React.useMemo(
    () => (node ? convertTargetsOf(node.name) : []),
    [node],
  );
  const checks = useConvertChecks(node, targets, true);

  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-convert-usage-message"
    >
      convert{" "}
      <span className="quick-open__usage-part">{node?.name ?? "file"}</span> to{" "}
      <span className={usagePart(true)}>format</span>
      <span className="quick-open__detail">a copy is added next to it</span>
    </div>
  );

  if (!node) {
    return (
      <>
        {usage}
        <Notice testId="quick-open-convert-no-file-message">
          Open a file first — :convert works on the active tab.
        </Notice>
      </>
    );
  }
  if (!targets.length) {
    return (
      <>
        {usage}
        <Notice testId="quick-open-convert-no-targets-message">
          {node.name} has no other formats to convert to.
        </Notice>
      </>
    );
  }

  const hits = targets.flatMap((target) => {
    if (!cmd.term) return [{ target, idx: undefined as number[] | undefined }];
    const byLabel = fuzzyMatch(cmd.term, target.label);
    if (byLabel) return [{ target, idx: byLabel.indices }];
    return fuzzyMatch(cmd.term, `${target.id} ${CONVERT_GROUPS[target.group]}`)
      ? [{ target, idx: undefined }]
      : [];
  });
  const groups = (Object.keys(CONVERT_GROUPS) as ConvertGroup[]).flatMap(
    (group) => {
      const items = hits.filter((h) => h.target.group === group);
      return items.length ? [{ group, items }] : [];
    },
  );

  return (
    <>
      {usage}
      <PaletteEmpty
        title={
          <>
            {node.name} doesn't convert to “{cmd.term}”
          </>
        }
        hint={`It converts to ${targets.map((t) => t.label).join(", ")}.`}
        testId="quick-open-empty-message"
      />
      {groups.map(({ group, items }) => (
        <CommandGroup key={group} heading={CONVERT_GROUPS[group]}>
          {items.map(({ target, idx }) => {
            const check = checks?.[target.id];
            const name = convertedName(node.name, target.id);
            return (
              <PaletteItem
                key={target.id}
                value={`convert:${target.id}`}
                data-testid={`quick-open-convert-item-${target.id}`}
                disabled={check?.ok === false}
                onSelect={() =>
                  onConvert(target, check?.ok ? check.output : undefined)
                }
              >
                <FileIcon name={name} />
                <span className="quick-open__label">
                  <Highlight text={target.label} indices={idx} />
                </span>
                {check && !check.ok ? (
                  <span
                    className="quick-open__error"
                    data-testid={`quick-open-convert-item-${target.id}-error-message`}
                  >
                    {check.message}
                  </span>
                ) : (
                  <span className="quick-open__detail">{name}</span>
                )}
              </PaletteItem>
            );
          })}
        </CommandGroup>
      ))}
    </>
  );
}

/* ── :theme ─────────────────────────────────────────────────────────── */

/**
 * `:theme` lists the built-in theme and every `.theme` file (filtered by
 * what is typed); Enter paints the app with the selected one. The theme in
 * use carries an "active" badge.
 */
export function ThemeMode({
  cmd,
  themes,
  onApply,
  onDefault,
  onComplete,
}: {
  cmd: ThemeCommand;
  /** `.theme` files, most recently edited first. */
  themes: Entry[];
  onApply: (id: string) => void;
  onDefault: () => void;
  onComplete: (query: string) => void;
}) {
  const active = getActiveThemeSource();
  const hits = themes.flatMap((entry) => {
    if (!cmd.term) return [{ entry, idx: undefined as number[] | undefined }];
    const byName = fuzzyMatch(cmd.term, entry.node.name);
    if (byName) return [{ entry, idx: byName.indices }];
    return fuzzyMatch(cmd.term, entry.path) ? [{ entry, idx: undefined }] : [];
  });
  const showDefault =
    !cmd.term || Boolean(fuzzyMatch(cmd.term, "default built-in app theme"));

  const activeBadge = (
    <span
      className="quick-open__badge"
      data-testid="quick-open-theme-active-message"
    >
      active
    </span>
  );

  return (
    <>
      <div
        className="quick-open__usage"
        data-testid="quick-open-theme-usage-message"
      >
        theme <span className={usagePart(true)}>name</span>
        <span className="quick-open__detail">Enter paints the whole app</span>
      </div>
      <PaletteEmpty
        title={<>No theme matches “{cmd.term}”</>}
        hint="Themes are the .theme files of your workspace."
        testId="quick-open-empty-message"
      />
      {showDefault || hits.length ? (
        <CommandGroup heading="Themes">
          {showDefault ? (
            <PaletteItem
              value="theme:default"
              data-testid="quick-open-theme-default-item"
              onSelect={onDefault}
            >
              <IconPalette aria-hidden />
              <span className="quick-open__label">Default app theme</span>
              {active === null ? activeBadge : null}
              <span className="quick-open__detail">built in</span>
            </PaletteItem>
          ) : null}
          {hits.map(({ entry, idx }) => (
            <PaletteItem
              key={entry.node.id}
              value={`theme:${entry.node.id}`}
              data-testid={`quick-open-theme-item-${entry.node.id}`}
              onSelect={() => onApply(entry.node.id)}
            >
              <FileIcon name={entry.node.name} />
              <span className="quick-open__label">
                <Highlight text={entry.node.name} indices={idx} />
              </span>
              {active === entry.node.id ? activeBadge : null}
              <span className="quick-open__detail">{parentOf(entry.path)}</span>
            </PaletteItem>
          ))}
        </CommandGroup>
      ) : null}
      {!themes.length && !cmd.term ? (
        <CommandGroup heading="Make one">
          <PaletteItem
            value="theme:create"
            data-testid="quick-open-theme-create-item"
            onSelect={() => onComplete("my.theme")}
          >
            <IconFilePlus aria-hidden />
            <span className="quick-open__label">Create a .theme file…</span>
            <span className="quick-open__detail">
              starts from the current colours
            </span>
          </PaletteItem>
        </CommandGroup>
      ) : null}
    </>
  );
}

/* ── :timer ─────────────────────────────────────────────────────────── */

const TIMER_TRIES = [
  { text: "25m focus", query: timerQuery("25m focus") },
  { text: "5m break", query: timerQuery("5m break") },
  { text: "1h 30m", query: timerQuery("1h 30m") },
] as const;

/**
 * `:timer 25m focus` starts a countdown in the timer dock; `> name` saves
 * it as a `.timer` file instead. The start row leads until a file is named.
 */
export function TimerMode({
  cmd,
  target,
  onStart,
  onCreate,
  onComplete,
}: {
  cmd: TimerCommand;
  target: FileTargetPlan | null;
  onStart: (label: string, durationMs: number) => void;
  onCreate: (name: string, label: string, durationMs: number) => void;
  onComplete: (query: string) => void;
}) {
  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-timer-usage-message"
    >
      timer <span className={usagePart(cmd.target === null)}>time label</span>{" "}
      &gt; <span className={usagePart(cmd.target !== null)}>file.timer</span>
      <span className="quick-open__detail">25m · 1h 30m · 1:30 · 90s</span>
    </div>
  );

  if (!cmd.parsed) {
    return (
      <>
        {usage}
        <TryChips
          testId="quick-open-timer"
          tries={TIMER_TRIES}
          onPick={onComplete}
        />
      </>
    );
  }
  if (!cmd.parsed.ok) {
    return (
      <>
        {usage}
        <Notice testId="quick-open-timer-error-message">
          {cmd.parsed.message}
        </Notice>
      </>
    );
  }

  const { durationMs, label } = cmd.parsed;
  const name = timerLabel(label, durationMs);
  const startGroup = (
    <CommandGroup heading="Timer">
      <PaletteItem
        value="timer:start"
        data-testid="quick-open-timer-start-item"
        onSelect={() => onStart(label, durationMs)}
      >
        <IconAlarm aria-hidden />
        <span className="quick-open__label">
          <strong className="quick-open__name">
            Start {formatDuration(durationMs)}
          </strong>
          {label ? ` — ${label}` : null}
        </span>
        <span className="quick-open__detail">counts down in the corner</span>
      </PaletteItem>
    </CommandGroup>
  );
  const saveGroup = (
    <SaveGroup
      testId="timer"
      ext="timer"
      target={target}
      typed={cmd.target}
      opensWith={`holds ${name} · ${formatDuration(durationMs)}`}
      example={`add > name, e.g. ${timerQuery(cmd.text, "focus").slice(1)}`}
      onStart={() => onComplete(timerQuery(cmd.text, ""))}
      onCreate={(file) => onCreate(file, label, durationMs)}
    />
  );

  return (
    <>
      {usage}
      {target?.ok ? saveGroup : null}
      {startGroup}
      {target?.ok ? null : saveGroup}
    </>
  );
}

/* ── :random ────────────────────────────────────────────────────────── */

const RANDOM_TRIES = [
  { text: "heads, tails", query: randomQuery("heads, tails") },
  { text: "1-100", query: randomQuery("1-100") },
  { text: "6", query: randomQuery("6") },
] as const;

/**
 * `:random a, b, c` draws one choice, `:random 1-100` a whole number
 * (`:random 6` rolls a die). Enter copies the draw, "Draw again" re-rolls,
 * and `> name` saves a list as a `.random` file.
 */
export function RandomMode({
  cmd,
  target,
  onComplete,
  onCreate,
}: {
  cmd: RandomCommand;
  target: FileTargetPlan | null;
  onComplete: (query: string) => void;
  onCreate: (name: string, values: string[]) => void;
}) {
  const [copied, setCopied] = useCopied();
  const spec = cmd.spec?.kind === "error" ? null : cmd.spec;
  const specKey = spec ? JSON.stringify(spec) : "";
  // A new draw whenever what is drawn from changes (set during render, so
  // the first frame already shows it); `round` animates a same-value redraw.
  const [draw, setDraw] = React.useState<{
    key: string;
    value: string;
    round: number;
  } | null>(null);
  if (spec && draw?.key !== specKey) {
    setDraw({ key: specKey, value: drawRandom(spec), round: 0 });
  }
  const current = spec && draw?.key === specKey ? draw : null;

  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-random-usage-message"
    >
      random{" "}
      <span className={usagePart(cmd.target === null)}>a, b, c | 1-100</span>{" "}
      &gt; <span className={usagePart(cmd.target !== null)}>file.random</span>
      <span className="quick-open__detail">fair draw · crypto random</span>
    </div>
  );

  if (!cmd.spec) {
    return (
      <>
        {usage}
        <TryChips
          testId="quick-open-random"
          tries={RANDOM_TRIES}
          onPick={onComplete}
        />
      </>
    );
  }
  if (cmd.spec.kind === "error" || !spec || !current) {
    return (
      <>
        {usage}
        <Notice testId="quick-open-random-error-message">
          {cmd.spec.kind === "error" ? cmd.spec.message : "…"}
        </Notice>
      </>
    );
  }

  const source =
    spec.kind === "range"
      ? `${spec.min} – ${spec.max}`
      : spec.values.join(", ");
  const answerRow = (
    <CommandGroup heading="Draw">
      <PaletteItem
        value="random:answer"
        variant="card"
        data-testid="quick-open-random-answer-item"
        onSelect={() => {
          void navigator.clipboard?.writeText(current.value);
          setCopied(current.value);
        }}
      >
        <div className="quick-open__calc">
          <div className="quick-open__calc-side">
            <span className="quick-open__calc-value" title={source}>
              {source}
            </span>
            <span className="quick-open__calc-pill">{describeSpec(spec)}</span>
          </div>
          <div aria-hidden className="quick-open__calc-split">
            <span className="quick-open__calc-rule" />
            <IconArrowRight className="quick-open__calc-arrow" />
            <span className="quick-open__calc-rule" />
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            <m.div
              key={`${current.round}:${current.value}`}
              className="quick-open__calc-side"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: quick }}
              exit={{ opacity: 0, y: -6, transition: exit }}
            >
              <span
                className="quick-open__calc-value"
                data-testid="quick-open-random-answer-message"
                title={current.value}
              >
                {current.value}
              </span>
              <span className="quick-open__calc-pill" aria-live="polite">
                <IconSwap id={copied === current.value ? "done" : "idle"}>
                  {copied === current.value ? (
                    <SuccessCheck className="quick-open__glyph" />
                  ) : null}
                </IconSwap>
                <TextSwap>
                  {copied === current.value ? "Copied" : "Enter copies"}
                </TextSwap>
              </span>
            </m.div>
          </AnimatePresence>
        </div>
      </PaletteItem>
      <PaletteItem
        value="random:again"
        data-testid="quick-open-random-again-item"
        onSelect={() =>
          setDraw({
            key: specKey,
            value: drawRandom(spec),
            round: current.round + 1,
          })
        }
      >
        <IconArrowsShuffle aria-hidden />
        <span className="quick-open__label">Draw again</span>
      </PaletteItem>
    </CommandGroup>
  );
  const saveGroup =
    spec.kind === "list" ? (
      <SaveGroup
        testId="random"
        ext="random"
        target={target}
        typed={cmd.target}
        opensWith={`holds ${describeSpec(spec)}`}
        example={`add > name, e.g. ${randomQuery(cmd.text, "picks").slice(1)}`}
        onStart={() => onComplete(randomQuery(cmd.text, ""))}
        onCreate={(name) => onCreate(name, spec.values)}
      />
    ) : null;

  return (
    <>
      {usage}
      {target?.ok ? saveGroup : null}
      {answerRow}
      {target?.ok ? null : saveGroup}
    </>
  );
}

/* ── :ask ───────────────────────────────────────────────────────────── */

/**
 * `:ask <question>` sends the question to a new `.chat` (named after it)
 * and the answer streams in there. With a file open, "Ask about <file>"
 * sends the file along.
 */
export function AskMode({
  cmd,
  about,
  hasKeys,
  onAsk,
}: {
  cmd: AskCommand;
  /** The active file when it may be sent along. */
  about: FsNode | undefined;
  /** Whether a `.gemini` / `.openrouter` key file exists. */
  hasKeys: boolean;
  onAsk: (aboutId?: string) => void;
}) {
  const usage = (
    <div
      className="quick-open__usage"
      data-testid="quick-open-ask-usage-message"
    >
      ask <span className={usagePart(true)}>question</span>
      <span className="quick-open__detail">
        answers stream into a new .chat
      </span>
    </div>
  );
  const keyNotice = hasKeys ? null : (
    <Notice testId="quick-open-ask-no-key-message">
      No .gemini or .openrouter key file yet — the chat will ask for one.
    </Notice>
  );

  if (!cmd.question) {
    return (
      <>
        {usage}
        <Notice testId="quick-open-ask-hint-message">
          Type a question, then press Enter.
        </Notice>
        {keyNotice}
      </>
    );
  }

  const name = chatNameFor(cmd.question);
  return (
    <>
      {usage}
      <CommandGroup heading="Ask">
        <PaletteItem
          value="ask:new"
          data-testid="quick-open-ask-new-item"
          onSelect={() => onAsk()}
        >
          <IconMessageQuestion aria-hidden />
          <span className="quick-open__label">
            <strong className="quick-open__name">Ask in a new chat</strong>
          </span>
          <span className="quick-open__detail">{name}</span>
        </PaletteItem>
        {about ? (
          <PaletteItem
            value="ask:about"
            data-testid="quick-open-ask-about-item"
            onSelect={() => onAsk(about.id)}
          >
            <IconPaperclip aria-hidden />
            <span className="quick-open__label">
              Ask about{" "}
              <strong className="quick-open__name">{about.name}</strong>
            </span>
            <span className="quick-open__detail">sends the file with it</span>
          </PaletteItem>
        ) : null}
      </CommandGroup>
      {keyNotice}
    </>
  );
}
