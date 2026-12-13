import {
  IconAlertTriangle,
  IconMicrophone,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";
import WaveSurfer from "wavesurfer.js";
import RecordPlugin from "wavesurfer.js/dist/plugins/record.esm.js";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTime } from "@/lib/audio-project";
import { cn } from "@/lib/cn";

type Phase = "idle" | "recording" | "paused";

/**
 * Records from a microphone with a small live, scrolling waveform: pick an
 * input, start, pause / resume, stop (hands the recording up) or cancel.
 * Used by {@link AudioEditor}, pinned at the bottom of the pane in place of
 * the dock: each take becomes a new clip.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: owns a small WaveSurfer instance with the Record
 * plugin; the microphone opens on Start and closes on Stop, Cancel or
 * unmount. Device names appear once the browser has granted the mic.
 * The recording is whatever the browser's MediaRecorder writes (WebM /
 * Opus in Chrome, Ogg in Firefox, MP4 / AAC in Safari).
 *
 * Accessibility: labelled buttons; the elapsed time is a live status.
 *
 * Test ids: root `audio-recorder`, `audio-recorder-device-select`,
 * `audio-recorder-start-button`, `audio-recorder-pause-button`,
 * `audio-recorder-stop-button`, `audio-recorder-cancel-button`,
 * `audio-recorder-time-message`, `audio-recorder-error-message`.
 *
 * CSS classes: `audio-recorder` and its `__wave`, `__row`, `__time`,
 * `__dot` (`--live`), `__device`, `__spacer`, `__error` elements.
 *
 * Edge cases:
 * - Mic blocked or missing → an error line; Start stays available to retry.
 *
 * Dependencies: `wavesurfer.js` Record plugin.
 */
export function AudioRecorder({ title, onDone, onCancel }: AudioRecorderProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const recordRef = React.useRef<RecordPlugin | null>(null);
  const cancelled = React.useRef(false);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [elapsed, setElapsed] = React.useState(0);
  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = React.useState<string>("default");
  const [error, setError] = React.useState<string | null>(null);

  const latest = React.useRef({ onDone });
  latest.current = { onDone };

  const loadDevices = React.useCallback(() => {
    void RecordPlugin.getAvailableAudioDevices()
      .then((list) => setDevices(list.filter((d) => d.deviceId)))
      .catch(() => setDevices([]));
  }, []);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    cancelled.current = false;
    const css = getComputedStyle(host);
    const ws = WaveSurfer.create({
      container: host,
      height: 40,
      waveColor: css.getPropertyValue("--app-error").trim() || "#c0392b",
      interact: false,
    });
    const record = ws.registerPlugin(
      RecordPlugin.create({
        renderRecordedAudio: false,
        scrollingWaveform: true,
      }),
    );
    recordRef.current = record;
    record.on("record-progress", (ms: number) => setElapsed(ms / 1000));
    record.on("record-end", (blob: Blob) => {
      setPhase("idle");
      if (!cancelled.current) latest.current.onDone(blob);
    });
    loadDevices();
    return () => {
      cancelled.current = true;
      recordRef.current = null;
      ws.destroy();
    };
  }, [loadDevices]);

  const start = async () => {
    const record = recordRef.current;
    if (!record) return;
    setError(null);
    setElapsed(0);
    try {
      await record.startRecording(
        deviceId === "default" ? undefined : { deviceId },
      );
      setPhase("recording");
      // Labels are only readable once the mic is allowed.
      loadDevices();
    } catch (e) {
      setError(
        e instanceof Error && e.name === "NotAllowedError"
          ? "Microphone access was blocked. Allow it in the browser's site settings, then try again."
          : `Could not start recording: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  };

  const togglePause = () => {
    const record = recordRef.current;
    if (!record) return;
    if (phase === "recording") {
      record.pauseRecording();
      setPhase("paused");
    } else if (phase === "paused") {
      record.resumeRecording();
      setPhase("recording");
    }
  };

  const stop = () => recordRef.current?.stopRecording();

  const cancel = () => {
    cancelled.current = true;
    if (phase !== "idle") recordRef.current?.stopRecording();
    onCancel();
  };

  return (
    <div className="audio-recorder" data-testid="audio-recorder">
      <div className="audio-recorder__row">
        <span
          aria-hidden
          className={cn(
            "audio-recorder__dot",
            phase === "recording" && "audio-recorder__dot--live",
          )}
        />
        <strong>{title}</strong>
        <span className="audio-recorder__spacer" />
        <span
          className="audio-recorder__time"
          role="status"
          data-testid="audio-recorder-time-message"
        >
          {formatTime(elapsed, 1)}
        </span>
      </div>
      <div ref={hostRef} className="audio-recorder__wave" />
      <div className="audio-recorder__row">
        <Select
          value={deviceId}
          onValueChange={setDeviceId}
          disabled={phase !== "idle"}
        >
          <SelectTrigger
            size="sm"
            className="audio-recorder__device"
            aria-label="Microphone"
            data-testid="audio-recorder-device-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="default">Default microphone</SelectItem>
            {devices
              .filter((d) => d.deviceId !== "default")
              .map((d, i) => (
                <SelectItem key={d.deviceId} value={d.deviceId}>
                  {d.label || `Microphone ${i + 1}`}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <span className="audio-recorder__spacer" />
        {phase === "idle" ? (
          <Button
            type="button"
            size="sm"
            data-testid="audio-recorder-start-button"
            onClick={() => void start()}
          >
            <IconMicrophone aria-hidden className="pane-icon" />
            Start
          </Button>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="audio-recorder-pause-button"
              onClick={togglePause}
            >
              {phase === "paused" ? (
                <IconPlayerPlay aria-hidden className="pane-icon" />
              ) : (
                <IconPlayerPause aria-hidden className="pane-icon" />
              )}
              {phase === "paused" ? "Resume" : "Pause"}
            </Button>
            <Button
              type="button"
              size="sm"
              data-testid="audio-recorder-stop-button"
              onClick={stop}
            >
              <IconPlayerStop aria-hidden className="pane-icon" />
              Stop
            </Button>
          </>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          data-testid="audio-recorder-cancel-button"
          onClick={cancel}
        >
          <IconX aria-hidden className="pane-icon" />
          Cancel
        </Button>
      </div>
      {error ? (
        <p
          className="audio-recorder__error"
          role="alert"
          data-testid="audio-recorder-error-message"
        >
          <IconAlertTriangle aria-hidden className="pane-icon" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type AudioRecorderProps = {
  /** Heading on the recorder, e.g. "Record into this file". */
  title: string;
  /** Called with the finished recording when Stop is pressed. */
  onDone: (recording: Blob) => void;
  /** Called when Cancel is pressed; any take in progress is dropped. */
  onCancel: () => void;
};
