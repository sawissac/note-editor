/**
 * Small AI helpers for `.chat` files: a size meter for what each reply
 * sends, "Compact" (fold older messages into a summary) and a name for a
 * chat whose file still has a generic one. All use the chat's own key with
 * the provider's fast default model.
 */
import { type AiKey, estimateTokens, runAi } from "@/lib/ai-run";
import {
  type ChatDoc,
  type ChatMessage,
  messageText,
  unfoldedMessages,
} from "@/lib/chat-doc";
import { chatCompactPrompt, chatTitlePrompt } from "@/system-prompts";

/** Newest messages a compact always leaves whole (two exchanges). */
export const KEEP_RECENT = 4;
/** Above this many tokens per reply the chat suggests compacting. */
export const COMPACT_SUGGEST_TOKENS = 8000;
/** Longest text of one message put into a summary request. */
const MAX_MESSAGE_CHARS = 6000;

/**
 * About how many tokens the next reply sends: the messages after any
 * summary (with their attached files), the summary itself, and `system`.
 */
export function replyTokens(
  doc: Pick<ChatDoc, "messages" | "memory">,
  system = "",
) {
  const messages = unfoldedMessages(doc).filter((m) => !m.error);
  const text = messages.map(messageText).join("\n");
  return estimateTokens(text + system + (doc.memory?.text ?? ""));
}

/**
 * The messages a compact would fold now: everything after the current
 * summary except the newest {@link KEEP_RECENT}. Empty when there is too
 * little to be worth it.
 */
export function foldableMessages(doc: Pick<ChatDoc, "messages" | "memory">) {
  const open = unfoldedMessages(doc);
  const fold = open.slice(0, Math.max(0, open.length - KEEP_RECENT));
  // A summary must end after a reply, never between a question and its answer.
  while (fold.length && fold[fold.length - 1].role !== "assistant") fold.pop();
  return fold.length >= 2 ? fold : [];
}

function transcript(messages: ChatMessage[]) {
  return messages
    .filter((m) => !m.error)
    .map((m) => {
      const text = messageText(m);
      const cut =
        text.length > MAX_MESSAGE_CHARS
          ? `${text.slice(0, MAX_MESSAGE_CHARS)}\n…(cut)`
          : text;
      return `${m.role === "user" ? "User" : "Assistant"}: ${cut}`;
    })
    .join("\n\n");
}

/** A summary of `fold`, merged with the chat's earlier summary if any. */
export async function summarizeMessages({
  key,
  previous,
  fold,
  signal,
}: {
  key: AiKey;
  previous?: string;
  fold: ChatMessage[];
  signal?: AbortSignal;
}) {
  const parts = [];
  if (previous?.trim())
    parts.push(`<summary-so-far>\n${previous.trim()}\n</summary-so-far>`);
  parts.push(`<conversation>\n${transcript(fold)}\n</conversation>`);
  const text = await runAi({
    key,
    system: await chatCompactPrompt(),
    turns: parts.join("\n\n"),
    signal,
  });
  return text.trim();
}

/** File base names that say nothing about the chat (`chat (2)`, `untitled`…). */
const GENERIC_NAME =
  /^(untitled|new|chat|ask|conversation|new[ _-]?chat|my[ _-]?chat)([ _-]?\d+| \(\d+\))?$/i;

export function isGenericChatName(fileName: string) {
  return GENERIC_NAME.test(fileName.replace(/\.chat$/i, "").trim());
}

/** A short name for a chat from its first question and answer. */
export async function suggestChatTitle({
  key,
  question,
  answer,
  signal,
}: {
  key: AiKey;
  question: string;
  answer: string;
  signal?: AbortSignal;
}) {
  const text = await runAi({
    key,
    system: await chatTitlePrompt(),
    turns: `Question: ${question.slice(0, 600)}\n\nAnswer (start): ${answer.slice(0, 400)}`,
    signal,
  });
  return text
    .split("\n")[0]
    .replace(/^["'“”‘’`]+|["'“”‘’`.。]+$/g, "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
