import { normalizeMath } from "@/lib/markdown-math";

/**
 * `.chat` files: one conversation with an AI model, stored as JSON. The API
 * key is never written here — only a reference to an entry in a `.gemini` or
 * `.openrouter` key file of the workspace. The system prompt is likewise a
 * reference to an entry of a `.prompt` file.
 */

export type ChatProvider = "gemini" | "openrouter";

export type ChatRole = "user" | "assistant";

/**
 * A workspace `.md` / `.txt` file referenced with `@path` in a user message.
 * Its text is snapshotted at send time, so the conversation replays the
 * same context even after the file changes or is deleted.
 */
export type ChatAttachment = {
  /** Workspace path, e.g. `notes/todo.md` — what follows the `@`. */
  path: string;
  /** Stable workspace id, so a source link survives a rename or move. */
  fileId?: string;
  content: string;
  /**
   * `content` is the prompt a `.prompter` file makes: the model is to carry
   * it out, not read it as a file. `path` names the chain when only one was
   * sent, e.g. `ideas.prompter (Chain 2)`.
   */
  prompt?: true;
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  /** Files referenced with `@path` (user messages only). */
  attachments?: ChatAttachment[];
  /**
   * A saved prompt pressed to send this message (user messages only). The
   * model gets its text before `content`; the chat shows only its name, so
   * `content` stays what the user typed (empty when nothing was).
   */
  prompt?: ChatMessagePrompt;
  at: number;
  /** Model that wrote an assistant reply. */
  model?: string;
  /** The request failed; `content` holds the error text. */
  error?: boolean;
};

/** The `.prompt` entry a user message was sent with, snapshotted. */
export type ChatMessagePrompt = { name: string; text: string };

export type ChatKeyRef = {
  /** Workspace id of the `.gemini` / `.openrouter` file. */
  fileId: string;
  /** Entry name inside that file. */
  name: string;
};

/** An entry of a `.prompt` file, by file id and entry name. */
export type ChatPromptRef = ChatKeyRef;
/** An `agent.md` file picked as a chat's agent rules. */
export type ChatAgentRef = { fileId: string };

/**
 * Older messages folded into a summary ("Compact"): replies after it send
 * the summary instead of every message up to `through`, so long chats stay
 * cheap. The messages stay in the file and on screen.
 */
export type ChatMemory = {
  /** The summary the model gets in place of the folded messages. */
  text: string;
  /** Id of the last message folded in. */
  through: string;
  /** About how many tokens the folded messages cost on every reply. */
  foldedTokens: number;
  at: number;
};

export type ChatDoc = {
  version: 1;
  provider: ChatProvider;
  model: string;
  keyRef: ChatKeyRef | null;
  /** System prompt from a `.prompt` file; `null` for none. No longer sent. */
  promptRef: ChatPromptRef | null;
  /**
   * The `agent.md` file whose rules this chat follows, by workspace id so it
   * survives a move; `null` for none.
   */
  agentRef: ChatAgentRef | null;
  temperature: number;
  messages: ChatMessage[];
  /** Summary of older messages; absent when nothing is folded. */
  memory?: ChatMemory;
  /**
   * The Markdown note this conversation was last saved to ("Save as
   * Markdown"), by workspace id so it survives a rename or move. Absent
   * until the first save.
   */
  transcript?: ChatTranscriptRef;
};

/** A `.md` file in the workspace holding a saved copy of the chat. */
export type ChatTranscriptRef = {
  fileId: string;
  /** When it was last written. */
  at: number;
};

export const PROVIDERS: {
  value: ChatProvider;
  label: string;
  /** Key-file extension holding this provider's keys. */
  extension: string;
  defaultModel: string;
}[] = [
  {
    value: "gemini",
    label: "Gemini",
    extension: "gemini",
    defaultModel: "gemini-2.5-flash",
  },
  {
    value: "openrouter",
    label: "OpenRouter",
    extension: "openrouter",
    defaultModel: "openrouter/free",
  },
];

