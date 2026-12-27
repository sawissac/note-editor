/** Puts a {@link Setup} into the scene: its lights and what stands around. */
import * as THREE from "three";

import { matte, rad, solid, sunLight } from "./core";
import type { Piece, Setup, Source } from "./light-setup";
import {
  backdrop,
  beam,
  dust,
  glow,
  motes,
  paint,
  seeded,
  type Vec,
} from "./set-air";

/** The one thing in the picture, on the floor in its middle. */
const RADIUS = 0.66;
/** Where all lights aim. */
const AIM: Vec = [0, RADIUS, 0];
const WALL_Z = -3;
/** The studio lamp in the picture, on the way its light really comes. */
const LAMP_AT: Vec = [-1.12, 1.5, 0.3];

const plain = (color: THREE.ColorRepresentation) =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false });

const pale = (color: number, part: number) =>
  new THREE.Color(color).lerp(new THREE.Color(0xffffff), part);

function place<T extends THREE.Object3D>(object: T, at: Vec): T {
  object.position.set(...at);
  return object;
}

/** Three's own light for `source`; only a few may throw shadows. */
function lightFrom(source: Source, shadow: boolean) {
  const { color, power, from, hard, shadowless, cone } = source;
  const away = new THREE.Vector3(...from).setLength(5);
  const at = away.add(new THREE.Vector3(...AIM)).toArray() as Vec;
  if (cone === undefined) {
    const sun = sunLight(color, power, at, AIM, 2.6);
    sun.castShadow = shadow && !shadowless;
    sun.shadow.radius = hard ? 1 : 5;
    return sun;
  }
  // Without decay its power counts like that of a sun.
  const lamp = new THREE.SpotLight(color, power, 0, rad(cone), 0.7, 0);
  lamp.position.set(...at);
  lamp.castShadow = shadow;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.01;
  lamp.shadow.radius = 5;
  lamp.add(lamp.target);
  lamp.target.position.set(...AIM).sub(lamp.position);
  return lamp;
}

type Ridge = { heights: number[]; z: number; color: number; foot: number };

/** Far land along the floor's end; `heights` run from left to right. */
function ridge({ heights, z, color, foot }: Ridge) {
  const geometry = new THREE.PlaneGeometry(7, 1, heights.length - 1, 1);
  const places = geometry.getAttribute("position");
  heights.forEach((height, i) => {
    places.setY(i, height);
    places.setY(i + heights.length, 0);
  });
  paint(geometry, (out, i) => out.set(i < heights.length ? color : foot));
  const material = plain(0xffffff);
  material.vertexColors = true;
  return place(new THREE.Mesh(geometry, material), [0, 0, z]);
}

/** A disc of sun with its glow. */
const sun = (at: Vec, radius: number, color: number, light: number) => [
  place(glow(light, radius * 7, 0.5, 2.2), at),
  motes([{ at: [at[0], at[1], at[2] + 0.01], radius, color }], true),
];

const PIECES: Record<Piece, (setup: Setup) => THREE.Object3D[]> = {
  /** A studio lamp where the key light comes from, with its cone. */
  lamp({ key, share }) {
    const lamp = place(new THREE.Group(), LAMP_AT);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.12, 0.3, 32),
      matte(0x3a404c),
    );
    body.rotation.x = Math.PI / 2;
    const bulb = place(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.165, 32),
        plain(pale(key.color, 0.5)),
      ),
      [0, 0, 0.151],
    );
    lamp.add(body, bulb);
    lamp.lookAt(0.1, 0.5, 1.2);
    const [x, y, z] = LAMP_AT;
    return [
      lamp,
      place(glow(key.color, 0.6, 0.55 * share), [x, y, z - 0.2]),
      // Level with the ball, so its outline cuts the cone cleanly.
      beam([x, y, 0], [0.25, 0.2, 0], [0.26, 1.25], key.color, 0.34 * share),
    ];
  },
  /** The glow of a lamp hidden behind the ball. */
  backlight({ others, share }) {
    const color = others[others.length - 1].color;
    return [
      // At the wall: any nearer, the floor would cut a line through it.
      place(glow(color, 2.5, 0.14 * share, 1.8), [0, 0.76, WALL_Z + 0.03]),
      place(glow(color, 1.6, 0.85 * share, 1.8), [0, 0.7, WALL_Z + 0.04]),
    ];
  },
  /** Slats between the key light and the scene, out of the picture. */
  blinds({ key, share }) {
    const slats = place(
      new THREE.Group(),
      new THREE.Vector3(...key.from)
        .setLength(3.4)
        .add(new THREE.Vector3(...AIM))
        .toArray() as Vec,
    );
    for (let i = -7; i <= 7; i++) {
      const slat = solid(new THREE.BoxGeometry(6, 0.13, 0.01), matte(0x111111));
      slat.position.y = i * 0.25;
      slats.add(slat);
    }
    slats.lookAt(...AIM);
    const stripes = Array.from({ length: 8 }, (_, i) =>
      beam(
        [-2.6, 2.5 - i * 0.26, WALL_Z + 0.02],
        [3.4, 1.7 - i * 0.26, WALL_Z + 0.02],
        [0.15, 0.15],
        pale(key.color, 0.3),
        0.62 * share,
      ),
    );
    return [slats, ...stripes];
  },
  neon({ key, others }) {
    const tubes: [number, number, number, number][] = [
      [-1.42, 1.5, 0.1, key.color],
      [-1.72, 1.15, 0.1, key.color],
      [1.42, 1.5, -0.1, others[0].color],
      [1.72, 1.15, -0.1, others[0].color],
    ];
    return tubes.flatMap(([x, length, tilt, color]) => {
      const at: Vec = [x, 0.3 + length / 2, -0.9];
      const tube = place(
        new THREE.Mesh(
          new THREE.CapsuleGeometry(0.04, length, 6, 12),
          plain(pale(color, 0.65)),
        ),
        at,
      );
      const halo = place(glow(color, 0.62, 0.9, 2), [x, at[1], at[2] - 0.05]);
      halo.scale.y = length * 1.15;
      tube.rotation.z = halo.rotation.z = tilt;
      return [tube, halo];
    });
  },
  rain() {
    const next = seeded(4);
    return Array.from({ length: 34 }, () => {
      const [x, y, z] = [next() * 3.6 - 1.8, next() * 1.6 + 0.4, next() - 0.4];
      const end: Vec = [x - 0.03, y - 0.22 - next() * 0.16, z];
      return beam([x, y, z], end, [0.018, 0.018], 0xc4d6ff, 0.6);
    });
  },
  "low-sun": () => sun([1.5, 0.72, WALL_Z + 0.02], 0.3, 0xfff3cf, 0xff9a38),
  hills: () => [
    ridge({
      heights: [0.75, 0.9, 0.7, 0.42, 0.3, 0.2, 0.22, 0.42, 0.6],
      z: WALL_Z + 0.1,
      color: 0xc26a36,
      foot: 0xd98a48,
    }),
  ],
  /** Two big white panels right over the ball. */
  softboxes: () =>
    [-0.78, 0.78].flatMap((x) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.46, 0.1),
        plain(0x4f6470),
      );
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.36),
        plain(0xffffff),
      );
      const box = place(new THREE.Group(), [x, 1.5, -0.3]);
      panel.position.z = 0.06;
      const halo = place(glow(0xffffff, 0.8, 0.2), [0, -0.3, 0.02]);
      halo.scale.set(1.2, 0.7, 1);
      box.add(frame, panel, halo);
      box.rotation.x = 0.5;
      return [box];
    }),
  "high-sun": () => sun([-1.35, 1.7, WALL_Z + 0.02], 0.26, 0xfffdf2, 0xb8b4a4),
  desert: () => [
    ridge({
      heights: [
        0.2, 0.24, 0.8, 0.82, 0.78, 0.2, 0.12, 0.1, 0.1, 0.12, 0.56, 0.6, 0.58,
        0.55, 0.16, 0.1,
      ],
      z: WALL_Z + 0.1,
      color: 0xd0561f,
      foot: 0xe98842,
    }),
  ],
};

