import * as React from "react";

import { parseApiKeys } from "@/lib/api-keys";
import type { AiKey } from "@/lib/ai-run";
import type { ChatProvider } from "@/lib/chat-doc";
import { extensionOf, kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import { useAppSelector } from "@/store";

/**
 * First usable API key in the workspace: Gemini key files before
 * OpenRouter ones, first entry of each. `undefined` while loading, `null`
 * when the workspace has none. Shared by every small AI action (Ask AI,
 * Mermaid, prompt writing) so they all use the same key.
 */
export function useAiKey(): AiKey | null | undefined {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const files = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && kindOf(n.name) === "apikeys")
        .sort(
          (a, b) =>
            Number(extensionOf(a.name) !== "gemini") -
            Number(extensionOf(b.name) !== "gemini"),
        ),
    [nodes],
  );
  const [found, setFound] = React.useState<AiKey | null | undefined>();
  React.useEffect(() => {
    let live = true;
    void (async () => {
      for (const file of files) {
        const text = await storage.getContent(file.id).catch(() => null);
        const entry = parseApiKeys(
          typeof text === "string" ? text : "",
        ).entries.find((e) => e.key.trim());
        if (entry) {
          const provider: ChatProvider =
            extensionOf(file.name) === "openrouter" ? "openrouter" : "gemini";
          if (live) setFound({ provider, key: entry.key, name: entry.name });
          return;
        }
      }
      if (live) setFound(null);
    })();
    return () => {
      live = false;
    };
  }, [files]);
  return found;
}
