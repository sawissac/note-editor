import * as React from "react";

import { extensionOf, type FileKind, kindOf } from "@/lib/file-types";
import { preloadable } from "@/lib/preloadable";
import { CodeEditor, MarkdownEditor } from "@/features/editors/lazy-editors";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import { MarkdownPane } from "@/features/editors/MarkdownPane";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type { TabMode } from "@/store/tabs-slice";

/**
 * Which editor each file type opens in — the React half of the file-type
 * registry (`src/lib/kind-registry.ts`). Every pane is its own chunk, loaded
 * the first time a file of its type opens, or just before that by
 * {@link preloadPane}.
 */

const PdfPane = preloadable(() => import("@/features/editors/PdfPane"));
// The splitters load in a worker, on the first split.
const ChunkPane = preloadable(() => import("@/features/editors/ChunkPane"));
const DocxPane = preloadable(() => import("@/features/editors/DocxPane"));
const XlsxPane = preloadable(() => import("@/features/editors/XlsxPane"));
const CsvPane = preloadable(() => import("@/features/editors/CsvPane"));
const SchemaPane = preloadable(() => import("@/features/editors/SchemaPane"));
const MermaidPane = preloadable(() => import("@/features/editors/MermaidPane"));
const CalendarPane = preloadable(
  () => import("@/features/editors/CalendarPane"),
);
const KanbanPane = preloadable(() => import("@/features/editors/KanbanPane"));
const DataPane = preloadable(() => import("@/features/editors/DataPane"));
const SqlPane = preloadable(() => import("@/features/editors/SqlPane"));
const EnvPane = preloadable(() => import("@/features/editors/EnvPane"));
const RegexPane = preloadable(() => import("@/features/editors/RegexPane"));
// math.js only loads with a `.math` file.
const MathPane = preloadable(() => import("@/features/editors/MathPane"));
const DiffPane = preloadable(() => import("@/features/editors/DiffPane"));
const LinkPane = preloadable(() => import("@/features/editors/LinkPane"));
const LoggerPane = preloadable(() => import("@/features/editors/LoggerPane"));
const StoragePane = preloadable(() => import("@/features/editors/StoragePane"));
const TspPane = preloadable(() => import("@/features/editors/TspPane"));
const QrPane = preloadable(() => import("@/features/editors/QrPane"));
const ColorPane = preloadable(() => import("@/features/editors/ColorPane"));
const ThemePane = preloadable(() => import("@/features/editors/ThemePane"));
const TimerPane = preloadable(() => import("@/features/editors/TimerPane"));
const RandomPane = preloadable(() => import("@/features/editors/RandomPane"));
const StringBuilderPane = preloadable(
  () => import("@/features/editors/StringBuilderPane"),
);
const BookmarkPane = preloadable(
  () => import("@/features/editors/BookmarkPane"),
);
// Konva (the slide canvas) only loads with a `.pptx` file.
const PptxPane = preloadable(() => import("@/features/editors/PptxPane"));
const ChatPane = preloadable(() => import("@/features/editors/ChatPane"));
const CanvasPane = preloadable(() => import("@/features/editors/CanvasPane"));
const MoodboardPane = preloadable(
  () => import("@/features/editors/MoodboardPane"),
);
// React Flow loads with `.prompter`; MDXEditor once a chain exists.
const PrompterPane = preloadable(
  () => import("@/features/editors/PrompterPane"),
);
const ResponsivePane = preloadable(
  () => import("@/features/editors/ResponsivePane"),
);
// d3 loads with `.chart`; each chart's CSV is read on demand.
const ChartPane = preloadable(() => import("@/features/editors/ChartPane"));
const ImagePane = preloadable(() => import("@/features/editors/ImagePane"));
// The clip editor (dnd kit, react-dropzone) loads with `.audio`; the recorder
// (wavesurfer.js) and Mediabunny load on first use.
const AudioPane = preloadable(() => import("@/features/editors/AudioPane"));
// d3 only loads with the app.info / app.state panes.
const AppInfoPane = preloadable(() => import("@/features/editors/AppInfoPane"));
const AppStatePane = preloadable(
  () => import("@/features/editors/AppStatePane"),
);

/** What a pane renderer gets: the host's props plus the tab's mode. */
export type PaneRenderProps = PaneProps & { mode: TabMode };

type PaneRenderer = (props: PaneRenderProps) => React.ReactNode;

/** Drops `mode` for panes without an edit / view toggle. */
const plain =
  (Pane: React.ComponentType<PaneProps>): PaneRenderer =>
  ({ mode: _mode, ...props }) => <Pane {...props} />;

/** Passes `mode` through. */
const moded =
  (Pane: React.ComponentType<PaneProps & { mode: TabMode }>): PaneRenderer =>
  (props) => <Pane {...props} />;

/**
 * One renderer per kind. `satisfies Record<FileKind, …>` makes a type added
 * to the registry without an editor a type error here.
 */
