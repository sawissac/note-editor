import "@/styles/chunk-pane.css";
import {
  IconAlertTriangle,
  IconDownload,
  IconFileZip,
  IconFolderPlus,
  IconScissors,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FileUploadDropzone } from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  baseName,
  BYTES_PER_MB,
  type ChunkDoc,
  chunkName,
  formatSize,
  MIN_MB,
  parseChunkDoc,
  parseMb,
  PDF_MIME,
  PRESETS_MB,
  serializeChunkDoc,
} from "@/lib/chunk-doc";
import {
  cancelSplit,
  type ChunkPart,
  setChunkSource,
  startSplit,
  useChunkJob,
  zipChunks,
} from "@/lib/chunk-runtime";
import { FileIcon } from "@/lib/file-icons";
import { planImport } from "@/lib/import-entries";
import { downloadFile } from "@/lib/storage";
import { applyImport, saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/**
 * The finished chunks: one row each with its place in the original, size and
 * a download button, plus "download all" as a ZIP and "save to workspace",
 * which puts them in a folder next to the chunk file.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: owns which bulk action is running and its outcome
 * message. Mount it once per split (`key`) so the message starts empty.
 *
 * Accessibility: the outcome is a polite live region (`role="status"`).
 */
function ChunkResults({
  source,
  parts,
  maxBytes,
  parentId,
}: {
  /** Name of the original PDF; the chunks are named after it. */
  source: string;
  /** The chunks, in order. */
  parts: ChunkPart[];
  /** Limit the chunks were made with, in bytes. */
  maxBytes: number;
  /** Folder the chunk file is in; `null` is the workspace root. */
  parentId: string | null;
}) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const [busy, setBusy] = React.useState<"zip" | "save" | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const files = parts.map((part, i) => ({
    ...part,
    name: chunkName(source, i, parts.length),
  }));
  const over = parts.filter((part) => part.over).length;

  const run = async (action: "zip" | "save", work: () => Promise<string>) => {
    setBusy(action);
    setMessage(null);
    try {
      setMessage(await work());
    } catch (error) {
      console.error(error);
      setMessage(
        action === "zip"
          ? (error as Error).message
          : "Could not save to the workspace. The browser's storage may be full.",
      );
    } finally {
      setBusy(null);
    }
  };

  const downloadAll = () =>
    run("zip", async () => {
      const zip = await zipChunks(
        files.map(({ name, blob }) => ({ name, blob })),
      );
      downloadFile(`${baseName(source)}-chunks.zip`, zip, "application/zip");
      return "ZIP downloaded.";
    });

  const saveAll = () =>
    run("save", async () => {
      const folder = `${baseName(source)} chunks`;
      const entries = files.map(({ name, blob }) => ({
        file: new File([blob], name, { type: PDF_MIME }),
        folders: [folder],
      }));
      const rows = planImport(store.getState().fs.nodes, entries, parentId);
      await dispatch(applyImport(rows, {}, parentId, { open: false }));
      setSaved(true);
      return `Saved to the folder “${folder}”.`;
    });

  return (
    <section className="chunk-pane__section">
      <h2 className="chunk-pane__label">
        {parts.length} {parts.length === 1 ? "chunk" : "chunks"}
      </h2>
      {over ? (
        <p className="chunk-pane__notice" data-testid="chunk-pane-over-message">
          <IconAlertTriangle aria-hidden className="chunk-pane__icon" />
          {over === 1 ? "One chunk is" : `${over} chunks are`} larger than{" "}
          {formatSize(maxBytes)}: a single page can't be split.
        </p>
      ) : null}
      <ul className="chunk-pane__chunks" data-testid="chunk-pane-chunk-list">
        {files.map((file) => (
          <li
            key={file.from}
            className="chunk-pane__chunk"
            data-testid={`chunk-pane-chunk-row-${file.from}`}
          >
            <FileIcon name={file.name} />
            <span className="chunk-pane__name">{file.name}</span>
            <span className="chunk-pane__detail">
              {file.from === file.to
                ? `Page ${file.from}`
                : `Pages ${file.from}–${file.to}`}
            </span>
            <span
              className={
                file.over
                  ? "chunk-pane__size chunk-pane__size--over"
                  : "chunk-pane__size"
              }
            >
              {formatSize(file.blob.size)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Download ${file.name}`}
              title={`Download ${file.name}`}
              data-testid={`chunk-pane-download-${file.from}-button`}
              onClick={() => downloadFile(file.name, file.blob, PDF_MIME)}
            >
              <IconDownload />
            </Button>
          </li>
        ))}
      </ul>
      <div className="chunk-pane__actions">
        <Button
          type="button"
          size="sm"
          disabled={busy !== null}
          data-testid="chunk-pane-download-all-button"
          onClick={() => void downloadAll()}
        >
          <IconFileZip />
          {busy === "zip" ? "Making the ZIP…" : "Download all (.zip)"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null || saved}
          data-testid="chunk-pane-save-button"
          onClick={() => void saveAll()}
        >
          <IconFolderPlus />
          {busy === "save" ? "Saving…" : "Save to workspace"}
        </Button>
        <span
          role="status"
          className="chunk-pane__hint"
          data-testid="chunk-pane-result-message"
        >
          {message}
        </span>
      </div>
    </section>
  );
}

/**
 * Editor for `.chunkpdf` files. Pick a PDF, say how large a chunk may be, and
 * it is cut between pages into PDFs of at most that size, ready to download or
 * save to the workspace. To change the pages themselves use the `.pdf` editor
 * instead.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: the file stores the chunk size and the name of the last
 * original. The original itself, the running split and the chunks live in
 * `chunk-runtime.ts`: they survive switching tabs, not a reload. The split
 * runs in a worker and can be cancelled. Changing the size keeps the chunks
 * on screen until the next split; picking another file drops them.
 *
 * Accessibility: the size field has a visible label; its problem or estimate
 * is tied to it with `aria-describedby`. Errors use `role="alert"`.
 *
 * Test ids: `chunk-pane`, `chunk-pane-dropzone`,
 * `chunk-pane-source-row`, `chunk-pane-source-remove-button`,
 * `chunk-pane-size-input`, `chunk-pane-size-<mb>-button`,
 * `chunk-pane-size-message`, `chunk-pane-split-button`,
 * `chunk-pane-cancel-button`, `chunk-pane-progress-content`,
 * `chunk-pane-error-message`, `chunk-pane-over-message`,
 * `chunk-pane-chunk-list`, `chunk-pane-chunk-row-<first>`,
 * `chunk-pane-download-<first>-button`,
 * `chunk-pane-download-all-button`, `chunk-pane-save-button`,
 * `chunk-pane-result-message`.
 *
 * CSS classes: block `chunk-pane` (`src/styles/chunk-pane.css`).
 *
 * Edge cases:
 * - PDF already within the limit → nothing to split, the button is off.
 * - A page larger than the limit → its own chunk, with a notice.
 * - Password-protected or damaged file, or one that is something else than its
 *   name says → an error, no chunks.
 *
 * Dependencies: pdf-lib and fflate, both inside the worker.
 *
 * @example
 * ```tsx
 * // Registered in pane-registry.tsx:
 * chunkpdf: plain(ChunkPane),
 * ```
 */
export default function ChunkPane({ id, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const parentId = useAppSelector((s) => s.fs.nodes[id]?.parentId ?? null);
  const job = useChunkJob(id);
  const [doc, setDoc] = React.useState<ChunkDoc>(() =>
    parseChunkDoc(typeof content === "string" ? content : ""),
  );
  const [sizeText, setSizeText] = React.useState(String(doc.maxMb));
  const [rejected, setRejected] = React.useState(false);
  const sizeId = React.useId();

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeChunkDoc(doc))),
  );
  const change = (next: Partial<ChunkDoc>) => {
    const merged = { ...doc, ...next };
    setDoc(merged);
    save(serializeChunkDoc(merged));
  };

  const changeSize = (text: string) => {
    setSizeText(text);
    const maxMb = parseMb(text);
    if (maxMb !== null) change({ maxMb });
  };
  const pick = (file: File) => {
    setRejected(false);
    setChunkSource(id, file);
    change({ source: { name: file.name, size: file.size } });
  };

  const { file } = job;
  const splitting = job.status === "splitting";
  const maxMb = parseMb(sizeText);
  const maxBytes = maxMb === null ? 0 : Math.floor(maxMb * BYTES_PER_MB);
  const fitsAlready = file !== null && maxMb !== null && file.size <= maxBytes;
  const sizeMessage =
    maxMb === null
      ? `Enter a size of at least ${MIN_MB} MB.`
      : fitsAlready
        ? `This PDF is already within ${formatSize(maxBytes)}. Pick a smaller size to split it.`
        : file
          ? `About ${Math.ceil(file.size / maxBytes)} chunks, cut between pages.`
          : `Each chunk is at most this large, cut between pages.`;
  const latest = job.parts.at(-1);

  return (
    <div className="chunk-pane" data-testid="chunk-pane">
      <div className="chunk-pane__body">
        <section className="chunk-pane__section">
          <h2 className="chunk-pane__label">Original PDF</h2>
          {file ? (
            <div
              className="chunk-pane__source"
              data-testid="chunk-pane-source-row"
            >
              <FileIcon name={file.name} />
              <span className="chunk-pane__name">{file.name}</span>
              <span className="chunk-pane__size">{formatSize(file.size)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${file.name}`}
                title="Remove"
                data-testid="chunk-pane-source-remove-button"
                onClick={() => {
                  setChunkSource(id, null);
                  change({ source: null });
                }}
              >
                <IconX />
              </Button>
            </div>
          ) : (
            <div className="chunk-pane__drop" data-drop-type={PDF_MIME}>
              <FileUploadDropzone
                accept={{ [PDF_MIME]: [".pdf"] }}
                multiple={false}
                title={
                  doc.source
                    ? `Pick ${doc.source.name} again, or another PDF`
                    : "Drop a PDF here, or click to pick one"
                }
                hint={
                  doc.source
                    ? "The PDF isn't kept after a reload"
                    : "It stays on this device"
                }
                data-testid="chunk-pane-dropzone"
                onFilesAdded={([picked]) => pick(picked)}
                onFilesRejected={() => setRejected(true)}
              />
            </div>
          )}
          {rejected && !file ? (
            <p
              role="alert"
              className="chunk-pane__notice chunk-pane__notice--error"
            >
              <IconAlertTriangle aria-hidden className="chunk-pane__icon" />
              Pick one .pdf file.
            </p>
          ) : null}
        </section>

        <section className="chunk-pane__section">
          <label className="chunk-pane__label" htmlFor={sizeId}>
            Largest chunk size (MB)
          </label>
          <div className="chunk-pane__sizes">
            <div className="chunk-pane__size-field">
              <Input
                id={sizeId}
                inputMode="decimal"
                autoComplete="off"
                value={sizeText}
                disabled={splitting}
                aria-invalid={maxMb === null}
                aria-describedby={`${sizeId}-message`}
                data-testid="chunk-pane-size-input"
                onChange={(e) => changeSize(e.target.value)}
              />
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              spacing={0}
              aria-label="Common sizes"
              disabled={splitting}
              value={maxMb === null ? "" : String(maxMb)}
              onValueChange={(value) => {
                if (value) changeSize(value);
              }}
            >
              {PRESETS_MB.map((mb) => (
                <ToggleGroupItem
                  key={mb}
                  value={String(mb)}
                  data-testid={`chunk-pane-size-${mb}-button`}
                >
                  {mb} MB
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <p
            id={`${sizeId}-message`}
            className={
              maxMb === null
                ? "chunk-pane__hint chunk-pane__hint--error"
                : "chunk-pane__hint"
            }
            data-testid="chunk-pane-size-message"
          >
            {sizeMessage}
          </p>
        </section>

        {splitting ? (
          <section className="chunk-pane__section">
            <Progress
              value={latest?.to ?? null}
              max={latest?.total}
              label={latest ? "Splitting…" : "Reading the PDF…"}
              data-testid="chunk-pane-progress-content"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="chunk-pane-cancel-button"
              onClick={() => cancelSplit(id)}
            >
              Cancel
            </Button>
          </section>
        ) : (
          <div className="chunk-pane__actions">
            <Button
              type="button"
              disabled={!file || maxMb === null || fitsAlready}
              data-testid="chunk-pane-split-button"
              onClick={() => startSplit(id, maxBytes)}
            >
              <IconScissors />
              Split
            </Button>
          </div>
        )}

        {job.error ? (
          <p
            role="alert"
            className="chunk-pane__notice chunk-pane__notice--error"
            data-testid="chunk-pane-error-message"
          >
            <IconAlertTriangle aria-hidden className="chunk-pane__icon" />
            {job.error}
          </p>
        ) : null}

        {file && job.status === "done" ? (
          <ChunkResults
            key={`${file.name}:${file.lastModified}:${job.maxBytes}`}
            source={file.name}
            parts={job.parts}
            maxBytes={job.maxBytes}
            parentId={parentId}
          />
        ) : null}
      </div>
    </div>
  );
}
