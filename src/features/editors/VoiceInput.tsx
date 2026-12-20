import "@/styles/voice-input.css";
import { IconCheck, IconX } from "@tabler/icons-react";
import { m, useReducedMotion } from "motion/react";
import * as React from "react";

import { ShimmerText } from "@/components/craft/shimmer-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { enter, exit } from "@/lib/motion";

/** Bar width and the distance from one bar to the next, in CSS pixels. */
const BAR = 2.5;
const STEP = 5;
/** Time one bar covers; the line moves one `STEP` in it. */
const BAR_MS = 70;
/** With reduced motion the line moves in slow, whole steps instead. */
const BAR_MS_REDUCED = 250;
/** A new bar rises from a dot to its height over this long. */
const GROW_MS = 220;

/**
 * The message box while dictating: the voice as a line of bars gliding right
 * to left, the time, and cancel / done. Once done the line stands still
 * beside "Transcribing…" until the text is in and sent; cancel still works.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: owns the timer only; the caller owns the recording and
 * unmounts this when the text is in. Fades in and out, so render it inside
 * an `AnimatePresence`. Without `onDone` there is no check mark: the caller
 * stops the recording with its own control.
 *
 * Accessibility: focus moves to Done on open (when there is one), then to
 * the box itself once transcribing; Escape cancels throughout. "Recording"
 * and "Transcribing" are announced. The bars are decorative.
 *
 * Test ids: `voice-input`, `voice-input-cancel-button`,
 * `voice-input-done-button`, `voice-input-status-message`.
 *
 * CSS block: `voice-input` (`src/styles/voice-input.css`).
 *
 * @example
 * ```tsx
 * <AnimatePresence>
 *   {recording ? (
 *     <VoiceInput stream={stream} transcribing={false} onCancel={discard} onDone={finish} />
 *   ) : null}
 * </AnimatePresence>
 * ```
 */
