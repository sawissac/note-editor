import * as React from "react";

import {
  isPromptSource,
  type PromptSource,
  type PromptSources,
} from "@/lib/prompt-import";
import { storage } from "@/lib/storage";
import { useFileEntries } from "@/features/editors/use-prompts";

const readText = (text: string) => [{ text }];

/**
 * The stored text of every `.prompter` and `.prompt` file in the workspace,
 * by file id; read again when a file is saved, renamed or deleted. `null`
 * while they are first read. The map stays the same object while nothing in
 * it changed.
 */
export function usePromptSources(): PromptSources | null {
  const { entries } = useFileEntries(isPromptSource, readText);
  const last = React.useRef<PromptSources | null>(null);
  return React.useMemo(() => {
    if (!entries) return last.current;
    const before = last.current;
    const same =
      before?.size === entries.length &&
      entries.every((e) => {
        const old = before.get(e.fileId);
        return old?.path === e.path && old.text === e.text;
      });
    if (!same) {
      last.current = new Map(
        entries.map(({ fileId, path, text }) => [
          fileId,
          { fileId, path, text },
        ]),
      );
    }
    return last.current;
  }, [entries]);
}

/** Reads the prompt files among `files` now, for a message being sent. */
export async function readPromptSources(
  files: readonly { id: string; path: string }[],
): Promise<PromptSources> {
  const sources = await Promise.all(
    files
      .filter((file) => isPromptSource(file.path))
      .map(async ({ id, path }): Promise<PromptSource> => {
        const text = await storage.getContent(id).catch(() => null);
        return { fileId: id, path, text: typeof text === "string" ? text : "" };
      }),
  );
  return new Map(sources.map((source) => [source.fileId, source]));
}
