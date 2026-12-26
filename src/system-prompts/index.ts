/**
 * System prompts for "Ask AI" — one folder per file kind, plus `shared/`.
 *
 * Every folder holds two files:
 * - `system.md` — what the AI gets. Short, exact wording, tuned for the model.
 * - `README.md` — the same rules in plain English (B2 level) for people who
 *   edit them. Never imported, so it never reaches the app bundle.
 *
 * The system prompt sent with a question is `shared/system.md` followed by
 * the kind's `system.md`, with the `{{…}}` placeholders filled in (see
 * `README.md` in this folder). The user's own text — a typed question or a
 * `.prompt` chip — is the user message, not part of the system prompt.
 *
 * Prompts live only in code: the app has no screen that shows or edits them.
 * They load on demand (one small chunk per kind), so none of them sit in the
 * boot bundle.
 */
import { agentRulesText } from "@/lib/agent-file";
import { extensionOf, type FileKind, kindOf } from "@/lib/file-types";
import { KIND_IDS, kindDef } from "@/lib/kind-registry";
import {
  detectMermaidType,
  guessMermaidType,
  type MermaidType,
} from "@/lib/mermaid-types";

type PromptLoader = () => Promise<{ default: string }>;

const SHARED: PromptLoader = () => import("./shared/system.md?raw");
const CHAT_PANE: PromptLoader = () => import("./chat-pane/system.md?raw");
const CHAT_AGENT: PromptLoader = () => import("./chat-agent/system.md?raw");
const MERMAID_WRITER: PromptLoader = () => import("./mermaid/generate.md?raw");
const CHAT_COMPACT: PromptLoader = () => import("./chat-compact/system.md?raw");
const CHAT_TITLE: PromptLoader = () => import("./chat-title/system.md?raw");
const DICTATION: PromptLoader = () => import("./dictation/system.md?raw");
const TRANSCRIPT_FIX: PromptLoader = () =>
  import("./transcript-fix/system.md?raw");
const PROMPT_WRITER: PromptLoader = () =>
  import("./prompt-writer/system.md?raw");

/** System prompt that folds old chat messages into a summary. */
export const chatCompactPrompt = () =>
  CHAT_COMPACT().then((m) => m.default.trim());
/** System prompt that names a chat from its first exchange. */
export const chatTitlePrompt = () => CHAT_TITLE().then((m) => m.default.trim());
/** System prompt that rewrites text from on-device speech to text (Whisper). */
export const dictationPrompt = () => DICTATION().then((m) => m.default.trim());
/** System prompt that corrects an `.audio` file's Whisper transcript. */
export const transcriptFixPrompt = () =>
  TRANSCRIPT_FIX().then((m) => m.default.trim());
/** System prompt of the prompt form's Improve / Write it. */
export const promptWriterPrompt = () =>
  PROMPT_WRITER().then((m) => m.default.trim());

/**
 * Mermaid syntax cards: `core.md` (rules for every diagram) and one card per
 * diagram type, each its own small chunk loaded only when sent.
 */
const MERMAID_CARDS = import.meta.glob<string>("./mermaid/syntax/*.md", {
  query: "?raw",
  import: "default",
});

function loadCard(id: string) {
  const load = MERMAID_CARDS[`./mermaid/syntax/${id}.md`];
  return load ? load() : Promise.resolve("");
}

/**
 * What a model needs to write Mermaid that parses: the core rules, then the
 * card of each type in `types` (deduplicated, at most `max`).
 */
export async function mermaidSyntax(
  types: readonly (MermaidType | undefined)[],
  max = 2,
): Promise<string> {
  const ids = [...new Set(types.flatMap((t) => (t ? [t.id] : [])))].slice(
    0,
    max,
  );
  const cards = await Promise.all(["core", ...ids].map(loadCard));
  return cards
    .map((c) => c.trim())
    .filter(Boolean)
    .join("\n\n");
}

/** System prompt of the Mermaid pane's writer: its task, then the syntax. */
export async function mermaidWriterPrompt(type: MermaidType): Promise<string> {
  const [task, syntax] = await Promise.all([
    MERMAID_WRITER(),
    mermaidSyntax([type]),
  ]);
  return `${task.default.trim()}\n\n${syntax}`;
}

/**
 * One prompt per kind. `satisfies` makes TypeScript flag a kind added to
 * `kind-registry.ts` without a prompt here.
 */