export function VoiceInput({
  stream,
  transcribing,
  onCancel,
  onDone,
  compact = false,
  className,
}: {
  /**
   * The live microphone, or null when it can't be shared: the line is then
   * flat. The caller stops its tracks.
   */
  stream: MediaStream | null;
  /** Recording is over and the text is on its way: no Done, no timer. */
  transcribing: boolean;
  /** Fires on the X or Escape: throw the recording, or its text, away. */
  onCancel: () => void;
  /**
   * Fires on the check mark: stop recording, write the text and send it.
   * Leave out when something else stops the recording (the chat's
   * microphone toggle or Send): then there is no check mark.
   */
  onDone?: () => void;
  /**
   * Fits a one-line box (Ask AI, the Mermaid AI bar, the prompt form):
   * smaller buttons and line, a quieter focus ring.
   */
  compact?: boolean;
  /** Mixed onto the root; the parent places the box. */
  className?: string;
}) {
  const [seconds, setSeconds] = React.useState(0);
  const rootRef = React.useRef<HTMLDivElement>(null);

  /** Done had the focus and is gone; keep Escape working. */
  React.useEffect(() => {
    if (transcribing) rootRef.current?.focus();
  }, [transcribing]);

  React.useEffect(() => {
    const start = performance.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((performance.now() - start) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <m.div
      ref={rootRef}
      tabIndex={-1}
      className={cn(
        "voice-input",
        transcribing && "voice-input--transcribing",
        compact && "voice-input--compact",
        className,
      )}
      role="group"
      aria-label="Voice input"
      data-testid="voice-input"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: enter }}
      exit={{ opacity: 0, transition: exit }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
    >
      <VoiceWave stream={stream} still={transcribing} />
      <span
        className="voice-input__status"
        role="status"
        data-testid="voice-input-status-message"
      >
        {transcribing ? "Transcribing" : "Recording"}
      </span>
      {transcribing ? (
        <span className="voice-input__label" aria-hidden>
          <ShimmerText>Transcribing…</ShimmerText>
        </span>
      ) : (
        <span className="voice-input__time" aria-hidden>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="voice-input__button"
        aria-label={transcribing ? "Cancel, do not send" : "Cancel recording"}
        title={transcribing ? "Don't send (Esc)" : "Cancel (Esc)"}
        data-testid="voice-input-cancel-button"
        onClick={onCancel}
      >
        <IconX aria-hidden className="pane-icon" />
      </Button>
      {transcribing || !onDone ? null : (
        <Button
          type="button"
          size="icon-sm"
          className="voice-input__button"
          autoFocus
          aria-label="Finish recording and send"
          title="Done, send it"
          data-testid="voice-input-done-button"
          onClick={onDone}
        >
          <IconCheck aria-hidden className="pane-icon" />
        </Button>
      )}
    </m.div>
  );
}

/** What the voice line shows at one moment. */
type Wave = {
  /** Bar levels from 0 to 1, newest first. */
  bars: number[];
  /** Milliseconds since the newest bar was added. */
  sinceBar: number;
};

/** Draws `wave` over the whole canvas, in the element's text colour. */
function paintWave(canvas: HTMLCanvasElement, wave: Wave, reduce: boolean) {
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  /** Setting the size clears the canvas, so only when it changed. */
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  pen.fillStyle = getComputedStyle(canvas).color;
  const glide = reduce ? 1 : wave.sinceBar / BAR_MS;
  const visible = Math.ceil(width / STEP) + 2;
  for (let i = 0; i < visible; i++) {
    const age = reduce
      ? 1
      : Math.min((i * BAR_MS + wave.sinceBar) / GROW_MS, 1);
    const value = (wave.bars[i] ?? 0) * (1 - (1 - age) ** 3);
    const tall = BAR + value * (height - BAR);
    pen.globalAlpha = 0.35 + 0.65 * Math.min(value * 3, 1);
    pen.beginPath();
    pen.roundRect(
      width - (i + glide) * STEP,
      (height - tall) / 2,
      BAR,
      tall,
      BAR / 2,
    );
    pen.fill();
  }
}

/** How loud `stream` is, from 0 to 1, whenever asked. */
function loudnessMeter(stream: MediaStream) {
  const audio = new AudioContext();
  void audio.resume();
  const source = audio.createMediaStreamSource(stream);
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read: () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const decibels = 10 * Math.log10(sum / samples.length + 1e-9);
      /** -55 dB (a quiet room) is flat, -12 dB (close, loud) is full. */
      return Math.min(Math.max((decibels + 55) / 43, 0), 1) ** 1.5;
    },
    close: () => {
      source.disconnect();
      void audio.close();
    },
  };
}

/**
 * The scrolling voice line on a canvas. Each bar is the loudness at one
 * moment; silence is a row of dots. Drawn by hand every frame because
 * wavesurfer's live waveform moves a bar at a time.
 */
function VoiceWave({
  stream,
  still,
}: {
  /** What to listen to; null draws a flat line. */
  stream: MediaStream | null;
  /** Recording is over: keep the last picture and stop moving. */
  still: boolean;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const waveRef = React.useRef<Wave>({ bars: [], sinceBar: 0 });
  const reduce = useReducedMotion() ?? false;

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wave = waveRef.current;

    if (still) {
      /** The line gets a new width when the buttons go; draw it to fit. */
      const observer = new ResizeObserver(() =>
        paintWave(canvas, wave, reduce),
      );
      observer.observe(canvas);
      return () => observer.disconnect();
    }

    const meter = stream ? loudnessMeter(stream) : null;
    const barMs = reduce ? BAR_MS_REDUCED : BAR_MS;
    let level = 0;
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      /** Capped, so a tab coming back does not replay the time away. */
      const dt = Math.min(Math.max(now - last, 0), 100);
      last = now;

      const loudness = meter?.read() ?? 0;
      /** Quick to rise, slower to fall, so syllables read as soft peaks. */
      level +=
        (loudness - level) * (1 - Math.exp(-dt / (loudness > level ? 25 : 90)));
      wave.sinceBar += dt;
      while (wave.sinceBar >= barMs) {
        wave.sinceBar -= barMs;
        wave.bars.unshift(level);
      }
      wave.bars.length = Math.min(
        wave.bars.length,
        Math.ceil(canvas.clientWidth / STEP) + 2,
      );
      paintWave(canvas, wave, reduce);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      meter?.close();
    };
  }, [stream, still, reduce]);

  return <canvas ref={canvasRef} className="voice-input__wave" aria-hidden />;
}
