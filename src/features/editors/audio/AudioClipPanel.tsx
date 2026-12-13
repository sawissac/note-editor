import {
  IconArrowLeft,
  IconArrowRight,
  IconCopy,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconScissors,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  type AudioClip,
  clipLength,
  fitFades,
  formatTime,
  MIN_CLIP_SECONDS,
} from "@/lib/audio-project";
import { TimeField } from "@/features/editors/audio/audio-ui";
import { AudioStrip } from "@/features/editors/audio/AudioStrip";
import { ClipPlayhead } from "@/features/editors/audio/ClipPlayhead";
import {
  type ClipPlayer,
  usePlayer,
} from "@/features/editors/audio/clip-player";

/** Volume range offered per clip, in decibels. */
const GAIN_MIN = -24;
const GAIN_MAX = 12;

/**
 * The selected clip's tools, pinned at the bottom of the `.audio` pane
 * above the dock: play it alone,
 * split it at the cursor, duplicate, move it left / right or delete it;
 * trim it on a strip of its whole sound; type exact start / end times and
 * fade lengths; set its volume. Rendered by {@link AudioEditor} for the
 * selected block (remounted per clip).
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: stateless apart from the volume slider's value while
 * it is dragged (committed on release, so a drag is one undo step). Every
 * change goes up through `onChange` as a whole new clip.
 *
 * Accessibility: a labelled region; every action is a labelled icon
 * button with its shortcut in the tooltip. The strip's handles are
 * sliders.
 *
 * Test ids: root `audio-clip-panel`, `audio-clip-panel-name-message`,
 * `audio-clip-panel-length-message`, `audio-clip-panel-play-button`,
 * `audio-clip-panel-split-button`, `audio-clip-panel-duplicate-button`,
 * `audio-clip-panel-move-left-button`, `audio-clip-panel-move-right-button`,
 * `audio-clip-panel-delete-button`, `audio-clip-panel-strip` (and its
 * `-start-slider` / `-end-slider`), `audio-clip-panel-start-input`,
 * `audio-clip-panel-end-input`, `audio-clip-panel-fade-in-input`,
 * `audio-clip-panel-fade-out-input`, `audio-clip-panel-volume-slider`.
 *
 * CSS classes: `audio-panel` and its `__head`, `__index`, `__name`,
 * `__length`, `__actions`, `__fields` elements; `audio-strip__playhead`.
 *
 * Edge cases:
 * - Split is off until the cursor sits inside the clip, at least
 *   {@link MIN_CLIP_SECONDS} from either end.
 * - Fades are capped so together they never outlast the clip.
 */
