import {
  type ClipPlayer,
  playheadIn,
  usePlayer,
} from "@/features/editors/audio/clip-player";

/**
 * The playhead line over a waveform, while `clipId` is the clip playing
 * (or paused). Its own component so only it re-renders every frame.
 *
 * @remarks
 * Status: stable — Type: internal
 *
 * State & behavior: reads the player's position each frame; `start` and
 * `length` (seconds into the sound) say which part of the sound the
 * waveform under it spans, so the line lands in the right place on a clip
 * block (its kept part) and on the trim strip (the whole sound).
 *
 * Accessibility: decorative (`aria-hidden`).
 *
 * CSS classes: none of its own — the caller passes its block's element
 * class (`audio-block__playhead`, `audio-strip__playhead`).
 */
export function ClipPlayhead({
  player,
  clipId,
  start,
  length,
  className,
}: {
  player: ClipPlayer;
  clipId: string;
  /** Where the waveform under the line starts, in seconds into the sound. */
  start: number;
  /** How many seconds of the sound that waveform spans. */
  length: number;
  className: string;
}) {
  const time = usePlayer(player, (s) => playheadIn(s, clipId));
  if (time === null || length <= 0) return null;
  const at = Math.min(1, Math.max(0, (time - start) / length));
  return (
    <span aria-hidden className={className} style={{ left: `${at * 100}%` }} />
  );
}
