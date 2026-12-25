/**
 * Reading prompts out of other files: the prompt file nodes of a
 * `.prompter` board, and `.prompter` files referenced in a chat.
 *
 * A file offers one or more prompts: a `.prompter` board one per chain, a
 * `.prompt` library one per entry. A board may import boards that import
 * others; a board that leads back to one already being read is left out at
 * that point, so nothing ever goes round in circles.
 *
 * Everything here is pure: the caller hands in the texts of the files
 * ({@link PromptSources}).
 */
import { kindOf } from "@/lib/file-types";
import {
  gistOf,
  type ImportedText,
  parsePrompter,
  type PrompterDoc,
  type PrompterNote,
  type PromptRef,
  readChains,
} from "@/lib/prompter-doc";
import { parsePrompts } from "@/lib/prompts";

/** A file prompts can come from, with its stored text. */
export type PromptSource = { fileId: string; path: string; text: string };
/** Every such file of the workspace, by id. */
export type PromptSources = ReadonlyMap<string, PromptSource>;

/** A `.prompter` board. */
export const isPrompterFile = (name: string) => kindOf(name) === "prompter";
/** A file whose prompts can be imported: `.prompter` or `.prompt`. */
export const isPromptSource = (name: string) =>
  isPrompterFile(name) || kindOf(name) === "prompt";

/** One prompt a file offers. */
export type FilePrompt = ImportedText & {
  /** What {@link PromptRef.part} holds for it. */
  id: string;
  /** `Chain 2`, or the entry's name. */
  label: string;
  /** Its first words. */
  gist: string;
  /** An import inside it could not be read, so that part is missing. */
  partial: boolean;
};

type FileReading = {
  prompts: FilePrompt[];
  /** The file is not a readable board or library. */
  broken: boolean;
  /** Something was left out because it led back: depends on who asks. */
  looped: boolean;
};

/**
 * Why an import brings in nothing: no file picked, the file is gone, the
 * prompt is gone from it, its JSON is broken, it leads back to this board,
 * or it has no text yet.
 */
export type ImportProblem =
  "unset" | "missing" | "part" | "broken" | "loop" | "empty";

export type ResolvedImport = ImportedText & {
  problem: ImportProblem | null;
  partial: boolean;
  /** The file as it is now (it may have been renamed); `null` when gone. */
  file: { fileId: string; path: string } | null;
  /** Which prompt of the file, when it offers several; else empty. */
  label: string;
};

/** Boards nested deeper than this are treated like one that leads back. */
const MAX_DEPTH = 12;
/** So is everything after this many reads: boards that all import each other. */
const MAX_READS = 1000;

type Reader = {
  sources: PromptSources;
  /** Files read in full, whoever asked. */
  done: Map<string, FileReading>;
  /** Files read so far, repeats included. */
  reads: number;
};

const newReader = (sources: PromptSources): Reader => ({
  sources,
  done: new Map(),
  reads: 0,
});

/** The file `ref` means: by id, else by its last known path. */
function sourceOf(ref: PromptRef, sources: PromptSources) {
  const known = sources.get(ref.fileId);
  if (known) return known;
  if (!ref.path) return null;
  for (const source of sources.values()) {
    if (source.path === ref.path) return source;
  }
  return null;
}

/** The prompts of one file; `trail` holds the files being read around it. */
function readFile(
  source: PromptSource,
  reader: Reader,
  trail: readonly string[],
): FileReading {
  const known = reader.done.get(source.fileId);
  if (known) return known;
  const reading = isPrompterFile(source.path)
    ? readBoard(source, reader, trail)
    : readLibrary(source);
  // One with something left out reads differently from elsewhere.
  if (!reading.looped) reader.done.set(source.fileId, reading);
  return reading;
}

function readLibrary(source: PromptSource): FileReading {
  const { entries, problem } = parsePrompts(source.text);
  return {
    prompts: entries.map(({ name, text }) => ({
      id: name,
      label: name,
      gist: gistOf(text),
      text,
      inline: text,
      partial: false,
    })),
    broken: !entries.length && problem !== null,
    looped: false,
  };
}

function readBoard(
  source: PromptSource,
  reader: Reader,
  trail: readonly string[],
): FileReading {
  let doc: PrompterDoc;
  try {
    doc = parsePrompter(source.text);
  } catch {
    return { prompts: [], broken: true, looped: false };
  }
  const imports = new Map<string, ResolvedImport>();
  let looped = false;
  for (const note of doc.notes) {
    if (note.kind !== "prompt") continue;
    const found = resolve(note.source, reader, [...trail, source.fileId]);
    imports.set(note.id, found.import);
    looped ||= found.looped;
  }
  const leftOut = (id: string) => {
    const brought = imports.get(id);
    if (!brought) return false;
    const { problem } = brought;
    return (
      brought.partial ||
      (problem !== null && problem !== "unset" && problem !== "empty")
    );
  };
  const chains = readChains(doc, imports);
  const inline = readChains({ ...doc, format: "paragraph" }, imports);
  const prompts = chains.map((chain, i): FilePrompt => ({
    id: chain.order[0],
    label: `Chain ${i + 1}`,
    gist: gistOf(chain.prompt),
    text: chain.prompt,
    inline: inline[i].prompt,
    partial: chain.order.some(leftOut),
  }));
  if (prompts.length) return { prompts, broken: false, looped };
  // Nothing linked yet: every note with text is a prompt of its own.
  const single = doc.notes
    .filter((n) => !n.kind && n.text.trim())
    .map((n, i): FilePrompt => {
      const text = n.text.trim();
      return {
        id: n.id,
        label: `Node ${i + 1}`,
        gist: gistOf(text),
        text,
        inline: text,
        partial: false,
      };
    });
  return { prompts: single, broken: false, looped };
}

