/**
 * Cinematic Camera: an orange cylinder among others, taken with what is
 * picked. The first shot sets the lens and the place, other shots add their
 * light and blur, and the rules add their own cylinders or guides on top.
 */
import * as THREE from "three";

import { frames, isoSplit, shutterTime, thirds } from "./camera-marks";
import {
  type Mark,
  matte,
  rad,
  type SceneBuilder,
  shootFrom,
  solid,
  sunLight,
} from "./core";
import { beam, glow, paint, type Vec } from "./set-air";
import { crowd, cylinder, hero, HERO } from "./set-cylinders";

type View = {
  from: Vec;
  to: Vec;
  /** Height of the picture's angle; a long lens has a small one. */
  fov: number;
  /** Lens radius, metres: the bigger, the softer the far things. */
  aperture: number;
};

const MEDIUM: View = {
  from: [0, 1.15, 4.8],
  to: [0, 0.62, 0],
  fov: 28,
  aperture: 0,
};

/** Turned to the right, where the row of cylinders runs off. */
const ROW: View = { ...MEDIUM, to: [0.85, 0.55, 0] };

const SHOTS: Record<string, View> = {
  portrait: { from: [0, 0.78, 4.4], to: [0, 0.52, 0], fov: 16, aperture: 0.13 },
  wide: { from: [0, 1.1, 6.4], to: [0, 1.75, 0], fov: 58, aperture: 0 },
  "low-light": { from: [0, 1.1, 5], to: [0, 0.8, 0], fov: 32, aperture: 0 },
  action: { from: [0, 0.95, 4.4], to: [-0.1, 0.55, 0], fov: 24, aperture: 0 },
  dreamy: { from: [0, 1, 4.4], to: [0, 0.6, 0], fov: 23, aperture: 0.08 },
};

type Place = {
  sky: { top: number; bottom: number };
  ground: number;
  air: { above: number; below: number; power: number };
  sun: { color: number; power: number; from: Vec };
  /** What far things fade into, and from where to where, metres. */
  mist: { color: number; near: number; far: number };
};

const DAY: Place = {
  sky: { top: 0x5f9fc4, bottom: 0xdde8ea },
  ground: 0xb9c2c6,
  air: { above: 0xe2eeff, below: 0x8f8f96, power: 1.6 },
  sun: { color: 0xfff0d6, power: 3.2, from: [-3, 5, 4] },
  mist: { color: 0xdde8ea, near: 9, far: 34 },
};

const NIGHT: Place = {
  sky: { top: 0x04071a, bottom: 0x1d2654 },
  ground: 0x4a5372,
  air: { above: 0x5c74c8, below: 0x1c2140, power: 0.6 },
  sun: { color: 0x8ea6ff, power: 0.6, from: [-3, 5, 2] },
  mist: { color: 0x1d2654, near: 8, far: 26 },
};

/** Dark enough behind the hero to lift it off the blur. */
const EVENING: Place = {
  sky: { top: 0x24414f, bottom: 0x5d7f86 },
  ground: 0x71868c,
  air: { above: 0xc4dcea, below: 0x5a5a60, power: 1.1 },
  sun: { color: 0xffe2b8, power: 3.6, from: [-3, 4, 4] },
  mist: { color: 0x3b5a66, near: 5, far: 13 },
};

const PASTEL: Place = {
  sky: { top: 0x9285c9, bottom: 0xd9a0b8 },
  ground: 0xb98fa6,
  air: { above: 0xe6d4ff, below: 0xffb9a8, power: 1.4 },
  sun: { color: 0xffdcc4, power: 1.8, from: [3, 3.5, 2] },
  mist: { color: 0xd9a0b8, near: 4.2, far: 10 },
};

const HAZY_NIGHT: Place = {
  ...NIGHT,
  mist: { color: 0x43356e, near: 4, far: 14 },
};

/** The place's sky, ground and light. */
function stage(place: Place, eye: THREE.Vector3, night: boolean) {
  const { sky, ground, air, sun } = place;
  const [top, bottom] = [new THREE.Color(sky.top), new THREE.Color(sky.bottom)];
  // Round about the camera, so the horizon is level wherever it looks.
  const dome = new THREE.Mesh(
    paint(new THREE.SphereGeometry(90, 32, 48), (out, _, { y }) =>
      out.lerpColors(bottom, top, THREE.MathUtils.clamp(y / 45, 0, 1)),
    ),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      fog: false,
      side: THREE.BackSide,
    }),
  );
  dome.position.copy(eye);
  const floor = solid(new THREE.CircleGeometry(85, 48), matte(ground));
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const things: THREE.Object3D[] = [
    dome,
    floor,
    new THREE.HemisphereLight(air.above, air.below, air.power),
    sunLight(sun.color, sun.power, sun.from, [0, 0.5, -0.5], 6),
  ];
  if (night) {
    // A lamp behind the camera, so the hero is not lost in the dark.
    const lamp = new THREE.SpotLight(0xffcf8c, 5.5, 0, rad(17), 0.9, 0);
    lamp.position.set(-2.4, 3.2, 3.4);
    lamp.add(lamp.target);
    lamp.target.position.set(0, 0.45, 0).sub(lamp.position);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.0005;
    things.push(lamp);
  }
  return things;
}

