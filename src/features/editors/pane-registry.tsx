import * as React from "react";

import { extensionOf, type FileKind } from "@/lib/file-types";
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
 * the first time a file of its type opens.
 */

const PdfPane = React.lazy(() => import("@/features/editors/PdfPane"));
// The splitters load in a worker, on the first split.
const ChunkPane = React.lazy(() => import("@/features/editors/ChunkPane"));
const DocxPane = React.lazy(() => import("@/features/editors/DocxPane"));
const XlsxPane = React.lazy(() => import("@/features/editors/XlsxPane"));
const CsvPane = React.lazy(() => import("@/features/editors/CsvPane"));
const SchemaPane = React.lazy(() => import("@/features/editors/SchemaPane"));
const MermaidPane = React.lazy(() => import("@/features/editors/MermaidPane"));
const CalendarPane = React.lazy(
  () => import("@/features/editors/CalendarPane"),
);
const KanbanPane = React.lazy(() => import("@/features/editors/KanbanPane"));
const DataPane = React.lazy(() => import("@/features/editors/DataPane"));
const SqlPane = React.lazy(() => import("@/features/editors/SqlPane"));
const EnvPane = React.lazy(() => import("@/features/editors/EnvPane"));
const RegexPane = React.lazy(() => import("@/features/editors/RegexPane"));
// math.js only loads with a `.math` file.
const MathPane = React.lazy(() => import("@/features/editors/MathPane"));
const DiffPane = React.lazy(() => import("@/features/editors/DiffPane"));
const LinkPane = React.lazy(() => import("@/features/editors/LinkPane"));
const LoggerPane = React.lazy(() => import("@/features/editors/LoggerPane"));
const StoragePane = React.lazy(() => import("@/features/editors/StoragePane"));
const TspPane = React.lazy(() => import("@/features/editors/TspPane"));
const QrPane = React.lazy(() => import("@/features/editors/QrPane"));
const ColorPane = React.lazy(() => import("@/features/editors/ColorPane"));
const ThemePane = React.lazy(() => import("@/features/editors/ThemePane"));
const TimerPane = React.lazy(() => import("@/features/editors/TimerPane"));
const RandomPane = React.lazy(() => import("@/features/editors/RandomPane"));
const StringBuilderPane = React.lazy(
  () => import("@/features/editors/StringBuilderPane"),
);
const BookmarkPane = React.lazy(
  () => import("@/features/editors/BookmarkPane"),
);
// Konva (the slide canvas) only loads with a `.pptx` file.
const PptxPane = React.lazy(() => import("@/features/editors/PptxPane"));
const ChatPane = React.lazy(() => import("@/features/editors/ChatPane"));
const CanvasPane = React.lazy(() => import("@/features/editors/CanvasPane"));
const MoodboardPane = React.lazy(
  () => import("@/features/editors/MoodboardPane"),
);
// React Flow loads with `.prompter`; MDXEditor once a chain exists.
const PrompterPane = React.lazy(
  () => import("@/features/editors/PrompterPane"),
);
const ResponsivePane = React.lazy(
  () => import("@/features/editors/ResponsivePane"),
);
// d3 loads with `.chart`; each chart's CSV is read on demand.
const ChartPane = React.lazy(() => import("@/features/editors/ChartPane"));
const ImagePane = React.lazy(() => import("@/features/editors/ImagePane"));
// The clip editor (dnd kit, react-dropzone) loads with `.audio`; the recorder
// (wavesurfer.js) and Mediabunny load on first use.
const AudioPane = React.lazy(() => import("@/features/editors/AudioPane"));
// d3 only loads with the app.info / app.state panes.
const AppInfoPane = React.lazy(() => import("@/features/editors/AppInfoPane"));
const AppStatePane = React.lazy(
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
