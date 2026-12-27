/**
 * The place of the camera pictures: plain cylinders on a plain floor, near
 * and far, so that all one sees is what the lens and the shutter do to them.
 */
import * as THREE from "three";

import { matte, solid } from "./core";
import { glow, seeded } from "./set-air";

export const HERO = { radius: 0.3, height: 0.95, color: 0xf47a28 };

/** A cylinder standing on its own origin. */
export function cylinder(
  radius: number,
  height: number,
  material: THREE.Material,
) {
  const geometry = new THREE.CylinderGeometry(radius, radius, height, 40);
  geometry.translate(0, height / 2, 0);
  return solid(geometry, material);
}

export const hero = () =>
  cylinder(HERO.radius, HERO.height, matte(HERO.color, { roughness: 0.5 }));

const MUTED = [0x7d9bb0, 0xd9c4a0, 0x9db39a, 0xc79f94, 0x8f92b5, 0xc9ced2];
const GLOWING = 0xffb45a;

/** Rows from near to far: how deep, how far apart and how tall. */
const ROWS = [
  { z: -1.9, gap: 1.35, tall: [0.6, 1.5] },
  { z: -3.6, gap: 1.6, tall: [1, 2.4] },
  { z: -6.2, gap: 1.9, tall: [1.6, 3.6] },
  { z: -10, gap: 2.4, tall: [2.4, 5.5] },
];

/** Tall ones beside the camera; only a wide lens gets them in. */
const NEAR: readonly [number, number, number][] = [
  [-2.9, 2.6, 1.9],
  [3.1, 2.1, 2.6],
];

/** The cylinders around the hero; `apart` leaves out the row next to it. */
export function crowd(night: boolean, apart = false) {
  const group = new THREE.Group();
  const next = seeded(8);
  const materials = MUTED.map((color) => matte(color));
  const lit = new THREE.MeshBasicMaterial({
    color: GLOWING,
    toneMapped: false,
  });
  let count = 0;
  const put = (x: number, z: number, height: number, bright: boolean) => {
    const radius = 0.24 + next() * 0.16;
    const material = bright ? lit : materials[count++ % materials.length];
    const mesh = cylinder(radius, height, material);
    mesh.position.set(x, 0, z);
    group.add(mesh);
    if (!bright) return;
    const halo = glow(0xff7a24, 0.85, 0.16, 2);
    halo.scale.y = 0.6 + height * 0.45;
    halo.position.set(x, height / 2, z + radius);
    group.add(halo);
  };
  for (const [x, z, height] of NEAR) put(x, z, height, false);
  for (const [row, { z, gap, tall }] of ROWS.entries()) {
    if (apart && row === 0) continue;
    const half = Math.round((5 - z * 0.9) / gap);
    for (let i = -half; i <= half; i++) {
      const x = (i + (row % 2 ? 0.5 : 0.1)) * gap + (next() - 0.5) * 0.5;
      const height = tall[0] + (tall[1] - tall[0]) * next();
      put(x, z - next() * 0.8, height, night && (i + row * 2 + 9) % 3 === 0);
    }
  }
  return group;
}
