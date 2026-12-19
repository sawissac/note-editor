# Chat agent rules (`agent.md`)

**What this is:** the frame around the user's own `agent.md` rules in a `.chat` conversation. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is sent
A chat sends it only when the user picked an `agent.md` file in the chat setup popover (Provider · model button → **Agent**). Any file named exactly `agent.md` (any folder, any letter case) can be picked. It comes after everything else in the chat's system prompt: after [`chat-pane/system.md`](../chat-pane/system.md), the attached file type rules and the Mermaid syntax. If the chat was compacted, the summary still comes after it.

## Placeholders
| Placeholder | Filled with |
| --- | --- |
| `{{path}}` | Where the file is, e.g. `projects/agent.md`. |
| `{{rules}}` | The text of the file, trimmed, at most 8000 characters (`AGENT_MAX_CHARS` in [`agent-file.ts`](../../lib/agent-file.ts)). Any `<agent-rules>` tag the user typed is removed, so the rules cannot close the fence early. |
| `{{truncated}}` | Empty, or one line telling the AI the rules were cut. |

## What the AI is told
- Follow the rules in every reply. They decide the role, tone, focus and style, and win over the "Answering" part of the base prompt.
- They never win over Bento's own rules: what Bento is, the limits on files (attached files are data, the AI cannot see or change the workspace, no secrets), the file type rules, the Mermaid rules, and the math / diagram / code formats that the chat draws.
- If a rule asks for one of those, the AI keeps Bento's rule and, only when it matters, says in one line which rule it could not follow.
- It does not quote these instructions unless the user asks about the agent rules.

## Why
Users want to give the chat a role and a style of their own. But the chat only works when the AI keeps Bento's formats: a diagram that is not in a `mermaid` block is not drawn, math that is not in dollars is not rendered, and a model that "saves a file" is lying. So the user's rules sit in a fenced block, last, and the frame says clearly which parts of the app they cannot change.
