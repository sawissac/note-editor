/**
 * Reading and writing sound files for the audio pane. Decoding uses the
 * browser (`decodeAudioData`), with Mediabunny as the fallback for formats
 * the browser can't read; encoding always goes through Mediabunny, plus its
 * WASM MP3 / FLAC encoders where WebCodecs has none. Every library loads on
 * first use, inside the audio pane's chunk.
 */

import { AUDIO_FORMATS, type AudioFormat } from "@/lib/audio-formats";

type Mediabunny = typeof import("mediabunny");

let mediabunnyPromise: Promise<Mediabunny> | null = null;
function mediabunny() {
  return (mediabunnyPromise ??= import("mediabunny"));
}

let mp3Ready: Promise<void> | null = null;
let flacReady: Promise<void> | null = null;

/** Registers the WASM encoder for `codec` once, when WebCodecs lacks it. */
async function ensureEncoder(mb: Mediabunny, codec: string) {
  if (codec === "mp3") {
    mp3Ready ??= (async () => {
      if (await mb.canEncodeAudio("mp3")) return;
      const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
      registerMp3Encoder();
    })();
    await mp3Ready;
  } else if (codec === "flac") {
    flacReady ??= (async () => {
      if (await mb.canEncodeAudio("flac")) return;
      const { registerFlacEncoder } = await import("@mediabunny/flac-encoder");
      registerFlacEncoder();
    })();
    await flacReady;
  }
}

/** The codec each writable format is stored with. */
const CODEC = {
  wav: "pcm-s16",
  mp3: "mp3",
  flac: "flac",
  ogg: "opus",
  webm: "opus",
  m4a: "aac",
  aac: "aac",
} as const satisfies Partial<Record<AudioFormat, string>>;

type WritableFormat = keyof typeof CODEC;

/** Opus only runs at these rates; anything else is resampled to 48 kHz. */
const OPUS_RATES = [8000, 12000, 16000, 24000, 48000];

function isWritable(format: AudioFormat): format is WritableFormat {
  return format in CODEC;
}

/** What `probeAudio` reads from a file's header. */
export type AudioInfo = {
  /** Container, e.g. "MP3", "Ogg". */
  container: string | null;
  /** Codec of the first audio track, e.g. "mp3", "opus", "pcm-s16". */
  codec: string | null;
  sampleRate: number;
  channels: number;
  duration: number;
  /** Average bits per second, when the file says. */
  bitrate: number | null;
};

function inputOf(mb: Mediabunny, bytes: ArrayBuffer) {
  return new mb.Input({
    formats: mb.ALL_FORMATS,
    source: new mb.BufferSource(bytes),
  });
}

/** Header facts about `bytes`; null when Mediabunny can't read them. */
export async function probeAudio(
  bytes: ArrayBuffer,
): Promise<AudioInfo | null> {
  try {
    const mb = await mediabunny();
    const input = inputOf(mb, bytes);
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    const format = await input.getFormat();
    const duration = await input.computeDuration();
    let bitrate: number | null = null;
    try {
      const stats = await track.computePacketStats(200);
      bitrate = Math.round(stats.averageBitrate) || null;
    } catch {
      bitrate = null;
    }
    return {
      container: format.name ?? null,
      codec: track.codec ?? null,
      sampleRate: track.sampleRate,
      channels: track.numberOfChannels,
      duration,
      bitrate,
    };
  } catch {
    return null;
  }
}

/**
 * The decoded sound of `bytes` at its own sample rate (the browser would
 * otherwise resample to the output device's rate).
 */
export async function decodeAudio(
  bytes: ArrayBuffer,
  sampleRate?: number,
): Promise<AudioBuffer> {
  try {
    const ctx = new OfflineAudioContext({
      numberOfChannels: 1,
      length: 1,
      sampleRate: sampleRate ?? 48000,
    });
    // decodeAudioData detaches its input: hand it a copy.
    return await ctx.decodeAudioData(bytes.slice(0));
  } catch (browserError) {
    try {
      return await decodeWithMediabunny(bytes);
    } catch {
      throw browserError instanceof Error
        ? browserError
        : new Error("This audio could not be decoded.");
    }
  }
}

