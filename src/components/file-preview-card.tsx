import "@/styles/tag-chip.css";

import * as HoverCard from "@radix-ui/react-hover-card";
import { format } from "date-fns";
import * as React from "react";

import { TagChip } from "@/components/tag-chip";
import { FileIcon } from "@/lib/file-icons";
import { BINARY_KINDS, KIND_LABEL, kindOf } from "@/lib/file-types";
import { canSnapshot, useSnapshot } from "@/lib/snapshots";
import { storage } from "@/lib/storage";
import { formatBytes } from "@/lib/workspace-index";
import { useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";

const SECRET = new Set(["env", "apikeys"]);

/**
 * Hover preview for a file anywhere a file is listed (search results,
 * pickers, the Workspace hub): its Home snapshot when there is one, else
 * the first lines of a text file, plus kind, size, dates, path and tags.
 * Secret files never show content.
 *
 * Wrap the row: `<FilePreviewCard id={id}><button …/></FilePreviewCard>`.
 * The child must accept a ref (a DOM element).
 *
 * CSS: BEM block `file-preview` (`src/styles/tag-chip.css`).
 *
 * @param props.id - The file to preview.
 * @param props.side - Where the card opens; default right.
 */
export function FilePreviewCard({
  id,
  side = "right",
  children,
}: {
  id: string;
  side?: "top" | "right" | "bottom" | "left";
  children: React.ReactElement;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <HoverCard.Root openDelay={450} closeDelay={80} onOpenChange={setOpen}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side={side}
          align="start"
          sideOffset={8}
          collisionPadding={8}
          className="file-preview"
          data-testid={`file-preview-card-${id}`}
        >
          {open ? <PreviewBody id={id} /> : null}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

function PreviewBody({ id }: { id: string }) {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const tagIds = useAppSelector((s) => s.meta.fileTags[id]);
  const node = nodes[id];
  const kind = node ? kindOf(node.name) : "text";
  const pictured = !!node && canSnapshot(node.name);
  const snap = useSnapshot(pictured ? id : undefined);
  const [info, setInfo] = React.useState<{
    size: number;
    excerpt: string | null;
  } | null>(null);

  React.useEffect(() => {
    let live = true;
    void storage
      .getContent(id)
      .catch(() => null)
      .then((c) => {
        if (!live) return;
        const size =
          c == null ? 0 : typeof c === "string" ? c.length : c.byteLength;
        const excerpt =
          typeof c === "string" && !SECRET.has(kind) && !BINARY_KINDS.has(kind)
            ? c.split(/\r?\n/).slice(0, 12).join("\n").slice(0, 600)
            : null;
        setInfo({ size, excerpt });
      });
    return () => {
      live = false;
    };
  }, [id, kind]);

  if (!node) return null;
  const folder = getPath(nodes, node.parentId).join(" / ");
  return (
    <>
      {snap ? (
        <img src={snap.url} alt="" className="file-preview__image" />
      ) : info?.excerpt ? (
        <pre className="file-preview__excerpt">{info.excerpt}</pre>
      ) : null}
      <span className="file-preview__name">
        <FileIcon name={node.name} />
        {node.name}
      </span>
      <span className="file-preview__meta">
        {KIND_LABEL[kind]}
        {info ? ` · ${formatBytes(info.size)}` : ""}
        <br />
        Edited {format(node.updatedAt, "d MMM yyyy, HH:mm")}
        <br />
        Created {format(node.createdAt, "d MMM yyyy")}
        <br />
        {folder ? `In ${folder}` : "Top level"}
      </span>
      {tagIds?.length ? (
        <span className="file-preview__tags">
          {tagIds.map((t) =>
            tags[t] ? <TagChip key={t} tag={tags[t]} /> : null,
          )}
        </span>
      ) : null}
    </>
  );
}
