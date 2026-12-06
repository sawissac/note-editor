import { useInView } from "motion/react";
import * as React from "react";

import { FileIcon } from "@/lib/file-icons";
import { type FileKind, KIND_LABEL, kindOf, mimeOf } from "@/lib/file-types";
import { canSnapshot, useSnapshot } from "@/lib/snapshots";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/cn";

/** Kinds whose stored text reads well as a page excerpt. */
const TEXT_KINDS: ReadonlySet<FileKind> = new Set([
  "markdown",
  "text",
  "json",
  "yaml",
  "toml",
  "sql",
  "tsp",
  "csv",
  "mermaid",
]);
/** Text kinds drawn in the monospace face. */
const CODE_KINDS: ReadonlySet<FileKind> = new Set([
  "json",
  "yaml",
  "toml",
  "sql",
  "tsp",
  "csv",
  "mermaid",
]);

type Fallback =
  | { type: "image"; url: string }
  | { type: "text"; lines: string[] }
  | { type: "none" };

/** Fallbacks already built this session, per `id@updatedAt`. */
const fallbacks = new Map<string, Promise<Fallback>>();

function needsContent(kind: FileKind) {
  return kind === "image" || kind === "pdf" || TEXT_KINDS.has(kind);
}

async function buildFallback(id: string, name: string): Promise<Fallback> {
  const kind = kindOf(name);
  const content = await storage.getContent(id);
  if (content == null) return { type: "none" };
  if (kind === "image" && typeof content !== "string") {
    const blob = new Blob([content], { type: mimeOf(name) });
    return { type: "image", url: URL.createObjectURL(blob) };
  }
  if (kind === "pdf" && typeof content !== "string") {
    const { renderPdfThumbnailUrl } = await import("@/lib/pdf-thumbnail-utils");
    const url = URL.createObjectURL(
      new Blob([content], { type: "application/pdf" }),
    );
    const thumb = await renderPdfThumbnailUrl({
      url,
      pageIndex: 0,
      width: 360,
    });
    return thumb ? { type: "image", url: thumb } : { type: "none" };
  }
  if (typeof content === "string" && TEXT_KINDS.has(kind)) {
    const lines = content
      .slice(0, 4000)
      .split("\n")
      .slice(0, 36)
      .map((line) => line.slice(0, 140));
    return lines.some((l) => l.trim())
      ? { type: "text", lines }
      : { type: "none" };
  }
  return { type: "none" };
}

/**
 * What a file looks like without a snapshot: its picture (images, a PDF's
 * first page), a page excerpt (text kinds) or nothing (the kind art shows).
 * Built only once the card scrolls near the screen.
 */
function useFallback(
  id: string,
  name: string,
  updatedAt: number,
  enabled: boolean,
) {
  const [fallback, setFallback] = React.useState<Fallback | null>(null);
  React.useEffect(() => {
    if (!enabled || !needsContent(kindOf(name))) return;
    const key = `${id}@${updatedAt}`;
    let job = fallbacks.get(key);
    if (!job) {
      job = buildFallback(id, name).catch(() => ({ type: "none" }) as const);
      fallbacks.set(key, job);
    }
    let live = true;
    void job.then((f) => live && setFallback(f));
    return () => {
      live = false;
    };
  }, [id, name, updatedAt, enabled]);
  return fallback;
}

/**
 * A file's picture on a Home card: its editor snapshot when there is one,
 * else a stand-in drawn from the content, else the kind's art. Layers stack,
 * so a snapshot that lands later fades in over the stand-in.
 *
 * Uses BEM block `home-preview` (`src/styles/home-view.css`).
 *
 * @param props.id - File id (snapshot + content key).
 * @param props.name - File name; decides the kind and its art.
 * @param props.updatedAt - Rebuilds the stand-in after edits.
 * @param props.small - Mosaic tile inside a folder card: no label, no text.
 */
export function HomePreview({
  id,
  name,
  updatedAt,
  small = false,
}: {
  id: string;
  name: string;
  updatedAt: number;
  small?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "240px 0px" });
  const pictured = canSnapshot(name);
  const snapshot = useSnapshot(pictured && inView ? id : undefined);
  const fallback = useFallback(id, name, updatedAt, inView && !snapshot);
  const kind = kindOf(name);

  return (
    <div
      ref={ref}
      className={cn("home-preview", small && "home-preview--small")}
      data-kind={kind}
    >
      <div className="home-preview__art" aria-hidden>
        <FileIcon name={name} unsized className="home-preview__glyph" />
        {small ? null : (
          <span className="home-preview__label">
            {pictured ? KIND_LABEL[kind] : "Hidden — may hold secrets"}
          </span>
        )}
      </div>
      {fallback?.type === "text" && !small ? (
        <div
          className={cn(
            "home-preview__page",
            CODE_KINDS.has(kind) && "home-preview__page--code",
          )}
          aria-hidden
        >
          {fallback.lines.map((line, i) => (
            <TextLine key={i} line={line} markdown={kind === "markdown"} />
          ))}
        </div>
      ) : null}
      {fallback?.type === "image" ? (
        <FadeImage
          src={fallback.url}
          className="home-preview__image home-preview__image--stand-in"
        />
      ) : null}
      {snapshot ? (
        <FadeImage src={snapshot.url} className="home-preview__image" />
      ) : null}
    </div>
  );
}

function TextLine({ line, markdown }: { line: string; markdown: boolean }) {
  const heading = markdown ? /^(#{1,6})\s+(.*)$/.exec(line) : null;
  if (heading) {
    return (
      <span
        className={cn(
          "home-preview__line",
          heading[1].length === 1
            ? "home-preview__line--title"
            : "home-preview__line--heading",
        )}
      >
        {heading[2]}
      </span>
    );
  }
  return <span className="home-preview__line">{line || " "}</span>;
}

/** An image that fades in once decoded, instead of painting in rows. */
function FadeImage({ src, className }: { src: string; className: string }) {
  const [loaded, setLoaded] = React.useState<string | null>(null);
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      onLoad={() => setLoaded(src)}
      className={cn(className, loaded === src && "home-preview__image--loaded")}
    />
  );
}
