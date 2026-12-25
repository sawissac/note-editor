import * as React from "react";

/**
 * A tiny live store of one small record per file id, for editors to report
 * into and the status bar to read. `publish` merges a partial record into
 * the file's current one (or `defaults`) and only notifies on a change;
 * `null` forgets the file, when its editor unmounts.
 */
export function createPerFileStore<T extends Record<string, unknown>>(
  defaults: T,
) {
  const byFile = new Map<string, T>();
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const notify = () => {
    for (const listener of listeners) listener();
  };

  function publish(fileId: string, value: Partial<T> | null) {
    if (value === null) {
      if (byFile.delete(fileId)) notify();
      return;
    }
    const prev = byFile.get(fileId);
    const next = { ...defaults, ...prev, ...value };
    if (prev && Object.keys(next).every((k) => prev[k] === next[k])) return;
    byFile.set(fileId, next);
    notify();
  }

  /** `fileId`'s record, live; undefined until its editor reports one. */
  function useValue(fileId: string | undefined) {
    return React.useSyncExternalStore(subscribe, () =>
      fileId ? byFile.get(fileId) : undefined,
    );
  }

  return { publish, useValue };
}

/** The file id a Monaco model path (`<id>.<ext>`) belongs to. */
export function fileIdOfPath(path: string) {
  const dot = path.indexOf(".");
  return dot === -1 ? path : path.slice(0, dot);
}
