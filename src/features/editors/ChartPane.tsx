import "@/styles/chart-pane.css";

import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  pointerWithin,
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { IconPlus } from "@tabler/icons-react";
import * as React from "react";

import {
  autoTitle,
  CHART_TYPES,
  type ChartDoc,
  type ChartSpec,
  type ChartType,
  newChart,
  parseChartDoc,
  serializeChartDoc,
} from "@/lib/chart-doc";
import { cn } from "@/lib/cn";
import { useDragSensors } from "@/lib/dnd-sensors";
import { kindOf } from "@/lib/file-types";
import * as ui from "@/lib/ui-styles";
import { saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { ChartCard, type CsvSource } from "@/features/editors/chart/ChartCard";
import { ChartTypeIcon } from "@/features/editors/chart/chart-icons";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Droppable id of the board itself: a palette chart dropped here goes last. */
const BOARD_ID = "chart-board";
const PALETTE_PREFIX = "palette:";

const paletteType = (id: string | number) =>
  String(id).startsWith(PALETTE_PREFIX)
    ? (String(id).slice(PALETTE_PREFIX.length) as ChartType)
    : null;

/**
 * Palette drags land on the chart under the pointer (inserted before it) or
 * on the board (added last). Moving a chart sorts among charts only.
 */
const collide: CollisionDetection = (args) => {
  if (paletteType(args.active.id)) {
    const hits = pointerWithin(args);
    const card = hits.find((h) => h.id !== BOARD_ID);
    // Released anywhere off the board (back over the palette): no drop.
    return card ? [card] : hits;
  }
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (c) => c.id !== BOARD_ID,
    ),
  });
};

