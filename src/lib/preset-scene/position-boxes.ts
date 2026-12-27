/**
 * The poses a plain box can tell, by option id. The character faces +Z with
 * its left at +X; sizes and heights above the ground are metres.
 */
import * as THREE from "three";

import { rad } from "./core";

export type Vec = readonly [number, number, number];

/** A point of the character's side view: forward, and up. */
type Point = readonly [forward: number, up: number];

export type Block = { at: Vec; size: Vec };

export type BoxPose = {
  /** The middle line of the box from the feet to the head; it bends in between. */
  line: readonly Point[];
  deep: number;
  /** Cut off level with the ground instead of square. */
  footed?: boolean;
  /** Tipped over the edge at its left, degrees. */
  sideways?: number;
  /** Gray boxes it sits on or leans against. */
  props?: Block[];
  /** Pale copies this far behind it: where it was a moment ago. */
  trail?: number[];
  /** In the air: its shadow is drawn straight below it. */
  airborne?: boolean;
  /** The turn that reads best when no facing is picked, degrees. */
  turn?: number;
};

export const WIDE = 0.5;
const HIGH = 1.7;
const DEEP = 0.3;
/** Thinner where it bends, or the bends would close up. */
const BENT = 0.22;
/** How thick the colored front is: seen from the side, it is a stripe. */
const FRONT = 0.045;

const SEAT = 0.46;
const LEAN = 14;
const WALL = { high: 1.95, deep: 0.3, wide: 0.95 };

/** A straight box tipped forward over its front edge, or backward over the back one. */
function tipped(degrees: number): Point[] {
  const [s, c] = [Math.sin(rad(degrees)), Math.cos(rad(degrees))];
  const half = (Math.sign(degrees) * DEEP) / 2;
  // The edge it stands on stays at the origin.
  const foot: Point = [-half * c, half * s];
  return [foot, [foot[0] + HIGH * s, foot[1] + HIGH * c]];
}

const UPRIGHT = tipped(0);

export const POSES: Record<string, BoxPose> = {
  standing: { line: UPRIGHT, deep: DEEP },
  leaning: {
    line: UPRIGHT,
    deep: DEEP,
    sideways: LEAN,
    turn: 18,
    props: [
      {
        // Its face is where the tipped top edge ends.
        at: [HIGH * Math.sin(rad(LEAN)) + WALL.deep / 2, WALL.high / 2, 0],
        size: [WALL.deep, WALL.high, WALL.wide],
      },
    ],
  },
  sitting: {
    line: [
      [0.5, 0],
      [0.5, SEAT + BENT / 2],
      [0, SEAT + BENT / 2],
      [0, 1.42],
    ],
    deep: BENT,
    turn: 52,
    props: [{ at: [0, SEAT / 2, 0.02], size: [0.8, SEAT, 0.66] }],
  },
  "cross-legged": {
    line: [
      [0.8, BENT / 2],
      [0, BENT / 2],
      [0, 1.05],
    ],
    deep: BENT,
    turn: 52,
  },
  kneeling: {
    line: [
      [-0.62, BENT / 2],
      [0, BENT / 2],
      [0, 1.25],
    ],
    deep: BENT,
    turn: 56,
  },
  crouching: {
    line: [
      [0.12, 0],
      [0.24, 0.38],
      [-0.2, 0.42],
      [0.06, 0.98],
    ],
    deep: 0.2,
    footed: true,
    turn: 62,
  },
  lying: {
    line: [
      [HIGH / 2, DEEP / 2],
      [-HIGH / 2, DEEP / 2],
    ],
    deep: DEEP,
    turn: 62,
  },
  walking: { line: tipped(9), deep: DEEP, trail: [0.55], turn: 60 },
  running: {
    line: tipped(27),
    deep: DEEP,
    trail: [0.55, 1.1, 1.65],
    turn: 66,
  },
  jumping: {
    line: UPRIGHT.map(([forward, up]) => [forward, up + 0.55]),
    deep: DEEP,
    airborne: true,
  },
};

/** On the long edge, the front sideways: lying seen from its front or back. */
export const LYING_ON_SIDE: BoxPose = {
  line: UPRIGHT,
  deep: DEEP,
  sideways: 90,
};

/** With the back to the wall: a lean to the side would not show in profile. */
export const LEANING_BACK: BoxPose = {
  line: tipped(-LEAN),
  deep: DEEP,
  props: [
    {
      at: [0, WALL.high / 2, -HIGH * Math.sin(rad(LEAN)) - WALL.deep / 2],
      size: [WALL.wide, WALL.high, WALL.deep],
    },
  ],
};

/** The line moved `off` toward the front, its bends kept sharp. */
function besideLine({ line, footed }: BoxPose, off: number) {
  const points = line.map((point) => new THREE.Vector2(...point));
  const fronts = points.slice(1).map((point, i) => {
    const along = point.clone().sub(points[i]).normalize();
    return new THREE.Vector2(along.y, -along.x);
  });
  return points.map((point, i) => {
    const [before, after] = [
      fronts[i - 1] ?? fronts[i],
      fronts[i] ?? fronts[i - 1],
    ];
    if (footed && i === 0) return point.clone().setX(point.x + off / after.x);
    const corner = before.clone().add(after);
    return point.clone().addScaledVector(corner, off / (1 + before.dot(after)));
  });
}

/** A slab of the character, from `back` to `front` of its middle line. */
export function slabGeometry(pose: BoxPose, back: number, front: number) {
  const outline = [
    ...besideLine(pose, front),
    ...besideLine(pose, back).reverse(),
  ];
  return new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: WIDE,
    bevelEnabled: false,
  })
    .rotateY(-Math.PI / 2)
    .translate(WIDE / 2, 0, 0);
}

/** The character's body, and the colored layer that is its front. */
export function bodyGeometries(pose: BoxPose) {
  const half = pose.deep / 2;
  return {
    body: slabGeometry(pose, -half, half - FRONT),
    front: slabGeometry(pose, half - FRONT, half),
  };
}