async function decodeWithMediabunny(bytes: ArrayBuffer) {
  const mb = await mediabunny();
  const track = await inputOf(mb, bytes).getPrimaryAudioTrack();
  if (!track) throw new Error("No audio track found.");
  const sink = new mb.AudioBufferSink(track);
  const parts: AudioBuffer[] = [];
  for await (const { buffer } of sink.buffers()) parts.push(buffer);
  if (!parts.length) throw new Error("The audio track is empty.");
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new AudioBuffer({
    numberOfChannels: parts[0].numberOfChannels,
    sampleRate: parts[0].sampleRate,
    length: total,
  });
  let offset = 0;
  for (const part of parts) {
    for (let c = 0; c < out.numberOfChannels; c++) {
      const from = Math.min(c, part.numberOfChannels - 1);
      out.copyToChannel(part.getChannelData(from), c, offset);
    }
    offset += part.length;
  }
  return out;
}

/** Whether this browser can write `format`. */
export async function canEncodeFormat(format: AudioFormat) {
  if (!isWritable(format)) return false;
  const codec = CODEC[format];
  if (codec === "mp3" || codec === "flac" || codec === "pcm-s16") return true;
  try {
    const mb = await mediabunny();
    return await mb.canEncodeAudio(codec);
  } catch {
    return false;
  }
}

/** Every format this browser can write, in table order. */
export async function writableAudioFormats(): Promise<AudioFormat[]> {
  const formats = Object.keys(AUDIO_FORMATS) as AudioFormat[];
  const ok = await Promise.all(formats.map(canEncodeFormat));
  return formats.filter((_, i) => ok[i]);
}

/** Default bitrate (bits per second) for a lossy format. */
export function defaultBitrate(format: AudioFormat) {
  return format === "mp3"
    ? 192_000
    : format === "m4a" || format === "aac"
      ? 160_000
      : 128_000;
}

/** Bitrates offered for lossy formats, in bits per second. */
export const BITRATES = [
  64_000, 96_000, 128_000, 160_000, 192_000, 256_000, 320_000,
];

function outputFormat(mb: Mediabunny, format: WritableFormat) {
  switch (format) {
    case "wav":
      return new mb.WavOutputFormat();
    case "mp3":
      return new mb.Mp3OutputFormat();
    case "flac":
      return new mb.FlacOutputFormat();
    case "ogg":
      return new mb.OggOutputFormat();
    case "webm":
      return new mb.WebMOutputFormat();
    case "m4a":
      return new mb.Mp4OutputFormat();
    case "aac":
      return new mb.AdtsOutputFormat();
  }
}

/**
 * `buffer` written as a `format` file. `bitrate` (bits per second) applies
 * to the lossy formats; it defaults to {@link defaultBitrate}.
 */
export async function encodeAudio(
  buffer: AudioBuffer,
  format: AudioFormat,
  options: { bitrate?: number } = {},
): Promise<ArrayBuffer> {
  if (!isWritable(format)) {
    throw new Error(`${AUDIO_FORMATS[format].label} can't be written here.`);
  }
  const mb = await mediabunny();
  const codec = CODEC[format];
  await ensureEncoder(mb, codec);
  let input = buffer;
  if (codec === "opus" && !OPUS_RATES.includes(buffer.sampleRate)) {
    input = await resample(buffer, 48000);
  }
  const output = new mb.Output({
    format: outputFormat(mb, format),
    target: new mb.BufferTarget(),
  });
  const source = new mb.AudioBufferSource(
    AUDIO_FORMATS[format].lossy
      ? { codec, bitrate: options.bitrate ?? defaultBitrate(format) }
      : { codec },
  );
  output.addAudioTrack(source);
  await output.start();
  await source.add(input);
  await output.finalize();
  const bytes = output.target.buffer;
  if (!bytes) throw new Error("The encoder produced no data.");
  return bytes;
}

/** `buffer` at another sample rate (Web Audio's resampler). */
async function resample(buffer: AudioBuffer, sampleRate: number) {
  const ctx = new OfflineAudioContext({
    numberOfChannels: buffer.numberOfChannels,
    sampleRate,
    length: Math.max(1, Math.ceil(buffer.duration * sampleRate)),
  });
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.connect(ctx.destination);
  node.start();
  return ctx.startRendering();
}
