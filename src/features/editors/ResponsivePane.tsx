import "@xyflow/react/dist/base.css";
import "@/styles/responsive-pane.css";

import { AnimatePresence } from "motion/react";
import * as React from "react";

import {
  type PaneProps,
  usePaneFocused,
  useSaveHandler,
} from "@/features/editors/pane-context";
import type { BoardHandle } from "@/features/editors/responsive/board-context";
import type { BoardTool } from "@/features/editors/responsive/BoardToolbar";
import { DevicePicker } from "@/features/editors/responsive/DevicePicker";
import { SiteBoard } from "@/features/editors/responsive/SiteBoard";
import { SiteTabs } from "@/features/editors/responsive/SiteTabs";
import { SplitHandle } from "@/features/editors/responsive/SplitHandle";
import { StartScreen } from "@/features/editors/responsive/StartScreen";
import {
  type UndoNotice,
  UndoToast,
} from "@/features/editors/responsive/UndoToast";
import { useActiveFrame } from "@/features/editors/responsive/use-active-frame";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { cn } from "@/lib/cn";
import { burstConfetti } from "@/lib/confetti";
import { publishCounts } from "@/lib/editor-counts";
import {
  evenShares,
  hideSite,
  newResponsiveId,
  newSite,
  parseResponsive,
  type ResponsiveDoc,
  type Screen,
  serializeResponsive,
  showBeside,
  showInstead,
  type Site,
  siteLabel,
  type View,
} from "@/lib/responsive-doc";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";

/** Sites put side by side when several are opened at once. */
const FIRST_SPLIT = 3;
/** Narrowest a site gets in a split, as a share of the stage. */
const MIN_SHARE = 0.14;

/**
 * Renders a `.responsive` file: websites on real device sizes. Each site has
 * its own board of screens; boards stand side by side in a split, and every
 * screen is the live page.
 *
 * @remarks
 * Status: stable — Type: page
 *
 * State & behavior: starts by asking for web addresses. Owns the document
 * (sites, what is on view, own sizes, favourites); each {@link SiteBoard}
 * owns its screens and reports them. Edits save half a second after the last
 * one. A site that was on view once stays mounted, so its pages keep their
 * state while another is shown. While the pointer is down anywhere outside a
 * page, pages ignore it, or they would swallow the drag.
 *
 * Accessibility: keys, unless typing or inside a page: V use, H move, N
 * devices, F fit, ⌘/Ctrl+D duplicate, Delete remove.
 *
 * Test ids: `responsive-pane`, `responsive-pane-error-message`.
 *
 * CSS classes: `responsive-pane`, `responsive-pane--sizing`
 * (`src/styles/responsive-pane.css`).
 *
 * Edge cases:
 * - Text that is no board → a message instead of the editor.
 * - Sites that forbid being framed → each screen offers a window instead.
 */
