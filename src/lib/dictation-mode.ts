/**
 * How dictation turns speech into text, picked beside every microphone:
 *
 * - `normal`: Whisper's words, as heard, on the device. Nothing is sent.
 * - `enhanced`: Whisper's words, then the provider's default model rewrites
 *   them into the message that was meant (see `use-voice-input`).
 *
 * Kept in localStorage so every microphone (and the next visit) uses the
 * same one; they re-render when it changes, in this tab or another.
 */
import * as React from "react";

export type DictationMode = "normal" | "enhanced";

export const DICTATION_MODES: readonly {
  value: DictationMode;
  label: string;
  hint: string;
}[] = [
  {
    value: "normal",
    label: "Normal",
    hint: "Words as heard · stays on this device",
  },
  {
    value: "enhanced",
    label: "Enhanced",
    hint: "AI fixes misheard words · uses your key",
  },
];

const STORAGE_KEY = "note-editor.dictation-mode";
/** What dictation did before there was a choice. */
const DEFAULT_MODE: DictationMode = "enhanced";
const listeners = new Set<() => void>();
let current: DictationMode = load();

function load(): DictationMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "normal" || raw === "enhanced" ? raw : DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

/** The mode right now, for code outside React (a running dictation). */
export function getDictationMode(): DictationMode {
  return current;
}

export function setDictationMode(mode: DictationMode) {
  current = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Private mode / quota: the choice still holds for this session.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    current = load();
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useDictationMode(): DictationMode {
  return React.useSyncExternalStore(
    subscribe,
    () => current,
    () => DEFAULT_MODE,
  );
}