/** Each ray's turn from the middle one, and how near it is: one is in front. */
const RAYS: readonly [number, number][] = [
  [-0.5, -1.3],
  [-0.2, -1],
  [0.1, 0.8],
  [0.4, -0.75],
];

/** Rays that leave the setup's source and fan out down to the floor. */
function rays({ color, strength, from }: Setup["haze"], share: number) {
  const [x, y] = from;
  const middle = Math.atan2(0.3 - y, -x);
  return RAYS.map(([turn, z], i) => {
    const angle = middle + turn;
    const [across, up] = [Math.cos(angle), Math.sin(angle)];
    const length = up < 0 ? Math.min(3.6, y / -up) : 3.6;
    return beam(
      [x, y, z],
      [x + across * length, y + up * length, z],
      [0.1, 0.8 + (i % 2) * 0.4],
      color,
      strength * share * (i % 2 ? 0.65 : 1),
    );
  });
}

function ballOf({ ball }: Setup) {
  const mesh = solid(
    new THREE.SphereGeometry(RADIUS, 64, 48),
    matte(ball, { roughness: 0.55 }),
  );
  return place(mesh, [0, RADIUS, 0]);
}

function floorOf({ floor, wet }: Setup) {
  const mesh = solid(
    new THREE.PlaneGeometry(14, 7),
    matte(
      floor,
      wet ? { roughness: 0.35, transparent: true, opacity: 0.55 } : {},
    ),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = WALL_Z + 3.5;
  mesh.castShadow = false;
  return mesh;
}

/** Everything of `setup`: the ball, what lights it and what is around it. */
export function rig(setup: Setup) {
  const group = new THREE.Group();
  const { wall, air, key, others, haze } = setup;
  const [top, bottom, spot] = [wall.top, wall.bottom, wall.glow].map(
    (color) => new THREE.Color(color),
  );
  const ball = ballOf(setup);
  const pieces = setup.pieces.flatMap((piece) => PIECES[piece](setup));
  group.add(
    backdrop([7, 2.6], [0, 1.3, WALL_Z], (out, x, y) => {
      const away = Math.hypot((x - wall.at[0]) * 2, y - wall.at[1]);
      out.lerpColors(bottom, top, y).lerp(spot, Math.max(0, 1 - away) ** 2);
    }),
    floorOf(setup),
    ball,
    ...pieces,
    new THREE.HemisphereLight(air.above, air.below, air.power),
    lightFrom(key, true),
    // Three shadows are enough for any mix.
    ...others.map((source, i) => lightFrom(source, i < 2)),
  );
  if (setup.wet) {
    const mirror = new THREE.Group();
    mirror.add(ball.clone(), ...pieces.map((piece) => piece.clone()));
    mirror.scale.y = -1;
    group.add(mirror);
  }
  if (haze.strength) group.add(...rays(haze, setup.share));
  if (setup.dust) {
    group.add(
      dust(setup.dust, [-1.6, 0.1, -0.8], [1.6, 1.8, 0.9], haze.color, {
        size: 0.009,
      }),
    );
  }
  return group;
}
