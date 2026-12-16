/**
 * The provider, API key and model picked for the app's small AI actions:
 * Ask AI in every editor, Mermaid AI and prompt writing. Kept in
 * localStorage so every pane (and the next visit) uses the same one; panes
 * re-render when it changes, in this tab or another.
 *
 * Only a reference to the key is stored (its file and entry name), never
 * the key itself.
 */
import * as React from "react";

import { type ChatProvider, PROVIDERS } from "@/lib/chat-doc";

export type AiChoice = {
  provider: ChatProvider;
  /** The key file the entry lives in. */
  fileId: string;
  /** The entry's name in that file. */
  name: string;
  /** Model id; absent means the provider's default. */
  model?: string;
};

const STORAGE_KEY = "note-editor.ai-choice";
const listeners = new Set<() => void>();
let current: AiChoice | null = load();

function load(): AiChoice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object") return null;
    const { provider, fileId, name, model } = parsed as Record<string, unknown>;
    if (
      !PROVIDERS.some((p) => p.value === provider) ||
      typeof fileId !== "string" ||
      typeof name !== "string"
    ) {
      return null;
    }
    return {
      provider: provider as ChatProvider,
      fileId,
      name,
      ...(typeof model === "string" && model.trim() ? { model } : {}),
    };
  } catch {
    return null;
  }
}

/** Pick the provider / key / model the AI actions use; `null` resets. */
export function setAiChoice(choice: AiChoice | null) {
  current = choice;
  try {
    if (choice) localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    else localStorage.removeItem(STORAGE_KEY);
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

/** The picked provider / key / model, or `null` when none was picked. */
export function useAiChoice(): AiChoice | null {
  return React.useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