export default function ResponsivePane(props: PaneProps) {
  const [parsed] = React.useState(() => {
    try {
      const text = typeof props.content === "string" ? props.content : "";
      return { doc: parseResponsive(text) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  });
  if (!parsed.doc) {
    return (
      <div className="responsive-pane">
        <p
          role="alert"
          className="responsive-pane__error"
          data-testid="responsive-pane-error-message"
        >
          This file is not a responsive board ({parsed.error}). Open it as text
          to fix it.
        </p>
      </div>
    );
  }
  return <ResponsiveEditor {...props} initial={parsed.doc} />;
}

function ResponsiveEditor({
  id,
  registerSave,
  initial,
}: PaneProps & { initial: ResponsiveDoc }) {
  const dispatch = useAppDispatch();
  const focused = usePaneFocused();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);

  const [doc, setDoc] = React.useState(initial);
  const docRef = React.useRef(doc);
  /** The one way the document changes; the next change sees the result. */
  const patch = React.useCallback(
    (change: (now: ResponsiveDoc) => Partial<ResponsiveDoc>) => {
      docRef.current = { ...docRef.current, ...change(docRef.current) };
      setDoc(docRef.current);
    },
    [],
  );

  // ── saving ────────────────────────────────────────────────────────
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  const lastSaved = React.useRef(serializeResponsive(initial));
  React.useEffect(() => {
    const text = serializeResponsive(doc);
    if (text === lastSaved.current) return;
    lastSaved.current = text;
    save(text);
  }, [doc, save]);
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeResponsive(docRef.current))),
  );

  const siteCount = doc.sites.length;
  const screenCount = doc.sites.reduce((n, s) => n + s.screens.length, 0);
  React.useEffect(() => {
    publishCounts(id, [
      { id: "sites", n: siteCount, one: "Site", many: "Sites" },
      {
        id: "screens",
        n: screenCount,
        one: "Screen",
        many: "Screens",
        title: "Screens on all boards of this file",
      },
    ]);
  }, [id, siteCount, screenCount]);
  React.useEffect(() => () => publishCounts(id, null), [id]);

  // ── what is on view ───────────────────────────────────────────────
  const [lastActive, setActive] = React.useState(initial.shown[0] ?? "");
  const activeId = doc.shown.includes(lastActive)
    ? lastActive
    : (doc.shown[0] ?? "");
  const activeSite = doc.sites.find((site) => site.id === activeId);
  const split = doc.shown.length > 1;

  const [tool, setTool] = React.useState<BoardTool>("use");
  const [picker, setPicker] = React.useState<{
    open: boolean;
    target: string | null;
  }>({ open: false, target: null });
  const target =
    activeSite?.screens.find((screen) => screen.id === picker.target)?.id ??
    null;
  const pickerOpen = picker.open && Boolean(activeSite);
  const [notice, setNotice] = React.useState<UndoNotice | null>(null);
  // Added a moment ago: their screens arrive one after the other.
  const arriving = React.useRef(new Set<string>());

  // Shares while a divider is moved; the document takes them at the end.
  const [dragShares, setDragShares] = React.useState<number[] | null>(null);
  const shares = dragShares ?? doc.shares;
  const starts = shares.map((_, i) =>
    shares.slice(0, i).reduce((sum, share) => sum + share, 0),
  );

  // Boards that were on view, with their last place: they stay mounted.
  const places = React.useRef(
    new Map<string, { left: number; width: number }>(),
  );
  doc.shown.forEach((siteId, i) =>
    places.current.set(siteId, { left: starts[i], width: shares[i] }),
  );

  const boards = React.useRef(new Map<string, BoardHandle>());
  const register = React.useCallback(
    (siteId: string, handle: BoardHandle | null) => {
      if (handle) boards.current.set(siteId, handle);
      else boards.current.delete(siteId);
    },
    [],
  );

  // ── sites ─────────────────────────────────────────────────────────
  const openSites = (urls: string[], devices: string[]) => {
    const first = !docRef.current.sites.length;
    const added = urls.map((url) =>
      newSite(url, devices, docRef.current.custom),
    );
    for (const site of added) arriving.current.add(site.id);
    patch((now) => {
      let view: View = now;
      if (first) {
        const shown = added.slice(0, FIRST_SPLIT).map((site) => site.id);
        view = { shown, shares: evenShares(shown.length) };
      } else {
        // In place of the active one, or beside it when there is a split.
        let after = activeId;
        for (const site of split ? added : added.slice(0, 1)) {
          const next = split
            ? showBeside(view, site.id, after)
            : showInstead(view, site.id, after);
          if (next !== view) after = site.id;
          view = next;
        }
      }
      return {
        sites: [...now.sites, ...added],
        shown: view.shown,
        shares: view.shares,
      };
    });
    const onView = added.find((s) => docRef.current.shown.includes(s.id));
    // Four are on view already: the newcomer takes the active one's place.
    if (!onView) patch((now) => showInstead(now, added[0].id, activeId));
    setActive((onView ?? added[0]).id);
    if (first) void burstConfetti(stageRef.current);
  };

  const showSite = (siteId: string) => {
    patch((now) => {
      const { shown, shares: widths } = showInstead(now, siteId, activeId);
      return { shown, shares: widths };
    });
    setActive(siteId);
  };

  const toggleBeside = (siteId: string) => {
    const on = docRef.current.shown.includes(siteId);
    if (on && docRef.current.shown.length === 1) return;
    patch((now) => {
      const view = on
        ? hideSite(now, siteId)
        : showBeside(now, siteId, activeId);
      return { shown: view.shown, shares: view.shares };
    });
    if (!on && docRef.current.shown.includes(siteId)) setActive(siteId);
  };

  const toggleSplit = () =>
    patch((now) => {
      if (split) return { shown: [activeId], shares: [1] };
      const others = now.sites
        .map((site) => site.id)
        .filter((siteId) => siteId !== activeId);
      const shown = [activeId, ...others.slice(0, FIRST_SPLIT - 1)];
      return { shown, shares: evenShares(shown.length) };
    });

  const removeSite = (siteId: string) => {
    const before = docRef.current;
    const at = before.sites.findIndex((site) => site.id === siteId);
    const site = before.sites[at];
    if (!site) return;
    patch((now) => {
      const sites = now.sites.filter((other) => other.id !== siteId);
      const view = hideSite(now, siteId);
      const next = sites[Math.min(at, sites.length - 1)];
      return view.shown.length || !next
        ? { sites, shown: view.shown, shares: view.shares }
        : { sites, shown: [next.id], shares: [1] };
    });
    places.current.delete(siteId);
    setNotice({
      id: newResponsiveId(),
      text: `${siteLabel(site.url)} removed`,
      undo: () => {
        arriving.current.add(siteId);
        patch((now) => ({
          sites: [...now.sites.slice(0, at), site, ...now.sites.slice(at)],
          ...(before.shown.every(
            (id) => id === siteId || now.sites.some((s) => s.id === id),
          )
            ? { shown: before.shown, shares: before.shares }
            : {}),
        }));
        setActive(siteId);
      },
    });
  };

  // ── what boards report ────────────────────────────────────────────
  const patchSite = React.useCallback(
    (siteId: string, change: Partial<Site>) =>
      patch((now) => ({
        sites: now.sites.map((site) =>
          site.id === siteId ? { ...site, ...change } : site,
        ),
      })),
    [patch],
  );
  const onScreens = React.useCallback(
    (siteId: string, screens: Screen[]) => patchSite(siteId, { screens }),
    [patchSite],
  );
  const onUrl = React.useCallback(
    (siteId: string, url: string) => patchSite(siteId, { url }),
    [patchSite],
  );
  const onPick = React.useCallback(
    (siteId: string, screenId: string | null) => {
      setActive(siteId);
      setPicker({ open: true, target: screenId });
    },
    [],
  );
  const onRemoved = React.useCallback(
    (siteId: string, screens: Screen[], text: string) =>
      setNotice({
        id: newResponsiveId(),
        text,
        undo: () => boards.current.get(siteId)?.restore(screens),
      }),
    [],
  );
  const onHide = React.useCallback(
    (siteId: string) =>
      patch((now) => {
        const view = hideSite(now, siteId);
        return { shown: view.shown, shares: view.shares };
      }),
    [patch],
  );

  useActiveFrame(rootRef, (frame) => {
    const screenId = frame.dataset.screen;
    if (!screenId) return;
    for (const [siteId, board] of boards.current) {
      if (!board.select(screenId)) continue;
      setActive(siteId);
      return;
    }
  });

  // ── pages let go of the pointer during drags ──────────────────────
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const hold = () =>
      root.style.setProperty("--responsive-page-events", "none");
    const release = () => root.style.removeProperty("--responsive-page-events");
    const on = ["pointerdown", "dragstart"] as const;
    const off = ["pointerup", "pointercancel", "dragend", "blur"] as const;
    for (const type of on) window.addEventListener(type, hold, true);
    for (const type of off) window.addEventListener(type, release, true);
    return () => {
      for (const type of on) window.removeEventListener(type, hold, true);
      for (const type of off) window.removeEventListener(type, release, true);
    };
  }, []);

  // ── keys ──────────────────────────────────────────────────────────
  const togglePicker = React.useCallback(
    () => setPicker((now) => ({ open: !now.open, target: null })),
    [],
  );
  const hasSites = siteCount > 0;
  React.useEffect(() => {
    if (!focused || !hasSites) return;
    const onKey = (e: KeyboardEvent) => {
      const from = e.target as HTMLElement | null;
      const inPane =
        !from || from === document.body || rootRef.current?.contains(from);
      if (!inPane || e.altKey) return;
      if (from?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      const key = e.key.toLowerCase();
      const board = boards.current.get(activeId);
      if (e.metaKey || e.ctrlKey) {
        if (key !== "d" || e.shiftKey) return;
        e.preventDefault();
        if (!e.repeat) board?.duplicate();
        return;
      }
      if (key === "escape" && pickerOpen) {
        setPicker({ open: false, target: null });
      } else if (key === "v" || key === "h") {
        setTool(key === "v" ? "use" : "move");
      } else if (key === "n") {
        togglePicker();
      } else if (key === "f") {
        board?.fit();
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused, hasSites, activeId, pickerOpen, togglePicker]);

  const moveSplit = (i: number, at: number) => {
    const next = [...shares];
    const from = starts[i - 1];
    const both = shares[i - 1] + shares[i];
    const share = Math.min(both - MIN_SHARE, Math.max(MIN_SHARE, at - from));
    next[i - 1] = share;
    next[i] = both - share;
    setDragShares(next);
  };

  return (
    <div
      ref={rootRef}
      className={cn("responsive-pane", dragShares && "responsive-pane--sizing")}
      data-testid="responsive-pane"
    >
      {hasSites ? (
        <SiteTabs
          sites={doc.sites}
          shown={doc.shown}
          activeId={activeId}
          devicesOpen={pickerOpen}
          onOpen={openSites}
          onShow={showSite}
          onBeside={toggleBeside}
          onRemove={removeSite}
          onSplit={toggleSplit}
          onDevices={togglePicker}
        />
      ) : null}
      <div className="responsive-pane__main">
        <div ref={stageRef} className="responsive-pane__stage">
          {doc.sites.map((site) => {
            const place = places.current.get(site.id);
            if (!place) return null;
            const isActive = site.id === activeId;
            return (
              <SiteBoard
                key={site.id}
                site={site}
                custom={doc.custom}
                shown={doc.shown.includes(site.id)}
                left={place.left}
                width={place.width}
                active={isActive && focused}
                split={split}
                arriving={arriving.current.has(site.id)}
                tool={tool}
                pickingFor={isActive && pickerOpen ? target : null}
                onTool={setTool}
                onActivate={setActive}
                onScreens={onScreens}
                onUrl={onUrl}
                onPick={onPick}
                onRemoved={onRemoved}
                onHide={onHide}
                register={register}
              />
            );
          })}
          {doc.shown.slice(1).map((siteId, before) => {
            const i = before + 1;
            const name = (index: number) => {
              const site = doc.sites.find((s) => s.id === doc.shown[index]);
              return site ? siteLabel(site.url) : "";
            };
            return (
              <SplitHandle
                key={siteId}
                siteId={siteId}
                at={starts[i]}
                label={`Width of ${name(before)} and ${name(i)}`}
                onMove={(at) => moveSplit(i, at)}
                onEnd={() => {
                  if (dragShares) patch(() => ({ shares: dragShares }));
                  setDragShares(null);
                }}
                onEven={() =>
                  patch((now) => ({ shares: evenShares(now.shown.length) }))
                }
              />
            );
          })}
          <AnimatePresence initial={false}>
            {hasSites ? null : <StartScreen key="start" onOpen={openSites} />}
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {pickerOpen && activeSite ? (
            <DevicePicker
              key="devices"
              screens={activeSite.screens}
              custom={doc.custom}
              favorites={doc.favorites}
              target={target}
              onTarget={(screenId) => {
                setPicker({ open: true, target: screenId });
                if (screenId) boards.current.get(activeId)?.show(screenId);
              }}
              onPick={(deviceId) => {
                const board = boards.current.get(activeId);
                if (target) board?.swap(target, deviceId);
                else board?.add(deviceId);
              }}
              onFavorite={(deviceId) =>
                patch((now) => ({
                  favorites: now.favorites.includes(deviceId)
                    ? now.favorites.filter((other) => other !== deviceId)
                    : [...now.favorites, deviceId],
                }))
              }
              onCustom={(custom) => patch(() => ({ custom }))}
              onClose={() => setPicker({ open: false, target: null })}
            />
          ) : null}
        </AnimatePresence>
        <AnimatePresence>
          {notice ? (
            <UndoToast
              key={notice.id}
              notice={notice}
              onClose={() =>
                setNotice((now) => (now?.id === notice.id ? null : now))
              }
            />
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
