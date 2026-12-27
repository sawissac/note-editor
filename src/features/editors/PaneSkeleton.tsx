import {
  SkeletonMark,
  useSkeletonShown,
} from "@/components/craft/skeleton-reveal";
import { cn } from "@/lib/cn";
import { extensionOf, type FileKind } from "@/lib/file-types";
import { builderChoice } from "@/lib/string-builder-choice";
import type { TabMode } from "@/store/tabs-slice";
import { type CodeShape, CodeSkeleton } from "@/features/editors/CodeSkeleton";
import { MarkdownSkeleton } from "@/features/editors/MarkdownSkeleton";
import {
  AppInfoShape,
  BookmarkShape,
  CalendarShape,
  ChatShape,
  LinkShape,
  LoggerShape,
  StorageShape,
  TimerShape,
} from "@/features/editors/skeletons/apps";
import {
  AppStateShape,
  CanvasShape,
  ChartShape,
  KanbanShape,
  MoodboardShape,
  PrompterShape,
  ResponsiveShape,
} from "@/features/editors/skeletons/boards";
import {
  ChunkPdfShape,
  CsvShape,
  DocxShape,
  PageBones,
  PdfShape,
  PptxShape,
  SheetBones,
  XlsxShape,
} from "@/features/editors/skeletons/documents";
import {
  AudioShape,
  ColorShape,
  ImageShape,
  QrShape,
  ThemeShape,
} from "@/features/editors/skeletons/media";
import type { Shape } from "@/features/editors/skeletons/parts";
import {
  Diagram,
  DiffLines,
  DiffShape,
  MathShape,
  MermaidShape,
  RandomShape,
  RegexShape,
  SchemaShape,
  StringBuilderShape,
} from "@/features/editors/skeletons/source";

/** A pane that is only the code editor. */
const code =
  (shape: CodeShape): Shape =>
  () => <CodeSkeleton embedded shape={shape} />;

/** One shape per kind; markdown and text files are picked in `shapeOf`. */
const SHAPES: Record<Exclude<FileKind, "markdown" | "text">, Shape> = {
  // Source files
  json: code("json"),
  yaml: code("yaml"),
  toml: code("toml"),
  env: code("env"),
  apikeys: code("apikeys"),
  prompt: code("prompt"),
  keymap: code("keymap"),
  sql: code("sql"),
  tsp: code("typescript"),
  math: MathShape,
  regex: RegexShape,
  random: RandomShape,
  mermaid: MermaidShape,
  schema: SchemaShape,
  diff: DiffShape,
  // Documents
  pdf: PdfShape,
  chunkpdf: ChunkPdfShape,
  docx: DocxShape,
  xlsx: XlsxShape,
  csv: CsvShape,
  pptx: PptxShape,
  // Boards
  canvas: CanvasShape,
  prompter: PrompterShape,
  moodboard: MoodboardShape,
  kanban: KanbanShape,
  responsive: ResponsiveShape,
  chart: ChartShape,
  appstate: AppStateShape,
  // Media and design
  qr: QrShape,
  color: ColorShape,
  theme: ThemeShape,
  image: ImageShape,
  audio: AudioShape,
  // Apps
  calendar: CalendarShape,
  bookmark: BookmarkShape,
  timer: TimerShape,
  link: LinkShape,
  logger: LoggerShape,
  storage: StorageShape,
  chat: ChatShape,
  appinfo: AppInfoShape,
};

/**
 * Text files share one kind: a `.txt` left with the string builder open
 * comes back with it, a `.log` has log lines, and the rest is plain text.
 */
function shapeOf(
  kind: Exclude<FileKind, "markdown">,
  name: string,
  id?: string,
): Shape {
  if (kind !== "text") return SHAPES[kind];
  const extension = extensionOf(name);
  if (extension === "txt" && id && builderChoice(id)) return StringBuilderShape;
  return code(extension === "log" ? "log" : "text");
}

