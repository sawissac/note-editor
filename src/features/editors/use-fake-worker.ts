import * as React from "react";

import type { FakeColumn, FakeFormat } from "@/lib/fake-data";
import type { FakeRequest, FakeResponse } from "@/lib/fake-data-worker";
import FakeWorker from "@/lib/fake-data-worker?worker";

type Pending = {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
  onProgress?: (done: number) => void;
};

/**
 * A fake-data worker that lives while `active` is true (the dialog is
 * open). `generate` resolves with the CSV or JSON text; closing the dialog stops
 * the worker, so an abandoned 50,000-row run ends with it.
 */
export function useFakeWorker(active: boolean) {
  const worker = React.useRef<Worker | null>(null);
  const pending = React.useRef(new Map<number, Pending>());
  const nextId = React.useRef(0);

  React.useEffect(() => {
    if (!active) return;
    const w = new FakeWorker();
    const waiting = pending.current;
    w.onmessage = (event: MessageEvent<FakeResponse>) => {
      const msg = event.data;
      const p = waiting.get(msg.id);
      if (!p) return;
      if (msg.type === "progress") {
        p.onProgress?.(msg.done);
        return;
      }
      waiting.delete(msg.id);
      if (msg.type === "done") p.resolve(msg.text);
      else p.reject(new Error(msg.message));
    };
    worker.current = w;
    return () => {
      w.terminate();
      worker.current = null;
      for (const p of waiting.values()) p.reject(new Error("Stopped"));
      waiting.clear();
    };
  }, [active]);

  return React.useCallback(
    (
      columns: FakeColumn[],
      rows: number,
      format: FakeFormat,
      onProgress?: (done: number) => void,
    ) =>
      new Promise<string>((resolve, reject) => {
        const w = worker.current;
        if (!w) {
          reject(new Error("Stopped"));
          return;
        }
        nextId.current += 1;
        const id = nextId.current;
        pending.current.set(id, { resolve, reject, onProgress });
        const request: FakeRequest = { id, columns, rows, format };
        w.postMessage(request);
      }),
    [],
  );
}
