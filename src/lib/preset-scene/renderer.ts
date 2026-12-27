/**
 * Draws preset scenes into 2D canvases.
 *
 * One WebGL renderer serves every node and dropdown: browsers allow only a
 * handful of WebGL contexts per page, and a board can hold more nodes than
 * that. A picture is still: it is rendered once per change of picks and
 * copied over, so an idle board costs nothing.
 *
 * Lens and motion blur are the average of several renders, each with the
 * camera or the scene moved a little, like light gathering on film. They are
 * spread over as many frames as they need, so the board never stops for one.
 */
import * as THREE from "three";

import type { PresetKind } from "@/lib/prompt-presets";

import type { Mark, Shot } from "./core";
import { SCENES } from "./index";

/** Renders averaged into a blurred picture; thumbnails get by with fewer. */
const SAMPLES = 28;
const THUMB_SAMPLES = 10;
/** Turns successive samples so that they fill the lens evenly, radians. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Drawing stops for this frame after so long, ms. */
const FRAME_BUDGET = 8;
/** Node pictures kept for when they are needed again, about 1 MB each. */
const KEPT_PICTURES = 20;

let shared: THREE.WebGLRenderer | null = null;

function renderer() {
  if (shared && !shared.getContext().isContextLost()) return shared;
  shared?.dispose();
  shared = new THREE.WebGLRenderer({ antialias: true });
  shared.setPixelRatio(1);
  shared.shadowMap.enabled = true;
  shared.shadowMap.type = THREE.PCFShadowMap;
  shared.toneMapping = THREE.ACESFilmicToneMapping;
  return shared;
}

/**
 * Frees what the shot holds on the graphics card. Its materials are left to
 * the garbage collector on purpose: disposing them would throw away the
 * compiled shaders that the next picture needs again.
 */
function release(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Light) object.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if ("geometry" in object)
      (object.geometry as THREE.BufferGeometry).dispose();
  });
}

/** Moves the camera across the lens, still aimed at the focus distance. */
function aimThroughLens(
  camera: THREE.Camera,
  home: { position: THREE.Vector3; quaternion: THREE.Quaternion },
  lens: NonNullable<Shot["lens"]>,
  sample: number,
  samples: number,
) {
  const angle = sample * GOLDEN_ANGLE;
  const radius = lens.aperture * Math.sqrt((sample + 0.5) / samples);
  const sharp = new THREE.Vector3(0, 0, -lens.focus)
    .applyQuaternion(home.quaternion)
    .add(home.position);
  camera.position
    .set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
    .applyQuaternion(home.quaternion)
    .add(home.position);
  camera.lookAt(sharp);
}

function drawMark(
  ctx: CanvasRenderingContext2D,
  mark: Mark,
  width: number,
  height: number,
) {
  if (mark.kind === "text") {
    ctx.fillStyle = mark.color;
    ctx.font = `600 ${mark.size * height}px system-ui, sans-serif`;
    ctx.textAlign = mark.align ?? "left";
    ctx.fillText(mark.text, mark.at[0] * width, mark.at[1] * height);
    return;
  }
  ctx.lineWidth = Math.max(1, (mark.width ?? 0.004) * height);
  if (mark.kind === "line") {
    ctx.strokeStyle = mark.color;
    ctx.setLineDash(mark.dashed ? [height * 0.02, height * 0.015] : []);
    ctx.beginPath();
    ctx.moveTo(mark.from[0] * width, mark.from[1] * height);
    ctx.lineTo(mark.to[0] * width, mark.to[1] * height);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const x = mark.at[0] * width;
  const y = mark.at[1] * height;
  const w = mark.size[0] * width;
  const h = mark.size[1] * height;
  if (mark.fill) {
    ctx.fillStyle = mark.fill;
    ctx.fillRect(x, y, w, h);
  }
  if (mark.stroke) {
    ctx.strokeStyle = mark.stroke;
    ctx.strokeRect(x, y, w, h);
  }
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  strength: number,
  width: number,
  height: number,
) {
  const shade = ctx.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, Math.SQRT1_2);
  for (const at of [0, 0.25, 0.5, 0.75, 1]) {
    shade.addColorStop(at, `rgb(0 0 0 / ${strength * at * at})`);
  }
  ctx.save();
  ctx.scale(width, height);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}

function drawGrain(
  ctx: CanvasRenderingContext2D,
  strength: number,
  width: number,
  height: number,
) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const paint = tile.getContext("2d");
  if (!paint) return;
  const noise = paint.createImageData(128, 128);
  for (let i = 0; i < noise.data.length; i += 4) {
    const bright = Math.random() > 0.5 ? 255 : 0;
    noise.data.fill(bright, i, i + 3);
    noise.data[i + 3] = Math.random() * strength * 80;
  }
  paint.putImageData(noise, 0, 0);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Renders the shot and draws it into `target`, fitted to its own shape: one
 * render per step, done once the generator is.
 */
