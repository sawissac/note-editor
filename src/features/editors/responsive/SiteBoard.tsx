import {
  IconDevices,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconDeviceTablet,
} from "@tabler/icons-react";
import {
  Background,
  BackgroundVariant,
  type NodeTypes,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
} from "@xyflow/react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { AvatarGroup } from "@/components/craft/avatar-group";
import { GooeyPlus } from "@/components/craft/gooey-plus";
import {
  BoardContext,
  type BoardHandle,
  type BoardValue,
  type ScreenNode,
} from "@/features/editors/responsive/board-context";
import {
  type BoardTool,
  BoardToolbar,
  MAX_ZOOM,
  MIN_ZOOM,
} from "@/features/editors/responsive/BoardToolbar";
import { DeviceGlyph } from "@/features/editors/responsive/DeviceGlyph";
import { ScreenCard } from "@/features/editors/responsive/ScreenCard";
import { SiteAddress } from "@/features/editors/responsive/SiteAddress";
import { cn } from "@/lib/cn";
import { checkFrame, forgetFrame, type FrameVerdict } from "@/lib/frame-check";
import { enter, exit } from "@/lib/motion";
import {
  chromeOf,
  type CustomDevice,
  deviceName,
  deviceSize,
  findDevice,
  QUICK_DEVICES,
} from "@/lib/responsive-devices";
import {
  type Box,
  boundsOf,
  clampSide,
  newResponsiveId,
  newScreen,
  nextSpot,
  type Screen,
  screenBox,
  type Site,
  siteLabel,
  tidyBoxes,
} from "@/lib/responsive-doc";

const NODE_TYPES: NodeTypes = { screen: ScreenCard };
const NO_EDGES: never[] = [];

/** Side of a grid square at 100%, as on the other boards. */
const GRID = 24;

/** Room kept clear when screens are fitted, for the bars and the labels. */
const INSET = { top: 128, right: 32, bottom: 84, left: 32 };
/** Screens changing place or size, and the view following them. */
const GLIDE_MS = 360;
/**
 * The view easing to a fit. Linear between the two views: React Flow's
 * default flight path swoops out and back in, and yields NaN when the middle
 * of the view moves by a hair, as it can when a view is fitted again.
 */
const VIEW_MOVE = {
  interpolate: "linear",
  ease: (t: number) => 1 - (1 - t) ** 3,
} as const;
/** A removed screen plays its exit this long before it goes. */
const LEAVE_MS = 220;

const QUICK_ICONS = {
  phone: <IconDeviceMobile aria-hidden />,
  tablet: <IconDeviceTablet aria-hidden />,
  laptop: <IconDeviceLaptop aria-hidden />,
};

/** What the view is fitted to: every screen, one, or nothing in particular. */
type Framed = "all" | { id: string } | null;

function toNode(
  screen: Screen,
  custom: readonly CustomDevice[],
  arrival?: number,
): ScreenNode {
  const { x, y, width, height } = screenBox(screen, custom);
  return {
    id: screen.id,
    type: "screen",
    className: "responsive-board__node",
    position: { x, y },
    width,
    height,
    data: {
      device: screen.device,
      rotated: screen.rotated,
      loads: 0,
      ...(arrival === undefined ? {} : { arrival }),
    },
  };
}

function toScreen(node: ScreenNode, custom: readonly CustomDevice[]): Screen {
  const { device, rotated } = node.data;
  const chrome = chromeOf(findDevice(device, custom), rotated);
  return {
    id: node.id,
    device,
    x: Math.round(node.position.x),
    y: Math.round(node.position.y),
    width: clampSide((node.width ?? 0) - chrome.left - chrome.right),
    height: clampSide((node.height ?? 0) - chrome.top - chrome.bottom),
    rotated,
  };
}

const boxOf = (node: ScreenNode): Box => ({
  id: node.id,
  x: node.position.x,
  y: node.position.y,
  width: node.width ?? 0,
  height: node.height ?? 0,
});

const staying = (nodes: readonly ScreenNode[]) =>
  nodes.filter((node) => !node.data.leaving);

