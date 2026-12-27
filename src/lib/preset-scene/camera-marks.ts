/** What the camera rules draw over the picture: guides, frames and grain. */
import type { Mark } from "./core";
import { seeded } from "./set-air";

const LIGHT = "rgba(255,255,255,0.85)";
/** Behind words, so they read on any picture. */
const PLATE = "rgba(8,12,24,0.7)";

/** The picture is 4:3; everything here is laid out for that shape. */
const SHAPE = 4 / 3;

const label = (
  text: string,
  at: [number, number],
  more: { align?: "left" | "center" | "right"; size?: number } = {},
): Mark => ({ kind: "text", at, text, color: "#ffffff", size: 0.07, ...more });

/** Lines at the thirds: the hero belongs where two of them cross. */
export function thirds(): Mark[] {
  return [1 / 3, 2 / 3].flatMap((part): Mark[] => [
    {
      kind: "line",
      from: [part, 0],
      to: [part, 1],
      color: LIGHT,
      width: 0.009,
    },
    {
      kind: "line",
      from: [0, part],
      to: [1, part],
      color: LIGHT,
      width: 0.009,
    },
  ]);
}

const FRAMES = [
  { name: "4:3", ratio: SHAPE, color: "#ffffff" },
  { name: "16:9", ratio: 16 / 9, color: "#ffd166" },
  { name: "2.39:1", ratio: 2.39, color: "#ff8a3d" },
];

/** The three usual frames in each other, all equally wide. */
export function frames(): Mark[] {
  const width = 0.92;
  return FRAMES.flatMap(({ name, ratio, color }, i): Mark[] => {
    const height = (width * SHAPE) / ratio;
    const top = (1 - height) / 2;
    const next = FRAMES[i + 1];
    const inner = next ? (1 - (width * SHAPE) / next.ratio) / 2 : top;
    const shade = `rgba(8,12,24,${0.62 - i * 0.2})`;
    const band = inner - top;
    return [
      // What the next, flatter frame cuts away.
      { kind: "rect", at: [0.04, top], size: [width, band], fill: shade },
      { kind: "rect", at: [0.04, 1 - inner], size: [width, band], fill: shade },
      {
        kind: "rect",
        at: [0.04, top],
        size: [width, height],
        stroke: color,
        width: 0.012,
      },
      { ...label(name, [0.065, top + 0.082]), color } as Mark,
    ];
  });
}

/** Half as long as a frame at 24 a second lasts. */
export function shutterTime(): Mark[] {
  return [
    { kind: "rect", at: [0.7, 0.04], size: [0.26, 0.11], fill: PLATE },
    label("1/48 s", [0.83, 0.12], { align: "center" }),
  ];
}

const ROWS = 62;
const SPECKS = [
  "255,255,255",
  "0,0,0",
  "255,70,90",
  "70,140,255",
  "90,230,130",
];

/** Left as clean as it is, right with the noise of a high ISO. */
export function isoSplit(): Mark[] {
  const next = seeded(31);
  const columns = Math.round((ROWS * SHAPE) / 2);
  const size: [number, number] = [0.5 / columns, 1 / ROWS];
  const noise: Mark[] = [];
  for (let i = 0; i < columns * ROWS; i++) {
    const strength = next();
    const hue = SPECKS[Math.floor(next() ** 1.4 * SPECKS.length)];
    if (strength < 0.4) continue;
    noise.push({
      kind: "rect",
      at: [0.5 + (i % columns) * size[0], Math.floor(i / columns) * size[1]],
      size,
      fill: `rgba(${hue},${(strength * 0.42).toFixed(2)})`,
    });
  }
  return [
    ...noise,
    {
      kind: "line",
      from: [0.5, 0],
      to: [0.5, 1],
      color: "#ffffff",
      width: 0.012,
    },
    { kind: "rect", at: [0.05, 0.86], size: [0.33, 0.11], fill: PLATE },
    { kind: "rect", at: [0.58, 0.86], size: [0.37, 0.11], fill: PLATE },
    label("ISO 100", [0.215, 0.94], { align: "center" }),
    label("ISO 3200", [0.765, 0.94], { align: "center" }),
  ];
}
