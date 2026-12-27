import * as React from "react";

type Scope = {
  /** Skeletons mounted inside the scope right now. */
  count: React.RefObject<number>;
  /** Whether a skeleton showed since the last reveal. */
  armed: React.RefObject<boolean>;
  /** Skeletons using the delay (see {@link useSkeletonShown}) mounted now. */
  waiting: React.RefObject<number>;
  /** When the current wait began; null when nothing is loading. */
  since: React.RefObject<number | null>;
  target: React.RefObject<HTMLElement | null>;
};

const RevealScope = React.createContext<Scope | null>(null);

/** How long a wait lasts before its skeleton is drawn. */
const SKELETON_DELAY_MS = 120;

/** Content arriving: out of a soft blur into focus. Opacity + filter only,
 *  so nothing inside (Monaco's fixed widgets, popovers) loses its place. */
function reveal(el: HTMLElement) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.animate(
    reduce
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, filter: "blur(6px)" },
          { opacity: 1, filter: "blur(0px)" },
        ],
    { duration: reduce ? 150 : 360, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  );
}

/**
 * Skeleton loader → reveal. Wrap a region whose content can arrive behind
 * a skeleton (a lazy editor chunk, a file read). When the last skeleton
 * inside the scope goes away, `target` eases in out of a blur — so content
 * that was waited for arrives, while content that was already there (a
 * cached tab) simply shows. A skeleton handing over to another skeleton
 * (outer chunk → inner editor) does not reveal until the real content.
 * A skeleton held back by {@link useSkeletonShown} that nobody saw does not
 * count either: a wait that ends before the delay plays no reveal.
 *
 * Skeletons opt in with {@link SkeletonMark}.
 *
 * @param props.target - The element that eases in.
 */
export function SkeletonRevealScope({
  target,
  children,
}: {
  target: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const count = React.useRef(0);
  const armed = React.useRef(false);
  const waiting = React.useRef(0);
  const since = React.useRef<number | null>(null);
  const scope = React.useMemo(
    () => ({ count, armed, waiting, since, target }),
    [target],
  );
  return <RevealScope.Provider value={scope}>{children}</RevealScope.Provider>;
}

/**
 * Renders nothing; tells the nearest {@link SkeletonRevealScope} that a
 * skeleton is on screen. Put one in each loading placeholder.
 *
 * @param props.shown - False while the skeleton is still held back by
 *   {@link useSkeletonShown}. A skeleton nobody saw does not cause a reveal.
 */
export function SkeletonMark({ shown = true }: { shown?: boolean }) {
  const scope = React.useContext(RevealScope);
  React.useLayoutEffect(() => {
    if (!scope) return;
    scope.count.current += 1;
    return () => {
      scope.count.current -= 1;
      // Wait out the commit: a skeleton replacing this one mounts in the
      // same commit, and then there is nothing to reveal yet.
      queueMicrotask(() => {
        if (scope.count.current > 0 || !scope.armed.current) return;
        scope.armed.current = false;
        const el = scope.target.current;
        if (el?.isConnected) reveal(el);
      });
    };
  }, [scope]);
  React.useLayoutEffect(() => {
    if (scope && shown) scope.armed.current = true;
  }, [scope, shown]);
  return null;
}

/**
 * Whether a loading placeholder should be drawn yet. Most waits (reading a
 * file, an editor that is already downloaded) end within a few frames, and a
 * skeleton flashing by reads as flicker, so it stays hidden until the wait
 * has lasted {@link SKELETON_DELAY_MS}. Inside a {@link SkeletonRevealScope}
 * the clock runs across skeletons that hand over to each other, so the second
 * one does not start hidden again.
 */
export function useSkeletonShown(): boolean {
  const scope = React.useContext(RevealScope);
  const [shown, setShown] = React.useState(false);
  React.useLayoutEffect(() => {
    const now = performance.now();
    let since = now;
    if (scope) {
      scope.waiting.current += 1;
      since = scope.since.current ??= now;
    }
    const left = SKELETON_DELAY_MS - (now - since);
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (left <= 0) setShown(true);
    else timer = setTimeout(() => setShown(true), left);
    return () => {
      clearTimeout(timer);
      if (!scope) return;
      scope.waiting.current -= 1;
      // Wait out the commit: the next skeleton may mount in the same one.
      queueMicrotask(() => {
        if (scope.waiting.current === 0) scope.since.current = null;
      });
    };
  }, [scope]);
  return shown;
}