export function providerInfo(provider: ChatProvider) {
  return PROVIDERS.find((p) => p.value === provider) ?? PROVIDERS[0];
}

export function newMessageId() {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function emptyChat(): ChatDoc {
  return {
    version: 1,
    provider: "gemini",
    model: providerInfo("gemini").defaultModel,
    keyRef: null,
    promptRef: null,
    agentRef: null,
    temperature: 1,
    messages: [],
  };
}

export function serializeChat(doc: ChatDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function parseChat(text: string): ChatDoc {
  const base = emptyChat();
  if (!text.trim()) return base;
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("Expected a JSON object");
  }
  const obj = raw as Record<string, unknown>;
  const provider: ChatProvider =
    obj.provider === "openrouter" ? "openrouter" : "gemini";
  const ref = obj.keyRef as Record<string, unknown> | null | undefined;
  const promptRef = obj.promptRef as Record<string, unknown> | null | undefined;
  const agentRef = obj.agentRef as Record<string, unknown> | null | undefined;
  const messages: ChatMessage[] = [];
  for (const item of Array.isArray(obj.messages) ? obj.messages : []) {
    if (typeof item !== "object" || item === null) continue;
    const m = item as Record<string, unknown>;
    if (m.role !== "user" && m.role !== "assistant") continue;
    messages.push({
      id: typeof m.id === "string" ? m.id : newMessageId(),
      role: m.role,
      content: typeof m.content === "string" ? m.content : "",
      at: typeof m.at === "number" ? m.at : 0,
      ...(typeof m.model === "string" ? { model: m.model } : {}),
      ...(m.error === true ? { error: true } : {}),
      ...attachmentsOf(m.attachments),
      ...promptOf(m.prompt),
    });
  }
  return {
    version: 1,
    provider,
    model:
      typeof obj.model === "string" && obj.model.trim()
        ? obj.model
        : providerInfo(provider).defaultModel,
    keyRef:
      ref &&
      typeof ref === "object" &&
      typeof ref.fileId === "string" &&
      typeof ref.name === "string"
        ? { fileId: ref.fileId, name: ref.name }
        : null,
    promptRef:
      promptRef &&
      typeof promptRef === "object" &&
      typeof promptRef.fileId === "string" &&
      typeof promptRef.name === "string"
        ? { fileId: promptRef.fileId, name: promptRef.name }
        : null,
    agentRef:
      agentRef &&
      typeof agentRef === "object" &&
      typeof agentRef.fileId === "string"
        ? { fileId: agentRef.fileId }
        : null,
    temperature:
      typeof obj.temperature === "number" && Number.isFinite(obj.temperature)
        ? Math.min(2, Math.max(0, obj.temperature))
        : base.temperature,
    messages,
    ...memoryOf(obj.memory, messages),
    ...transcriptOf(obj.transcript),
  };
}

function transcriptOf(value: unknown): { transcript?: ChatTranscriptRef } {
  if (!value || typeof value !== "object") return {};
  const t = value as Record<string, unknown>;
  if (typeof t.fileId !== "string") return {};
  return {
    transcript: {
      fileId: t.fileId,
      at: typeof t.at === "number" ? t.at : 0,
    },
  };
}

/** A stored summary, kept only while the message it ends at still exists. */
function memoryOf(
  value: unknown,
  messages: ChatMessage[],
): { memory?: ChatMemory } {
  if (!value || typeof value !== "object") return {};
  const m = value as Record<string, unknown>;
  if (
    typeof m.text !== "string" ||
    typeof m.through !== "string" ||
    !messages.some((msg) => msg.id === m.through)
  )
    return {};
  return {
    memory: {
      text: m.text,
      through: m.through,
      foldedTokens: typeof m.foldedTokens === "number" ? m.foldedTokens : 0,
      at: typeof m.at === "number" ? m.at : 0,
    },
  };
}

/**
 * What a reply sends: the messages after the summary's last one (all of
 * them when there is no summary, or its message was deleted).
 */
export function unfoldedMessages(doc: Pick<ChatDoc, "messages" | "memory">) {
  const at = doc.memory
    ? doc.messages.findIndex((m) => m.id === doc.memory!.through)
    : -1;
  return at === -1 ? doc.messages : doc.messages.slice(at + 1);
}

function promptOf(value: unknown): { prompt?: ChatMessagePrompt } {
  if (!value || typeof value !== "object") return {};
  const p = value as Record<string, unknown>;
  if (typeof p.text !== "string" || !p.text.trim()) return {};
  return {
    prompt: { name: typeof p.name === "string" ? p.name : "", text: p.text },
  };
}

function attachmentsOf(value: unknown): { attachments?: ChatAttachment[] } {
  if (!Array.isArray(value)) return {};
  const list = value.flatMap((a) =>
    a &&
    typeof a === "object" &&
    typeof (a as ChatAttachment).path === "string" &&
    typeof (a as ChatAttachment).content === "string"
      ? [
          {
            path: (a as ChatAttachment).path,
            ...(typeof (a as ChatAttachment).fileId === "string"
              ? { fileId: (a as ChatAttachment).fileId }
              : {}),
            content: (a as ChatAttachment).content,
            ...((a as ChatAttachment).prompt === true
              ? { prompt: true as const }
              : {}),
          },
        ]
      : [],
  );
  return list.length ? { attachments: list } : {};
}

/** The parts of `text` that say something, a blank line apart. */
const joinParts = (parts: readonly (string | undefined)[]) =>
  parts.filter((part) => part?.trim()).join("\n\n");

/** The prompts of `.prompter` files sent with a message. */
const promptFilesOf = (message: Pick<ChatMessage, "attachments">) =>
  (message.attachments ?? []).filter((a) => a.prompt && a.content.trim());

/**
 * A message's request without its files: the prompts it was sent with (from
 * `.prompter` files, then a saved one), then what the user typed.
 */
export function promptedText(
  message: Pick<ChatMessage, "content" | "prompt" | "attachments">,
) {
  return joinParts([
    ...promptFilesOf(message).map((a) => a.content.trim()),
    message.prompt?.text.trim(),
    message.content,
  ]);
}

/**
 * What the model receives for a message: each referenced file in a
 * `<file path="…">` block, each prompt of a `.prompter` file in a
 * `<prompt path="…">` block, then the saved prompt it was sent with, then
 * the message itself.
 */
export function messageText(message: ChatMessage) {
  const files = (message.attachments ?? [])
    .filter((a) => !a.prompt)
    .map((a) => `<file path="${a.path}">\n${a.content}\n</file>`);
  return joinParts([
    files.length ? `Referenced files:\n\n${files.join("\n\n")}` : "",
    ...promptFilesOf(message).map(
      (a) => `<prompt path="${a.path}">\n${a.content.trim()}\n</prompt>`,
    ),
    message.prompt?.text.trim(),
    message.content,
  ]);
}

/** How {@link chatToMarkdown} names and links things. */
export type ChatMarkdownOptions = {
  /** Heading of the note, usually the chat's file name without `.chat`. */
  title: string;
  /** Link back to the `.chat` file: its name and workspace href. */
  chat?: { name: string; href: string };
  /** Workspace link for a referenced file, when it still exists. */
  attachmentHref?: (attachment: ChatAttachment) => string | undefined;
  /** Provider label shown in the header line, e.g. "Gemini". */
  providerLabel: string;
  /** When the note is written. */
  savedAt: number;
};

function formatWhen(at: number) {
  return new Date(at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDay(at: number) {
  return new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" });
}

function formatTime(at: number) {
  return new Date(at).toLocaleTimeString(undefined, { timeStyle: "short" });
}

/** The largest heading a message may have in the note (`####`). */
const MESSAGE_HEADING = 4;

/**
 * `markdown` with its headings moved down together until the largest is a
 * `####`, so a reply's own sections stay smaller than the note's title.
 * Lines in code fences are left alone: `# …` there is a comment.
 */
function demoteHeadings(markdown: string) {
  const lines = markdown.split("\n");
  const headings: Array<{ line: number; level: number }> = [];
  let fence = "";
  lines.forEach((line, i) => {
    const mark = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      const closes = mark && mark[1].startsWith(fence) && mark[2].trim() === "";
      if (closes) fence = "";
    } else if (mark) {
      fence = mark[1];
    } else {
      const heading = /^ {0,3}(#{1,6})(?=\s|$)/.exec(line);
      if (heading) headings.push({ line: i, level: heading[1].length });
    }
  });
  const shift =
    MESSAGE_HEADING -
    Math.min(MESSAGE_HEADING, ...headings.map((h) => h.level));
  for (const { line, level } of headings) {
    lines[line] = lines[line].replace(
      /#+/,
      "#".repeat(Math.min(6, level + shift)),
    );
  }
  return lines.join("\n");
}

/** `[label](href)` with `[` / `]` in the label escaped. */
function mdLink(label: string, href: string) {
  return `[${label.replace(/([[\]])/g, "\\$1")}](${href})`;
}

/**
 * The conversation as a Markdown note: a title, a line linking back to the
 * `.chat` it came from, then the messages. Each question starts under a rule,
 * and a small bold line says who is speaking and when: the date only when it
 * differs from the line above, the model only when it is not the header's.
 * Files a message referenced are listed as links. Failed replies are kept as
 * quoted errors. Math is written with dollars, the form notes read
 * (`\(…\)` and `\[…\]` are converted). A summary made by "Compact" is
 * left out — the messages it folded are all still here.
 */
export function chatToMarkdown(doc: ChatDoc, options: ChatMarkdownOptions) {
  const header = [
    options.chat
      ? `Saved from ${mdLink(options.chat.name, options.chat.href)}`
      : null,
    options.providerLabel,
    doc.model,
    formatWhen(options.savedAt),
  ]
    .filter(Boolean)
    .join(" · ");
  const parts = [`# ${options.title}`, `> ${header}`];
  let day = formatDay(options.savedAt);
  doc.messages.forEach((message, i) => {
    const isUser = message.role === "user";
    if (isUser || i === 0) parts.push("---");
    const byline = [isUser ? "**You**" : "**Assistant**"];
    if (!isUser && message.model && message.model !== doc.model) {
      byline.push(message.model);
    }
    if (message.at) {
      const messageDay = formatDay(message.at);
      byline.push(
        messageDay === day ? formatTime(message.at) : formatWhen(message.at),
      );
      day = messageDay;
    }
    parts.push(byline.join(" · "));
    const linksTo = (attachments: readonly ChatAttachment[]) =>
      attachments
        .map((a) => {
          const href = options.attachmentHref?.(a);
          return href ? mdLink(a.path, href) : `\`${a.path}\``;
        })
        .join(", ");
    const files = message.attachments?.filter((a) => !a.prompt) ?? [];
    if (files.length) parts.push(`*Files: ${linksTo(files)}*`);
    const promptFiles = message.attachments?.filter((a) => a.prompt) ?? [];
    if (promptFiles.length) parts.push(`*Prompt: ${linksTo(promptFiles)}*`);
    if (message.prompt) {
      parts.push(`*Prompt: ${message.prompt.name || "untitled"}*`);
    }
    const body = message.content.trim();
    if (message.error) {
      parts.push(
        (body || "Request failed.")
          .split("\n")
          .map((line) => `> ${line}`)
          .join("\n"),
      );
    } else {
      // A message sent with only a prompt or files has no text of its own.
      if (body || !isUser) {
        parts.push(
          body ? demoteHeadings(normalizeMath(body)) : "*(empty reply)*",
        );
      }
    }
  });
  if (!doc.messages.length) parts.push("*No messages yet.*");
  return `${parts.join("\n\n")}\n`;
}