function resolve(
  ref: PromptRef | undefined,
  reader: Reader,
  trail: readonly string[],
): { import: ResolvedImport; looped: boolean } {
  const nothing = (
    problem: ImportProblem,
    source: PromptSource | null = null,
    looped = false,
  ) => ({
    import: {
      text: "",
      inline: "",
      problem,
      partial: false,
      file: source && { fileId: source.fileId, path: source.path },
      label: "",
    },
    looped,
  });
  if (!ref) return nothing("unset");
  const source = sourceOf(ref, reader.sources);
  if (!source) return nothing("missing");
  if (
    trail.includes(source.fileId) ||
    trail.length > MAX_DEPTH ||
    ++reader.reads > MAX_READS
  ) {
    return nothing("loop", source, true);
  }
  const { prompts, broken, looped } = readFile(source, reader, trail);
  if (broken) return nothing("broken", source, looped);
  let picked = prompts;
  if (ref.part !== undefined) {
    const one = findPart(prompts, ref.part, source);
    if (!one) return nothing("part", source, looped);
    picked = [one];
  }
  const text = picked
    .map((p) => p.text.trim())
    .filter(Boolean)
    .join("\n\n");
  const label =
    prompts.length < 2
      ? ""
      : ref.part === undefined
        ? `All ${prompts.length}`
        : picked[0].label;
  if (!text) {
    const empty = nothing("empty", source, looped);
    return { ...empty, import: { ...empty.import, label } };
  }
  return {
    import: {
      text,
      inline: picked
        .map((p) => p.inline.trim())
        .filter(Boolean)
        .join(" "),
      problem: null,
      partial: picked.some((p) => p.partial),
      file: { fileId: source.fileId, path: source.path },
      label,
    },
    looped,
  };
}

/**
 * The prompt `part` names. A chain goes by its first note; when another
 * note was put before that one, it is still the same chain.
 */
function findPart(
  prompts: readonly FilePrompt[],
  part: string,
  source: PromptSource,
) {
  const exact = prompts.find((p) => p.id === part);
  if (exact || !isPrompterFile(source.path)) return exact ?? null;
  const doc = parsePrompter(source.text);
  const chain = readChains(doc).find((c) => c.order.includes(part));
  return prompts.find((p) => p.id === chain?.order[0]) ?? null;
}

/** What one reference brings in. */
export function resolvePrompt(
  ref: PromptRef,
  sources: PromptSources,
): ResolvedImport {
  return resolve(ref, newReader(sources), []).import;
}

/**
 * What each prompt file node of the board `selfId` brings in, by node id.
 */
export function resolveImports(
  notes: readonly Pick<PrompterNote, "id" | "kind" | "source">[],
  sources: PromptSources,
  selfId: string,
): Map<string, ResolvedImport> {
  const reader = newReader(sources);
  const imports = new Map<string, ResolvedImport>();
  for (const note of notes) {
    if (note.kind !== "prompt") continue;
    imports.set(note.id, resolve(note.source, reader, [selfId]).import);
  }
  return imports;
}

/** A file and the prompts it offers, for picking one. */
export type PromptFile = {
  fileId: string;
  path: string;
  prompts: FilePrompt[];
  broken: boolean;
};

/** Every file prompts can come from but `selfId`, by path. */
export function listPromptFiles(
  sources: PromptSources,
  selfId?: string,
): PromptFile[] {
  const reader = newReader(sources);
  return [...sources.values()]
    .filter((source) => source.fileId !== selfId)
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((source) => {
      const { prompts, broken } = readFile(
        source,
        reader,
        selfId ? [selfId] : [],
      );
      return { fileId: source.fileId, path: source.path, prompts, broken };
    });
}

/** The prompts the file `fileId` offers; `null` when it is not among them. */
export function readPromptFile(
  fileId: string,
  sources: PromptSources,
): PromptFile | null {
  const source = sources.get(fileId);
  if (!source) return null;
  const { prompts, broken } = readFile(source, newReader(sources), []);
  return { fileId, path: source.path, prompts, broken };
}

/** {@link resolvePrompt}, or the whole file when its `part` is gone. */
export function resolvePromptOrAll(
  ref: PromptRef,
  sources: PromptSources,
): ResolvedImport {
  const found = resolvePrompt(ref, sources);
  if (found.problem !== "part") return found;
  return resolvePrompt({ fileId: ref.fileId, path: ref.path }, sources);
}
