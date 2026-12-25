import "@/styles/chat-pane.css";

import {
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconMessageForward,
  IconPlayerStopFilled,
  IconReplace,
  IconRowInsertBottom,
  IconScript,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import { m, type Transition, type Variants } from "motion/react";
import * as React from "react";
import { createPortal } from "react-dom";

import { ShimmerText } from "@/components/craft/shimmer-text";
import { type AskAiRequest, answerBody } from "@/lib/ask-ai";
import {
  type ChatMessage,
  type ChatMessagePrompt,
  type ChatProvider,
  newMessageId,
  providerInfo,
} from "@/lib/chat-doc";
import { streamChat } from "@/lib/chat-providers";
import { cn } from "@/lib/cn";
import { extensionOf, kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import { EASE_ACCELERATE, enter, pop, quick } from "@/lib/motion";
import { askAiAboutSelection, createAtPath, openFile } from "@/store/actions";
import { askAiSystemPrompt } from "@/system-prompts";
import { AiPicker } from "@/features/editors/AiPicker";
import {
  appendSpoken,
  DictateButton,
  DictationError,
  DictationOverlay,
  isFromDictation,
  useDictation,
} from "@/features/editors/Dictation";
import { useAiSetup } from "@/features/editors/use-ai-key";
import { useAppDispatch, useAppSelector } from "@/store";
import { ChatMarkdown } from "@/features/editors/ChatMarkdown";
import { PromptChips, PromptEditor } from "@/features/editors/PromptPicker";
import {
  type PromptChoice,
  usePromptLibrary,
} from "@/features/editors/use-prompts";

/**
 * One-click questions; each is sent as typed. Shown only while the workspace
 * has no `.prompt` entries — its own prompts replace them.
 */
const QUICK_ASKS = [
  "Explain this",
  "Summarize this",
  "Improve the writing",
  "Find problems",
] as const;

const PANEL_WIDTH = 440;
const GAP = 8;
/** Room kept between the card and the screen's edges. */
const EDGE = 8;
/** The card is never squeezed shorter than this (unless the screen is). */
const MIN_HEIGHT = 200;
/** Room beside the anchor that is always enough to sit there. */
const ROOMY = 260;
/** Rough first height, to start the grow from about the button's size. */
const START_HEIGHT = 220;

/**
 * Opening: the card grows out of the Ask AI button. Width springs out a
 * touch quicker than height, so it lands with a small jelly wobble;
 * opacity and blur take the plain ease so they never overshoot. Closing
 * shrinks back towards the same point, accelerating.
 */
const PANEL_IN: Transition = {
  scaleX: { type: "spring", stiffness: 560, damping: 24, mass: 0.8 },
  scaleY: { type: "spring", stiffness: 380, damping: 20, mass: 0.9 },
  y: { type: "spring", stiffness: 460, damping: 26 },
  opacity: { duration: 0.12 },
  filter: enter,
  // The content follows once the card has mostly opened.
  delayChildren: 0.07,
  staggerChildren: 0.045,
};
const PANEL_OUT: Transition = { duration: 0.16, ease: EASE_ACCELERATE };

/** The card's own variants; its parts use {@link PART}. */
function panelVariants(startScale: { x: number; y: number }): Variants {
  return {
    hidden: {
      opacity: 0,
      scaleX: startScale.x,
      scaleY: startScale.y,
      y: 0,
      filter: "blur(6px)",
    },
    shown: {
      opacity: 1,
      scaleX: 1,
      scaleY: 1,
      y: 0,
      filter: "blur(0px)",
      transition: PANEL_IN,
    },
    gone: {
      opacity: 0,
      scaleX: 0.92,
      scaleY: 0.86,
      y: -4,
      filter: "blur(4px)",
      transition: PANEL_OUT,
    },
  };
}

/** Header, chips, form…: each rises out of a blur, one after another. */
const PART: Variants = {
  hidden: { opacity: 0, y: 8, filter: "blur(4px)" },
  shown: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { ...pop, opacity: quick, filter: quick },
  },
  gone: { opacity: 0, transition: { duration: 0.08 } },
};

/** A new question bubble, an answer, the action row: a small pop up. */
const POP_IN = {
  initial: { opacity: 0, y: 8, scale: 0.94 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { ...pop, opacity: quick },
} as const;

/** The part of the page on screen: the layout viewport minus an on-screen
 *  keyboard (iOS shrinks only the visual viewport). */
type Viewport = { width: number; height: number; offsetTop: number };

function readViewport(): Viewport {
  const vv = window.visualViewport;
  return {
    width: window.innerWidth,
    height: vv ? Math.min(vv.height, window.innerHeight) : window.innerHeight,
    offsetTop: vv?.offsetTop ?? 0,
  };
}

/** {@link readViewport}, re-read when the on-screen keyboard opens / closes. */
function useViewport(): Viewport {
  const [viewport, setViewport] = React.useState(readViewport);
  React.useEffect(() => {
    const vv = window.visualViewport;
    const update = () => setViewport(readViewport());
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return viewport;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Below the anchor when it fits, else above; the whole card always stays
 * inside the visible part of the viewport (so an on-screen keyboard never
 * covers the question box, and a selection running past the screen's edge
 * never pushes it off), and it is never wider than the screen.
 */
function placement(
  anchor: DOMRect | null,
  pane: DOMRect | undefined,
  viewport: Viewport,
) {
  const { width: vw, offsetTop } = viewport;
  const width = Math.min(PANEL_WIDTH, vw - EDGE * 2);
  // Visible band, in layout-viewport coordinates (what `fixed` uses).
  const visTop = offsetTop + EDGE;
  const visBottom = offsetTop + viewport.height - EDGE;
  const room = Math.max(0, visBottom - visTop);
  const minHeight = Math.min(MIN_HEIGHT, room);
  const left = clamp(
    anchor ? anchor.left : (pane?.right ?? vw) - width - 12,
    EDGE,
    vw - width - EDGE,
  );
  if (!anchor) {
    const top = clamp((pane?.top ?? 48) + 8, visTop, visBottom - minHeight);
    return {
      left,
      width,
      top,
      maxHeight: Math.max(
        minHeight,
        Math.min(viewport.height * 0.7, visBottom - top),
      ),
    };
  }
  // Only the on-screen part of the anchor counts: a long selection can
  // start above the screen or end below it.
  const anchorTop = clamp(anchor.top, visTop, visBottom);
  const anchorBottom = clamp(anchor.bottom, visTop, visBottom);
  const below = visBottom - anchorBottom - GAP;
  const above = anchorTop - visTop - GAP;
  if (Math.max(below, above) < minHeight) {
    // The anchor fills the screen: float over its lower part.
    return {
      left,
      width,
      bottom: window.innerHeight - visBottom,
      maxHeight: Math.max(minHeight, room * 0.7),
    };
  }
  if (below >= ROOMY || below >= above) {
    const top = clamp(anchorBottom + GAP, visTop, visBottom - minHeight);
    return { left, width, top, maxHeight: visBottom - top };
  }
  const edge = clamp(anchorTop - GAP, visTop + minHeight, visBottom);
  return {
    left,
    width,
    bottom: window.innerHeight - edge,
    maxHeight: edge - visTop,
  };
}

/**
 * Inline "Ask AI" for any editor: a floating card next to the selection (or
 * at the pane's top right for the whole file). Questions stream back as
 * Markdown; follow-ups keep the thread. The answer can be copied, swapped
 * in for the selection ("Replace selection"), put at the cursor when the
 * whole file was asked about ("Insert", where the editor can take text), or
 * carried on in a chat. A microphone dictates the question.
 *
 * Opens by growing out of the Ask AI button (a jelly spring, an accent
 * glow, then header / chips / form rising in turn); shrinks back on close
 * (the caller wraps it in `AnimatePresence`).
 *
 * The system prompt is the shared rules plus the file type's own, from
 * `src/system-prompts` (code only, never shown in the app); the typed
 * question is the user message. A picked `.prompt` goes to the model before
 * whatever is typed, but its bubble shows only the typed words and the
 * prompt's name.
 *
 * Uses the provider, key and model picked in the footer (an
 * {@link AiPicker}, shared by every editor and remembered), else the first
 * key in the workspace's `.gemini` / `.openrouter` files with that
 * provider's default model. Each prompt of the workspace's
 * `.prompt` files is a chip that sends its text (replacing the built-in
 * quick questions once there is one); its pencil (or "+") opens a form that
 * writes the file.
 *
 * CSS: BEM block `ask-ai-panel` (`src/styles/ask-ai.css`); answers reuse
 * `chat-markdown`; the picker is block `ai-picker`.
 */
export default function AskAiPanel({
  fileId,
  fileName,
  request,
  paneRect,
  onClose,
}: {
  fileId: string;
  fileName: string;
  request: AskAiRequest;
  paneRect: DOMRect | undefined;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const { keys, key: aiKey } = useAiSetup();
  // The provider / key / model picker, in place of the thread.
  const [picking, setPicking] = React.useState(false);
  const pickingRef = React.useRef(false);
  pickingRef.current = picking;
  const promptLibrary = usePromptLibrary();
  // `undefined`: the quick questions; `null`: a new prompt; else the one edited.
  const [editing, setEditing] = React.useState<PromptChoice | null>();
  // Escape leaves the prompt form first, not the whole panel.
  const editingRef = React.useRef(false);
  editingRef.current = editing !== undefined;
  const [question, setQuestion] = React.useState("");
  const [thread, setThread] = React.useState<ChatMessage[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [replaced, setReplaced] = React.useState(false);
  const [inserted, setInserted] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const answerRef = React.useRef<HTMLDivElement>(null);

  // Focus the question box once the key lookup settles (a disabled box
  // can't take focus); the editor keeps focus until then.
  const ready = aiKey !== undefined;
  React.useEffect(() => {
    if (ready) inputRef.current?.focus();
  }, [ready]);
  React.useEffect(() => () => abortRef.current?.abort(), []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A running dictation takes its own Escape (it throws the words away).
      if (e.key === "Escape" && isFromDictation(e)) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (pickingRef.current) {
          setPicking(false);
          inputRef.current?.focus();
          return;
        }
        if (editingRef.current) {
          setEditing(undefined);
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  // Keep the newest words in view while streaming.
  React.useLayoutEffect(() => {
    const el = answerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread, picking]);

  // This file type's system prompt (`src/system-prompts`), loaded while the
  // user types. A failed load surfaces as the first answer's error.
  const systemPrompt = React.useMemo(() => {
    const loading = (async () => {
      // A diagram's type comes from its header line, which a selection
      // usually leaves out: read the whole file for it.
      const fileText =
        kindOf(fileName) === "mermaid"
          ? await storage
              .getContent(fileId)
              .then((v) => (typeof v === "string" ? v : request.context))
              .catch(() => request.context)
          : undefined;
      return askAiSystemPrompt(fileName, request.where, fileText);
    })();
    loading.catch(() => undefined);
    return loading;
  }, [fileId, fileName, request.where, request.context]);

  const model = aiKey?.model ?? "";

  /** Open the provider's key file, or make one, and leave the panel. */
  const manageKeys = (provider: ChatProvider) => {
    const extension = providerInfo(provider).extension;
    const existing = Object.values(nodes).find(
      (n) =>
        n.type === "file" &&
        kindOf(n.name) === "apikeys" &&
        extensionOf(n.name) === extension,
    );
    if (existing) dispatch(openFile(existing.id));
    else dispatch(createAtPath(null, `keys.${extension}`, "file"));
    onClose();
  };
  // Speech to text on the same key: the words are asked right away, or
  // left in the box to check when the OpenRouter rewrite failed.
  const voice = useDictation({
    aiKey,
    getContext: () => ({ messages: thread, draft: question }),
    // Fills the box only; the question is sent by hand.
    onText: (spoken) => {
      setQuestion(appendSpoken(question, spoken));
      inputRef.current?.focus();
    },
  });
  const last = thread.at(-1);
  const answer = last?.role === "assistant" && !last.error ? last.content : "";

  /** Asks `text`; a saved `prompt` is sent before it but shown by name. */
  const ask = async (text: string, prompt?: ChatMessagePrompt) => {
    const q = text.trim();
    const withPrompt = prompt?.text.trim() ? prompt : undefined;
    if ((!q && !withPrompt) || busy || !aiKey) return;
    setPicking(false);
    setQuestion("");
    setCopied(false);
    setReplaced(false);
    setInserted(false);
    // The context rides on the first question only.
    const user: ChatMessage = {
      id: newMessageId(),
      role: "user",
      content: q,
      at: Date.now(),
      ...(withPrompt ? { prompt: withPrompt } : {}),
      ...(thread.length
        ? {}
        : {
            attachments: [
              {
                path: `${fileName} (${request.where})`,
                content: request.context,
              },
            ],
          }),
    };
    const reply: ChatMessage = {
      id: newMessageId(),
      role: "assistant",
      content: "",
      at: Date.now(),
      model,
    };
    const history = [...thread, user];
    setThread([...history, reply]);
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamChat({
        provider: aiKey.provider,
        apiKey: aiKey.key,
        model,
        system: await systemPrompt,
        temperature: 0.4,
        messages: history,
        signal: controller.signal,
        onDelta: (delta) =>
          setThread((t) =>
            t.map((m) =>
              m.id === reply.id ? { ...m, content: m.content + delta } : m,
            ),
          ),
      });
    } catch (error) {
      if (!controller.signal.aborted) {
        const message = error instanceof Error ? error.message : String(error);
        setThread((t) =>
          t.map((m) =>
            m.id === reply.id ? { ...m, content: message, error: true } : m,
          ),
        );
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const viewport = useViewport();
  const place = placement(request.anchor, paneRect, viewport);
  // Grow from the button (the anchor's left edge, on the side facing it);
  // with no anchor, from the toolbar's Ask AI at the pane's top right.
  const anchor = request.anchor;
  const origin = anchor
    ? `${Math.min(Math.max(anchor.left - place.left, 0), place.width)}px ${
        place.top === undefined ? "100%" : "0%"
      }`
    : "100% 0%";
  // First frame about the button's size, so the card reads as the button
  // stretching open (clamped: a tiny start makes the spring look jumpy).
  // The start shape only matters on the first frame: fixed at mount.
  const [variants] = React.useState(() =>
    panelVariants({
      x: Math.min(0.6, Math.max(0.18, (anchor?.width ?? 120) / place.width)),
      y: Math.min(0.5, Math.max(0.12, 30 / START_HEIGHT)),
    }),
  );

  return createPortal(
    <m.section
      className="ask-ai-panel"
      style={{
        left: place.left,
        top: place.top,
        bottom: place.bottom,
        maxHeight: place.maxHeight,
        width: place.width,
        transformOrigin: origin,
      }}
      variants={variants}
      initial="hidden"
      animate="shown"
      exit="gone"
      role="dialog"
      aria-label="Ask AI"
      data-testid="ask-ai-panel"
    >
      <m.header className="ask-ai-panel__header" variants={PART}>
        <m.span
          aria-hidden
          className="ask-ai-panel__logo"
          initial={{ rotate: -160, scale: 0 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ ...pop, delay: 0.12 }}
        >
          <IconSparkles />
        </m.span>
        <span className="ask-ai-panel__title">Ask AI</span>
        <span
          className="ask-ai-panel__context"
          title={request.context.slice(0, 400)}
        >
          {fileName} · {request.where}
        </span>
        <button
          type="button"
          className="ask-ai-panel__icon-button"
          aria-label="Close"
          data-testid="ask-ai-panel-close-button"
          onClick={onClose}
        >
          <IconX aria-hidden />
        </button>
      </m.header>

      {aiKey === null ? (
        <m.div className="ask-ai-panel__notice" variants={PART}>
          <p className="ask-ai-panel__notice-text">
            Add an API key first: a <code>.gemini</code> or{" "}
            <code>.openrouter</code> file holding{" "}
            <code>{'{ "name": "your-key" }'}</code>.
          </p>
          <button
            type="button"
            className="ask-ai-panel__action"
            data-testid="ask-ai-panel-create-key-button"
            onClick={() => {
              dispatch(createAtPath(null, "keys.gemini", "file"));
              onClose();
            }}
          >
            Create keys.gemini
          </button>
        </m.div>
      ) : (
        <>
          {picking ? (
            <AiPicker
              keys={keys}
              value={aiKey ?? null}
              testIdPrefix="ask-ai-panel"
              onManageKeys={manageKeys}
              onDone={() => {
                setPicking(false);
                inputRef.current?.focus();
              }}
            />
          ) : thread.length ? (
            <div ref={answerRef} className="ask-ai-panel__thread">
              {thread.map((msg) =>
                msg.role === "user" ? (
                  <m.p
                    key={msg.id}
                    className="ask-ai-panel__question"
                    style={{ transformOrigin: "100% 100%" }}
                    {...POP_IN}
                  >
                    {msg.prompt ? (
                      <span
                        className="ask-ai-panel__prompt"
                        title={msg.prompt.text}
                        data-testid={`ask-ai-panel-question-${msg.id}-prompt`}
                      >
                        <IconScript
                          aria-hidden
                          className="ask-ai-panel__prompt-icon"
                        />
                        <span className="ask-ai-panel__prompt-name">
                          {msg.prompt.name || "Prompt"}
                        </span>
                      </span>
                    ) : null}
                    {msg.content}
                  </m.p>
                ) : msg.error ? (
                  <m.p key={msg.id} className="ask-ai-panel__error" {...POP_IN}>
                    {msg.content}
                  </m.p>
                ) : msg.content ? (
                  <m.div key={msg.id} {...POP_IN}>
                    <ChatMarkdown text={msg.content} compact />
                  </m.div>
                ) : (
                  <m.p
                    key={msg.id}
                    className="ask-ai-panel__thinking"
                    role="status"
                    {...POP_IN}
                  >
                    <ShimmerText>Thinking…</ShimmerText>
                  </m.p>
                ),
              )}
            </div>
          ) : editing !== undefined ? (
            <div className="ask-ai-panel__editor">
              <PromptEditor
                key={editing ? `${editing.fileId}/${editing.name}` : "new"}
                prompt={editing}
                testIdPrefix="ask-ai-panel"
                onSave={promptLibrary.save}
                onDelete={promptLibrary.remove}
                onDone={() => {
                  setEditing(undefined);
                  inputRef.current?.focus();
                }}
              />
            </div>
          ) : (
            <m.div className="ask-ai-panel__quick" variants={PART}>
              <PromptChips
                prompts={promptLibrary.prompts}
                defaults={QUICK_ASKS}
                disabled={!aiKey}
                testIdPrefix="ask-ai-panel"
                onSend={(text, name) =>
                  void (name === undefined
                    ? ask(text)
                    : ask(question, { name, text }))
                }
                onEdit={setEditing}
                onNew={() => setEditing(null)}
              />
            </m.div>
          )}

          {answer && !busy && !picking ? (
            <m.div className="ask-ai-panel__actions" {...POP_IN}>
              <button
                type="button"
                className="ask-ai-panel__action"
                data-testid="ask-ai-panel-copy-button"
                onClick={() =>
                  void navigator.clipboard.writeText(answer).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1200);
                  })
                }
              >
                {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
                Copy
              </button>
              {request.replace ? (
                <button
                  type="button"
                  className="ask-ai-panel__action"
                  data-testid="ask-ai-panel-replace-button"
                  title="Swap the selected text for this answer (undo with ⌘Z)"
                  onClick={() => {
                    request.replace!(answerBody(answer));
                    setReplaced(true);
                  }}
                >
                  {replaced ? (
                    <IconCheck aria-hidden />
                  ) : (
                    <IconReplace aria-hidden />
                  )}
                  {replaced ? "Replaced" : "Replace selection"}
                </button>
              ) : null}
              {request.insert && !request.replace ? (
                <button
                  type="button"
                  className="ask-ai-panel__action"
                  data-testid="ask-ai-panel-insert-button"
                  title="Put this answer at the cursor in the file (undo with ⌘Z)"
                  onClick={() => {
                    request.insert!(answerBody(answer));
                    setInserted(true);
                  }}
                >
                  {inserted ? (
                    <IconCheck aria-hidden />
                  ) : (
                    <IconRowInsertBottom aria-hidden />
                  )}
                  {inserted ? "Inserted" : "Insert"}
                </button>
              ) : null}
              <button
                type="button"
                className="ask-ai-panel__action"
                data-testid="ask-ai-panel-chat-button"
                title="Send this context to a chat and keep going there"
                onClick={() => {
                  dispatch(
                    askAiAboutSelection(fileId, request.context, request.where),
                  );
                  onClose();
                }}
              >
                <IconMessageForward aria-hidden />
                Open in chat
              </button>
            </m.div>
          ) : null}

          <m.form
            variants={PART}
            className="ask-ai-panel__form"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
          >
            <div className="ask-ai-panel__field">
              <textarea
                ref={inputRef}
                rows={1}
                value={question}
                disabled={aiKey === null || voice.status !== null}
                placeholder={
                  thread.length ? "Ask a follow-up…" : "Ask about this…"
                }
                className="ask-ai-panel__input"
                data-testid="ask-ai-panel-input"
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  // Enter asks; Shift+Enter breaks the line.
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void ask(question);
                  }
                }}
              />
              <DictationOverlay
                voice={voice}
                className="ask-ai-panel__voice-input"
                onCancel={() => inputRef.current?.focus()}
              />
            </div>
            <DictateButton
              voice={voice}
              testId="ask-ai-panel-voice"
              label="Dictate a question in English"
              disabled={busy}
            />
            {busy ? (
              <button
                type="button"
                className={cn("ask-ai-panel__send", "ask-ai-panel__send--stop")}
                aria-label="Stop"
                data-testid="ask-ai-panel-stop-button"
                onClick={() => abortRef.current?.abort()}
              >
                <IconPlayerStopFilled aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                className="ask-ai-panel__send"
                aria-label="Ask"
                data-testid="ask-ai-panel-send-button"
                disabled={!question.trim() || !aiKey}
              >
                <IconArrowUp aria-hidden />
              </button>
            )}
          </m.form>
          <DictationError
            voice={voice}
            testId="ask-ai-panel-voice-error-message"
          />
          {aiKey ? (
            <m.div className="ask-ai-panel__footer" variants={PART}>
              <button
                type="button"
                className={cn(
                  "ask-ai-panel__model",
                  picking && "ask-ai-panel__model--open",
                )}
                aria-expanded={picking}
                title="Change the provider, key or model (used in every editor)"
                data-testid="ask-ai-panel-model-button"
                disabled={busy}
                onClick={() => setPicking((p) => !p)}
              >
                <span className="ask-ai-panel__model-text">
                  {providerInfo(aiKey.provider).label} · {model} · key “
                  {aiKey.name}”
                </span>
                <IconChevronDown
                  aria-hidden
                  className="ask-ai-panel__model-icon"
                />
              </button>
            </m.div>
          ) : null}
        </>
      )}
    </m.section>,
    document.body,
  );
}
