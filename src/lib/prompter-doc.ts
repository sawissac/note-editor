/**
 * `.prompter` files: prompt notes on a board, joined into chains. Each note
 * holds one piece of a prompt; a link `from → to` says "`to` comes after
 * `from`". Following the links from a note with no incoming link gives a
 * chain, and the chain's notes, in order, make one Markdown prompt.
 *
 * A note may lead to several notes: the chain forks, and each branch is an
 * option (A, B, …; nested ones A1, A2, then A1a, …). In the prompt the
 * options hang right under the forking note's paragraph as a list, one line
 * each ("- **A:** …"), so they read as its options. Branches that all lead on to one note join
 * there: the options between the fork and the join form a group, and the
 * prompt carries on after them. A link may never close a loop (see
 * {@link connect}).
 *
 * A variables note holds named values instead of text. Linked into a
 * chain's first note, its variables can be used in that note and every
 * note after it: `:age` in the text reads as the variable's value in the
 * prompt ({@link fillVariables}).
 *
 * A color node is a variables note whose values are colors: name + color
 * rows (`:brand` reads as `#7c5cff`). A temp node carries values on: variables,
 * color and other temp nodes link into it, it shows what it holds, and it
 * links on into a Step 1 (or another temp node) like a variables note.
 *
 * A prompt file node takes its text from another file: a `.prompter` board
 * or an entry of a `.prompt` library. It links like a prompt note and is a
 * step of the chain; the file is read by `prompt-import.ts`, whose texts
 * come in here as {@link ImportedText}s.
 *
 * A preset node is a step whose text is ready-made: options picked from a
 * list (lighting, camera, style; see `prompt-presets.ts`). Preset nodes
 * linked straight to each other make one combined text ({@link stepTexts}).
 */
import {
  isPresetKind,
  type PresetKind,
  type PresetPicks,
  presetPrompt,
} from "@/lib/prompt-presets";

/** One variable of a variables note: used as `:name` in prompt text. */
export type PrompterVar = { id: string; name: string; value: string };

export type PrompterNote = {
  id: string;
  /** Top-left corner on the board, in board units. */
  x: number;
  y: number;
  /** The prompt text, Markdown. Empty on every other kind. */
  text: string;
  /**
   * Missing on prompt notes. `vars`: a variables note; `color`: a color
   * node (named colors); `temp`: a temp node carrying values on; `prompt`:
   * a prompt file node, whose text comes from another file; `preset`: a
   * preset node, whose text is picked from a list.
   */
  kind?: PrompterFeedKind | "prompt" | "preset";
  /** A variables note's variables; a color node's named colors. */
  vars?: PrompterVar[];
  /** A temp node's name, as the user typed it. */
  name?: string;
  /** What a prompt file node brings in; missing until a file is picked. */
  source?: PromptRef;
  /** Which list a preset node picks from. */
  preset?: PresetKind;
  /** The ids of a preset node's options, in the order picked. */
  picks?: string[];
};

/**
 * A prompt in another file. `fileId` + `path` is the shape every document
 * uses for file references, so the link map, the broken-link repair and
 * workspace imports follow it like any other.
 */
export type PromptRef = {
  fileId: string;
  /** Last known path: finds the file when its id is gone. */
  path: string;
  /**
   * Which prompt of the file: the first note's id of a chain, or the name
   * of a `.prompt` entry. Missing: the whole file.
   */
  part?: string;
};

/** The text a prompt file node brings in, laid out both ways. */
export type ImportedText = {
  /** As its own file shows it: paragraphs and lists. */
  text: string;
  /** With its options inline, for places that hold one line. */
  inline: string;
};

/** Imported texts by the id of the prompt file node. */
export type ImportedTexts = ReadonlyMap<string, ImportedText>;

const NO_IMPORTS: ImportedTexts = new Map();

/** The kinds of note that feed values to a chain instead of prompt text. */
export type PrompterFeedKind = "vars" | "color" | "temp";

/** A note that holds values (variables or a color), not prompt text. */
export const isVarsNote = (note: PrompterNote | undefined) =>
  note?.kind === "vars" || note?.kind === "color";

/** A note that feeds values: variables, color or temp. */
export const isFeedNote = (note: PrompterNote | undefined) =>
  note?.kind === "vars" || note?.kind === "color" || note?.kind === "temp";

/** A color node's starting color. */
export const DEFAULT_COLOR = "#7c5cff";

