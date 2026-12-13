import * as React from "react";

import { formatTime, MIN_CLIP_SECONDS } from "@/lib/audio-project";
import { cn } from "@/lib/cn";
import { usePeaksCanvas } from "@/features/editors/audio/use-peaks-canvas";

type Side = "start" | "end";

/** Arrow-key step on a handle, in seconds (Shift: ×10). */
const KEY_STEP = 0.1;

/**
 * The trim strip in the clip panel: the clip's whole sound drawn small,
 * the parts the clip leaves out shaded, a handle at each end to trim it,
 * and a cursor line where it was last clicked (Split cuts there).
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: while a handle is dragged the strip shows the new
 * range itself and reports it once, on release (`onTrim`), so a drag is
 * one undo step. Clicking or dragging elsewhere moves the cursor
 * (`onCursor`), held inside the kept part. Redraws when the sound, its
 * size or the theme changes; the bars use the `--app-accent` token.
 *
 * Accessibility: each handle is a focusable `slider` with its time as the
 * value text. ← / → move it 0.1 s (Shift: 1 s), Home / End to its limit.
 *
 * Test ids: from `testId` — `${testId}`, `${testId}-start-slider`,
 * `${testId}-end-slider`.
 *
 * CSS classes: `audio-strip` and its `__canvas`, `__shade`
 * (`--before`, `--after`), `__handle` (`--start`, `--end`), `__cursor`
 * elements; `audio-strip--disabled`.
 *
 * Edge cases:
 * - A trim never leaves less than {@link MIN_CLIP_SECONDS}.
 * - `peaks` all zero (silence) → a flat 1 px line.
 *
 * @example
 * ```tsx
 * <AudioStrip
 *   peaks={peaks}
 *   duration={buffer.duration}
 *   start={clip.start}
 *   end={clip.end}
 *   cursor={cursor}
 *   isDark={isDark}
 *   label={clip.name}
 *   testId="audio-clip-panel-strip"
 *   onTrim={(start, end) => trim(clip.id, start, end)}
 *   onCursor={(t) => setCursor({ clipId: clip.id, time: t })}
 * />
 * ```
 */
export const AudioStrip = React.memo(function AudioStrip({
  peaks,
  duration,
  start,
  end,
  cursor,
  isDark,
  label,
  testId,
  disabled,
  onTrim,
  onCursor,
  children,
}: AudioStripProps) {
  const { wrapRef, canvasRef } = usePeaksCanvas(peaks, 0, 1, isDark);
  const [draft, setDraft] = React.useState<{ start: number; end: number }>();
  const shown = draft ?? { start, end };
  const pct = (t: number) => stripPercent(t, duration);

  const timeAt = (clientX: number) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    return (
      Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * duration
    );
  };
  const clampSide = (side: Side, t: number, range = shown) =>
    side === "start"
      ? Math.max(0, Math.min(t, range.end - MIN_CLIP_SECONDS))
      : Math.min(duration, Math.max(t, range.start + MIN_CLIP_SECONDS));
  const withSide = (side: Side, t: number, range = shown) => ({
    ...range,
    [side]: clampSide(side, t, range),
  });

  const handleProps = (side: Side) => ({
    role: "slider",
    tabIndex: disabled ? -1 : 0,
    "aria-label": `${side === "start" ? "Start" : "End"} of ${label}`,
    "aria-valuemin": 0,
    "aria-valuemax": Math.round(duration * 1000) / 1000,
    "aria-valuenow": Math.round(shown[side] * 1000) / 1000,
    "aria-valuetext": formatTime(shown[side], 2),
    "aria-disabled": disabled || undefined,
    "data-testid": `${testId}-${side}-slider`,
    className: cn(
      "audio-strip__handle",
      side === "start"
        ? "audio-strip__handle--start"
        : "audio-strip__handle--end",
    ),
    style: { left: pct(shown[side]) },
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.focus();
      setDraft({ start, end });
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draft) return;
      setDraft(withSide(side, timeAt(e.clientX), draft));
    },
    onPointerUp: () => {
      if (!draft) return;
      setDraft(undefined);
      if (draft.start !== start || draft.end !== end) {
        onTrim(draft.start, draft.end);
      }
    },
    onPointerCancel: () => setDraft(undefined),
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const step = KEY_STEP * (e.shiftKey ? 10 : 1);
      const now = { start, end };
      let next: { start: number; end: number } | null = null;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        next = withSide(side, now[side] - step, now);
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        next = withSide(side, now[side] + step, now);
      } else if (e.key === "Home") {
        next = withSide(side, 0, now);
      } else if (e.key === "End") {
        next = withSide(side, duration, now);
      }
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      if (next.start !== start || next.end !== end)
        onTrim(next.start, next.end);
    },
  });

  const scrubbing = React.useRef(false);
  const cursorTo = (clientX: number) =>
    onCursor(Math.min(end, Math.max(start, timeAt(clientX))));

  return (
    <div
      ref={wrapRef}
      className={cn("audio-strip", disabled && "audio-strip--disabled")}
      data-testid={testId}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        scrubbing.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        cursorTo(e.clientX);
      }}
      onPointerMove={(e) => {
        if (scrubbing.current) cursorTo(e.clientX);
      }}
      onPointerUp={() => {
        scrubbing.current = false;
      }}
      onPointerCancel={() => {
        scrubbing.current = false;
      }}
    >
      <canvas ref={canvasRef} className="audio-strip__canvas" aria-hidden />
      <span
        aria-hidden
        className="audio-strip__shade audio-strip__shade--before"
        style={{ width: pct(shown.start) }}
      />
      <span
        aria-hidden
        className="audio-strip__shade audio-strip__shade--after"
        style={{ left: pct(shown.end) }}
      />
      {cursor !== null && !draft ? (
        <span
          aria-hidden
          className="audio-strip__cursor"
          style={{ left: pct(cursor) }}
        />
      ) : null}
      {children}
      <div {...handleProps("start")} />
      <div {...handleProps("end")} />
    </div>
  );
});

/** `t` seconds as a CSS `left` / `width` inside a strip of `duration`. */
export function stripPercent(t: number, duration: number) {
  const d = duration > 0 ? duration : 1;
  return `${(Math.min(d, Math.max(0, t)) / d) * 100}%`;
}

export type AudioStripProps = {
  /** Loudness outline of the whole sound, 0–1 per slice (`stripPeaks`). */
  peaks: Float32Array;
  /** The sound's length in seconds. */
  duration: number;
  /** The kept part, in seconds into the sound. */
  start: number;
  end: number;
  /** Where Split would cut (seconds into the sound), or null. */
  cursor: number | null;
  /** Theme flag: redraws the bars in the new accent. */
  isDark: boolean;
  /** The clip's name, for the handles' labels. */
  label: string;
  /** Base test id; the handles derive theirs from it. */
  testId: string;
  disabled?: boolean;
  /** A handle was released (or moved by key) at a new range. */
  onTrim: (start: number, end: number) => void;
  /** The strip was clicked or dragged across, at `time` in the sound. */
  onCursor: (time: number) => void;
  /** Overlays, such as the playhead. */
  children?: React.ReactNode;
};