const KIND_PROMPTS = {
  markdown: () => import("./markdown/system.md?raw"),
  docx: () => import("./docx/system.md?raw"),
  xlsx: () => import("./xlsx/system.md?raw"),
  pdf: () => import("./pdf/system.md?raw"),
  chunkpdf: () => import("./chunkpdf/system.md?raw"),
  csv: () => import("./csv/system.md?raw"),
  json: () => import("./json/system.md?raw"),
  yaml: () => import("./yaml/system.md?raw"),
  toml: () => import("./toml/system.md?raw"),
  sql: () => import("./sql/system.md?raw"),
  tsp: () => import("./tsp/system.md?raw"),
  env: () => import("./env/system.md?raw"),
  apikeys: () => import("./apikeys/system.md?raw"),
  prompt: () => import("./prompt/system.md?raw"),
  regex: () => import("./regex/system.md?raw"),
  math: () => import("./math/system.md?raw"),
  diff: () => import("./diff/system.md?raw"),
  link: () => import("./link/system.md?raw"),
  logger: () => import("./logger/system.md?raw"),
  storage: () => import("./storage/system.md?raw"),
  schema: () => import("./schema/system.md?raw"),
  mermaid: () => import("./mermaid/system.md?raw"),
  calendar: () => import("./calendar/system.md?raw"),
  kanban: () => import("./kanban/system.md?raw"),
  qr: () => import("./qr/system.md?raw"),
  color: () => import("./color/system.md?raw"),
  theme: () => import("./theme/system.md?raw"),
  timer: () => import("./timer/system.md?raw"),
  random: () => import("./random/system.md?raw"),
  bookmark: () => import("./bookmark/system.md?raw"),
  pptx: () => import("./pptx/system.md?raw"),
  chat: () => import("./chat/system.md?raw"),
  canvas: () => import("./canvas/system.md?raw"),
  moodboard: () => import("./moodboard/system.md?raw"),
  prompter: () => import("./prompter/system.md?raw"),
  responsive: () => import("./responsive/system.md?raw"),
  chart: () => import("./chart/system.md?raw"),
  image: () => import("./image/system.md?raw"),
  audio: () => import("./audio/system.md?raw"),
  text: () => import("./text/system.md?raw"),
  appinfo: () => import("./appinfo/system.md?raw"),
  appstate: () => import("./appstate/system.md?raw"),
  keymap: () => import("./keymap/system.md?raw"),
} satisfies Record<FileKind, PromptLoader>;

/**
 * An extension that needs other rules than the rest of its kind: `.log`
 * opens as plain text, but its lines are timestamped events.
 */
const EXTENSION_PROMPTS: Partial<Record<string, PromptLoader>> = {
  log: () => import("./log/system.md?raw"),
};

/**
 * The prompt that covers `fileName`: its extension's own when it has one,
 * else its kind's. `id` tells apart prompts, so each is sent once.
 */
function promptFor(fileName: string): { id: string; load: PromptLoader } {
  const ext = extensionOf(fileName);
  const byExt = EXTENSION_PROMPTS[ext];
  if (byExt) return { id: `ext:${ext}`, load: byExt };
  const kind = kindOf(fileName);
  return { id: kind, load: KIND_PROMPTS[kind] };
}

/** What `{{…}}` placeholders in a `system.md` are filled with. */
export type PromptVars = {
  /** File name, e.g. `notes.md`. */
  file: string;
  /** Kind label from the registry, e.g. `Markdown`. */
  type: string;
  /** What was picked: `lines 3–8`, `selection`, `whole file`. */
  where: string;
};

/** Replaces each `{{name}}` that `vars` has; others are left as written. */
function fill(template: string, vars: Readonly<Record<string, string>>) {
  return template
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (all, key: string) => vars[key] ?? all)
    .trim();
}

/**
 * The full system prompt for an Ask AI question about `fileName`: the
 * shared rules, then the rules of the file's kind (or of its extension,
 * when that has its own prompt).
 */
