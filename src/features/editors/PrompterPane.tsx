import "@xyflow/react/dist/base.css";
import "@/styles/prompter-pane.css";

import {
  IconCheck,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconCopy,
  IconCopyPlus,
  IconFileImport,
  IconFocusCentered,
  IconGripHorizontal,
  IconHandStop,
  IconLinkOff,
  IconList,
  IconPilcrow,
  IconPlus,
  IconMarquee2,
  IconTrash,
  IconCodeVariable,
  IconCodeVariablePlus,
  IconPalette,
  IconStack2,
  IconX,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react";
import {
  Background,
  BackgroundVariant,
  type Connection,
  ConnectionLineType,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  getBezierPath,
  Handle,
  type Node,
  type NodeProps,
  NodeToolbar,
  type OnEdgesChange,
  type OnNodesChange,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useReactFlowStoreApi,
  useUpdateNodeInternals,
  useViewportStore,
  ViewportPortal,
  type XYPosition,
} from "@xyflow/react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { IconSwap } from "@/components/craft/swap";
import { Kbd } from "@/components/ui/kbd";
import {
  appendSpoken,
  type Dictation,
  DictationError,
  DictationOverlay,
  useDictation,
} from "@/features/editors/Dictation";
import { MarkdownSkeleton } from "@/features/editors/MarkdownSkeleton";
import { MicButton } from "@/features/editors/MicButton";
import { PaneBarButton } from "@/features/editors/pane-bar-button";
import {
  type PaneProps,
  usePaneFocused,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { PaneSplit } from "@/features/editors/pane-split";
import {
  type ImportChip,
  ImportChips,
  PrompterImport,
} from "@/features/editors/PrompterImport";
import {
  PRESET_ICONS,
  PresetMenu,
  PrompterPreset,
  showsPicture,
} from "@/features/editors/PrompterPreset";
import { VariantPicker } from "@/features/editors/PrompterVariants";
import { PrompterTooltip as ToolTip } from "@/features/editors/PrompterTooltip";
import { useAiKey } from "@/features/editors/use-ai-key";
import { useBoardHistory } from "@/features/editors/use-board-history";
import { usePromptSources } from "@/features/editors/use-prompt-sources";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { cn } from "@/lib/cn";
import { publishCounts } from "@/lib/editor-counts";
import { exit, pop, quick } from "@/lib/motion";
import {
  type PromptSources,
  resolveImports,
  type ResolvedImport,
} from "@/lib/prompt-import";
import {
  hasPrompt,
  initialPicks,
  type PresetKind,
  PRESETS,
  withPick,
} from "@/lib/prompt-presets";
import {
  canConnect,
  type CarriedValue,
  carriedValues,
  DEFAULT_COLOR,
  type ChainPlace,
  chainPlaces,
  chainVariants,
  connect,
  isFeedNote,
  newPrompterId,
  notePrompt,
  type OptionGroup,
  parsePrompter,
  type PrompterDoc,
  type PrompterFormat,
  type PrompterLink,
  type PrompterNote,
  type PrompterVar,
  type PromptRef,
  type PromptVariant,
  VAR_NAME,
  cleanVarName,
  readChains,
  samePrompts,
  serializePrompter,
} from "@/lib/prompter-doc";
import { openFile, saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";

// MDXEditor is heavy: its own chunk, loaded with the pane.
const PrompterPreview = React.lazy(
  () => import("@/features/editors/PrompterPreview"),
);

type NoteData = {
  text: string;
  /**
   * Bumped when the text (or rows, or name) changes from outside the
   * node's own boxes (a dictation, undo), so they take it in; typing
   * leaves it alone.
   */
  rev?: number;
  /** A variables node's variables (type `vars`); a color node's colors. */
  vars?: PrompterVar[];
  /** A temp node's name (type `temp`). */
  name?: string;
  /** What a prompt file node brings in (type `prompt`). */
  source?: PromptRef;
  /** A preset node's set, and its picked options (type `preset`). */
  preset?: PresetKind;
  picks?: string[];
};
/**
 * The kinds of node: a prompt (`note`), variables (`vars`), named colors
 * (`color`), a temp node carrying values on (`temp`), a prompt from
 * another file (`prompt`), or ready-made options (`preset`).
 */
type NoteKind = "note" | "vars" | "color" | "temp" | "prompt" | "preset";
type NoteNode = Node<NoteData, NoteKind>;
type ChainEdge = Edge<Record<string, never>, "chain">;

/** Width of a note card, board units (matches `.prompter-note`). */
const NOTE_WIDTH = 256;
/** A fresh note's height, board units (header + three lines). */
const NOTE_HEIGHT = 150;
/** A preset node's height once its picture shows, board units. */
const PRESET_HEIGHT = 340;
/** A new node is in view and at rest after this long. */
const NODE_REST_MS = 400;
/** Clear space kept around a new note. */
const NOTE_GAP = 32;

/**
 * The spot nearest `wanted` where a new note `height` tall overlaps no
 * other: tried on rings of a grid around it, closest ring first.
 */
function freeSpot(
  nodes: readonly NoteNode[],
  wanted: XYPosition,
  height: number,
): XYPosition {
  const boxes = nodes.map((n) => ({
    x: n.position.x,
    y: n.position.y,
    w: n.measured?.width ?? NOTE_WIDTH,
    h: n.measured?.height ?? NOTE_HEIGHT,
  }));
  const free = (p: XYPosition) =>
    boxes.every(
      (b) =>
        p.x + NOTE_WIDTH + NOTE_GAP <= b.x ||
        b.x + b.w + NOTE_GAP <= p.x ||
        p.y + height + NOTE_GAP <= b.y ||
        b.y + b.h + NOTE_GAP <= p.y,
    );
  const stepX = NOTE_WIDTH + NOTE_GAP;
  const stepY = height + NOTE_GAP;
  for (let ring = 0; ring < 12; ring++) {
    const spots: XYPosition[] = [];
    for (let i = -ring; i <= ring; i++) {
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        spots.push({ x: wanted.x + i * stepX, y: wanted.y + j * stepY });
      }
    }
    spots.sort(
      (a, b) =>
        Math.hypot(a.x - wanted.x, a.y - wanted.y) -
        Math.hypot(b.x - wanted.x, b.y - wanted.y),
    );
    const spot = spots.find(free);
    if (spot) return spot;
  }
  return wanted;
}

function toNodes(notes: readonly PrompterNote[]): NoteNode[] {
  return notes.map((note) => ({
    id: note.id,
    type: note.kind ?? "note",
    position: { x: note.x, y: note.y },
    data:
      note.kind === "vars" || note.kind === "color"
        ? { text: "", vars: note.vars ?? [] }
        : note.kind === "temp"
          ? { text: "", name: note.name ?? "" }
          : note.kind === "prompt"
            ? { text: "", source: note.source }
            : note.kind === "preset"
              ? { text: "", preset: note.preset, picks: note.picks ?? [] }
              : { text: note.text },
  }));
}

function toEdges(links: readonly PrompterLink[]): ChainEdge[] {
  return links.map((link) => ({
    id: link.id,
    type: "chain",
    source: link.from,
    target: link.to,
  }));
}

function toNotes(nodes: readonly NoteNode[]): PrompterNote[] {
  return nodes.map((node): PrompterNote => {
    const base = {
      id: node.id,
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    };
    if (node.type === "vars" || node.type === "color") {
      return { ...base, text: "", kind: node.type, vars: node.data.vars ?? [] };
    }
    if (node.type === "temp") {
      return { ...base, text: "", kind: "temp", name: node.data.name ?? "" };
    }
    if (node.type === "prompt") {
      const { source } = node.data;
      return { ...base, text: "", kind: "prompt", ...(source && { source }) };
    }
    if (node.type === "preset") {
      const { preset, picks = [] } = node.data;
      return { ...base, text: "", kind: "preset", preset, picks };
    }
    return { ...base, text: node.data.text };
  });
}

function toLinks(edges: readonly ChainEdge[]): PrompterLink[] {
  return edges.map((edge) => ({
    id: edge.id,
    from: edge.source,
    to: edge.target,
  }));
}

/**
 * `value`, or the previous one while `same` finds them equal: a steady
 * identity for memo and context while the contents stay the same.
 */
function useSteady<T>(value: T, same: (a: T, b: T) => boolean): T {
  const ref = React.useRef(value);
  if (ref.current !== value && !same(ref.current, value)) ref.current = value;
  return ref.current;
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size !== b.size) return false;
  for (const v of a) if (!b.has(v)) return false;
  return true;
}

function sameChains(a: readonly string[][], b: readonly string[][]) {
  return (
    a.length === b.length &&
    a.every(
      (chain, i) =>
        chain.length === b[i].length && chain.every((id, j) => id === b[i][j]),
    )
  );
}

function sameCarried(
  a: ReadonlyMap<string, CarriedValue[]>,
  b: ReadonlyMap<string, CarriedValue[]>,
) {
  if (a.size !== b.size) return false;
  for (const [id, values] of a) {
    const other = b.get(id);
    if (!other || other.length !== values.length) return false;
    const same = values.every(
      (v, i) =>
        v.name === other[i].name &&
        v.value === other[i].value &&
        v.color === other[i].color,
    );
    if (!same) return false;
  }
  return true;
}

function sameVariants(
  a: readonly PromptVariant[],
  b: readonly PromptVariant[],
) {
  return (
    a.length === b.length &&
    a.every((v, i) => {
      const w = b[i];
      return (
        v.id === w.id &&
        v.label === w.label &&
        v.gist === w.gist &&
        v.prompt === w.prompt &&
        v.path.join() === w.path.join()
      );
    })
  );
}

function sameRefs(
  a: readonly Pick<PrompterNote, "id" | "source">[],
  b: readonly Pick<PrompterNote, "id" | "source">[],
) {
  return (
    a.length === b.length &&
    a.every((note, i) => {
      const other = b[i];
      return (
        note.id === other.id &&
        note.source?.fileId === other.source?.fileId &&
        note.source?.path === other.source?.path &&
        note.source?.part === other.source?.part
      );
    })
  );
}

/** Saving any prompt file reads them all again; mostly nothing changed. */
function sameImports(
  a: ReadonlyMap<string, ResolvedImport>,
  b: ReadonlyMap<string, ResolvedImport>,
) {
  if (a.size !== b.size) return false;
  for (const [id, one] of a) {
    const other = b.get(id);
    if (
      !other ||
      one.text !== other.text ||
      one.inline !== other.inline ||
      one.problem !== other.problem ||
      one.partial !== other.partial ||
      one.label !== other.label ||
      one.file?.fileId !== other.file?.fileId ||
      one.file?.path !== other.file?.path
    ) {
      return false;
    }
  }
  return true;
}

function sameChips(a: readonly ImportChip[], b: readonly ImportChip[]) {
  return (
    a.length === b.length &&
    a.every(
      (chip, i) =>
        chip.id === b[i].id &&
        chip.path === b[i].path &&
        chip.label === b[i].label &&
        chip.trouble === b[i].trouble,
    )
  );
}

function samePlaces(
  a: ReadonlyMap<string, ChainPlace>,
  b: ReadonlyMap<string, ChainPlace>,
) {
  if (a.size !== b.size) return false;
  for (const [id, p] of a) {
    const q = b.get(id);
    if (!q || q.chain !== p.chain || q.step !== p.step) return false;
    if (q.option !== p.option) return false;
  }
  return true;
}

/** What the note cards and links read from the board. */
type BoardContextValue = {
  /** Chain index and step of every chained note. */
  places: Map<string, ChainPlace>;
  /** The chain shown on the right, -1 for none. */
  activeChain: number;
  /** A note just created, whose text box takes the caret once. */
  focusId: string | null;
  /** Created in the last moment: the card plays its arrival. */
  isFresh: (id: string) => boolean;
  clearFocusId: () => void;
  setText: (id: string, text: string) => void;
  /** Node `id`'s own text as the prompt words it ({@link notePrompt}). */
  textOf: (id: string) => string;
  removeNote: (id: string) => void;
  unlink: (id: string) => void;
  /** Makes the chain holding `id` the one on the right. */
  showChainOf: (id: string) => void;
  /** Speech to text, one at a time for the whole board. */
  voice: Dictation;
  /** The note the running (or last) dictation writes into. */
  dictatingId: string | null;
  /** Starts a dictation whose words join note `id`'s text. */
  dictate: (id: string) => void;
  /** Exactly one note is selected (the microphone shows for it alone). */
  soleSelection: boolean;
  /** One link is selected and nothing else (its Disconnect shows). */
  soleLink: boolean;
  /** Selects note `id` alone (its text box took the caret). */
  selectOnly: (id: string) => void;
  /** Replaces a variables node's variables (or a color node's colors). */
  setVars: (id: string, vars: PrompterVar[]) => void;
  /** Renames a temp node. */
  setName: (id: string, name: string) => void;
  /** Whether node `id` feeds values (variables, color or temp node). */
  isFeed: (id: string) => boolean;
  /** Feeds linked onward (into a chain or a temp node). */
  linkedFeeds: Set<string>;
  /** What each feed holds; a temp node shows its own. */
  carried: Map<string, CarriedValue[]>;
  /**
   * The notes of the option picked on the right, and its links
   * ({@link linkKey}): the rest of the chain dims. Empty when none is.
   */
  litNotes: ReadonlySet<string>;
  litLinks: ReadonlySet<string>;
  /** This board's file id. */
  selfId: string;
  /** The files prompts can come from; `null` while they are read. */
  sources: PromptSources | null;
  /** What each prompt file node brings in. */
  imports: ReadonlyMap<string, ResolvedImport>;
  /** Picks the prompt a prompt file node brings in. */
  setSource: (id: string, source: PromptRef) => void;
  /** Option `option` of a preset node was pressed ({@link withPick}). */
  togglePick: (id: string, option: string) => void;
  clearPicks: (id: string) => void;
  openFile: (fileId: string) => void;
};

/** Nothing imported, or nothing read yet. */
const NO_IMPORTS: ReadonlyMap<string, ResolvedImport> = new Map();
/** No notes or links: a steady empty set. */
const NONE: ReadonlySet<string> = new Set();

/** A link's name in {@link BoardContextValue.litLinks}. */
const linkKey = (from: string, to: string) => `${from}>${to}`;

const BoardContext = React.createContext<BoardContextValue | null>(null);

/** What a new node of `kind` starts with. */
function newNodeData(kind: NoteKind): NoteData {
  switch (kind) {
    case "vars":
      return { text: "", vars: [{ id: newPrompterId(), name: "", value: "" }] };
    case "color":
      return {
        text: "",
        vars: [{ id: newPrompterId(), name: "", value: DEFAULT_COLOR }],
      };
    case "temp":
      return { text: "", name: "" };
    default:
      return { text: "" };
  }
}

function useBoard() {
  const value = React.useContext(BoardContext);
  if (!value) throw new Error("useBoard outside the prompter board");
  return value;
}

/**
 * Calls `take` while rendering when a node's data changed from outside its
 * own boxes ({@link NoteData.rev}).
 */
function useOutsideChange(data: NoteData, take: () => void) {
  const rev = data.rev ?? 0;
  const [seen, setSeen] = React.useState(rev);
  if (rev !== seen) {
    setSeen(rev);
    take();
  }
}

/** Puts text on the clipboard; `copied` stays true for a moment after. */
function useCopied() {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  return { copied, copy };
}

/**
 * The wheel over a note's text zooms the board, like anywhere else on it.
 * Only a text too long for its box, with the caret in it, scrolls instead;
 * a pinch or ⌘/Ctrl + wheel zooms even then. (React Flow's `nowheel` class
 * would block all of these, always.)
 */
function useWheelInText(fieldRef: React.RefObject<HTMLTextAreaElement | null>) {
  React.useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    // A native listener: React Flow's own sits between here and React's.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const scrolls = field.scrollHeight > field.clientHeight + 1;
      if (scrolls && document.activeElement === field) e.stopPropagation();
    };
    field.addEventListener("wheel", onWheel, { passive: true });
    return () => field.removeEventListener("wheel", onWheel);
  }, [fieldRef]);
}

