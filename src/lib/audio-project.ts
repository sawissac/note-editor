/**
 * The clip list an `.audio` file holds: sounds (recordings, imported
 * files) kept exactly as they came, and an ordered list of clips that each
 * play a part of one of them. Joining the clips in order gives the file's
 * audio. Cuts, trims, volume and fades only change the list — the sounds
 * themselves are never re-encoded, so undoing a trim brings back every
 * sample.
 *
 * Pure data and maths: no Web Audio, no library. Rendering lives in
 * `@/lib/audio-mix`.
 *
 * File layout (integers little-endian):
 *
 * | Offset | Size | Content                                         |
 * | ------ | ---- | ----------------------------------------------- |
 * | 0      | 8    | `BENTOAUD` ({@link AUDIO_PROJECT_MAGIC})        |
 * | 8      | 4    | layout version ({@link LAYOUT_VERSION})         |
 * | 12     | 4    | manifest length `n`                             |
 * | 16     | n    | manifest, UTF-8 JSON ({@link Manifest})         |
 * | 16 + n | …    | each sound's original bytes, in manifest order  |
 *
 * The transcript (`AudioProject.transcript`) and the saved note's id
 * (`AudioProject.note`) are optional manifest fields: files without them
 * read as before, so the layout version stays 1.
 *
 * A plain sound file (an import, or a file from before clip lists) reads as
 * one clip covering all of it, and stays a plain file until it is edited.
 */

import {
  AUDIO_PROJECT_MAGIC,
  type AudioFormat,
  isAudioProject,
  sniffAudioFormat,
} from "@/lib/audio-formats";

/** One piece of the joined audio: part of a sound, with its own volume. */
export type AudioClip = {
  id: string;
  /** The {@link AudioSource} it plays. Split halves share one. */
  sourceId: string;
  /** Shown in the list: the file name, or "Recording 2". */
  name: string;
  /** Where the kept part starts and ends in the sound, in seconds. */
  start: number;
  end: number;
  /** Volume change in decibels; 0 plays the sound as it is. */
  gainDb: number;
  /** Fade lengths in seconds; 0 for none. */
  fadeIn: number;
  fadeOut: number;
};

/** A recording or imported file, stored byte for byte. */
export type AudioSource = {
  id: string;
  name: string;
  /** Sniffed from the bytes; null when the browser decoded it anyway. */
  format: AudioFormat | null;
  /** Read when the sound is first decoded; null until then. */
  sampleRate: number | null;
  duration: number | null;
  bytes: ArrayBuffer;
};

/**
 * What the joined clips say, as Markdown: written by Whisper on the device
 * ("Transcribe" in the side panel), corrected by AI when the workspace has
 * a key, then edited by the user.
 */
export type AudioTranscript = {
  /** Empty when no speech was heard. */
  markdown: string;
  /** Whisper's own words, before any AI correction; kept to correct again. */
  heard?: string;
  /** The model that corrected `markdown`; absent: as Whisper heard it. */
  fixedBy?: string;
  /**
   * {@link clipsSignature} of the clips it was written from, to tell when
   * they have changed since.
   */
  clips: string;
  at: number;
};

/**
 * The Markdown note the transcript was last saved to ("Save as
 * Markdown"), by workspace id so it survives a rename or move; saving again
 * updates it.
 */
export type AudioNoteRef = { fileId: string; at: number };

/** The format downloads and exports of the joined audio use. */
export type AudioOutput = { format: AudioFormat; bitrate: number };

export type AudioProject = {
  clips: AudioClip[];
  sources: AudioSource[];
  output: AudioOutput;
  /** Absent until the joined clips are first transcribed. */
  transcript?: AudioTranscript;
  /** Absent until the transcript is first saved as a note. */
  note?: AudioNoteRef;
};

/** The JSON part of the file: everything but the sounds' bytes. */
type Manifest = {
  clips: AudioClip[];
  output: AudioOutput;
  transcript?: AudioTranscript;
  note?: AudioNoteRef;
  sources: (Omit<AudioSource, "bytes"> & { length: number })[];
};

export const LAYOUT_VERSION = 1;
const HEADER_BYTES = 16;

