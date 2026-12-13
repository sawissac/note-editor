import "@/styles/tag-chip.css";

import { IconX } from "@tabler/icons-react";

import { cn } from "@/lib/cn";
import type { Tag } from "@/store/meta-slice";

/**
 * A tag as a small tinted pill. With `onRemove`, a × button drops it.
 *
 * CSS: BEM block `tag-chip` (`src/styles/tag-chip.css`), color modifier
 * `tag-chip--<color>`.
 *
 * @param props.tag - The tag to show.
 * @param props.onRemove - Shows a remove button when set.
 * @param props.testId - Root test id; the remove button gets `-remove-button`.
 */
export function TagChip({
  tag,
  onRemove,
  testId,
}: {
  tag: Tag;
  onRemove?: () => void;
  testId?: string;
}) {
  return (
    <span
      className={cn("tag-chip", `tag-chip--${tag.color}`)}
      data-testid={testId}
    >
      <span className="tag-chip__label">{tag.name}</span>
      {onRemove ? (
        <button
          type="button"
          className="tag-chip__remove"
          aria-label={`Remove tag ${tag.name}`}
          data-testid={testId ? `${testId}-remove-button` : undefined}
          onClick={onRemove}
        >
          <IconX aria-hidden className="size-2.5" />
        </button>
      ) : null}
    </span>
  );
}

/** A tag as a colored dot (tree rows, compact lists). */
export function TagDot({ tag }: { tag: Tag }) {
  return (
    <span
      className={cn("tag-dot", `tag-dot--${tag.color}`)}
      title={tag.name}
      aria-label={`Tag ${tag.name}`}
    />
  );
}
