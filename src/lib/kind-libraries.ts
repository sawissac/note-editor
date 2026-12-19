import type { FileKind } from "@/lib/file-types";

/** An open-source package an editor is built on. */
export type Library = {
  /** Display name. */
  name: string;
  /** npm package name — also the link target on npmjs.com. */
  pkg: string;
};

const LIB = {
  mdxeditor: { name: "MDXEditor", pkg: "@mdxeditor/editor" },
  monaco: { name: "Monaco Editor", pkg: "monaco-editor" },
  glide: { name: "Glide Data Grid", pkg: "@glideapps/glide-data-grid" },
  papaparse: { name: "Papa Parse", pkg: "papaparse" },
  embedpdf: { name: "EmbedPDF", pkg: "@embedpdf/core" },
  reactDocx: { name: "React Docx", pkg: "@extend-ai/react-docx" },
  reactXlsx: { name: "React Xlsx", pkg: "@extend-ai/react-xlsx" },
  dndKit: { name: "dnd kit", pkg: "@dnd-kit/core" },
  mermaid: { name: "Mermaid", pkg: "mermaid" },
  zoomPanPinch: { name: "React Zoom Pan Pinch", pkg: "react-zoom-pan-pinch" },
  dayPicker: { name: "React DayPicker", pkg: "react-day-picker" },
  yaml: { name: "YAML", pkg: "yaml" },
  smolToml: { name: "smol-toml", pkg: "smol-toml" },
  sqljs: { name: "sql.js", pkg: "sql.js" },
  objectInspect: { name: "object-inspect", pkg: "object-inspect" },
  traceMapping: { name: "trace-mapping", pkg: "@jridgewell/trace-mapping" },
  regexpp: { name: "regexpp", pkg: "@eslint-community/regexpp" },
  regexpTree: { name: "regexp-tree", pkg: "regexp-tree" },
  pierreDiffs: { name: "Pierre Diffs", pkg: "@pierre/diffs" },
  jsdiff: { name: "jsdiff", pkg: "diff" },
  qrStyling: { name: "QR Code Styling", pkg: "qr-code-styling" },
  colorThief: { name: "Color Thief", pkg: "colorthief" },
  colord: { name: "colord", pkg: "colord" },
  konva: { name: "Konva", pkg: "konva" },
  modernScreenshot: { name: "modern-screenshot", pkg: "modern-screenshot" },
  pptxgen: { name: "PptxGenJS", pkg: "pptxgenjs" },
  pdfLib: { name: "pdf-lib", pkg: "pdf-lib" },
  fflate: { name: "fflate", pkg: "fflate" },
  reactMarkdown: { name: "React Markdown", pkg: "react-markdown" },
  remarkGfm: { name: "remark-gfm", pkg: "remark-gfm" },
  d3: { name: "D3", pkg: "d3" },
  faker: { name: "Faker", pkg: "@faker-js/faker" },
  imageCrop: { name: "React Image Crop", pkg: "react-image-crop" },
  pica: { name: "Pica", pkg: "pica" },
  utif: { name: "UTIF", pkg: "utif" },
  gifenc: { name: "gifenc", pkg: "gifenc" },
  heic2any: { name: "heic2any", pkg: "heic2any" },
  mathjs: { name: "math.js", pkg: "mathjs" },
  katex: { name: "KaTeX", pkg: "katex" },
  mafs: { name: "Mafs", pkg: "mafs" },
  wavesurfer: { name: "wavesurfer.js", pkg: "wavesurfer.js" },
  mediabunny: { name: "Mediabunny", pkg: "mediabunny" },
  mp3Encoder: {
    name: "Mediabunny MP3 encoder",
    pkg: "@mediabunny/mp3-encoder",
  },
  flacEncoder: {
    name: "Mediabunny FLAC encoder",
    pkg: "@mediabunny/flac-encoder",
  },
} satisfies Record<string, Library>;

/**
 * The main libraries behind each file type's editor, most important first.
 * An empty list means the editor is built in-house. Keep in step with the
 * imports of the matching pane in `src/features/editors/`.
 */
export const KIND_LIBRARIES: Record<FileKind, Library[]> = {
  markdown: [LIB.mdxeditor, LIB.katex],
  csv: [LIB.glide, LIB.papaparse, LIB.monaco, LIB.faker],
  pdf: [LIB.embedpdf],
  chunkpdf: [LIB.pdfLib, LIB.fflate],
  docx: [LIB.reactDocx],
  xlsx: [LIB.reactXlsx],
  schema: [LIB.dndKit, LIB.monaco],
  mermaid: [LIB.mermaid, LIB.monaco, LIB.zoomPanPinch],
  calendar: [LIB.dayPicker],
  kanban: [LIB.dndKit, LIB.dayPicker],
  json: [LIB.monaco],
  yaml: [LIB.monaco, LIB.yaml],
  toml: [LIB.monaco, LIB.smolToml],
  sql: [LIB.sqljs, LIB.monaco],
  tsp: [LIB.monaco, LIB.objectInspect, LIB.traceMapping],
  env: [LIB.monaco],
  apikeys: [LIB.monaco],
  prompt: [LIB.monaco],
  regex: [LIB.monaco, LIB.regexpp, LIB.regexpTree],
  math: [LIB.mathjs, LIB.katex, LIB.mafs],
  diff: [LIB.pierreDiffs, LIB.jsdiff],
  link: [LIB.yaml, LIB.smolToml, LIB.mathjs, LIB.jsdiff],
  logger: [],
  qr: [LIB.qrStyling],
  color: [LIB.colorThief, LIB.colord, LIB.pica],
  theme: [LIB.colord],
  timer: [LIB.dndKit],
  random: [LIB.papaparse, LIB.monaco],
  bookmark: [],
  pptx: [LIB.konva, LIB.pptxgen, LIB.pdfLib, LIB.dndKit],
  chat: [LIB.reactMarkdown, LIB.remarkGfm, LIB.mdxeditor],
  canvas: [LIB.konva],
  moodboard: [LIB.dndKit, LIB.colorThief, LIB.pica, LIB.modernScreenshot],
  chart: [LIB.d3, LIB.dndKit, LIB.papaparse],
  appinfo: [],
  appstate: [LIB.d3],
  keymap: [LIB.monaco],
  image: [LIB.imageCrop, LIB.pica, LIB.utif, LIB.gifenc, LIB.heic2any],
  audio: [
    LIB.dndKit,
    LIB.wavesurfer,
    LIB.mediabunny,
    LIB.mp3Encoder,
    LIB.flacEncoder,
  ],
  text: [LIB.monaco],
};
