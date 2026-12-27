import * as React from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Whether the device has a network connection, kept current. `false` is
 * certain; `true` only means there is a network, not that a site answers.
 */
export function useOnline() {
  return React.useSyncExternalStore(subscribe, () => navigator.onLine);
}