/** Trims and splits never leave a clip shorter than this (seconds). */
export const MIN_CLIP_SECONDS = 0.05;

/** Lossless or universally playable: a plain file of these keeps its format. */
const KEEP_FORMATS: readonly AudioFormat[] = ["wav", "mp3", "flac"];

export const DEFAULT_OUTPUT: AudioOutput = { format: "mp3", bitrate: 192_000 };

export function newId() {
  return crypto.randomUUID();
}

/** A clip playing all of `source`. */
export function clipOf(source: AudioSource, name = source.name): AudioClip {
  return {
    id: newId(),
    sourceId: source.id,
    name,
    start: 0,
    // Unknown until decoded; the editor clamps it to the real length.
    end: source.duration ?? Number.POSITIVE_INFINITY,
    gainDb: 0,
    fadeIn: 0,
    fadeOut: 0,
  };
}

/**
 * The clip list in `bytes`. A plain sound becomes one clip named `name`
 * (its extension dropped); empty bytes give an empty list.
 *
 * @throws When the bytes are a clip list from a newer layout, or damaged.
 */
export function readProject(bytes: ArrayBuffer, name: string): AudioProject {
  if (!bytes.byteLength) {
    return { clips: [], sources: [], output: DEFAULT_OUTPUT };
  }
  if (!isAudioProject(bytes)) {
    const format = sniffAudioFormat(bytes);
    const source: AudioSource = {
      id: newId(),
      name: stripExtension(name),
      format,
      sampleRate: null,
      duration: null,
      bytes,
    };
    return {
      clips: [clipOf(source)],
      sources: [source],
      output: {
        format: format && KEEP_FORMATS.includes(format) ? format : "mp3",
        bitrate: DEFAULT_OUTPUT.bitrate,
      },
    };
  }
  const view = new DataView(bytes);
  const version = view.getUint32(8, true);
  if (version > LAYOUT_VERSION) {
    throw new Error("This file was saved by a newer version of the app.");
  }
  const length = view.getUint32(12, true);
  if (HEADER_BYTES + length > bytes.byteLength) {
    throw new Error("This file is damaged (its clip list is cut short).");
  }
  const manifest = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, HEADER_BYTES, length)),
  ) as Manifest;
  let offset = HEADER_BYTES + length;
  const sources = manifest.sources.map(({ length: size, ...rest }) => {
    const source = { ...rest, bytes: bytes.slice(offset, offset + size) };
    offset += size;
    return source;
  });
  const known = new Set(sources.map((s) => s.id));
  return {
    clips: manifest.clips.filter((c) => known.has(c.sourceId)),
    sources,
    output: manifest.output ?? DEFAULT_OUTPUT,
    transcript: manifest.transcript,
    note: manifest.note,
  };
}

/** `project` as `.audio` bytes; sounds no clip plays are left out. */
export function writeProject(project: AudioProject): ArrayBuffer {
  const used = new Set(project.clips.map((c) => c.sourceId));
  const sources = project.sources.filter((s) => used.has(s.id));
  const manifest: Manifest = {
    clips: project.clips,
    output: project.output,
    transcript: project.transcript,
    note: project.note,
    sources: sources.map(({ bytes, ...rest }) => ({
      ...rest,
      length: bytes.byteLength,
    })),
  };
  const json = new TextEncoder().encode(JSON.stringify(manifest));
  const total =
    HEADER_BYTES +
    json.byteLength +
    sources.reduce((n, s) => n + s.bytes.byteLength, 0);
  const out = new Uint8Array(total);
  for (let i = 0; i < AUDIO_PROJECT_MAGIC.length; i++) {
    out[i] = AUDIO_PROJECT_MAGIC.charCodeAt(i);
  }
  const view = new DataView(out.buffer);
  view.setUint32(8, LAYOUT_VERSION, true);
  view.setUint32(12, json.byteLength, true);
  out.set(json, HEADER_BYTES);
  let offset = HEADER_BYTES + json.byteLength;
  for (const source of sources) {
    out.set(new Uint8Array(source.bytes), offset);
    offset += source.bytes.byteLength;
  }
  return out.buffer;
}

/* ── Clip maths ───────────────────────────────────────────────────────── */

