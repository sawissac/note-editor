import {
  IconAppWindow,
  IconChevronDown,
  IconCopyPlus,
  IconDevices,
  IconRefresh,
  IconRestore,
  IconRotateRectangle,
  IconTrash,
} from "@tabler/icons-react";
import {
  type NodeProps,
  NodeResizer,
  NodeToolbar,
  Position,
  useInternalNode,
} from "@xyflow/react";
import { m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { TextSwap } from "@/components/craft/swap";
import {
  openWindow,
  type ScreenNode,
  useBoard,
} from "@/features/editors/responsive/board-context";
import { ScreenPage } from "@/features/editors/responsive/ScreenPage";
import { ToolTip } from "@/features/editors/responsive/ToolTip";
import { cn } from "@/lib/cn";
import { exit, pop, quick } from "@/lib/motion";
import {
  canRotate,
  chromeOf,
  type Device,
  deviceName,
  deviceSize,
  findDevice,
} from "@/lib/responsive-devices";
import { MAX_SIDE, MIN_SIDE } from "@/lib/responsive-doc";

/** Room the name above the device takes, in screen px. */
const LABEL_ROOM = 34;

/** React Flow styles its handles with two classes; inline is what wins. */
const HANDLE_STYLE: React.CSSProperties = {
  width: 11,
  height: 11,
  borderRadius: 4,
  borderWidth: 2,
  borderColor: "var(--app-accent)",
  backgroundColor: "var(--app-panel)",
};
const LINE_STYLE: React.CSSProperties = { borderColor: "transparent" };

/**
 * Renders one device on a `.responsive` board: its body in real proportions
 * with the live site inside, its name and page size above it, and, while it
 * is the only one selected, a tool bar and resize handles.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: a React Flow node. Its body and label drag it; the page
 * inside takes the pointer itself, unless the Move tool is on. Dragging an
 * edge changes the page's real width and height, so breakpoints show live;
 * "Reset size" then pops in. The label and tools keep their size at any zoom.
 *
 * Variants:
 * - selected — accent ring, handles, tool bar.
 * - picking — the device list is open for it.
 *
 * Composition: needs {@link BoardContext} and React Flow around it.
 *
 * Accessibility: every tool is a named button; the size is text, not colour.
 *
 * Test ids: `responsive-screen-<id>-item`, `…-device-button`,
 * `…-size-message`, `…-change-button`, `…-rotate-button`, `…-reset-button`,
 * `…-reload-button`, `…-duplicate-button`, `…-open-button`,
 * `…-remove-button`.
 *
 * CSS classes: `screen-card`, `screen-card--selected`,
 * `screen-card--picking`, `responsive-tools` (`src/styles/responsive-pane.css`).
 *
 * @see {@link ScreenPage}
 */
export function ScreenCard({ id, data, selected }: NodeProps<ScreenNode>) {
  const board = useBoard();
  // The size the board gave it. The `width` prop is what was measured, which
  // runs through every value in between while a screen eases to a new size.
  const { width = 0, height = 0 } = useInternalNode<ScreenNode>(id) ?? {};
  const device = findDevice(data.device, board.custom);
  const chrome = chromeOf(device, data.rotated);
  const pageWidth = Math.round(width - chrome.left - chrome.right);
  const pageHeight = Math.round(height - chrome.top - chrome.bottom);
  const [resizing, setResizing] = React.useState(false);
  const [arrival] = React.useState(data.arrival);
  const testId = `responsive-screen-${id}`;
  const tools = selected && board.soleSelection && !data.leaving;

  return (
    <>
      <m.div
        className={cn(
          "screen-card",
          selected && "screen-card--selected",
          board.pickingFor === id && "screen-card--picking",
        )}
        data-testid={`${testId}-item`}
        initial={
          arrival === undefined ? false : { opacity: 0, scale: 0.86, y: 40 }
        }
        animate={
          data.leaving
            ? { opacity: 0, scale: 0.88, transition: exit }
            : {
                opacity: 1,
                scale: 1,
                y: 0,
                transition: {
                  ...pop,
                  opacity: quick,
                  delay: (arrival ?? 0) * 0.07,
                },
              }
        }
      >
        <ScreenHead
          id={id}
          name={deviceName(device)}
          width={pageWidth}
          height={pageHeight}
          resizing={resizing}
          onPick={board.pick}
        />

        <div
          className="screen-card__body"
          style={{
            padding: `${chrome.top}px ${chrome.right}px ${chrome.bottom}px ${chrome.left}px`,
            borderRadius:
              chrome.radius +
              Math.min(chrome.top, chrome.right, chrome.bottom, chrome.left),
          }}
        >
          <div
            className="screen-card__glass"
            style={{ borderRadius: chrome.radius }}
          >
            <ScreenPage
              key={`${board.url}|${board.loads}|${data.loads}`}
              screenId={id}
              device={deviceName(device)}
              width={pageWidth}
              height={pageHeight}
            />
          </div>
          <BodyDetail device={device} rotated={data.rotated} />
        </div>
      </m.div>

      <NodeResizer
        isVisible={selected && !data.leaving}
        minWidth={MIN_SIDE + chrome.left + chrome.right}
        minHeight={MIN_SIDE + chrome.top + chrome.bottom}
        maxWidth={MAX_SIDE + chrome.left + chrome.right}
        maxHeight={MAX_SIDE + chrome.top + chrome.bottom}
        handleStyle={HANDLE_STYLE}
        lineStyle={LINE_STYLE}
        lineClassName="screen-card__edge"
        onResizeStart={() => setResizing(true)}
        onResizeEnd={() => setResizing(false)}
      />

      {tools ? (
        <NodeToolbar
          isVisible
          position={Position.Top}
          offset={LABEL_ROOM}
          className="nopan nowheel"
        >
          <ScreenTools
            id={id}
            device={device}
            rotated={data.rotated}
            width={pageWidth}
            height={pageHeight}
          />
        </NodeToolbar>
      ) : null}
    </>
  );
}

/**
 * The name and page size above a screen. Memoised so that dragging the
 * screen does not re-render it: its texts animate their own layout, and
 * would trail behind a screen that moves in the same render.
 */
const ScreenHead = React.memo(function ScreenHead({
  id,
  name,
  width,
  height,
  resizing,
  onPick,
}: {
  /** Id of the screen. */
  id: string;
  /** The device's name. */
  name: string;
  /** The page's size now. */
  width: number;
  height: number;
  /** An edge is being dragged: the numbers just change, without popping. */
  resizing: boolean;
  /**
   * Fires when the name is pressed.
   * @param screenId - this screen
   */
  onPick: (screenId: string) => void;
}) {
  const testId = `responsive-screen-${id}`;
  return (
    <header className="screen-card__head">
      <button
        type="button"
        className="screen-card__device"
        aria-label={`${name}: change device`}
        data-testid={`${testId}-device-button`}
        onClick={() => onPick(id)}
      >
        <span className="screen-card__name">
          <TextSwap>{name}</TextSwap>
        </span>
        <IconChevronDown aria-hidden className="screen-card__chevron" />
      </button>
      <span
        className="screen-card__size"
        data-testid={`${testId}-size-message`}
      >
        {resizing ? (
          `${width} × ${height}`
        ) : (
          <>
            <NumberPop value={width} format={String} />
            {" × "}
            <NumberPop value={height} format={String} />
          </>
        )}
      </span>
    </header>
  );
});

/** What stands on the body or under it: home button, deck, stand, feet. */
function BodyDetail({ device, rotated }: { device: Device; rotated: boolean }) {
  switch (device.form) {
    case "classic":
    case "classic-tablet":
      return (
        <span
          aria-hidden
          className={cn(
            "screen-card__home",
            rotated && "screen-card__home--turned",
          )}
        />
      );
    case "laptop":
    case "monitor":
    case "tv":
      return rotated ? null : (
        <span
          aria-hidden
          className={cn(
            "screen-card__stand",
            `screen-card__stand--${device.form}`,
          )}
        />
      );
    default:
      return null;
  }
}

/** The tool bar over the one selected screen. */
function ScreenTools({
  id,
  device,
  rotated,
  width,
  height,
}: {
  id: string;
  device: Device;
  rotated: boolean;
  /** The page's size now. */
  width: number;
  height: number;
}) {
  const board = useBoard();
  const testId = `responsive-screen-${id}`;
  const own = deviceSize(device, rotated);
  const resized = own.width !== width || own.height !== height;
  const [turns, setTurns] = React.useState(0);
  const [spins, setSpins] = React.useState(0);

  return (
    <m.div
      className="responsive-tools"
      role="toolbar"
      aria-label={deviceName(device)}
      initial={{ opacity: 0, scale: 0.8, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ ...pop, opacity: quick }}
    >
      <ToolTip label="Change device">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Change device"
          data-testid={`${testId}-change-button`}
          onClick={() => board.pick(id)}
        >
          <IconDevices aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
      {canRotate(device) ? (
        <ToolTip label="Rotate">
          <button
            type="button"
            className="responsive-tools__button"
            aria-label="Rotate"
            data-testid={`${testId}-rotate-button`}
            onClick={() => {
              setTurns((n) => n + 1);
              board.rotate(id);
            }}
          >
            <m.span
              className="responsive-tools__glyph"
              animate={{ rotate: turns * 90 }}
              transition={pop}
            >
              <IconRotateRectangle
                aria-hidden
                className="responsive-tools__icon"
              />
            </m.span>
          </button>
        </ToolTip>
      ) : null}
      {resized ? (
        <m.span
          className="responsive-tools__glyph"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...pop, opacity: quick }}
        >
          <ToolTip label={`Back to ${own.width} × ${own.height}`}>
            <button
              type="button"
              className="responsive-tools__button responsive-tools__button--accent"
              aria-label={`Reset size to ${own.width} by ${own.height}`}
              data-testid={`${testId}-reset-button`}
              onClick={() => board.resetSize(id)}
            >
              <IconRestore aria-hidden className="responsive-tools__icon" />
            </button>
          </ToolTip>
        </m.span>
      ) : null}
      <ToolTip label="Reload this screen">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Reload this screen"
          data-testid={`${testId}-reload-button`}
          onClick={() => {
            setSpins((n) => n + 1);
            board.reload(id);
          }}
        >
          <m.span
            className="responsive-tools__glyph"
            animate={{ rotate: spins * 360 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <IconRefresh aria-hidden className="responsive-tools__icon" />
          </m.span>
        </button>
      </ToolTip>
      <ToolTip label="Duplicate" keys="⌘/Ctrl D">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Duplicate"
          data-testid={`${testId}-duplicate-button`}
          onClick={board.duplicate}
        >
          <IconCopyPlus aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
      <ToolTip label="Open in a window of this size">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Open in a window of this size"
          data-testid={`${testId}-open-button`}
          onClick={() => openWindow(board.url, width, height)}
        >
          <IconAppWindow aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
      <span aria-hidden className="responsive-tools__divider" />
      <ToolTip label="Remove" keys="Del">
        <button
          type="button"
          className="responsive-tools__button responsive-tools__button--danger"
          aria-label="Remove"
          data-testid={`${testId}-remove-button`}
          onClick={() => board.remove(id)}
        >
          <IconTrash aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
    </m.div>
  );
}
