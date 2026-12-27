import * as React from "react";

/**
 * `fn` behind an identity that never changes, for handlers passed to memoized
 * children (list rows). Calls always reach the latest render's `fn`. For
 * event handlers and timers only: don't call it while rendering.
 */
export function useStableCallback<A extends unknown[], R>(
  fn: (...args: A) => R,
) {
  const latest = React.useRef(fn);
  React.useLayoutEffect(() => {
    latest.current = fn;
  });
  return React.useCallback((...args: A) => latest.current(...args), []);
}
