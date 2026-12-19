import { type Chunk, ChunkError, openPdf } from "@/lib/chunk-pdf";

/**
 * Splits a PDF, or zips finished chunks, off the main thread: a 300 MB file
 * would freeze the app otherwise. One request per worker; the caller
 * terminates it afterwards, which also frees the source's memory.
 */
export type ChunkRequest =
  | { type: "split"; file: Blob; maxBytes: number }
  | { type: "zip"; files: { name: string; blob: Blob }[] };

export type ChunkResponse =
  | { type: "chunk"; chunk: Chunk }
  | { type: "done" }
  | { type: "zipped"; blob: Blob }
  | { type: "error"; message: string };

const post = (message: ChunkResponse, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

/**
 * Stored, not compressed: PDFs hardly shrink, and this is far faster. The ZIP
 * refers to the chunks instead of holding a copy of them; they are only read
 * for their checksums.
 */
async function zipFiles(files: { name: string; blob: Blob }[]) {
  const { Zip, ZipPassThrough } = await import("fflate");
  const parts: BlobPart[] = [];
  let chunk: Blob | null = null;
  let piece: Uint8Array | undefined;
  const zip = new Zip((error, data) => {
    if (error) throw error;
    if (data !== piece) {
      parts.push(data as Uint8Array<ArrayBuffer>);
    } else if (chunk) {
      // Its first piece, right after the header: goes in as a whole.
      parts.push(chunk);
      chunk = null;
    }
  });
  for (const { name, blob } of files) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    chunk = blob;
    const reader = blob.stream().getReader();
    for (;;) {
      const { done, value } = await reader.read();
      piece = value;
      if (done) break;
      entry.push(value);
    }
    entry.push(new Uint8Array(0), true);
  }
  zip.end();
  return new Blob(parts, { type: "application/zip" });
}

function explain(error: unknown) {
  if (error instanceof ChunkError) return error.message;
  if (
    error instanceof RangeError ||
    (error as Error)?.name === "NotReadableError"
  ) {
    return "The PDF could not be loaded: it is too large for the browser's memory, or it was moved or changed.";
  }
  console.error(error);
  return "This PDF could not be read. It may be damaged.";
}

async function split(file: Blob, maxBytes: number) {
  const source = new Uint8Array(await file.arrayBuffer());
  const splitter = await openPdf(source, maxBytes);
  await splitter.split((chunk) =>
    post({ type: "chunk", chunk }, [chunk.bytes.buffer]),
  );
}

self.onmessage = async (event: MessageEvent<ChunkRequest>) => {
  const request = event.data;
  try {
    if (request.type === "zip") {
      post({ type: "zipped", blob: await zipFiles(request.files) });
      return;
    }
    await split(request.file, request.maxBytes);
    post({ type: "done" });
  } catch (error) {
    post({
      type: "error",
      message:
        request.type === "zip"
          ? "The ZIP could not be made. Download the chunks one by one instead."
          : explain(error),
    });
  }
};
