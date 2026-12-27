/**
 * The picture of each preset set that a simple object can tell: a box for
 * where and how a character stands, a ball for light, a cylinder for the
 * camera.
 */
import type { PresetKind } from "@/lib/prompt-presets";

import type { SceneBuilder } from "./core";
import { cameraScene } from "./scene-camera";
import { lightingScene } from "./scene-lighting";
import { positionScene } from "./scene-position";

export const SCENES: Partial<Record<PresetKind, SceneBuilder>> = {
  position: positionScene,
  lighting: lightingScene,
  camera: cameraScene,
};