/**
 * A new node's first text box under `rootRef` takes the caret once,
 * retried while React Flow still hides the unmeasured node.
 */
function useFocusWhenNew(
  id: string,
  rootRef: React.RefObject<HTMLElement | null>,
) {
  const { focusId, clearFocusId } = useBoard();
  React.useEffect(() => {
    if (focusId !== id) return;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const field = rootRef.current?.querySelector<HTMLInputElement>(
        "input:not([type='color'])",
      );
      field?.focus({ preventScroll: true });
      if ((field && document.activeElement === field) || ++tries > 30) {
        clearFocusId();
        return;
      }
      frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [focusId, clearFocusId, id, rootRef]);
}

/**
 * `.prompter` files: prompt notes on a board (left) and the prompt their
 * chain makes, as Markdown (right). Notes are created, written in, dragged,
 * deleted and connected on the board; connecting A → B numbers them 1, 2
 * and the right side shows A's text followed by B's. Linking one note to
 * several makes options: the branches are named A, B, … (on the link and in
 * the badge, e.g. "3A"); in the prompt they hang under the forking note's
 * paragraph as a list, one line each ("- **A:** …").
 * When the options all lead on to one note, they are boxed as a group and
 * the prompt carries on from that note. The divider between
 * the two sides drags; below the `md` breakpoint they stack.
 *
 * Picking a note shows the microphone ({@link MicButton}) beside it: the
 * dictated words join that note's text. Needs an AI key in the workspace,
 * like every dictation.
 *
 * Hand tool (H, default): dragging the empty board pans; Select tool (V):
 * dragging draws a selection box and the picked notes drag together.
 * Space, the middle or the right button pan with either.
 *
 * Variables notes (toolbar's second button) hold name / value rows; linked
 * into a chain's Step 1, the chain's notes can write `:name` and the prompt
 * shows the value, updated as it changes. Color nodes hold named
 * colors (rows of name + color), used the same way. Temp nodes (named by the user) take links
 * from variables, color and other temp nodes, list what they carry, and
 * pass it all on into a Step 1 or another temp node. A group's name is its
 * handle: drag it to move all its notes.
 *
 * Prompt file nodes (P) bring in a prompt from another file: a `.prompter`
 * board's chain, or an entry of a `.prompt` library. Connected to other
 * notes they are a step like any note, and their text shows in the prompt;
 * it follows the file as that is saved. The chips over the prompt name them.
 *
 * Preset nodes (identity, character position, expression and hands, lighting
 * and color, camera, style, aspect ratio) offer a dropdown of ready-made
 * options; identity (how closely to match a reference image) and aspect ratio
 * take one at a time, the character nodes one of each group. The node shows
 * the options' names; character position, lighting and camera also show what
 * the picks do together on a simple 3D object. The wording is in the prompt,
 * the picture never is. Preset nodes connected straight to each other make
 * one combined prompt: two style nodes become one blend, and different sets
 * come together as one scene. While one is selected on a chain, the right
 * side stays on that chain.
 *
 * When the chain forks, the pills above the prompt pick one option: its
 * prompt shows (and copies) alone and the other branches dim.
 *
 * One selected prompt or prompt file node shows by itself on the right,
 * chained or not; the chips there switch to its chain and back, and
 * clearing the selection (or connecting nodes) shows the chain again. Each
 * of these nodes has a Copy button for its own text.
 *
 * Undo / redo cover every edit of the board (⌘/Ctrl+Z); inside a text box
 * the keys belong to the box. ⌘/Ctrl+D duplicates the selected nodes with
 * the links between them.
 *
 * Board: React Flow (`@xyflow/react`). Preview: MDXEditor, read-only.
 * Undo: `useBoardHistory`.
 * Data model and chain rules: `@/lib/prompter-doc`.
 *
 * Test ids: `prompter-pane*`, `prompter-note-*`, `prompter-vars-*`,
 * `prompter-color-*`, `prompter-temp-*`, `prompter-import-*`,
 * `prompter-preset-*`, `prompter-edge-*`,
 * `prompter-preview-*`, `prompter-variants-*` (see `data-test-id-list.md`).
 *
 * CSS: BEM blocks `prompter-pane`, `prompter-note`, `prompter-vars`,
 * `prompter-color`, `prompter-temp`, `prompter-edge`,
 * `prompter-preview` (`src/styles/prompter-pane.css`).
 */
export default function PrompterPane(props: PaneProps) {
  const text = typeof props.content === "string" ? props.content : "";
  const parsed = React.useMemo(() => {
    try {
      return { doc: parsePrompter(text), error: null };
    } catch (error) {
      return { doc: null, error: String(error) };
    }
    // Parsed once: the board owns the document after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!parsed.doc) {
    return (
      <div className="prompter-pane">
        <p
          className="prompter-pane__error"
          data-testid="prompter-pane-error-message"
        >
          This file is not a prompter board ({parsed.error}). Open it as text to
          fix it.
        </p>
      </div>
    );
  }
  return (
    <ReactFlowProvider>
      <PrompterBoard {...props} initial={parsed.doc} />
    </ReactFlowProvider>
  );
}

function PrompterBoard({
  id,
  isDark,
  registerSave,
  initial,
}: PaneProps & { initial: PrompterDoc }) {
  const dispatch = useAppDispatch();
  const focused = usePaneFocused();
  const flow = useReactFlow<NoteNode, ChainEdge>();
  const paneRef = React.useRef<HTMLDivElement>(null);
  const boardRef = React.useRef<HTMLDivElement>(null);

  const [nodes, setNodes] = React.useState(() => toNodes(initial.notes));
  const [edges, setEdges] = React.useState(() => toEdges(initial.links));
  const [focusId, setFocusId] = React.useState<string | null>(null);
  // Speech to text into one note: the words join its text when they are in,
  // even if another note was picked meanwhile.
  const aiKey = useAiKey();
  const [dictatingId, setDictatingId] = React.useState<string | null>(null);
  const dictatingRef = React.useRef<string | null>(null);
  const liveVoice = useDictation({
    aiKey,
    getContext: () => ({
      messages: [],
      draft: flow.getNode(dictatingRef.current ?? "")?.data.text ?? "",
    }),
    onText: (spoken) => {
      const target = dictatingRef.current;
      if (!target) return;
      setNodes((current) =>
        current.map((n) =>
          n.id === target
            ? {
                ...n,
                data: {
                  text: appendSpoken(n.data.text, spoken),
                  rev: (n.data.rev ?? 0) + 1,
                },
              }
            : n,
        ),
      );
      // The caret goes back only into a note that is still selected: a
      // text box never holds the caret behind an unselected note.
      if (flow.getNode(target)?.selected) setFocusId(target);
    },
  });
  // A new object every render; the cards only need a new one when the
  // dictation's state does. Its functions read their latest state through
  // the hook's refs, and `start` re-forms with the key and the model.
  const voice = React.useMemo(
    () => liveVoice,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      liveVoice.status,
      liveVoice.available,
      liveVoice.needsModel,
      liveVoice.error,
      liveVoice.stream,
      liveVoice.retry,
      liveVoice.heard,
      aiKey,
    ],
  );
  // The note whose chain is shown on the right.
  const [shownNote, setShownNote] = React.useState<string | null>(null);

  // How the prompt is laid out; saved with the board.
  const [format, setFormat] = React.useState<PrompterFormat>(
    initial.format ?? "list",
  );

  const doc = React.useMemo<PrompterDoc>(
    () => ({
      version: 1,
      format,
      notes: toNotes(nodes),
      links: toLinks(edges),
    }),
    [format, nodes, edges],
  );
  const docRef = React.useRef(doc);
  docRef.current = doc;

  // The prompt, chains and saving follow the board a beat behind: while a
  // note is dragged, React draws the moving note first and works these out
  // when it has time, instead of on every frame.
  const settledDoc = React.useDeferredValue(doc);
  // The same object while a note only moves: chains and prompts are not
  // worked out again until a move changes the order the options read in.
  const chainDoc = useSteady(settledDoc, samePrompts);

  // ── saving ────────────────────────────────────────────────────────
  const serialized = React.useMemo(
    () => serializePrompter(settledDoc),
    [settledDoc],
  );
  const lastSaved = React.useRef(serializePrompter(initial));
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  React.useEffect(() => {
    // Selection and measuring change the nodes too; only save real edits.
    if (serialized === lastSaved.current) return;
    lastSaved.current = serialized;
    save(serialized);
  }, [serialized, save]);
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializePrompter(docRef.current))),
  );

  // Made or brought back in the last second: their cards pop in on mount.
  const fresh = React.useRef(new Set<string>());
  const markFresh = React.useCallback((ids: readonly string[]) => {
    for (const noteId of ids) fresh.current.add(noteId);
    setTimeout(() => {
      for (const noteId of ids) fresh.current.delete(noteId);
    }, 1000);
  }, []);

  // ── undo / redo ───────────────────────────────────────────────────
  const { canUndo, canRedo, undo, redo } = useBoardHistory({
    doc: settledDoc,
    text: serialized,
    dragging: nodes.some((n) => n.dragging),
    latest: React.useCallback(() => docRef.current, []),
    onRestore: React.useCallback(
      (target: PrompterDoc) => {
        const here = new Set(docRef.current.notes.map((n) => n.id));
        markFresh(target.notes.filter((n) => !here.has(n.id)).map((n) => n.id));
        setNodes((current) => {
          const byId = new Map(current.map((n) => [n.id, n]));
          return toNodes(target.notes).map((node) => {
            const old = byId.get(node.id);
            if (!old) return node;
            // Keeps what React Flow measured, and the selection.
            return {
              ...old,
              position: node.position,
              data: { ...node.data, rev: (old.data.rev ?? 0) + 1 },
            };
          });
        });
        setEdges(toEdges(target.links));
        setFormat(target.format ?? "list");
      },
      [markFresh],
    ),
  });

  // ── chains ────────────────────────────────────────────────────────
  // Prompts from other files: read again when one is saved, renamed or
  // deleted, so what they bring in is always their newest text.
  const sources = usePromptSources();
  const importRefs = useSteady(
    React.useMemo(
      () => chainDoc.notes.filter((n) => n.kind === "prompt"),
      [chainDoc],
    ),
    sameRefs,
  );
  const imports = useSteady(
    React.useMemo(
      () =>
        sources && importRefs.length
          ? resolveImports(importRefs, sources, id)
          : NO_IMPORTS,
      [sources, importRefs, id],
    ),
    sameImports,
  );
  const readings = React.useMemo(
    () => readChains(chainDoc, imports),
    [chainDoc, imports],
  );
  // Kept the same object while their contents don't change (a drag moves
  // notes, not chains), so the cards reading them don't redraw each frame.
  const feedIds = useSteady(
    React.useMemo(
      () => new Set(chainDoc.notes.filter(isFeedNote).map((n) => n.id)),
      [chainDoc],
    ),
    sameSet,
  );
  const linkedFeeds = useSteady(
    React.useMemo(
      () =>
        new Set(
          chainDoc.links.filter((l) => feedIds.has(l.from)).map((l) => l.from),
        ),
      [chainDoc, feedIds],
    ),
    sameSet,
  );
  const carried = useSteady(
    React.useMemo(() => carriedValues(chainDoc), [chainDoc]),
    sameCarried,
  );
  const chains = useSteady(
    React.useMemo(() => readings.map((r) => r.order), [readings]),
    sameChains,
  );
  const places = useSteady(
    React.useMemo(() => chainPlaces(readings), [readings]),
    samePlaces,
  );
  const groups = React.useMemo(
    () =>
      readings.flatMap((r, chainIndex) =>
        r.groups.map((g) => ({ ...g, chain: chainIndex })),
      ),
    [readings],
  );

  // ── one node ──────────────────────────────────────────────────────
  // A node selected by itself shows alone on the right, until its chain is
  // asked for (`whole`); selecting another one starts over.
  const selectedNodes = nodes.filter((n) => n.selected);
  const sole = selectedNodes.length === 1 ? selectedNodes[0] : null;
  const soleNote =
    sole?.type === "note" || sole?.type === "prompt" || sole?.type === "preset"
      ? sole.id
      : null;
  // A connected preset node starts with its chain: options are picked for
  // what they make together with the nodes around it.
  const chainFirst = sole?.type === "preset" && places.has(sole.id);
  const soleKey = soleNote && `${soleNote}${chainFirst ? "+" : ""}`;
  const [whole, setWhole] = React.useState(false);
  const [soleSeen, setSoleSeen] = React.useState(soleKey);
  if (soleSeen !== soleKey) {
    setSoleSeen(soleKey);
    setWhole(chainFirst);
    if (soleNote) setShownNote(soleNote);
  }
  const alone = soleNote !== null && !whole;
  const solePlace = soleNote ? places.get(soleNote) : undefined;
  const soleLabel = !soleNote
    ? null
    : solePlace
      ? `Step ${solePlace.step}${solePlace.option}`
      : sole?.type === "prompt"
        ? "Prompt file"
        : sole?.data.preset
          ? PRESETS[sole.data.preset].title
          : "Node";

  const shownPlace = shownNote ? places.get(shownNote) : undefined;
  const activeChain = shownPlace ? shownPlace.chain : chains.length ? 0 : -1;
  const reading = readings[activeChain];

  // ── options ───────────────────────────────────────────────────────
  // The option picked on the right: its prompt shows alone, and the rest
  // of its chain dims on the board.
  const [pickedId, setPickedId] = React.useState<string | null>(null);
  const options = React.useMemo(
    () =>
      reading?.forks.length
        ? chainVariants(chainDoc, reading, imports)
        : { variants: [], total: 0 },
    [chainDoc, reading, imports],
  );
  const variantTotal = options.total;
  const variants = useSteady<readonly PromptVariant[]>(
    options.variants,
    sameVariants,
  );
  // Kept, but not in force, while one node shows alone.
  const picked = alone
    ? null
    : (variants.find((v) => v.id === pickedId) ?? null);
  const soleText = React.useMemo(
    () => (soleNote ? notePrompt(chainDoc, soleNote, imports) : ""),
    [soleNote, chainDoc, imports],
  );
  const prompt = alone ? soleText : (picked?.prompt ?? reading?.prompt ?? "");
  const litNotes = useSteady<ReadonlySet<string>>(
    picked ? new Set(picked.path) : NONE,
    sameSet,
  );
  const litLinks = useSteady<ReadonlySet<string>>(
    picked
      ? new Set(
          picked.path.slice(1).map((to, i) => linkKey(picked.path[i], to)),
        )
      : NONE,
    sameSet,
  );

  const pickedNow = picked?.id ?? null;
  const shownNotes = alone
    ? [soleNote]
    : (picked?.path ?? reading?.order ?? []);
  const shownCount = shownNotes.length;
  // The files the shown prompt draws on, in its order.
  const importChips = useSteady<readonly ImportChip[]>(
    shownNotes.flatMap((noteId) => {
      const brought = imports.get(noteId);
      if (!brought || brought.problem === "unset") return [];
      const ref = importRefs.find((n) => n.id === noteId)?.source;
      return [
        {
          id: noteId,
          path: brought.file?.path ?? ref?.path ?? "",
          label: brought.label,
          trouble: brought.problem !== null || brought.partial,
        },
      ];
    }),
    sameChips,
  );

  // ── edits ─────────────────────────────────────────────────────────
  const addNote = React.useCallback(
    (
      at?: XYPosition,
      kind: NoteKind = "note",
      data: NoteData = newNodeData(kind),
    ) => {
      let position: XYPosition;
      if (at) {
        position = { x: at.x - NOTE_WIDTH / 2, y: at.y - 24 };
      } else {
        const rect = boardRef.current?.getBoundingClientRect();
        const center = rect
          ? flow.screenToFlowPosition({
              x: rect.left + rect.width / 2,
              y: rect.top + rect.height / 2,
            })
          : { x: 0, y: 0 };
        const height =
          data.preset && showsPicture(data.preset)
            ? PRESET_HEIGHT
            : NOTE_HEIGHT;
        position = freeSpot(
          flow.getNodes(),
          { x: center.x - NOTE_WIDTH / 2, y: center.y - height / 2 },
          height,
        );
        // Bring the new note into view, keeping the zoom.
        void flow.setCenter(
          position.x + NOTE_WIDTH / 2,
          position.y + height / 2,
          { zoom: flow.getZoom(), duration: 380 },
        );
      }
      const noteId = newPrompterId();
      setNodes((current) => [
        ...current.map((n) => (n.selected ? { ...n, selected: false } : n)),
        {
          id: noteId,
          type: kind,
          position,
          data,
          selected: true,
        },
      ]);
      markFresh([noteId]);
      setFocusId(noteId);
    },
    [flow, markFresh],
  );

  /** Copies the selected nodes, with the links between them, just beside. */
  const duplicate = React.useCallback(() => {
    const { notes, links } = docRef.current;
    const selected = new Set(
      flow
        .getNodes()
        .filter((n) => n.selected)
        .map((n) => n.id),
    );
    if (!selected.size) return;
    const copies = new Map<string, string>();
    const made = notes
      .filter((n) => selected.has(n.id))
      .map((note): PrompterNote => {
        const copyId = newPrompterId();
        copies.set(note.id, copyId);
        return {
          ...note,
          id: copyId,
          x: note.x + NOTE_GAP,
          y: note.y + NOTE_GAP,
          ...(note.vars
            ? { vars: note.vars.map((v) => ({ ...v, id: newPrompterId() })) }
            : {}),
        };
      });
    markFresh(made.map((n) => n.id));
    setNodes((current) => [
      ...current.map((n) => (n.selected ? { ...n, selected: false } : n)),
      ...toNodes(made).map((n) => ({ ...n, selected: true })),
    ]);
    setEdges((current) => [
      ...current,
      ...toEdges(
        links.flatMap((l) => {
          const from = copies.get(l.from);
          const to = copies.get(l.to);
          return from && to ? [{ id: newPrompterId(), from, to }] : [];
        }),
      ),
    ]);
  }, [flow, markFresh]);

  const onConnect = React.useCallback((c: Connection) => {
    const { notes, links } = docRef.current;
    setEdges(toEdges(connect(links, notes, c.source, c.target)));
    // Nothing selected: the prompt they now make together shows.
    setNodes((current) =>
      current.map((n) => (n.selected ? { ...n, selected: false } : n)),
    );
    setShownNote(c.source);
  }, []);

  /** The toolbar's buttons: a new node of `kind` in the middle of the view. */
  const addKind = React.useCallback(
    (kind: NoteKind, preset?: PresetKind) =>
      addNote(
        undefined,
        kind,
        preset && { text: "", preset, picks: initialPicks(preset) },
      ),
    [addNote],
  );

  // Steady functions: a new one makes React Flow go through every node.
  const onNodesChange = React.useCallback<OnNodesChange<NoteNode>>(
    (changes) => setNodes((current) => changes.applyTo(current)),
    [],
  );
  const onEdgesChange = React.useCallback<OnEdgesChange<ChainEdge>>(
    (changes) => setEdges((current) => changes.applyTo(current)),
    [],
  );
  const isValidConnection = React.useCallback(
    (c: Connection | ChainEdge) =>
      canConnect(docRef.current, c.source, c.target),
    [],
  );
  const showNodesChain = React.useCallback(
    (_: unknown, node: NoteNode) => setShownNote(node.id),
    [],
  );

  const clearFocusId = React.useCallback(() => setFocusId(null), []);
  const selectedNotes = selectedNodes.length;
  const selectedLinks = edges.filter((e) => e.selected).length;
  const soleSelection = selectedNotes === 1;
  const soleLink = selectedNotes === 0 && selectedLinks === 1;

  // No extra frame around box-selected notes: React Flow draws one that
  // sits over the notes and swallows clicks into their text. Selected notes
  // show their own ring and drag together without it.
  const storeApi = useReactFlowStoreApi();
  React.useEffect(() => {
    const options = storeApi.optionsStore;
    return options.subscribe((state) => {
      if (state.nodesSelectionActive) {
        options.setState({ nodesSelectionActive: false });
      }
    });
  }, [storeApi]);

  // Hand tool (default): dragging the empty board pans. Select tool:
  // dragging draws a selection box, and the picked notes drag together.
  // Space, the middle or the right button pan with either.
  const [tool, setTool] = React.useState<BoardTool>("hand");

  /** Moves notes `ids` by (dx, dy) board units, and selects just them. */
  const moveNotes = React.useCallback(
    (ids: readonly string[], dx: number, dy: number) => {
      const moving = new Set(ids);
      setNodes((current) =>
        current.map((n) =>
          moving.has(n.id)
            ? {
                ...n,
                selected: true,
                position: { x: n.position.x + dx, y: n.position.y + dy },
              }
            : n.selected
              ? { ...n, selected: false }
              : n,
        ),
      );
    },
    [],
  );
  const board = React.useMemo<BoardContextValue>(
    () => ({
      places,
      activeChain,
      focusId,
      clearFocusId,
      isFresh: (noteId) => fresh.current.has(noteId),
      setText: (noteId, value) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId ? { ...n, data: { ...n.data, text: value } } : n,
          ),
        ),
      textOf: (noteId) => notePrompt(docRef.current, noteId, imports),
      removeNote: (noteId) =>
        void flow.deleteElements({ nodes: [{ id: noteId }] }),
      unlink: (edgeId) => void flow.deleteElements({ edges: [{ id: edgeId }] }),
      showChainOf: setShownNote,
      voice,
      dictatingId,
      dictate: (noteId) => {
        dictatingRef.current = noteId;
        setDictatingId(noteId);
        void voice.start();
      },
      soleSelection,
      soleLink,
      setVars: (noteId, vars) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId ? { ...n, data: { ...n.data, vars } } : n,
          ),
        ),
      setName: (noteId, name) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId ? { ...n, data: { ...n.data, name } } : n,
          ),
        ),
      isFeed: (noteId) => feedIds.has(noteId),
      linkedFeeds,
      carried,
      litNotes,
      litLinks,
      selfId: id,
      sources,
      imports,
      setSource: (noteId, source) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId ? { ...n, data: { ...n.data, source } } : n,
          ),
        ),
      togglePick: (noteId, option) =>
        setNodes((current) =>
          current.map((n) => {
            if (n.id !== noteId) return n;
            const { preset, picks = [] } = n.data;
            if (!preset) return n;
            return {
              ...n,
              data: { ...n.data, picks: withPick(preset, picks, option) },
            };
          }),
        ),
      clearPicks: (noteId) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId ? { ...n, data: { ...n.data, picks: [] } } : n,
          ),
        ),
      openFile: (fileId) => void dispatch(openFile(fileId)),
      selectOnly: (noteId) =>
        setNodes((current) =>
          current.map((n) =>
            n.id === noteId
              ? n.selected
                ? n
                : { ...n, selected: true }
              : n.selected
                ? { ...n, selected: false }
                : n,
          ),
        ),
    }),
    [
      places,
      activeChain,
      focusId,
      clearFocusId,
      flow,
      voice,
      dictatingId,
      soleSelection,
      soleLink,
      feedIds,
      linkedFeeds,
      carried,
      litNotes,
      litLinks,
      id,
      sources,
      imports,
      dispatch,
    ],
  );

  // Status bar: "5 Nodes · 1 Chain" (prompt nodes only).
  const noteCount = doc.notes.length - feedIds.size;
  const chainCount = chains.length;
  React.useEffect(() => {
    publishCounts(id, [
      {
        id: "notes",
        n: noteCount,
        one: "Node",
        many: "Nodes",
        title: "Prompt nodes on this board",
      },
      {
        id: "chains",
        n: chainCount,
        one: "Chain",
        many: "Chains",
        title: "Chains of connected nodes — each makes one prompt",
      },
    ]);
  }, [id, noteCount, chainCount]);
  React.useEffect(() => () => publishCounts(id, null), [id]);

  // Board keys, unless the user is typing: N adds a note, P a prompt file, V / H pick the
  // tool, Escape drops the selection, ⌘/Ctrl+A selects every note, ⌘/Ctrl+Z
  // undoes (Shift, or Y: redoes). While typing too: ⌘/Ctrl+D
  // duplicates.
  React.useEffect(() => {
    if (!focused) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const key = e.key.toLowerCase();
      const mod = e.metaKey || e.ctrlKey;
      const inPane =
        !target ||
        target === document.body ||
        Boolean(paneRef.current?.contains(target));
      if (mod && !e.altKey && inPane) {
        if (key === "d" && !e.shiftKey) {
          e.preventDefault();
          if (!e.repeat) duplicate();
          return;
        }
      }
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      if (mod && !e.altKey && inPane && (key === "z" || key === "y")) {
        e.preventDefault();
        if (key === "y" || e.shiftKey) redo();
        else undo();
        return;
      }
      // Only from the board itself (or nowhere): not from a menu or dialog.
      const onBoard =
        !target ||
        target === document.body ||
        Boolean(boardRef.current?.contains(target));
      if (key === "escape" && onBoard) {
        setNodes((current) =>
          current.map((n) => (n.selected ? { ...n, selected: false } : n)),
        );
        setEdges((current) =>
          current.map((l) => (l.selected ? { ...l, selected: false } : l)),
        );
        return;
      }
      if (key === "a" && mod && !e.altKey && onBoard) {
        e.preventDefault();
        setNodes((current) => current.map((n) => ({ ...n, selected: true })));
        return;
      }
      if (!["n", "p", "v", "h"].includes(key) || mod || e.altKey) return;
      e.preventDefault();
      if (key === "n") addNote();
      else if (key === "p") addNote(undefined, "prompt");
      else setTool(key === "v" ? "select" : "hand");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused, addNote, duplicate, undo, redo]);

  const showChain = React.useCallback(
    (index: number) => {
      const ids = chains[index];
      if (!ids) return;
      setWhole(true);
      // From one of its own nodes: only the prompt changes, the board stays.
      if (alone && solePlace?.chain === index) return;
      setShownNote(ids[0]);
      void flow.fitView({
        nodes: ids.map((noteId) => ({ id: noteId })),
        duration: 450,
        padding: 0.3,
        maxZoom: 1,
      });
    },
    [chains, flow, alone, solePlace],
  );

  /** Back from the chain to the selected node by itself. */
  const showAlone = React.useCallback(() => {
    setWhole(false);
    setShownNote(soleNote);
  }, [soleNote]);

  /** Selects the node behind an imported chip and brings it into view. */
  const showNode = React.useCallback(
    (noteId: string) => {
      setNodes((current) =>
        current.map((n) =>
          Boolean(n.selected) === (n.id === noteId)
            ? n
            : { ...n, selected: n.id === noteId },
        ),
      );
      void flow.fitView({
        nodes: [{ id: noteId }],
        duration: 450,
        padding: 0.6,
        maxZoom: 1,
      });
    },
    [flow],
  );

  return (
    <BoardContext.Provider value={board}>
      <div ref={paneRef} className="prompter-pane" data-testid="prompter-pane">
        <PaneSplit
          sideSize="42%"
          sideMinSize={260}
          sideMaxSize="75%"
          mainMinSize={280}
        >
          <div
            ref={boardRef}
            className="prompter-pane__board"
            data-testid="prompter-pane-board"
            // Focusable, so a press on the board can take the caret out of a
            // note: React Flow stops presses on the board from moving focus,
            // which left the last note typing in (Space added spaces to it).
            tabIndex={-1}
            onPointerDownCapture={(e) => {
              const target = e.target as Element;
              if (
                target.closest(
                  "textarea, input, select, button, [contenteditable='true']",
                )
              ) {
                return;
              }
              const active = document.activeElement;
              if (active && active !== e.currentTarget) {
                if (e.currentTarget.contains(active)) {
                  e.currentTarget.focus({ preventScroll: true });
                }
              }
            }}
            // Double-click / double-tap on the empty board adds a note there.
            // A native dblclick: with the Select tool React Flow reports
            // pane clicks from pointerup, whose `detail` is always 0.
            onDoubleClick={(e) => {
              const target = e.target as Element;
              if (!target.classList.contains("react-flow__pane")) return;
              addNote(
                flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }),
              );
            }}
          >
            <ReactFlow<NoteNode, ChainEdge>
              className="prompter-pane__flow"
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              edgeTypes={EDGE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onNodeClick={showNodesChain}
              onNodeDragStart={showNodesChain}
              connectionLineType={ConnectionLineType.Bezier}
              connectionRadius={40}
              fitView
              fitViewOptions={FIT_VIEW}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              zoomOnDoubleClick={false}
              selectionOnDrag={tool === "select"}
              panOnDrag={tool === "select" ? PAN_BUTTONS : true}
              selectionMode={SelectionMode.Partial}
              deleteKeyCode={focused ? DELETE_KEYS : null}
              // A click with a slight wobble stays a click, not a drag.
              nodeDragThreshold={4}
            >
              <Background
                variant={BackgroundVariant.Lines}
                gap={24}
                lineWidth={1}
              />
              <EditBar
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undo}
                onRedo={redo}
                selected={selectedNotes}
                onDuplicate={duplicate}
              />
              <BoardToolbar tool={tool} onTool={setTool} onAdd={addKind} />
              {/* Behind the notes and links, in board units. */}
              <ViewportPortal>
                {groups.map((group) => (
                  <OptionBox
                    key={`${group.fork}-${group.join}`}
                    group={group}
                    nodes={nodes}
                    active={group.chain === activeChain}
                    onMove={moveNotes}
                  />
                ))}
              </ViewportPortal>
            </ReactFlow>
            {doc.notes.length ? null : (
              <p
                className="prompter-pane__hint"
                data-testid="prompter-pane-empty-message"
              >
                Double-click the board, press <strong>+</strong> below, or press{" "}
                <Kbd>N</Kbd> to write your first prompt.
              </p>
            )}
          </div>

          <PreviewPanel
            isDark={isDark}
            prompt={prompt}
            chains={chains}
            activeChain={activeChain}
            onShowChain={showChain}
            node={soleLabel}
            alone={alone}
            onShowNode={showAlone}
            format={format}
            onFormat={setFormat}
            variants={variants}
            variantTotal={variantTotal}
            picked={pickedNow}
            onPick={setPickedId}
            noteCount={shownCount}
            imports={importChips}
            onShowImport={showNode}
          />
        </PaneSplit>
      </div>
    </BoardContext.Provider>
  );
}

