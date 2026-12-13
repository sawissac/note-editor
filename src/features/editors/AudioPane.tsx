import "@/styles/audio-pane.css";

import type { PaneProps } from "@/features/editors/pane-context";
import { AudioEditor } from "@/features/editors/audio/AudioEditor";

/**
 * `.audio` files: clips — microphone recordings and imported sounds —
 * side by side on a track, played left to right and exported as one file.
 * Reorder, trim, split, duplicate, set volume and fades, and join in more
 * audio from the computer or the workspace. All of it is {@link AudioEditor}; this
 * entry loads the pane's styles with its lazy chunk.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: an imported `song.mp3` arrives as `song.audio` holding
 * the plain MP3; it opens as one clip and becomes a clip list on its first
 * edit. Downloading the file joins the clips (`downloadPayload`).
 *
 * Accessibility: see {@link AudioEditor}.
 *
 * Test ids: see {@link AudioEditor}.
 *
 * CSS classes: blocks `audio-pane`, `audio-block`, `audio-panel`,
 * `audio-strip`, `audio-recorder`, `audio-export`
 * (`src/styles/audio-pane.css`).
 *
 * Dependencies: dnd kit, react-dropzone, wavesurfer.js (Record plugin),
 * Mediabunny — in this pane's chunk or loaded on first use.
 *
 * @example
 * ```tsx
 * // Registered in pane-registry.tsx:
 * audio: plain(AudioPane),
 * ```
 */
export default function AudioPane(props: PaneProps) {
  return (
    <AudioEditor
      id={props.id}
      name={props.name}
      content={props.content}
      isDark={props.isDark}
      registerSave={props.registerSave}
    />
  );
}