/** `nodes` with exactly the ones in `ids` selected; untouched ones kept. */
const selecting = (nodes: ScreenNode[], ids: ReadonlySet<string>) =>
  nodes.map((node) =>
    Boolean(node.selected) === ids.has(node.id)
      ? node
      : { ...node, selected: ids.has(node.id) },
  );

type SiteBoardProps = {
  /** The site and the screens it starts with; see State & behavior. */
  site: Site;
  /** The file's own device sizes. */
  custom: readonly CustomDevice[];
  /** On view now. Boards off view stay mounted so their pages live on. */
  shown: boolean;
  /** Left edge and width as shares of the stage, 0 to 1. */
  left: number;
  /** Width as a share of the stage, 0 to 1. */
  width: number;
  /** The board that takes the keys: the last one used in the focused pane. */
  active: boolean;
  /** Other sites are on view beside it. */
  split: boolean;
  /** Just added: its screens play their arrival. */
  arriving: boolean;
  /** Which tool the pointer is. */
  tool: BoardTool;
  /** Screen the device list is open for, if it is one of this board's. */
  pickingFor: string | null;
  /** Fires when a tool is pressed. */
  onTool: (tool: BoardTool) => void;
  /**
   * Fires on every press inside the board.
   * @param siteId - this site
   */
  onActivate: (siteId: string) => void;
  /**
   * Fires a beat after screens were added, removed, moved or resized.
   * @param siteId - this site
   * @param screens - all of them, as they are to be saved
   */
  onScreens: (siteId: string, screens: Screen[]) => void;
  /**
   * Fires when another address is entered.
   * @param siteId - this site
   * @param url - full http(s) address
   */
  onUrl: (siteId: string, url: string) => void;
  /**
   * Asks for the device list.
   * @param siteId - this site
   * @param screenId - the screen to change; null to add one
   */
  onPick: (siteId: string, screenId: string | null) => void;
  /**
   * Fires when screens were removed, for the Undo toast.
   * @param siteId - this site
   * @param screens - the removed ones
   * @param text - what happened, in words
   */
  onRemoved: (siteId: string, screens: Screen[], text: string) => void;
  /**
   * Takes the site off view.
   * @param siteId - this site
   */
  onHide: (siteId: string) => void;
  /**
   * Hands out the board's functions on mount and null on unmount.
   * @param siteId - this site
   */
  register: (siteId: string, handle: BoardHandle | null) => void;
};

/**
 * Renders one website's board in a `.responsive` file: its screens on a
 * canvas that pans and zooms, the address bar above and the tools below.
 * Several boards stand side by side in a split.
 *
 * @remarks
 * Status: stable — Type: section
 *
 * State & behavior: owns the screens while mounted and reports them through
 * `onScreens`; `site.screens` is read once. Nodes are only ever appended or
 * dropped, never reordered, because moving an `<iframe>` in the DOM reloads
 * it. The view stays fitted while the board changes size, until the user
 * pans or zooms by hand. Asks once per address whether the site may be
 * framed.
 *
 * Variants:
 * - away — not on view: faded out, inert, pages still alive.
 * - moving — the Move tool: pages ignore the pointer.
 * - empty — no screens: quick picks in the middle.
 *
 * Composition: positions itself inside the stage of {@link ResponsivePane}.
 * Provides {@link BoardContext} and its own React Flow provider.
 *
 * Accessibility: a labelled `<section>`; `inert` while off view.
 *
 * Test ids: `responsive-site-<siteId>-board`, `…-empty-message`,
 * `…-quick-<phone|tablet|laptop>-button`, `…-screens-list`,
 * `…-add-trigger`, `…-add-<phone|tablet|laptop|more>-button`.
 *
 * CSS classes: `responsive-board`, `responsive-board--away`,
 * `responsive-board--active`, `responsive-board--moving`,
 * `responsive-board--gliding` (`src/styles/responsive-pane.css`).
 */
export const SiteBoard = React.memo(function SiteBoard(props: SiteBoardProps) {
  return (
    <ReactFlowProvider>
      <Board {...props} />
    </ReactFlowProvider>
  );
});