/**
 * Right side: the active chain's prompt as Markdown, or the text of the one
 * selected node; a Copy button for what is shown; a chip per chain when
 * there is more than one, or a node to switch from; and a pill per option
 * when the chain forks.
 */
const PreviewPanel = React.memo(function PreviewPanel({
  isDark,
  prompt,
  chains,
  activeChain,
  onShowChain,
  node,
  alone,
  onShowNode,
  format,
  onFormat,
  variants,
  variantTotal,
  picked,
  onPick,
  noteCount,
  imports,
  onShowImport,
}: {
  isDark: boolean;
  prompt: string;
  chains: string[][];
  activeChain: number;
  onShowChain: (index: number) => void;
  /** The one selected node's name (`Step 2`); `null` when there is none. */
  node: string | null;
  /** That node shows by itself, not its chain. */
  alone: boolean;
  onShowNode: () => void;
  format: PrompterFormat;
  onFormat: (format: PrompterFormat) => void;
  variants: readonly PromptVariant[];
  variantTotal: number;
  /** The picked option's id; `null` for the whole prompt. */
  picked: string | null;
  onPick: (id: string | null) => void;
  /** Notes in the shown prompt. */
  noteCount: number;
  /** The files the shown prompt draws on. */
  imports: readonly ImportChip[];
  onShowImport: (id: string) => void;
}) {
  const { copied, copy } = useCopied();
  const chain = activeChain >= 0 ? chains[activeChain] : null;

  return (
    <section className="prompter-preview" data-testid="prompter-preview">
      <header className="prompter-preview__head">
        <h2 className="prompter-preview__title">Prompt</h2>
        {chains.length > 1 || (node && chains.length) ? (
          <div
            className="prompter-preview__chains"
            role="group"
            aria-label="Shown prompt"
          >
            {node ? (
              <button
                type="button"
                className={cn(
                  "prompter-preview__chain",
                  alone && "prompter-preview__chain--active",
                )}
                aria-pressed={alone}
                title="Show only the selected node"
                data-testid="prompter-preview-node-button"
                onClick={onShowNode}
              >
                {node}
              </button>
            ) : null}
            {chains.map((ids, index) => (
              <button
                key={ids[0]}
                type="button"
                className={cn(
                  "prompter-preview__chain",
                  !alone &&
                    index === activeChain &&
                    "prompter-preview__chain--active",
                )}
                aria-pressed={!alone && index === activeChain}
                data-testid={`prompter-preview-chain-${ids[0]}-button`}
                onClick={() => onShowChain(index)}
              >
                {chains.length > 1 ? `Chain ${index + 1}` : "Chain"}
              </button>
            ))}
          </div>
        ) : null}
        <LayoutSwitch format={format} onFormat={onFormat} />
        <PaneBarButton
          label={copied ? "Copied" : "Copy prompt"}
          hint="The text shown below, as Markdown"
          data-testid="prompter-preview-copy-button"
          disabled={!prompt}
          onClick={() => copy(prompt)}
        >
          <IconSwap id={copied ? "done" : "copy"}>
            {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
          </IconSwap>
        </PaneBarButton>
      </header>

      <AnimatePresence initial={false}>
        {chain && !alone && variants.length > 1 ? (
          <VariantPicker
            key={chain[0]}
            variants={variants}
            total={variantTotal}
            picked={picked}
            onPick={onPick}
          />
        ) : null}
      </AnimatePresence>

      <ImportChips imports={imports} onShow={onShowImport} />

      {(alone || chain) && prompt ? null : (
        <p
          className="prompter-preview__notice"
          data-testid={
            alone
              ? "prompter-preview-node-blank-message"
              : chain
                ? "prompter-preview-blank-message"
                : "prompter-preview-empty-message"
          }
        >
          {alone
            ? "This node has no text yet."
            : chain
              ? "The connected nodes are still empty. Write in them and the prompt builds up below."
              : "Connect two nodes: drag from the dot on a node\u2019s right edge onto another node. Their joined prompt shows below. Link one node to several to give options."}
        </p>
      )}
      <div className="prompter-preview__body">
        {/* Always on screen, empty until there is text to show. */}
        <React.Suspense fallback={<MarkdownSkeleton />}>
          <PrompterPreview markdown={prompt} isDark={isDark} />
        </React.Suspense>
      </div>

      <footer
        className="prompter-preview__foot"
        data-testid="prompter-preview-stats-message"
      >
        {alone || chain
          ? `${noteCount} ${noteCount === 1 ? "node" : "nodes"} · ${prompt.length.toLocaleString()} characters`
          : "No chain yet"}
      </footer>
    </section>
  );
});

/**
 * How the prompt is laid out. List: a paragraph per note, options listed
 * under their note. Paragraph: the whole chain as one paragraph, options
 * inline. Apart from the panel, which redraws with every letter typed.
 */
const LayoutSwitch = React.memo(function LayoutSwitch({
  format,
  onFormat,
}: {
  format: PrompterFormat;
  onFormat: (format: PrompterFormat) => void;
}) {
  return (
    <div
      className="prompter-preview__layout"
      role="group"
      aria-label="Prompt layout"
    >
      {(
        [
          ["list", "List: a paragraph per node", IconList],
          ["paragraph", "Paragraph: one block of text", IconPilcrow],
        ] as const
      ).map(([value, label, Icon]) => (
        <ToolTip key={value} label={label}>
          <button
            type="button"
            className={cn(
              "prompter-preview__layout-button",
              format === value && "prompter-preview__layout-button--on",
            )}
            aria-label={label}
            aria-pressed={format === value}
            data-testid={`prompter-preview-${value}-layout-button`}
            onClick={() => onFormat(value)}
          >
            <Icon aria-hidden className="prompter-preview__layout-icon" />
          </button>
        </ToolTip>
      ))}
    </div>
  );
});

/** A chained note's step number, on its top left corner. */
function StepBadge({
  id,
  place,
  active,
}: {
  id: string;
  place: ChainPlace | undefined;
  active: boolean;
}) {
  return (
    <AnimatePresence>
      {place ? (
        <m.span
          key="badge"
          className={cn(
            "prompter-note__badge",
            active && "prompter-note__badge--active",
          )}
          data-testid={`prompter-note-${id}-step-message`}
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.3, opacity: 0 }}
          transition={{ ...pop, opacity: quick }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={`${place.step}${place.option}`}
              className="prompter-note__step"
              initial={{ y: "-70%", opacity: 0, filter: "blur(2px)" }}
              animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
              exit={{ y: "70%", opacity: 0, filter: "blur(2px)" }}
              transition={{ ...pop, opacity: quick, filter: quick }}
            >
              {place.step}
              {place.option}
            </m.span>
          </AnimatePresence>
        </m.span>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * One prompt note: grip + step label + delete on top, the text below, an
 * input dot on the left edge and an output dot on the right. Chained notes
 * wear a number badge that pops in, and rolls when the step changes.
 */
/** Copies node `id`'s own text, worded as in the prompt. */
function NodeCopyButton({
  id,
  empty,
  testId,
}: {
  id: string;
  /** The node has no text: nothing to copy. */
  empty: boolean;
  testId: string;
}) {
  const board = useBoard();
  const { copied, copy } = useCopied();
  return (
    <button
      type="button"
      className="prompter-note__copy"
      aria-label="Copy node text"
      title={copied ? "Copied" : "Copy node text"}
      disabled={empty}
      data-testid={testId}
      onClick={() => copy(board.textOf(id))}
    >
      <IconSwap id={copied ? "done" : "copy"}>
        {copied ? (
          <IconCheck aria-hidden className="prompter-note__icon" />
        ) : (
          <IconCopy aria-hidden className="prompter-note__icon" />
        )}
      </IconSwap>
    </button>
  );
}

/** Held longer than this, Space means "pan the board", not a space. */
const SPACE_HOLD_MS = 220;

/** A note's text box or a variables note's input. */
type TextField = HTMLTextAreaElement | HTMLInputElement;

/** Types `text` at the caret like a key would: undo and onChange work. */
function typeAtCaret(field: TextField, text: string) {
  field.focus({ preventScroll: true });
  // Still the one way to insert with the field's own undo history.
  if (document.execCommand("insertText", false, text)) return;
  const end = field.value.length;
  field.setRangeText(
    text,
    field.selectionStart ?? end,
    field.selectionEnd ?? end,
    "end",
  );
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Prevent note writing on holding Space: Space held down (to drag the
 * board) must not type a row of spaces into the note that has the caret.
 * A Space press in the text waits: let go quickly (or type the next key)
 * and it is a space; held past {@link SPACE_HOLD_MS}, it repeats, or the
 * mouse goes down, and the note lets go of the caret instead, so the board
 * gets the held Space and pans.
 */
function useSpaceHoldGuard() {
  const pending = React.useRef<{
    field: TextField;
    timer: number;
    held: boolean;
    stop: () => void;
  } | null>(null);

  const clear = React.useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    window.clearTimeout(p.timer);
    p.stop();
  }, []);
  React.useEffect(() => clear, [clear]);

  /** Space is held: no space, and the caret leaves so the board pans. */
  const hold = React.useCallback(() => {
    const p = pending.current;
    if (!p || p.held) return;
    p.held = true;
    window.clearTimeout(p.timer);
    p.field.blur();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<TextField>) => {
    const p = pending.current;
    const space =
      e.key === " " &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.nativeEvent.isComposing;
    if (!space) {
      // The next key came while Space was still down: fast typing. The
      // space goes in first, then this key as usual.
      if (p && !p.held) {
        clear();
        typeAtCaret(p.field, " ");
      }
      return;
    }
    e.preventDefault();
    if (p) {
      if (e.repeat) hold();
      return;
    }
    const field = e.currentTarget;
    // Let go anywhere (the caret may have left), or press the mouse: decide.
    const onUp = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      const now = pending.current;
      clear();
      if (now && !now.held) typeAtCaret(now.field, " ");
    };
    const onPointer = () => hold();
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("pointerdown", onPointer, true);
    pending.current = {
      field,
      held: false,
      timer: window.setTimeout(hold, SPACE_HOLD_MS),
      stop: () => {
        window.removeEventListener("keyup", onUp, true);
        window.removeEventListener("pointerdown", onPointer, true);
      },
    };
  };

  // The window listener decides; this only keeps React's handler shape.
  const onKeyUp = (e: React.KeyboardEvent<TextField>) => {
    if (e.key === " " && pending.current) e.preventDefault();
  };

  return { onKeyDown, onKeyUp };
}

function NoteCard({ id, data, selected }: NodeProps<NoteNode>) {
  const spaceGuard = useSpaceHoldGuard();
  const board = useBoard();
  const place = board.places.get(id);
  const active = place != null && place.chain === board.activeChain;
  // Another option is picked on the right: this one steps back.
  const dimmed = active && board.litNotes.size > 0 && !board.litNotes.has(id);
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  // The box keeps its own text. React Flow hands `data` to the node a beat
  // after `setNodes` (from an effect), so a box bound to `data.text` was put
  // back to the old text after each key, then set again — and the caret
  // jumped to the end. Outside changes come in through `data.rev`.
  const [text, setText] = React.useState(data.text);
  useOutsideChange(data, () => setText(data.text));
  useWheelInText(textRef);

  // A new note takes the caret. React Flow keeps a node hidden until it is
  // measured, and hidden fields refuse focus, so retry for a few frames.
  const { focusId, clearFocusId } = board;
  React.useEffect(() => {
    if (focusId !== id) return;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const field = textRef.current;
      field?.focus({ preventScroll: true });
      if (document.activeElement === field || ++tries > 30) {
        clearFocusId();
        return;
      }
      frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => cancelAnimationFrame(frame);
  }, [focusId, clearFocusId, id]);

  // A note's text box holds the caret only while the note is selected.
  // Unselected (a click elsewhere, Escape, another selection) it lets go,
  // so keys meant for the board — Space to pan — never type into it.
  React.useEffect(() => {
    if (selected) return;
    const field = textRef.current;
    if (field && document.activeElement === field) field.blur();
  }, [selected]);

  // Read once: only a note made just now plays its arrival.
  const [arriving] = React.useState(() => board.isFresh(id));
  // React Flow measures the connection dots while the card is still scaled
  // and shifted by its arrival, and a transform never fires a resize: measure
  // again once it has landed, or links would end beside the dots.
  const updateNodeInternals = useUpdateNodeInternals();

  const { voice } = board;
  const busy = voice.status !== null;
  const dictatingHere = busy && board.dictatingId === id;
  const showMic =
    (voice.available || busy) &&
    (busy ? dictatingHere : selected && board.soleSelection);
  const showError =
    Boolean(voice.error) && board.dictatingId === id && (selected || busy);

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: dimmed ? 0.4 : 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-note",
        place && "prompter-note--chained",
        active && "prompter-note--active",
        selected && "prompter-note--selected",
      )}
      data-testid={`prompter-note-${id}-item`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="prompter-note__handle"
        aria-label="Connect into this node"
      />

      <StepBadge id={id} place={place} active={active} />

      <header className="prompter-note__head">
        <IconGripHorizontal aria-hidden className="prompter-note__grip" />
        <span className="prompter-note__label">
          {place
            ? place.option
              ? `Step ${place.step}${place.option}`
              : `Step ${place.step}`
            : "Node"}
        </span>
        <NodeCopyButton
          id={id}
          empty={!text.trim()}
          testId={`prompter-note-${id}-copy-button`}
        />
        <button
          type="button"
          className="prompter-note__delete"
          aria-label="Delete node"
          title="Delete node"
          data-testid={`prompter-note-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-note__icon" />
        </button>
      </header>

      <textarea
        ref={textRef}
        // `nodrag`: React Flow's behaviour hook (select text here without
        // dragging the note) — never styled. React Flow also puts such names
        // on its own nodes, which is why it is not a BEM class of ours.
        className="prompter-note__text nodrag"
        value={text}
        rows={3}
        spellCheck
        placeholder="Write a prompt…"
        aria-label="Prompt text"
        data-testid={`prompter-note-${id}-text-input`}
        onFocus={() => {
          board.showChainOf(id);
          if (!selected) board.selectOnly(id);
        }}
        onKeyDown={(e) => {
          // Escape leaves the text: the board's keys work again.
          if (e.key === "Escape") e.currentTarget.blur();
          else spaceGuard.onKeyDown(e);
        }}
        onKeyUp={spaceGuard.onKeyUp}
        onChange={(e) => {
          setText(e.target.value);
          board.setText(id, e.target.value);
        }}
      />
      {dictatingHere ? (
        <DictationOverlay
          voice={voice}
          // `nodrag`: React Flow hook, so its buttons never drag the note.
          className="prompter-note__voice-input nodrag"
          onCancel={() => textRef.current?.focus()}
        />
      ) : null}

      {/* Beside the picked note, unscaled by the zoom. `nopan`: React Flow
          hook, so pressing it never pans the board. */}
      {/* Only mounted when it has something: a mounted toolbar follows every
          pan, zoom and drag frame, even when hidden. */}
      {showMic || showError ? (
        <NodeToolbar
          isVisible
          position={Position.Right}
          align="start"
          offset={16}
          className="prompter-note__toolbar nopan"
        >
          <AnimatePresence>
            {showMic ? (
              <MicButton
                key="mic"
                testId={`prompter-note-${id}-voice`}
                label="Dictate into this node"
                state={
                  voice.status === "recording"
                    ? "recording"
                    : busy
                      ? "working"
                      : "idle"
                }
                needsModel={voice.needsModel}
                // Beside the pill, level with its top: never over the note.
                menuSide="right"
                menuAlign="start"
                onPress={() => {
                  if (voice.status === "recording") voice.finish();
                  else if (busy) voice.cancel();
                  else board.dictate(id);
                }}
                onCancel={voice.cancel}
              />
            ) : null}
          </AnimatePresence>
          {showError ? (
            <DictationError
              voice={voice}
              testId={`prompter-note-${id}-voice-error-message`}
            />
          ) : null}
        </NodeToolbar>
      ) : null}

      <Handle
        type="source"
        position={Position.Right}
        className="prompter-note__handle"
        aria-label="Connect from this node"
      />
    </m.div>
  );
}

/**
 * A prompt file node: a step of the chain whose text is a prompt from
 * another file ({@link PrompterImport}). It links like a prompt note; what
 * it brings in shows in the prompt once it is on a chain. A new one opens
 * its picker by itself.
 */
function ImportCard({ id, data, selected }: NodeProps<NoteNode>) {
  const board = useBoard();
  const place = board.places.get(id);
  const active = place != null && place.chain === board.activeChain;
  const dimmed = active && board.litNotes.size > 0 && !board.litNotes.has(id);
  const updateNodeInternals = useUpdateNodeInternals();
  const [arriving] = React.useState(() => board.isFresh(id));
  const [picking, setPicking] = React.useState(false);

  // Once the board has come to rest on the new node.
  const { focusId, clearFocusId } = board;
  React.useEffect(() => {
    if (focusId !== id) return;
    const timer = setTimeout(() => {
      setPicking(true);
      clearFocusId();
    }, NODE_REST_MS);
    return () => clearTimeout(timer);
  }, [focusId, clearFocusId, id]);

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: dimmed ? 0.4 : 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-note",
        place && "prompter-note--chained",
        active && "prompter-note--active",
        selected && "prompter-note--selected",
      )}
      data-testid={`prompter-import-${id}-item`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="prompter-note__handle"
        aria-label="Connect into this node"
      />
      <StepBadge id={id} place={place} active={active} />
      <header className="prompter-note__head">
        <IconGripHorizontal aria-hidden className="prompter-note__grip" />
        <IconFileImport aria-hidden className="prompter-note__icon" />
        <span className="prompter-note__label">
          {place ? `Step ${place.step}${place.option}` : "Prompt file"}
        </span>
        <NodeCopyButton
          id={id}
          empty={!board.imports.get(id)?.text.trim()}
          testId={`prompter-import-${id}-copy-button`}
        />
        <button
          type="button"
          className="prompter-note__delete"
          aria-label="Delete prompt file node"
          title="Delete prompt file node"
          data-testid={`prompter-import-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-note__icon" />
        </button>
      </header>
      <PrompterImport
        source={data.source}
        brought={board.imports.get(id)}
        sources={board.sources}
        selfId={board.selfId}
        linked={place != null}
        open={picking}
        onOpen={(open) => {
          setPicking(open);
          if (open) board.showChainOf(id);
        }}
        onPick={(source) => board.setSource(id, source)}
        onOpenFile={board.openFile}
        testId={`prompter-import-${id}`}
      />
      <Handle
        type="source"
        position={Position.Right}
        className="prompter-note__handle"
        aria-label="Connect from this node"
      />
    </m.div>
  );
}

/**
 * A preset node: a step of the chain whose text is picked from a dropdown
 * of ready-made options ({@link PrompterPreset}). It links like a prompt
 * note; the wording shows in the prompt, never on the node. A new one with
 * nothing picked opens its dropdown by itself.
 */
function PresetCard({ id, data, selected }: NodeProps<NoteNode>) {
  const board = useBoard();
  const place = board.places.get(id);
  const active = place != null && place.chain === board.activeChain;
  const dimmed = active && board.litNotes.size > 0 && !board.litNotes.has(id);
  const updateNodeInternals = useUpdateNodeInternals();
  const [arriving] = React.useState(() => board.isFresh(id));
  const [picking, setPicking] = React.useState(false);
  // Always set: a preset without a set is read as a plain note.
  const { preset = "style", picks = [] } = data;

  // Once the board has come to rest on the new node.
  const { focusId, clearFocusId } = board;
  const unset = !picks.length;
  React.useEffect(() => {
    if (focusId !== id) return;
    const timer = setTimeout(() => {
      if (unset) setPicking(true);
      clearFocusId();
    }, NODE_REST_MS);
    return () => clearTimeout(timer);
  }, [focusId, clearFocusId, id, unset]);

  const { title } = PRESETS[preset];
  const Icon = PRESET_ICONS[preset];

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: dimmed ? 0.4 : 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-note",
        place && "prompter-note--chained",
        active && "prompter-note--active",
        selected && "prompter-note--selected",
      )}
      data-testid={`prompter-preset-${id}-item`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="prompter-note__handle"
        aria-label="Connect into this node"
      />
      <StepBadge id={id} place={place} active={active} />
      <header className="prompter-note__head">
        <IconGripHorizontal aria-hidden className="prompter-note__grip" />
        <Icon aria-hidden className="prompter-note__icon" />
        <span className="prompter-note__label">{title}</span>
        <NodeCopyButton
          id={id}
          empty={!hasPrompt(preset, picks)}
          testId={`prompter-preset-${id}-copy-button`}
        />
        <button
          type="button"
          className="prompter-note__delete"
          aria-label={`Delete ${title} node`}
          title={`Delete ${title} node`}
          data-testid={`prompter-preset-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-note__icon" />
        </button>
      </header>
      <PrompterPreset
        preset={preset}
        picks={picks}
        linked={place != null}
        open={picking}
        onOpen={(open) => {
          setPicking(open);
          if (open) board.showChainOf(id);
        }}
        onToggle={(option) => board.togglePick(id, option)}
        onClear={() => board.clearPicks(id)}
        testId={`prompter-preset-${id}`}
      />
      <Handle
        type="source"
        position={Position.Right}
        className="prompter-note__handle"
        aria-label="Connect from this node"
      />
    </m.div>
  );
}

/**
 * A variables note: named values the chain it feeds can use as `:name`.
 * Rows of name + value, Add, and one output dot — it links only into a
 * chain's first note (Step 1), and its variables reach that note and every
 * note after it. Changing a value updates the prompt at once.
 */
function VarsCard({ id, data, selected }: NodeProps<NoteNode>) {
  const board = useBoard();
  const spaceGuard = useSpaceHoldGuard();
  // The rows keep their own state, like a note's text: React Flow hands
  // `data` back a beat late, and inputs bound to it would lose the caret.
  const [rows, setRows] = React.useState<PrompterVar[]>(() => data.vars ?? []);
  useOutsideChange(data, () => setRows(data.vars ?? []));
  const update = (next: PrompterVar[]) => {
    setRows(next);
    board.setVars(id, next);
  };
  const listRef = React.useRef<HTMLUListElement>(null);
  const linked = board.linkedFeeds.has(id);
  const updateNodeInternals = useUpdateNodeInternals();
  const [arriving] = React.useState(() => board.isFresh(id));
  // A new variables node takes the caret in its first name box.
  useFocusWhenNew(id, listRef);

  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.name) counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
  }
  const addRow = () => {
    update([...rows, { id: newPrompterId(), name: "", value: "" }]);
    // Into the new row's name once it is drawn.
    requestAnimationFrame(() => {
      const inputs = listRef.current?.querySelectorAll("input");
      inputs?.[inputs.length - 2]?.focus();
    });
  };

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-vars",
        linked && "prompter-vars--linked",
        selected && "prompter-vars--selected",
      )}
      data-testid={`prompter-vars-${id}-item`}
    >
      <header className="prompter-vars__head">
        <IconGripHorizontal aria-hidden className="prompter-vars__grip" />
        <IconCodeVariable aria-hidden className="prompter-vars__icon" />
        <span className="prompter-vars__label">Variables</span>
        <button
          type="button"
          className="prompter-vars__delete"
          aria-label="Delete variables node"
          title="Delete variables node"
          data-testid={`prompter-vars-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-vars__icon" />
        </button>
      </header>

      <ul ref={listRef} className="prompter-vars__list">
        {rows.map((row, index) => {
          const bad =
            (row.name !== "" && !VAR_NAME.test(row.name)) ||
            (counts.get(row.name) ?? 0) > 1;
          const change = (patch: Partial<PrompterVar>) =>
            update(rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
          return (
            <li key={row.id} className="prompter-vars__row">
              <span
                className={cn(
                  "prompter-vars__name",
                  bad && "prompter-vars__name--invalid",
                )}
                title={
                  bad
                    ? (counts.get(row.name) ?? 0) > 1
                      ? "This name is used twice: the first one counts"
                      : "A name starts with a letter"
                    : undefined
                }
              >
                <span aria-hidden className="prompter-vars__colon">
                  :
                </span>
                {/* `nodrag`: React Flow hook, so typing never drags. */}
                <input
                  className="prompter-vars__name-input nodrag"
                  value={row.name}
                  placeholder="name"
                  spellCheck={false}
                  aria-label={`Variable ${index + 1} name`}
                  aria-invalid={bad || undefined}
                  data-testid={`prompter-vars-${id}-name-${index}-input`}
                  onChange={(e) =>
                    change({ name: cleanVarName(e.target.value) })
                  }
                />
              </span>
              <input
                className="prompter-vars__value nodrag"
                value={row.value}
                placeholder="value"
                aria-label={
                  row.name
                    ? `Value of :${row.name}`
                    : `Variable ${index + 1} value`
                }
                data-testid={`prompter-vars-${id}-value-${index}-input`}
                onChange={(e) => change({ value: e.target.value })}
                onKeyDown={(e) => {
                  // Enter on the last value: a new row.
                  if (e.key === "Enter" && index === rows.length - 1) {
                    e.preventDefault();
                    addRow();
                  } else spaceGuard.onKeyDown(e);
                }}
                onKeyUp={spaceGuard.onKeyUp}
              />
              <button
                type="button"
                className="prompter-vars__remove"
                aria-label={
                  row.name
                    ? `Remove :${row.name}`
                    : `Remove variable ${index + 1}`
                }
                title="Remove"
                data-testid={`prompter-vars-${id}-remove-${index}-button`}
                onClick={() => update(rows.filter((r) => r.id !== row.id))}
              >
                <IconTrash aria-hidden className="prompter-vars__icon" />
              </button>
            </li>
          );
        })}
      </ul>

      <footer className="prompter-vars__foot">
        <button
          type="button"
          className="prompter-vars__add"
          data-testid={`prompter-vars-${id}-add-button`}
          onClick={addRow}
        >
          <IconPlus aria-hidden className="prompter-vars__icon" />
          Add variable
        </button>
        <span className="prompter-vars__hint">
          {linked
            ? "Use :name in the chain"
            : "Connect to a Step 1 or a temp node"}
        </span>
      </footer>

      <Handle
        type="source"
        position={Position.Right}
        className="prompter-vars__handle"
        aria-label="Connect these variables to a chain's first node or a temp node"
      />
    </m.div>
  );
}

/** `#rgb` / `#rrggbb` — what the color picker can show. */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `value` as the picker's `#rrggbb`; black when it is not a hex color. */
function pickerColor(value: string) {
  const v = value.trim().toLowerCase();
  if (!HEX_COLOR.test(v)) return "#000000";
  if (v.length === 7) return v;
  return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
}

/**
 * A color node: named colors, each used in the chain it feeds as `:name`
 * (the prompt shows the color, e.g. `#7c5cff`). Rows of name + color, Add,
 * and one output dot. Pick a color from its swatch or type it (any CSS
 * color). It links into a chain's Step 1 or a temp node.
 */
function ColorCard({ id, data, selected }: NodeProps<NoteNode>) {
  const board = useBoard();
  const spaceGuard = useSpaceHoldGuard();
  // Own state, like a note's text: `data` comes back a beat late.
  const [rows, setRows] = React.useState<PrompterVar[]>(() => data.vars ?? []);
  useOutsideChange(data, () => setRows(data.vars ?? []));
  const update = (next: PrompterVar[]) => {
    setRows(next);
    board.setVars(id, next);
  };
  const listRef = React.useRef<HTMLUListElement>(null);
  useFocusWhenNew(id, listRef);
  const linked = board.linkedFeeds.has(id);
  const updateNodeInternals = useUpdateNodeInternals();
  const [arriving] = React.useState(() => board.isFresh(id));

  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.name) counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
  }
  const addRow = () => {
    update([...rows, { id: newPrompterId(), name: "", value: DEFAULT_COLOR }]);
    // Into the new row's name once it is drawn.
    requestAnimationFrame(() => {
      const names = listRef.current?.querySelectorAll<HTMLInputElement>(
        ".prompter-color__name-input",
      );
      names?.[names.length - 1]?.focus();
    });
  };

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-color",
        linked && "prompter-color--linked",
        selected && "prompter-color--selected",
      )}
      data-testid={`prompter-color-${id}-item`}
    >
      <header className="prompter-color__head">
        <IconGripHorizontal aria-hidden className="prompter-color__grip" />
        <IconPalette aria-hidden className="prompter-color__icon" />
        <span className="prompter-color__label">Colors</span>
        <button
          type="button"
          className="prompter-color__delete"
          aria-label="Delete color node"
          title="Delete color node"
          data-testid={`prompter-color-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-color__icon" />
        </button>
      </header>

      <ul ref={listRef} className="prompter-color__list">
        {rows.map((row, index) => {
          const twice = (counts.get(row.name) ?? 0) > 1;
          const bad = (row.name !== "" && !VAR_NAME.test(row.name)) || twice;
          const change = (patch: Partial<PrompterVar>) =>
            update(rows.map((r) => (r.id === row.id ? { ...r, ...patch } : r)));
          return (
            <li key={row.id} className="prompter-color__row">
              <span
                className={cn(
                  "prompter-color__name",
                  bad && "prompter-color__name--invalid",
                )}
                title={
                  bad
                    ? twice
                      ? "This name is used twice: the first one counts"
                      : "A name starts with a letter"
                    : undefined
                }
              >
                <span aria-hidden className="prompter-color__colon">
                  :
                </span>
                {/* `nodrag`: React Flow hook, so typing never drags. */}
                <input
                  className="prompter-color__name-input nodrag"
                  value={row.name}
                  placeholder="name"
                  spellCheck={false}
                  aria-label={`Color ${index + 1} name`}
                  aria-invalid={bad || undefined}
                  data-testid={`prompter-color-${id}-name-${index}-input`}
                  onChange={(e) =>
                    change({ name: cleanVarName(e.target.value) })
                  }
                />
              </span>
              <span className="prompter-color__value">
                <input
                  type="color"
                  className="prompter-color__swatch nodrag"
                  value={pickerColor(row.value)}
                  aria-label={
                    row.name ? `Pick :${row.name}` : `Pick color ${index + 1}`
                  }
                  data-testid={`prompter-color-${id}-swatch-${index}-input`}
                  onChange={(e) => change({ value: e.target.value })}
                />
                <input
                  className="prompter-color__code nodrag"
                  value={row.value}
                  placeholder={DEFAULT_COLOR}
                  spellCheck={false}
                  aria-label={
                    row.name
                      ? `Value of :${row.name}`
                      : `Color ${index + 1} value`
                  }
                  data-testid={`prompter-color-${id}-value-${index}-input`}
                  onChange={(e) => change({ value: e.target.value })}
                  onKeyDown={(e) => {
                    // Enter on the last value: a new row.
                    if (e.key === "Enter" && index === rows.length - 1) {
                      e.preventDefault();
                      addRow();
                    } else spaceGuard.onKeyDown(e);
                  }}
                  onKeyUp={spaceGuard.onKeyUp}
                />
              </span>
              <button
                type="button"
                className="prompter-color__remove"
                aria-label={
                  row.name ? `Remove :${row.name}` : `Remove color ${index + 1}`
                }
                title="Remove"
                data-testid={`prompter-color-${id}-remove-${index}-button`}
                onClick={() => update(rows.filter((r) => r.id !== row.id))}
              >
                <IconTrash aria-hidden className="prompter-color__icon" />
              </button>
            </li>
          );
        })}
      </ul>

      <footer className="prompter-color__foot">
        <button
          type="button"
          className="prompter-color__add"
          data-testid={`prompter-color-${id}-add-button`}
          onClick={addRow}
        >
          <IconPlus aria-hidden className="prompter-color__icon" />
          Add color
        </button>
        <span className="prompter-color__hint">
          {linked
            ? "Use :name in the chain"
            : "Connect to a Step 1 or a temp node"}
        </span>
      </footer>

      <Handle
        type="source"
        position={Position.Right}
        className="prompter-color__handle"
        aria-label="Connect these colors to a chain's first node or a temp node"
      />
    </m.div>
  );
}

/**
 * A temp node: carries values on, for display. Variables, color and other
 * temp nodes link into its left dot; it lists everything they hold
 * (`:name` and value, colors with a swatch) and links on from its right
 * dot into a chain's Step 1 or another temp node, which then get the same
 * values. Its name is the user's own.
 */
function TempCard({ id, data, selected }: NodeProps<NoteNode>) {
  const board = useBoard();
  const spaceGuard = useSpaceHoldGuard();
  const [name, setName] = React.useState(data.name ?? "");
  useOutsideChange(data, () => setName(data.name ?? ""));
  const headRef = React.useRef<HTMLElement>(null);
  useFocusWhenNew(id, headRef);
  const values = board.carried.get(id) ?? [];
  const linked = board.linkedFeeds.has(id);
  const updateNodeInternals = useUpdateNodeInternals();
  const [arriving] = React.useState(() => board.isFresh(id));

  return (
    <m.div
      initial={arriving ? { opacity: 0, scale: 0.82, y: 18 } : false}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
      onAnimationComplete={() => {
        if (arriving) updateNodeInternals(id);
      }}
      className={cn(
        "prompter-temp",
        linked && "prompter-temp--linked",
        selected && "prompter-temp--selected",
      )}
      data-testid={`prompter-temp-${id}-item`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="prompter-temp__handle"
        aria-label="Connect variables, colors or temp nodes into this temp node"
      />

      <header ref={headRef} className="prompter-temp__head">
        <IconGripHorizontal aria-hidden className="prompter-temp__grip" />
        <IconStack2 aria-hidden className="prompter-temp__icon" />
        {/* `nodrag`: React Flow hook, so typing never drags. */}
        <input
          className="prompter-temp__name nodrag"
          value={name}
          placeholder="Temp"
          spellCheck={false}
          aria-label="Temp node name"
          data-testid={`prompter-temp-${id}-name-input`}
          onChange={(e) => {
            setName(e.target.value);
            board.setName(id, e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            else spaceGuard.onKeyDown(e);
          }}
          onKeyUp={spaceGuard.onKeyUp}
        />
        <span
          className="prompter-temp__count"
          title={`${values.length} carried`}
          data-testid={`prompter-temp-${id}-count-message`}
        >
          {values.length}
        </span>
        <button
          type="button"
          className="prompter-temp__delete"
          aria-label="Delete temp node"
          title="Delete temp node"
          data-testid={`prompter-temp-${id}-delete-button`}
          onClick={() => board.removeNote(id)}
        >
          <IconX aria-hidden className="prompter-temp__icon" />
        </button>
      </header>

      {values.length ? (
        <ul
          className="prompter-temp__list"
          data-testid={`prompter-temp-${id}-values-list`}
        >
          {values.map((v) => (
            <li key={v.name} className="prompter-temp__row">
              <span className="prompter-temp__key">:{v.name}</span>
              {v.color ? (
                <span
                  aria-hidden
                  className="prompter-temp__swatch"
                  style={{ backgroundColor: v.value }}
                />
              ) : null}
              <span
                className={cn(
                  "prompter-temp__value",
                  !v.value && "prompter-temp__value--empty",
                )}
              >
                {v.value || "no value"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="prompter-temp__empty">
          Connect variables, colors or temp nodes into the left dot.
        </p>
      )}

      <footer className="prompter-temp__foot">
        <span className="prompter-temp__hint">
          {linked ? "Carried on" : "Connect to a Step 1 or a temp node"}
        </span>
      </footer>

      <Handle
        type="source"
        position={Position.Right}
        className="prompter-temp__handle"
        aria-label="Connect this temp node to a chain's first node or a temp node"
      />
    </m.div>
  );
}

/**
 * A link between two notes: a soft halo, the line (drawn in when made) with
 * a round end on the later note, and dots flowing from the earlier note to
 * the later one.
 * Hover or select it for a Disconnect button at its middle.
 */
function ChainLink({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
}: EdgeProps<ChainEdge>) {
  const board = useBoard();
  const [hovered, setHovered] = React.useState(false);
  const endId = `prompter-end-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const from = board.places.get(source);
  // From a variables, color or temp node: a dashed feed, no flowing dots.
  const feed = board.isFeed(source);
  const active =
    (feed ? board.places.get(target)?.chain : from?.chain) ===
    board.activeChain;
  // A branch of a fork: name its option where the link's middle is.
  const to = board.places.get(target);
  const option = to && from && to.option !== from.option ? to.option : "";

  const dimmed =
    active &&
    !feed &&
    board.litLinks.size > 0 &&
    !board.litLinks.has(linkKey(source, target));

  return (
    <g
      className={cn("prompter-edge", dimmed && "prompter-edge--dimmed")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <defs>
        {/* A round end on the later note, in screen-size px whatever the
            line's width: calmer than an arrowhead. */}
        <marker
          id={endId}
          viewBox="0 0 12 12"
          refX="6"
          refY="6"
          markerWidth="12"
          markerHeight="12"
          markerUnits="userSpaceOnUse"
        >
          <circle
            cx="6"
            cy="6"
            r="5"
            className={cn(
              "prompter-edge__end",
              active && "prompter-edge__end--active",
            )}
          />
        </marker>
      </defs>
      <path d={path} className="prompter-edge__halo" />
      <path
        d={path}
        // Draw-in runs on a 0–1 length; a dashed feed needs real units.
        pathLength={feed ? undefined : 1}
        className={cn(
          "prompter-edge__line",
          active && "prompter-edge__line--active",
          selected && "prompter-edge__line--selected",
          feed && "prompter-edge__line--feed",
        )}
        markerEnd={`url(#${endId})`}
      />
      {feed ? null : (
        <path
          d={path}
          className={cn(
            "prompter-edge__flow",
            active && "prompter-edge__flow--active",
          )}
        />
      )}
      <path d={path} className="prompter-edge__hit" />
      <EdgeLabelRenderer>
        {option ? (
          <span
            aria-hidden
            className={cn(
              "prompter-edge__option",
              active && "prompter-edge__option--active",
              active && board.litLinks.size > 0 && !dimmed
                ? "prompter-edge__option--picked"
                : dimmed && "prompter-edge__option--dimmed",
              (hovered || (selected && board.soleLink)) &&
                "prompter-edge__option--hidden",
            )}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            data-testid={`prompter-edge-${id}-option-message`}
          >
            {option}
          </span>
        ) : null}
        <button
          type="button"
          className={cn(
            "prompter-edge__remove",
            // React Flow hook: pressing the button never pans the board.
            "nopan",
            (hovered || (selected && board.soleLink)) &&
              "prompter-edge__remove--shown",
          )}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
          }}
          aria-label="Disconnect nodes"
          title="Disconnect"
          data-testid={`prompter-edge-${id}-remove-button`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={() => board.unlink(id)}
        >
          <IconLinkOff aria-hidden className="prompter-edge__icon" />
        </button>
      </EdgeLabelRenderer>
    </g>
  );
}