/** A variable name: a letter or `_` first, then letters, digits, `_`, `-`. */
export const VAR_NAME = /^[A-Za-z_](?:[\w-]*\w)?$/;

/** Keeps the characters a variable name may hold, as it is typed. */
export function cleanVarName(name: string) {
  return name.replace(/[^\w-]/g, "").replace(/^[\d-]+/, "");
}

export type PrompterLink = {
  id: string;
  /** The note that comes first. */
  from: string;
  /** The note that follows it. */
  to: string;
};

/**
 * How a chain's prompt is laid out: `list` — a paragraph per note, a
 * fork's options as a list under it; `paragraph` — the whole chain as one
 * paragraph, options inline: "… (A) … (B) …".
 */
export type PrompterFormat = "list" | "paragraph";

export type PrompterDoc = {
  version: 1;
  /** Missing in older files: `list`. */
  format?: PrompterFormat;
  notes: PrompterNote[];
  links: PrompterLink[];
};

export function newPrompterId() {
  return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
}

export function emptyPrompter(): PrompterDoc {
  return { version: 1, notes: [], links: [] };
}

/**
 * What a new `.prompter` starts with: two notes already chained (so the
 * joined prompt shows on the right) and a third waiting to be connected.
 */
export function starterPrompter(): PrompterDoc {
  const role: PrompterNote = {
    id: newPrompterId(),
    x: 40,
    y: 60,
    text: "You are a senior technical writer. Be concise and concrete.",
  };
  const task: PrompterNote = {
    id: newPrompterId(),
    x: 360,
    y: 140,
    text: "Explain the change below to a new teammate in **three bullet points**.",
  };
  const format: PrompterNote = {
    id: newPrompterId(),
    x: 200,
    y: 340,
    text: "Drag from the dot on my right edge onto another node to chain us.",
  };
  return {
    version: 1,
    notes: [role, task, format],
    links: [{ id: newPrompterId(), from: role.id, to: task.id }],
  };
}

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function promptRef(value: unknown): PromptRef | null {
  if (!isObj(value) || typeof value.fileId !== "string" || !value.fileId) {
    return null;
  }
  return {
    fileId: value.fileId,
    path: typeof value.path === "string" ? value.path : "",
    ...(typeof value.part === "string" && value.part
      ? { part: value.part }
      : {}),
  };
}

