/**
 * What a conversion may change or drop, in plain words, for the convert
 * preview dialog. Keyed by the source kind and the target id; a few notes
 * apply to every source of a target (PDF, images). Kept as plain data so
 * the dialog can show it before anything is converted.
 */
import type { ConvertTargetId } from "@/lib/convert-targets";
import type { FileKind } from "@/lib/file-types";
import { IMAGE_FORMATS, type ImageFormat } from "@/lib/image-formats";

/** Notes for one source kind → target. */
const PAIRS: Partial<Record<FileKind, Partial<Record<string, string[]>>>> = {
  markdown: {
    txt: [
      "Formatting (headings, bold, lists, links) becomes plain text.",
      "Images and embedded diagrams are dropped.",
    ],
  },
  text: {
    md: [
      "The text is kept as is — characters like * or # may now read as Markdown formatting.",
    ],
  },
  json: {
    toml: [
      "TOML needs an object at the top level; a top-level list can't convert.",
      "null values are dropped (TOML has no null).",
      "Key order and formatting may change.",
    ],
    yml: [
      "Comments can't exist in JSON, so none are added; key order is kept.",
    ],
    yaml: [
      "Comments can't exist in JSON, so none are added; key order is kept.",
    ],
    env: [
      "Only a flat object of simple values fits a .env file; nested values are flattened or refused.",
      "Every value becomes a string.",
    ],
    csv: [
      "Needs a list of objects; each object becomes a row.",
      "Nested objects and lists are flattened or written as text.",
    ],
  },
  yaml: {
    json: ["Comments, anchors and aliases are lost (JSON has none)."],
    toml: [
      "Comments are lost.",
      "TOML needs an object at the top level; null values are dropped.",
    ],
    env: [
      "Only a flat map of simple values fits a .env file.",
      "Comments are lost; every value becomes a string.",
    ],
    csv: [
      "Needs a list of maps; nested values are flattened or written as text.",
    ],
  },
  toml: {
    json: ["Comments are lost; dates become strings."],
    yml: ["Comments are lost."],
    yaml: ["Comments are lost."],
    env: ["Tables are flattened; every value becomes a string."],
    csv: ["Needs an array of tables; nested values are flattened."],
  },
  env: {
    json: ["Every value stays a string; comments are lost."],
    yml: ["Every value stays a string; comments are lost."],
    yaml: ["Every value stays a string; comments are lost."],
    toml: ["Every value stays a string; comments are lost."],
    pdf: ["Secret values are written into the PDF in plain text."],
  },
  csv: {
    json: ["Every value becomes a string — numbers and dates are not typed."],
    yml: ["Every value becomes a string — numbers and dates are not typed."],
    yaml: ["Every value becomes a string — numbers and dates are not typed."],
    md: ["The table becomes a Markdown table; very wide tables wrap badly."],
    random: [
      "Every cell becomes one entry in the draw; the header row is an entry too.",
    ],
  },
  xlsx: {
    csv: [
      "Only the first sheet is converted.",
      "Formulas become their last calculated values.",
      "Formatting, merged cells, charts and comments are dropped.",
    ],
    json: [
      "Formulas become values; formatting and charts are dropped.",
      "Rows become objects keyed by the header row.",
    ],
    md: [
      "Each sheet becomes a Markdown table; formatting, charts and formulas are dropped.",
    ],
  },
  docx: {
    md: [
      "Images, comments, tracked changes, headers and footers are dropped.",
      "Page layout, fonts and colors are not kept.",
    ],
    txt: ["All formatting, images and tables' layout are dropped."],
  },
  schema: {
    json: [
      "The schema is written as plain JSON; the builder's layout is not kept.",
    ],
  },
  kanban: {
    csv: [
      "Each card becomes a row; column order, colors and attachments become text or are dropped.",
    ],
    md: [
      "Columns become headings and cards list items; colors and attachments are dropped.",
    ],
    "mermaid-gantt": ["Only cards with dates appear on the chart."],
  },
  calendar: {
    csv: [
      "Each event becomes a row; recurrence and attachments become text or are dropped.",
    ],
    md: ["Events become a dated list; colors and attachments are dropped."],
    "mermaid-timeline": [
      "Events become timeline entries; times and colors are dropped.",
    ],
  },
  timer: {
    csv: ["Laps and sessions become rows; the live state is not kept."],
    md: ["Laps and sessions become a list; the live state is not kept."],
  },
  bookmark: {
    csv: ["Each bookmark becomes a row; previews and icons are dropped."],
    md: ["Bookmarks become a link list; previews and icons are dropped."],
  },
  chat: {
    md: [
      "Messages become a transcript; references and model settings are dropped.",
    ],
    txt: [
      "Messages become plain text; formatting, references and settings are dropped.",
    ],
  },
  math: {
    md: [
      "Each expression and its answer become a math block; the graph is not kept.",
    ],
  },
  random: {
    csv: ["Entries are kept; draw history and settings are dropped."],
  },
  mermaid: {
    "img-png": [
      "The diagram is rasterized — it can't be edited as a diagram any more.",
    ],
    "img-svg": [
      "The diagram becomes a picture; edit the .mermaid source to change it.",
    ],
  },
  qr: {
    "img-png": [
      "The code becomes a picture; its link and style can't be edited afterwards.",
    ],
  },
};

/**
 * Human notes on what converting a `source` file to `target` may change.
 * Never empty for a known target: falls back to a general note.
 */
export function convertCaveats(
  source: FileKind,
  target: ConvertTargetId,
): string[] {
  const notes = [...(PAIRS[source]?.[target] ?? [])];
  if (target === "pdf") {
    notes.push(
      "The PDF is a static copy — it can't be edited or converted back.",
    );
    if (source === "xlsx" || source === "csv")
      notes.push("Wide tables may be cut to the page width.");
  }
  if (target.startsWith("img-")) {
    const format = target.slice(4) as ImageFormat;
    const info = IMAGE_FORMATS[format];
    if (source === "image") {
      if (!info.alpha) notes.push("Transparency is lost (filled with white).");
      if (info.lossy)
        notes.push("Lossy format — fine detail may soften a little.");
      if (format === "gif")
        notes.push("Colors are reduced to a 256-color palette.");
      if (format === "ico")
        notes.push("The image is scaled down to icon size.");
      if (format === "svg")
        notes.push(
          "The picture is embedded in an SVG wrapper, not traced to vectors.",
        );
      notes.push("Animation, if any, keeps only the first frame.");
    }
  }
  notes.push(
    "The original file is never changed: a converted copy is added next to it.",
  );
  return notes;
}
