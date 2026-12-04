import * as React from "react";

import {
  getActiveTheme,
  getActiveThemeSource,
  subscribeActiveTheme,
} from "@/lib/color-themes";

/** The palette the app is painted with; re-renders when a `.theme` is applied. */
export function useActiveTheme() {
  return React.useSyncExternalStore(subscribeActiveTheme, getActiveTheme);
}

/** Id of the `.theme` file applied to the app, or null for the built-in theme. */
export function useActiveThemeSource() {
  return React.useSyncExternalStore(subscribeActiveTheme, getActiveThemeSource);
}