/**
 * Loading placeholder for an editor pane, shaped like the pane it stands in
 * for, so the app is recognisable at once and the real one swaps in with
 * little shift. Shown by `EditorArea` while the file is read and while the
 * pane's lazy chunk downloads.
 *
 * Every file kind has its own shape (`src/features/editors/skeletons/`);
 * kinds with an edit and a view mode (CSV, Mermaid, PDF, …) pick the shape
 * for `mode`, so the placeholder matches what is about to open. Markdown
 * hands off to {@link MarkdownSkeleton}, plain source files to
 * {@link CodeSkeleton} in the look of their language. All shapes ship in the
 * first download, so they may not import a pane or a library. The placeholder
 * is held back for {@link useSkeletonShown}'s delay, so a quick read draws
 * nothing.
 *
 * Styles: BEM block `pane-skeleton` (`src/styles/pane-skeleton.css`) for the
 * shared parts, one block per shape in `src/styles/skeletons/`.
 *
 * @param props.kind - The file kind being loaded; picks the shape.
 * @param props.mode - The tab's edit / view mode. Default `"edit"`.
 * @param props.name - The file's name: `.txt` and `.log` are one kind but
 *   do not look the same.
 * @param props.id - The file's id: a `.txt` remembers whether its string
 *   builder was open.
 *
 * @example
 * ```tsx
 * <React.Suspense
 *   fallback={<PaneSkeleton kind={kind} mode={mode} name={name} id={id} />}
 * >
 *   …
 * </React.Suspense>
 * ```
 */
export function PaneSkeleton({
  kind,
  mode = "edit",
  name = "",
  id,
}: {
  kind: FileKind;
  mode?: TabMode;
  name?: string;
  id?: string;
}) {
  if (kind === "markdown") return <MarkdownSkeleton />;
  return <ShapedSkeleton kind={kind} mode={mode} name={name} id={id} />;
}

/**
 * The non-markdown placeholder. Owns the delay, so markdown (which owns its
 * own) does not count twice.
 */
function ShapedSkeleton({
  kind,
  mode,
  name,
  id,
}: {
  kind: Exclude<FileKind, "markdown">;
  mode: TabMode;
  name: string;
  id?: string;
}) {
  const shown = useSkeletonShown();
  return (
    <div
      className={cn("pane-skeleton", !shown && "pane-skeleton--waiting")}
      role="status"
      aria-busy="true"
      aria-label="Loading editor"
      data-testid="pane-skeleton"
    >
      <SkeletonMark shown={shown} />
      {shapeOf(kind, name, id)(mode)}
    </div>
  );
}

/** `role="status"` and friends for a placeholder inside an open pane. */
function statusProps(testId: string) {
  return {
    className: "pane-skeleton__inner",
    role: "status",
    "aria-busy": true,
    "aria-label": "Loading",
    "data-testid": testId,
  } as const;
}

/** The rows of a diff while both files are read, under the file headers. */
export function DiffLinesSkeleton() {
  return (
    <div {...statusProps("diff-lines-skeleton")}>
      <DiffLines />
    </div>
  );
}

/** A diagram while Mermaid loads and draws its first frame. */
export function DiagramSkeleton() {
  return (
    <div {...statusProps("diagram-skeleton")}>
      <Diagram />
    </div>
  );
}

/** A Word page while the editor, already on its desk, parses the file. */
export function PageSkeleton() {
  return (
    <div
      {...statusProps("page-skeleton")}
      className="pane-skeleton__inner pane-skeleton__inner--page"
    >
      <SkeletonMark />
      <PageBones />
    </div>
  );
}

/** The grid alone, between a spreadsheet's bars, while it is parsed. */
export function SheetSkeleton() {
  return (
    <div {...statusProps("sheet-skeleton")}>
      <SkeletonMark />
      <SheetBones />
    </div>
  );
}
