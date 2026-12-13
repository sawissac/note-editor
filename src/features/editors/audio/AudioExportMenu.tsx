import { IconDownload, IconFilePlus } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BITRATES, defaultBitrate } from "@/lib/audio-codec";
import { AUDIO_FORMATS, type AudioFormat } from "@/lib/audio-formats";
import type { AudioOutput } from "@/lib/audio-project";

/**
 * The clip list's Export button: a popover to pick the joined file's format
 * (only those this browser can write) and, for lossy ones, its bitrate;
 * then download it, or save it as a new `.audio` file beside this one. The
 * choice is stored in the file, so downloading it from the explorer uses
 * it too.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: controlled — the format and bitrate are the editor's
 * `output`; changing them calls `onOutputChange`. The joining and encoding
 * are the editor's (`onDownload`, `onSaveCopy`).
 *
 * Accessibility: the trigger is a labelled button; the popover traps focus
 * and closes on Escape.
 *
 * Test ids: `audio-export-menu-trigger`, `audio-export-menu-content`,
 * `audio-export-menu-format-select`, `audio-export-menu-bitrate-select`,
 * `audio-export-menu-download-button`, `audio-export-menu-save-copy-button`.
 *
 * CSS classes: `audio-export` and its `__fields`, `__actions`, `__action`
 * elements; form fields reuse `pane-field`.
 *
 * Edge cases:
 * - The stored format can't be written here (e.g. AAC in Firefox) → the
 *   list starts on WAV and says why.
 */
export function AudioExportMenu({
  formats,
  output,
  disabled,
  onOutputChange,
  onDownload,
  onSaveCopy,
}: AudioExportMenuProps) {
  const [open, setOpen] = React.useState(false);
  const writable = formats.includes(output.format);
  const format = writable ? output.format : "wav";
  const info = AUDIO_FORMATS[format];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          disabled={disabled}
          data-testid="audio-export-menu-trigger"
        >
          <IconDownload aria-hidden className="pane-icon" />
          Export
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="audio-export"
        data-testid="audio-export-menu-content"
      >
        <PopoverHeader>
          <PopoverTitle>Export joined audio</PopoverTitle>
          <PopoverDescription>
            Every clip in order, as one file.
          </PopoverDescription>
        </PopoverHeader>
        <div className="audio-export__fields">
          <div className="pane-field">
            <span className="pane-field__label">Format</span>
            <Select
              value={format}
              onValueChange={(v) =>
                onOutputChange({
                  format: v as AudioFormat,
                  bitrate: defaultBitrate(v as AudioFormat),
                })
              }
            >
              <SelectTrigger
                size="sm"
                className="pane-field__select"
                aria-label="Format"
                data-testid="audio-export-menu-format-select"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {formats.map((f) => (
                  <SelectItem key={f} value={f}>
                    {AUDIO_FORMATS[f].label} (.{AUDIO_FORMATS[f].ext})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {info.lossy ? (
            <div className="pane-field">
              <span className="pane-field__label">Bitrate</span>
              <Select
                value={String(output.bitrate)}
                onValueChange={(v) =>
                  onOutputChange({ format, bitrate: Number(v) })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="pane-field__select"
                  aria-label="Bitrate"
                  data-testid="audio-export-menu-bitrate-select"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BITRATES.map((b) => (
                    <SelectItem key={b} value={String(b)}>
                      {b / 1000} kbps
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <p className="pane-field__hint">Lossless: no detail is lost.</p>
          )}
          {!writable ? (
            <p className="pane-field__hint">
              This browser can't write {AUDIO_FORMATS[output.format].label}.
            </p>
          ) : null}
        </div>
        <div className="audio-export__actions">
          <Button
            type="button"
            size="sm"
            className="audio-export__action"
            data-testid="audio-export-menu-download-button"
            onClick={() => {
              setOpen(false);
              onDownload(format);
            }}
          >
            <IconDownload aria-hidden className="pane-icon" />
            Download .{info.ext}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="audio-export__action"
            data-testid="audio-export-menu-save-copy-button"
            onClick={() => {
              setOpen(false);
              onSaveCopy(format);
            }}
          >
            <IconFilePlus aria-hidden className="pane-icon" />
            Save as new .audio file
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export type AudioExportMenuProps = {
  /** Formats this browser can write. */
  formats: readonly AudioFormat[];
  /** The format and bitrate stored in the file. */
  output: AudioOutput;
  disabled: boolean;
  onOutputChange: (output: AudioOutput) => void;
  /** Join the clips into `format` and download the result. */
  onDownload: (format: AudioFormat) => void;
  /** Join the clips into `format` and add it as a new `.audio` file. */
  onSaveCopy: (format: AudioFormat) => void;
};
