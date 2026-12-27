import * as React from "react";

import { cn } from "@/lib/cn";
import {
  Bone,
  Field,
  Line,
  type Shape,
  Split,
  times,
} from "@/features/editors/skeletons/parts";

/* ── Canvas ───────────────────────────────────────────────────────── */

/** A square tool button in the canvas bars, as an icon bone. */
function CanvasCell({ tool, on }: { tool?: boolean; on?: boolean }) {
  return (
    <div
      className={cn(
        "canvas-skeleton__cell",
        tool && "canvas-skeleton__cell--tool",
        on && "canvas-skeleton__cell--on",
      )}
    >
      <Bone className="canvas-skeleton__icon" />
    </div>
  );
}

/** Buttons per group in the canvas tool bar (`TOOL_GROUPS` + the picture
 *  button in `CanvasPane.tsx`): the bar must not change width when it opens. */
const CANVAS_TOOLS = [2, 2, 5, 1];

/** One loose pen stroke with two loops, drawn on the canvas placeholder. */
const CANVAS_STROKE =
  "M6 62C26 26 52 10 66 24S62 74 46 70 52 28 88 26s46 40 30 50-34-14-10-34 58-22 72 0 20 30 34 18";

/**
 * Canvas: the clean white board under its real bars (tools on top, history
 * and zoom bottom left, the PNG button bottom right). What the file holds is
 * unknown here, so nothing pretends to be a drawing: a single pen stroke
 * sketches itself in the middle while the board loads.
 */
export const CanvasShape: Shape = () => (
  <div className="canvas-skeleton">
    <div className="canvas-skeleton__island canvas-skeleton__island--tools">
      {CANVAS_TOOLS.map((count, group) => (
        <React.Fragment key={group}>
          {group ? <span className="canvas-skeleton__divider" /> : null}
          {times(count, (i) => (
            <CanvasCell key={i} tool on={group === 0 && i === 0} />
          ))}
        </React.Fragment>
      ))}
    </div>

    <svg aria-hidden viewBox="0 0 220 92" className="canvas-skeleton__sketch">
      <path d={CANVAS_STROKE} className="canvas-skeleton__stroke" />
      <path
        d={CANVAS_STROKE}
        pathLength={1}
        className="canvas-skeleton__stroke canvas-skeleton__stroke--drawing"
      />
    </svg>

    <div className="canvas-skeleton__island canvas-skeleton__island--view">
      <CanvasCell />
      <CanvasCell />
      <span className="canvas-skeleton__divider" />
      <CanvasCell />
      <div className="canvas-skeleton__zoom">
        <Line w={28} size="small" />
      </div>
      <CanvasCell />
      <CanvasCell />
    </div>

    <div className="canvas-skeleton__island canvas-skeleton__island--export">
      <div className="canvas-skeleton__export">
        <Bone className="canvas-skeleton__icon" />
        <div className="canvas-skeleton__export-label">
          <Line w={26} size="small" />
        </div>
      </div>
    </div>
  </div>
);

/* ── Prompter ─────────────────────────────────────────────────────── */

/** A prompt card: its header, three text lines and connection dots. */
function PromptNote({
  x,
  y,
  chained = false,
}: {
  x: number;
  y: number;
  chained?: boolean;
}) {
  return (
    <div
      className={cn(
        "prompter-skeleton__note",
        chained && "prompter-skeleton__note--chained",
      )}
      style={{ left: x, top: y }}
    >
      {chained ? <Bone className="prompter-skeleton__badge" /> : null}
      <div className="prompter-skeleton__head">
        <div className="prompter-skeleton__title">
          <Bone className="prompter-skeleton__grip" />
          <Line w={chained ? 52 : 40} size="small" />
        </div>
        <Bone className="prompter-skeleton__button" />
        <Bone className="prompter-skeleton__button" />
      </div>
      <div className="prompter-skeleton__text">
        <Line w="92%" />
        <Line w="84%" />
        <Line w="58%" />
      </div>
      <span
        className={cn(
          "prompter-skeleton__dot prompter-skeleton__dot--in",
          chained && "prompter-skeleton__dot--chained",
        )}
      />
      <span
        className={cn(
          "prompter-skeleton__dot prompter-skeleton__dot--out",
          chained && "prompter-skeleton__dot--chained",
        )}
      />
    </div>
  );
}