/** Room around a group's notes; outer groups get more, so boxes nest. */
const GROUP_PAD = 22;
const GROUP_STEP = 16;
/** Extra room above, for the group's name. */
const GROUP_HEAD = 18;

/**
 * The container around options that meet again: a soft box behind the
 * notes between a fork and its join, named after the note they belong to
 * and its options ("Step 1 · A–C"). Follows the notes as they are dragged; never takes the pointer.
 */
function OptionBox({
  group,
  nodes,
  active,
  onMove,
}: {
  group: OptionGroup;
  nodes: readonly NoteNode[];
  active: boolean;
  /** Moves the group's notes; they are selected as it starts. */
  onMove: (ids: readonly string[], dx: number, dy: number) => void;
}) {
  const flow = useReactFlow();
  /** Last pointer position while the label is dragged. */
  const dragRef = React.useRef<{ x: number; y: number } | null>(null);
  const members = new Set(group.members);
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    if (!members.has(node.id)) continue;
    const width = node.measured?.width ?? NOTE_WIDTH;
    const height = node.measured?.height ?? NOTE_HEIGHT;
    left = Math.min(left, node.position.x);
    top = Math.min(top, node.position.y);
    right = Math.max(right, node.position.x + width);
    bottom = Math.max(bottom, node.position.y + height);
  }
  if (!Number.isFinite(left)) return null;
  const pad = GROUP_PAD + GROUP_STEP * group.depth;
  const first = group.options[0];
  const last = group.options[group.options.length - 1];
  const name = `Step ${group.step} · ${
    first === last ? first : `${first}\u2013${last}`
  }`;

  return (
    <div
      className={cn("prompter-group", active && "prompter-group--active")}
      style={{
        transform: `translate(${left - pad}px, ${top - pad - GROUP_HEAD}px)`,
        width: right - left + pad * 2,
        height: bottom - top + pad * 2 + GROUP_HEAD,
      }}
      data-testid={`prompter-group-${group.fork}-item`}
    >
      {/* The handle: drag it to move every note of the group (arrow keys
          too, Shift for bigger steps). `nopan`: React Flow hook, so the
          board doesn't pan under it. */}
      <button
        type="button"
        className="prompter-group__handle nopan"
        aria-label={`Move ${name}: drag, or use the arrow keys`}
        title="Drag to move the group"
        data-testid={`prompter-group-${group.fork}-move-button`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { x: e.clientX, y: e.clientY };
          onMove(group.members, 0, 0);
        }}
        onPointerMove={(e) => {
          const last = dragRef.current;
          if (!last) return;
          const zoom = flow.getZoom();
          dragRef.current = { x: e.clientX, y: e.clientY };
          onMove(
            group.members,
            (e.clientX - last.x) / zoom,
            (e.clientY - last.y) / zoom,
          );
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 48 : 12;
          const delta: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          };
          const move = delta[e.key];
          if (!move) return;
          e.preventDefault();
          onMove(group.members, move[0], move[1]);
        }}
      >
        <IconGripHorizontal aria-hidden className="prompter-group__grip" />
        {name}
      </button>
    </div>
  );
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const ZOOM_MS = 220;
/** How the board is brought into view as a whole. */
const FIT_VIEW = { padding: 0.25, maxZoom: 1 };
/** With the Select tool only the middle and right buttons pan. */
const PAN_BUTTONS = [1, 2];
const DELETE_KEYS = ["Backspace", "Delete"];

