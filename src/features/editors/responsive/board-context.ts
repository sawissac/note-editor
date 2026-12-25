import type { Node } from "@xyflow/react";
import * as React from "react";

import type { FrameVerdict } from "@/lib/frame-check";
import type { CustomDevice } from "@/lib/responsive-devices";
import type { Screen } from "@/lib/responsive-doc";

/** What a screen's node carries besides its place and size. */
export type ScreenData = {
  /** Device id. */
  device: string;
  rotated: boolean;
  /** Goes up when this screen alone is reloaded. */
  loads: number;
  /** Made just now: plays its arrival, this many screens after the first. */
  arrival?: number;
  /** On its way out: plays its exit, then the node goes. */
  leaving?: boolean;
};

export type ScreenNode = Node<ScreenData, "screen">;

/** What the editor asks of a board from outside it. */
export type BoardHandle = {
  add: (deviceId: string) => void;
  /** Turns a screen into another device, in place. */
  swap: (screenId: string, deviceId: string) => void;
  /** Selects a screen and brings it into view. */
  show: (screenId: string) => void;
  /** Selects a screen where it is; false when it is on another board. */
  select: (screenId: string) => boolean;
  /** Copies the selected screens. */
  duplicate: () => void;
  /** Brings every screen into view. */
  fit: () => void;
  /** Puts removed screens back. */
  restore: (screens: readonly Screen[]) => void;
};

/** What the screens read from their board. */
export type BoardValue = {
  url: string;
  /** Goes up when the whole site is reloaded. */
  loads: number;
  /** Whether the site lets itself be shown; null while that is asked. */
  verdict: FrameVerdict | null;
  /** The user chose to load it in spite of the verdict. */
  forced: boolean;
  force: () => void;
  custom: readonly CustomDevice[];
  /** Exactly one screen is selected: its tools show. */
  soleSelection: boolean;
  /** The screen the device list is open for. */
  pickingFor: string | null;
  pick: (screenId: string) => void;
  rotate: (screenId: string) => void;
  resetSize: (screenId: string) => void;
  reload: (screenId: string) => void;
  duplicate: () => void;
  remove: (screenId: string) => void;
};

export const BoardContext = React.createContext<BoardValue | null>(null);

export function useBoard(): BoardValue {
  const value = React.useContext(BoardContext);
  if (!value) throw new Error("useBoard outside a responsive board");
  return value;
}

/** Opens `url` in a window of its own, as large as the device's page. */
export function openWindow(url: string, width: number, height: number) {
  window.open(
    url,
    "_blank",
    `popup,noopener,width=${Math.round(width)},height=${Math.round(height)}`,
  );
}
