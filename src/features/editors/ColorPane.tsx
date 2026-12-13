import "@/styles/color-pane.css";
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconPalette,
  IconPhotoPlus,
  IconPlus,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { FileUploadDropzone } from "@/components/ui/file-upload";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/cn";
import {
  type ColorDoc,
  defaultColorDoc,
  extractPalette,
  imageToThumbnail,
  inkOn,
  MAX_COUNT,
  MIN_COUNT,
  newColorId,
  paletteCss,
  paletteHexes,
  parseColor,
  serializeColor,
  toHex6,
} from "@/lib/color-doc";
import { kindOf } from "@/lib/file-types";
import { IMAGE_ACCEPT } from "@/lib/image-formats";
import { storage } from "@/lib/storage";
import {
  serializeTheme,
  suggestLight,
  themeFromPalette,
} from "@/lib/theme-doc";
import * as ui from "@/lib/ui-styles";
import { createSiblingFile, saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { ColorField } from "@/features/editors/color-field";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { PaneSplit } from "@/features/editors/pane-split";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Largest image accepted for scanning (it is shrunk before it is stored). */
const MAX_IMAGE_BYTES = 40 * 1024 * 1024;

/**
 * `.color` files: a palette scanner. Drop, paste or pick an image (from disk
 * or an `.img` file in the workspace) and choose how many colours to pull
 * out — 2 to 20, rescanned live with `colorthief`. Colours can then be
 * edited, added or removed by hand. The file bar copies the palette as CSS
 * variables or turns it into a `.theme` for the app. Edits save automatically.
 */
export default function ColorPane({ id, name, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const initial = React.useMemo(() => {
    try {
      return {
        doc: parseColor(typeof content === "string" ? content : ""),
        error: null as string | null,
      };
    } catch (error) {
      return { doc: defaultColorDoc(), error: (error as Error).message };
    }
    // Mounted per file — `content` only seeds state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [doc, setDoc] = React.useState(initial.doc);
  const [parseError, setParseError] = React.useState(initial.error);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [scanning, setScanning] = React.useState(false);
  const [copied, setCopied] = React.useState<string | null>(null);

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  const docRef = React.useRef(doc);
  docRef.current = doc;
  useSaveHandler(registerSave, () => {
    if (!parseError) dispatch(saveContent(id, serializeColor(docRef.current)));
  });

  const update = (fn: (d: ColorDoc) => ColorDoc) => {
    const next = fn(docRef.current);
    docRef.current = next;
    setDoc(next);
    setParseError(null);
    save(serializeColor(next));
  };

  // Only the latest scan lands: a slider drag fires many.
  const scanSeq = React.useRef(0);
  const scan = async (from: ColorDoc) => {
    if (!from.image) return;
    const seq = ++scanSeq.current;
    setScanning(true);
    setActionError(null);
    try {
      const colors = await extractPalette(from.image, from, from.colors);
      if (seq === scanSeq.current) update((d) => ({ ...d, colors }));
    } catch (error) {
      if (seq === scanSeq.current) setActionError((error as Error).message);
    } finally {
      if (seq === scanSeq.current) setScanning(false);
    }
  };

  const scanTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(scanTimer.current), []);
  /** Applies `patch` to the scan settings and rescans shortly after. */
  const setScanOption = (patch: Partial<ColorDoc>) => {
    update((d) => ({ ...d, ...patch }));
    clearTimeout(scanTimer.current);
    scanTimer.current = setTimeout(() => void scan(docRef.current), 180);
  };

  const loadImage = async (bytes: ArrayBuffer) => {
    if (bytes.byteLength > MAX_IMAGE_BYTES) {
      setActionError("That image is larger than 40 MB.");
      return;
    }
    setScanning(true);
    setActionError(null);
    try {
      const image = await imageToThumbnail(bytes);
      update((d) => ({ ...d, image }));
      await scan(docRef.current);
    } catch (error) {
      setActionError((error as Error).message);
      setScanning(false);
    }
  };
  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    await loadImage(await file.arrayBuffer());
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const file = [...e.clipboardData.files].find((f) =>
      f.type.startsWith("image/"),
    );
    if (!file) return;
    e.preventDefault();
    void loadFile(file);
  };

  const flash = (key: string) => {
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1200);
  };
  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(key);
    } catch (error) {
      setActionError(`Copy failed: ${(error as Error).message ?? error}`);
    }
  };

  const baseName = name.replace(/\.[^.]+$/, "") || "palette";
  const hexes = paletteHexes(doc);

  const makeTheme = () => {
    if (!hexes.length) return;
    const isLight = suggestLight(hexes);
    void dispatch(
      createSiblingFile(
        id,
        `${baseName}.theme`,
        serializeTheme({
          version: 1,
          name: baseName,
          theme: themeFromPalette(hexes, isLight),
          palette: hexes,
          paletteFrom: id,
        }),
      ),
    );
  };

  return (
    <>
      <FileBarSlot>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={ui.paneToolbarBtn}
          data-testid="color-pane-copy-css-button"
          disabled={!hexes.length}
          onClick={() => void copyText(paletteCss(doc), "css")}
          title="Copy the palette as CSS custom properties"
        >
          {copied === "css" ? (
            <IconCheck aria-hidden className="pane-icon" />
          ) : (
            <IconCopy aria-hidden className="pane-icon" />
          )}
          {copied === "css" ? "Copied" : "Copy CSS"}
        </Button>
        <Button
          type="button"
          size="sm"
          className={ui.paneToolbarSolidBtn}
          data-testid="color-pane-make-theme-button"
          disabled={!hexes.length}
          onClick={makeTheme}
          title="Create a .theme for the app from this palette"
        >
          <IconPalette aria-hidden className="pane-icon" />
          Make theme
        </Button>
      </FileBarSlot>

      <div className="color-pane" data-testid="color-pane" onPaste={onPaste}>
        <PaneSplit sideSize="20rem">
          <div className="color-pane__stage-area">
            {doc.image ? (
              <figure className="color-pane__figure">
                <img
                  className={cn(
                    "color-pane__image",
                    scanning && "color-pane__image--scanning",
                  )}
                  src={doc.image}
                  alt="Scanned source"
                  data-testid="color-pane-image-content"
                />
              </figure>
            ) : (
              <FileUploadDropzone
                className="color-pane__dropzone"
                accept={IMAGE_ACCEPT}
                multiple={false}
                title="Drop, paste or pick an image to scan"
                hint="PNG, JPEG, WebP, GIF, HEIC, TIFF, SVG…"
                data-testid="color-pane-dropzone"
                onFilesAdded={(files) => void loadFile(files[0])}
                onFilesRejected={() =>
                  setActionError("That file is not an image.")
                }
              />
            )}

            {hexes.length ? (
              <ul className="color-pane__strip" data-testid="color-pane-strip-list">
                {doc.colors.map((c) => (
                  <li
                    key={c.id}
                    className="color-pane__swatch"
                    style={{
                      backgroundColor: c.hex,
                      color: inkOn(c.hex),
                      flexGrow: Math.max(c.share, 0.04),
                    }}
                  >
                    <button
                      type="button"
                      className="color-pane__swatch-button"
                      title={`Copy ${c.hex}`}
                      data-testid={`color-pane-swatch-${c.id}-button`}
                      onClick={() => void copyText(c.hex, c.id)}
                    >
                      <span className="color-pane__hex">
                        {copied === c.id ? "Copied" : c.hex}
                      </span>
                      {c.share > 0 ? (
                        <span className="color-pane__share">
                          {Math.round(c.share * 100)}%
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="color-pane__note" data-testid="color-pane-empty-message">
                No colours yet — scan an image or add one by hand.
              </p>
            )}

            {parseError ? (
              <p
                className="color-pane__error"
                role="alert"
                data-testid="color-pane-parse-error-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                This file is not a valid palette ({parseError}). Any change
                replaces it with the palette shown.
              </p>
            ) : null}
            {actionError ? (
              <p
                className="color-pane__error"
                role="alert"
                data-testid="color-pane-action-error-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                {actionError}
              </p>
            ) : null}
          </div>

          <aside className="color-pane__side" aria-label="Palette settings">
            <Section title="Image">
              <ImageSource
                hasImage={Boolean(doc.image)}
                onFile={(file) => void loadFile(file)}
                onBytes={(bytes) => void loadImage(bytes)}
                onRemove={() => update((d) => ({ ...d, image: null }))}
                onError={setActionError}
              />
            </Section>

            <Section title="Scan">
              <Slider
                size="sm"
                label="Colours"
                data-testid="color-pane-count-input"
                min={MIN_COUNT}
                max={MAX_COUNT}
                step={1}
                value={doc.count}
                formatValue={(v) => String(v)}
                onValueChange={(count) => setScanOption({ count })}
              />
              <div className="pane-field">
                <span className="pane-field__label">Colour space</span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  aria-label="Colour space"
                  value={doc.colorSpace}
                  onValueChange={(v) => {
                    if (v) setScanOption({ colorSpace: v as ColorDoc["colorSpace"] });
                  }}
                >
                  <ToggleGroupItem value="oklch" data-testid="color-pane-space-oklch-button">
                    OKLCH
                  </ToggleGroupItem>
                  <ToggleGroupItem value="rgb" data-testid="color-pane-space-rgb-button">
                    RGB
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <label className="pane-field__check">
                <Checkbox
                  className="pane-field__checkbox"
                  data-testid="color-pane-ignore-white-checkbox"
                  checked={doc.ignoreWhite}
                  onChange={(e) => setScanOption({ ignoreWhite: e.target.checked })}
                />
                Skip near-white pixels
              </label>
              {doc.image ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="color-pane-rescan-button"
                  disabled={scanning}
                  onClick={() => void scan(docRef.current)}
                >
                  <IconRefresh aria-hidden className="pane-icon" />
                  {scanning ? "Scanning…" : "Rescan"}
                </Button>
              ) : (
                <p className="pane-field__hint">
                  Add an image to scan; the count sets how many colours it
                  yields.
                </p>
              )}
            </Section>

            <Section title={`Colours · ${doc.colors.length}`}>
              {doc.colors.map((c, i) => (
                <ColorField
                  key={c.id}
                  label={`Colour ${i + 1}`}
                  testId={`color-pane-color-${c.id}`}
                  value={c.hex}
                  normalize={toHex6}
                  onChange={(hex) =>
                    update((d) => ({
                      ...d,
                      colors: d.colors.map((x) =>
                        x.id === c.id ? { ...x, hex } : x,
                      ),
                    }))
                  }
                  trailing={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${c.hex}`}
                      data-testid={`color-pane-color-${c.id}-remove-button`}
                      onClick={() =>
                        update((d) => ({
                          ...d,
                          colors: d.colors.filter((x) => x.id !== c.id),
                        }))
                      }
                    >
                      <IconTrash aria-hidden className="pane-icon" />
                    </Button>
                  }
                />
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="color-pane-add-button"
                onClick={() =>
                  update((d) => ({
                    ...d,
                    colors: [
                      ...d.colors,
                      {
                        id: newColorId(),
                        hex: d.colors.at(-1)?.hex ?? "#888888",
                        share: 0,
                      },
                    ],
                  }))
                }
              >
                <IconPlus aria-hidden className="pane-icon" />
                Add colour
              </Button>
            </Section>
          </aside>
        </PaneSplit>
      </div>
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="color-pane__section">
      <h3 className="color-pane__heading">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Where the scanned image comes from: a file from disk, or an `.img` file
 * already in the workspace.
 */
function ImageSource({
  hasImage,
  onFile,
  onBytes,
  onRemove,
  onError,
}: {
  hasImage: boolean;
  onFile: (file: File | undefined) => void;
  onBytes: (bytes: ArrayBuffer) => void;
  onRemove: () => void;
  onError: (message: string | null) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const images = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && kindOf(n.name) === "image")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join("/") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );

  const pickWorkspace = async (nodeId: string) => {
    const bytes = await storage.getContent(nodeId);
    if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength) {
      onError("That image file is empty.");
      return;
    }
    onBytes(bytes);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif,.tif,.tiff"
        className="color-pane__file-input"
        data-testid="color-pane-image-file-input"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="pane-field__row">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="color-pane-image-button"
          onClick={() => inputRef.current?.click()}
        >
          <IconPhotoPlus aria-hidden className="pane-icon" />
          {hasImage ? "Replace" : "Choose image"}
        </Button>
        {hasImage ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            data-testid="color-pane-image-remove-button"
            onClick={onRemove}
          >
            <IconTrash aria-hidden className="pane-icon" />
            Remove
          </Button>
        ) : null}
      </div>
      {images.length ? (
        <div className="pane-field">
          <span className="pane-field__label">From workspace</span>
          <Select value="" onValueChange={(v) => void pickWorkspace(v)}>
            <SelectTrigger
              size="sm"
              className="pane-field__select"
              aria-label="Scan an image from the workspace"
              data-testid="color-pane-workspace-image-select"
            >
              <SelectValue placeholder="Pick an .img file…" />
            </SelectTrigger>
            <SelectContent>
              {images.map((img) => (
                <SelectItem key={img.id} value={img.id}>
                  {img.path}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <p className="pane-field__hint">
        Only a small copy is kept in the file, so it can be rescanned later.
        You can also paste an image here.
      </p>
    </>
  );
}