/**
 * The board's floating bar, bottom centre: New note, then zoom out / level
 * (click: back to 100%) / zoom in, then fit every note in view. Compact
 * icon buttons with tooltips naming each action and its key.
 */
/** What dragging the empty board does: draw a selection box, or pan. */
type BoardTool = "select" | "hand";

/**
 * Undo and Redo, top left of the board; Duplicate pops in beside them while
 * nodes are selected. The arrows swing the way they go when pressed.
 */
const EditBar = React.memo(function EditBar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  selected,
  onDuplicate,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** How many nodes are selected. */
  selected: number;
  onDuplicate: () => void;
}) {
  const duplicateLabel =
    selected > 1 ? `Duplicate ${selected} nodes` : "Duplicate node";
  return (
    <Panel
      position="top-left"
      className="prompter-toolbar"
      role="toolbar"
      aria-label="Edit"
      data-testid="prompter-pane-edit-toolbar"
    >
      <ToolTip label="Undo" keys="⌘/Ctrl Z">
        <m.button
          type="button"
          className="prompter-toolbar__button"
          aria-label="Undo"
          data-testid="prompter-pane-undo-button"
          disabled={!canUndo}
          whileTap={{ rotate: -28 }}
          transition={pop}
          onClick={onUndo}
        >
          <IconArrowBackUp aria-hidden className="prompter-toolbar__icon" />
        </m.button>
      </ToolTip>
      <ToolTip label="Redo" keys="⌘/Ctrl ⇧ Z">
        <m.button
          type="button"
          className="prompter-toolbar__button"
          aria-label="Redo"
          data-testid="prompter-pane-redo-button"
          disabled={!canRedo}
          whileTap={{ rotate: 28 }}
          transition={pop}
          onClick={onRedo}
        >
          <IconArrowForwardUp aria-hidden className="prompter-toolbar__icon" />
        </m.button>
      </ToolTip>
      <AnimatePresence initial={false}>
        {selected ? (
          <m.span
            key="duplicate"
            className="prompter-toolbar__slot"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{
              opacity: 1,
              scale: 1,
              transition: { ...pop, opacity: quick },
            }}
            exit={{ opacity: 0, scale: 0.4, transition: exit }}
          >
            <ToolTip label={duplicateLabel} keys="⌘/Ctrl D">
              <button
                type="button"
                className="prompter-toolbar__add"
                aria-label={duplicateLabel}
                data-testid="prompter-pane-duplicate-button"
                onClick={onDuplicate}
              >
                <IconCopyPlus aria-hidden className="prompter-toolbar__icon" />
              </button>
            </ToolTip>
          </m.span>
        ) : null}
      </AnimatePresence>
    </Panel>
  );
});

