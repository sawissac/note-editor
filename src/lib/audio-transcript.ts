/**
 * An `.audio` file's transcript as Markdown: Whisper's words broken into
 * paragraphs for the side panel's editor (until AI corrects them), the AI's
 * reply cleaned up, and the note "Save as Markdown" writes. Ask AI reads the same text (`@/lib/unified-export/extract`).
 *
 * Pure: no Web Audio, no model.
 */

/** Sentences per paragraph when Whisper's text is broken up. */
const SENTENCES_PER_PARAGRAPH = 4;

/** Markdown's special characters at a line start, made literal. */
const literalStart = (line: string) =>
  line.replace(/^(\s*)([#>*+-]|\d+[.)])(\s)/, "$1\\$2$3");

/**
 * Whisper's one long line as Markdown paragraphs of a few sentences each;
 * empty for no speech. Text that would read as a heading or list item is
 * escaped, so the words show as said.
 */
export function transcriptToMarkdown(text: string) {
  const sentences = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?…])\s+(?=\S)/)
    .filter(Boolean);
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += SENTENCES_PER_PARAGRAPH) {
    paragraphs.push(
      literalStart(sentences.slice(i, i + SENTENCES_PER_PARAGRAPH).join(" ")),
    );
  }
  return paragraphs.join("\n\n");
}

/**
 * The AI's corrected transcript as Markdown: a code fence or the
 * `<transcript>` tags it may have echoed are taken off.
 */
export function cleanCorrection(reply: string) {
  return reply
    .trim()
    .replace(/^```[\w-]*\n([\s\S]*?)\n```$/, "$1")
    .replace(/^<transcript>\s*|\s*<\/transcript>$/g, "")
    .trim();
}

/** `[label](href)` with `[` / `]` in the label escaped. */
const mdLink = (label: string, href: string) =>
  `[${label.replace(/([[\]])/g, "\\$1")}](${href})`;

/**
 * The transcript as a note: a title, a line linking back to the audio file
 * (a workspace link), then the transcript as edited.
 */
export function transcriptNote({
  title,
  audio,
  markdown,
  savedAt,
}: {
  title: string;
  /** The `.audio` file: its name and workspace link (`/folder/x.audio`). */
  audio: { name: string; href: string };
  markdown: string;
  savedAt: number;
}) {
  return [
    `# ${title}`,
    "",
    `Transcript of ${mdLink(audio.name, audio.href)}, written on this device by Whisper (English). Saved ${new Date(savedAt).toLocaleString()}.`,
    "",
    markdown.trim(),
    "",
  ].join("\n");
}