const PROMPT_WIDTHS = [72, 60, 80];

/** Prompter: linked prompt cards, the board's toolbars, the preview column. */
export const PrompterShape: Shape = () => (
  <div className="prompter-skeleton">
    <Split size="42%">
      <div className="prompter-skeleton__board">
        {/* Cards are 240 × 114px, so the links run from edge to edge. */}
        <div className="prompter-skeleton__flow">
          <svg
            className="prompter-skeleton__links"
            viewBox="0 0 580 380"
            aria-hidden
          >
            <path
              className="prompter-skeleton__link"
              d="M240 57C290 57 290 153 340 153"
            />
            <path
              className="prompter-skeleton__link"
              d="M240 57C310 57 270 315 340 315"
            />
          </svg>
          <PromptNote x={0} y={0} chained />
          <PromptNote x={340} y={96} chained />
          <PromptNote x={340} y={258} chained />
          <PromptNote x={20} y={214} />
        </div>

        <div className="prompter-skeleton__toolbar prompter-skeleton__toolbar--top">
          <Bone className="prompter-skeleton__button" />
          <Bone className="prompter-skeleton__button" />
        </div>

        <div className="prompter-skeleton__toolbar prompter-skeleton__toolbar--bottom">
          {times(4, (i) => (
            <Bone
              key={i}
              className="prompter-skeleton__button prompter-skeleton__button--add"
            />
          ))}
          <span className="prompter-skeleton__divider" />
          <Bone className="prompter-skeleton__button prompter-skeleton__button--on" />
          <Bone className="prompter-skeleton__button" />
          <span className="prompter-skeleton__divider" />
          <Bone className="prompter-skeleton__button" />
          <Bone className="prompter-skeleton__button" />
          <Bone className="prompter-skeleton__level" />
          <Bone className="prompter-skeleton__button" />
        </div>
      </div>

      <div className="prompter-skeleton__preview">
        <div className="prompter-skeleton__bar">
          <Line w={48} size="small" />
          <div className="prompter-skeleton__pills">
            <Bone className="prompter-skeleton__pill" />
            <Bone className="prompter-skeleton__pill" />
          </div>
          <div className="prompter-skeleton__switch">
            <Bone className="prompter-skeleton__option" />
            <Bone className="prompter-skeleton__option" />
          </div>
          <Bone className="prompter-skeleton__button" />
        </div>
        <div className="prompter-skeleton__body">
          <Line w="46%" size="title" />
          <Line w="92%" />
          <Line w="86%" />
          <Line w="64%" />
          {times(3, (i) => (
            <div key={i} className="prompter-skeleton__item">
              <Bone className="prompter-skeleton__bullet" />
              <Line w={PROMPT_WIDTHS[i]} />
            </div>
          ))}
          <Line w="88%" />
          <Line w="52%" />
        </div>
        <div className="prompter-skeleton__foot">
          <Line w={96} size="small" />
        </div>
      </div>
    </Split>
  </div>
);

/* ── Moodboard ────────────────────────────────────────────────────── */

type TileKind = "picture" | "note" | "swatch";

/** One tile of the wall: a picture `h` high, a note or a colour swatch. */
function MoodTile({ kind, h }: { kind: TileKind; h?: number }) {
  if (kind === "picture") {
    return <Bone className="moodboard-skeleton__picture" h={h} />;
  }
  if (kind === "swatch") {
    return (
      <div className="moodboard-skeleton__swatch">
        <Line w="56%" />
        <Line w="34%" size="small" />
      </div>
    );
  }
  return (
    <div className="moodboard-skeleton__note">
      <Line w="70%" size="title" />
      <Line w="92%" />
      <Line w="80%" />
      <Line w="48%" />
    </div>
  );
}