function* draw(
  target: HTMLCanvasElement,
  shot: Shot,
  samples: number,
): Generator<void, void> {
  const ctx = target.getContext("2d");
  if (!ctx) return;
  const ratio = shot.ratio ?? target.width / target.height;
  const width = Math.round(Math.min(target.width, target.height * ratio));
  const height = Math.round(width / ratio);
  const gl = renderer();
  const size = gl.getSize(new THREE.Vector2());
  // Setting a size makes a new drawing buffer, even when it is the same.
  if (size.x !== width || size.y !== height) gl.setSize(width, height, false);
  gl.toneMappingExposure = shot.exposure ?? 1;
  const { scene, camera, lens, motion } = shot;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const home = {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
  };

  ctx.clearRect(0, 0, target.width, target.height);
  ctx.save();
  ctx.translate((target.width - width) / 2, (target.height - height) / 2);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  const count = lens || motion ? samples : 1;
  // Shadows stay as they are while only the camera moves.
  gl.shadowMap.autoUpdate = Boolean(motion);
  gl.shadowMap.needsUpdate = true;
  for (let i = 0; i < count; i++) {
    motion?.((i + 0.5) / count);
    if (lens) aimThroughLens(camera, home, lens, i, count);
    gl.render(scene, camera);
    // A running average: the nth render counts for 1/n.
    ctx.globalAlpha = 1 / (i + 1);
    ctx.drawImage(gl.domElement, 0, 0);
    if (i + 1 < count) yield;
  }
  ctx.globalAlpha = 1;
  if (shot.vignette) drawVignette(ctx, shot.vignette, width, height);
  if (shot.grain) drawGrain(ctx, shot.grain, width, height);
  for (const mark of shot.marks ?? []) drawMark(ctx, mark, width, height);
  ctx.restore();
}

// ── the queue ───────────────────────────────────────────────────────
type Job = () => Generator<void, void>;
const urgent = new Set<Job>();
const later = new Set<Job>();
/** The picture being drawn: one at a time, since they share the renderer. */
let running: { job: Job; steps: Generator<void, void> } | null = null;
let scheduled = false;

/** Takes the next picture off the queue. */
function next() {
  for (const jobs of [urgent, later]) {
    for (const job of jobs) {
      jobs.delete(job);
      return { job, steps: job() };
    }
  }
  return null;
}

function work() {
  scheduled = false;
  const start = performance.now();
  while (performance.now() - start < FRAME_BUDGET) {
    running ??= next();
    if (!running) return;
    if (running.steps.next().done) running = null;
  }
  schedule();
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(work);
}

/** Thumbnails drawn so far: a dropdown shows them at once when it reopens. */
const thumbs = new Map<string, HTMLCanvasElement>();
/** The last node pictures: undo, a copied node, a board opened again. */
const pictures = new Map<string, HTMLCanvasElement>();

function show(picture: HTMLCanvasElement, target: HTMLCanvasElement) {
  const ctx = target.getContext("2d");
  ctx?.clearRect(0, 0, target.width, target.height);
  ctx?.drawImage(picture, 0, 0);
}

/**
 * Draws the picture of `picks` into `target`: at once when it was drawn
 * before, else within the next frames, node pictures before thumbnails. What
 * `target` shows stays until the new picture is finished. Returns a function
 * that calls it off.
 *
 * @param onDone - Told whether it worked; it does not without WebGL.
 */
export function queueScene(
  target: HTMLCanvasElement,
  kind: PresetKind,
  picks: readonly string[],
  thumb: boolean,
  onDone: (drawn: boolean) => void,
) {
  const key = `${kind} ${picks.join()} ${target.width}`;
  const kept = thumb ? thumbs : pictures;
  const known = kept.get(key);
  if (known) {
    // Back to the end of the line: the ones not used for long go first.
    kept.delete(key);
    kept.set(key, known);
    show(known, target);
    onDone(true);
    return () => {};
  }

  const job: Job = function* () {
    try {
      const shot = SCENES[kind]?.(picks);
      if (!shot) return onDone(false);
      const picture = document.createElement("canvas");
      picture.width = target.width;
      picture.height = target.height;
      try {
        yield* draw(picture, shot, thumb ? THUMB_SAMPLES : SAMPLES);
      } finally {
        release(shot.scene);
      }
      kept.set(key, picture);
      if (!thumb && kept.size > KEPT_PICTURES) {
        for (const oldest of kept.keys()) {
          kept.delete(oldest);
          break;
        }
      }
      show(picture, target);
      onDone(true);
    } catch (error) {
      console.warn("Could not draw the preset preview", error);
      onDone(false);
    }
  };
  const jobs = thumb ? later : urgent;
  jobs.add(job);
  schedule();
  return () => {
    jobs.delete(job);
    if (running?.job !== job) return;
    running.steps.return();
    running = null;
  };
}
