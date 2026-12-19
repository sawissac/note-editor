/**
 * The picked PDF, the running split and the finished chunks of every
 * `.chunkpdf`, kept outside React so they survive switching tabs.
 * Nothing here is stored: a reload starts empty.
 */
import * as React from "react";

import { PDF_MIME } from "@/lib/chunk-doc";
import type { Chunk } from "@/lib/chunk-pdf";
import type { ChunkRequest, ChunkResponse } from "@/lib/chunk-worker";
import ChunkWorker from "@/lib/chunk-worker?worker";

export type ChunkPart = Omit<Chunk, "bytes"> & { blob: Blob };

export type ChunkJob = {
  file: File | null;
  status: "idle" | "splitting" | "done" | "error";
  parts: ChunkPart[];
  /** Limit the parts were made with, in bytes. */
  maxBytes: number;
  error: string | null;
};

const IDLE: ChunkJob = {
  file: null,
  status: "idle",
  parts: [],
  maxBytes: 0,
  error: null,
};

const jobs = new Map<string, ChunkJob>();
const workers = new Map<string, Worker>();
const listeners = new Set<() => void>();

const jobOf = (id: string) => jobs.get(id) ?? IDLE;

function update(id: string, next: Partial<ChunkJob>) {
  jobs.set(id, { ...jobOf(id), ...next });
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useChunkJob(id: string) {
  return React.useSyncExternalStore(subscribe, () => jobOf(id));
}

function stopWorker(id: string) {
  workers.get(id)?.terminate();
  workers.delete(id);
}

/** Picks the PDF to split (null clears it); earlier chunks are dropped. */
export function setChunkSource(id: string, file: File | null) {
  stopWorker(id);
  update(id, { ...IDLE, file });
}

/** Stops a running split and drops what it made so far. */
export function cancelSplit(id: string) {
  setChunkSource(id, jobOf(id).file);
}

/** Splits the picked PDF; chunks show up in the job as they are made. */
export function startSplit(id: string, maxBytes: number) {
  const { file } = jobOf(id);
  if (!file) return;
  stopWorker(id);
  update(id, { ...IDLE, file, maxBytes, status: "splitting" });
  const worker = new ChunkWorker();
  workers.set(id, worker);
  const fail = (error: string) => {
    stopWorker(id);
    update(id, { status: "error", parts: [], error });
  };
  worker.onmessage = ({ data }: MessageEvent<ChunkResponse>) => {
    if (data.type === "chunk") {
      const { bytes, ...rest } = data.chunk;
      const blob = new Blob([bytes], { type: PDF_MIME });
      update(id, { parts: [...jobOf(id).parts, { ...rest, blob }] });
    } else if (data.type === "done") {
      stopWorker(id);
      update(id, { status: "done" });
    } else if (data.type === "error") {
      fail(data.message);
    }
  };
  // The worker itself died, most likely out of memory.
  worker.onerror = () =>
    fail("Splitting stopped: the browser ran out of memory for this PDF.");
  const request: ChunkRequest = { type: "split", file, maxBytes };
  worker.postMessage(request);
}

/** All chunks as one ZIP. */
export function zipChunks(
  files: { name: string; blob: Blob }[],
): Promise<Blob> {
  const worker = new ChunkWorker();
  return new Promise<Blob>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<ChunkResponse>) => {
      if (data.type === "zipped") resolve(data.blob);
      else if (data.type === "error") reject(new Error(data.message));
    };
    worker.onerror = () => reject(new Error("The ZIP could not be made."));
    const request: ChunkRequest = { type: "zip", files };
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}
