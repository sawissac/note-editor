/**
 * What the preset scenes share: the picture a scene describes
 * ({@link Shot}), its colors, and the studio.
 *
 * A scene is plain three.js data. Nothing in this folder but `renderer.ts`
 * touches the DOM, so a scene can be built and checked without a browser.
 * Units are metres, angles are degrees, and Y is up.
 */
import * as THREE from "three";

/** Something flat drawn over the finished picture; 0–1, from the top left. */
export type Mark =
  | {
      kind: "line";
      from: [number, number];
      to: [number, number];
      color: string;
      /** Thickness, as a part of the picture's height. */
      width?: number;
      dashed?: boolean;
    }
  | {
      kind: "rect";
      at: [number, number];
      size: [number, number];
      /** Filled with it; outlined with `stroke`. */
      fill?: string;
      stroke?: string;
      width?: number;
    }
  | {
      kind: "text";
      at: [number, number];
      text: string;
      color: string;
      /** Letter height, as a part of the picture's height. */
      size: number;
      align?: "left" | "center" | "right";
    };

/** One picture: what is in it, and how it is taken. */
export type Shot = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Blurs what is off the focus distance (metres); `aperture` is the lens radius, metres. */
  lens?: { aperture: number; focus: number };
  /** Moves the scene to time 0–1 of the exposure: what moves is smeared. */
  motion?: (time: number) => void;
  /** Brightness of the whole picture; 1 when missing. */
  exposure?: number;
  /** Film grain, 0–1. */
  grain?: number;
  /** Darkened corners, 0–1. */
  vignette?: number;
  /** Drawn on top, in order. */
  marks?: Mark[];
  /** The picture's own shape (width over height), when it is not the frame's. */
  ratio?: number;
};

/** Builds the one picture of a node's picked options, in the order picked. */
export type SceneBuilder = (picks: readonly string[]) => Shot;

export const COLORS = {
  /** Studio wall and floor. */
  wall: 0x4a5368,
  floor: 0x3d4558,
  /** Things the character sits on or leans on. */
  prop: 0x8b93a7,
  /** The character's front. */
  accent: 0xf2b35e,
} as const;

/** A lit, matte surface: the look of everything unless a scene says otherwise. */
export function matte(
  color: THREE.ColorRepresentation,
  more: THREE.MeshStandardMaterialParameters = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    metalness: 0,
    ...more,
  });
}

/** A mesh that casts and takes shadows. */
export function solid(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export const rad = THREE.MathUtils.degToRad;

/** A camera `fov` degrees high at `from`, looking at `to`. */
export function shootFrom(
  from: [number, number, number],
  to: [number, number, number],
  fov = 30,
) {
  const camera = new THREE.PerspectiveCamera(fov, 4 / 3, 0.05, 200);
  camera.position.set(...from);
  camera.lookAt(...to);
  return camera;
}

/** A shadow-casting sun or lamp far away; `reach` is half the lit area, metres. */
export function sunLight(
  color: THREE.ColorRepresentation,
  intensity: number,
  from: [number, number, number],
  to: [number, number, number] = [0, 1, 0],
  reach = 2.5,
) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...from);
  light.target.position.set(...to);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.01;
  light.shadow.radius = 4;
  const view = light.shadow.camera;
  view.left = view.bottom = -reach;
  view.right = view.top = reach;
  view.near = 0.1;
  view.far = 40;
  view.updateProjectionMatrix();
  // The target only counts once it is in the scene with its light.
  light.add(light.target);
  light.target.position.sub(light.position);
  return light;
}

/**
 * A neutral studio: a wall, a floor and soft light from the front left, so
 * that a pose reads at once.
 */
export function studio() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.wall);
  const floor = solid(new THREE.CircleGeometry(12, 48), matte(COLORS.floor));
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const wall = solid(new THREE.PlaneGeometry(30, 14), matte(COLORS.wall));
  wall.position.set(0, 7, -5);
  wall.castShadow = false;
  scene.add(floor, wall);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x5a5048, 1.6));
  scene.add(sunLight(0xfff1de, 3.2, [-2.6, 4.2, 4.4]));
  const fill = new THREE.DirectionalLight(0xbcd0ff, 0.7);
  fill.position.set(4, 2, 2);
  scene.add(fill);
  return scene;
}