export const clipLength = (clip: AudioClip) =>
  Math.max(0, clip.end - clip.start);

/**
 * What the joined audio is made of — each clip's sound and kept part — as
 * a short string: equal strings, same words. Volume and fades don't count.
 */
export const clipsSignature = (clips: readonly AudioClip[]) =>
  clips
    .map((c) => `${c.sourceId}:${c.start.toFixed(2)}-${c.end.toFixed(2)}`)
    .join("|");

/** Length of the joined audio, in seconds. */
export const totalLength = (clips: readonly AudioClip[]) =>
  clips.reduce((n, c) => n + clipLength(c), 0);

/** Where each clip starts in the joined audio. */
export function clipOffsets(clips: readonly AudioClip[]) {
  const out: number[] = [];
  let at = 0;
  for (const clip of clips) {
    out.push(at);
    at += clipLength(clip);
  }
  return out;
}

/**
 * The clip playing at `time` in the joined audio, and how far into it (in
 * seconds from the clip's start). Null past the end.
 */
export function locate(clips: readonly AudioClip[], time: number) {
  let at = 0;
  for (let index = 0; index < clips.length; index++) {
    const length = clipLength(clips[index]);
    if (time < at + length) return { index, local: Math.max(0, time - at) };
    at += length;
  }
  return null;
}

/**
 * `clip` cut in two at `at` (seconds into its sound). The first half keeps
 * the fade-in, the second the fade-out. Null when either half would be
 * shorter than {@link MIN_CLIP_SECONDS}.
 */
export function splitClip(
  clip: AudioClip,
  at: number,
): [AudioClip, AudioClip] | null {
  if (at - clip.start < MIN_CLIP_SECONDS || clip.end - at < MIN_CLIP_SECONDS) {
    return null;
  }
  const first = fitFades({ ...clip, end: at, fadeOut: 0 });
  const second = fitFades({ ...clip, id: newId(), start: at, fadeIn: 0 });
  return [first, second];
}

/** Fades shortened so together they never outlast the clip. */
export function fitFades(clip: AudioClip): AudioClip {
  const length = clipLength(clip);
  const fadeIn = Math.max(0, Math.min(clip.fadeIn, length));
  const fadeOut = Math.max(0, Math.min(clip.fadeOut, length - fadeIn));
  return fadeIn === clip.fadeIn && fadeOut === clip.fadeOut
    ? clip
    : { ...clip, fadeIn, fadeOut };
}

/** Plays its whole sound untouched (so the sound's bytes can stand in). */
export function isUntouched(clip: AudioClip, source: AudioSource) {
  return (
    clip.start <= 0.001 &&
    source.duration !== null &&
    clip.end >= source.duration - 0.001 &&
    clip.gainDb === 0 &&
    clip.fadeIn === 0 &&
    clip.fadeOut === 0
  );
}

export const dbToGain = (db: number) => Math.pow(10, db / 20);

/** The clip's volume (as a gain) `t` seconds after it starts. */
export function envelopeAt(clip: AudioClip, t: number) {
  const length = clipLength(clip);
  const gain = dbToGain(clip.gainDb);
  let factor = 1;
  if (clip.fadeIn > 0 && t < clip.fadeIn) factor = Math.max(0, t) / clip.fadeIn;
  if (clip.fadeOut > 0 && t > length - clip.fadeOut) {
    factor = Math.min(factor, Math.max(0, length - t) / clip.fadeOut);
  }
  return gain * factor;
}

/* ── Text ─────────────────────────────────────────────────────────────── */

/** `83.456` → `1:23.456`; with hours past an hour. */
export function formatTime(seconds: number, digits = 3) {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = (s % 60).toFixed(digits).padStart(digits ? digits + 3 : 2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

/** `1:23.4`, `83.4`, `83` → seconds; null when unreadable. */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (!parts.length || parts.length > 3) return null;
  let total = 0;
  for (const part of parts) {
    if (!/^\d+(\.\d+)?$/.test(part)) return null;
    total = total * 60 + Number(part);
  }
  return total;
}

/** `song.mp3` → `song`; a name with no extension stays as it is. */
export function stripExtension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}