function num(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * The board in `text`. Empty text is a blank board; anything that is not a
 * prompter board throws. Links to missing notes, repeats and links that
 * would close a loop are dropped.
 */
export function parsePrompter(text: string): PrompterDoc {
  if (!text.trim()) return emptyPrompter();
  const raw: unknown = JSON.parse(text);
  if (!isObj(raw) || !Array.isArray(raw.notes)) {
    throw new Error("no notes list");
  }
  const seen = new Set<string>();
  const notes: PrompterNote[] = [];
  for (const entry of raw.notes) {
    if (!isObj(entry)) continue;
    let id = typeof entry.id === "string" && entry.id ? entry.id : "";
    if (!id || seen.has(id)) id = newPrompterId();
    seen.add(id);
    const note: PrompterNote = {
      id,
      x: num(entry.x, 0),
      y: num(entry.y, 0),
      text: typeof entry.text === "string" ? entry.text : "",
    };
    if (entry.kind === "vars" || entry.kind === "color") {
      note.kind = entry.kind;
      note.text = "";
      note.vars = (Array.isArray(entry.vars) ? entry.vars : [])
        .filter(isObj)
        .map((v) => ({
          id: typeof v.id === "string" && v.id ? v.id : newPrompterId(),
          name: typeof v.name === "string" ? cleanVarName(v.name) : "",
          value: typeof v.value === "string" ? v.value : "",
        }));
    } else if (entry.kind === "temp") {
      note.kind = "temp";
      note.text = "";
      note.name = typeof entry.name === "string" ? entry.name : "";
    } else if (entry.kind === "prompt") {
      note.kind = "prompt";
      note.text = "";
      const source = promptRef(entry.source);
      if (source) note.source = source;
    } else if (entry.kind === "preset" && isPresetKind(entry.preset)) {
      note.kind = "preset";
      note.text = "";
      note.preset = entry.preset;
      note.picks = (Array.isArray(entry.picks) ? entry.picks : []).filter(
        (pick): pick is string => typeof pick === "string",
      );
    }
    notes.push(note);
  }
  let links: PrompterLink[] = [];
  for (const entry of Array.isArray(raw.links) ? raw.links : []) {
    if (!isObj(entry)) continue;
    const from = typeof entry.from === "string" ? entry.from : "";
    const to = typeof entry.to === "string" ? entry.to : "";
    if (!canConnect({ notes, links }, from, to)) continue;
    if (links.some((l) => l.from === from && l.to === to)) continue;
    const id = typeof entry.id === "string" && entry.id ? entry.id : "";
    links = [...links, { id: id || newPrompterId(), from, to }];
  }
  const format: PrompterFormat =
    raw.format === "paragraph" ? "paragraph" : "list";
  return { version: 1, format, notes, links };
}

export function serializePrompter(doc: PrompterDoc) {
  return `${JSON.stringify(doc, null, 1)}\n`;
}

/**
 * Whether `from → to` may be added: both notes exist, they differ, and
 * nothing that follows `to` (on any branch) is `from` (no loop). Nothing
 * links into a variables or color node; a temp node takes links from
 * feeds only (variables, color, temp). A feed links only into a temp node
 * or a chain's first note (a prompt note no prompt note leads to).
 */
export function canConnect(
  doc: Pick<PrompterDoc, "notes" | "links">,
  from: string,
  to: string,
) {
  if (!from || !to || from === to) return false;
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  const source = byId.get(from);
  const target = byId.get(to);
  if (!source || !target || isVarsNote(target)) return false;
  if (target.kind === "temp" && !isFeedNote(source)) return false;
  if (isFeedNote(source) && target.kind !== "temp") {
    return !doc.links.some((l) => l.to === to && !isFeedNote(byId.get(l.from)));
  }
  const next = new Map<string, string[]>();
  for (const l of doc.links) {
    next.set(l.from, [...(next.get(l.from) ?? []), l.to]);
  }
  const stack = [to];
  const visited = new Set<string>();
  while (stack.length) {
    const at = stack.pop()!;
    if (at === from) return false;
    if (visited.has(at)) continue;
    visited.add(at);
    stack.push(...(next.get(at) ?? []));
  }
  return true;
}

/**
 * The links after linking `from → to`. A note may lead to several notes
 * (options) and follow several (where options join). Unchanged when the
 * link is not allowed or already there.
 */
export function connect(
  links: readonly PrompterLink[],
  notes: readonly PrompterNote[],
  from: string,
  to: string,
): PrompterLink[] {
  if (!canConnect({ notes: [...notes], links: [...links] }, from, to)) {
    return [...links];
  }
  if (links.some((l) => l.from === from && l.to === to)) return [...links];
  return [...links, { id: newPrompterId(), from, to }];
}

/**
 * The ids of `notes` from top to bottom, then left to right; `=` joins
 * those on the very same spot.
 */
function readingOrder(notes: readonly PrompterNote[]) {
  const sorted = [...notes].sort((a, b) => a.y - b.y || a.x - b.x);
  return sorted
    .map((note, i) => {
      const before = sorted[i - 1];
      const tied = before && before.x === note.x && before.y === note.y;
      return `${tied ? "=" : "<"}${note.id}`;
    })
    .join("");
}

/**
 * Whether two boards make the same chains and prompts: their notes and links
 * are the same, wherever the notes are, as long as they read in the same
 * order (it names the options, see {@link followers}). Lists in a note
 * (`vars`, `picks`) count as the same only when they are the same object, so
 * the answer may be a needless `false`, never a wrong `true`.
 */
export function samePrompts(a: PrompterDoc, b: PrompterDoc) {
  const sameNote = (one: PrompterNote, other: PrompterNote) => {
    const keys = Object.keys(one) as (keyof PrompterNote)[];
    return (
      keys.length === Object.keys(other).length &&
      keys.every((key) => key === "x" || key === "y" || one[key] === other[key])
    );
  };
  return (
    a.format === b.format &&
    a.notes.length === b.notes.length &&
    a.links.length === b.links.length &&
    a.notes.every((note, i) => sameNote(note, b.notes[i])) &&
    a.links.every((link, i) => {
      const other = b.links[i];
      return (
        link.id === other.id && link.from === other.from && link.to === other.to
      );
    }) &&
    readingOrder(a.notes) === readingOrder(b.notes)
  );
}

/**
 * The notes each note leads to, in reading order: top to bottom on the
 * board, then left to right — so option A is the highest branch.
 */
function followers(doc: Pick<PrompterDoc, "notes" | "links">) {
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  const next = new Map<string, string[]>();
  for (const l of doc.links) {
    // Links from feeds carry values, not steps.
    if (isFeedNote(byId.get(l.from))) continue;
    next.set(l.from, [...(next.get(l.from) ?? []), l.to]);
  }
  for (const ids of next.values()) {
    ids.sort((a, b) => {
      const na = byId.get(a);
      const nb = byId.get(b);
      if (!na || !nb) return 0;
      return na.y - nb.y || na.x - nb.x;
    });
  }
  return next;
}

/**
 * The name of option `index` at fork depth `level` (0 for a chain's first
 * fork): letters, then numbers, then small letters, over again — appended
 * to the option it branches from: `A`, `A1`, `A1a`.
 */
function optionName(parent: string, level: number, index: number) {
  const kind = level % 3;
  const part =
    kind === 1
      ? String(index + 1)
      : String.fromCharCode((kind === 0 ? 65 : 97) + (index % 26));
  return `${parent}${part}`;
}

/**
 * Options that meet again: the notes between a fork and the note all its
 * branches lead on to.
 */
export type OptionGroup = {
  /** The note that forks. */
  fork: string;
  /** Its step in the chain. */
  step: number;
  /** The note the branches join at. */
  join: string;
  /** The option notes in between. */
  members: string[];
  /** The options' names, in order (A, B, …). */
  options: string[];
  /** How many groups sit inside this one: 0 for the innermost. */
  depth: number;
};

/** Where a chained note sits: 1-based step and its option ("" for none). */
type Spot = { step: number; option: string };

/** A note that leads to several notes, and the options it offers. */
export type PromptFork = {
  id: string;
  /** The note its branches all lead on to; `null` when they never meet. */
  join: string | null;
  /** The first note of each option, in order, with the option's name. */
  options: { to: string; name: string }[];
};

/** One chain read from its first note: order, spots, prompt and groups. */
type Reading = {
  order: string[];
  spots: Map<string, Spot>;
  prompt: string;
  groups: OptionGroup[];
  forks: PromptFork[];
};

/** Abbreviations whose dot doesn't end a sentence. */
const NOT_AN_END = /\b(?:e\.g|i\.e|etc|vs|cf|approx|incl)\.$/i;

/**
 * A note's text with a capital at the start of each sentence — the text's
 * start, a line's after a finished line, and after `.`, `!` or `?` — for the prompt only; the
 * note keeps what was typed. Code (`inline` and fenced) is left alone, and
 * so are dots of abbreviations like "e.g.".
 */
export function capitalizeSentences(text: string) {
  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) => {
      if (i % 2 === 1) return part; // code
      return part.replace(
        /(^|[.!?]["')\]]*\s+)(\p{Ll})/gmu,
        (match, lead: string, letter: string, offset: number) => {
          const before = part.slice(0, offset + lead.trimEnd().length);
          // Mid-text after a code span: not a sentence start.
          if (!lead && offset === 0 && i > 0) return match;
          // A line start only after a finished line (or a blank one): a
          // break after a comma carries on the same sentence.
          if (
            !lead &&
            offset > 0 &&
            !/(^|[.!?:]["')\]]*|\n[ \t]*\n)\s*$/.test(before)
          ) {
            return match;
          }
          if (lead && NOT_AN_END.test(before)) return match;
          return lead + letter.toUpperCase();
        },
      );
    })
    .join("");
}

/**
 * A note's text as one sentence of a paragraph: on one line, with a full
 * stop added when it ends on a letter or number.
 */
function asSentence(text: string) {
  const line = oneLine(text);
  return /[\p{L}\p{N}]$/u.test(line) ? `${line}.` : line;
}

/**
 * What a note adds to the prompt, its variables filled in. `inline`: it
 * lands on one line (inside an option, or in a one-paragraph prompt). An
 * imported prompt keeps its own capitals; it was written elsewhere.
 */
function noteText(
  note: PrompterNote | undefined,
  scope: ReadonlyMap<string, string> | undefined,
  imports: ImportedTexts,
  inline: boolean,
) {
  if (!note) return "";
  const picks = presetPicks(note);
  if (picks) return presetPrompt([picks], inline);
  if (note.kind === "prompt") {
    const brought = imports.get(note.id);
    if (!brought) return "";
    return fillVariables(
      (inline ? brought.inline : brought.text).trim(),
      scope,
    );
  }
  return capitalizeSentences(fillVariables(note.text.trim(), scope));
}

/** What a preset node holds; `null` for every other note. */
function presetPicks(note: PrompterNote | undefined): PresetPicks | null {
  if (note?.kind !== "preset" || !note.preset) return null;
  return { preset: note.preset, picks: note.picks ?? [] };
}

/**
 * The texts of notes that follow one another, empty ones left out: a text
 * per note, but one for preset nodes in a row, which combine.
 */
function stepTexts(
  notes: readonly (PrompterNote | undefined)[],
  textOf: (note: PrompterNote | undefined) => string,
  inline: boolean,
) {
  const texts: string[] = [];
  let row: PresetPicks[] = [];
  const endRow = () => {
    if (row.length) texts.push(presetPrompt(row, inline));
    row = [];
  };
  for (const note of notes) {
    const picks = presetPicks(note);
    if (picks) {
      row.push(picks);
      continue;
    }
    endRow();
    texts.push(textOf(note));
  }
  endRow();
  return texts.filter(Boolean);
}

/** Folds a note's text into one line, for an option's paragraph. */
function oneLine(text: string) {
  return text.replace(/\s*\n\s*/g, " ");
}

/**
 * Reads the chain that starts at `root`. Branches run depth first, in
 * order; where all of a fork's branches lead on to one note (the nearest
 * such), they stop there and the chain carries on from it, one step past
 * its longest branch.
 */
function readChain(
  doc: Pick<PrompterDoc, "notes" | "links">,
  next: Map<string, string[]>,
  root: string,
  format: PrompterFormat,
  scopes: Map<string, Map<string, string>>,
  imports: ImportedTexts,
): Reading {
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  // Every note reachable from each note, itself included.
  const reachMemo = new Map<string, Set<string>>();
  const reach = (id: string): Set<string> => {
    const known = reachMemo.get(id);
    if (known) return known;
    const out = new Set([id]);
    reachMemo.set(id, out);
    for (const kid of next.get(id) ?? []) {
      for (const r of reach(kid)) out.add(r);
    }
    return out;
  };
  /** The nearest note every branch leads to, inside `stop` if there is one. */
  const joinOf = (kids: readonly string[], stop: string | null) => {
    let common = new Set(reach(kids[0]));
    for (const kid of kids.slice(1)) {
      const r = reach(kid);
      common = new Set([...common].filter((id) => r.has(id)));
    }
    const nearest = [...common].filter(
      (id) =>
        ![...common].some((other) => other !== id && reach(other).has(id)),
    );
    nearest.sort((a, b) => {
      const na = byId.get(a);
      const nb = byId.get(b);
      return na && nb ? na.y - nb.y || na.x - nb.x : 0;
    });
    const join = nearest[0] ?? null;
    if (join && stop && join !== stop && reach(stop).has(join)) return stop;
    return join;
  };

  const order: string[] = [];
  const spots = new Map<string, Spot>();
  const found: Omit<OptionGroup, "depth">[] = [];
  const forks: PromptFork[] = [];

  /** Where a run's text and option lists go. */
  type Sink = {
    text: (text: string) => void;
    /** `afterText`: the forking note had text of its own. */
    options: (lines: string[], afterText: boolean) => void;
  };

  /** Reads from `id` until `stop`; returns the last step it reached. */
  const run = (
    id: string,
    stop: string | null,
    step: number,
    option: string,
    level: number,
    sink: Sink,
  ): number => {
    let at: string | null = id;
    let s = step;
    let last = step - 1;
    // Preset nodes read since the last other note: they combine.
    let row: PresetPicks[] = [];
    while (at && at !== stop) {
      if (!spots.has(at)) {
        spots.set(at, { step: s, option });
        order.push(at);
      }
      const kids: string[] = next.get(at) ?? [];
      const inline = format === "paragraph" || option !== "";
      const picks = presetPicks(byId.get(at));
      let text = "";
      if (picks) {
        row.push(picks);
        // One more preset node straight after it: said together, there.
        const goesOn =
          kids.length === 1 &&
          kids[0] !== stop &&
          presetPicks(byId.get(kids[0])) !== null;
        if (!goesOn) {
          text = presetPrompt(row, inline);
          row = [];
        }
      } else {
        text = noteText(byId.get(at), scopes.get(at), imports, inline);
      }
      if (text) sink.text(text);
      last = s;
      if (kids.length === 0) break;
      if (kids.length === 1) {
        at = kids[0];
        s += 1;
        continue;
      }
      const join = joinOf(kids, stop);
      const names = kids.map((_, i) => optionName(option, level, i));
      if (!forks.some((f) => f.id === at)) {
        forks.push({
          id: at,
          join,
          options: kids.map((to, i) => ({ to, name: names[i] })),
        });
      }
      let longest = s;
      const lines: string[] = [];
      kids.forEach((kid, i) => {
        const branch = readOption(
          kid,
          join ?? stop,
          s + 1,
          names[i],
          level + 1,
        );
        longest = Math.max(longest, branch.last);
        lines.push(...branch.lines);
      });
      if (lines.length) sink.options(lines, Boolean(text));
      if (!join) return longest;
      const after = reach(join);
      const members = new Set<string>();
      for (const kid of kids) {
        for (const r of reach(kid)) if (!after.has(r)) members.add(r);
      }
      found.push({
        fork: at,
        step: s,
        join,
        members: [...members],
        options: names,
      });
      if (join === stop) return longest;
      at = join;
      s = longest + 1;
      last = longest;
    }
    return last;
  };

  /**
   * One option as a list item: `- **A:** …`, its notes on one line;
   * options inside it as a nested list, and text after they join as a
   * paragraph of the item. Nothing when the option has no text.
   */
  const readOption = (
    id: string,
    stop: string | null,
    step: number,
    name: string,
    level: number,
  ) => {
    const head: string[] = [];
    const rest: string[] = [];
    if (format === "paragraph") {
      // Inline: "(A) its text (A1) …", all in one run of sentences.
      const parts: string[] = [];
      const last = run(id, stop, step, name, level, {
        text: (text) => parts.push(asSentence(text)),
        options: (lines) => parts.push(...lines),
      });
      return {
        lines: parts.length ? [`(${name}) ${parts.join(" ")}`] : [],
        last,
      };
    }
    const last = run(id, stop, step, name, level, {
      // Text after the options joined: its own paragraph in the item.
      text: (text) =>
        rest.length ? rest.push("", oneLine(text)) : head.push(oneLine(text)),
      options: (lines) => rest.push(...lines),
    });
    if (!head.length && !rest.length) return { lines: [] as string[], last };
    const label = `- **${name}:**`;
    return {
      lines: [
        head.length ? `${label} ${head.join(" ")}` : label,
        ...rest.map((line) => (line ? `  ${line}` : "")),
      ],
      last,
    };
  };

  // List: paragraphs, blank lines between; a fork's options hang right
  // under its own paragraph as a list, so they read as belonging to it.
  // Paragraph: every note a sentence, options inline after their fork.
  const blocks: string[] = [];
  run(
    root,
    null,
    1,
    "",
    0,
    format === "paragraph"
      ? {
          text: (text) => blocks.push(asSentence(text)),
          options: (lines) => blocks.push(...lines),
        }
      : {
          text: (text) => blocks.push(text),
          options: (lines, afterText) => {
            const list = lines.join("\n");
            if (afterText && blocks.length) {
              blocks[blocks.length - 1] += `\n${list}`;
            } else blocks.push(list);
          },
        },
  );
  const prompt = blocks.join(format === "paragraph" ? " " : "\n\n");
  // Depth: how many other groups' forks sit inside a group.
  const groups = found.map((g) => ({
    ...g,
    depth: found.filter((o) => o !== g && g.members.includes(o.fork)).length,
  }));
  return { order, spots, prompt, groups, forks };
}

/** Every chain's first note: linked onward, followed by nothing. */
function roots(
  doc: Pick<PrompterDoc, "notes" | "links">,
  next: Map<string, string[]>,
) {
  const hasIn = new Set([...next.values()].flat());
  return doc.notes
    .filter((n) => !isFeedNote(n) && !hasIn.has(n.id) && next.has(n.id))
    .map((n) => n.id);
}

/** A value a feed holds: a variable or a color, by name. */
export type CarriedValue = { name: string; value: string; color: boolean };

/**
 * What each feed holds, by note id: a variables note its named rows, a
 * color node its colors, a temp node everything linked into it (temp
 * nodes in turn), in board order. Where two give the same name the first
 * wins; rows without a valid name are skipped.
 */
export function carriedValues(doc: Pick<PrompterDoc, "notes" | "links">) {
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  const order = new Map(doc.notes.map((n, i) => [n.id, i]));
  const inputs = new Map<string, string[]>();
  for (const l of doc.links) {
    if (byId.get(l.to)?.kind !== "temp") continue;
    inputs.set(l.to, [...(inputs.get(l.to) ?? []), l.from]);
  }
  for (const ids of inputs.values()) {
    ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }
  const held = new Map<string, CarriedValue[]>();
  const read = (id: string, visiting: Set<string>): CarriedValue[] => {
    const known = held.get(id);
    if (known) return known;
    const note = byId.get(id);
    if (!note || visiting.has(id)) return [];
    visiting.add(id);
    const values: CarriedValue[] = [];
    const add = (value: CarriedValue) => {
      if (
        VAR_NAME.test(value.name) &&
        !values.some((v) => v.name === value.name)
      ) {
        values.push(value);
      }
    };
    if (isVarsNote(note)) {
      const color = note.kind === "color";
      for (const v of note.vars ?? [])
        add({ name: v.name, value: v.value, color });
    } else if (note.kind === "temp") {
      for (const from of inputs.get(id) ?? [])
        read(from, visiting).forEach(add);
    }
    visiting.delete(id);
    held.set(id, values);
    return values;
  };
  for (const note of doc.notes) if (isFeedNote(note)) read(note.id, new Set());
  return held;
}

/**
 * The variables each prompt note can use: those of every feed (variables,
 * color or temp node) linked into it or into a note before it. Where two
 * give the same name, the first feed on the board wins (and the first row
 * in it). Rows without a valid name are skipped.
 */
export function variableScopes(doc: Pick<PrompterDoc, "notes" | "links">) {
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  const next = followers(doc);
  const held = carriedValues(doc);
  const scopes = new Map<string, Map<string, string>>();
  const order = new Map(doc.notes.map((n, i) => [n.id, i]));
  const feeds = doc.links
    .filter((l) => isFeedNote(byId.get(l.from)) && !isFeedNote(byId.get(l.to)))
    .sort((a, b) => (order.get(a.from) ?? 0) - (order.get(b.from) ?? 0));
  for (const link of feeds) {
    const values = held.get(link.from) ?? [];
    const stack = [link.to];
    const seen = new Set<string>();
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const scope = scopes.get(id) ?? new Map<string, string>();
      for (const v of values) {
        if (!scope.has(v.name)) scope.set(v.name, v.value);
      }
      scopes.set(id, scope);
      stack.push(...(next.get(id) ?? []));
    }
  }
  return scopes;
}

/**
 * `text` with each `:name` of a variable in `values` replaced by its value.
 * A `:name` only counts at a word's start (not in `a:b` or `http://`);
 * unknown names, and variables with no value yet, stay as written.
 */
export function fillVariables(
  text: string,
  values: ReadonlyMap<string, string> | undefined,
) {
  if (!values?.size) return text;
  return text.replace(
    /(^|[^\w:/\\]):([A-Za-z_](?:[\w-]*\w)?)/g,
    (match, lead: string, name: string) => {
      const value = values.get(name);
      return value ? `${lead}${value}` : match;
    },
  );
}

/**
 * Every chain on the board, read: its notes (first note first, then each
 * branch in turn), each note's step and option, the Markdown prompt it
 * makes (laid out as `doc.format` says), and its groups of options. Only notes linked to something take
 * part; chains are ordered by their first note's place in `notes`
 * (creation order). `imports` holds the texts of the prompt file nodes;
 * one without a text adds nothing.
 */
export function readChains(
  doc: Pick<PrompterDoc, "notes" | "links" | "format">,
  imports: ImportedTexts = NO_IMPORTS,
) {
  const next = followers(doc);
  const format = doc.format ?? "list";
  const scopes = variableScopes(doc);
  return roots(doc, next).map((root) =>
    readChain(doc, next, root, format, scopes, imports),
  );
}

export type ChainReading = ReturnType<typeof readChains>[number];

/**
 * One prompt note by itself, chained or not, worded as it is in the prompt:
 * its variables filled in, laid out as `doc.format` says. Empty for a feed,
 * which has no prompt text.
 */
export function notePrompt(
  doc: Pick<PrompterDoc, "notes" | "links" | "format">,
  id: string,
  imports: ImportedTexts = NO_IMPORTS,
) {
  const note = doc.notes.find((n) => n.id === id);
  if (!note || isFeedNote(note)) return "";
  const paragraph = doc.format === "paragraph";
  const text = noteText(note, variableScopes(doc).get(id), imports, paragraph);
  return paragraph ? asSentence(text) : text;
}

/**
 * Where each chained note sits: chain index, 1-based step, and the option
 * it belongs to ("" outside any option). A note on two chains keeps the
 * first.
 */
export type ChainPlace = { chain: number; step: number; option: string };

export function chainPlaces(chains: readonly ChainReading[]) {
  const places = new Map<string, ChainPlace>();
  chains.forEach((chain, index) => {
    for (const [id, spot] of chain.spots) {
      if (!places.has(id)) places.set(id, { chain: index, ...spot });
    }
  });
  return places;
}

/**
 * One way through a chain with one option taken at every fork: a straight
 * run of notes, and the prompt they make on their own (no option list).
 */
export type PromptVariant = {
  /** Steady while the chain's first note and the options taken stay. */
  id: string;
  /** The options taken: `A`, `A1`, or `A · B` for forks in a row. */
  label: string;
  /** The first words of the options taken, to tell variants apart. */
  gist: string;
  /** Its notes, first to last. */
  path: string[];
  prompt: string;
};

/** The most variants listed for one chain; forks in a row multiply. */
export const MAX_VARIANTS = 24;

/** The first words of a prompt, without Markdown marks. */
export function gistOf(text: string) {
  const words = oneLine(text.trim()).replace(/[*_`#>]+/g, "");
  return words.length > 48 ? `${words.slice(0, 47).trimEnd()}\u2026` : words;
}

/**
 * Every variant of the chain `reading` was made from, option A first, up
 * to `limit`; `total` counts them all. A chain without forks has one, with
 * an empty label and the chain's own prompt.
 */
export function chainVariants(
  doc: Pick<PrompterDoc, "notes" | "links" | "format">,
  reading: Pick<Reading, "order" | "forks">,
  imports: ImportedTexts = NO_IMPORTS,
  limit = MAX_VARIANTS,
): { variants: PromptVariant[]; total: number } {
  const root = reading.order[0];
  if (!root) return { variants: [], total: 0 };
  const byId = new Map(doc.notes.map((n) => [n.id, n]));
  const next = followers(doc);
  const scopes = variableScopes(doc);
  const forks = new Map(reading.forks.map((f) => [f.id, f]));

  const counts = new Map<string, number>();
  const count = (id: string): number => {
    const known = counts.get(id);
    if (known !== undefined) return known;
    const kids = next.get(id) ?? [];
    const ways = kids.length ? kids.reduce((n, kid) => n + count(kid), 0) : 1;
    counts.set(id, ways);
    return ways;
  };

  const variants: PromptVariant[] = [];
  type Taken = { ids: string[]; names: string[]; gists: string[] };
  const walk = (id: string, before: readonly string[], taken: Taken) => {
    if (variants.length >= limit) return;
    const path = [...before, id];
    const kids = next.get(id) ?? [];
    if (kids.length === 0) {
      const inline = doc.format === "paragraph";
      const texts = stepTexts(
        path.map((at) => byId.get(at)),
        (note) => noteText(note, note && scopes.get(note.id), imports, inline),
        inline,
      );
      variants.push({
        id: [root, ...taken.ids].join("."),
        label: taken.names.join(" \u00b7 "),
        gist: taken.gists.filter(Boolean).join(" + "),
        path,
        prompt:
          doc.format === "paragraph"
            ? texts.map(asSentence).join(" ")
            : texts.join("\n\n"),
      });
      return;
    }
    if (kids.length === 1) return walk(kids[0], path, taken);
    const fork = forks.get(id);
    kids.forEach((kid, i) => {
      const name = fork?.options.find((o) => o.to === kid)?.name ?? `${i + 1}`;
      const last = taken.names[taken.names.length - 1];
      // An option inside option A is "A1": it says "A" already.
      const inside =
        last !== undefined && name !== last && name.startsWith(last);
      walk(kid, path, {
        ids: [...taken.ids, kid],
        names: [...(inside ? taken.names.slice(0, -1) : taken.names), name],
        gists: [
          ...taken.gists,
          // Straight to where the options meet: this option adds nothing.
          fork?.join === kid
            ? "Nothing added"
            : gistOf(noteText(byId.get(kid), scopes.get(kid), imports, true)),
        ],
      });
    });
  };
  walk(root, [], { ids: [], names: [], gists: [] });
  return { variants, total: count(root) };
}
