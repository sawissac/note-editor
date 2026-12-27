/**
 * The light of the lighting pictures, as data. Every option changes one
 * shared {@link Setup}, so any number of them still ends in one key light,
 * one backdrop and one range of brightness, "working as one setup".
 */
import * as THREE from "three";

import type { Vec } from "./set-air";

/** A light, by the way it comes from as seen from the main object. */
export type Source = {
  color: number;
  power: number;
  from: Vec;
  /** Crisp shadow edges, like a bare sun. */
  hard?: boolean;
  /** So soft that it throws no shadow at all. */
  shadowless?: boolean;
  /** Half the cone of a lamp, degrees; without it the light is a sun. */
  cone?: number;
};

/** Things that stand in the picture, most of them the light's own source. */
export type Piece =
  | "lamp"
  | "backlight"
  | "blinds"
  | "neon"
  | "rain"
  | "low-sun"
  | "hills"
  | "softboxes"
  | "high-sun"
  | "desert";

export type Setup = {
  /** Painted from bottom to top, with a glow around `at` (0–1). */
  wall: { top: number; bottom: number; glow: number; at: [number, number] };
  floor: number;
  /** A wet floor mirrors the ball. */
  wet?: boolean;
  ball: number;
  /** Light without a direction, from above and from below. */
  air: { above: number; below: number; power: number };
  key: Source;
  /** Second lights: neon from the other side, rims from behind. */
  others: Source[];
  pieces: Piece[];
  /** Light one can see in the air; it leaves from `from` in the picture. */
  haze: { color: number; strength: number; from: [number, number] };
  dust: number;
  /** The main color of the picture and the one that stands out from it. */
  pair: [number, number];
  /** How strong each light may be, 0–1: many together share one budget. */
  share: number;
};

type Mood = Setup & {
  /** The light it still adds while a later mood sets the stage. */
  accent: Source;
};

/** Neutral, so all color in a picture is the color of its light. */
const WHITE = 0xe9e6df;

/** 45° to the side, 45° up. */
const REMBRANDT: Vec = [-0.7, 1, 0.7];

const PLAIN: Setup = {
  wall: { top: 0x59637a, bottom: 0x717c95, glow: 0x8f9bb3, at: [0.5, 0.4] },
  floor: 0x8088a0,
  ball: WHITE,
  air: { above: 0xe8eeff, below: 0x6d6a70, power: 1.8 },
  key: { color: 0xfff3e4, power: 2.4, from: [-0.6, 1, 0.8] },
  others: [],
  pieces: [],
  haze: { color: 0xfff0d6, strength: 0, from: [-1.7, 2.3] },
  dust: 0,
  pair: [0x14808e, 0xff8a34],
  share: 1,
};

const MOODS: Record<string, Mood> = {
  noir: {
    ...PLAIN,
    wall: { top: 0x08090a, bottom: 0x1b1d20, glow: 0x3b3e43, at: [0.75, 0.4] },
    floor: 0x6a6c70,
    air: { above: 0x9aa2ad, below: 0x4a4d52, power: 0.16 },
    key: { color: 0xf6f8fb, power: 7, from: [-1, 0.8, 0.5], hard: true },
    pieces: ["blinds"],
    haze: { color: 0xc9d0da, strength: 0.15, from: [-1.8, 2.1] },
    pair: [0x6d737c, 0xf1f4f8],
    accent: { color: 0xe9eef6, power: 3, from: [-0.9, 0.6, -0.7] },
  },
  cyberpunk: {
    ...PLAIN,
    wall: { top: 0x070316, bottom: 0x2a0f4a, glow: 0x4a1f86, at: [0.5, 0.1] },
    floor: 0x0c0a1c,
    wet: true,
    air: { above: 0x4a3cff, below: 0x7a1fae, power: 0.35 },
    key: { color: 0xff1f98, power: 8, from: [-1, 0.45, 0.3], hard: true },
    others: [{ color: 0x12d8ff, power: 8, from: [1, 0.45, 0.25], hard: true }],
    pieces: ["neon", "rain"],
    pair: [0x12c8ee, 0xff2fa0],
    accent: { color: 0xff2fa0, power: 7, from: [-1, 0.3, -0.1] },
  },
  "golden-hour": {
    ...PLAIN,
    wall: { top: 0xa65a3c, bottom: 0xffb456, glow: 0xffdf96, at: [0.8, 0.25] },
    floor: 0xb9794a,
    air: { above: 0xffb880, below: 0x9a4a2a, power: 0.8 },
    key: { color: 0xffa040, power: 7, from: [1, 0.32, -0.3] },
    pieces: ["low-sun", "hills"],
    haze: { color: 0xffa648, strength: 0.36, from: [1.2, 0.8] },
    dust: 40,
    pair: [0xa8552a, 0xffd07a],
    accent: { color: 0xffa040, power: 6, from: [1, 0.3, -0.3] },
  },
  clinical: {
    ...PLAIN,
    wall: { top: 0x9dc0d0, bottom: 0xc4dce7, glow: 0xe4f3fa, at: [0.5, 0.7] },
    floor: 0xa9c6d4,
    air: { above: 0xffffff, below: 0xa3c0d0, power: 3 },
    key: { color: 0xf0f8ff, power: 1.5, from: [0, 1, 0.5], shadowless: true },
    pieces: ["softboxes"],
    pair: [0xb9d6e3, 0x2e9fc4],
    accent: { color: 0xeaf6ff, power: 3, from: [0, 1, -0.4] },
  },
  epic: {
    ...PLAIN,
    wall: { top: 0x066178, bottom: 0x7fd0cf, glow: 0xa8e6e0, at: [0.7, 0] },
    floor: 0xcf4e12,
    air: { above: 0x3fb8d0, below: 0xff8a3a, power: 0.7 },
    key: { color: 0xfff0d2, power: 8, from: [-0.45, 1.5, 0.25], hard: true },
    pieces: ["high-sun", "desert"],
    haze: { color: 0xfff2d0, strength: 0, from: [-1.3, 2.3] },
    pair: [0x14808e, 0xf07a2c],
    accent: { color: 0xff8a3a, power: 6, from: [0.9, 0.7, -0.7] },
  },
};

