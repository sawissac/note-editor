/**
 * `agent.md` — a Markdown file of the user's own agent rules. Any file with
 * exactly this name (case-insensitive, in any folder) is an agent file; a
 * `.chat` picks one in its setup popover and every reply follows it.
 *
 * It stays an ordinary Markdown note (it opens in the Markdown editor). What
 * makes it special is only how the chat sends it: under Bento's own rules,
 * fenced, capped in length, and framed so it can shape the answers but never
 * replace the app's rules (see `chatSystemPrompt` in `@/system-prompts`).
 */

export const AGENT_FILE_NAME = "agent.md";

/** Whether `name` is an agent file: `agent.md`, any case. */
export function isAgentFileName(name: string) {
  return name.trim().toLowerCase() === AGENT_FILE_NAME;
}

/**
 * The most of an agent file sent with a reply. Longer rules are cut here
 * (and the AI is told so), so one huge file cannot crowd out the chat.
 */
export const AGENT_MAX_CHARS = 8000;

/**
 * The agent text as sent: trimmed, capped at {@link AGENT_MAX_CHARS}, with
 * any `<agent-rules>` tag the user typed taken out, so the rules can never
 * close the fence they are sent in. `truncated` says whether it was cut.
 */
export function agentRulesText(text: string): {
  text: string;
  truncated: boolean;
} {
  const clean = text.replace(/<\/?\s*agent-rules\b[^>]*>/gi, "").trim();
  if (clean.length <= AGENT_MAX_CHARS) return { text: clean, truncated: false };
  return { text: clean.slice(0, AGENT_MAX_CHARS).trimEnd(), truncated: true };
}

/** Starter content of a new `agent.md`. */
export const AGENT_STARTER = `# Agent rules

A chat follows these rules once you pick this file in its setup (the Provider · model button → Agent). Write plain instructions and change them any time: the next reply uses the new text.

Bento's own rules always come first: file formats, math and diagram formats, and what the AI can and cannot do. These rules shape the rest: role, tone, focus and the style of answers.

## Role
- You help me with my notes and projects.

## Style
- Keep answers short and clear.
- Use bullet lists for steps.

## Always
- Ask one question when my request is unclear.

## Never
- Pad answers with greetings or summaries of what I said.
`;
