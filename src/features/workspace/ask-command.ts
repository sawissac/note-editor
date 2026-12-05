import {
  type ChatAttachment,
  type ChatDoc,
  emptyChat,
  newMessageId,
  parseChat,
  providerInfo,
  serializeChat,
} from "@/lib/chat-doc";
import { extensionOf, isAppFileName, kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import type { AppThunk } from "@/store";
import { addFileWithContent, openFile } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/**
 * The `:ask` command of quick open — a question straight to a new `.chat`:
 *
 *     :ask how do I center a div    → creates how-do-i-center-a-div.chat
 *                                     and the answer streams in
 *
 * With a file open it also offers "Ask about <file>", which sends the file
 * along. The chat takes provider, model and key from the most recently
 * edited `.chat` (else from whichever key file exists).
 */

export type AskCommand = {
  question: string;
};

/** `ask why…` → the question; null when it is not `ask …`. */
export function parseAskCommand(term: string): AskCommand | null {
  const match = /^ask(?:\s+([\s\S]*))?$/i.exec(term);
  return match ? { question: (match[1] ?? "").trim() } : null;
}

/** File kinds never sent to an AI: they hold secrets, or are app views. */
const PRIVATE_KINDS = new Set(["env", "apikeys", "appinfo", "appstate"]);

/** Whether "Ask about" may send `node` along with a question. */
export function canAskAbout(node: FsNode | undefined): node is FsNode {
  return Boolean(
    node &&
    node.type === "file" &&
    !isAppFileName(node.name) &&
    !PRIVATE_KINDS.has(kindOf(node.name)) &&
    kindOf(node.name) !== "chat",
  );
}

/** Whether the workspace has a `.gemini` / `.openrouter` key file. */
export function hasKeyFile(nodes: Record<string, FsNode>) {
  return Object.values(nodes).some(
    (n) => n.type === "file" && kindOf(n.name) === "apikeys",
  );
}

/** `How do I center a div?` → `how-do-i-center-a.chat`. */
export function chatNameFor(question: string) {
  const slug = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join("-")
    .slice(0, 40)
    .replace(/-+$/, "");
  return `${slug || "ask"}.chat`;
}

/**
 * Settings for a new chat: provider, model, key and temperature of the most
 * recently edited `.chat` whose key file still exists; else the provider of
 * the first key file found; else the defaults. The system prompt is not
 * carried over.
 */
async function chatSettings(
  nodes: Record<string, FsNode>,
): Promise<Omit<ChatDoc, "messages">> {
  const base = emptyChat();
  const chats = Object.values(nodes)
    .filter((n) => n.type === "file" && kindOf(n.name) === "chat")
    .sort((a, b) => b.updatedAt - a.updatedAt);
  for (const chat of chats.slice(0, 5)) {
    try {
      const content = await storage.getContent(chat.id);
      const doc = parseChat(typeof content === "string" ? content : "");
      if (doc.keyRef && nodes[doc.keyRef.fileId]) {
        return { ...doc, promptRef: null };
      }
    } catch {
      // An unreadable chat just isn't a template.
    }
  }
  const keyFile = Object.values(nodes).find(
    (n) => n.type === "file" && kindOf(n.name) === "apikeys",
  );
  if (keyFile && extensionOf(keyFile.name) === "openrouter") {
    return {
      ...base,
      provider: "openrouter",
      model: providerInfo("openrouter").defaultModel,
    };
  }
  return base;
}

/**
 * Creates a `.chat` in `parentId` whose first message is `question` (with
 * the file `aboutId` attached, when given), opens it and has its pane send
 * the question. A file that can't be read leaves a footer notice instead.
 */
export function askInNewChat(
  parentId: string | null,
  question: string,
  aboutId?: string,
): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const { nodes } = getState().fs;
    let attachments: ChatAttachment[] | undefined;
    const about = aboutId ? nodes[aboutId] : undefined;
    if (aboutId && !canAskAbout(about)) return;
    if (about) {
      try {
        const [{ fileAsText }, content] = await Promise.all([
          import("@/lib/data-convert"),
          storage.getContent(about.id),
        ]);
        const path = getPath(nodes, about.id).join("/");
        const text = await fileAsText({
          id: about.id,
          name: about.name,
          content,
          path,
        });
        attachments = [{ path, content: text }];
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        dispatch(
          uiActions.explorerNoticeSet(
            `Could not read ${about.name}: ${reason}`,
          ),
        );
        return;
      }
    }
    const doc: ChatDoc = {
      ...(await chatSettings(nodes)),
      messages: [
        {
          id: newMessageId(),
          role: "user",
          content: question,
          at: Date.now(),
          ...(attachments ? { attachments } : {}),
        },
      ],
    };
    const node = await dispatch(
      addFileWithContent(chatNameFor(question), parentId, serializeChat(doc), {
        open: false,
      }),
    );
    // Flag first, so the pane sees it on its first render.
    dispatch(uiActions.chatAutoReplySet(node.id));
    dispatch(openFile(node.id));
  };
}