const PANES = {
  markdown: plain(MarkdownPane),
  // `.txt` has the string builder; logs and unknown types are only text.
  text: ({ mode: _mode, ...props }) =>
    extensionOf(props.name) === "txt" ? (
      <StringBuilderPane {...props} />
    ) : (
      <TextPane {...props} />
    ),
  pdf: moded(PdfPane),
  chunkpdf: plain(ChunkPane),
  docx: plain(DocxPane),
  xlsx: moded(XlsxPane),
  csv: moded(CsvPane),
  schema: moded(SchemaPane),
  mermaid: moded(MermaidPane),
  calendar: plain(CalendarPane),
  kanban: plain(KanbanPane),
  json: ({ mode: _mode, ...props }) => (
    <DataPane {...props} kind="json" mockData />
  ),
  yaml: ({ mode: _mode, ...props }) => <DataPane {...props} kind="yaml" />,
  toml: ({ mode: _mode, ...props }) => <DataPane {...props} kind="toml" />,
  sql: plain(SqlPane),
  tsp: plain(TspPane),
  env: plain(EnvPane),
  // `.gemini` / `.openrouter`: plain JSON — `{ "name": "api-key" }`. No
  // syntax-error badge.
  apikeys: ({ mode: _mode, ...props }) => (
    <DataPane {...props} kind="json" showStatus={false} skeleton="apikeys" />
  ),
  // `{ "name": "system prompt" }` — chats pick one by name.
  prompt: ({ mode: _mode, ...props }) => (
    <DataPane {...props} kind="json" showStatus={false} skeleton="prompt" />
  ),
  // `app.keymap`: `{ "command-id": "mod+shift+k" }` (see `@/lib/keymap`).
  keymap: ({ mode: _mode, ...props }) => (
    <DataPane {...props} kind="json" skeleton="keymap" />
  ),
  regex: plain(RegexPane),
  math: plain(MathPane),
  diff: plain(DiffPane),
  link: plain(LinkPane),
  logger: plain(LoggerPane),
  storage: plain(StoragePane),
  qr: plain(QrPane),
  color: plain(ColorPane),
  theme: plain(ThemePane),
  timer: plain(TimerPane),
  random: moded(RandomPane),
  bookmark: plain(BookmarkPane),
  pptx: plain(PptxPane),
  chat: plain(ChatPane),
  canvas: plain(CanvasPane),
  moodboard: plain(MoodboardPane),
  prompter: plain(PrompterPane),
  responsive: plain(ResponsivePane),
  chart: plain(ChartPane),
  appinfo: plain(AppInfoPane),
  appstate: plain(AppStatePane),
  image: plain(ImagePane),
  audio: plain(AudioPane),
} satisfies Record<FileKind, PaneRenderer>;

/** The editor for a file of `kind`. */
export function renderPane(kind: FileKind, props: PaneRenderProps) {
  return PANES[kind](props);
}

type Chunk = { preload: () => Promise<void> };

/** What each kind downloads to open: its pane and the editor inside it. */
const CHUNKS = {
  markdown: [MarkdownEditor],
  text: [StringBuilderPane, CodeEditor],
  pdf: [PdfPane],
  chunkpdf: [ChunkPane],
  docx: [DocxPane],
  xlsx: [XlsxPane],
  csv: [CsvPane],
  schema: [SchemaPane],
  mermaid: [MermaidPane, CodeEditor],
  calendar: [CalendarPane],
  kanban: [KanbanPane],
  json: [DataPane, CodeEditor],
  yaml: [DataPane, CodeEditor],
  toml: [DataPane, CodeEditor],
  sql: [SqlPane, CodeEditor],
  tsp: [TspPane, CodeEditor],
  env: [EnvPane, CodeEditor],
  apikeys: [DataPane, CodeEditor],
  prompt: [DataPane, CodeEditor],
  keymap: [DataPane, CodeEditor],
  regex: [RegexPane, CodeEditor],
  math: [MathPane],
  diff: [DiffPane],
  link: [LinkPane],
  logger: [LoggerPane],
  storage: [StoragePane],
  qr: [QrPane],
  color: [ColorPane],
  theme: [ThemePane],
  timer: [TimerPane],
  random: [RandomPane],
  bookmark: [BookmarkPane],
  pptx: [PptxPane],
  chat: [ChatPane],
  canvas: [CanvasPane],
  moodboard: [MoodboardPane],
  prompter: [PrompterPane],
  responsive: [ResponsivePane],
  chart: [ChartPane],
  appinfo: [AppInfoPane],
  appstate: [AppStatePane],
  image: [ImagePane],
  audio: [AudioPane],
} satisfies Record<FileKind, Chunk[]>;

/**
 * Downloads the editor a file called `name` opens in, so opening it skips the
 * wait. Safe to call often: the browser fetches each chunk once.
 */
export async function preloadPane(name: string) {
  const chunks: Chunk[] = CHUNKS[kindOf(name)];
  await Promise.all(chunks.map((chunk) => chunk.preload()));
}

/** `.log` and names without a known type. */
function TextPane({ id, name, content, autoFocus, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));
  const [focusOnMount] = React.useState(autoFocus);
  return (
    <LazyCodeEditor
      path={`${id}.txt`}
      language="plaintext"
      skeleton={extensionOf(name) === "log" ? "log" : "text"}
      wordWrap
      aria-label="Text"
      data-testid="text-editor"
      placeholder="Start writing…"
      autoFocus={focusOnMount}
      defaultValue={text}
      onChange={(value) => {
        setText(value);
        save(value);
      }}
    />
  );
}