export async function askAiSystemPrompt(
  fileName: string,
  where: string,
  fileText?: string,
): Promise<string> {
  const kind = kindOf(fileName);
  const own = promptFor(fileName).load;
  const [shared, specific, syntax] = await Promise.all([
    SHARED(),
    own(),
    // A diagram gets the syntax of its own type (Mermaid changes faster
    // than models learn it).
    kind === "mermaid"
      ? mermaidSyntax([detectMermaidType(fileText ?? "")])
      : Promise.resolve(""),
  ]);
  const vars: PromptVars = { file: fileName, type: kindDef(kind).label, where };
  return [fill(shared.default, vars), fill(specific.default, vars), syntax]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Bento's file types as a Markdown list (`  - Markdown (.md, .markdown):
 * Rich-text notes…`), from the registry so it never goes stale. The
 * built-in `app.*` views, which have no extension, are left out.
 */
function fileTypeList() {
  return KIND_IDS.map(kindDef)
    .filter((def) => def.exts.length)
    .map(
      (def) =>
        `  - ${def.label} (${def.exts.map((e) => `.${e}`).join(", ")}): ${def.summary}`,
    )
    .join("\n");
}

/**
 * What a chat needs from a type prompt: its title, its one-line intro and
 * its `## Format` section. "Help with" and "Changing the text" are about
 * the Ask AI panel (replacing a selection), not a conversation.
 */
function formatRules(prompt: string) {
  const [head, ...sections] = prompt.trim().split(/^(?=## )/m);
  const format = sections.find((s) => /^## Format\b/.test(s));
  // One level down, under the chat prompt's "Attached file types".
  return [head, format ?? ""]
    .join("")
    .replace(/^(#+) /gm, "#$1 ")
    .trim();
}

/**
 * Attachment path → file name: `notes/todo.md` → `todo.md`; a selection
 * sent from Ask AI, `notes/todo.md (lines 2–3)`, loses its `(…)` too.
 */
function attachmentName(path: string) {
  return (
    path
      .replace(/\s+\([^()]*\)$/, "")
      .split("/")
      .at(-1) ?? path
  );
}

/** What the system prompt looks at in a file sent along. */
type SentAttachment = {
  path: string;
  content?: string;
  /** The prompt a `.prompter` file makes, not the file's own text. */
  prompt?: boolean;
};
type SentMessage = {
  role: string;
  content: string;
  prompt?: { text: string };
  attachments?: readonly SentAttachment[];
};

/** A user message that asks for a diagram. */
const DIAGRAM_ASK =
  /\b(diagrams?|mermaid|flow ?charts?|charts?|visuali[sz]e|draw|sketch|map out|mind ?maps?|timelines?|gantt|erd|sequence|uml)\b/i;

/** The last ```mermaid block in `text`, if any. */
function lastMermaidBlock(text: string) {
  const blocks = [...text.matchAll(/```mermaid[^\n]*\n([\s\S]*?)```/g)];
  return blocks.at(-1)?.[1];
}

/**
 * Whether a conversation is about Mermaid, and which diagram types: those
 * of attached `.mermaid` files, of the last diagram the assistant drew,
 * and the one the newest message asks for. `null` when none of it applies,
 * so ordinary chats pay nothing for diagram rules.
 */
function chatMermaidTypes(
  attachments: readonly SentAttachment[],
  history: readonly SentMessage[],
): (MermaidType | undefined)[] | null {
  const types: (MermaidType | undefined)[] = [];
  let relevant = false;
  const latest = [...history].reverse().find((m) => m.role === "user");
  // The ask is the prompts it was sent with plus what was typed.
  const ask = latest
    ? [
        ...(latest.attachments ?? [])
          .filter((a) => a.prompt)
          .map((a) => a.content),
        latest.prompt?.text,
        latest.content,
      ]
        .filter(Boolean)
        .join("\n\n")
    : "";
  if (ask && DIAGRAM_ASK.test(ask)) {
    relevant = true;
    types.push(guessMermaidType(ask));
  }
  for (const a of attachments) {
    if (kindOf(attachmentName(a.path)) !== "mermaid") continue;
    relevant = true;
    types.push(detectMermaidType(a.content ?? ""));
  }
  for (const m of [...history].reverse()) {
    if (m.role !== "assistant") continue;
    const block = lastMermaidBlock(m.content);
    if (block === undefined) continue;
    relevant = true;
    types.push(detectMermaidType(block));
    break;
  }
  return relevant ? types : null;
}

/**
 * The system prompt of a `.chat` conversation:
 * 1. `chat-pane/system.md` — what Bento is, its file types, the ground rules;
 * 2. the format rules of each file type attached anywhere in the
 *    conversation (`attachments`), once per type; the prompts of
 *    `.prompter` files don't count, they are not sent as files;
 * 3. Mermaid syntax, only when the conversation is about a diagram (see
 *    {@link chatMermaidTypes});
 * 4. the chat's agent rules from an `agent.md` file, when one is picked:
 *    last, fenced and framed by `chat-agent/system.md`, so they shape the
 *    answers but cannot replace the rules above.
 */
export async function chatSystemPrompt(
  agent?: { path: string; text: string },
  attachments: readonly SentAttachment[] = [],
  history: readonly SentMessage[] = [],
): Promise<string> {
  const types = new Map<string, PromptLoader>();
  for (const { path, prompt } of attachments) {
    // Its text is a prompt by now: the board's JSON rules don't apply.
    if (prompt) continue;
    const { id, load } = promptFor(attachmentName(path));
    types.set(id, load);
  }
  const diagramTypes = chatMermaidTypes(attachments, history);
  const rulesText = agent ? agentRulesText(agent.text) : null;
  const [base, agentFrame, syntax, ...rules] = await Promise.all([
    CHAT_PANE(),
    rulesText?.text ? CHAT_AGENT() : Promise.resolve(null),
    diagramTypes ? mermaidSyntax(diagramTypes) : Promise.resolve(""),
    ...[...types.values()].map((load) => load()),
  ]);
  const parts = [fill(base.default, { fileTypes: fileTypeList() })];
  if (rules.length) {
    parts.push(
      "# Attached file types\nFollow these rules when you read, explain or write these files.",
      ...rules.map((r) => formatRules(r.default)),
    );
  }
  if (syntax) {
    parts.push(
      `# Mermaid diagrams\nWrite each diagram as one \`\`\`mermaid block; the chat draws it. These rules are for the Mermaid version Bento runs and win over what you remember.\n\n${syntax.replace(/^(#+) /gm, "#$1 ")}`,
    );
  }
  if (agent && rulesText?.text && agentFrame) {
    parts.push(
      fill(agentFrame.default, {
        path: agent.path,
        rules: rulesText.text,
        truncated: rulesText.truncated
          ? "The file was longer than Bento sends; only its beginning is below."
          : "",
      }),
    );
  }
  return parts.join("\n\n");
}
