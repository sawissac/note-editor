import { useReducedMotion } from "motion/react";
import * as React from "react";
import type { CSSProperties, ReactNode } from "react";

/**
 * Small looping illustrations for {@link EmptyState}: SVG parts animated by
 * CSS keyframes (block `empty-art`, `src/styles/empty-state.css`).
 *
 * Each art plays as rounds of {@link ROUND_MS}: parts enter in order, hold,
 * then leave in reverse order of arrival, and `<Frame>` remounts the scene
 * to start the next round. Under "reduce motion" there are no rounds and
 * every part rests in its finished state.
 *
 * Colours come from custom properties the `empty-state` root sets
 * (`--empty-ink`, `--empty-soft`, `--empty-line`, `--empty-card`,
 * `--empty-bright`), so the same art reads on the app theme and on an
 * always-white stage.
 */

/** One round: enter, hold, leave, a short rest. */
const ROUND_MS = 4000;
/** When the first part starts to leave, and the gap between leavers. */
const LEAVE_AT = 3;
const LEAVE_STEP = 0.1;

/**
 * Timing for one part: it enters at `enter` seconds, and — given `leave`,
 * its place in the leaving order (0 leaves first) — fades out after the
 * hold. Without `leave` it stays for the whole round.
 */
const at = (enter: number, leave?: number) =>
  ({
    "--delay": `${enter}s`,
    ...(leave === undefined
      ? {}
      : { "--out": `${LEAVE_AT + leave * LEAVE_STEP}s` }),
  }) as CSSProperties;

function Frame({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion() ?? false;
  const [round, setRound] = React.useState(0);
  React.useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setRound((n) => n + 1), ROUND_MS);
    return () => window.clearInterval(id);
  }, [reduce]);
  return (
    <svg className="empty-art" viewBox="0 0 160 96" aria-hidden>
      {/* A new key replays every part's enter animation from the top. */}
      <g key={round}>{children}</g>
    </svg>
  );
}

/** Link cards slide into a stack; a ribbon drops onto the top one. */
export function BookmarksArt() {
  return (
    <Frame>
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          className="empty-art__part empty-art__part--slide"
          style={at(i * 0.35, 3 - i)}
        >
          <rect
            className="empty-art__card"
            x={22}
            y={12 + i * 26}
            width={116}
            height={20}
            rx={5}
          />
          <circle
            className="empty-art__soft"
            cx={33}
            cy={22 + i * 26}
            r={4.5}
          />
          <line
            className="empty-art__line"
            x1={44}
            x2={110 - i * 14}
            y1={19 + i * 26}
            y2={19 + i * 26}
          />
          <line
            className="empty-art__line empty-art__line--faint"
            x1={44}
            x2={86 - i * 8}
            y1={26 + i * 26}
            y2={26 + i * 26}
          />
        </g>
      ))}
      <path
        className="empty-art__fill empty-art__part empty-art__part--drop"
        style={at(1.1, 0)}
        d="M122 8 h10 v16 l-5 -4 l-5 4 z"
      />
    </Frame>
  );
}

/**
 * A sticky note lands, a circle pops in beside it, an arrow joins them,
 * then the pointer glides over and selects the circle.
 */
export function BoardArt() {
  return (
    <Frame>
      <g className="empty-art__part empty-art__part--land" style={at(0, 5)}>
        <rect
          className="empty-art__note"
          x={14}
          y={20}
          width={46}
          height={42}
          rx={3}
        />
        <line className="empty-art__line" x1={22} x2={50} y1={33} y2={33} />
        <line
          className="empty-art__line empty-art__line--faint"
          x1={22}
          x2={42}
          y1={43}
          y2={43}
        />
      </g>
      <circle
        className="empty-art__card empty-art__part empty-art__part--pop"
        style={at(0.3, 4)}
        cx={118}
        cy={40}
        r={17}
      />
      <path
        className="empty-art__ink empty-art__part empty-art__part--draw"
        style={at(0.6, 3)}
        pathLength={1}
        d="M64 46 C 76 46, 80 40, 99 40"
      />
      <path
        className="empty-art__ink empty-art__part empty-art__part--pop"
        style={at(1.1, 2)}
        d="M94 35.5 L 99 40 L 94 44.5"
      />
      <rect
        className="empty-art__select empty-art__part empty-art__part--pop"
        style={at(1.7, 0)}
        x={97}
        y={19}
        width={42}
        height={42}
        rx={4}
      />
      <path
        className="empty-art__pointer empty-art__part empty-art__part--cursor"
        style={at(0.8, 1)}
        d="M128 54 l 0 17 l 4.5 -4.5 l 3.5 7.5 l 3 -1.5 l -3.5 -7.5 l 6 0 z"
      />
    </Frame>
  );
}

