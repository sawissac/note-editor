import * as React from "react";

/** A damped side-to-side shudder: big first swing, settling fast. */
const SHAKE: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-7px)" },
  { transform: "translateX(6px)" },
  { transform: "translateX(-4px)" },
  { transform: "translateX(3px)" },
  { transform: "translateX(-1px)" },
  { transform: "translateX(0)" },
];

/** Reduced motion: no movement — the field's error tint flashes instead. */
const FLASH: Keyframe[] = [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }];

/**
 * Error state shake: `shake()` makes the element behind `ref` shudder
 * sideways once — "no, that can't be done" — for a submit the field
 * refused. Restarting mid-shake starts over cleanly. Under reduced motion
 * it blinks once instead of moving.
 *
 * Uses the Web Animations API, so it needs no CSS and composes with any
 * transform the element's own styles set.
 *
 * @example
 * ```tsx
 * const [ref, shake] = useShake<HTMLDivElement>();
 * <div ref={ref}>…</div>
 * if (error) shake();
 * ```
 */
export function useShake<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const running = React.useRef<Animation | null>(null);
  const shake = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    running.current?.cancel();
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    running.current = el.animate(reduce ? FLASH : SHAKE, {
      duration: reduce ? 240 : 420,
      easing: "cubic-bezier(0.36, 0.07, 0.19, 0.97)",
      // Adds to the element's own transform; opacity must replace.
      composite: reduce ? "replace" : "add",
    });
  }, []);
  return [ref, shake] as const;
}