/** A chart type in the palette: drag it onto the board, or click to add. */
function PaletteItem({
  type,
  onAdd,
}: {
  type: (typeof CHART_TYPES)[number];
  onAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${PALETTE_PREFIX}${type.id}`,
  });
  // Enter / Space add the chart (a click) instead of lifting it for a
  // keyboard drag — the board's own charts are the ones moved by keyboard.
  const { onKeyDown: _keyboardDrag, ...pointer } = listeners ?? {};
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={cn(
        "chart-pane__tool",
        isDragging && "chart-pane__tool--dragging",
      )}
      title={`Drag onto the board, or click to add a ${type.label.toLowerCase()}`}
      data-testid={`chart-pane-palette-${type.id}-button`}
      {...attributes}
      {...pointer}
      onClick={onAdd}
    >
      <span className="chart-pane__tool-icon">
        <ChartTypeIcon type={type.id} className="chart-pane__icon" />
      </span>
      <span className="chart-pane__tool-text">
        <span className="chart-pane__tool-name">{type.label}</span>
        <span className="chart-pane__tool-hint">{type.hint}</span>
      </span>
    </button>
  );
}

/** The board's drop area (the grid of charts and the space after it). */
function Board({
  over,
  empty,
  children,
}: {
  over: boolean;
  empty: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: BOARD_ID });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "chart-pane__board",
        over && "chart-pane__board--over",
        empty && "chart-pane__board--empty",
      )}
      data-testid="chart-pane-board"
    >
      {children}
    </div>
  );
}

/**
 * Editor for `.chart` files: a board of charts built from workspace CSVs.
 * Drag a chart type — bar, line, histogram, scatter or pie — from the
 * palette onto the board (or click it), pick a `.csv` and its X and Y
 * columns, and d3 draws it. Charts are reordered by dragging their grip,
 * can span the full row, and redraw when their CSV changes.
 *
 * Test ids: `chart-pane`, `chart-pane-count-message`,
 * `chart-pane-palette-<type>-button`, `chart-pane-board`,
 * `chart-pane-empty-message`, plus each card's (`ChartCard`).
 *
 * CSS: BEM block `chart-pane` (`src/styles/chart-pane.css`).
 */
export default function ChartPane({
  id,
  content,
  isDark,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const [doc, setDoc] = React.useState<ChartDoc>(() =>
    parseChartDoc(typeof content === "string" ? content : ""),
  );
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeChartDoc(doc))),
  );
  const update = React.useCallback(
    (fn: (charts: ChartSpec[]) => ChartSpec[]) =>
      setDoc((d) => {
        const next = { charts: fn(d.charts) };
        save(serializeChartDoc(next));
        return next;
      }),
    [save],
  );

  const nodes = useAppSelector((s) => s.fs.nodes);
  const sources = React.useMemo<CsvSource[]>(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && kindOf(n.name) === "csv")
        .map((n) => ({
          id: n.id,
          path: getPath(nodes, n.id).join("/"),
          updatedAt: n.updatedAt,
        }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );

  const add = (type: ChartType, before?: string) =>
    update((charts) => {
      const chart = newChart(type);
      // One CSV in the workspace: nothing to choose.
      if (sources.length === 1) chart.source = sources[0].id;
      const at = before ? charts.findIndex((c) => c.id === before) : -1;
      return at < 0
        ? [...charts, chart]
        : [...charts.slice(0, at), chart, ...charts.slice(at)];
    });
  const patch = (chartId: string, change: Partial<ChartSpec>) =>
    update((charts) =>
      charts.map((c) => (c.id === chartId ? { ...c, ...change } : c)),
    );
  const remove = (chartId: string) =>
    update((charts) => charts.filter((c) => c.id !== chartId));

  const sensors = useDragSensors({
    coordinateGetter: sortableKeyboardCoordinates,
  });
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [overId, setOverId] = React.useState<string | null>(null);
  const draggingType = activeId ? paletteType(activeId) : null;
  const draggingChart = doc.charts.find((c) => c.id === activeId) ?? null;

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragOver = (e: DragOverEvent) =>
    setOverId(e.over ? String(e.over.id) : null);
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    setOverId(null);
    const over = e.over ? String(e.over.id) : null;
    if (!over) return;
    const type = paletteType(e.active.id);
    if (type) {
      add(type, over === BOARD_ID ? undefined : over);
      return;
    }
    if (over === e.active.id || over === BOARD_ID) return;
    update((charts) => {
      const from = charts.findIndex((c) => c.id === e.active.id);
      const to = charts.findIndex((c) => c.id === over);
      return from < 0 || to < 0 ? charts : arrayMove(charts, from, to);
    });
  };
  const onDragCancel = () => {
    setActiveId(null);
    setOverId(null);
  };

  const count = doc.charts.length;

  return (
    <div className="chart-pane" data-testid="chart-pane">
      <FileBarSlot>
        <span className={ui.meta} data-testid="chart-pane-count-message">
          {count} {count === 1 ? "chart" : "charts"}
        </span>
      </FileBarSlot>
      <DndContext
        sensors={sensors}
        collisionDetection={collide}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <aside className="chart-pane__palette" aria-label="Chart types">
          <h2 className="chart-pane__label">Charts</h2>
          {CHART_TYPES.map((type) => (
            <PaletteItem key={type.id} type={type} onAdd={() => add(type.id)} />
          ))}
          <p className="chart-pane__help">
            Drag a chart onto the board, then pick a CSV file and its X and Y
            columns.
          </p>
        </aside>

        <Board
          over={Boolean(draggingType && overId === BOARD_ID)}
          empty={!count}
        >
          {count ? (
            <SortableContext
              items={doc.charts.map((c) => c.id)}
              strategy={rectSortingStrategy}
            >
              <div className="chart-pane__grid">
                {doc.charts.map((chart) => (
                  <ChartCard
                    key={chart.id}
                    spec={chart}
                    sources={sources}
                    dark={isDark}
                    dropBefore={Boolean(draggingType && overId === chart.id)}
                    onChange={(change) => patch(chart.id, change)}
                    onRemove={() => remove(chart.id)}
                  />
                ))}
              </div>
            </SortableContext>
          ) : (
            <div
              className="chart-pane__empty"
              data-testid="chart-pane-empty-message"
            >
              <IconPlus aria-hidden className="chart-pane__empty-icon" />
              <p className="chart-pane__empty-title">Drop a chart here</p>
              <p className="chart-pane__empty-text">
                Drag one from the list — or click it — to start.
              </p>
            </div>
          )}
        </Board>

        <DragOverlay dropAnimation={null}>
          {draggingType ? (
            <div className="chart-pane__ghost">
              <ChartTypeIcon type={draggingType} className="chart-pane__icon" />
              {CHART_TYPES.find((t) => t.id === draggingType)?.label}
            </div>
          ) : draggingChart ? (
            <div className="chart-pane__ghost">
              <ChartTypeIcon
                type={draggingChart.type}
                className="chart-pane__icon"
              />
              {draggingChart.title || autoTitle(draggingChart)}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