export function AudioClipPanel({
  clip,
  index,
  count,
  duration,
  peaks,
  cursor,
  isDark,
  disabled,
  player,
  onChange,
  onCursor,
  onPlay,
  onSplit,
  onDuplicate,
  onMove,
  onDelete,
}: AudioClipPanelProps) {
  const playing = usePlayer(
    player,
    (s) =>
      s.playing &&
      s.scope !== null &&
      s.scope !== "all" &&
      s.scope.clipId === clip.id,
  );
  const [gainDraft, setGainDraft] = React.useState<number | null>(null);
  const length = clipLength(clip);
  const canSplit =
    cursor !== null &&
    cursor - clip.start >= MIN_CLIP_SECONDS &&
    clip.end - cursor >= MIN_CLIP_SECONDS;

  const action = (
    testId: string,
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
    off = false,
  ) => (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      disabled={disabled || off}
      data-testid={`audio-clip-panel-${testId}`}
      onClick={onClick}
    >
      {icon}
    </Button>
  );

  return (
    <section
      className="audio-panel"
      aria-label={`Clip ${index + 1}: ${clip.name}`}
      data-testid="audio-clip-panel"
    >
      <div className="audio-panel__head">
        <span className="audio-panel__index" aria-hidden>
          {index + 1}
        </span>
        <span
          className="audio-panel__name"
          title={clip.name}
          data-testid="audio-clip-panel-name-message"
        >
          {clip.name}
        </span>
        <span
          className="audio-panel__length"
          data-testid="audio-clip-panel-length-message"
        >
          {formatTime(length, 2)}
        </span>
        <div className="audio-panel__actions">
          <Button
            type="button"
            variant={playing ? "default" : "outline"}
            size="sm"
            data-testid="audio-clip-panel-play-button"
            onClick={onPlay}
          >
            {playing ? (
              <IconPlayerPauseFilled aria-hidden className="pane-icon" />
            ) : (
              <IconPlayerPlayFilled aria-hidden className="pane-icon" />
            )}
            {playing ? "Pause" : "Play clip"}
          </Button>
          {action(
            "split-button",
            canSplit
              ? "Split at the cursor (S)"
              : "Split — click the waveform where to cut first",
            <IconScissors aria-hidden />,
            onSplit,
            !canSplit,
          )}
          {action(
            "duplicate-button",
            "Duplicate (⌘D)",
            <IconCopy aria-hidden />,
            onDuplicate,
          )}
          {action(
            "move-left-button",
            "Move left (⌥←)",
            <IconArrowLeft aria-hidden />,
            () => onMove(-1),
            index === 0,
          )}
          {action(
            "move-right-button",
            "Move right (⌥→)",
            <IconArrowRight aria-hidden />,
            () => onMove(1),
            index === count - 1,
          )}
          {action(
            "delete-button",
            "Delete (Del)",
            <IconTrash aria-hidden />,
            onDelete,
          )}
        </div>
      </div>

      <AudioStrip
        peaks={peaks}
        duration={duration}
        start={clip.start}
        end={clip.end}
        cursor={cursor}
        isDark={isDark}
        label={clip.name}
        testId="audio-clip-panel-strip"
        disabled={disabled}
        onTrim={(start, end) => onChange(fitFades({ ...clip, start, end }))}
        onCursor={onCursor}
      >
        <ClipPlayhead
          player={player}
          clipId={clip.id}
          start={0}
          length={duration}
          className="audio-strip__playhead"
        />
      </AudioStrip>

      <div className="audio-panel__fields">
        <TimeField
          label="Start"
          testId="audio-clip-panel-start-input"
          value={clip.start}
          max={clip.end - MIN_CLIP_SECONDS}
          onCommit={(start) => onChange(fitFades({ ...clip, start }))}
        />
        <TimeField
          label="End"
          testId="audio-clip-panel-end-input"
          value={clip.end}
          max={duration}
          onCommit={(end) =>
            onChange(
              fitFades({
                ...clip,
                end: Math.max(clip.start + MIN_CLIP_SECONDS, end),
              }),
            )
          }
        />
        <TimeField
          label="Fade in"
          testId="audio-clip-panel-fade-in-input"
          value={clip.fadeIn}
          max={length}
          onCommit={(fadeIn) => onChange(fitFades({ ...clip, fadeIn }))}
        />
        <TimeField
          label="Fade out"
          testId="audio-clip-panel-fade-out-input"
          value={clip.fadeOut}
          max={length - clip.fadeIn}
          onCommit={(fadeOut) => onChange(fitFades({ ...clip, fadeOut }))}
        />
      </div>
      <Slider
        label="Volume"
        min={GAIN_MIN}
        max={GAIN_MAX}
        step={0.5}
        value={gainDraft ?? clip.gainDb}
        disabled={disabled}
        formatValue={(v) => (v > 0 ? `+${v} dB` : `${v} dB`)}
        data-testid="audio-clip-panel-volume-slider"
        onValueChange={setGainDraft}
        onValueCommit={(gainDb) => {
          setGainDraft(null);
          if (gainDb !== clip.gainDb) onChange({ ...clip, gainDb });
        }}
      />
    </section>
  );
}

export type AudioClipPanelProps = {
  clip: AudioClip;
  /** Place on the track, from 0. */
  index: number;
  /** How many clips the track has. */
  count: number;
  /** Length of the clip's whole sound, in seconds. */
  duration: number;
  /** The sound's loudness outline, for the strip. */
  peaks: Float32Array;
  /** Where Split cuts, in seconds into the sound; null when not here. */
  cursor: number | null;
  isDark: boolean;
  /** Something is loading or exporting: no edits for now. */
  disabled: boolean;
  player: ClipPlayer;
  /** The clip with an edit applied (trim, volume, fades). */
  onChange: (clip: AudioClip) => void;
  /** The strip was clicked at `time` seconds into the sound. */
  onCursor: (time: number) => void;
  /** Play this clip alone, or pause it. */
  onPlay: () => void;
  onSplit: () => void;
  onDuplicate: () => void;
  /** Move left (−1) or right (+1) one place. */
  onMove: (delta: -1 | 1) => void;
  onDelete: () => void;
};