/** A question, a reply bubble, then the reply "typing". */
export function ChatArt() {
  return (
    <Frame>
      <g className="empty-art__part empty-art__part--pop" style={at(0, 2)}>
        <rect
          className="empty-art__fill"
          x={70}
          y={10}
          width={74}
          height={20}
          rx={10}
        />
      </g>
      <g className="empty-art__part empty-art__part--pop" style={at(0.5, 1)}>
        <rect
          className="empty-art__card"
          x={16}
          y={38}
          width={92}
          height={20}
          rx={10}
        />
        <line className="empty-art__line" x1={28} x2={92} y1={48} y2={48} />
      </g>
      <g className="empty-art__part empty-art__part--pop" style={at(1, 0)}>
        <rect
          className="empty-art__card"
          x={16}
          y={66}
          width={42}
          height={20}
          rx={10}
        />
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            className="empty-art__dot empty-art__part empty-art__part--bounce"
            style={at(1.2 + i * 0.15)}
            cx={28 + i * 9}
            cy={76}
            r={2.5}
          />
        ))}
      </g>
    </Frame>
  );
}

/** Three nodes appear and the arrows between them draw in. */
export function DiagramArt() {
  return (
    <Frame>
      <path
        className="empty-art__ink empty-art__part empty-art__part--draw"
        style={at(0.6, 1)}
        pathLength={1}
        d="M58 30 H 96"
      />
      <path
        className="empty-art__ink empty-art__part empty-art__part--draw"
        style={at(0.9, 0)}
        pathLength={1}
        d="M118 40 V 54"
      />
      {[
        { x: 14, y: 20, d: 0, leave: 4 },
        { x: 98, y: 20, d: 0.2, leave: 3 },
        { x: 98, y: 56, d: 0.4, leave: 2 },
      ].map((node) => (
        <g
          key={`${node.x}-${node.y}`}
          className="empty-art__part empty-art__part--pop"
          style={at(node.d, node.leave)}
        >
          <rect
            className="empty-art__card"
            x={node.x}
            y={node.y}
            width={44}
            height={20}
            rx={5}
          />
          <line
            className="empty-art__line"
            x1={node.x + 10}
            x2={node.x + 34}
            y1={node.y + 10}
            y2={node.y + 10}
          />
        </g>
      ))}
    </Frame>
  );
}

/** A row of values; a ring hops along them and lands on a pick. */
export function DrawArt() {
  return (
    <Frame>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          className="empty-art__card empty-art__part empty-art__part--bob"
          style={at(i * 0.12)}
          x={14 + i * 28}
          y={38}
          width={20}
          height={20}
          rx={5}
        />
      ))}
      <rect
        className="empty-art__ring empty-art__part empty-art__part--hop"
        style={at(0.3, 0)}
        x={11}
        y={35}
        width={26}
        height={26}
        rx={7}
      />
    </Frame>
  );
}

/** A ring counts down while the hand sweeps round. */
export function TimerArt() {
  return (
    <Frame>
      <circle className="empty-art__track" cx={80} cy={48} r={34} />
      <circle
        className="empty-art__ink empty-art__part empty-art__part--count"
        pathLength={1}
        cx={80}
        cy={48}
        r={34}
        transform="rotate(-90 80 48)"
      />
      <line
        className="empty-art__ink empty-art__part empty-art__part--spin"
        x1={80}
        x2={80}
        y1={48}
        y2={26}
      />
      <circle className="empty-art__dot" cx={80} cy={48} r={3} />
    </Frame>
  );
}

/** Lines of text; a scan line passes and leaves matches highlighted. */
export function MatchArt() {
  const rows = [
    { y: 22, matches: [24, 88] },
    { y: 48, matches: [56] },
    { y: 74, matches: [14, 104] },
  ];
  // A mark lights when the scan line (8 → 152 over ~1.44s) reaches it;
  // the last one lit leaves first.
  const marks = rows
    .flatMap((row) => row.matches.map((x) => ({ x, y: row.y })))
    .map((mark) => ({ ...mark, enter: ((mark.x - 8) / 144) * 1.44 }))
    .sort((a, b) => b.enter - a.enter)
    .map((mark, leave) => ({ ...mark, leave }));
  return (
    <Frame>
      {rows.map((row) => (
        <line
          key={row.y}
          className="empty-art__line empty-art__line--faint"
          x1={12}
          x2={148}
          y1={row.y}
          y2={row.y}
        />
      ))}
      {marks.map((mark) => (
        <rect
          key={`${mark.x}-${mark.y}`}
          className="empty-art__fill empty-art__part empty-art__part--mark"
          style={at(mark.enter, mark.leave)}
          x={mark.x}
          y={mark.y - 7}
          width={30}
          height={14}
          rx={3}
        />
      ))}
      <line
        className="empty-art__ink empty-art__part empty-art__part--scan"
        x1={8}
        x2={8}
        y1={8}
        y2={88}
      />
    </Frame>
  );
}