const BoardToolbar = React.memo(function BoardToolbar({
  tool,
  onTool,
  onAdd,
}: {
  tool: BoardTool;
  onTool: (tool: BoardTool) => void;
  /** Adds a node; `preset` names the set of a preset node. */
  onAdd: (kind: NoteKind, preset?: PresetKind) => void;
}) {
  const flow = useReactFlow();

  return (
    <Panel
      position="bottom-center"
      className="prompter-toolbar"
      role="toolbar"
      aria-label="Board"
      data-testid="prompter-pane-toolbar"
    >
      <ToolTip label="New node" keys="N">
        <button
          type="button"
          className="prompter-toolbar__add"
          aria-label="New node"
          data-testid="prompter-pane-new-note-button"
          onClick={() => onAdd("note")}
        >
          <IconPlus aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <ToolTip label="Import a prompt file" keys="P">
        <button
          type="button"
          className="prompter-toolbar__add"
          aria-label="Import a prompt file"
          data-testid="prompter-pane-new-prompt-button"
          onClick={() => onAdd("prompt")}
        >
          <IconFileImport aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <ToolTip label="New variables node">
        <button
          type="button"
          className="prompter-toolbar__add"
          aria-label="New variables node"
          data-testid="prompter-pane-new-vars-button"
          onClick={() => onAdd("vars")}
        >
          <IconCodeVariablePlus
            aria-hidden
            className="prompter-toolbar__icon"
          />
        </button>
      </ToolTip>
      <ToolTip label="New color node">
        <button
          type="button"
          className="prompter-toolbar__add"
          aria-label="New color node"
          data-testid="prompter-pane-new-color-button"
          onClick={() => onAdd("color")}
        >
          <IconPalette aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <ToolTip label="New temp node">
        <button
          type="button"
          className="prompter-toolbar__add"
          aria-label="New temp node"
          data-testid="prompter-pane-new-temp-button"
          onClick={() => onAdd("temp")}
        >
          <IconStack2 aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <PresetMenu onAdd={(preset) => onAdd("preset", preset)} />
      <span aria-hidden className="prompter-toolbar__divider" />
      <ToolTip label="Select: drag to box-select" keys="V">
        <button
          type="button"
          className={cn(
            "prompter-toolbar__button",
            tool === "select" && "prompter-toolbar__button--on",
          )}
          aria-label="Select tool"
          aria-pressed={tool === "select"}
          data-testid="prompter-pane-select-tool-button"
          onClick={() => onTool("select")}
        >
          <IconMarquee2 aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <ToolTip label="Hand: drag to pan" keys="H">
        <button
          type="button"
          className={cn(
            "prompter-toolbar__button",
            tool === "hand" && "prompter-toolbar__button--on",
          )}
          aria-label="Hand tool"
          aria-pressed={tool === "hand"}
          data-testid="prompter-pane-hand-tool-button"
          onClick={() => onTool("hand")}
        >
          <IconHandStop aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <span aria-hidden className="prompter-toolbar__divider" />
      <ZoomButtons />
      <span aria-hidden className="prompter-toolbar__divider" />
      <ToolTip label="Fit all nodes">
        <button
          type="button"
          className="prompter-toolbar__button"
          aria-label="Fit all nodes in view"
          data-testid="prompter-pane-fit-button"
          onClick={() => void flow.fitView({ ...FIT_VIEW, duration: 380 })}
        >
          <IconFocusCentered aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
    </Panel>
  );
});

