/**
 * Lighting & Color: one plain ball, really lit by what is picked. The
 * light's source is in the picture too, so one sees where it comes from.
 */
import * as THREE from "three";

import { type SceneBuilder, shootFrom } from "./core";
import { rig } from "./light-rig";
import { setupOf } from "./light-setup";

export const lightingScene: SceneBuilder = (picks) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(rig(setupOf(picks)));
  return {
    scene,
    camera: shootFrom([0, 1.3, 5.2], [0, 0.72, 0], 24),
    vignette: 0.25,
  };
};