/** One of the dock's icon buttons. */
function MoodOption() {
  return (
    <div className="moodboard-skeleton__option">
      <Bone className="moodboard-skeleton__icon" />
    </div>
  );
}

/** Moodboard: a masonry wall of mixed tiles, its tool bar and settings. */
export const MoodboardShape: Shape = () => (
  <div className="moodboard-skeleton">
    <Split size="18rem">
      <div className="moodboard-skeleton__stage">
        <div className="moodboard-skeleton__dock">
          <div className="moodboard-skeleton__island">
            {times(4, (i) => (
              <div key={i} className="moodboard-skeleton__tool">
                <Bone className="moodboard-skeleton__icon" />
                <div className="moodboard-skeleton__tool-label">
                  <Line w={[34, 30, 40, 28][i]} />
                </div>
              </div>
            ))}
            <span className="moodboard-skeleton__divider" />
            <MoodOption />
            <MoodOption />
            <span className="moodboard-skeleton__divider" />
            <MoodOption />
            <Bone className="moodboard-skeleton__zoom" />
            <MoodOption />
            <MoodOption />
          </div>
        </div>

        <div className="moodboard-skeleton__sheet">
          <Bone className="moodboard-skeleton__title" />
          <div className="moodboard-skeleton__grid">
            <div className="moodboard-skeleton__column">
              <MoodTile kind="picture" h={176} />
              <MoodTile kind="note" />
              <MoodTile kind="picture" h={118} />
              <MoodTile kind="swatch" />
            </div>
            <div className="moodboard-skeleton__column">
              <MoodTile kind="swatch" />
              <MoodTile kind="picture" h={224} />
              <MoodTile kind="note" />
            </div>
            <div className="moodboard-skeleton__column moodboard-skeleton__column--extra">
              <MoodTile kind="picture" h={150} />
              <MoodTile kind="picture" h={108} />
              <MoodTile kind="note" />
            </div>
          </div>
        </div>
      </div>

      <div className="moodboard-skeleton__side">
        <section className="moodboard-skeleton__section">
          <Line w={44} size="small" />
          <div className="moodboard-skeleton__field">
            <Line w={60} />
            <div className="moodboard-skeleton__segmented">
              <Bone className="moodboard-skeleton__segment" />
              <Bone className="moodboard-skeleton__segment" />
              <Bone className="moodboard-skeleton__segment" />
            </div>
          </div>
          <div className="moodboard-skeleton__field">
            <Line w={56} />
            <div className="moodboard-skeleton__segmented">
              <Bone className="moodboard-skeleton__segment" />
              <Bone className="moodboard-skeleton__segment" />
              <Bone className="moodboard-skeleton__segment" />
            </div>
          </div>
          <div className="moodboard-skeleton__switch">
            <Line w={70} />
            <Bone className="moodboard-skeleton__toggle" />
          </div>
          <div className="moodboard-skeleton__switch">
            <Line w={88} />
            <Bone className="moodboard-skeleton__toggle" />
          </div>
          <Field />
        </section>
        <div className="moodboard-skeleton__tips">
          {times(3, (i) => (
            <div key={i} className="moodboard-skeleton__tip">
              <Bone className="moodboard-skeleton__key" />
              <Line w={[62, 74, 52][i]} size="small" />
            </div>
          ))}
        </div>
      </div>
    </Split>
  </div>
);

/* ── Kanban ───────────────────────────────────────────────────────── */

const CARD_TITLES = [120, 96, 140, 104, 128, 84, 112];
const CARD_META = [44, 60, 52];
const COLUMNS = [
  { title: 84, cards: 7 },
  { title: 64, cards: 6 },
  { title: 96, cards: 5 },
];

