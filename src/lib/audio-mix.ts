/**
 * Playing and joining an `.audio` clip list with Web Audio: one buffer
 * source per clip, with a gain envelope for its volume and fades. The same
 * scheduling drives live playback (an `AudioContext`) and the joined file
 * (an `OfflineAudioContext`), so what you hear is what you export.
 *
 * Also the small waveform strips' peaks, and the joined file for downloads
 * and version history. Encoding goes through `@/lib/audio-codec`, whose
 * libraries load on first use.
 */

import {
  canEncodeFormat,
  decodeAudio,
  encodeAudio,
  probeAudio,
} from "@/lib/audio-codec";
import { type AudioFormat } from "@/lib/audio-formats";
import {
  type AudioClip,
  type AudioProject,
  type AudioSource,
  clipLength,
  envelopeAt,
  isUntouched,
  readProject,
  totalLength,
} from "@/lib/audio-project";

/**
 * Starts `clip` at context time `when`, `from` seconds into the clip, into
 * `destination`; returns the source node (stop it to cut playback short).
 */
export function scheduleClip(
  ctx: BaseAudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  clip: AudioClip,
  when: number,
  from = 0,
): AudioBufferSourceNode {
  const length = clipLength(clip);
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  const gain = ctx.createGain();
  // Envelope corners: fade-in end, fade-out start, the end.
  const corners = [clip.fadeIn, length - clip.fadeOut, length]
    .filter((t) => t > from && t <= length)
    .sort((a, b) => a - b);
  gain.gain.setValueAtTime(envelopeAt(clip, from), when);
  for (const t of corners) {
    gain.gain.linearRampToValueAtTime(envelopeAt(clip, t), when + (t - from));
  }
  node.connect(gain).connect(destination);
  node.start(when, clip.start + from, Math.max(0, length - from));
  return node;
}

/**
 * The clips joined into one buffer, at the highest sample rate among their
 * sounds, in stereo if any sound is (more channels are folded down).
 */
export async function renderMix(
  clips: readonly AudioClip[],
  buffers: ReadonlyMap<string, AudioBuffer>,
): Promise<AudioBuffer> {
  const playable = clips.filter((c) => buffers.has(c.sourceId));
  const used = playable.map((c) => buffers.get(c.sourceId)!);
  const sampleRate = Math.max(8000, ...used.map((b) => b.sampleRate));
  const channels = Math.min(
    2,
    Math.max(1, ...used.map((b) => b.numberOfChannels)),
  );
  const ctx = new OfflineAudioContext({
    numberOfChannels: channels,
    sampleRate,
    length: Math.max(1, Math.ceil(totalLength(playable) * sampleRate)),
  });
  let at = 0;
  for (const clip of playable) {
    scheduleClip(ctx, ctx.destination, buffers.get(clip.sourceId)!, clip, at);
    at += clipLength(clip);
  }
  return ctx.startRendering();
}

/** `source` decoded at its own sample rate (read from it once, if unknown). */
export async function decodeSource(source: AudioSource) {
  const rate =
    source.sampleRate ?? (await probeAudio(source.bytes))?.sampleRate;
  return decodeAudio(source.bytes, rate ?? undefined);
}

/** Every sound the clips play, decoded. */
async function decodeUsed(project: AudioProject) {
  const used = new Set(project.clips.map((c) => c.sourceId));
  const buffers = new Map<string, AudioBuffer>();
  for (const source of project.sources) {
    if (used.has(source.id)) buffers.set(source.id, await decodeSource(source));
  }
  return buffers;
}

/**
 * The sound's own bytes, when the clips are one untouched clip of a sound
 * already in `output`'s format — nothing to join or re-encode.
 */
function passThrough(project: AudioProject) {
  const { clips, sources, output } = project;
  if (clips.length !== 1) return null;
  const source = sources.find((s) => s.id === clips[0].sourceId);
  return source &&
    source.format === output.format &&
    isUntouched(clips[0], source)
    ? { bytes: source.bytes, format: output.format }
    : null;
}

/**
 * The clips joined and written as one file in `project.output`'s format
 * (WAV when this browser can't write that one), from sounds already
 * decoded into `buffers`. Null for an empty list.
 */
export async function joinClips(
  project: AudioProject,
  buffers: ReadonlyMap<string, AudioBuffer>,
): Promise<{ bytes: ArrayBuffer; format: AudioFormat } | null> {
  if (!project.clips.length) return null;
  const same = passThrough(project);
  if (same) return same;
  const mix = await renderMix(project.clips, buffers);
  const { output } = project;
  const format = (await canEncodeFormat(output.format)) ? output.format : "wav";
  return {
    bytes: await encodeAudio(mix, format, { bitrate: output.bitrate }),
    format,
  };
}

/** {@link joinClips}, decoding the sounds first (downloads, history). */
export async function mixdownProject(project: AudioProject) {
  if (!project.clips.length) return null;
  return passThrough(project) ?? joinClips(project, await decodeUsed(project));
}

/** {@link mixdownProject} straight from `.audio` bytes. */
export function mixdownBytes(bytes: ArrayBuffer, name: string) {
  return mixdownProject(readProject(bytes, name));
}

/** A WAV of the joined clips, for listening (version history). */
export async function previewBytes(bytes: ArrayBuffer): Promise<Blob | null> {
  const project = readProject(bytes, "audio");
  if (!project.clips.length) return null;
  return previewWav(await renderMix(project.clips, await decodeUsed(project)));
}

/**
 * Loudness outline for a clip's strip: the loudest sample (any channel) in
 * each of `buckets` equal slices of the sound, 0–1.
 */
export function stripPeaks(buffer: AudioBuffer, buckets = 1200) {
  const size = Math.max(1, Math.min(buckets, buffer.length));
  const out = new Float32Array(size);
  const step = buffer.length / size;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < size; i++) {
      const a = Math.floor(i * step);
      const b = Math.max(a + 1, Math.floor((i + 1) * step));
      let max = out[i];
      // Every 4th sample is plenty for a 40 px strip, and 4× faster.
      for (let j = a; j < b; j += 4) {
        const v = Math.abs(data[j]);
        if (v > max) max = v;
      }
      out[i] = Math.min(1, max);
    }
  }
  return out;
}

/**
 * A 16-bit PCM WAV of `buffer` — fast and synchronous, for listening only.
 * Exports go through `encodeAudio`.
 */
export function previewWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  const dataBytes = length * channels * 2;
  const out = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(out);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, dataBytes, true);
  const samples = new Int16Array(out, 44, length * channels);
  const data = Array.from({ length: channels }, (_, c) =>
    buffer.getChannelData(c),
  );
  for (let i = 0, k = 0; i < length; i++) {
    for (let c = 0; c < channels; c++, k++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      samples[k] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
  }
  return new Blob([out], { type: "audio/wav" });
}
