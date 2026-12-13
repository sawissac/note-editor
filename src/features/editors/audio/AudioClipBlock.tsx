import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as React from "react";

import { type AudioClip, clipLength, formatTime } from "@/lib/audio-project";
import { cn } from "@/lib/cn";
import { ClipPlayhead } from "@/features/editors/audio/ClipPlayhead";
import {
  type ClipPlayer,
  playheadIn,
  usePlayer,
} from "@/features/editors/audio/clip-player";
import { usePeaksCanvas } from "@/features/editors/audio/use-peaks-canvas";

/**
 * One clip on the `.audio` track: a block whose width follows the clip's
 * length, showing its number, name, length and the waveform of the part
 * it keeps. Blocks sit side by side in play order; drag one to move it.
 * Clicking selects it (its panel opens below the track) and puts the
 * cursor — where Split cuts — at the clicked point. Rendered by
 * {@link AudioEditor} inside its sortable track.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: stateless. Grows with the clip's length (`flex-grow`)
 * down to a minimum width, so short clips stay clickable. Scrolls itself
 * into view when it becomes selected or starts playing.
 *
 * Accessibility: the whole block is the drag handle (a `button` from dnd
 * kit): Space or Enter lifts it, ← / → move it, Space drops. Its label
 * reads its place, name and length.
 *
 * Test ids: `audio-clip-block-<clipId>-item`.
 *
 * CSS classes: `audio-block` (`--selected`, `--playing`, `--dragging`) and
 * its `__head`, `__index`, `__name`, `__length`, `__wave`, `__canvas`,
 * `__cursor`, `__playhead` elements.
 *
 * Edge cases:
 * - Very short clips keep the minimum width, so the track is not to scale
 *   for them.
 */
export function AudioClipBlock({
  clip,
  index,
  duration,
  peaks,
  cursor,
  selected,
  isDark,
  disabled,
  player,
  onPick,
}: AudioClipBlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: clip.id, disabled });
  const sounding = usePlayer(player, (s) => playheadIn(s, clip.id) !== null);
  const length = clipLength(clip);
  const { wrapRef, canvasRef } = usePeaksCanvas(
    peaks,
    clip.start / duration,
    clip.end / duration,
    isDark,
  );
  const itemRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (selected || sounding) {
      itemRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [selected, sounding]);

  /** Seconds into the sound under `clientX`, inside the kept part. */
  const timeAt = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect?.width) return clip.start;
    const at = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return clip.start + at * length;
  };

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        itemRef.current = node;
      }}
      // Drag position and length-based width are per-clip geometry.
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        flexGrow: Math.max(length, 0.01),
      }}
      className={cn(
        "audio-block",
        selected && "audio-block--selected",
        sounding && "audio-block--playing",
        isDragging && "audio-block--dragging",
      )}
      data-testid={`audio-clip-block-${clip.id}-item`}
      {...attributes}
      {...listeners}
      aria-label={`${index + 1}. ${clip.name}, ${formatTime(length, 1)}`}
      onClick={(e) => onPick(timeAt(e.clientX))}
    >
      <div className="audio-block__head">
        <span className="audio-block__index" aria-hidden>
          {index + 1}
        </span>
        <span className="audio-block__name" title={clip.name}>
          {clip.name}
        </span>
        <span className="audio-block__length">{formatTime(length, 1)}</span>
      </div>
      <div ref={wrapRef} className="audio-block__wave">
        <canvas ref={canvasRef} className="audio-block__canvas" aria-hidden />
        {cursor !== null && length > 0 ? (
          <span
            aria-hidden
            className="audio-block__cursor"
            style={{
              left: `${Math.min(1, Math.max(0, (cursor - clip.start) / length)) * 100}%`,
            }}
          />
        ) : null}
        <ClipPlayhead
          player={player}
          clipId={clip.id}
          start={clip.start}
          length={length}
          className="audio-block__playhead"
        />
      </div>
    </div>
  );
}

export type AudioClipBlockProps = {
  clip: AudioClip;
  /** Place on the track, from 0. */
  index: number;
  /** Length of the clip's whole sound, in seconds. */
  duration: number;
  /** The sound's loudness outline (`stripPeaks`). */
  peaks: Float32Array;
  /** Where Split cuts, in seconds into the sound; null when not here. */
  cursor: number | null;
  selected: boolean;
  isDark: boolean;
  /** Something is loading or exporting: no dragging for now. */
  disabled: boolean;
  player: ClipPlayer;
  /** Clicked: select the clip and put the cursor at `time` in its sound. */
  onPick: (time: number) => void;
};
