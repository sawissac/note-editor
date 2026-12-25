import "@/styles/hub-health.css";

import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { type FileKind, kindOf } from "@/lib/file-types";
import type { WorkspaceScan } from "@/lib/workspace-index";
import { useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import {
  HealthRow,
  HealthSection,
  plural,
} from "@/features/workspace-hub/health-parts";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import { Rise } from "@/features/workspace-hub/hub-motion";
import { enter, exit, glide, quick } from "@/lib/motion";

/** Above this many files the map keeps only the best-connected ones. */
const MAX_NODES = 400;
/** Labels are drawn for every node only while the map is this small. */
const ALL_LABELS = 60;
const RADIUS = 6;

/** A dot's radius: grows a little with its link count, capped. */
function nodeRadius(degree: number) {
  return RADIUS + Math.min(6, Math.sqrt(degree) * 1.5);
}

type Group = "markdown" | "planner" | "data" | "document" | "image" | "other";

const GROUP_OF: Partial<Record<FileKind, Group>> = {
  markdown: "markdown",
  kanban: "planner",
  calendar: "planner",
  timer: "planner",
  bookmark: "planner",
  json: "data",
  yaml: "data",
  toml: "data",
  csv: "data",
  xlsx: "data",
  env: "data",
  schema: "data",
  sql: "data",
  docx: "document",
  pdf: "document",
  pptx: "document",
  image: "image",
  moodboard: "image",
  chart: "image",
  canvas: "image",
  prompter: "markdown",
};

type MapNode = {
  id: string;
  name: string;
  group: Group;
  degree: number;
  orphan: boolean;
  x: number;
  y: number;
};

type MapEdge = {
  source: string;
  target: string;
  via: "markdown" | "attachment";
};

type Layout = {
  nodes: MapNode[];
  edges: MapEdge[];
  /** Files left out above {@link MAX_NODES}. */
  dropped: number;
};

type View = { x: number; y: number; k: number };

/** Files and the references between them, from the scan. */
function buildGraph(
  nodes: Record<string, FsNode>,
  scan: WorkspaceScan,
  showUnlinked: boolean,
) {
  const edges: MapEdge[] = [];
  const seen = new Set<string>();
  const degree = new Map<string, number>();
  for (const [id, facts] of scan.files) {
    for (const ref of facts.refs) {
      const target = ref.targetId;
      if (!target || target === id || nodes[target]?.type !== "file") continue;
      const key = `${id}>${target}>${ref.via}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: id, target, via: ref.via });
      degree.set(id, (degree.get(id) ?? 0) + 1);
      degree.set(target, (degree.get(target) ?? 0) + 1);
    }
  }
  let ids = [...scan.files.keys()].filter(
    (id) => nodes[id] && (showUnlinked || degree.has(id)),
  );
  let dropped = 0;
  if (ids.length > MAX_NODES) {
    ids = ids
      .sort((a, b) => (degree.get(b) ?? 0) - (degree.get(a) ?? 0))
      .slice(0, MAX_NODES);
    dropped = scan.files.size - ids.length;
  }
  const keep = new Set(ids);
  return {
    nodes: ids.map((id): MapNode => ({
      id,
      name: nodes[id].name,
      group: GROUP_OF[kindOf(nodes[id].name)] ?? "other",
      degree: degree.get(id) ?? 0,
      orphan: !scan.incoming.has(id),
      x: 0,
      y: 0,
    })),
    edges: edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
    dropped,
  };
}

/**
 * Link map: every file that links to another (Markdown links, planner
 * attachments) drawn as a force-directed graph. Arrows point from the file
 * that holds the reference to the file it names; attachments are dashed.
 * Dots are tinted by kind; a dashed ring marks a file nothing links to.
 *
 * Interaction: drag to pan, wheel / pinch to zoom; hovering a dot fades
 * everything but its neighbours; a click selects it and the side panel
 * lists what it links to and what links to it, each openable. Without a
 * selection the side panel lists the files no other file links to.
 * "Show unlinked files" adds files with no links at all.
 *
 * The layout runs once per scan (d3-force, loaded on demand). Above
 * {@link MAX_NODES} files only the best-connected are drawn, with a note.
 *
 * Test ids: `link-map-section`, `link-map-unlinked-switch`,
 * `link-map-canvas-content`, `link-map-node-<id>-item`,
 * `link-map-selected-list`, `link-map-orphans-list`, rows
 * `link-map-out-<id>-row`, `link-map-in-<id>-row`, `link-map-orphan-<id>-row`.
 *
 * CSS: BEM block `link-map` (`src/styles/hub-health.css`).
 */
export function LinkMapSection() {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const scan = useWorkspaceScan();
  const [showUnlinked, setShowUnlinked] = React.useState(false);
  const [layout, setLayout] = React.useState<Layout | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  // The node holding keyboard focus; a click's focus draws no ring.
  const [keyFocus, setKeyFocus] = React.useState<string | null>(null);
  const [view, setView] = React.useState<View>({ x: 0, y: 0, k: 1 });
  const svgRef = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    if (!scan) return;
    let live = true;
    void import("d3").then((d3) => {
      if (!live) return;
      const graph = buildGraph(nodes, scan, showUnlinked);
      type SimNode = MapNode & { index?: number };
      const simNodes: SimNode[] = graph.nodes.map((n) => ({ ...n }));
      const links = graph.edges.map((e) => ({ ...e }));
      const sim = d3
        .forceSimulation(simNodes)
        .force(
          "link",
          d3
            .forceLink<SimNode, (typeof links)[number]>(links)
            .id((d) => d.id)
            .distance(70),
        )
        .force("charge", d3.forceManyBody().strength(-140))
        .force("x", d3.forceX(0).strength(0.05))
        .force("y", d3.forceY(0).strength(0.05))
        .force("collide", d3.forceCollide(RADIUS * 2.4))
        .stop();
      const ticks = simNodes.length > 200 ? 160 : 300;
      for (let i = 0; i < ticks; i++) sim.tick();
      setLayout({
        nodes: simNodes.map((n) => ({ ...n, x: n.x ?? 0, y: n.y ?? 0 })),
        edges: graph.edges,
        dropped: graph.dropped,
      });
    });
    return () => {
      live = false;
    };
    // Re-layout per scan (which follows `nodes`) and toggle only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan, showUnlinked]);

  // Pan / zoom with d3-zoom (kept in React state), starting from a view
  // that fits the whole layout into the stage.
  React.useEffect(() => {
    const svg = svgRef.current;
    if (!layout || !svg || !layout.nodes.length) return;
    let live = true;
    let cleanup = () => {};
    void import("d3").then((d3) => {
      if (!live) return;
      const { width, height } = svg.getBoundingClientRect();
      const xs = layout.nodes.map((n) => n.x);
      const ys = layout.nodes.map((n) => n.y);
      const minX = Math.min(...xs) - 40;
      const maxX = Math.max(...xs) + 40;
      const minY = Math.min(...ys) - 30;
      const maxY = Math.max(...ys) + 30;
      const k = Math.min(
        2,
        Math.max(0.15, Math.min(width / (maxX - minX), height / (maxY - minY))),
      );
      const selection = d3.select(svg);
      const zoom = d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on("zoom", (e: { transform: View }) =>
          setView({ x: e.transform.x, y: e.transform.y, k: e.transform.k }),
        );
      selection.call(zoom);
      selection.call(
        zoom.transform,
        d3.zoomIdentity
          .translate(
            width / 2 - ((minX + maxX) / 2) * k,
            height / 2 - ((minY + maxY) / 2) * k,
          )
          .scale(k),
      );
      cleanup = () => selection.on(".zoom", null);
    });
    return () => {
      live = false;
      cleanup();
    };
  }, [layout]);

  const focus = hover ?? selected;
  const neighbours = React.useMemo(() => {
    const set = new Set<string>();
    if (!focus || !layout) return set;
    set.add(focus);
    for (const e of layout.edges) {
      if (e.source === focus) set.add(e.target);
      if (e.target === focus) set.add(e.source);
    }
    return set;
  }, [focus, layout]);

  const byId = React.useMemo(
    () => new Map(layout?.nodes.map((n) => [n.id, n]) ?? []),
    [layout],
  );

  const orphans = React.useMemo(() => {
    if (!scan) return [];
    return [...scan.files.keys()]
      .filter((id) => nodes[id] && !scan.incoming.has(id))
      .sort((a, b) => {
        const ma = kindOf(nodes[a].name) === "markdown" ? 0 : 1;
        const mb = kindOf(nodes[b].name) === "markdown" ? 0 : 1;
        return ma - mb || nodes[a].name.localeCompare(nodes[b].name);
      });
  }, [scan, nodes]);

  const selectedOut = React.useMemo(() => {
    if (!selected || !scan) return [];
    const refs = scan.files.get(selected)?.refs ?? [];
    return [
      ...new Set(
        refs
          .map((r) => r.targetId)
          .filter((t): t is string => !!t && t !== selected && !!nodes[t]),
      ),
    ];
  }, [selected, scan, nodes]);
  const selectedIn = selected
    ? (scan?.incoming.get(selected) ?? []).filter((id) => nodes[id])
    : [];

  const linkCount = layout?.edges.length ?? 0;
  const showAllLabels = (layout?.nodes.length ?? 0) <= ALL_LABELS;

  return (
    <HealthSection
      testId="link-map-section"
      title="Link map"
      lead="How your files point at each other — Markdown links and files attached to board cards and calendar events. Arrows run from the file holding the link to the file it names."
      actions={
        <label className="link-map__legend">
          <Switch
            size="sm"
            checked={showUnlinked}
            onCheckedChange={setShowUnlinked}
            data-testid="link-map-unlinked-switch"
          />
          Show unlinked files
        </label>
      }
    >
      {!scan || !layout ? (
        <p className="health-section__note">Reading your files…</p>
      ) : (
        <>
          <div className="link-map__legend">
            <span>
              {plural(layout.nodes.length, "file")} ·{" "}
              {plural(linkCount, "link")}
            </span>
            <span>
              <span className="link-map__legend-line" /> link
            </span>
            <span>
              <span className="link-map__legend-line link-map__legend-line--attachment" />{" "}
              attachment
            </span>
            {layout.dropped ? (
              <span className="link-map__warning">
                Showing the {MAX_NODES} best-connected files —{" "}
                {plural(layout.dropped, "file")} left out.
              </span>
            ) : null}
          </div>
          <div className="link-map__layout">
            <div className="link-map__stage">
              {layout.nodes.length === 0 ? (
                <p className="link-map__empty">
                  No file links to another yet. Link notes with [[ in a Markdown
                  note, or attach files to board cards and calendar events.
                </p>
              ) : null}
              <svg
                ref={svgRef}
                className="link-map__svg"
                role="img"
                aria-label={`Link map of ${layout.nodes.length} files`}
                data-testid="link-map-canvas-content"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSelected(null);
                }}
              >
                <defs>
                  <marker
                    id="link-map-arrow"
                    viewBox="0 0 10 10"
                    refX="10"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path
                      d="M 0 0 L 10 5 L 0 10 z"
                      className="link-map__arrow"
                    />
                  </marker>
                </defs>
                <g
                  transform={`translate(${view.x},${view.y}) scale(${view.k})`}
                >
                  {layout.edges.map((e, ei) => {
                    const a = byId.get(e.source);
                    const b = byId.get(e.target);
                    if (!a || !b) return null;
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const pad = RADIUS + 2;
                    const active =
                      !!focus && (e.source === focus || e.target === focus);
                    return (
                      <m.line
                        key={`${e.source}>${e.target}>${e.via}`}
                        initial={{ opacity: 0 }}
                        animate={{
                          opacity: 1,
                          transition: {
                            ...enter,
                            delay: 0.18 + Math.min(ei, 120) * 0.004,
                          },
                        }}
                        x1={a.x + (dx / len) * pad}
                        y1={a.y + (dy / len) * pad}
                        x2={b.x - (dx / len) * pad}
                        y2={b.y - (dy / len) * pad}
                        markerEnd="url(#link-map-arrow)"
                        className={cn(
                          "link-map__edge",
                          e.via === "attachment" &&
                            "link-map__edge--attachment",
                          active && "link-map__edge--active",
                          focus && !active && "link-map__edge--faded",
                        )}
                      />
                    );
                  })}
                  {layout.nodes.map((n, ni) => {
                    const faded = !!focus && !neighbours.has(n.id);
                    const labelled =
                      showAllLabels || neighbours.has(n.id) || n.degree >= 6;
                    return (
                      <g
                        key={n.id}
                        transform={`translate(${n.x},${n.y})`}
                        className={cn(
                          "link-map__node",
                          faded && "link-map__node--faded",
                        )}
                        role="button"
                        tabIndex={0}
                        aria-label={`${n.name}, ${plural(n.degree, "link")}`}
                        aria-pressed={selected === n.id}
                        data-testid={`link-map-node-${n.id}-item`}
                        onMouseEnter={() => setHover(n.id)}
                        onMouseLeave={() => setHover(null)}
                        onFocus={(e) => {
                          setHover(n.id);
                          if (e.currentTarget.matches(":focus-visible"))
                            setKeyFocus(n.id);
                        }}
                        onBlur={() => {
                          setHover(null);
                          setKeyFocus(null);
                        }}
                        onClick={() =>
                          setSelected((s) => (s === n.id ? null : n.id))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelected((s) => (s === n.id ? null : n.id));
                          }
                        }}
                      >
                        {/* Pops in once on arrival; the dot inside eases
                            on hover without that entrance delay. */}
                        <m.g
                          className="link-map__mark"
                          initial={{ scale: 0 }}
                          animate={{
                            scale: 1,
                            transition: {
                              ...glide,
                              delay: Math.min(ni, 80) * 0.006,
                            },
                          }}
                        >
                          {/* Selected or keyboard-focused: one thin ring
                              settles round the dot, then holds still. */}
                          <AnimatePresence initial={false}>
                            {selected === n.id || keyFocus === n.id ? (
                              <m.circle
                                key="ring"
                                r={nodeRadius(n.degree) + 4}
                                className="link-map__ring"
                                initial={{ opacity: 0, scale: 0.7 }}
                                animate={{
                                  opacity: 1,
                                  scale: 1,
                                  transition: enter,
                                }}
                                exit={{ opacity: 0, transition: exit }}
                              />
                            ) : null}
                          </AnimatePresence>
                          <m.circle
                            r={nodeRadius(n.degree)}
                            whileHover={{ scale: 1.15 }}
                            transition={quick}
                            className={cn(
                              "link-map__dot",
                              `link-map__dot--${n.group}`,
                              n.orphan && "link-map__dot--orphan",
                            )}
                          />
                        </m.g>
                        {labelled ? (
                          <m.text
                            initial={{ opacity: 0, x: -4 }}
                            animate={{ opacity: 1, x: 0, transition: quick }}
                            className="link-map__label"
                            x={RADIUS + 6}
                            y={3}
                          >
                            {n.name}
                          </m.text>
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              </svg>
              <span className="link-map__hint">
                Drag to pan · scroll to zoom · click a file
              </span>
            </div>
            <aside className="link-map__side">
              <AnimatePresence mode="wait" initial={false}>
                {selected && nodes[selected] ? (
                  <Rise key={selected} testId="link-map-selected-list">
                    <p className="link-map__side-title">
                      {nodes[selected].name}
                    </p>
                    <HealthRow id={selected} testId="link-map-selected-row" />
                    <p className="link-map__side-title">
                      Links to · {selectedOut.length}
                    </p>
                    {selectedOut.length ? (
                      selectedOut.map((id) => (
                        <HealthRow
                          key={id}
                          id={id}
                          testId={`link-map-out-${id}-row`}
                        />
                      ))
                    ) : (
                      <p className="link-map__empty">Links to nothing.</p>
                    )}
                    <p className="link-map__side-title">
                      Linked from · {selectedIn.length}
                    </p>
                    {selectedIn.length ? (
                      selectedIn.map((id) => (
                        <HealthRow
                          key={id}
                          id={id}
                          testId={`link-map-in-${id}-row`}
                        />
                      ))
                    ) : (
                      <p className="link-map__empty">Nothing links here.</p>
                    )}
                  </Rise>
                ) : (
                  <Rise key="orphans">
                    <OrphanList ids={orphans} />
                  </Rise>
                )}
              </AnimatePresence>
            </aside>
          </div>
        </>
      )}
    </HealthSection>
  );
}

/** First this many orphans, then "Show all". */
const ORPHAN_PAGE = 60;

/** Files no other file links to, notes first. */
function OrphanList({ ids }: { ids: string[] }) {
  const [all, setAll] = React.useState(false);
  const shown = all ? ids : ids.slice(0, ORPHAN_PAGE);
  return (
    <div data-testid="link-map-orphans-list">
      <p className="link-map__side-title">No incoming links · {ids.length}</p>
      {ids.length === 0 ? (
        <p className="link-map__empty">Every file is linked from somewhere.</p>
      ) : null}
      {shown.map((id) => (
        <HealthRow key={id} id={id} testId={`link-map-orphan-${id}-row`} />
      ))}
      {!all && ids.length > ORPHAN_PAGE ? (
        <button
          type="button"
          className="link-map__empty"
          data-testid="link-map-orphans-more-button"
          onClick={() => setAll(true)}
        >
          Show all {ids.length}
        </button>
      ) : null}
    </div>
  );
}
