/**
 * What `@/lib/voice-model` and its worker (`@/lib/voice-model-worker`) say
 * to each other. Kept apart so importing these never pulls Transformers.js
 * into the main bundle.
 */

/** Hugging Face repo of the speech-to-text model (Whisper small, English). */
export const VOICE_MODEL_ID = "onnx-community/whisper-small.en";

/**
 * Cache API name for the model and the ONNX runtime's WASM. The app clears
 * every other cache on boot (`retireServiceWorker` in `src/main.tsx`).
 */
export const VOICE_MODEL_CACHE = "bento-voice-model";

/** Whisper's input: mono samples at this rate. */
export const VOICE_SAMPLE_RATE = 16_000;

export type VoiceModelRequest =
  { type: "load" } | { type: "transcribe"; id: number; audio: Float32Array };

export type VoiceModelResponse =
  /** Bytes of the model files so far; `total` grows as files start. */
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "load-error"; message: string }
  | { type: "text"; id: number; text: string }
  | { type: "transcribe-error"; id: number; message: string };