type Picked = { mood: boolean; key: boolean };

/** What a technique does to the setup the moods left it. */
type Technique = (setup: Setup, picked: Picked) => void;

/** Darkens the room: only a dark one makes shaped light visible. */
function darken(setup: Setup, to: number) {
  const { l } = new THREE.Color(setup.wall.bottom).getHSL({ h: 0, s: 0, l: 0 });
  if (l <= to) return;
  const dimmed = (color: number) =>
    new THREE.Color(color).multiplyScalar((to / l) ** 2).getHex();
  const { top, bottom, glow } = setup.wall;
  setup.wall.top = dimmed(top);
  setup.wall.bottom = dimmed(bottom);
  setup.wall.glow = dimmed(glow);
  setup.air.power = Math.min(setup.air.power, 0.7);
}

const TECHNIQUES: Record<string, Technique> = {
  rembrandt(setup, { mood }) {
    if (!mood) {
      setup.wall = {
        top: 0x100c0a,
        bottom: 0x2b211b,
        glow: 0x55402f,
        at: [0.8, 0.4],
      };
      setup.floor = 0x6b5a4c;
      setup.key.color = 0xffdfb4;
    }
    setup.key = {
      color: setup.key.color,
      power: 7,
      from: REMBRANDT,
      cone: mood ? undefined : 24,
    };
    setup.air.power = Math.min(setup.air.power, 0.3);
    setup.pieces.push("lamp");
    darken(setup, 0.4);
  },
  rim(setup, { mood, key }) {
    const color = mood ? (setup.others[0]?.color ?? setup.key.color) : 0xbfdcff;
    if (!mood && !key) {
      setup.wall = {
        top: 0x020308,
        bottom: 0x070b15,
        glow: 0x16243c,
        at: [0.5, 0.35],
      };
      setup.floor = 0x1f2632;
      setup.key.power = 0.05;
      setup.air.power = 0.05;
    }
    if (mood) setup.key.power *= 0.6;
    darken(setup, 0.3);
    setup.others.push(
      { color, power: 10, from: [-0.75, 0.5, -1] },
      { color, power: 10, from: [0.75, 0.5, -1] },
    );
    setup.pieces.push("backlight");
  },
  "color-harmony"(setup, { mood }) {
    const [main, accent] = setup.pair;
    if (!mood) {
      setup.wall = {
        top: 0x043039,
        bottom: 0x0f6472,
        glow: 0x2494a2,
        at: [0.72, 0.3],
      };
      setup.air.power = 1;
      setup.key.power = 4.5;
    }
    setup.floor = new THREE.Color(main).lerp(new THREE.Color(0), 0.2).getHex();
    setup.ball = accent;
    setup.air.above = new THREE.Color(main)
      .lerp(new THREE.Color(0xffffff), 0.4)
      .getHex();
  },
  atmosphere(setup, { mood, key }) {
    if (!mood && !key) {
      setup.wall = {
        top: 0x1b2733,
        bottom: 0x2f3f4e,
        glow: 0x5a7288,
        at: [0.15, 0.8],
      };
      setup.floor = 0x56616e;
      setup.key = { color: 0xffe9c4, power: 5, from: [-0.8, 1.1, 0.1] };
      setup.air.power = 0.5;
    }
    setup.haze.strength = Math.max(0.6, setup.haze.strength);
    setup.dust = Math.max(90, setup.dust * 2);
    darken(setup, 0.5);
  },
};

const has = <T>(table: Record<string, T>, id: string) =>
  Object.hasOwn(table, id);

/** The one setup of all `picks`: moods first, techniques on top of them. */
export function setupOf(picks: readonly string[]): Setup {
  const known = [...new Set(picks)].filter(
    (id) => has(MOODS, id) || has(TECHNIQUES, id),
  );
  const moods = known.filter((id) => has(MOODS, id));
  const techniques = known
    .filter((id) => has(TECHNIQUES, id))
    // Rembrandt decides where the key stands, so it goes before the rest.
    .sort((a, b) => Number(b === "rembrandt") - Number(a === "rembrandt"));
  const last = moods.pop();
  // Techniques change the setup in place; the tables above must not change.
  const setup: Setup = structuredClone(last ? MOODS[last] : PLAIN);
  for (const id of moods) setup.others.push({ ...MOODS[id].accent });
  const picked = {
    mood: last !== undefined,
    key: techniques.includes("rembrandt"),
  };
  for (const id of techniques) TECHNIQUES[id](setup, picked);
  setup.share = 1 / (1 + 0.45 * Math.max(0, known.length - 1));
  for (const source of setup.others) source.power *= setup.share;
  return setup;
}