/** Soft light spilling around the hero and a little over it. */
function diffusion(height: number) {
  const halo = glow(0xffe9dc, height * 0.5, 0.1, 1.5);
  halo.position.set(0, HERO.height * 0.85, -0.5);
  const veil = glow(0xffc9b0, height * 0.42, 0.03, 1.4);
  veil.position.set(0, HERO.height * 0.85, HERO.radius + 0.05);
  return [halo, veil];
}

/** Streaks of air behind a hero that rushes to the right. */
const speedLines = () =>
  [0.82, 0.6, 0.38, 0.16].map((y, i) =>
    beam(
      [-0.2, y, 0],
      [-0.95 - (i % 2) * 0.25, y, 0],
      [0.06, 0.03],
      0xfff4e4,
      0.6,
    ),
  );

/** Low cylinders from the picture's lower left corner up to the hero. */
function leadingLine(camera: THREE.PerspectiveCamera) {
  const corner = new THREE.Vector3(-0.86, -0.92, 0.5)
    .unproject(camera)
    .sub(camera.position);
  const start = corner
    .multiplyScalar(-camera.position.y / corner.y)
    .add(camera.position);
  const material = matte(0xfff0d2);
  const count = 5;
  return Array.from({ length: count }, (_, i) => {
    const post = cylinder(0.11, 0.16, material);
    post.position.copy(start).multiplyScalar(1 - i / (count + 0.7));
    return post;
  });
}

/** Night wins, then haze: a place cannot be bright and dark at once. */
function placeOf(shots: readonly string[]): Place {
  const dreamy = shots.includes("dreamy");
  if (shots.includes("low-light")) {
    return dreamy ? HAZY_NIGHT : NIGHT;
  }
  if (dreamy) return PASTEL;
  return shots[0] === "portrait" ? EVENING : DAY;
}

export const cameraScene: SceneBuilder = (picks) => {
  const has = (id: string) => picks.includes(id);
  const shots = picks.filter((id) => Object.hasOwn(SHOTS, id));
  const view = SHOTS[shots[0]] ?? (has("aperture") ? ROW : MEDIUM);
  const camera = shootFrom(view.from, view.to, view.fov);
  const middle = new THREE.Vector3(0, HERO.height / 2, 0);
  const focus = camera.position.distanceTo(middle) - HERO.radius * 0.7;
  /** How much of the place the picture shows at the hero, metres. */
  const height = 2 * focus * Math.tan(rad(view.fov / 2));

  const place = placeOf(shots);
  const night = has("low-light");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(place.sky.bottom);
  scene.fog = new THREE.Fog(place.mist.color, place.mist.near, place.mist.far);
  // A rule with cylinders of its own needs the space right behind the hero.
  const others = crowd(night, has("aperture") || has("shutter"));
  const main = hero();
  scene.add(...stage(place, camera.position, night), others, main);
  const marks: Mark[] = [];
  const moves: ((time: number) => void)[] = [];
  let aperture = Math.max(
    view.aperture,
    ...shots.slice(1).map((id) => SHOTS[id].aperture * 0.6),
  );

  if (has("dreamy")) scene.add(...diffusion(height));
  if (has("action")) {
    scene.add(...speedLines());
    moves.push((time) => others.position.setX((0.5 - time) * 1.4));
  }
  if (has("shutter")) {
    // It tips over beside the hero: its foot stays sharp, its top is smeared.
    const size = height / 2.4;
    const falling = cylinder(
      HERO.radius * size,
      HERO.height * 1.35 * size,
      matte(0x1f8fb4, { roughness: 0.5 }),
    );
    falling.position.set(-height * 0.3, 0, 0.1);
    scene.add(falling);
    moves.push((time) => {
      falling.rotation.z = rad(6 + time * 30);
    });
  }
  if (has("aperture")) {
    aperture = Math.max(aperture, 0.13);
    for (let i = 1; i <= 5; i++) {
      const next = hero();
      next.position.set(i * 0.84, 0, -i * 1.15);
      scene.add(next);
    }
  }
  if (has("composition")) {
    // Turned so that the hero stands where two of the lines cross: its top
    // at the upper one, or all of a small hero at the lower one.
    const small = HERO.height < height * 0.3;
    const y = small ? middle.y + height / 6 : HERO.height * 0.8 - height / 6;
    camera.lookAt((-height * 4) / 3 / 6, y, 0);
    camera.updateMatrixWorld();
    scene.add(...leadingLine(camera));
    marks.push(...thirds());
  }
  if (has("shutter")) marks.push(...shutterTime());
  if (has("iso")) marks.push(...isoSplit());
  if (has("aspect")) marks.push(...frames());

  return {
    scene,
    camera,
    lens: aperture ? { aperture, focus } : undefined,
    motion: moves.length
      ? (time) => moves.forEach((move) => move(time))
      : undefined,
    grain: night ? 0.14 : 0,
    vignette: night ? 0.35 : 0.15,
    marks: marks.length ? marks : undefined,
  };
};
