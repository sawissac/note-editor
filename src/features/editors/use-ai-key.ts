import * as React from "react";

import { useAiChoice } from "@/lib/ai-choice";
import { parseApiKeys } from "@/lib/api-keys";
import type { AiKey } from "@/lib/ai-run";
import { type ChatProvider, providerInfo } from "@/lib/chat-doc";
import { extensionOf, kindOf } from "@/lib/file-types";
import { useFileEntries } from "@/features/editors/use-prompts";

/** A key entry of a `.gemini` / `.openrouter` file, tagged with its file. */
export type AiKeyOption = {
  provider: ChatProvider;
  key: string;
  name: string;
  fileId: string;
  path: string;
};

const isKeyFile = (name: string) => kindOf(name) === "apikeys";
const readKeys = (text: string) =>
  parseApiKeys(text).entries.filter((e) => e.key.trim());
const providerOf = (fileName: string): ChatProvider =>
  extensionOf(fileName) === "openrouter" ? "openrouter" : "gemini";

/**
 * Every usable key in the workspace's key files, Gemini files first.
 * `null` while the files are read.
 */
export function useAiKeys(): AiKeyOption[] | null {
  const { entries, files } = useFileEntries(isKeyFile, readKeys);
  return React.useMemo(() => {
    if (!entries) return null;
    const providers = new Map(files.map((f) => [f.id, providerOf(f.name)]));
    return entries
      .map((e) => ({
        provider: providers.get(e.fileId) ?? ("gemini" as const),
        key: e.key,
        name: e.name,
        fileId: e.fileId,
        path: e.path,
      }))
      .sort(
        (a, b) =>
          Number(a.provider !== "gemini") - Number(b.provider !== "gemini"),
      );
  }, [entries, files]);
}

/**
 * The key (and model) the small AI actions use, plus every key to pick from.
 * `key` is the one picked with `setAiChoice` while it still exists, else
 * the first key (Gemini files first) with its provider's default model;
 * `undefined` while loading, `null` when the workspace has none.
 */
export function useAiSetup(): {
  keys: AiKeyOption[] | null;
  key: (AiKey & { model: string; fileId: string }) | null | undefined;
} {
  const keys = useAiKeys();
  const choice = useAiChoice();
  const picked = keys?.find(
    (k) => choice && k.fileId === choice.fileId && k.name === choice.name,
  );
  const base = picked ?? keys?.[0];
  const model =
    (picked && choice?.model) ||
    (base ? providerInfo(base.provider).defaultModel : "");
  const loading = keys === null;
  const provider = base?.provider;
  const secret = base?.key;
  const name = base?.name;
  const fileId = base?.fileId;
  const key = React.useMemo(
    () =>
      loading
        ? undefined
        : provider && secret !== undefined && name !== undefined && fileId
          ? { provider, key: secret, name, model, fileId }
          : null,
    [loading, provider, secret, name, model, fileId],
  );
  return { keys, key };
}

/**
 * The key every small AI action (Ask AI, Mermaid, prompt writing) uses — see
 * {@link useAiSetup}. `undefined` while loading, `null` when the workspace
 * has none.
 */
export function useAiKey(): AiKey | null | undefined {
  return useAiSetup().key;
}