/** Kanban: columns of cards with their "add card" rows, then the new column. */
export const KanbanShape: Shape = () => (
  <div className="kanban-skeleton">
    <div className="kanban-skeleton__list">
      {COLUMNS.map((column, c) => (
        <section key={c} className="kanban-skeleton__column">
          <header className="kanban-skeleton__head">
            <div className="kanban-skeleton__title">
              <Line w={column.title} />
            </div>
            <Bone className="kanban-skeleton__count" />
            <Bone className="kanban-skeleton__menu" />
          </header>
          <div className="kanban-skeleton__cards">
            {times(column.cards, (i) => (
              <div
                key={i}
                className={cn(
                  "kanban-skeleton__card",
                  c === 1 && i === 1 && "kanban-skeleton__card--tinted",
                )}
              >
                <Line w={CARD_TITLES[(i + c * 2) % CARD_TITLES.length]} />
                <div className="kanban-skeleton__meta">
                  <Bone className="kanban-skeleton__meta-icon" />
                  <Line
                    w={CARD_META[(i + c) % CARD_META.length]}
                    size="small"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="kanban-skeleton__add">
            <Bone className="kanban-skeleton__add-icon" />
            <Line w={64} size="small" />
          </div>
        </section>
      ))}
      <div className="kanban-skeleton__add-column">
        <Bone className="kanban-skeleton__add-icon" />
        <Line w={72} size="small" />
      </div>
    </div>
  </div>
);

/* ── Responsive ───────────────────────────────────────────────────── */

type DeviceForm = "phone" | "tablet" | "laptop";

/** One device: its caption, the bezel, the page, a home button or a stand. */
function DeviceFrame({ form, name }: { form: DeviceForm; name: number }) {
  return (
    <div
      className={cn(
        "responsive-skeleton__screen",
        `responsive-skeleton__screen--${form}`,
      )}
    >
      <div className="responsive-skeleton__caption">
        <Bone className="responsive-skeleton__glyph" />
        <Line w={name} />
        <Line w={32} size="small" />
      </div>
      <div
        className={cn(
          "responsive-skeleton__body",
          `responsive-skeleton__body--${form}`,
        )}
      >
        <div
          className={cn(
            "responsive-skeleton__glass",
            `responsive-skeleton__glass--${form}`,
          )}
        >
          <Bone className="responsive-skeleton__cover" />
        </div>
        {form === "laptop" ? null : (
          <span className="responsive-skeleton__home" />
        )}
      </div>
      {form === "laptop" ? (
        <span className="responsive-skeleton__stand" />
      ) : null}
    </div>
  );
}

/**
 * Responsive: site tabs and the address over a phone, a tablet and a laptop,
 * with the board's tools at the bottom.
 */
export const ResponsiveShape: Shape = () => (
  <div className="responsive-skeleton">
    <div className="responsive-skeleton__tabs">
      <div className="responsive-skeleton__tab responsive-skeleton__tab--active">
        <Bone className="responsive-skeleton__favicon" />
        <Line w={76} />
        <Bone className="responsive-skeleton__close" />
      </div>
      <div className="responsive-skeleton__tab">
        <Bone className="responsive-skeleton__favicon" />
        <Line w={96} />
        <Bone className="responsive-skeleton__close" />
      </div>
      <div className="responsive-skeleton__tab">
        <Bone className="responsive-skeleton__favicon" />
        <Line w={60} />
      </div>
      <Bone className="responsive-skeleton__devices" />
    </div>

    <div className="responsive-skeleton__stage">
      <div className="responsive-skeleton__address">
        <div className="responsive-skeleton__address-bar">
          <Bone className="responsive-skeleton__favicon" />
          <Line w="56%" />
          <Bone className="responsive-skeleton__close" />
        </div>
      </div>

      <div className="responsive-skeleton__row">
        <DeviceFrame form="phone" name={48} />
        <DeviceFrame form="tablet" name={56} />
        <DeviceFrame form="laptop" name={72} />
      </div>

      <div className="responsive-skeleton__foot">
        <div className="responsive-skeleton__screens">
          <Bone className="responsive-skeleton__avatar" />
          <Bone className="responsive-skeleton__avatar" />
          <Bone className="responsive-skeleton__avatar" />
        </div>
        <div className="responsive-skeleton__tools">
          <Bone className="responsive-skeleton__cell" />
          <Bone className="responsive-skeleton__cell" />
          <span className="responsive-skeleton__divider" />
          <Bone className="responsive-skeleton__cell" />
          <Bone className="responsive-skeleton__level" />
          <Bone className="responsive-skeleton__cell" />
        </div>
        <Bone className="responsive-skeleton__plus" />
      </div>
    </div>
  </div>
);

/* ── Chart ────────────────────────────────────────────────────────── */

const BARS = [46, 72, 58, 88, 64, 80, 40, 70];
const HBARS = [88, 64, 74, 48, 36];

/** A chart card's header: grip, type icon, title and two tool buttons. */
function ChartHead({ title }: { title: number }) {
  return (
    <header className="chart-skeleton__head">
      <Bone className="chart-skeleton__grip" />
      <Bone className="chart-skeleton__type" />
      <div className="chart-skeleton__title">
        <Line w={title} />
      </div>
      <Bone className="chart-skeleton__tool" />
      <Bone className="chart-skeleton__tool" />
    </header>
  );
}

/** A chart card's settings row: two selects under small labels. */
function ChartSettings() {
  return (
    <div className="chart-skeleton__settings">
      <div className="chart-skeleton__field">
        <Line w={40} size="small" />
        <Bone className="chart-skeleton__select" w={124} />
      </div>
      <div className="chart-skeleton__field">
        <Line w={36} size="small" />
        <Bone className="chart-skeleton__select" w={96} />
      </div>
    </div>
  );
}

/** Charts: the chart types, then a bar, a line, a ring and a row chart. */
export const ChartShape: Shape = () => (
  <div className="chart-skeleton">
    <aside className="chart-skeleton__palette">
      <div className="chart-skeleton__label">
        <Line w={56} size="small" />
      </div>
      {times(4, (i) => (
        <div key={i} className="chart-skeleton__tool-item">
          <Bone className="chart-skeleton__tool-icon" />
          <div className="chart-skeleton__tool-text">
            <Line w={[70, 64, 78, 58][i]} />
            <div className="chart-skeleton__hint">
              <Line w={90} size="small" />
            </div>
          </div>
        </div>
      ))}
    </aside>

    <div className="chart-skeleton__board">
      <div className="chart-skeleton__grid">
        <div className="chart-skeleton__card chart-skeleton__card--wide">
          <ChartHead title={150} />
          <ChartSettings />
          <div className="chart-skeleton__body">
            <div className="chart-skeleton__plot">
              {BARS.map((h, i) => (
                <div key={i} className="chart-skeleton__slot">
                  <Bone className="chart-skeleton__bar" h={`${h}%`} />
                </div>
              ))}
            </div>
            <div className="chart-skeleton__ticks">
              {times(8, (i) => (
                <div key={i} className="chart-skeleton__slot">
                  <Line w={22} size="small" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="chart-skeleton__card">
          <ChartHead title={110} />
          <ChartSettings />
          <div className="chart-skeleton__body">
            <div className="chart-skeleton__view">
              <svg
                className="chart-skeleton__curve"
                viewBox="0 0 300 160"
                preserveAspectRatio="none"
                aria-hidden
              >
                <path
                  className="chart-skeleton__guide"
                  d="M0 40H300M0 80H300M0 120H300"
                />
                <path
                  className="chart-skeleton__stroke"
                  d="M0 122C30 110 50 96 80 100S130 60 160 74S220 30 300 36"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="chart-skeleton__card">
          <ChartHead title={96} />
          <ChartSettings />
          <div className="chart-skeleton__body">
            <div className="chart-skeleton__ring-wrap">
              <span className="chart-skeleton__ring" />
              <div className="chart-skeleton__legend">
                {times(3, (i) => (
                  <div key={i} className="chart-skeleton__legend-item">
                    <Bone className="chart-skeleton__swatch" />
                    <Line w={[56, 44, 62][i]} size="small" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="chart-skeleton__card">
          <ChartHead title={124} />
          <ChartSettings />
          <div className="chart-skeleton__body">
            <div className="chart-skeleton__rows">
              {HBARS.map((p, i) => (
                <div key={i} className="chart-skeleton__row">
                  <Line w={70} size="small" />
                  <div className="chart-skeleton__track">
                    <Bone className="chart-skeleton__hbar" w={`${p}%`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

/* ── App state ────────────────────────────────────────────────────── */

type StateType = "object" | "array" | "string" | "number" | "boolean";

/** A node of the state tree, placed in percent of the stage, with its key label. */
const TREE: ReadonlyArray<{
  x: number;
  y: number;
  type: StateType;
  label: number;
  selected?: boolean;
}> = [
  { x: 12, y: 50, type: "object", label: 40 },
  { x: 40, y: 20, type: "array", label: 56 },
  { x: 40, y: 50, type: "object", label: 48 },
  { x: 40, y: 80, type: "string", label: 64 },
  { x: 70, y: 36, type: "number", label: 52 },
  { x: 70, y: 56, type: "boolean", label: 60, selected: true },
  { x: 70, y: 76, type: "string", label: 44 },
];

/** Edges of TREE, as pairs of indexes (parent, child). */
const EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [2, 4],
  [2, 5],
  [2, 6],
];

/** An edge as a curve from parent to child, in percent of the stage. */
function edgePath([a, b]: readonly [number, number]) {
  const p = TREE[a];
  const c = TREE[b];
  const mid = (p.x + c.x) / 2;
  return `M${p.x} ${p.y}C${mid} ${p.y} ${mid} ${c.y} ${c.x} ${c.y}`;
}

const DETAIL_WIDTHS = [70, 40, 56, 62, 34, 48, 66, 30];
const LEGEND_TYPES = [0, 1, 2, 3, 4, 5];

/** app.state: the state tree on its grid, then counts, value and legend. */
export const AppStateShape: Shape = () => (
  <div className="app-state-skeleton">
    <Split size="20rem">
      <div className="app-state-skeleton__stage">
        <svg
          className="app-state-skeleton__links"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {EDGES.map((edge) => (
            <path
              key={edge.join("-")}
              className="app-state-skeleton__link"
              d={edgePath(edge)}
            />
          ))}
        </svg>

        {TREE.map((node, i) => (
          <div
            key={i}
            className="app-state-skeleton__item"
            style={{ top: `${node.y}%`, left: `${node.x}%` }}
          >
            <span
              className={cn(
                "app-state-skeleton__dot",
                `app-state-skeleton__dot--${node.type}`,
                node.selected && "app-state-skeleton__dot--selected",
              )}
            />
            <div className="app-state-skeleton__label">
              <Line w={node.label} />
            </div>
          </div>
        ))}

        <div className="app-state-skeleton__hint">
          <Line w={150} size="small" />
        </div>
      </div>

      <aside className="app-state-skeleton__side">
        <section className="app-state-skeleton__section">
          <Line w={48} size="small" />
          <div className="app-state-skeleton__counts">
            {times(4, (i) => (
              <div key={i} className="app-state-skeleton__count">
                <Line w={56} size="small" />
                <Bone className="app-state-skeleton__count-value" />
              </div>
            ))}
          </div>
          <Line w={96} size="small" />
        </section>

        <section className="app-state-skeleton__section app-state-skeleton__section--grow">
          <Line w={64} size="small" />
          <Line w="70%" />
          <div className="app-state-skeleton__detail">
            {DETAIL_WIDTHS.map((w, i) => (
              <Line key={i} w={w} />
            ))}
          </div>
        </section>

        <section className="app-state-skeleton__section">
          <Line w={44} size="small" />
          <div className="app-state-skeleton__legend">
            {LEGEND_TYPES.map((i) => (
              <div key={i} className="app-state-skeleton__legend-item">
                <Bone className="app-state-skeleton__swatch" />
                <Line w={[40, 36, 44, 40, 46, 38][i]} size="small" />
              </div>
            ))}
          </div>
        </section>
      </aside>
    </Split>
  </div>
);
