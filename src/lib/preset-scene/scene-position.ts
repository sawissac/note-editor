/**
 * Where the character is, told by a plain box: its front is colored, so the
 * way it faces reads at once, and it tips or bends into the picked pose.
 */
import * as THREE from "three";

import {
  COLORS,
  type Mark,
  matte,
  rad,
  type SceneBuilder,
  solid,
  studio,
} from "./core";
import {
  type Block,
  bodyGeometries,
  type BoxPose,
  LEANING_BACK,
  LYING_ON_SIDE,
  POSES,
  slabGeometry,
  WIDE,
} from "./position-boxes";
import { type Framing, frameSubject } from "./position-framing";

const BODY = 0xe9e6df;
/** What stands around it: darker than what it sits on, to stay behind it. */
const AROUND = 0x6f778c;
/** A little of its side shows, so that the box looks solid. */
const DEFAULT_TURN = 30;

const TURNS: Record<string, number> = {
  front: 0,
  "three-quarter": 45,
  profile: 90,
  "over-shoulder": 180,
  back: 180,
};

/** A column of the frame, from the left. */
type Third = 0 | 1 | 2;

type Place = Pick<Framing, "fill" | "at"> & {
  third?: Third;
  /** Gray boxes to compare its size with. */
  around?: { blocks: Block[]; /** From the middle, metres. */ reach: number };
};

/** Big ones on all sides of a character that is far away. */
const TOWERS = {
  reach: 9,
  blocks: [
    { at: [-3.6, 2.4, 2.4], size: [2.6, 4.8, 2] },
    { at: [3.9, 1.7, 3], size: [2.4, 3.4, 2] },
    { at: [-5.6, 1.6, -2.4], size: [3, 3.2, 1.8] },
    { at: [2.6, 3.1, -2.6], size: [2, 6.2, 1.6] },
    { at: [6, 2, -2.4], size: [2.8, 4, 1.8] },
    { at: [-1.7, 0.7, -2], size: [1.4, 1.4, 1.2] },
  ],
} satisfies Place["around"];
/** Small ones far behind a character that is close. */
const FAR_OFF = {
  reach: 4.6,
  blocks: [
    { at: [-2.1, 0.45, -3.6], size: [0.9, 0.9, 0.7] },
    { at: [-1.1, 0.25, -3], size: [0.5, 0.5, 0.5] },
    { at: [2.1, 0.65, -3.8], size: [0.8, 1.3, 0.7] },
  ],
} satisfies Place["around"];

const PLACES: Record<string, Place> = {
  center: { fill: [0.8, 0.8], at: [0.5, 0.47], third: 1 },
  left: { fill: [0.5, 0.8], at: [1 / 6, 0.47], third: 0 },
  right: { fill: [0.5, 0.8], at: [5 / 6, 0.47], third: 2 },
  foreground: { fill: [0.9, 1.35], around: FAR_OFF },
  background: { fill: [0.24, 0.21], at: [0.5, 0.64], around: TOWERS },
};
const ANYWHERE: Place = { fill: [0.84, 0.84] };

/** What `picks` names in `table`; the last one counts. */
function picked<T>(table: Record<string, T>, picks: readonly string[]) {
  const id = picks.findLast((pick) => Object.hasOwn(table, pick));
  return id === undefined ? undefined : table[id];
}

