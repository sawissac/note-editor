import * as React from "react";

type Scope = {
  /** Skeletons mounted inside the scope right now. */
  count: React.RefObject<number>;
  /** Whether a skeleton showed since the last reveal. */
  armed: React.RefObject<boolean>;
  target: React.RefObject<HTMLElement | null>;
};

const RevealScope = React.createContext<Scope | null>(null);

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
  const scope = React.useMemo(() => ({ count, armed, target }), [target]);
  return <RevealScope.Provider value={scope}>{children}</RevealScope.Provider>;
}

/**
 * Renders nothing; tells the nearest {@link SkeletonRevealScope} that a
 * skeleton is on screen. Put one in each loading placeholder.
 */
export function SkeletonMark() {
  const scope = React.useContext(RevealScope);
  React.useLayoutEffect(() => {
    if (!scope) return;
    scope.count.current += 1;
    scope.armed.current = true;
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
  return null;
}
