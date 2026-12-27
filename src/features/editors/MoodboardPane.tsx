import "@/styles/moodboard-pane.css";
import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  DragOverlay,
  type DragStartEvent,
  pointerWithin,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  type SortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconColorPicker,
  IconColorSwatch,
  IconColumns,
  IconCopy,
  IconCopyPlus,
  IconExternalLink,
  IconFocusCentered,
  IconLayoutCollage,
  IconLink,
  IconLoader2,
  IconMinus,
  IconPalette,
  IconPhotoDown,
  IconPhoto,
  IconPhotoPlus,
  IconPlus,
  IconQuote,
  IconRefresh,
  IconTrash,
  IconTypography,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import * as React from "react";
import { createPortal } from "react-dom";

import { NumberPop } from "@/components/craft/number-pop";
import { MoodboardArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { hostOf, normalizeUrl } from "@/lib/bookmark-doc";
import { fetchBookmarkPreview } from "@/lib/bookmark-preview";
import { cn } from "@/lib/cn";
import {
  defaultColorDoc,
  inkOn,
  MAX_COUNT,
  MIN_COUNT,
  newColorId,
  serializeColor,
  toHex6,
} from "@/lib/color-doc";
import { useDragSensors } from "@/lib/dnd-sensors";
import { baseNameLength, kindOf } from "@/lib/file-types";
import {
  boardColors,
  cloneItem,
  columnCount,
  emptyMoodboard,
  estimateHeight,
  itemFromText,
  MAX_COLUMNS,
  MIN_COLUMNS,
  masonry,
  balanceColumns,
  groupColumns,
  type MoodSlot,
  placeItems,
  shownColumn,
  type MoodboardDoc,
  type MoodColor,
  type MoodImage,
  type MoodItem,
  type MoodLink,
  type MoodSpacing,
  type MoodText,
  type MoodTextStyle,
  newMoodId,
  parseMoodboard,
  serializeMoodboard,
  SPACING_PX,
  splitQuote,
} from "@/lib/moodboard-doc";
import {
  fetchMoodPicture,
  isImageFile,
  picturesPalette,
  readMoodPicture,
} from "@/lib/moodboard-image";
import { downloadFile, storage } from "@/lib/storage";
import * as ui from "@/lib/ui-styles";
import { createSiblingFile, openFile, saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { NODE_MIME, TAB_MIME } from "@/features/explorer/dnd";
import { ColorField } from "@/features/editors/color-field";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { PaneBarButton } from "@/features/editors/pane-bar-button";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { PaneSplit } from "@/features/editors/pane-split";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Largest picture file accepted (it is shrunk before it is stored). */
const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
/** Undo steps kept. */
const HISTORY_LIMIT = 100;
/** Edits to one field this close together undo as one step. */
const MERGE_MS = 1200;
/** Colours "Pull colours" adds, from one picture / from the whole board. */
const PULL_ONE = 5;
const PULL_ALL = 6;
/**
 * Pixel budget of an exported PNG. Safari refuses canvases above ~16.7 M
 * pixels; a tall board is drawn at a lower scale to stay under it.
 */
const MAX_EXPORT_PIXELS = 16_000_000;
/** Widest the wall is laid out at 100 %, however wide the pane. */
const MAX_SHEET_PX = 1600;
/** Zoom range, and the stops the − / + buttons and keys step through. */
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 3;
const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3];

function clampZoom(z: number) {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

const TEXT_STYLE_LABEL: Record<MoodTextStyle, string> = {
  word: "Word",
  quote: "Quote",
  note: "Note",
};
const TYPE_LABEL: Record<MoodItem["type"], string> = {
  image: "Picture",
  color: "Colour",
  text: "Text",
  link: "Link",
};
const COLUMN_CHOICES = Array.from(
  { length: MAX_COLUMNS - MIN_COLUMNS + 1 },
  (_, i) => MIN_COLUMNS + i,
);
const SPACING_LABEL: Record<MoodSpacing, string> = {
  tight: "Tight",
  normal: "Normal",
  airy: "Airy",
};

type Notice = { tone: "busy" | "info" | "error"; text: string };

/** Fields any tile may change; each tile type takes its own. */
type ItemPatch = Partial<Omit<MoodImage, "id" | "type">> &
  Partial<Omit<MoodColor, "id" | "type">> &
  Partial<Omit<MoodText, "id" | "type">> &
  Partial<Omit<MoodLink, "id" | "type">>;

/** Tiles stay put while one is dragged; the target is outlined instead. */
const noShift: SortingStrategy = () => null;

/** The tile under the pointer; the nearest one for keyboard drags. */
const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

/** Text fields, where keys and pastes belong to the field. */
function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, select") !== null)
  );
}

/**
 * `.moodboard` files: a mood board — pictures, colour swatches, words,
 * quotes, notes and links on a masonry wall that reflows to the pane.
 *
 * Pictures come from the tool bar floating at the top centre, a paste, a
 * drop (files, or images and links dragged in from a web page) or an `.img`
 * file in the workspace, and are embedded in the file. Pasted text becomes
 * a link, a swatch or a text tile depending on what it is. Drag a tile into
 * any gap or column (or lift it with Space and use the arrow keys); click a
 * tile to edit it in the side column. The wall zooms (25–300 %) from the
 * tool bar, ⌘/Ctrl + wheel, a trackpad or touch pinch, or ⌘/Ctrl + = / − /
 * 0; zoom is a view setting and is not saved. "Pull colours" reads the
 * pictures' palette with colorthief; the swatches can be saved as a
 * `.color` file, and the whole board exported as a PNG. Edits autosave;
 * ⌘/Ctrl+Z undoes.
 *
 * Styles: BEM blocks `moodboard-pane` and `moodboard-tile`
 * (`src/styles/moodboard-pane.css`).
 *
 * @param props - {@link PaneProps}; `content` seeds the board once.
 */
