import * as React from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { TexView } from "@/components/tex-view";
import { ChatCodeBlock } from "@/features/editors/ChatCodeBlock";
import { cn } from "@/lib/cn";
import { normalizeMath, remarkTexMath } from "@/lib/markdown-math";

/** Plain text of rendered children, for copying a code block. */
function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return textOf(node.props.children);
  }
  return "";
}

/** Mermaid (and its renderer) load only when a reply holds a diagram. */
const ChatMermaid = React.lazy(() => import("@/features/editors/ChatMermaid"));

/**
 * A fenced block: a formula for ```math and `$$` lines, a drawn diagram for
 * ```mermaid, else code like the note editor's.
 */
function Pre({ children }: { children?: React.ReactNode }) {
  const className = React.isValidElement<{ className?: string }>(children)
    ? (children.props.className ?? "")
    : "";
  const code = textOf(children).replace(/\n$/, "");
  if (/\blanguage-math\b/.test(className)) {
    /** Still streaming in: KaTeX would only flash errors. */
    if (/\bmath-open\b/.test(className)) {
      return <pre className="chat-markdown__math-source">{code}</pre>;
    }
    return <TexView tex={code} display className="chat-markdown__math" />;
  }
  const language = /\blanguage-(\S+)/.exec(className)?.[1] ?? "";
  if (language === "mermaid" || language === "mmd") {
    return (
      <React.Suspense fallback={<ChatCodeBlock code={code} language="" />}>
        <ChatMermaid code={code} />
      </React.Suspense>
    );
  }
  return <ChatCodeBlock code={code} language={language} />;
}

/**
 * Tags render bare: the note stylesheet (`md-content`) styles them, so a
 * reply looks like a Markdown note. Headings start one level down, to stay
 * smaller than the conversation around them.
 */
const COMPONENTS: Components = {
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
  h3: ({ children }) => <h4>{children}</h4>,
  h4: ({ children }) => <h5>{children}</h5>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  code: ({ children, className }) => {
    if (className?.includes("math-inline")) {
      return <TexView tex={textOf(children)} />;
    }
    if (className?.includes("math-display")) {
      return (
        <TexView
          tex={textOf(children)}
          display
          as="span"
          className="chat-markdown__math"
        />
      );
    }
    return <code className={className}>{children}</code>;
  },
  pre: ({ children }) => <Pre>{children}</Pre>,
  table: ({ children }) => (
    <div className="chat-markdown__table-frame">
      <table className="chat-markdown__table">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="chat-markdown__th">{children}</th>,
  td: ({ children }) => <td className="chat-markdown__td">{children}</td>,
  // Remote images are not fetched automatically — shown as a link instead.
  img: ({ src, alt }) => (
    <a
      href={typeof src === "string" ? src : undefined}
      target="_blank"
      rel="noopener noreferrer"
    >
      [image{alt ? `: ${alt}` : ""}]
    </a>
  ),
};

const REMARK_PLUGINS = [remarkGfm, remarkTexMath];

/**
 * A model reply (or a user message) rendered as GitHub-flavoured Markdown,
 * styled like a Markdown note: same headings, lists, quotes and code
 * blocks, and LaTeX math typeset with KaTeX — `$…$`, `$$…$$`, `\(…\)`,
 * `\[…\]` and ```math. No raw HTML.
 *
 * @remarks
 * Status: stable — Type: display
 *
 * Variants:
 * - regular — the chat pane.
 * - compact — `compact`, a smaller size for the Ask AI panel.
 *
 * CSS classes: `chat-markdown` (root, mixed with the note stylesheet's
 * `md-content`), `chat-markdown--compact`, `chat-markdown__math`,
 * `chat-markdown__math-source`, `chat-markdown__table-frame`,
 * `chat-markdown__table`, `chat-markdown__th`, `chat-markdown__td`.
 *
 * Edge cases: a `$$` block still streaming in shows its LaTeX as source
 * until the closing `$$` arrives. "$5 or $6" stays text.
 *
 * @example
 * ```tsx
 * <ChatMarkdown text="Area: $\pi r^2$" />
 * ```
 */
export function ChatMarkdown({ text, compact = false }: ChatMarkdownProps) {
  const markdown = React.useMemo(() => normalizeMath(text), [text]);
  return (
    <div
      className={cn(
        "chat-markdown md-content",
        compact && "chat-markdown--compact",
      )}
    >
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={COMPONENTS}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

export type ChatMarkdownProps = {
  /** The Markdown to show. */
  text: string;
  /**
   * Smaller type, for the Ask AI panel.
   * @defaultValue `false`
   */
  compact?: boolean;
};