/**
 * Zoom out, the zoom level (press: back to 100%) and zoom in. Apart from the
 * rest of the toolbar, so zooming redraws these three buttons only.
 */
function ZoomButtons() {
  const flow = useReactFlow();
  const zoom = useViewportStore((state) => state.transform[2]);
  const percent = Math.round(zoom * 100);

  return (
    <>
      <ToolTip label="Zoom out">
        <button
          type="button"
          className="prompter-toolbar__button"
          aria-label="Zoom out"
          data-testid="prompter-pane-zoom-out-button"
          disabled={zoom <= MIN_ZOOM + 0.001}
          onClick={() => void flow.zoomOut({ duration: ZOOM_MS })}
        >
          <IconZoomOut aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
      <ToolTip label="Reset to 100%">
        <button
          type="button"
          className="prompter-toolbar__level"
          aria-label={`Zoom ${percent}%, reset to 100%`}
          data-testid="prompter-pane-zoom-reset-button"
          onClick={() => void flow.zoomTo(1, { duration: ZOOM_MS })}
        >
          <NumberPop value={percent} format={(n) => `${n}%`} />
        </button>
      </ToolTip>
      <ToolTip label="Zoom in">
        <button
          type="button"
          className="prompter-toolbar__button"
          aria-label="Zoom in"
          data-testid="prompter-pane-zoom-in-button"
          disabled={zoom >= MAX_ZOOM - 0.001}
          onClick={() => void flow.zoomIn({ duration: ZOOM_MS })}
        >
          <IconZoomIn aria-hidden className="prompter-toolbar__icon" />
        </button>
      </ToolTip>
    </>
  );
}

// Module-level so React Flow never sees new types and remounts the board.
const NODE_TYPES = {
  note: NoteCard,
  vars: VarsCard,
  color: ColorCard,
  temp: TempCard,
  prompt: ImportCard,
  preset: PresetCard,
};
const EDGE_TYPES = { chain: ChainLink };
