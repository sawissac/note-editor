/**
 * One small AI call for the app's built-in actions (Mermaid, prompt
 * writing, chat titles and summaries): the model picked for the key (else
 * the provider's default fast model), low temperature, the reply returned whole (and streamed through
 * `onText` for live feedback).
 *
 * Identical requests within a session are answered from memory, so
 * pressing the same button twice costs nothing; `fresh` skips that.
 */
import {
  type ChatMessage,
  type ChatProvider,
  newMessageId,
  providerInfo,
} from "@/lib/chat-doc";
import { type ChatRequest, streamChat } from "@/lib/chat-providers";

/**
 * A key picked from the workspace's `.gemini` / `.openrouter` files, with
 * the model picked for it (absent: the provider's default).
 */
export type AiKey = {
  provider: ChatProvider;
  key: string;
  name: string;
  model?: string;
};

export type AiTurn = { role: "user" | "assistant"; content: string };

export type AiCall = {
  key: AiKey;
  system: string;
  /** The conversation, oldest first; a string is one user message. */
  turns: string | readonly AiTurn[];
  /** Default 0.2: these actions want the same answer every time. */
  temperature?: number;
  /** Default: the key's picked model, else the provider's default. */
  model?: string;
  /** OpenRouter only: think this much before answering. */
  reasoning?: ChatRequest["reasoning"];
  signal?: AbortSignal;
  /** The reply so far, after each streamed chunk. */
  onText?: (text: string) => void;
  /** Skip the in-memory answer of an identical earlier call. */
  fresh?: boolean;
};

/** Answers kept for this session, newest last (a small LRU). */
const CACHE = new Map<string, string>();
const CACHE_SIZE = 40;

/** Rough token count (≈ 4 characters each), for budgets and meters. */
export function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

/** Compact "1.2k" style token label. */
export function formatTokens(tokens: number) {
  return tokens >= 1000
    ? `${(tokens / 1000).toFixed(tokens >= 10_000 ? 0 : 1)}k`
    : String(tokens);
}

export async function runAi(call: AiCall): Promise<string> {
  const turns: AiTurn[] =
    typeof call.turns === "string"
      ? [{ role: "user", content: call.turns }]
      : [...call.turns];
  const model =
    call.model ??
    (call.key.model || providerInfo(call.key.provider).defaultModel);
  const temperature = call.temperature ?? 0.2;
  const cacheKey = JSON.stringify([
    call.key.provider,
    model,
    temperature,
    call.reasoning,
    call.system,
    turns,
  ]);
  const cached = call.fresh ? undefined : CACHE.get(cacheKey);
  if (cached !== undefined) {
    CACHE.delete(cacheKey);
    CACHE.set(cacheKey, cached);
    call.onText?.(cached);
    return cached;
  }
  const messages: ChatMessage[] = turns.map((t) => ({
    id: newMessageId(),
    role: t.role,
    content: t.content,
    at: Date.now(),
  }));
  let text = "";
  await streamChat({
    provider: call.key.provider,
    apiKey: call.key.key,
    model,
    system: call.system,
    temperature,
    reasoning: call.reasoning,
    messages,
    signal: call.signal ?? new AbortController().signal,
    onDelta: (delta) => {
      text += delta;
      call.onText?.(text);
    },
  });
  if (!text.trim()) throw new Error("The model sent no text. Try again.");
  CACHE.set(cacheKey, text);
  if (CACHE.size > CACHE_SIZE) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  return text;
}