export default function MoodboardPane({
  id,
  name,
  content,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const initial = React.useMemo(() => {
    try {
      return {
        doc: parseMoodboard(typeof content === "string" ? content : ""),
        error: null as string | null,
      };
    } catch (error) {
      return { doc: emptyMoodboard(), error: (error as Error).message };
    }
    // Mounted per file — `content` only seeds state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [doc, setDoc] = React.useState(initial.doc);
  const [parseError, setParseError] = React.useState(initial.error);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [fetching, setFetching] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [linkDraft, setLinkDraft] = React.useState<string | null>(null);
  const baseName = name.slice(0, baseNameLength(name)) || "moodboard";

  /* ───────────── Document, saving, history ───────────── */

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  const docRef = React.useRef(doc);
  docRef.current = doc;
  const selectedRef = React.useRef(selectedId);
  selectedRef.current = selectedId;
  useSaveHandler(registerSave, () => {
    if (!parseError) {
      dispatch(saveContent(id, serializeMoodboard(docRef.current)));
    }
  });

  const history = React.useRef({
    past: [] as MoodboardDoc[],
    future: [] as MoodboardDoc[],
    key: null as string | null,
    at: 0,
  });

  const commit = React.useCallback(
    (next: MoodboardDoc) => {
      docRef.current = next;
      setDoc(next);
      setParseError(null);
      save(serializeMoodboard(next));
    },
    [save],
  );

  /**
   * Applies `fn` as one undo step. Edits sharing a `merge` key within
   * {@link MERGE_MS} fold into one step (typing, slider drags);
   * `history: false` changes the board without an undo step (a link
   * preview arriving).
   */
  const update = React.useCallback(
    (
      fn: (d: MoodboardDoc) => MoodboardDoc,
      options: { merge?: string; history?: boolean } = {},
    ) => {
      const prev = docRef.current;
      const next = fn(prev);
      if (next === prev) return;
      if (options.history !== false) {
        const h = history.current;
        const now = Date.now();
        const merging =
          options.merge !== undefined &&
          h.key === options.merge &&
          now - h.at < MERGE_MS;
        if (!merging) {
          h.past.push(prev);
          if (h.past.length > HISTORY_LIMIT) h.past.shift();
        }
        h.future = [];
        h.key = options.merge ?? null;
        h.at = now;
      }
      commit(next);
    },
    [commit],
  );

  const undo = React.useCallback(() => {
    const h = history.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(docRef.current);
    h.key = null;
    commit(prev);
  }, [commit]);

  const redo = React.useCallback(() => {
    const h = history.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(docRef.current);
    h.key = null;
    commit(next);
  }, [commit]);

  /* ───────────── Tiles ───────────── */

  const [revealId, setRevealId] = React.useState<string | null>(null);

  // Wall geometry of the last render, for callbacks that place tiles.
  const colsRef = React.useRef(1);
  const colWidthRef = React.useRef(0);
  const gapRef = React.useRef(SPACING_PX[doc.spacing]);
  // Rendered tile heights, by id, with the width they were measured at.
  const heights = React.useRef(new Map<string, { h: number; w: number }>());

  /** A tile's rendered height, or an estimate at the current column width. */
  const tileHeight = React.useCallback((item: MoodItem) => {
    const width = colWidthRef.current || 240;
    const measured = heights.current.get(item.id);
    return measured && Math.abs(measured.w - width) < 1
      ? measured.h
      : estimateHeight(item, width, docRef.current.captions);
  }, []);

  /** The slot right after tile `itemId`, in its column; null if it is gone. */
  const slotAfter = React.useCallback((itemId: string | null) => {
    const cols = colsRef.current;
    const items = docRef.current.items;
    const item = itemId ? items.find((x) => x.id === itemId) : undefined;
    if (!item) return null;
    const col = shownColumn(item, cols);
    const index = groupColumns(items, cols)[col].indexOf(item) + 1;
    return { col, index } satisfies MoodSlot;
  }, []);

  /**
   * Adds `items` as one undo step and selects the last of them. They go to
   * `slot`; with `"auto"`, right after the selected tile; with `null` (or
   * nothing selected), each to the shortest column.
   */
  const insertItems = React.useCallback(
    (
      items: MoodItem[],
      slot: MoodSlot | null | "auto" = "auto",
      select = true,
    ) => {
      if (!items.length) return;
      const cols = colsRef.current;
      update((d) => {
        const target = slot === "auto" ? slotAfter(selectedRef.current) : slot;
        if (target) {
          return { ...d, items: placeItems(d.items, items, target, cols) };
        }
        const start = groupColumns(d.items, cols).map((column) =>
          column.reduce((sum, x) => sum + tileHeight(x) + gapRef.current, 0),
        );
        const assigned = masonry(
          items,
          cols,
          tileHeight,
          gapRef.current,
          start,
        );
        return {
          ...d,
          items: [
            ...d.items,
            ...items.map((x, i) => ({ ...x, col: assigned[i] }) as MoodItem),
          ],
        };
      });
      const last = items[items.length - 1].id;
      if (select) setSelectedId(last);
      setRevealId(last);
    },
    [update, slotAfter, tileHeight],
  );

  const patchItem = React.useCallback(
    (itemId: string, patch: ItemPatch, merge?: string) => {
      update(
        (d) => {
          const index = d.items.findIndex((x) => x.id === itemId);
          if (index < 0) return d;
          const items = d.items.slice();
          items[index] = { ...items[index], ...patch } as MoodItem;
          return { ...d, items };
        },
        { merge },
      );
    },
    [update],
  );

  const boardRef = React.useRef<HTMLDivElement>(null);

  const removeItem = React.useCallback(
    (itemId: string) => {
      update((d) =>
        d.items.some((x) => x.id === itemId)
          ? { ...d, items: d.items.filter((x) => x.id !== itemId) }
          : d,
      );
      if (selectedRef.current === itemId) setSelectedId(null);
      boardRef.current?.focus({ preventScroll: true });
    },
    [update],
  );

  const duplicateItem = React.useCallback(
    (itemId: string) => {
      const item = docRef.current.items.find((x) => x.id === itemId);
      if (item) insertItems([cloneItem(item)], slotAfter(itemId));
    },
    [insertItems, slotAfter],
  );

  /* ───────────── Adding ───────────── */

  const addPictures = React.useCallback(
    async (
      sources: ReadonlyArray<File | ArrayBuffer>,
      slot?: MoodSlot | null,
    ) => {
      if (!sources.length) return;
      setNotice({
        tone: "busy",
        text:
          sources.length === 1
            ? "Adding the picture…"
            : `Adding ${sources.length} pictures…`,
      });
      const added: MoodItem[] = [];
      let failed = 0;
      for (const source of sources) {
        try {
          const bytes =
            source instanceof ArrayBuffer ? source : await source.arrayBuffer();
          if (bytes.byteLength > MAX_IMAGE_BYTES) {
            failed++;
            continue;
          }
          const picture = await readMoodPicture(bytes);
          added.push({
            id: newMoodId(),
            type: "image",
            col: 0,
            caption: "",
            ...picture,
          });
        } catch {
          failed++;
        }
      }
      insertItems(added, slot);
      if (!failed) {
        setNotice(null);
      } else if (failed === sources.length) {
        setNotice({
          tone: "error",
          text:
            failed === 1
              ? "That file could not be read as a picture (or is over 40 MB)."
              : "None of those files could be read as pictures.",
        });
      } else {
        setNotice({
          tone: "error",
          text: `${failed} of ${sources.length} files could not be read as pictures.`,
        });
      }
    },
    [insertItems],
  );

  const fetchPreview = React.useCallback(
    async (itemId: string, url: string, refresh = false) => {
      setFetching((s) => new Set(s).add(itemId));
      try {
        const preview = await fetchBookmarkPreview(url);
        update(
          (d) => {
            const index = d.items.findIndex((x) => x.id === itemId);
            const item = d.items[index];
            if (!item || item.type !== "link" || item.url !== url) return d;
            const items = d.items.slice();
            items[index] = {
              ...item,
              title:
                (refresh ? preview.title : "") || item.title || preview.title,
              site: preview.siteName || item.site,
              image: preview.image || (refresh ? "" : item.image),
            };
            return { ...d, items };
          },
          { history: false },
        );
      } catch (error) {
        if (refresh || selectedRef.current === itemId) {
          setNotice({
            tone: "error",
            text: `No preview for this link — ${(error as Error).message}`,
          });
        }
      } finally {
        setFetching((s) => {
          const next = new Set(s);
          next.delete(itemId);
          return next;
        });
      }
    },
    [update],
  );

  /** A text tile, swatch or link for `text`; links fetch their preview. */
  const addFromText = React.useCallback(
    (text: string, slot?: MoodSlot | null) => {
      const item = itemFromText(text);
      if (!item) return false;
      insertItems([item], slot);
      if (item.type === "link") void fetchPreview(item.id, item.url);
      return true;
    },
    [fetchPreview, insertItems],
  );

  /**
   * A web address dropped on the board: a picture is fetched and embedded
   * when the site allows it; anything else becomes a link.
   */
  const addDroppedUrl = React.useCallback(
    async (url: string, slot?: MoodSlot | null) => {
      if (/\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#]|$)/i.test(url)) {
        setNotice({ tone: "busy", text: "Fetching the picture…" });
        try {
          const picture = await fetchMoodPicture(url);
          insertItems(
            [
              {
                id: newMoodId(),
                type: "image",
                col: 0,
                caption: "",
                ...picture,
              },
            ],
            slot,
          );
          setNotice(null);
          return;
        } catch {
          // The site refuses the read: keep it as a link instead.
          setNotice(null);
        }
      }
      addFromText(url, slot);
    },
    [addFromText, insertItems],
  );

  const [editRequest, setEditRequest] = React.useState(0);
  /** Selects `itemId` and puts the caret in its first field. */
  const requestEdit = React.useCallback((itemId: string) => {
    setSelectedId(itemId);
    setEditRequest((n) => n + 1);
  }, []);

  const addText = () => {
    const item: MoodText = {
      id: newMoodId(),
      type: "text",
      col: 0,
      text: "",
      style: "word",
    };
    insertItems([item]);
    requestEdit(item.id);
  };

  const addColor = () => {
    const colors = boardColors(docRef.current);
    const item: MoodColor = {
      id: newMoodId(),
      type: "color",
      col: 0,
      hex: colors.at(-1) ?? "#c8b6a6",
      name: "",
    };
    insertItems([item]);
    requestEdit(item.id);
  };

  const addLink = (text: string) => {
    const url = normalizeUrl(text);
    if (!url) {
      setNotice({ tone: "error", text: "That is not a web address." });
      return;
    }
    const item: MoodLink = {
      id: newMoodId(),
      type: "link",
      col: 0,
      url,
      title: "",
      site: hostOf(url),
      image: "",
    };
    insertItems([item]);
    setLinkDraft(null);
    void fetchPreview(item.id, url);
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const pickFiles = () => fileInputRef.current?.click();

  /* ───────────── Colours ───────────── */

  const pullColors = async (from: MoodImage[], afterId?: string) => {
    if (!from.length) return;
    setNotice({ tone: "busy", text: "Reading colours…" });
    try {
      const hexes = await picturesPalette(
        from,
        from.length === 1 ? PULL_ONE : PULL_ALL,
      );
      const have = new Set(boardColors(docRef.current));
      const fresh = hexes.filter((hex) => !have.has(hex));
      if (!fresh.length) {
        setNotice({
          tone: "info",
          text: "Those colours are already on the board.",
        });
        return;
      }
      const items: MoodColor[] = fresh.map((hex) => ({
        id: newMoodId(),
        type: "color",
        col: 0,
        hex,
        name: "",
      }));
      // One picture's colours sit under it; the board's fill the gaps.
      insertItems(items, afterId ? slotAfter(afterId) : null, false);
      setNotice({
        tone: "info",
        text: `Added ${fresh.length} ${fresh.length === 1 ? "colour" : "colours"}.`,
      });
    } catch (error) {
      setNotice({ tone: "error", text: (error as Error).message });
    }
  };

  const copyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setNotice({ tone: "info", text: `Copied ${hex}` });
    } catch (error) {
      setNotice({
        tone: "error",
        text: `Copy failed: ${(error as Error).message ?? error}`,
      });
    }
  };

  /** The board's swatches as a new `.color` palette next to this file. */
  const saveAsPalette = () => {
    const hexes = boardColors(docRef.current);
    if (!hexes.length) return;
    void dispatch(
      createSiblingFile(
        id,
        `${baseName}.color`,
        serializeColor({
          ...defaultColorDoc(),
          count: Math.min(MAX_COUNT, Math.max(MIN_COUNT, hexes.length)),
          colors: hexes.map((hex) => ({ id: newColorId(), hex, share: 0 })),
          image: null,
        }),
      ),
    );
  };

  /* ───────────── Layout ───────────── */

  const sheetRef = React.useRef<HTMLDivElement>(null);
  const sizerRef = React.useRef<HTMLDivElement>(null);
  // The board's visible width: the sheet is laid out at that width (up to
  // MAX_SHEET_PX) and zoom only scales it, so zooming never re-flows tiles.
  const [boardWidth, setBoardWidth] = React.useState(0);
  // The sheet's unscaled content width and height.
  const [sheetWidth, setSheetWidth] = React.useState(0);
  const [sheetHeight, setSheetHeight] = React.useState(0);
  React.useLayoutEffect(() => {
    const board = boardRef.current;
    const sheet = sheetRef.current;
    if (!board || !sheet) return;
    const read = () => {
      setBoardWidth((w) =>
        Math.abs(w - board.clientWidth) > 0.5 ? board.clientWidth : w,
      );
      const style = getComputedStyle(sheet);
      const width =
        sheet.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      setSheetWidth((w) => (Math.abs(w - width) > 0.5 ? width : w));
      // offsetHeight ignores the zoom transform.
      const height = sheet.offsetHeight;
      setSheetHeight((h) => (Math.abs(h - height) > 0.5 ? height : h));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(board);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [parseError]);

  const tileIds = React.useRef(new WeakMap<Element, string>());
  const tileEls = React.useRef(new Map<string, HTMLElement>());
  const tileObserver = React.useMemo(
    () =>
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              const itemId = tileIds.current.get(entry.target);
              if (!itemId) continue;
              const box = entry.borderBoxSize?.[0];
              const rect = box ? null : entry.target.getBoundingClientRect();
              const h = box ? box.blockSize : rect!.height;
              const w = box ? box.inlineSize : rect!.width;
              const old = heights.current.get(itemId);
              if (
                !old ||
                Math.abs(old.h - h) > 0.5 ||
                Math.abs(old.w - w) > 0.5
              ) {
                heights.current.set(itemId, { h, w });
              }
            }
          }),
    [],
  );
  // No disconnect on unmount: every tile's ref callback unobserves itself.

  // One stable ref callback per tile, so a re-render does not re-observe.
  const measureRefs = React.useRef(
    new Map<string, (el: HTMLElement | null) => void>(),
  );
  const measureRef = React.useCallback(
    (itemId: string) => {
      let fn = measureRefs.current.get(itemId);
      if (!fn) {
        let current: HTMLElement | null = null;
        fn = (el) => {
          if (current) {
            tileObserver?.unobserve(current);
            tileIds.current.delete(current);
            if (tileEls.current.get(itemId) === current) {
              tileEls.current.delete(itemId);
            }
          }
          current = el;
          if (el) {
            tileIds.current.set(el, itemId);
            tileEls.current.set(itemId, el);
            tileObserver?.observe(el);
          }
        };
        measureRefs.current.set(itemId, fn);
      }
      return fn;
    },
    [tileObserver],
  );

  const gap = SPACING_PX[doc.spacing];
  const cols = columnCount(sheetWidth, doc.columns, gap);
  const colWidth = sheetWidth > 0 ? (sheetWidth - gap * (cols - 1)) / cols : 0;
  colsRef.current = cols;
  colWidthRef.current = colWidth;
  gapRef.current = gap;
  const columns = React.useMemo(
    () => groupColumns(doc.items, cols),
    [doc.items, cols],
  );

  /* ───────────── Zoom ───────────── */

  // 1 = the wall fills the board's width. Not saved: it is a view, not
  // part of the board.
  const [zoom, setZoom] = React.useState(1);
  // The zoom asked for last, which may not have rendered yet (fast wheels).
  const zoomRef = React.useRef(1);
  // The zoom the DOM shows now, for turning screen points into sheet ones.
  const renderedZoom = React.useRef(1);
  const shownZoom = exporting ? 1 : zoom;
  const baseWidth = Math.min(boardWidth, MAX_SHEET_PX);
  // A sheet point to keep under a screen point once the new zoom is laid out.
  const zoomAnchor = React.useRef<{
    u: number;
    v: number;
    x: number;
    y: number;
  } | null>(null);
  const scrollHome = React.useRef(false);

  /** Zooms to `next`, keeping the screen point `at` (default: the board's
   *  centre) over the same spot of the wall. */
  const zoomTo = React.useCallback(
    (next: number, at?: { x: number; y: number }) => {
      const z = clampZoom(next);
      const board = boardRef.current;
      const sizer = sizerRef.current;
      if (board && sizer) {
        const b = board.getBoundingClientRect();
        const p = at ?? {
          x: b.left + board.clientWidth / 2,
          y: b.top + board.clientHeight / 2,
        };
        const r = sizer.getBoundingClientRect();
        const k = renderedZoom.current;
        zoomAnchor.current = {
          u: (p.x - r.left) / k,
          v: (p.y - r.top) / k,
          x: p.x,
          y: p.y,
        };
      }
      zoomRef.current = z;
      setZoom(z);
    },
    [],
  );

  const stepZoom = React.useCallback(
    (direction: 1 | -1) => {
      const z = zoomRef.current;
      const next =
        direction > 0
          ? (ZOOM_STEPS.find((s) => s > z + 0.001) ?? ZOOM_MAX)
          : ([...ZOOM_STEPS].reverse().find((s) => s < z - 0.001) ?? ZOOM_MIN);
      zoomTo(next);
    },
    [zoomTo],
  );

  /** The whole wall in view (never above 100 %), scrolled to the top. */
  const fitZoom = () => {
    const board = boardRef.current;
    const frame = board?.firstElementChild;
    if (!board || !(frame instanceof HTMLElement) || !sheetHeight) return;
    const style = getComputedStyle(frame);
    const room =
      board.clientHeight -
      parseFloat(style.paddingTop) -
      parseFloat(style.paddingBottom);
    zoomAnchor.current = null;
    scrollHome.current = true;
    const z = clampZoom(Math.min(1, room / sheetHeight));
    zoomRef.current = z;
    setZoom(z);
  };

  React.useLayoutEffect(() => {
    renderedZoom.current = zoom;
    const board = boardRef.current;
    const sizer = sizerRef.current;
    if (!board) return;
    if (scrollHome.current) {
      scrollHome.current = false;
      board.scrollTo({ left: 0, top: 0 });
      return;
    }
    const a = zoomAnchor.current;
    zoomAnchor.current = null;
    if (!a || !sizer) return;
    const r = sizer.getBoundingClientRect();
    board.scrollLeft += r.left + a.u * zoom - a.x;
    board.scrollTop += r.top + a.v * zoom - a.y;
  }, [zoom]);

  // ⌘/Ctrl + wheel and trackpad pinches (sent as ctrl + wheel), Safari's
  // gesture events, and two-finger pinches on touch screens.
  React.useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    let gesturing = false;
    let gestureBase = 1;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || gesturing) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const step = Math.max(-40, Math.min(40, dy));
      zoomTo(zoomRef.current * Math.exp(-step * 0.01), {
        x: e.clientX,
        y: e.clientY,
      });
    };
    type Gesture = Event & { scale: number; clientX: number; clientY: number };
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gesturing = true;
      gestureBase = zoomRef.current;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Gesture;
      zoomTo(gestureBase * g.scale, { x: g.clientX, y: g.clientY });
    };
    const onGestureEnd = (e: Event) => {
      e.preventDefault();
      gesturing = false;
    };
    let pinch: { distance: number; zoom: number } | null = null;
    const spread = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      pinch =
        e.touches.length === 2
          ? { distance: spread(e.touches) || 1, zoom: zoomRef.current }
          : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = [e.touches[0], e.touches[1]];
      zoomTo((pinch.zoom * spread(e.touches)) / pinch.distance, {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
      });
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    board.addEventListener("wheel", onWheel, { passive: false });
    board.addEventListener("gesturestart", onGestureStart);
    board.addEventListener("gesturechange", onGestureChange);
    board.addEventListener("gestureend", onGestureEnd);
    board.addEventListener("touchstart", onTouchStart, { passive: true });
    board.addEventListener("touchmove", onTouchMove, { passive: false });
    board.addEventListener("touchend", onTouchEnd);
    board.addEventListener("touchcancel", onTouchEnd);
    return () => {
      board.removeEventListener("wheel", onWheel);
      board.removeEventListener("gesturestart", onGestureStart);
      board.removeEventListener("gesturechange", onGestureChange);
      board.removeEventListener("gestureend", onGestureEnd);
      board.removeEventListener("touchstart", onTouchStart);
      board.removeEventListener("touchmove", onTouchMove);
      board.removeEventListener("touchend", onTouchEnd);
      board.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [parseError, zoomTo]);

  React.useEffect(() => {
    if (!revealId) return;
    tileEls.current.get(revealId)?.scrollIntoView({ block: "nearest" });
    setRevealId(null);
  }, [revealId, columns]);

  /* ───────────── Dragging tiles ───────────── */

  const sensors = useDragSensors({
    coordinateGetter: sortableKeyboardCoordinates,
  });
  const [activeId, setActiveId] = React.useState<string | null>(null);
  // Where the dragged tile will land, drawn as a line in that column.
  const [dropSlot, setDropSlot] = React.useState<MoodSlot | null>(null);
  const dropSlotRef = React.useRef<MoodSlot | null>(null);
  const dragStart = React.useRef<{ x: number; y: number } | null>(null);
  // The click that ends a mouse drag must not clear the selection.
  const justDragged = React.useRef(false);
  const itemIds = React.useMemo(() => doc.items.map((x) => x.id), [doc.items]);
  const colEls = React.useRef<(HTMLElement | null)[]>([]);

  /**
   * The slot at (x, y) on the board: the nearest column, before the first
   * of its tiles (other than `skipId`) whose middle is below `y`. Anywhere
   * works — a gap, below the last tile, an empty column. Null off the board.
   */
  const slotAt = (x: number, y: number, skipId?: string): MoodSlot | null => {
    const board = boardRef.current?.getBoundingClientRect();
    if (
      !board ||
      x < board.left ||
      x > board.right ||
      y < board.top ||
      y > board.bottom
    ) {
      return null;
    }
    let col = -1;
    let nearest = Infinity;
    colEls.current.slice(0, cols).forEach((el, c) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const distance = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (distance < nearest) {
        nearest = distance;
        col = c;
      }
    });
    if (col < 0) return null;
    let index = 0;
    for (const item of columns[col] ?? []) {
      if (item.id === skipId) continue;
      const r = tileEls.current.get(item.id)?.getBoundingClientRect();
      if (!r || r.top + r.height / 2 >= y) break;
      index++;
    }
    return { col, index };
  };

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    setActiveId(String(active.id));
    setSelectedId(String(active.id));
    const e = activatorEvent as (MouseEvent & TouchEvent) | null;
    const touch = e && "touches" in e ? e.touches[0] : undefined;
    dragStart.current = touch
      ? { x: touch.clientX, y: touch.clientY }
      : e && "clientX" in e
        ? { x: e.clientX, y: e.clientY }
        : null; // keyboard: follow the lifted tile instead
  };
  // The live pointer while dragging: `delta` drifts once the board
  // auto-scrolls, the viewport position does not.
  const pointer = React.useRef<{ x: number; y: number } | null>(null);
  React.useEffect(() => {
    if (!activeId) return;
    const onPointer = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) pointer.current = { x: t.clientX, y: t.clientY };
    };
    window.addEventListener("pointermove", onPointer, true);
    window.addEventListener("touchmove", onTouch, true);
    return () => {
      window.removeEventListener("pointermove", onPointer, true);
      window.removeEventListener("touchmove", onTouch, true);
      pointer.current = null;
    };
  }, [activeId]);

  const onDragMove = ({ active, delta }: DragMoveEvent) => {
    const start = dragStart.current;
    const rect = active.rect.current.translated;
    const point = start
      ? (pointer.current ?? { x: start.x + delta.x, y: start.y + delta.y })
      : rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : null;
    const slot = point ? slotAt(point.x, point.y, String(active.id)) : null;
    const prev = dropSlotRef.current;
    if (prev?.col === slot?.col && prev?.index === slot?.index) return;
    dropSlotRef.current = slot;
    setDropSlot(slot);
  };
  const endDrag = () => {
    setActiveId(null);
    setDropSlot(null);
    dropSlotRef.current = null;
    dragStart.current = null;
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
  };
  const onDragEnd = ({ active }: DragEndEvent) => {
    const slot = dropSlotRef.current;
    endDrag();
    if (!slot) return;
    update((d) => {
      const moving = d.items.find((x) => x.id === active.id);
      if (!moving) return d;
      const items = placeItems(d.items, [moving], slot, cols);
      const same = items.every(
        (x, i) => x.id === d.items[i].id && x.col === d.items[i].col,
      );
      return same ? d : { ...d, items };
    });
  };

  /* ───────────── Paste, drop, keys ───────────── */

  const onPaste = (e: React.ClipboardEvent) => {
    if (isEditable(e.target) || parseError) return;
    const files = [...e.clipboardData.files].filter(isImageFile);
    if (files.length) {
      e.preventDefault();
      void addPictures(files);
      return;
    }
    if (addFromText(e.clipboardData.getData("text/plain"))) e.preventDefault();
  };

  const [dropping, setDropping] = React.useState(false);
  const acceptsDrop = (e: React.DragEvent) => {
    const types = e.dataTransfer.types;
    if (types.includes(TAB_MIME) || types.includes(NODE_MIME)) return false;
    return (
      types.includes("Files") ||
      types.includes("text/uri-list") ||
      types.includes("text/plain")
    );
  };
  const onDragOverBoard = (e: React.DragEvent<HTMLDivElement>) => {
    if (!acceptsDrop(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (!dropping) setDropping(true);
  };
  const onDragLeaveBoard = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDropping(false);
    }
  };
  const onDropBoard = (e: React.DragEvent<HTMLDivElement>) => {
    setDropping(false);
    if (!acceptsDrop(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // Everything is read now: the drop's data is gone once the event ends.
    const at = slotAt(e.clientX, e.clientY);
    const all = [...e.dataTransfer.files];
    const files = all.filter(isImageFile);
    if (files.length) {
      void addPictures(files, at);
      return;
    }
    if (all.length) {
      setNotice({
        tone: "error",
        text: "Only pictures can be dropped on a moodboard.",
      });
      return;
    }
    const uri = e.dataTransfer
      .getData("text/uri-list")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith("#"));
    if (uri) {
      void addDroppedUrl(uri, at);
      return;
    }
    addFromText(e.dataTransfer.getData("text/plain"), at);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || activeId || isEditable(e.target)) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && key === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && (key === "=" || key === "+")) {
      e.preventDefault();
      stepZoom(1);
      return;
    }
    if (mod && key === "-") {
      e.preventDefault();
      stepZoom(-1);
      return;
    }
    if (mod && key === "0") {
      e.preventDefault();
      zoomTo(1);
      return;
    }
    // Tile keys only while the board itself has focus.
    const current = selectedRef.current;
    if (!current || !boardRef.current?.contains(e.target as Node)) return;
    if (!mod && (key === "delete" || key === "backspace")) {
      e.preventDefault();
      removeItem(current);
    } else if (mod && key === "d") {
      e.preventDefault();
      duplicateItem(current);
    } else if (key === "escape") {
      e.preventDefault();
      setSelectedId(null);
      boardRef.current?.focus({ preventScroll: true });
    }
  };

  /* ───────────── Export ───────────── */

  const exportPng = async () => {
    const sheet = sheetRef.current;
    if (!sheet || !docRef.current.items.length || exporting) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setExporting(true);
    setNotice({ tone: "busy", text: "Drawing the PNG…" });
    try {
      // Two frames: React renders the export look, the browser lays it out.
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const { domToBlob } = await import("modern-screenshot");
      const area = sheet.offsetWidth * sheet.offsetHeight || 1;
      const scale = Math.max(
        0.5,
        Math.min(2, Math.sqrt(MAX_EXPORT_PIXELS / area)),
      );
      const blob = await domToBlob(sheet, {
        scale,
        type: "image/png",
        backgroundColor: getComputedStyle(sheet).backgroundColor,
        timeout: 8000,
      });
      downloadFile(`${baseName}.png`, await blob.arrayBuffer(), "image/png");
      setNotice(null);
    } catch (error) {
      setNotice({
        tone: "error",
        text: `Export failed: ${(error as Error).message ?? error}`,
      });
    } finally {
      setExporting(false);
    }
  };

  /* ───────────── Effects ───────────── */

  // Short confirmations fade on their own.
  React.useEffect(() => {
    if (notice?.tone !== "info") return;
    const timer = setTimeout(
      () => setNotice((n) => (n === notice ? null : n)),
      1800,
    );
    return () => clearTimeout(timer);
  }, [notice]);

  const editorRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!editRequest) return;
    const frame = requestAnimationFrame(() => {
      editorRef.current
        ?.querySelector<HTMLElement>(
          "textarea, input:not([type='color']):not([type='checkbox'])",
        )
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [editRequest]);

  const onSelectTile = React.useCallback((itemId: string) => {
    setSelectedId(itemId);
  }, []);

  /* ───────────── Render ───────────── */

  if (parseError) {
    return (
      <div
        className="moodboard-pane__error"
        data-testid="moodboard-pane-error-message"
      >
        <IconAlertTriangle aria-hidden className="pane-icon" />
        <p className="moodboard-pane__error-title">
          This moodboard file could not be read
        </p>
        <p className="moodboard-pane__error-text">
          It is not valid moodboard JSON ({parseError}). Starting a blank board
          replaces the file's contents.
        </p>
        <Button
          variant="outline"
          size="sm"
          data-testid="moodboard-pane-reset-button"
          onClick={() => update(() => emptyMoodboard())}
        >
          <IconLayoutCollage aria-hidden className="pane-icon" />
          Start a blank board
        </Button>
      </div>
    );
  }

  const selected = doc.items.find((x) => x.id === selectedId) ?? null;
  const activeItem = activeId
    ? (doc.items.find((x) => x.id === activeId) ?? null)
    : null;
  const pictures = doc.items.filter((x): x is MoodImage => x.type === "image");
  const colors = boardColors(doc);
  const canUndo = history.current.past.length > 0;
  const canRedo = history.current.future.length > 0;
  const busy = notice?.tone === "busy";

  return (
    <>
      <FileBarSlot>
        <span className={ui.meta} data-testid="moodboard-pane-count-message">
          {doc.items.length} {doc.items.length === 1 ? "tile" : "tiles"}
        </span>
        <PaneBarButton
          label={exporting ? "Exporting…" : "Download PNG"}
          hint="The whole board as one image"
          solid
          data-testid="moodboard-pane-export-png-button"
          disabled={!doc.items.length || exporting}
          onClick={() => void exportPng()}
        >
          {exporting ? (
            <IconLoader2 aria-hidden className="pane-icon animate-spin" />
          ) : (
            <IconPhotoDown aria-hidden className="pane-icon" />
          )}
        </PaneBarButton>
      </FileBarSlot>

      <div
        className={cn(
          "moodboard-pane",
          activeId && "moodboard-pane--dragging",
          exporting && "moodboard-pane--exporting",
        )}
        data-testid="moodboard-pane"
        onPaste={onPaste}
        onKeyDown={onKeyDown}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.heic,.heif,.tif,.tiff"
          className="moodboard-pane__file-input"
          data-testid="moodboard-pane-file-input"
          tabIndex={-1}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void addPictures(files);
          }}
        />
        <PaneSplit sideSize="18rem">
          <div
            className="moodboard-pane__stage"
            // Takes dropped files itself: the app's file-drop overlay steps aside.
            data-file-drop-target
            onDragOver={onDragOverBoard}
            onDragLeave={onDragLeaveBoard}
            onDrop={onDropBoard}
          >
            <div
              ref={boardRef}
              className="moodboard-pane__board"
              tabIndex={-1}
              aria-label="Moodboard"
              data-testid="moodboard-pane-board"
              onClick={() => {
                if (!justDragged.current) setSelectedId(null);
              }}
            >
              <div className="moodboard-pane__frame">
                <div
                  ref={sizerRef}
                  className="moodboard-pane__sizer"
                  style={
                    baseWidth > 0
                      ? {
                          width: baseWidth * shownZoom,
                          height: sheetHeight * shownZoom,
                        }
                      : undefined
                  }
                >
                  <div
                    ref={sheetRef}
                    className="moodboard-pane__sheet"
                    style={
                      baseWidth > 0
                        ? {
                            width: baseWidth,
                            transform:
                              shownZoom === 1
                                ? undefined
                                : `scale(${shownZoom})`,
                          }
                        : undefined
                    }
                  >
                    {exporting ? (
                      doc.title.trim() ? (
                        <h2 className="moodboard-pane__title-text">
                          {doc.title}
                        </h2>
                      ) : null
                    ) : (
                      <input
                        className="moodboard-pane__title"
                        value={doc.title}
                        placeholder={baseName}
                        aria-label="Board title"
                        data-testid="moodboard-pane-title-input"
                        onChange={(e) =>
                          update((d) => ({ ...d, title: e.target.value }), {
                            merge: "title",
                          })
                        }
                      />
                    )}

                    {doc.items.length ? (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={collisionDetection}
                        onDragStart={onDragStart}
                        onDragMove={onDragMove}
                        onDragEnd={onDragEnd}
                        onDragCancel={endDrag}
                      >
                        <SortableContext items={itemIds} strategy={noShift}>
                          <div
                            className="moodboard-pane__grid"
                            style={
                              {
                                "--mood-gap": `${gap}px`,
                              } as React.CSSProperties
                            }
                            data-testid="moodboard-pane-tile-list"
                          >
                            {columns.map((column, c) => {
                              // The drop line sits at the slot's index,
                              // counted without the tile being dragged.
                              const line =
                                activeId && dropSlot?.col === c
                                  ? dropSlot.index
                                  : -1;
                              const children: React.ReactNode[] = [];
                              let n = 0;
                              for (const item of column) {
                                if (item.id !== activeId) {
                                  if (n === line) {
                                    children.push(<DropLine key="drop-line" />);
                                  }
                                  n++;
                                }
                                children.push(
                                  <SortableTile
                                    key={item.id}
                                    item={item}
                                    rounded={doc.rounded}
                                    captions={doc.captions}
                                    selected={
                                      !exporting && item.id === selectedId
                                    }
                                    measure={measureRef(item.id)}
                                    onSelect={onSelectTile}
                                    onEdit={requestEdit}
                                  />,
                                );
                              }
                              if (line >= n) {
                                children.push(<DropLine key="drop-line" />);
                              }
                              return (
                                <DropColumn
                                  key={c}
                                  index={c}
                                  target={line >= 0}
                                  elements={colEls}
                                >
                                  {children}
                                </DropColumn>
                              );
                            })}
                          </div>
                        </SortableContext>
                        {createPortal(
                          <DragOverlay dropAnimation={null}>
                            {activeItem ? (
                              <div
                                className={tileClass(activeItem, doc.rounded, {
                                  lifted: true,
                                })}
                                style={{
                                  ...tileStyle(activeItem),
                                  // Same size as on the zoomed wall.
                                  width: colWidth || undefined,
                                  transform:
                                    shownZoom === 1
                                      ? undefined
                                      : `scale(${shownZoom})`,
                                  transformOrigin: "0 0",
                                }}
                              >
                                <TileBody
                                  item={activeItem}
                                  captions={doc.captions}
                                />
                              </div>
                            ) : null}
                          </DragOverlay>,
                          document.body,
                        )}
                      </DndContext>
                    ) : (
                      <div className="moodboard-pane__empty">
                        <EmptyState
                          art={<MoodboardArt />}
                          title="An empty moodboard"
                          testId="moodboard-pane-empty-message"
                          actions={
                            <>
                              <Button
                                type="button"
                                size="sm"
                                data-testid="moodboard-pane-empty-pictures-button"
                                onClick={pickFiles}
                              >
                                <IconPhotoPlus
                                  aria-hidden
                                  className="pane-icon"
                                />
                                Choose pictures
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                data-testid="moodboard-pane-empty-text-button"
                                onClick={addText}
                              >
                                <IconTypography
                                  aria-hidden
                                  className="pane-icon"
                                />
                                Add a word
                              </Button>
                            </>
                          }
                          tips={[
                            {
                              keys: "⌘V",
                              label: "Paste pictures, links, colours",
                            },
                            { icon: IconPhotoPlus, label: "Drop files here" },
                          ]}
                        >
                          Drop, paste or pick pictures — then gather words,
                          colours and links around them.
                        </EmptyState>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ── Tools: one bar, top centre ── */}
            <div className="moodboard-pane__dock" data-snapshot-skip>
              <div
                role="toolbar"
                aria-label="Board tools"
                className="moodboard-pane__island moodboard-pane__island--tools"
                data-testid="moodboard-pane-toolbar"
              >
                <button
                  type="button"
                  className="moodboard-pane__tool"
                  data-testid="moodboard-pane-add-picture-button"
                  title="Add pictures — or paste and drop them"
                  disabled={busy}
                  onClick={pickFiles}
                >
                  <IconPhotoPlus aria-hidden className="moodboard-pane__icon" />
                  <span className="moodboard-pane__tool-label">Picture</span>
                </button>
                <button
                  type="button"
                  className="moodboard-pane__tool"
                  data-testid="moodboard-pane-add-text-button"
                  title="Add a word — double-click it to write"
                  onClick={addText}
                >
                  <IconTypography
                    aria-hidden
                    className="moodboard-pane__icon"
                  />
                  <span className="moodboard-pane__tool-label">Text</span>
                </button>
                <button
                  type="button"
                  className="moodboard-pane__tool"
                  data-testid="moodboard-pane-add-color-button"
                  title="Add a colour swatch — or paste a #hex"
                  onClick={addColor}
                >
                  <IconColorSwatch
                    aria-hidden
                    className="moodboard-pane__icon"
                  />
                  <span className="moodboard-pane__tool-label">Colour</span>
                </button>
                <button
                  type="button"
                  className={cn(
                    "moodboard-pane__tool",
                    linkDraft !== null && "moodboard-pane__tool--active",
                  )}
                  data-testid="moodboard-pane-add-link-button"
                  aria-pressed={linkDraft !== null}
                  title="Add a link — or paste one"
                  onClick={() => setLinkDraft((v) => (v === null ? "" : null))}
                >
                  <IconLink aria-hidden className="moodboard-pane__icon" />
                  <span className="moodboard-pane__tool-label">Link</span>
                </button>
                <span aria-hidden className="moodboard-pane__divider" />
                <button
                  type="button"
                  className="moodboard-pane__option"
                  data-testid="moodboard-pane-undo-button"
                  aria-label="Undo"
                  title="Undo — ⌘/Ctrl+Z"
                  disabled={!canUndo}
                  onClick={undo}
                >
                  <IconArrowBackUp
                    aria-hidden
                    className="moodboard-pane__icon"
                  />
                </button>
                <button
                  type="button"
                  className="moodboard-pane__option"
                  data-testid="moodboard-pane-redo-button"
                  aria-label="Redo"
                  title="Redo — ⌘/Ctrl+Shift+Z"
                  disabled={!canRedo}
                  onClick={redo}
                >
                  <IconArrowForwardUp
                    aria-hidden
                    className="moodboard-pane__icon"
                  />
                </button>
                <span aria-hidden className="moodboard-pane__divider" />
                <button
                  type="button"
                  className="moodboard-pane__option"
                  data-testid="moodboard-pane-zoom-out-button"
                  aria-label="Zoom out"
                  title="Zoom out — ⌘/Ctrl+−"
                  disabled={zoom <= ZOOM_MIN + 0.001}
                  onClick={() => stepZoom(-1)}
                >
                  <IconMinus aria-hidden className="moodboard-pane__icon" />
                </button>
                <button
                  type="button"
                  className="moodboard-pane__zoom"
                  data-testid="moodboard-pane-zoom-reset-button"
                  aria-label={`Zoom ${Math.round(zoom * 100)} %, reset to 100 %`}
                  title="Reset to 100 % — ⌘/Ctrl+0"
                  onClick={() => zoomTo(1)}
                >
                  <NumberPop value={Math.round(zoom * 100)} />%
                </button>
                <button
                  type="button"
                  className="moodboard-pane__option"
                  data-testid="moodboard-pane-zoom-in-button"
                  aria-label="Zoom in"
                  title="Zoom in — ⌘/Ctrl+="
                  disabled={zoom >= ZOOM_MAX - 0.001}
                  onClick={() => stepZoom(1)}
                >
                  <IconPlus aria-hidden className="moodboard-pane__icon" />
                </button>
                <button
                  type="button"
                  className="moodboard-pane__option"
                  data-testid="moodboard-pane-zoom-fit-button"
                  aria-label="Fit the whole board"
                  title="Fit the whole board"
                  disabled={!doc.items.length}
                  onClick={fitZoom}
                >
                  <IconFocusCentered
                    aria-hidden
                    className="moodboard-pane__icon"
                  />
                </button>
              </div>
              {linkDraft !== null ? (
                <form
                  className="moodboard-pane__island moodboard-pane__island--form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addLink(linkDraft);
                  }}
                >
                  <Input
                    autoFocus
                    value={linkDraft}
                    placeholder="https://…"
                    aria-label="Link address"
                    className="moodboard-pane__link-input"
                    data-testid="moodboard-pane-link-input"
                    onChange={(e) => setLinkDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setLinkDraft(null);
                    }}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    data-testid="moodboard-pane-link-add-button"
                    disabled={!linkDraft.trim()}
                  >
                    Add
                  </Button>
                  <button
                    type="button"
                    className="moodboard-pane__option"
                    aria-label="Cancel"
                    data-testid="moodboard-pane-link-close-button"
                    onClick={() => setLinkDraft(null)}
                  >
                    <IconX aria-hidden className="moodboard-pane__icon" />
                  </button>
                </form>
              ) : null}
            </div>

            {dropping ? (
              <div
                className="moodboard-pane__drop-hint"
                aria-hidden
                data-snapshot-skip
              >
                Drop to add to the board
              </div>
            ) : null}

            {notice ? (
              <div
                className={cn(
                  "moodboard-pane__toast",
                  notice.tone === "error" && "moodboard-pane__toast--error",
                )}
                role={notice.tone === "error" ? "alert" : "status"}
                data-testid="moodboard-pane-notice-message"
                data-snapshot-skip
              >
                {notice.tone === "busy" ? (
                  <IconLoader2
                    aria-hidden
                    className="moodboard-pane__spinner"
                  />
                ) : notice.tone === "error" ? (
                  <IconAlertTriangle aria-hidden className="pane-icon" />
                ) : null}
                <span>{notice.text}</span>
                {notice.tone === "error" ? (
                  <button
                    type="button"
                    className="moodboard-pane__toast-close"
                    aria-label="Dismiss"
                    data-testid="moodboard-pane-notice-close-button"
                    onClick={() => setNotice(null)}
                  >
                    <IconX aria-hidden className="pane-icon" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <aside
            className="moodboard-pane__side"
            aria-label="Moodboard settings"
          >
            {selected ? (
              <section
                className="moodboard-pane__section moodboard-pane__section--selected"
                aria-label={`Selected ${TYPE_LABEL[selected.type].toLowerCase()}`}
              >
                <header className="moodboard-pane__head">
                  <span className="moodboard-pane__badge">
                    <TypeIcon type={selected.type} />
                    {TYPE_LABEL[selected.type]}
                  </span>
                  <div className="moodboard-pane__head-actions">
                    <button
                      type="button"
                      className="moodboard-pane__option"
                      data-testid="moodboard-pane-duplicate-button"
                      aria-label="Duplicate"
                      title="Duplicate — ⌘/Ctrl+D"
                      onClick={() => duplicateItem(selected.id)}
                    >
                      <IconCopyPlus
                        aria-hidden
                        className="moodboard-pane__icon"
                      />
                    </button>
                    <button
                      type="button"
                      className="moodboard-pane__option moodboard-pane__option--danger"
                      data-testid="moodboard-pane-remove-button"
                      aria-label="Remove"
                      title="Remove — Delete"
                      onClick={() => removeItem(selected.id)}
                    >
                      <IconTrash aria-hidden className="moodboard-pane__icon" />
                    </button>
                    <button
                      type="button"
                      className="moodboard-pane__option"
                      data-testid="moodboard-pane-deselect-button"
                      aria-label="Done"
                      title="Done — Esc"
                      onClick={() => setSelectedId(null)}
                    >
                      <IconX aria-hidden className="moodboard-pane__icon" />
                    </button>
                  </div>
                </header>
                <div className="moodboard-pane__editor" ref={editorRef}>
                  {selected.type === "image" ? (
                    <ImageEditor
                      key={selected.id}
                      item={selected}
                      busy={busy}
                      onPatch={patchItem}
                      onPullColors={() =>
                        void pullColors([selected], selected.id)
                      }
                      onOpenSource={(fileId) => dispatch(openFile(fileId))}
                    />
                  ) : selected.type === "color" ? (
                    <ColorEditor
                      key={selected.id}
                      item={selected}
                      onPatch={patchItem}
                      onCopy={(hex) => void copyHex(hex)}
                    />
                  ) : selected.type === "text" ? (
                    <TextEditor
                      key={selected.id}
                      item={selected}
                      onPatch={patchItem}
                    />
                  ) : (
                    <LinkEditor
                      key={selected.id}
                      item={selected}
                      fetching={fetching.has(selected.id)}
                      onPatch={patchItem}
                      onFetch={(url) =>
                        void fetchPreview(selected.id, url, true)
                      }
                    />
                  )}
                </div>
              </section>
            ) : null}

            <Section title="Board">
              <div className="moodboard-pane__field">
                <span className="moodboard-pane__field-label">Columns</span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  aria-label="Columns"
                  className="moodboard-pane__segmented"
                  value={String(doc.columns)}
                  onValueChange={(v) => {
                    if (v) update((d) => ({ ...d, columns: Number(v) }));
                  }}
                >
                  {COLUMN_CHOICES.map((n) => (
                    <ToggleGroupItem
                      key={n}
                      value={String(n)}
                      data-testid={`moodboard-pane-columns-${n}-button`}
                    >
                      {n}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              {cols < doc.columns && sheetWidth > 0 ? (
                <p className="moodboard-pane__hint">
                  Showing {cols} — the board is too narrow for {doc.columns}.
                </p>
              ) : null}
              <div className="moodboard-pane__field">
                <span className="moodboard-pane__field-label">Spacing</span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  aria-label="Spacing"
                  className="moodboard-pane__segmented"
                  value={doc.spacing}
                  onValueChange={(v) => {
                    if (v) update((d) => ({ ...d, spacing: v as MoodSpacing }));
                  }}
                >
                  {(Object.keys(SPACING_LABEL) as MoodSpacing[]).map((s) => (
                    <ToggleGroupItem
                      key={s}
                      value={s}
                      data-testid={`moodboard-pane-spacing-${s}-button`}
                    >
                      {SPACING_LABEL[s]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <label className="moodboard-pane__switch">
                Rounded corners
                <Switch
                  size="sm"
                  data-testid="moodboard-pane-rounded-switch"
                  checked={doc.rounded}
                  onCheckedChange={(on) =>
                    update((d) => ({ ...d, rounded: on }))
                  }
                />
              </label>
              <label className="moodboard-pane__switch">
                Picture captions
                <Switch
                  size="sm"
                  data-testid="moodboard-pane-captions-switch"
                  checked={doc.captions}
                  onCheckedChange={(on) =>
                    update((d) => ({ ...d, captions: on }))
                  }
                />
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="moodboard-pane__wide-button"
                data-testid="moodboard-pane-balance-button"
                title="Spread the tiles so the columns end about level"
                disabled={!doc.items.length}
                onClick={() =>
                  update((d) => ({
                    ...d,
                    items: balanceColumns(d.items, cols, tileHeight, gap),
                  }))
                }
              >
                <IconColumns aria-hidden className="pane-icon" />
                Balance columns
              </Button>
            </Section>

            <Section
              title="Palette"
              count={colors.length ? String(colors.length) : undefined}
            >
              {colors.length ? (
                <ul
                  className="moodboard-pane__palette"
                  data-testid="moodboard-pane-palette-list"
                >
                  {colors.map((hex) => (
                    <li key={hex} className="moodboard-pane__palette-item">
                      <button
                        type="button"
                        className="moodboard-pane__chip"
                        style={{ backgroundColor: hex }}
                        title={`Copy ${hex}`}
                        aria-label={`Copy ${hex}`}
                        data-testid={`moodboard-pane-palette-${hex.slice(1)}-button`}
                        onClick={() => void copyHex(hex)}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="moodboard-pane__hint">
                  No swatches yet — add a colour, or pull them from the
                  pictures.
                </p>
              )}
              <div className="moodboard-pane__pair">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="moodboard-pane-pull-colors-button"
                  title="Add the main colours of all pictures as swatches"
                  disabled={!pictures.length || busy}
                  onClick={() => void pullColors(pictures)}
                >
                  <IconColorPicker aria-hidden className="pane-icon" />
                  Pull colours
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="moodboard-pane-save-palette-button"
                  title="Save the swatches as a .color palette"
                  disabled={!colors.length}
                  onClick={saveAsPalette}
                >
                  <IconPalette aria-hidden className="pane-icon" />
                  Save .color
                </Button>
              </div>
            </Section>

            <WorkspacePictures
              disabled={busy}
              onBytes={(bytes) => void addPictures([bytes])}
              onError={(text) => setNotice({ tone: "error", text })}
            />

            <ul className="moodboard-pane__tips" aria-label="Tips">
              <li className="moodboard-pane__tip">
                <kbd className="moodboard-pane__kbd">⌘V</kbd>
                Paste pictures, links, #hex or text
              </li>
              <li className="moodboard-pane__tip">
                <kbd className="moodboard-pane__kbd">⌘ scroll</kbd>
                Zoom — or pinch
              </li>
              <li className="moodboard-pane__tip">
                <kbd className="moodboard-pane__kbd">Drag</kbd>
                Move a tile into any gap or column
              </li>
            </ul>
          </aside>
        </PaneSplit>
      </div>
    </>
  );
}

/* ───────────────────────────── Tiles ───────────────────────────── */

function tileClass(
  item: MoodItem,
  rounded: boolean,
  state: {
    selected?: boolean;
    dragging?: boolean;
    lifted?: boolean;
  } = {},
) {
  return cn(
    "moodboard-tile",
    `moodboard-tile--${item.type}`,
    item.type === "text" && `moodboard-tile--${item.style}`,
    rounded && "moodboard-tile--rounded",
    state.selected && "moodboard-tile--selected",
    state.dragging && "moodboard-tile--dragging",
    state.lifted && "moodboard-tile--lifted",
  );
}

/** A swatch paints itself and its label in its own colour. */
function tileStyle(item: MoodItem): React.CSSProperties | undefined {
  return item.type === "color"
    ? { backgroundColor: item.hex, color: inkOn(item.hex) }
    : undefined;
}

function tileLabel(item: MoodItem) {
  switch (item.type) {
    case "image":
      return item.caption ? `Picture: ${item.caption}` : "Picture";
    case "color":
      return `Colour ${item.name ? `${item.name}, ` : ""}${item.hex}`;
    case "text":
      return `${TEXT_STYLE_LABEL[item.style]}: ${item.text.slice(0, 80) || "empty"}`;
    case "link":
      return `Link: ${item.title || item.url}`;
  }
}

/**
 * One tile of the wall: draggable (mouse, touch hold, or Space + arrows),
 * focusable, and measured so the wall can balance its columns.
 */
const SortableTile = React.memo(function SortableTile({
  item,
  rounded,
  captions,
  selected,
  measure,
  onSelect,
  onEdit,
}: {
  item: MoodItem;
  rounded: boolean;
  captions: boolean;
  selected: boolean;
  measure: (el: HTMLElement | null) => void;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: item.id,
  });
  const ref = React.useCallback(
    (el: HTMLDivElement | null) => {
      setNodeRef(el);
      measure(el);
    },
    [setNodeRef, measure],
  );
  return (
    <div
      ref={ref}
      className={tileClass(item, rounded, {
        selected,
        dragging: isDragging,
      })}
      style={tileStyle(item)}
      {...attributes}
      {...listeners}
      aria-label={tileLabel(item)}
      data-testid={`moodboard-pane-tile-${item.id}`}
      onFocus={() => onSelect(item.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item.id);
      }}
      onDoubleClick={() => onEdit(item.id)}
    >
      <TileBody item={item} captions={captions} />
    </div>
  );
});

/**
 * One column of the wall: a drop target (so keyboard drags reach empty
 * columns) that registers its element for pointer hit-testing.
 */
function DropColumn({
  index,
  target,
  elements,
  children,
}: {
  index: number;
  target: boolean;
  elements: React.RefObject<(HTMLElement | null)[]>;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: `column:${index}` });
  const ref = React.useCallback(
    (el: HTMLDivElement | null) => {
      setNodeRef(el);
      elements.current[index] = el;
    },
    [setNodeRef, elements, index],
  );
  return (
    <div
      ref={ref}
      className={cn(
        "moodboard-pane__column",
        target && "moodboard-pane__column--target",
      )}
      data-testid={`moodboard-pane-column-${index}`}
    >
      {children}
    </div>
  );
}

/** Where a dragged tile will land. */
function DropLine() {
  return (
    <div
      className="moodboard-pane__drop-line"
      aria-hidden
      data-testid="moodboard-pane-drop-line"
    />
  );
}

/** What a tile shows; shared by the wall and the drag preview. */
function TileBody({ item, captions }: { item: MoodItem; captions: boolean }) {
  switch (item.type) {
    case "image":
      return (
        <>
          <img
            className="moodboard-tile__image"
            src={item.src}
            width={item.width}
            height={item.height}
            alt={item.caption || "Picture"}
            draggable={false}
            decoding="async"
          />
          {captions && item.caption.trim() ? (
            <p className="moodboard-tile__caption">{item.caption}</p>
          ) : null}
        </>
      );
    case "color":
      return (
        <>
          {item.name.trim() ? (
            <p className="moodboard-tile__swatch-name">{item.name}</p>
          ) : null}
          <p className="moodboard-tile__swatch-hex">{item.hex}</p>
        </>
      );
    case "text": {
      if (!item.text.trim()) {
        return (
          <p className="moodboard-tile__blank">
            Empty {TEXT_STYLE_LABEL[item.style].toLowerCase()}
          </p>
        );
      }
      if (item.style === "word") {
        return <p className="moodboard-tile__word">{item.text}</p>;
      }
      if (item.style === "quote") {
        const { body, cite } = splitQuote(item.text);
        return (
          <>
            <IconQuote aria-hidden className="moodboard-tile__quote-mark" />
            <blockquote className="moodboard-tile__quote">{body}</blockquote>
            {cite ? (
              <cite className="moodboard-tile__cite">— {cite}</cite>
            ) : null}
          </>
        );
      }
      return <p className="moodboard-tile__note">{item.text}</p>;
    }
    case "link":
      return (
        <>
          {item.image ? <LinkPicture src={item.image} /> : null}
          <div className="moodboard-tile__link-body">
            <span className="moodboard-tile__link-site">
              <IconWorld aria-hidden className="moodboard-tile__link-icon" />
              <span className="moodboard-tile__link-host">
                {item.site || hostOf(item.url)}
              </span>
            </span>
            <p className="moodboard-tile__link-title">
              {item.title || item.url}
            </p>
          </div>
        </>
      );
  }
}

/** A link's preview picture; hidden when the site will not serve it. */
function LinkPicture({ src }: { src: string }) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [src]);
  if (failed) return null;
  return (
    <img
      className="moodboard-tile__link-image"
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

/* ───────────────────────────── Side column ───────────────────────────── */

function Section({
  title,
  count,
  children,
}: {
  title: string;
  /** A small figure beside the title (how many swatches…). */
  count?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="moodboard-pane__section">
      <h3 className="moodboard-pane__label">
        {title}
        {count ? <span className="moodboard-pane__count">{count}</span> : null}
      </h3>
      {children}
    </section>
  );
}

const TYPE_ICON = {
  image: IconPhoto,
  color: IconColorSwatch,
  text: IconTypography,
  link: IconLink,
} as const;

function TypeIcon({ type }: { type: MoodItem["type"] }) {
  const Icon = TYPE_ICON[type];
  return <Icon aria-hidden className="moodboard-pane__badge-icon" />;
}

type PatchFn = (itemId: string, patch: ItemPatch, merge?: string) => void;

function ImageEditor({
  item,
  busy,
  onPatch,
  onPullColors,
  onOpenSource,
}: {
  item: MoodImage;
  busy: boolean;
  onPatch: PatchFn;
  onPullColors: () => void;
  onOpenSource: (fileId: string) => void;
}) {
  return (
    <>
      <div className="pane-field">
        <span className="pane-field__label">Caption</span>
        <Input
          value={item.caption}
          placeholder="Where it is from, or why it is here"
          aria-label="Caption"
          data-testid="moodboard-pane-caption-input"
          onChange={(e) =>
            onPatch(item.id, { caption: e.target.value }, `caption:${item.id}`)
          }
        />
      </div>
      <p className="moodboard-pane__meta">
        {item.width} × {item.height} px
      </p>
      {item.sourceFileId ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="moodboard-pane-image-source-button"
          title={`Open original image: ${item.sourcePath ?? "workspace image"}`}
          onClick={() => onOpenSource(item.sourceFileId!)}
        >
          <IconExternalLink aria-hidden className="pane-icon" />
          {item.sourcePath ? `Source: ${item.sourcePath}` : "Open source image"}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="moodboard-pane-image-colors-button"
        title="Add this picture's main colours as swatches"
        disabled={busy}
        onClick={onPullColors}
      >
        <IconColorPicker aria-hidden className="pane-icon" />
        Pull its colours
      </Button>
    </>
  );
}

function ColorEditor({
  item,
  onPatch,
  onCopy,
}: {
  item: MoodColor;
  onPatch: PatchFn;
  onCopy: (hex: string) => void;
}) {
  return (
    <>
      <ColorField
        label="Colour"
        testId="moodboard-pane-color"
        value={item.hex}
        normalize={toHex6}
        onChange={(hex) => onPatch(item.id, { hex }, `hex:${item.id}`)}
        trailing={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Copy ${item.hex}`}
            title="Copy the hex code"
            data-testid="moodboard-pane-color-copy-button"
            onClick={() => onCopy(item.hex)}
          >
            <IconCopy aria-hidden className="pane-icon" />
          </Button>
        }
      />
      <div className="pane-field">
        <span className="pane-field__label">Name</span>
        <Input
          value={item.name}
          placeholder="e.g. Sage"
          aria-label="Colour name"
          data-testid="moodboard-pane-color-name-input"
          onChange={(e) =>
            onPatch(item.id, { name: e.target.value }, `name:${item.id}`)
          }
        />
      </div>
    </>
  );
}

function TextEditor({ item, onPatch }: { item: MoodText; onPatch: PatchFn }) {
  return (
    <>
      <div className="pane-field">
        <span className="pane-field__label">Style</span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Text style"
          value={item.style}
          onValueChange={(v) => {
            if (v) onPatch(item.id, { style: v as MoodTextStyle });
          }}
        >
          {(Object.keys(TEXT_STYLE_LABEL) as MoodTextStyle[]).map((style) => (
            <ToggleGroupItem
              key={style}
              value={style}
              data-testid={`moodboard-pane-style-${style}-button`}
            >
              {TEXT_STYLE_LABEL[style]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <textarea
        className="pane-field__textarea"
        rows={4}
        value={item.text}
        placeholder={
          item.style === "word"
            ? "A word or two"
            : item.style === "quote"
              ? "Something someone said"
              : "A thought, a reference, a to-do"
        }
        aria-label="Text"
        data-testid="moodboard-pane-text-input"
        onChange={(e) =>
          onPatch(item.id, { text: e.target.value }, `text:${item.id}`)
        }
      />
      {item.style === "quote" ? (
        <p className="pane-field__hint">
          End with a line starting with “—” to credit who said it.
        </p>
      ) : null}
    </>
  );
}

function LinkEditor({
  item,
  fetching,
  onPatch,
  onFetch,
}: {
  item: MoodLink;
  fetching: boolean;
  onPatch: PatchFn;
  onFetch: (url: string) => void;
}) {
  const [draft, setDraft] = React.useState(item.url);
  React.useEffect(() => setDraft(item.url), [item.url]);
  const valid = normalizeUrl(draft) !== null;

  const commitUrl = () => {
    const url = normalizeUrl(draft);
    if (!url) {
      setDraft(item.url);
      return;
    }
    if (url === item.url) return;
    onPatch(item.id, { url, site: hostOf(url), image: "" });
    onFetch(url);
  };

  return (
    <>
      <div className="pane-field">
        <span className="pane-field__label">Address</span>
        <Input
          value={draft}
          aria-label="Link address"
          aria-invalid={!valid || undefined}
          data-testid="moodboard-pane-link-url-input"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitUrl}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitUrl();
          }}
        />
      </div>
      <div className="pane-field">
        <span className="pane-field__label">Title</span>
        <Input
          value={item.title}
          placeholder={item.url}
          aria-label="Link title"
          data-testid="moodboard-pane-link-title-input"
          onChange={(e) =>
            onPatch(item.id, { title: e.target.value }, `title:${item.id}`)
          }
        />
      </div>
      <div className="pane-field__row">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="moodboard-pane-link-open-button"
          onClick={() => window.open(item.url, "_blank", "noopener,noreferrer")}
        >
          <IconExternalLink aria-hidden className="pane-icon" />
          Open
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="moodboard-pane-link-preview-button"
          title="Read the page's title and picture again"
          disabled={fetching}
          onClick={() => onFetch(item.url)}
        >
          <IconRefresh aria-hidden className="pane-icon" />
          {fetching ? "Fetching…" : "Preview"}
        </Button>
      </div>
    </>
  );
}

/** Picks an `.img` file from the workspace to add as a picture. */
function WorkspacePictures({
  disabled,
  onBytes,
  onError,
}: {
  disabled: boolean;
  onBytes: (bytes: ArrayBuffer) => void;
  onError: (message: string) => void;
}) {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const images = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && kindOf(n.name) === "image")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join("/") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );
  if (!images.length) return null;

  const pick = async (nodeId: string) => {
    const bytes = await storage.getContent(nodeId);
    if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength) {
      onError("That image file is empty.");
      return;
    }
    onBytes(bytes);
  };

  return (
    <Section title="From workspace">
      <Select value="" disabled={disabled} onValueChange={(v) => void pick(v)}>
        <SelectTrigger
          size="sm"
          className="pane-field__select"
          aria-label="Add an image from the workspace"
          data-testid="moodboard-pane-workspace-image-select"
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
    </Section>
  );
}
