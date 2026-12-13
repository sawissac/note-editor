/**
 * Audio formats the audio pane understands, and how to tell a clip list
 * from a plain sound. Kept free of any audio library
 * (see `@/lib/audio-codec` for decoding and encoding) so `file-types` can
 * read the extension table without pulling one in — the same split as
 * `@/lib/image-formats`.
 */

export type AudioFormat =
  "wav" | "mp3" | "flac" | "ogg" | "webm" | "m4a" | "aac" | "aiff";

export type AudioFormatInfo = {
  label: string;
  mime: string;
  /** Extension a download or converted copy gets. */
  ext: string;
  /** Drops detail when written, and takes a bitrate. */
  lossy: boolean;
};

export const AUDIO_FORMATS: Record<AudioFormat, AudioFormatInfo> = {
  wav: { label: "WAV", mime: "audio/wav", ext: "wav", lossy: false },
  mp3: { label: "MP3", mime: "audio/mpeg", ext: "mp3", lossy: true },
  flac: { label: "FLAC", mime: "audio/flac", ext: "flac", lossy: false },
  ogg: { label: "Ogg Opus", mime: "audio/ogg", ext: "ogg", lossy: true },
  webm: { label: "WebM Opus", mime: "audio/webm", ext: "webm", lossy: true },
  m4a: { label: "M4A (AAC)", mime: "audio/mp4", ext: "m4a", lossy: true },
  aac: { label: "AAC (ADTS)", mime: "audio/aac", ext: "aac", lossy: true },
  aiff: { label: "AIFF", mime: "audio/aiff", ext: "aiff", lossy: false },
};

/** Every audio extension that imports into an `.audio` file. */
export const AUDIO_FORMAT_BY_EXT: Record<string, AudioFormat> = {
  wav: "wav",
  wave: "wav",
  mp3: "mp3",
  flac: "flac",
  ogg: "ogg",
  oga: "ogg",
  opus: "ogg",
  weba: "webm",
  m4a: "m4a",
  m4b: "m4a",
  aac: "aac",
  aif: "aiff",
  aiff: "aiff",
  aifc: "aiff",
};

/** The format a file name's extension stands for, or null. */
export function audioFormatOf(name: string): AudioFormat | null {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return null;
  return AUDIO_FORMAT_BY_EXT[name.slice(dot + 1).toLowerCase()] ?? null;
}

/** `{ mime: [".ext", …] }` for every readable audio type (file pickers). */
export const AUDIO_ACCEPT: Record<string, string[]> = Object.entries(
  AUDIO_FORMAT_BY_EXT,
).reduce<Record<string, string[]>>((acc, [ext, format]) => {
  (acc[AUDIO_FORMATS[format].mime] ??= []).push(`.${ext}`);
  return acc;
}, {});

/**
 * The format of audio bytes, from their signature — `.audio` files hold any
 * of them, so the bytes (not the name) say what they are. Null if unknown.
 */
export function sniffAudioFormat(
  data: ArrayBuffer | Uint8Array,
): AudioFormat | null {
  const b = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (b.length < 12) return null;
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...b.subarray(offset, offset + length));
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return "wav";
  if (ascii(0, 4) === "RF64" && ascii(8, 4) === "WAVE") return "wav";
  if (ascii(0, 4) === "fLaC") return "flac";
  if (ascii(0, 4) === "OggS") return "ogg";
  if (ascii(0, 4) === "FORM" && /^AIF[FC]$/.test(ascii(8, 4))) return "aiff";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    return "webm";
  }
  if (ascii(4, 4) === "ftyp") return "m4a";
  if (ascii(0, 3) === "ID3") {
    // An ID3 tag can lead an MP3, an ADTS AAC or a FLAC stream.
    const size =
      ((b[6] & 0x7f) << 21) |
      ((b[7] & 0x7f) << 14) |
      ((b[8] & 0x7f) << 7) |
      (b[9] & 0x7f);
    const after = 10 + size + (b[5] & 0x10 ? 10 : 0);
    return after < b.length - 4 ? (sniffFrame(b, after) ?? "mp3") : "mp3";
  }
  return sniffFrame(b, 0);
}

/** An MPEG audio frame (MP3) or an ADTS header (raw AAC) at `offset`. */
function sniffFrame(b: Uint8Array, offset: number): AudioFormat | null {
  if (b[offset] === 0x66 && b[offset + 1] === 0x4c) return "flac"; // "fL"
  if (b[offset] !== 0xff || (b[offset + 1] & 0xe0) !== 0xe0) return null;
  const layer = (b[offset + 1] >> 1) & 0x03;
  if (layer === 0 && (b[offset + 1] & 0xf0) === 0xf0) return "aac";
  return layer === 0x01 ? "mp3" : null;
}

/**
 * First bytes of an `.audio` file that holds a clip list rather than one
 * plain sound (layout in `@/lib/audio-project`).
 */
export const AUDIO_PROJECT_MAGIC = "BENTOAUD";

/** Whether `.audio` bytes are a clip list (not a plain sound file). */
export function isAudioProject(data: ArrayBuffer | Uint8Array) {
  const b = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (b.length < 16) return false;
  for (let i = 0; i < AUDIO_PROJECT_MAGIC.length; i++) {
    if (b[i] !== AUDIO_PROJECT_MAGIC.charCodeAt(i)) return false;
  }
  return true;
}
