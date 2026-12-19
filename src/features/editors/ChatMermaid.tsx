import "@/styles/chat-mermaid.css";

import {
  IconCheck,
  IconCode,
  IconCopy,
  IconDeviceFloppy,
  IconSchema,
} from "@tabler/icons-react";
import * as React from "react";

import { renderMermaidSvg } from "@/lib/mermaid-render";
import { useActiveTheme } from "@/lib/use-active-theme";
import { addFileWithContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import { MermaidZoom } from "@/features/editors/MermaidZoom";

/** File name for a saved diagram: its frontmatter title, else "diagram". */
function diagramFileName(code: string) {
  const title = code.match(/^\s*title:\s*(.+)$/m)?.[1] ?? "";
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "diagram"}.mermaid`;
}

type Drawn =
  | { status: "waiting" }
  | { status: "ok"; svg: string }
  | { status: "error"; error: string };

/**
 * A ```mermaid block in a chat reply (or an Ask AI answer), drawn as the
 * diagram. Drawing waits until the text stops changing for a moment, so a
 * reply still streaming in does not flash errors; a block that does not
 * parse falls back to its code with a short note. Toolbar: Diagram / Code,
 * Copy, and Save as a `.mermaid` file (opens it, ready to edit with the
 * Mermaid pane's AI). The diagram pans and zooms (`MermaidZoom`, inline:
 * drag to pan, pinch or Ctrl + wheel to zoom, a bar to zoom / reset / fit).
 *
 * CSS: BEM block `chat-mermaid` (`src/styles/chat-mermaid.css`).
 *
 * Test ids: `chat-mermaid-view-button`, `chat-mermaid-copy-button`,
 * `chat-mermaid-save-button`, `chat-mermaid-error-message`, and the zoom
 * stage's `chat-mermaid-zoom-*`.
 *
 * @param props.code - The block's Mermaid source.
 */
export default function ChatMermaid({ code }: { code: string }) {
  const dispatch = useAppDispatch();
  const isDark = !useActiveTheme().isLight;
  const [drawn, setDrawn] = React.useState<Drawn>({ status: "waiting" });
  const [showCode, setShowCode] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const svg = await renderMermaidSvg(code, {
          theme: isDark ? "dark" : "default",
        });
        if (live) setDrawn({ status: "ok", svg });
      } catch (error) {
        if (live)
          setDrawn({
            status: "error",
            error: (error instanceof Error ? error.message : String(error))
              .split("\n")[0]
              .slice(0, 200),
          });
      }
    }, 600);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [code, isDark]);

  const codeView = showCode || drawn.status !== "ok";
  return (
    <figure className="chat-mermaid">
      <div className="chat-mermaid__bar">
        <span className="chat-mermaid__label">
          <IconSchema aria-hidden className="chat-mermaid__icon" />
          Mermaid
        </span>
        <button
          type="button"
          className="chat-mermaid__button"
          aria-pressed={showCode}
          disabled={drawn.status !== "ok"}
          title={showCode ? "Show the diagram" : "Show the code"}
          data-testid="chat-mermaid-view-button"
          onClick={() => setShowCode((v) => !v)}
        >
          {showCode ? (
            <IconSchema aria-hidden className="chat-mermaid__icon" />
          ) : (
            <IconCode aria-hidden className="chat-mermaid__icon" />
          )}
          {showCode ? "Diagram" : "Code"}
        </button>
        <button
          type="button"
          className="chat-mermaid__button"
          aria-label="Copy Mermaid code"
          title="Copy code"
          data-testid="chat-mermaid-copy-button"
          onClick={() =>
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1000);
            })
          }
        >
          {copied ? (
            <IconCheck aria-hidden className="chat-mermaid__icon" />
          ) : (
            <IconCopy aria-hidden className="chat-mermaid__icon" />
          )}
        </button>
        <button
          type="button"
          className="chat-mermaid__button"
          title="Save as a .mermaid file and open it"
          data-testid="chat-mermaid-save-button"
          onClick={() => {
            void dispatch(
              addFileWithContent(diagramFileName(code), null, code),
            ).then(() => setSaved(true));
          }}
        >
          {saved ? (
            <IconCheck aria-hidden className="chat-mermaid__icon" />
          ) : (
            <IconDeviceFloppy aria-hidden className="chat-mermaid__icon" />
          )}
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      {codeView ? (
        <pre className="chat-mermaid__code">{code}</pre>
      ) : (
        drawn.status === "ok" && (
          <MermaidZoom
            svg={drawn.svg}
            testId="chat-mermaid-zoom"
            variant="inline"
          />
        )
      )}
      {drawn.status === "error" ? (
        <figcaption
          className="chat-mermaid__error"
          title={drawn.error}
          data-testid="chat-mermaid-error-message"
        >
          Not drawn yet: {drawn.error}
        </figcaption>
      ) : null}
    </figure>
  );
}