function createBlock({ at, size }: Block, material: THREE.Material) {
  const mesh = solid(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  return mesh;
}

function createCharacter(pose: BoxPose, front: THREE.ColorRepresentation) {
  const { deep, sideways = 0, props = [], trail = [], airborne } = pose;
  const character = new THREE.Group();
  const shape = bodyGeometries(pose);
  const box = [
    solid(shape.body, matte(BODY)),
    solid(shape.front, matte(front)),
  ];
  // It tips over its lower left edge, which stays on the ground.
  const tipped = new THREE.Group();
  tipped.rotation.z = -rad(sideways);
  for (const mesh of box) {
    if (sideways) mesh.position.x = -WIDE / 2;
    // The lamp throws a shadow far to the side; the one below tells the height.
    mesh.castShadow = !airborne;
    tipped.add(mesh);
  }
  character.add(tipped);
  const gray = matte(COLORS.prop);
  for (const prop of props) character.add(createBlock(prop, gray));
  trail.forEach((behind, i) => {
    const copy = new THREE.Mesh(
      slabGeometry(pose, -deep / 2, deep / 2),
      matte(BODY, { transparent: true, opacity: 0.4 - i * 0.12 }),
    );
    copy.position.z = -behind;
    character.add(copy);
  });
  if (airborne) {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE, deep),
      new THREE.MeshBasicMaterial({
        color: 0x10162a,
        transparent: true,
        opacity: 0.8,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    character.add(shadow);
  }
  return character;
}

/** The frame cut into thirds, the one with the character underlined. */
function thirdsMarks(third: Third): Mark[] {
  const line = (x: number): Mark => ({
    kind: "line",
    from: [x, 0],
    to: [x, 1],
    color: "rgba(255, 255, 255, 0.45)",
    width: 0.006,
  });
  return [
    line(1 / 3),
    line(2 / 3),
    {
      kind: "rect",
      at: [third / 3, 0.96],
      size: [1 / 3, 0.04],
      fill: "#f2b35e",
    },
  ];
}

/** The picked pose, in the version that shows from the picked side. */
function pickedPose(picks: readonly string[], turn: number | undefined) {
  const pose = picked(POSES, picks) ?? POSES.standing;
  if (turn === undefined) return pose;
  if (pose === POSES.leaning && turn === 90) return LEANING_BACK;
  if (pose === POSES.lying && turn !== 90) return LYING_ON_SIDE;
  return pose;
}

/**
 * The studio with its lamp on the side the character mostly faces, so that the
 * colored front is lit.
 */
function createStage(around: Place["around"], mirrored: boolean) {
  const scene = studio();
  const gray = matte(AROUND);
  for (const block of around?.blocks ?? []) scene.add(createBlock(block, gray));
  const lamp = scene.children.find(
    (child) => child instanceof THREE.DirectionalLight && child.castShadow,
  );
  if (lamp instanceof THREE.DirectionalLight) {
    const side = mirrored ? 0.5 : -0.5;
    lamp.position.x *= side;
    lamp.target.position.x *= side;
    if (around) {
      const view = lamp.shadow.camera;
      view.left = view.bottom = -around.reach;
      view.right = view.top = around.reach;
      view.updateProjectionMatrix();
      lamp.shadow.mapSize.set(2048, 2048);
      lamp.shadow.normalBias = 0.03;
      // Farther away, to stand clear of the tall ones.
      lamp.position.multiplyScalar(2.5);
      lamp.target.position.multiplyScalar(2.5);
    }
  }
  return scene;
}

export const positionScene: SceneBuilder = (picks) => {
  const turn = picked(TURNS, picks);
  const pose = pickedPose(picks, turn);
  const { third, around, ...framing } = picked(PLACES, picks) ?? ANYWHERE;
  // On the right it is mirrored, to face the open space as well.
  const mirrored = third === 2;
  const scene = createStage(around, mirrored);
  // From behind nothing of the front may show, not even its upper edge.
  const character = createCharacter(pose, turn === 180 ? BODY : COLORS.accent);
  character.rotation.y = rad(turn ?? pose.turn ?? DEFAULT_TURN);
  const stand = new THREE.Group().add(character);
  stand.scale.x = mirrored ? -1 : 1;
  scene.add(stand);
  return {
    scene,
    camera: frameSubject({
      subject: stand,
      above: around ? 6 : 13,
      fov: around ? 32 : 24,
      ...framing,
    }),
    marks: third === undefined ? undefined : thirdsMarks(third),
  };
};
