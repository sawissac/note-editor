/**
 * "Save as Markdown" for `.chat` files: writes the conversation into a `.md`
 * note at a folder the user picked. The note links back to the chat (a
 * workspace link, kept pointing at it when the chat moves), and the chat
 * remembers the note by id (`ChatDoc.transcript`), so saving again updates
 * the same note instead of making another.
 */
import { saveOpenEditors } from "@/features/editors/pane-context";
import { type ChatDoc, chatToMarkdown, providerInfo } from "@/lib/chat-doc";
import { hrefOf } from "@/lib/note-links";
import type { AppThunk } from "@/store";
import { addFileWithContent, saveContent, validateName } from "@/store/actions";
import { fsActions, type FsNode } from "@/store/fs-slice";
import { getAncestorIds } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** `name` as a Markdown file name: trimmed, `.md` added when missing. */
export function markdownFileName(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return "";
  return /\.md$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
}

/** The chat's saved note, when it still exists as a file. */
export function linkedTranscript(
  nodes: Record<string, FsNode>,
  doc: Pick<ChatDoc, "transcript">,
): FsNode | undefined {
  const node = doc.transcript ? nodes[doc.transcript.fileId] : undefined;
  return node?.type === "file" ? node : undefined;
}

/**
 * Why `name` can't be saved in `parentId`, or null. The chat's own saved
 * note may be written over; any other file of that name may not.
 */
export function transcriptNameProblem(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  name: string,
  linked: FsNode | undefined,
) {
  const fileName = markdownFileName(name);
  if (!fileName) return "A file name is required.";
  return validateName(
    nodes,
    parentId,
    fileName,
    "file",
    linked?.parentId === parentId ? linked.id : undefined,
  );
}

/**
 * Writes `doc` as Markdown to `name` in `parentId` (null = top level).
 * Over the chat's own saved note when that is the file named; otherwise a
 * new note. Resolves to the note, or to an error message.
 */
export function saveChatTranscript({
  chatId,
  doc,
  parentId,
  name,
}: {
  chatId: string;
  doc: ChatDoc;
  parentId: string | null;
  name: string;
}): AppThunk<Promise<{ node: FsNode } | { error: string }>> {
  return async (dispatch, getState) => {
    const { nodes } = getState().fs;
    const linked = linkedTranscript(nodes, doc);
    const problem = transcriptNameProblem(nodes, parentId, name, linked);
    if (problem) return { error: problem };
    const fileName = markdownFileName(name);
    const chat = nodes[chatId];
    const markdown = chatToMarkdown(doc, {
      title: fileName.replace(/\.md$/i, ""),
      chat: chat ? { name: chat.name, href: hrefOf(nodes, chatId) } : undefined,
      attachmentHref: (a) =>
        a.fileId && nodes[a.fileId] ? hrefOf(nodes, a.fileId) : undefined,
      providerLabel: providerInfo(doc.provider).label,
      savedAt: Date.now(),
    });
    const replace =
      linked &&
      linked.parentId === parentId &&
      linked.name.toLowerCase() === fileName.toLowerCase()
        ? linked
        : undefined;
    let node: FsNode;
    try {
      if (replace) {
        // An open editor flushes first, then re-reads the new text; the
        // version history keeps what was there.
        await saveOpenEditors([replace.id]);
        await dispatch(saveContent(replace.id, markdown));
        dispatch(uiActions.contentReplaced([replace.id]));
        node = replace;
      } else {
        node = await dispatch(
          addFileWithContent(fileName, parentId, markdown, { open: false }),
        );
      }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
    // Show where it went in the explorer.
    if (parentId) {
      const all = getState().fs.nodes;
      for (const id of [...getAncestorIds(all, parentId), parentId]) {
        dispatch(fsActions.expandedSet({ id, open: true }));
      }
    }
    return { node };
  };
}