function Board({
  site,
  custom,
  shown,
  left,
  width,
  active,
  split,
  arriving,
  tool,
  pickingFor,
  onTool,
  onActivate,
  onScreens,
  onUrl,
  onPick,
  onRemoved,
  onHide,
  register,
}: SiteBoardProps) {
  const { id: siteId, url } = site;
  const flow = useReactFlow<ScreenNode>();
  const flowId = React.useId();
  const rootRef = React.useRef<HTMLElement>(null);

  const [nodes, setNodes] = React.useState<ScreenNode[]>(() =>
    site.screens.map((screen, i) =>
      toNode(screen, custom, arriving ? i : undefined),
    ),
  );
  const nodesRef = React.useRef(nodes);
  const customRef = React.useRef(custom);
  customRef.current = custom;

  /** The one way the nodes change; the next change sees the result at once. */
  const update = React.useCallback(
    (change: (current: ScreenNode[]) => ScreenNode[]) => {
      nodesRef.current = change(nodesRef.current);
      setNodes(nodesRef.current);
    },
    [],
  );

  // ── the site itself ───────────────────────────────────────────────
  const [loads, setLoads] = React.useState(0);
  const [verdict, setVerdict] = React.useState<{
    of: string;
    is: FrameVerdict;
  } | null>(null);
  const [forcedUrl, setForcedUrl] = React.useState<string | null>(null);
  const page = `${loads}|${url}`;
  React.useEffect(() => {
    let live = true;
    void checkFrame(url).then((is) => {
      if (live) setVerdict({ of: page, is });
    });
    return () => {
      live = false;
    };
  }, [url, page]);

  const reloadSite = React.useCallback(() => {
    forgetFrame(url);
    setLoads((n) => n + 1);
  }, [url]);

  // ── the view ──────────────────────────────────────────────────────
  const framed = React.useRef<Framed>("all");
  const frame = React.useCallback(
    (what: Framed, duration = 0) => {
      framed.current = what;
      const root = rootRef.current;
      if (!root || !what) return;
      const all = staying(nodesRef.current).map(boxOf);
      const boxes =
        what === "all" ? all : all.filter((box) => box.id === what.id);
      if (!boxes.length) return;
      const target = boundsOf(boxes);
      const roomX = Math.max(80, root.clientWidth - INSET.left - INSET.right);
      const roomY = Math.max(80, root.clientHeight - INSET.top - INSET.bottom);
      const zoom = Math.min(
        1,
        Math.max(
          MIN_ZOOM,
          Math.min(roomX / target.width, roomY / target.height),
        ),
      );
      void flow.setViewport(
        {
          x: INSET.left + (roomX - target.width * zoom) / 2 - target.x * zoom,
          y: INSET.top + (roomY - target.height * zoom) / 2 - target.y * zoom,
          zoom,
        },
        duration ? { ...VIEW_MOVE, duration } : undefined,
      );
    },
    [flow],
  );

  // Fitted views follow the board's size frame by frame: a split opening,
  // the device list sliding in, the window resized.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(() => {
      if (root.clientWidth && framed.current) frame(framed.current);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [frame]);
  // A new place in the split starts from everything in view again.
  React.useLayoutEffect(() => {
    framed.current ??= "all";
  }, [split, shown]);

  // ── screens ───────────────────────────────────────────────────────
  const [gliding, setGliding] = React.useState(false);
  const glideTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Like {@link update}, with screens easing to their new place and size. */
  const glideTo = React.useCallback(
    (change: (current: ScreenNode[]) => ScreenNode[]) => {
      setGliding(true);
      clearTimeout(glideTimer.current);
      glideTimer.current = setTimeout(() => setGliding(false), GLIDE_MS + 40);
      update(change);
    },
    [update],
  );
  React.useEffect(() => () => clearTimeout(glideTimer.current), []);

  /** Gives a screen another device, way up or size, about its middle. */
  const reshape = React.useCallback(
    (
      screenId: string,
      next: (now: Screen) => Partial<Pick<Screen, "device" | "rotated">> & {
        width: number;
        height: number;
      },
    ) => {
      glideTo((current) =>
        current.map((node) => {
          if (node.id !== screenId) return node;
          const now = toScreen(node, customRef.current);
          const then = { ...now, ...next(now) };
          const box = screenBox(then, customRef.current);
          const shift = ((node.width ?? 0) - box.width) / 2;
          return {
            ...node,
            position: {
              x: Math.round(node.position.x + shift),
              y: node.position.y,
            },
            width: box.width,
            height: box.height,
            data: {
              ...node.data,
              device: then.device,
              rotated: then.rotated,
            },
          };
        }),
      );
      if (framed.current) frame(framed.current, GLIDE_MS);
    },
    [frame, glideTo],
  );

  const append = React.useCallback(
    (screens: readonly Screen[]) => {
      const ids = new Set(screens.map((screen) => screen.id));
      update((current) => [
        ...selecting(current, ids),
        ...screens.map((screen, i) => ({
          ...toNode(screen, customRef.current, i),
          selected: true,
        })),
      ]);
      frame("all", GLIDE_MS);
    },
    [frame, update],
  );

  const add = React.useCallback(
    (deviceId: string) => {
      const spot = nextSpot(staying(nodesRef.current).map(boxOf));
      append([newScreen(findDevice(deviceId, customRef.current), spot)]);
    },
    [append],
  );

  const duplicate = React.useCallback(() => {
    const boxes = staying(nodesRef.current).map(boxOf);
    const copies = staying(nodesRef.current)
      .filter((node) => node.selected)
      .map((node) => {
        const copy = {
          ...toScreen(node, customRef.current),
          ...nextSpot(boxes),
          id: newResponsiveId(),
        };
        boxes.push(screenBox(copy, customRef.current));
        return copy;
      });
    if (copies.length) append(copies);
  }, [append]);

  const remove = React.useCallback(
    (ids: readonly string[]) => {
      const gone = new Set(ids);
      const screens = staying(nodesRef.current)
        .filter((node) => gone.has(node.id))
        .map((node) => toScreen(node, customRef.current));
      if (!screens.length) return;
      update((current) =>
        current.map((node) =>
          gone.has(node.id)
            ? {
                ...node,
                selected: false,
                data: { ...node.data, leaving: true },
              }
            : node,
        ),
      );
      setTimeout(
        () =>
          update((current) =>
            current.filter((node) => !gone.has(node.id) || !node.data.leaving),
          ),
        LEAVE_MS,
      );
      onRemoved(
        siteId,
        screens,
        screens.length === 1
          ? `${deviceName(findDevice(screens[0].device, customRef.current))} removed`
          : `${screens.length} screens removed`,
      );
    },
    [onRemoved, siteId, update],
  );

  const restore = React.useCallback(
    (screens: readonly Screen[]) => {
      const back = new Set(screens.map((screen) => screen.id));
      update((current) => current.filter((node) => !back.has(node.id)));
      append(screens);
    },
    [append, update],
  );

  const swap = React.useCallback(
    (screenId: string, deviceId: string) =>
      reshape(screenId, () => ({
        device: deviceId,
        rotated: false,
        ...deviceSize(findDevice(deviceId, customRef.current), false),
      })),
    [reshape],
  );

  const select = React.useCallback(
    (screenId: string) => {
      const mine = staying(nodesRef.current).some((n) => n.id === screenId);
      if (mine) update((current) => selecting(current, new Set([screenId])));
      return mine;
    },
    [update],
  );
  const show = React.useCallback(
    (screenId: string) => {
      if (select(screenId)) frame({ id: screenId }, GLIDE_MS);
    },
    [frame, select],
  );

  const fit = React.useCallback(() => frame("all", GLIDE_MS), [frame]);
  /** The user takes the view over: it no longer follows the board's size. */
  const release = React.useCallback(() => {
    framed.current = null;
  }, []);

  const tidy = React.useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const spots = tidyBoxes(
      staying(nodesRef.current).map(boxOf),
      Math.max(80, root.clientWidth - INSET.left - INSET.right) /
        Math.max(80, root.clientHeight - INSET.top - INSET.bottom),
    );
    glideTo((current) =>
      current.map((node) => {
        const spot = spots.get(node.id);
        return spot ? { ...node, position: spot } : node;
      }),
    );
    fit();
  }, [fit, glideTo]);

  React.useEffect(() => {
    register(siteId, {
      add,
      swap,
      show,
      select,
      duplicate,
      fit,
      restore,
    });
    return () => register(siteId, null);
  }, [register, siteId, add, swap, show, select, duplicate, fit, restore]);

  // ── saving ────────────────────────────────────────────────────────
  // A beat behind: a dragged screen is drawn first and written down when
  // there is time.
  const settled = React.useDeferredValue(nodes);
  const screens = React.useMemo(
    () => staying(settled).map((node) => toScreen(node, custom)),
    [settled, custom],
  );
  const reported = React.useRef<string | null>(null);
  React.useEffect(() => {
    const text = JSON.stringify(screens);
    const first = reported.current === null;
    if (text === reported.current) return;
    reported.current = text;
    if (!first) onScreens(siteId, screens);
  }, [onScreens, screens, siteId]);

  // ── what the screens read ─────────────────────────────────────────
  const pick = React.useCallback(
    (screenId: string) => {
      select(screenId);
      onPick(siteId, screenId);
    },
    [onPick, select, siteId],
  );
  const picked = nodes.filter((node) => node.selected).length;
  const board = React.useMemo<BoardValue>(
    () => ({
      url,
      loads,
      verdict: verdict?.of === page ? verdict.is : null,
      forced: forcedUrl === url,
      force: () => setForcedUrl(url),
      custom,
      soleSelection: picked === 1,
      pickingFor,
      pick,
      rotate: (screenId) =>
        reshape(screenId, (now) => ({
          rotated: !now.rotated,
          width: now.height,
          height: now.width,
        })),
      resetSize: (screenId) =>
        reshape(screenId, (now) =>
          deviceSize(findDevice(now.device, customRef.current), now.rotated),
        ),
      reload: (screenId) =>
        update((current) =>
          current.map((node) =>
            node.id === screenId
              ? { ...node, data: { ...node.data, loads: node.data.loads + 1 } }
              : node,
          ),
        ),
      duplicate,
      remove: (screenId) => remove([screenId]),
    }),
    [
      url,
      loads,
      verdict,
      page,
      forcedUrl,
      custom,
      picked,
      pickingFor,
      pick,
      reshape,
      update,
      duplicate,
      remove,
    ],
  );

  const empty = !staying(nodes).length;

  return (
    <BoardContext.Provider value={board}>
      <section
        ref={rootRef}
        className={cn(
          "responsive-board",
          active && split && "responsive-board--active",
          tool === "move" && "responsive-board--moving",
          gliding && "responsive-board--gliding",
          !shown && "responsive-board--away",
        )}
        style={{ left: `${left * 100}%`, width: `${width * 100}%` }}
        aria-label={siteLabel(url)}
        inert={!shown}
        // Takes focus back from a page or the address bar on a press on the
        // board; React Flow keeps such a press from moving focus itself.
        tabIndex={-1}
        data-testid={`responsive-site-${siteId}-board`}
        onPointerDownCapture={(e) => {
          onActivate(siteId);
          const target = e.target as Element;
          if (target.closest("input, button, a")) return;
          const focused = document.activeElement;
          if (
            focused !== e.currentTarget &&
            e.currentTarget.contains(focused)
          ) {
            e.currentTarget.focus({ preventScroll: true });
          }
        }}
      >
        <ReactFlow<ScreenNode>
          // Boards side by side need their own id: the grid is drawn from a
          // pattern named after it, and would follow the first board's view.
          id={flowId}
          className="responsive-board__flow"
          nodes={nodes}
          edges={NO_EDGES}
          nodeTypes={NODE_TYPES}
          onNodesChange={(changes) =>
            update((current) => changes.applyTo(current))
          }
          onBeforeDelete={async ({ nodes: chosen }) => {
            remove(chosen.map((node) => node.id));
            return false;
          }}
          deleteKeyCode={active && shown ? ["Backspace", "Delete"] : null}
          onMoveStart={(event) => {
            if (event) release();
          }}
          onNodeDragStart={release}
          nodesConnectable={false}
          nodeDragThreshold={4}
          zoomOnDoubleClick={false}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
        >
          <BoardGrid />
          <ZoomVariable rootRef={rootRef} />
        </ReactFlow>

        <div className="responsive-board__address">
          <SiteAddress
            siteId={siteId}
            url={url}
            onUrl={(next) => onUrl(siteId, next)}
            onReload={reloadSite}
            onHide={split ? () => onHide(siteId) : undefined}
          />
        </div>

        <AnimatePresence initial={false}>
          {empty ? (
            <m.div
              key="empty"
              className="responsive-board__empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              exit={{ opacity: 0, transition: exit }}
            >
              <p
                className="responsive-board__hint"
                data-testid={`responsive-site-${siteId}-empty-message`}
              >
                No screens yet. Pick one to see the site on it.
              </p>
              <div className="responsive-board__quick">
                {QUICK_DEVICES.map(({ id, device }) => (
                  <button
                    key={id}
                    type="button"
                    className="responsive-board__quick-button"
                    data-testid={`responsive-site-${siteId}-quick-${id}-button`}
                    onClick={() => add(device)}
                  >
                    <DeviceGlyph
                      device={findDevice(device, custom)}
                      className="responsive-board__quick-glyph"
                    />
                    {findDevice(device, custom).name}
                  </button>
                ))}
              </div>
            </m.div>
          ) : null}
        </AnimatePresence>

        <div className="responsive-board__foot">
          <div className="responsive-board__screens">
            <AvatarGroup
              label="Screens on this board"
              className="responsive-board__coins"
              max={6}
              items={screens.map((screen) => {
                const device = findDevice(screen.device, custom);
                return {
                  id: screen.id,
                  label: `${deviceName(device)}, ${screen.width} × ${screen.height}`,
                  content: (
                    <DeviceGlyph
                      device={device}
                      rotated={screen.rotated}
                      className="responsive-board__screen-glyph"
                    />
                  ),
                };
              })}
              onSelect={show}
              data-testid={`responsive-site-${siteId}-screens-list`}
            />
          </div>
          <BoardToolbar
            siteId={siteId}
            tool={tool}
            onTool={onTool}
            onZoom={release}
            onFit={fit}
            onTidy={tidy}
          />
          <div className="responsive-board__add">
            <GooeyPlus
              label="Add a screen"
              className="responsive-board__plus"
              data-testid={`responsive-site-${siteId}-add`}
              actions={[
                ...QUICK_DEVICES.map(({ id, device }) => ({
                  id,
                  label: findDevice(device, []).name,
                  icon: QUICK_ICONS[id],
                  onSelect: () => add(device),
                })),
                {
                  id: "more",
                  label: "All devices",
                  icon: <IconDevices aria-hidden />,
                  onSelect: () => onPick(siteId, null),
                },
              ]}
            />
          </div>
        </div>
      </section>
    </BoardContext.Provider>
  );
}

/**
 * The square grid behind the screens. A board is mostly viewed well below
 * 100%, where 24px squares would close up into a grey sheet, so zooming out
 * doubles the squares step by step: they stay 17 to 34px wide on screen, and
 * every line that remains keeps its place.
 */
function BoardGrid() {
  const { zoom } = useViewport();
  const step = 2 ** Math.max(0, Math.round(-Math.log2(zoom)));
  return (
    <Background
      variant={BackgroundVariant.Lines}
      gap={GRID * step}
      lineWidth={1}
    />
  );
}

/**
 * Keeps `--responsive-zoom` on the board equal to its zoom, so labels can
 * undo it in CSS and nothing re-renders while the view moves.
 */
function ZoomVariable({
  rootRef,
}: {
  /** The board. */
  rootRef: React.RefObject<HTMLElement | null>;
}) {
  const { zoom } = useViewport();
  React.useLayoutEffect(() => {
    rootRef.current?.style.setProperty("--responsive-zoom", String(zoom));
  }, [rootRef, zoom]);
  return null;
}
