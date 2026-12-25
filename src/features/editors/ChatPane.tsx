import "@/styles/chat-pane.css";
import {
  IconAdjustmentsAlt,
  IconArrowUp,
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDeviceFloppy,
  IconFileText,
  IconKey,
  IconLanguage,
  IconMarkdown,
  IconPlayerStopFilled,
  IconPrompt,
  IconArrowBackUp,
  IconFold,
  IconPencil,
  IconRefresh,
  IconScript,
  IconSparkles,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence } from "motion/react";
import * as React from "react";
import { flushSync } from "react-dom";

import { ShimmerText } from "@/components/craft/shimmer-text";
import { parseApiKeys } from "@/lib/api-keys";
import {
  type ChatAttachment,
  type ChatDoc,
  type ChatMessage,
  type ChatMessagePrompt,
  type ChatProvider,
  emptyChat,
  newMessageId,
  parseChat,
  promptedText,
  providerInfo,
  serializeChat,
  unfoldedMessages,
} from "@/lib/chat-doc";
import { formatTokens } from "@/lib/ai-run";
import {
  COMPACT_SUGGEST_TOKENS,
  foldableMessages,
  isGenericChatName,
  replyTokens,
  suggestChatTitle,
  summarizeMessages,
} from "@/lib/chat-ai";
import { listModels, streamChat } from "@/lib/chat-providers";
import { ChatArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import * as ui from "@/lib/ui-styles";
import { extensionOf, kindOf } from "@/lib/file-types";
import { kindDef } from "@/lib/kind-registry";
import {
  isPrompterFile,
  type PromptSources,
  resolvePromptOrAll,
} from "@/lib/prompt-import";
import { storage } from "@/lib/storage";
import { useCoarsePointer } from "@/lib/use-media-query";
import {
  createAtPath,
  openFile,
  renameNode,
  saveContent,
} from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { chatSystemPrompt } from "@/system-prompts";
import { uiActions } from "@/store/ui-slice";
import { getPath } from "@/store/selectors";
import {
  ChatComposer,
  type ChatComposerHandle,
  type MentionFile,
} from "@/features/editors/ChatComposer";
import { ChatContext } from "@/features/editors/ChatContext";
import { ChatMarkdown } from "@/features/editors/ChatMarkdown";
import { ChatSetup } from "@/features/editors/ChatPickers";
import { useAgentFiles } from "@/features/editors/use-agent-files";
import { ChatSaveDialog } from "@/features/editors/ChatSaveDialog";
import { linkedTranscript } from "@/features/editors/chat-save";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { PromptChips, PromptEditor } from "@/features/editors/PromptPicker";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { MicButton } from "@/features/editors/MicButton";
import {
  readPromptSources,
  usePromptSources,
} from "@/features/editors/use-prompt-sources";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import {
  REWRITE_RETRIES,
  useVoiceInput,
} from "@/features/editors/use-voice-input";
import { VoiceInput } from "@/features/editors/VoiceInput";
import {
  type PromptChoice,
  useFileEntries,
  usePromptLibrary,
} from "@/features/editors/use-prompts";

/**
 * Debugging on-device dictation: no voice line over the message box while
 * dictating, and Whisper's own words (before the AI rewrite) under it.
 * Set to false to bring the voice line back.
 */
const DEBUG_HIDE_VOICE_LINE = false;

/** One entry of a `.gemini` / `.openrouter` file in the workspace. */
type KeyOption = {
  fileId: string;
  /** Workspace path of the key file, for the picker. */
  path: string;
  name: string;
  key: string;
};

/** No bytes for this long while waiting for a reply → give up. */
const IDLE_TIMEOUT_MS = 180_000;

const isMac = navigator.platform.toLowerCase().includes("mac");

/** Longest file text sent per reference, so one huge file can't blow the context. */
const MAX_ATTACHMENT_CHARS = 200_000;

function unescapeMentionText(text: string) {
  return text.replace(/\\([\\`*_{}[\]()#+\-.!|~<>])/g, "$1");
}

function referencesFile(text: string, path: string) {
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)@${escaped}(?=\\s|$)`).test(text);
}

/** Text based workspace files a chat can read, by path. */
function useMentionFiles(): MentionFile[] {
  const nodes = useAppSelector((s) => s.fs.nodes);
  return React.useMemo(
    () =>
      Object.values(nodes)
        .filter(
          (n) =>
            n.type === "file" &&
            !kindDef(kindOf(n.name)).binary &&
            !["appinfo", "appstate", "keymap", "apikeys", "env"].includes(
              kindOf(n.name),
            ),
        )
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join("/") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );
}

/** By file id, the one prompt of a `.prompter` file to send. */
type PromptParts = Readonly<Record<string, string | undefined>>;

/**
 * The files a message references: every `@path` of a known text file.
 * Markdown escapes (`my\_file.md`) are undone first.
 */
function referencedFiles(text: string, files: MentionFile[]) {
  const plain = unescapeMentionText(text);
  return files.filter((f) => referencesFile(plain, f.path));
}

const capped = (content: string) =>
  content.length > MAX_ATTACHMENT_CHARS
    ? `${content.slice(0, MAX_ATTACHMENT_CHARS)}\n…(truncated)`
    : content;

/**
 * Reads `files` now, for a message being sent. A `.prompter` file gives the
 * prompt it makes (or the one picked in `parts`), prompts it imports
 * included; one without any text yet is left out, and one that can't be
 * read goes as a plain file.
 */
async function readAttachments(
  files: readonly MentionFile[],
  workspace: readonly MentionFile[],
  parts: PromptParts,
): Promise<ChatAttachment[]> {
  const sources: PromptSources = files.some((f) => isPrompterFile(f.path))
    ? await readPromptSources(workspace)
    : new Map();
  const read = await Promise.all(
    files.map(async (file): Promise<ChatAttachment | null> => {
      if (isPrompterFile(file.path)) {
        const part = parts[file.id];
        const { text, problem, label } = resolvePromptOrAll(
          {
            fileId: file.id,
            path: file.path,
            ...(part !== undefined && { part }),
          },
          sources,
        );
        if (text) {
          const one = part !== undefined && label && !label.startsWith("All ");
          return {
            path: one ? `${file.path} (${label})` : file.path,
            fileId: file.id,
            content: capped(text),
            prompt: true,
          };
        }
        if (problem === "empty") return null;
      }
      return readTextAttachment(file);
    }),
  );
  return read.filter((attachment) => attachment !== null);
}

async function readTextAttachment(file: MentionFile): Promise<ChatAttachment> {
  const value = await storage.getContent(file.id).catch(() => null);
  return {
    path: file.path,
    fileId: file.id,
    content: capped(typeof value === "string" ? value : ""),
  };
}

/** Keys for `provider` found in the workspace's key files. */
function useKeyOptions(provider: ChatProvider) {
  const extension = providerInfo(provider).extension;
  const isKeyFile = React.useCallback(
    (name: string) =>
      kindOf(name) === "apikeys" && extensionOf(name) === extension,
    [extension],
  );
  const { entries, files } = useFileEntries(isKeyFile, readKeys);
  return { options: entries as KeyOption[] | null, keyFiles: files };
}

function readKeys(text: string) {
  return parseApiKeys(text).entries.filter((e) => e.key.trim());
}

/**
 * `.chat` files: a conversation with Gemini or OpenRouter. The key comes from
 * a `.gemini` / `.openrouter` file in the workspace (only a reference to it is
 * saved here); replies stream in and render as Markdown. Requests go straight
 * from the browser to the provider.
 */
export default function ChatPane({
  id,
  name,
  content,
  isDark,
  autoFocus,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const initial = React.useMemo(() => {
    try {
      return {
        doc: parseChat(typeof content === "string" ? content : ""),
        error: null as string | null,
      };
    } catch (error) {
      return { doc: emptyChat(), error: (error as Error).message };
    }
    // Mounted per file — `content` only seeds state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [doc, setDoc] = React.useState<ChatDoc>(initial.doc);
  const [parseError, setParseError] = React.useState(initial.error);
  const [draft, setDraft] = React.useState("");
  const [draftContextIds, setDraftContextIds] = React.useState<string[]>([]);
  const [streamingId, setStreamingId] = React.useState<string | null>(null);
  const [models, setModels] = React.useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = React.useState(false);
  const composerRef = React.useRef<ChatComposerHandle>(null);
  const [showTools, setShowTools] = React.useState(readShowTools);
  const [focusOnMount] = React.useState(autoFocus);
  const abortRef = React.useRef<AbortController | null>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const stickRef = React.useRef(true);
  const docRef = React.useRef(doc);
  docRef.current = doc;

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => {
    if (!parseError) dispatch(saveContent(id, serializeChat(docRef.current)));
  });
  const update = React.useCallback(
    (fn: (d: ChatDoc) => ChatDoc) => {
      const next = fn(docRef.current);
      docRef.current = next;
      setDoc(next);
      setParseError(null);
      save(serializeChat(next));
    },
    [save],
  );

  // Abort a reply still streaming when the pane goes away.
  React.useEffect(() => () => abortRef.current?.abort(), []);

  const { options, keyFiles } = useKeyOptions(doc.provider);
  const promptLibrary = usePromptLibrary();
  // The chat's agent rules: the picked `agent.md`, while it still exists.
  const agentFiles = useAgentFiles();
  const agent = doc.agentRef
    ? agentFiles.agents?.find((a) => a.fileId === doc.agentRef!.fileId)
    : undefined;
  // Read at send time, like `docRef`, so a reply uses the latest rules.
  const agentRef = React.useRef(agent);
  agentRef.current = agent;
  const prompts = promptLibrary.prompts;
  // Prompt form above the message box: `undefined` closed, `null` a new
  // prompt, else the one being edited.
  const [editingPrompt, setEditingPrompt] = React.useState<
    PromptChoice | null | undefined
  >();
  const mentionFiles = useMentionFiles();
  const mentionedFiles = React.useMemo(() => {
    const plain = unescapeMentionText(draft);
    const ids = new Set(draftContextIds);
    return mentionFiles.filter(
      (file) => ids.has(file.id) || referencesFile(plain, file.path),
    );
  }, [draft, draftContextIds, mentionFiles]);
  // Which prompt of a referenced `.prompter` file to send; missing: all.
  const [promptParts, setPromptParts] = React.useState<PromptParts>({});
  const promptSources = usePromptSources();
  // A prompt file says something by itself: it can go without a message.
  const hasPromptFile = React.useMemo(
    () =>
      promptSources !== null &&
      mentionedFiles.some(
        ({ id: fileId, path }) =>
          isPrompterFile(path) &&
          resolvePromptOrAll(
            { fileId, path, part: promptParts[fileId] },
            promptSources,
          ).text !== "",
      ),
    [mentionedFiles, promptParts, promptSources],
  );
  // Selections other editors sent here with "Ask AI", waiting to go along.
  const allReferences = useAppSelector((s) => s.ui.chatReferences);
  const references = React.useMemo(
    () => allReferences.filter((r) => r.chatId === id),
    [allReferences, id],
  );
  const selected = doc.keyRef
    ? options?.find(
        (o) => o.fileId === doc.keyRef!.fileId && o.name === doc.keyRef!.name,
      )
    : undefined;
  // Only offered with a key: it runs on the chat's own provider.
  /** Send was pressed while dictating: send once the words are in. */
  const sendAfterDictationRef = React.useRef(false);
  const voice = useVoiceInput({
    provider: doc.provider,
    apiKey: selected?.key,
    getContext: () => ({ messages: docRef.current.messages, draft }),
    onText: (text, needsCheck) => {
      const autoSend = sendAfterDictationRef.current;
      sendAfterDictationRef.current = false;
      // A failed rewrite waits in the box to be checked, even after Send.
      if (autoSend && !needsCheck) sendDictation(text);
      else fillDictation(text);
    },
  });
  // Pick the first key when none is chosen (or the chosen one is gone).
  React.useEffect(() => {
    if (!options?.length || selected) return;
    const first = options[0];
    update((d) => ({
      ...d,
      keyRef: { fileId: first.fileId, name: first.name },
    }));
  }, [options, selected, update]);

  // Model suggestions for the chosen key.
  const apiKey = selected?.key;
  React.useEffect(() => {
    setModels([]);
    if (!apiKey && doc.provider === "gemini") return;
    const controller = new AbortController();
    setModelsLoading(true);
    listModels(doc.provider, apiKey ?? "", controller.signal)
      .then(setModels)
      .catch(() => {
        // Suggestions only — typing a model id still works.
      })
      .finally(() => {
        if (!controller.signal.aborted) setModelsLoading(false);
      });
    return () => controller.abort();
  }, [doc.provider, apiKey]);

  // Follow the reply as it streams, unless the reader scrolled up.
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [doc.messages]);

  const run = async (history: ChatMessage[]) => {
    if (!selected) return;
    const reply: ChatMessage = {
      id: newMessageId(),
      role: "assistant",
      content: "",
      at: Date.now(),
      model: docRef.current.model,
    };
    const patchReply = (fn: (m: ChatMessage) => ChatMessage) =>
      update((d) => ({
        ...d,
        messages: d.messages.map((m) => (m.id === reply.id ? fn(m) : m)),
      }));
    update((d) => ({ ...d, messages: [...history, reply] }));
    stickRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setStreamingId(reply.id);
    // Thinking models can be silent for a while before the first word, but
    // not forever: abort when nothing arrives for IDLE_TIMEOUT_MS.
    let timedOut = false;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(idle);
      idle = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, IDLE_TIMEOUT_MS);
    };
    arm();
    // Messages folded into the summary are sent as the summary only.
    const memory = docRef.current.memory;
    const sent = unfoldedMessages({ messages: history, memory });
    try {
      const system = await chatSystemPrompt(
        agentRef.current,
        sent.flatMap((m) => m.attachments ?? []),
        sent,
      );
      await streamChat({
        provider: docRef.current.provider,
        apiKey: selected.key,
        model: docRef.current.model.trim(),
        system:
          memory && sent !== history
            ? `${system}\n\n# Earlier in this conversation\nA summary of the older messages, which you no longer see in full:\n\n${memory.text}`
            : system,
        temperature: docRef.current.temperature,
        messages: sent,
        signal: controller.signal,
        onDelta: (text) => {
          arm();
          patchReply((m) => ({ ...m, content: m.content + text }));
        },
      });
      const done = docRef.current.messages.find((m) => m.id === reply.id);
      if (done && !done.content.trim()) {
        patchReply((m) => ({
          ...m,
          error: true,
          content:
            "The model finished without sending any text. Try again or pick another model.",
        }));
      } else if (done) {
        void offerTitle();
      }
    } catch (error) {
      if (timedOut) {
        patchReply((m) => ({
          ...m,
          error: true,
          content:
            (m.content ? `${m.content}\n\n` : "") +
            `No response for ${IDLE_TIMEOUT_MS / 60_000} minutes — stopped waiting.`,
        }));
      } else if (controller.signal.aborted) {
        // Stopped by the user: keep what arrived, drop an empty reply.
        const current = docRef.current.messages.find((m) => m.id === reply.id);
        if (current && !current.content) {
          update((d) => ({
            ...d,
            messages: d.messages.filter((m) => m.id !== reply.id),
          }));
        }
      } else {
        patchReply((m) => ({
          ...m,
          error: true,
          content:
            (m.content ? `${m.content}\n\n` : "") +
            (error instanceof Error ? error.message : String(error)),
        }));
      }
    } finally {
      clearTimeout(idle);
      if (abortRef.current === controller) abortRef.current = null;
      setStreamingId(null);
    }
  };

  const canSend = Boolean(selected && doc.model.trim() && !streamingId);
  const aiKey = selected
    ? { provider: doc.provider, key: selected.key, name: selected.name }
    : null;

  // ── Name suggestion: a generic file name gets a proposal after the
  //    first reply; nothing is renamed until the user says so.
  const [title, setTitle] = React.useState<{
    name: string;
    error?: string;
  } | null>(null);
  const titleAsked = React.useRef(false);
  const nameRef = React.useRef(name);
  nameRef.current = name;
  const offerTitle = async () => {
    const answered = docRef.current.messages.filter((m) => !m.error);
    if (
      titleAsked.current ||
      !aiKey ||
      answered.length !== 2 ||
      !isGenericChatName(nameRef.current)
    )
      return;
    titleAsked.current = true;
    try {
      const suggestion = await suggestChatTitle({
        key: aiKey,
        question: promptedText(answered[0]),
        answer: answered[1].content,
      });
      if (suggestion) setTitle({ name: suggestion });
    } catch {
      // Only a suggestion: say nothing when it fails.
    }
  };
  const acceptTitle = () => {
    if (!title) return;
    const problem = dispatch(renameNode(id, `${title.name}.chat`));
    if (problem) setTitle({ ...title, error: problem });
    else setTitle(null);
  };

  // ── Compact: fold older messages into a summary the model gets instead.
  const [compacting, setCompacting] = React.useState(false);
  const [compactError, setCompactError] = React.useState<string | null>(null);
  const [showMemory, setShowMemory] = React.useState(false);
  const compactAbort = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => compactAbort.current?.abort(), []);
  const foldable = foldableMessages(doc);
  const sendTokens = React.useMemo(
    () => replyTokens(doc, agent?.text ?? ""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc.messages, doc.memory, agent?.text],
  );
  const compact = async () => {
    if (!aiKey || compacting || streamingId || !foldable.length) return;
    const controller = new AbortController();
    compactAbort.current = controller;
    setCompacting(true);
    setCompactError(null);
    try {
      const before = replyTokens(docRef.current);
      const text = await summarizeMessages({
        key: aiKey,
        previous: docRef.current.memory?.text,
        fold: foldable,
        signal: controller.signal,
      });
      const through = foldable[foldable.length - 1].id;
      update((d) => {
        const next = {
          ...d,
          memory: { text, through, foldedTokens: 0, at: Date.now() },
        };
        const after = replyTokens(next);
        return {
          ...next,
          memory: { ...next.memory, foldedTokens: Math.max(0, before - after) },
        };
      });
    } catch (error) {
      if (!controller.signal.aborted)
        setCompactError(error instanceof Error ? error.message : String(error));
    } finally {
      setCompacting(false);
      compactAbort.current = null;
    }
  };
  const undoCompact = () => {
    setShowMemory(false);
    update((d) => {
      const { memory: _memory, ...rest } = d;
      return rest;
    });
  };
  const memoryIndex = doc.memory
    ? doc.messages.findIndex((m) => m.id === doc.memory!.through)
    : -1;
  const coarse = useCoarsePointer();
  /** Files for a message are being read, before it shows in the chat. */
  const sendingRef = React.useRef(false);

  /**
   * Sends `raw` as the next user message, with any pending references. A
   * saved `prompt` goes to the model before `raw` but is shown by name only.
   * With a prompt file referenced, `raw` may be empty.
   */
  const sendText = async (raw: string, prompt?: ChatMessagePrompt) => {
    const text = trimMessage(raw);
    if (
      (!text && !prompt?.text.trim() && !hasPromptFile) ||
      sendingRef.current ||
      streamingId ||
      !selected ||
      !docRef.current.model.trim()
    )
      return;
    const typedFiles = referencedFiles(text, mentionFiles);
    const files = mentionFiles.filter(
      (file) => draftContextIds.includes(file.id) || typedFiles.includes(file),
    );
    // Reading the files takes a moment: a second press must not send twice.
    sendingRef.current = true;
    let read: ChatAttachment[];
    try {
      read = await readAttachments(files, mentionFiles, promptParts);
    } finally {
      sendingRef.current = false;
    }
    // Emptied since the button was pressed: nothing to send after all.
    if (!text && !prompt?.text.trim() && !read.some((a) => a.prompt)) return;
    const attachments = [
      ...references.map((r) => ({
        path: r.path,
        ...(r.fileId ? { fileId: r.fileId } : {}),
        content: r.content,
      })),
      ...read,
    ].filter(
      (attachment, index, all) =>
        !attachment.fileId ||
        all.findIndex(
          (candidate) =>
            candidate.fileId === attachment.fileId &&
            candidate.path === attachment.path,
        ) === index,
    );
    if (references.length) dispatch(uiActions.chatReferencesCleared(id));
    setDraftContextIds([]);
    setPromptParts({});
    void run([
      ...docRef.current.messages,
      {
        id: newMessageId(),
        role: "user",
        content: text,
        at: Date.now(),
        ...(attachments.length ? { attachments } : {}),
        ...(prompt?.text.trim() ? { prompt } : {}),
      },
    ]);
  };

  const send = () => {
    if ((!draft.trim() && !hasPromptFile) || !canSend || sendingRef.current)
      return;
    const text = draft;
    setDraft("");
    composerRef.current?.clear();
    void sendText(text);
  };

  /**
   * Dictated text is in, stopped with the microphone: it goes after whatever
   * is typed in the message box and waits there to be checked and sent.
   */
  const fillDictation = (spoken: string) => {
    composerRef.current?.appendText(spoken);
  };

  /**
   * Send was pressed while dictating: the dictated text goes after whatever
   * is typed in the message box and is sent at once.
   */
  const sendDictation = (spoken: string) => {
    if (!canSend) {
      fillDictation(spoken);
      return;
    }
    const typed = draft.trim();
    setDraft("");
    composerRef.current?.clear();
    void sendText(typed ? `${typed}\n\n${spoken}` : spoken);
  };

  /** The microphone toggle: starts a dictation, or stops it to transcribe. */
  const toggleDictation = () => {
    if (voice.status === "recording") {
      voice.finish();
      return;
    }
    sendAfterDictationRef.current = false;
    void voice.start();
  };

  /** Throws the running dictation away and gives the box its focus back. */
  const cancelDictation = () => {
    sendAfterDictationRef.current = false;
    flushSync(voice.cancel);
    composerRef.current?.focus();
  };

  /**
   * A prompt chip was pressed: the model gets its text followed by whatever
   * is typed in the message box (then cleared). The chat shows only what
   * was typed, with the saved prompt by name. A built-in question (no
   * `name`) is itself the message.
   */
  const sendPrompt = (promptText: string, name?: string) => {
    if (!canSend) return;
    const typed = draft;
    if (typed.trim()) {
      setDraft("");
      composerRef.current?.clear();
    }
    if (name === undefined) {
      void sendText(
        typed.trim() ? `${promptText.trim()}\n\n${typed}` : promptText,
      );
      return;
    }
    void sendText(typed, { name, text: promptText });
  };

  /** Removes a prompt from its `.prompt` file. */
  const deletePrompt = async (p: PromptChoice) => {
    await promptLibrary.remove(p);
  };

  /** Asks again for the last reply (or answers a trailing question). */
  const regenerate = () => {
    if (streamingId) return;
    const messages = [...docRef.current.messages];
    while (
      messages.length &&
      messages[messages.length - 1].role === "assistant"
    ) {
      messages.pop();
    }
    if (messages.length) void run(messages);
  };

  // A chat made by `:ask` answers its question once a key is picked. With
  // no key the question waits; its "Get a reply" button sends it later.
  const autoReply = useAppSelector((s) => s.ui.chatAutoReplyId === id);
  React.useEffect(() => {
    if (!autoReply || options === null) return;
    // Keys found but none chosen yet: the effect above picks the first.
    if (options.length && !selected) return;
    dispatch(uiActions.chatAutoReplySet(null));
    const tail = docRef.current.messages.at(-1);
    if (selected && tail?.role === "user") regenerate();
    // Runs once per flag; `regenerate` reads the latest doc through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoReply, options, selected]);

  const setProvider = (provider: ChatProvider) =>
    update((d) => ({
      ...d,
      provider,
      keyRef: null,
      model: providerInfo(provider).defaultModel,
    }));

  const last = doc.messages[doc.messages.length - 1];
  const keyFileName = `keys.${providerInfo(doc.provider).extension}`;
  const openKeys = () => {
    const existing = keyFiles[0];
    if (existing) dispatch(openFile(existing.id));
    else dispatch(createAtPath(null, keyFileName, "file"));
  };
  const noKeys = options !== null && !options.length;

  // ── Save as Markdown: the note it was saved to, if it still exists.
  const [saveOpen, setSaveOpen] = React.useState(false);
  const transcript = useAppSelector((s) => linkedTranscript(s.fs.nodes, doc));
  const transcriptPath = useAppSelector((s) =>
    transcript ? getPath(s.fs.nodes, transcript.id).join("/") : "",
  );

  return (
    <>
      <FileBarSlot>
        <ChatSetup
          provider={doc.provider}
          keys={options}
          keyValue={selected}
          model={doc.model}
          models={models}
          modelsLoading={modelsLoading}
          agents={agentFiles.agents}
          agentId={agent?.fileId}
          temperature={doc.temperature}
          busy={Boolean(streamingId)}
          onProvider={setProvider}
          onKey={(o) =>
            update((d) => ({
              ...d,
              keyRef: { fileId: o.fileId, name: o.name },
            }))
          }
          onManageKeys={openKeys}
          onModel={(model) => update((d) => ({ ...d, model }))}
          onAgent={(fileId) =>
            update((d) => ({ ...d, agentRef: fileId ? { fileId } : null }))
          }
          onOpenAgent={(fileId) => dispatch(openFile(fileId))}
          onNewAgent={() =>
            void agentFiles
              .create()
              .then((fileId) => update((d) => ({ ...d, agentRef: { fileId } })))
          }
          onTemperature={(temperature) =>
            update((d) => ({ ...d, temperature }))
          }
        />
        {transcript ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(ui.paneToolbarBtn, "w-7 px-0")}
            aria-label={`Open saved note ${transcriptPath}`}
            title={`Open saved note: ${transcriptPath}`}
            data-testid="chat-pane-transcript-button"
            onClick={() => dispatch(openFile(transcript.id))}
          >
            <IconMarkdown aria-hidden className="pane-icon" />
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(ui.paneToolbarBtn, "w-7 px-0")}
          aria-label="Save conversation as Markdown"
          title={
            transcript
              ? `Save conversation (last saved to ${transcriptPath})`
              : "Save conversation as Markdown"
          }
          data-testid="chat-pane-save-button"
          disabled={!doc.messages.length || Boolean(streamingId)}
          onClick={() => setSaveOpen(true)}
        >
          <IconDeviceFloppy aria-hidden className="pane-icon" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(ui.paneToolbarBtn, "hover:text-app-error w-7 px-0")}
          aria-label="Clear conversation"
          data-testid="chat-pane-clear-button"
          disabled={!doc.messages.length || Boolean(streamingId)}
          onClick={() =>
            update((d) => {
              const { memory: _memory, ...rest } = d;
              return { ...rest, messages: [] };
            })
          }
        >
          <IconTrash aria-hidden className="pane-icon" />
        </Button>
      </FileBarSlot>

      <ChatSaveDialog
        open={saveOpen}
        chatId={id}
        chatName={name}
        doc={doc}
        onClose={() => setSaveOpen(false)}
        onSaved={(note) => {
          setSaveOpen(false);
          update((d) => ({
            ...d,
            transcript: { fileId: note.id, at: Date.now() },
          }));
        }}
      />

      <div className="chat-pane" data-testid="chat-pane">
        <div
          ref={listRef}
          className="chat-pane__scroll"
          onScroll={(e) => {
            const el = e.currentTarget;
            stickRef.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
        >
          <div
            className="chat-pane__messages"
            data-testid="chat-pane-message-list"
          >
            {parseError ? (
              <p
                className="chat-pane__notice chat-pane__notice--error"
                role="alert"
                data-testid="chat-pane-parse-error-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                This file is not a valid chat ({parseError}). Sending a message
                replaces it.
              </p>
            ) : null}

            {!noKeys && !doc.messages.length ? (
              <div
                className="chat-pane__empty"
                data-testid="chat-pane-empty-message"
              >
                <EmptyState
                  art={<ChatArt />}
                  title={`Ask ${providerInfo(doc.provider).label} anything`}
                  tips={
                    coarse
                      ? [{ icon: IconFileText, label: "Saved in this file" }]
                      : [
                          { keys: "⌘/Ctrl ↵", label: "Send" },
                          { keys: "↵", label: "New line" },
                          { icon: IconFileText, label: "Saved in this file" },
                        ]
                  }
                >
                  Talking to {doc.model || "the model you pick"}. The whole
                  conversation is saved in this file, so you can close it and
                  pick up later — your API key stays in its own key file.
                </EmptyState>
              </div>
            ) : null}

            {doc.messages.map((message, index) => (
              <React.Fragment key={message.id}>
                <MessageRow
                  folded={index <= memoryIndex}
                  message={message}
                  sources={
                    message.role === "assistant"
                      ? ([...doc.messages.slice(0, index)]
                          .reverse()
                          .find((m) => m.role === "user")?.attachments ?? [])
                      : []
                  }
                  onOpenSource={(attachment) => {
                    const sourceId =
                      attachment.fileId ??
                      mentionFiles.find((f) => f.path === attachment.path)?.id;
                    if (sourceId) dispatch(openFile(sourceId));
                  }}
                  streaming={message.id === streamingId}
                  onDelete={
                    streamingId
                      ? undefined
                      : () =>
                          update((d) => {
                            const messages = d.messages.filter(
                              (m) => m.id !== message.id,
                            );
                            if (d.memory?.through !== message.id)
                              return { ...d, messages };
                            const { memory: _memory, ...rest } = d;
                            return { ...rest, messages };
                          })
                  }
                  onRegenerate={
                    message === last && !streamingId && selected
                      ? regenerate
                      : undefined
                  }
                />
                {index === memoryIndex && doc.memory ? (
                  <div
                    className="chat-pane__memory"
                    role="note"
                    data-testid="chat-pane-memory-message"
                  >
                    <div className="chat-pane__memory-bar">
                      <IconFold
                        aria-hidden
                        className="chat-pane__memory-icon"
                      />
                      <span className="chat-pane__memory-text">
                        Earlier messages are summarized
                        {doc.memory.foldedTokens
                          ? ` · ~${formatTokens(doc.memory.foldedTokens)} tokens less per reply`
                          : ""}
                      </span>
                      <button
                        type="button"
                        className="chat-pane__memory-button"
                        aria-expanded={showMemory}
                        data-testid="chat-pane-memory-toggle-button"
                        onClick={() => setShowMemory((v) => !v)}
                      >
                        {showMemory ? "Hide summary" : "View summary"}
                      </button>
                      <button
                        type="button"
                        className="chat-pane__memory-button"
                        disabled={Boolean(streamingId)}
                        data-testid="chat-pane-memory-undo-button"
                        onClick={undoCompact}
                      >
                        <IconArrowBackUp
                          aria-hidden
                          className="chat-pane__memory-icon"
                        />
                        Undo
                      </button>
                    </div>
                    {showMemory ? (
                      <div className="chat-pane__memory-summary">
                        <ChatMarkdown text={doc.memory.text} />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </React.Fragment>
            ))}
          </div>
        </div>

        {noKeys ? (
          <div
            className="chat-pane__banner"
            role="status"
            data-testid="chat-pane-no-key-message"
          >
            <span className="chat-pane__banner-text">
              <IconKey aria-hidden className="chat-pane__banner-icon" />
              Add a {providerInfo(doc.provider).label} API key to start chatting
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              data-testid="chat-pane-create-key-button"
              onClick={openKeys}
            >
              {keyFiles.length
                ? `Open ${keyFiles[0].name}`
                : `Create ${keyFileName}`}
            </Button>
          </div>
        ) : null}

        {title ? (
          <div
            className="chat-pane__banner chat-pane__banner--title"
            role="status"
            data-testid="chat-pane-title-message"
          >
            <span className="chat-pane__banner-text">
              <IconPencil aria-hidden className="chat-pane__banner-icon" />
              {title.error ? (
                <span className="chat-pane__banner-error">{title.error}</span>
              ) : (
                <>Name this chat “{title.name}”?</>
              )}
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              data-testid="chat-pane-title-rename-button"
              onClick={acceptTitle}
            >
              Rename
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Keep the current name"
              data-testid="chat-pane-title-dismiss-button"
              onClick={() => setTitle(null)}
            >
              <IconX aria-hidden className="pane-icon" />
            </Button>
          </div>
        ) : null}

        {references.length ? (
          <ul
            className="chat-pane__references"
            aria-label="Selections to send with your next message"
            data-testid="chat-pane-references"
          >
            {references.map((r, i) => (
              <li
                key={`${r.path}-${i}`}
                className="chat-pane__reference"
                title={r.content.slice(0, 500)}
              >
                <IconFileText
                  aria-hidden
                  className="chat-pane__attachment-icon"
                />
                <span className="chat-pane__attachment-path">{r.path}</span>
                <button
                  type="button"
                  className="chat-pane__reference-remove"
                  aria-label={`Remove ${r.path}`}
                  data-testid={`chat-pane-reference-${i}-remove-button`}
                  onClick={() =>
                    dispatch(
                      uiActions.chatReferenceRemoved({ chatId: id, index: i }),
                    )
                  }
                >
                  <IconX aria-hidden className="chat-pane__attachment-icon" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div
          className={cn(
            "chat-pane__composer",
            noKeys && "chat-pane__composer--attached",
          )}
        >
          <ChatContext
            files={mentionedFiles}
            sources={promptSources}
            parts={promptParts}
            onPart={(fileId, part) =>
              setPromptParts((current) => ({ ...current, [fileId]: part }))
            }
            onRemove={(file) => {
              composerRef.current?.removeMention(file.path);
              setDraftContextIds((ids) => ids.filter((i) => i !== file.id));
              setPromptParts(({ [file.id]: _part, ...rest }) => rest);
            }}
          />
          <div className="chat-pane__message-box">
            <div inert={voice.status !== null}>
              <ChatComposer
                composerRef={composerRef}
                isDark={isDark}
                disabled={!selected}
                autoFocus={focusOnMount}
                placeholder={
                  selected
                    ? // Touch: no shortcut to advertise — the Send button sends.
                      coarse
                      ? "Message · @ to add a file or prompt"
                      : `Message · @ to add a file or prompt · ${isMac ? "⌘" : "Ctrl"}+Enter to send`
                    : "Add an API key to start"
                }
                mentionFiles={mentionFiles}
                onMention={(file) =>
                  setDraftContextIds((ids) =>
                    ids.includes(file.id) ? ids : [...ids, file.id],
                  )
                }
                showToolbar={showTools}
                onChange={setDraft}
                onSubmit={send}
              />
            </div>
            <AnimatePresence>
              {voice.status && !DEBUG_HIDE_VOICE_LINE ? (
                <VoiceInput
                  key="voice"
                  className="chat-pane__voice-input"
                  stream={voice.stream}
                  transcribing={voice.status !== "recording"}
                  onCancel={cancelDictation}
                />
              ) : null}
            </AnimatePresence>
          </div>
          {editingPrompt !== undefined ? (
            <div className="chat-pane__prompt-editor">
              <PromptEditor
                key={
                  editingPrompt
                    ? `${editingPrompt.fileId}/${editingPrompt.name}`
                    : "new"
                }
                prompt={editingPrompt}
                testIdPrefix="chat-pane"
                onSave={promptLibrary.save}
                onDelete={deletePrompt}
                onDone={() => setEditingPrompt(undefined)}
              />
            </div>
          ) : null}
          {DEBUG_HIDE_VOICE_LINE && voice.heard ? (
            <div
              className="chat-pane__voice-heard"
              data-testid="chat-pane-voice-heard-message"
            >
              <strong className="chat-pane__voice-heard-label">
                Whisper heard:
              </strong>{" "}
              {voice.heard}
            </div>
          ) : null}
          {voice.error ? (
            <div className="chat-pane__voice-error" role="alert">
              {voice.error}
            </div>
          ) : null}
          {/* Prompt chips (one scrolling line) beside the send button. */}
          <div className="chat-pane__composer-footer">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="chat-pane__tools-toggle"
              data-active={showTools || undefined}
              aria-pressed={showTools}
              aria-label={
                showTools ? "Hide formatting tools" : "Show formatting tools"
              }
              title={
                showTools ? "Hide formatting tools" : "Show formatting tools"
              }
              data-testid="chat-pane-tools-toggle-button"
              onClick={() => {
                const next = !showTools;
                setShowTools(next);
                writeShowTools(next);
              }}
            >
              <IconAdjustmentsAlt aria-hidden className="pane-icon" />
            </Button>
            <div className="chat-pane__composer-prompts">
              {voice.status ? (
                <p
                  className="chat-pane__voice-hint"
                  role="status"
                  data-testid="chat-pane-voice-hint-message"
                >
                  <IconLanguage
                    aria-hidden
                    className="chat-pane__voice-hint-icon"
                  />
                  {voice.status === "recording" ? (
                    <span>
                      <strong className="chat-pane__voice-hint-title">
                        English only
                      </strong>{" "}
                      for now. Please speak in English.
                    </span>
                  ) : (
                    <ShimmerText>
                      {voice.status === "transcribing"
                        ? "Transcribing on this device…"
                        : voice.retry
                          ? `Rewriting with AI… retry ${voice.retry} of ${REWRITE_RETRIES}`
                          : "Rewriting with AI…"}
                    </ShimmerText>
                  )}
                </p>
              ) : editingPrompt === undefined ? (
                <PromptChips
                  scroll
                  prompts={prompts}
                  disabled={!canSend}
                  testIdPrefix="chat-pane"
                  onSend={sendPrompt}
                  onEdit={setEditingPrompt}
                  onNew={() => setEditingPrompt(null)}
                />
              ) : null}
            </div>
            {doc.messages.length ? (
              <button
                type="button"
                className={cn(
                  "chat-pane__meter",
                  sendTokens >= COMPACT_SUGGEST_TOKENS &&
                    foldable.length > 0 &&
                    "chat-pane__meter--heavy",
                )}
                disabled={
                  !foldable.length ||
                  !aiKey ||
                  compacting ||
                  Boolean(streamingId)
                }
                title={
                  compactError
                    ? `Compact failed: ${compactError}`
                    : foldable.length
                      ? `Each reply sends about ${sendTokens.toLocaleString()} tokens. Compact: fold ${foldable.length} older messages into a short summary.`
                      : `Each reply sends about ${sendTokens.toLocaleString()} tokens.`
                }
                data-testid="chat-pane-compact-button"
                onClick={() => void compact()}
              >
                {compacting ? (
                  <IconSparkles
                    aria-hidden
                    className="chat-pane__meter-icon chat-pane__meter-icon--busy"
                  />
                ) : (
                  <IconFold aria-hidden className="chat-pane__meter-icon" />
                )}
                <span className="chat-pane__meter-count">
                  {compacting ? "Compacting…" : `~${formatTokens(sendTokens)}`}
                </span>
                {!compacting &&
                foldable.length &&
                sendTokens >= COMPACT_SUGGEST_TOKENS ? (
                  <span className="chat-pane__meter-action">Compact</span>
                ) : null}
                {compactError ? (
                  <IconAlertTriangle
                    aria-hidden
                    className="chat-pane__meter-icon chat-pane__meter-icon--error"
                  />
                ) : null}
              </button>
            ) : null}
            {/* A toggle: press to dictate, press again to stop and transcribe.
                Hidden while the voice model downloads (`voice.available`). */}
            {voice.available || voice.status ? (
              <MicButton
                testId="chat-pane-voice"
                label="Dictate a message in English"
                state={
                  voice.status === "recording"
                    ? "recording"
                    : voice.status
                      ? "working"
                      : "idle"
                }
                needsModel={voice.needsModel}
                disabled={Boolean(streamingId)}
                onPress={
                  voice.status && voice.status !== "recording"
                    ? cancelDictation
                    : toggleDictation
                }
                onCancel={cancelDictation}
              />
            ) : null}
            {streamingId ? (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="chat-pane__send"
                aria-label="Stop"
                title="Stop"
                data-testid="chat-pane-stop-button"
                onClick={() => abortRef.current?.abort()}
              >
                <IconPlayerStopFilled aria-hidden className="pane-icon" />
              </Button>
            ) : (
              <Button
                type="button"
                size="icon-sm"
                className="chat-pane__send"
                aria-label="Send"
                title={`Send (${isMac ? "⌘" : "Ctrl"} + Enter)`}
                data-testid="chat-pane-send-button"
                // While dictating Send stays on: it stops the recording and
                // sends the words once they are in.
                disabled={
                  !canSend || (!voice.status && !draft.trim() && !hasPromptFile)
                }
                onClick={() => {
                  if (!voice.status) {
                    send();
                    return;
                  }
                  sendAfterDictationRef.current = true;
                  if (voice.status === "recording") voice.finish();
                }}
              >
                <IconArrowUp aria-hidden className="pane-icon" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** A prompt sent from a `.prompter` file, or a file. */
function AttachmentIcon({ attachment }: { attachment: ChatAttachment }) {
  const Icon = attachment.prompt ? IconPrompt : IconFileText;
  return <Icon aria-hidden className="chat-pane__attachment-icon" />;
}

function MessageRow({
  folded = false,
  message,
  sources,
  onOpenSource,
  streaming,
  onDelete,
  onRegenerate,
}: {
  /** Folded into the chat's summary: shown dimmed, no longer sent. */
  folded?: boolean;
  message: ChatMessage;
  sources: NonNullable<ChatMessage["attachments"]>;
  onOpenSource: (
    attachment: NonNullable<ChatMessage["attachments"]>[number],
  ) => void;
  streaming: boolean;
  onDelete?: () => void;
  onRegenerate?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  const isUser = message.role === "user";
  const testBase = `chat-pane-message-${message.id}`;
  return (
    <article
      className={cn(
        "chat-pane__message",
        isUser ? "chat-pane__message--user" : "chat-pane__message--assistant",
        message.error && "chat-pane__message--error",
        folded && "chat-pane__message--folded",
      )}
      aria-label={isUser ? "You" : "Assistant"}
      data-testid={`${testBase}-item`}
    >
      <div className="chat-pane__bubble">
        {message.attachments?.length ? (
          <ul
            className="chat-pane__attachments"
            aria-label="Referenced files"
            data-testid={`${testBase}-attachments`}
          >
            {message.attachments.map((a) => (
              <li
                key={a.path}
                className={cn(
                  "chat-pane__attachment",
                  a.prompt && "chat-pane__attachment--prompt",
                )}
                title={a.path}
              >
                <AttachmentIcon attachment={a} />
                <button
                  type="button"
                  className="chat-pane__attachment-path"
                  title={`Open ${a.path}`}
                  onClick={() => onOpenSource(a)}
                >
                  {a.path}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {message.prompt ? (
          <p
            className="chat-pane__prompt"
            title={message.prompt.text}
            data-testid={`${testBase}-prompt`}
          >
            <IconScript aria-hidden className="chat-pane__prompt-icon" />
            <span className="chat-pane__prompt-name">
              {message.prompt.name || "Prompt"}
            </span>
          </p>
        ) : null}
        {message.error ? (
          <p className="chat-pane__plain">
            <IconAlertTriangle aria-hidden className="chat-pane__error-icon" />
            {message.content}
          </p>
        ) : message.content ? (
          <ChatMarkdown text={message.content} />
        ) : isUser ? null : streaming ? (
          <Pending since={message.at} />
        ) : (
          <p className="chat-pane__plain">(empty reply)</p>
        )}
        {!isUser && sources.length ? (
          <ul
            className="chat-pane__attachments"
            aria-label="Sources used"
            data-testid={`${testBase}-sources`}
          >
            {sources.map((source, index) => (
              <li
                key={`${source.fileId ?? ""}:${source.path}`}
                className={cn(
                  "chat-pane__attachment",
                  source.prompt && "chat-pane__attachment--prompt",
                )}
              >
                <AttachmentIcon attachment={source} />
                <button
                  type="button"
                  className="chat-pane__attachment-path"
                  data-testid={`${testBase}-source-${index}-button`}
                  title={`Open source: ${source.path}`}
                  onClick={() => onOpenSource(source)}
                >
                  {source.path}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {!streaming ? (
        <div className="chat-pane__tools">
          {message.model ? (
            <span className="chat-pane__meta">{message.model}</span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="chat-pane__tool"
            aria-label="Copy message"
            data-testid={`${testBase}-copy-button`}
            onClick={() =>
              void navigator.clipboard
                .writeText(message.content || promptedText(message))
                .then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1000);
                })
            }
          >
            {copied ? (
              <IconCheck aria-hidden className="chat-pane__tool-icon" />
            ) : (
              <IconCopy aria-hidden className="chat-pane__tool-icon" />
            )}
          </Button>
          {onRegenerate ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="chat-pane__tool"
              aria-label={isUser ? "Get a reply" : "Regenerate reply"}
              data-testid={`${testBase}-regenerate-button`}
              onClick={onRegenerate}
            >
              <IconRefresh aria-hidden className="chat-pane__tool-icon" />
            </Button>
          ) : null}
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="chat-pane__tool"
              aria-label="Delete message"
              data-testid={`${testBase}-delete-button`}
              onClick={onDelete}
            >
              <IconTrash aria-hidden className="chat-pane__tool-icon" />
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** "Thinking · 4s" with bouncing dots and a shimmer across the word while
 *  a reply has not started. */
function Pending({ since }: { since: number }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <span
      className="chat-pane__pending"
      role="status"
      data-testid="chat-pane-pending-message"
    >
      <span className="chat-pane__dot" />
      <span className="chat-pane__dot chat-pane__dot--second" />
      <span className="chat-pane__dot chat-pane__dot--third" />
      <span className="chat-pane__pending-label">
        <ShimmerText>Thinking</ShimmerText>
        {seconds >= 1 ? ` · ${seconds}s` : "…"}
      </span>
    </span>
  );
}

/** Whether the composer's formatting toolbar shows (hidden by default) — one choice for every chat. */
const SHOW_TOOLS_KEY = "chat-composer-tools";

/** The rich-text editor can serialize a trailing space as `&#x20;`. */
function trimMessage(text: string) {
  return text.replace(/(?:\s|&#x20;|&#32;)+$/, "").trim();
}

function readShowTools() {
  try {
    return localStorage.getItem(SHOW_TOOLS_KEY) === "shown";
  } catch {
    return false;
  }
}

function writeShowTools(show: boolean) {
  try {
    if (show) localStorage.setItem(SHOW_TOOLS_KEY, "shown");
    else localStorage.removeItem(SHOW_TOOLS_KEY);
  } catch {
    // Storage blocked: the choice lasts until the pane closes.
  }
}
