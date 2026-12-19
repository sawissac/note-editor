import "@/styles/laser-flow.css";
import * as React from "react";

import { cn } from "@/lib/cn";

import { LASER_FLOW_FRAGMENT, LASER_FLOW_VERTEX } from "./laser-flow-shader";

/* Adapted from React Bits' <LaserFlow /> (MIT, https://reactbits.dev):
 * ported to TypeScript and BEM class names; rendering is unchanged. */

type Rgb = [number, number, number];

/** Hue shift (deg) and saturation scale of each tint the shader derives
 *  from the one `color` prop — order matches the `uTint[]` #defines. */
const TINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [-11.5, 0.77],
  [9.5, 0.95],
  [-53.5, 0.79],
  [39.5, 0.77],
  [16, 0.81],
  [-16.3, 0.92],
  [13.3, 0.96],
  [3, 1.01],
  [1, 0.68],
  [1, 1.15],
  [142.5, 0.51],
  [113.6, 0.28],
  [-7.5, 0.13],
  [-2.7, 0.32],
  [7.5, 0.81],
];

const BASE_SATURATION = 0.78;
const MAX_RENDER_DIM = 2048;
const INTRO_DROP = 1.25;
const INTRO_END = 5;

const UNIFORMS = [
  "uResolution",
  "uDpr",
  "uScale",
  "uTime",
  "uBeamX",
  "uSurface",
  "uRadius",
  "uIntro",
  "uPour",
  "uRun",
  "uLens",
  "uReveal",
  "uRevealMap",
  "uRevealInfo",
  "uAtmosphere",
  "uAmount",
  "uShape",
  "uExtra",
  "uTheme",
  "uTint",
] as const;

type UniformName = (typeof UNIFORMS)[number];
type Uniforms = Record<UniformName, WebGLUniformLocation | null>;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const spring = (time: number) => {
  const omega = 8;
  const zeta = 0.62;
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  return (
    1 -
    Math.exp(-zeta * omega * time) *
      (Math.cos(damped * time) +
        ((zeta * omega) / damped) * Math.sin(damped * time))
  );
};

const toHsv = ([r, g, b]: Rgb): [number, number] => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta > 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
  }
  return [(hue * 60 + 360) % 360, max > 0 ? delta / max : 0];
};

const fromHsv = (hue: number, saturation: number): Rgb => {
  const h = (((hue % 360) + 360) % 360) / 60;
  const c = saturation;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = 1 - c;
  const [r, g, b] =
    h < 1
      ? [c, x, 0]
      : h < 2
        ? [x, c, 0]
        : h < 3
          ? [0, c, x]
          : h < 4
            ? [0, x, c]
            : h < 5
              ? [x, 0, c]
              : [c, 0, x];
  return [r + m, g + m, b + m];
};

const buildTints = (rgb: Rgb, hueSpread = 1) => {
  const [hue, saturation] = toHsv(rgb);
  const strength = saturation / BASE_SATURATION;
  const data = new Float32Array(TINTS.length * 3);
  TINTS.forEach(([shift, scale], index) => {
    data.set(
      fromHsv(
        hue + shift * hueSpread,
        clamp(BASE_SATURATION * scale * strength, 0, 1),
      ),
      index * 3,
    );
  });
  return data;
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

const link = (gl: WebGL2RenderingContext) => {
  const vertex = compile(gl, gl.VERTEX_SHADER, LASER_FLOW_VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, LASER_FLOW_FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  return program;
};

type Surface = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  radius: number;
  real: boolean;
};

export type LaserFlowProps = {
  /** Element the beam lands on; the light spreads along its top edge and
   *  spills over its corners. */
  surfaceRef?: React.RefObject<HTMLElement | null>;
  /** Beam x, 0 (left edge) – 1 (right edge). Default 0.6. */
  beamPosition?: number;
  /** What `beamPosition` is measured across: the whole container (default)
   *  or the surface, so the beam always lands on the surface however wide
   *  the page is. */
  beamAnchor?: "container" | "surface";
  /** Where the beam lands without a surface, 0 (top) – 1 (bottom). */
  surfaceLevel?: number;
  /** Light colour (any CSS colour a canvas accepts); every tone derives
   *  from it. */
  color?: string;
  /** How far the glow's tones fan out in hue around `color`: 1 is the
   *  original look, 2–3 spreads them into a rainbow around a white core. */
  hueSpread?: number;
  intensity?: number;
  beamWidth?: number;
  flare?: number;
  spread?: number;
  spill?: number;
  fog?: number;
  dust?: number;
  streaks?: number;
  dots?: number;
  pulse?: number;
  speed?: number;
  seed?: number;
  /** Brighten light, smoke and dust softly around the cursor. */
  mouseInteraction?: boolean;
  /** Image revealed through the light around the cursor. */
  revealImage?: string;
  revealRadius?: number;
  revealOpacity?: number;
  /** Drop the beam in and run the light along the surface on mount. */
  intro?: boolean;
  /** `light` for light page backgrounds. */
  theme?: "dark" | "light";
  paused?: boolean;
  /** Max device pixel ratio (capped at 2). */
  dpr?: number;
  className?: string;
  "data-testid"?: string;
};

/**
 * WebGL laser beam that drops onto a surface element and pours light along
 * its top edge and over its corners. Purely decorative (`aria-hidden`
 * canvas, no pointer events); it reads the pointer from `window`. Honours
 * `prefers-reduced-motion` (no intro, no motion, no cursor lens), pauses
 * while off screen or in a hidden tab, and needs WebGL2 — without it,
 * nothing is drawn.
 *
 * Fills its positioned parent: place it from the parent's own BEM element.
 *
 * @param props - See {@link LaserFlowProps}.
 *
 * CSS: BEM block `laser-flow` (`src/styles/laser-flow.css`).
 */
export function LaserFlow({
  surfaceRef,
  beamPosition = 0.6,
  beamAnchor = "container",
  surfaceLevel = 1,
  color = "#3847ff",
  hueSpread = 1,
  intensity = 1.8,
  beamWidth = 1.5,
  flare = 1.5,
  spread = 1.5,
  spill = 1,
  fog = 0.2,
  dust = 1.6,
  streaks = 1.5,
  dots = 1,
  pulse = 1.5,
  speed = 1.5,
  seed = 3,
  mouseInteraction = true,
  revealImage,
  revealRadius = 220,
  revealOpacity = 0.6,
  intro = true,
  theme = "dark",
  paused = false,
  dpr,
  className,
  "data-testid": testId,
}: LaserFlowProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const wakeRef = React.useRef<(() => void) | null>(null);
  const releaseRef = React.useRef(0);

  const settings = {
    surfaceRef,
    beamPosition: clamp(beamPosition, 0, 1),
    beamAnchor,
    surfaceLevel: clamp(surfaceLevel, 0, 1),
    color: String(color),
    hueSpread: clamp(hueSpread, 0, 4),
    intensity: Math.max(0, intensity),
    beamWidth: clamp(beamWidth, 0.2, 5),
    flare: clamp(flare, 0.2, 4),
    spread: clamp(spread, 0.1, 4),
    spill: Math.max(0, spill),
    fog: Math.max(0, fog),
    dust: Math.max(0, dust),
    streaks: Math.max(0, streaks),
    dots: Math.max(0, dots),
    pulse: Math.max(0, pulse),
    speed,
    seed,
    mouseInteraction,
    revealImage,
    revealRadius: Math.max(1, revealRadius),
    revealOpacity: clamp(revealOpacity, 0, 1),
    intro,
    theme,
    paused,
    dpr,
  };
  const settingsRef = React.useRef(settings);
  // Read by the render loop each frame; never drives a React render.
  React.useLayoutEffect(() => {
    settingsRef.current = settings;
  });

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!container || !canvas || !gl) return undefined;
    cancelAnimationFrame(releaseRef.current);
    releaseRef.current = 0;

    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const program = link(gl);
    if (!program) return undefined;

    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    let uniforms = {} as Uniforms;
    let ready = false;

    const linked = () =>
      !parallel ||
      Boolean(gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR));

    const resolveProgram = () => {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      const found = {} as Uniforms;
      for (const name of UNIFORMS)
        found[name] = gl.getUniformLocation(program, name);
      uniforms = found;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      const positionLocation = gl.getAttribLocation(program, "aPosition");
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      ready = true;
      return true;
    };

    const revealTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, revealTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const probeContext = probe.getContext("2d", { willReadFrequently: true });
    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const state = {
      time: 0,
      introTime: settingsRef.current.intro && !reduce ? 0 : INTRO_END,
      width: 1,
      height: 1,
      ratio: 1,
      colorKey: "",
      tints: buildTints([0.22, 0.28, 1]),
      observed: null as HTMLElement | null,
      pointer: { x: 0, y: 0, inside: false },
      lens: { x: 0, y: 0, vx: 0, vy: 0, strength: 0, placed: false },
      reveal: {
        src: "",
        ready: false,
        width: 1,
        height: 1,
        image: null as HTMLImageElement | null,
      },
    };
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;

    const toRgb = (value: string): Rgb => {
      if (!probeContext) return [0.22, 0.28, 1];
      probeContext.clearRect(0, 0, 1, 1);
      probeContext.fillStyle = "#3847ff";
      probeContext.fillStyle = value;
      probeContext.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = probeContext.getImageData(0, 0, 1, 1).data;
      return [r / 255, g / 255, b / 255];
    };

    const resolveColor = (s: typeof settings) => {
      const key = `${s.color}|${s.hueSpread}`;
      if (key === state.colorKey) return;
      state.colorKey = key;
      state.tints = buildTints(toRgb(s.color), s.hueSpread);
    };

    const resolveReveal = (s: typeof settings) => {
      const src = s.revealImage ? String(s.revealImage) : "";
      const reveal = state.reveal;
      if (src === reveal.src) return;
      reveal.src = src;
      reveal.ready = false;
      if (reveal.image) reveal.image.onload = null;
      if (!src) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.decoding = "async";
      image.onload = () => {
        if (!alive || reveal.src !== src) return;
        const width = image.naturalWidth || image.width || 1;
        const height = image.naturalHeight || image.height || 1;
        const scale = Math.min(1, 2048 / Math.max(width, height));
        const sheet = document.createElement("canvas");
        sheet.width = Math.max(1, Math.round(width * scale));
        sheet.height = Math.max(1, Math.round(height * scale));
        sheet
          .getContext("2d")
          ?.drawImage(image, 0, 0, sheet.width, sheet.height);
        gl.bindTexture(gl.TEXTURE_2D, revealTexture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          sheet,
        );
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        reveal.width = sheet.width;
        reveal.height = sheet.height;
        reveal.ready = true;
        wakeRef.current?.();
      };
      image.src = src;
      reveal.image = image;
    };

    const measure = (
      s: typeof settings,
      width: number,
      height: number,
    ): Surface => {
      const element = s.surfaceRef?.current ?? null;
      if (element !== state.observed) {
        if (state.observed) resizeObserver.unobserve(state.observed);
        if (element) resizeObserver.observe(element);
        state.observed = element;
      }
      if (element) {
        const box = container.getBoundingClientRect();
        const rect = element.getBoundingClientRect();
        if (rect.width > 0) {
          const computed = getComputedStyle(element);
          const radius = Math.max(
            parseFloat(computed.borderTopLeftRadius) || 0,
            parseFloat(computed.borderTopRightRadius) || 0,
          );
          return {
            left: rect.left - box.left,
            top: rect.top - box.top,
            right: rect.right - box.left,
            bottom: rect.bottom - box.top,
            radius: Math.min(radius, rect.width / 2, rect.height / 2),
            real: true,
          };
        }
      }
      return {
        left: -width * 2,
        top: s.surfaceLevel * height,
        right: width * 3,
        bottom: height * 3,
        radius: 0,
        real: false,
      };
    };

    const render = () => {
      if (!ready) return;
      const s = settingsRef.current;
      resolveColor(s);
      const { width, height } = state;
      const scale = Math.max(0.2, Math.min(width / 585, height / 507));
      let surface = measure(s, width, height);
      let beamX =
        s.beamAnchor === "surface" && surface.real
          ? surface.left + s.beamPosition * (surface.right - surface.left)
          : s.beamPosition * width;
      if (surface.real) {
        const margin = surface.radius + 6;
        if (beamX >= surface.left && beamX <= surface.right) {
          beamX = clamp(beamX, surface.left + margin, surface.right - margin);
        } else {
          surface = {
            left: -width * 2,
            top: height,
            right: width * 3,
            bottom: height * 3,
            radius: 0,
            real: false,
          };
        }
      }
      const startY = -0.15 * height;
      const span = surface.top - startY + 0.3 * height;
      const it = state.introTime;
      const settled = it >= INTRO_END;
      const front = settled
        ? surface.top + 0.3 * height
        : startY + span * Math.pow(clamp(it / INTRO_DROP, 0, 1), 1.3);
      const impact =
        INTRO_DROP *
        Math.pow(Math.max(0, surface.top - startY) / span, 1 / 1.3);
      const tau = it - impact;
      const bloom = settled ? 1 : tau <= 0 ? 0 : spring(tau);
      const flash =
        settled || tau <= 0
          ? 0
          : Math.exp(-tau / 0.35) * (1 - Math.exp(-tau / 0.05));
      const runRange = s.spread * 250 * 1.3 + 80;
      const runFront = settled
        ? 100000
        : tau <= 0
          ? -40
          : runRange * (1 - Math.exp(-1.15 * tau));
      const beadStrength =
        settled || tau <= 0
          ? 0
          : Math.exp(-1.15 * tau) * (1 - Math.exp(-tau / 0.08));
      const pour = (reach: number): [number, number] => {
        if (settled) return [1000, 1];
        if (tau <= 0) return [-reach, 0];
        const target = Math.min(reach, runRange * 0.97);
        const arrival = -Math.log(1 - target / runRange) / 1.15;
        const elapsed = tau - arrival;
        const ease = clamp((elapsed + 0.15) / 0.8, 0, 1);
        const fill = ease * ease * ease * (ease * (ease * 6 - 15) + 10);
        if (elapsed <= 0) return [runFront - target, fill];
        const pace = 1.15 * (runRange - target);
        return [pace * elapsed + 260 * elapsed * elapsed, fill];
      };
      const [frontL, fillL] = pour((beamX - surface.left) / scale);
      const [frontR, fillR] = pour((surface.right - beamX) / scale);
      const atmosphere = settled
        ? 1
        : tau <= 0
          ? 0.3 * easeOut(it / INTRO_DROP)
          : 0.3 + 0.7 * (1 - Math.exp(-1.3 * tau));
      const seedValue = Number(s.seed) || 0;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(uniforms.uResolution, width, height);
      gl.uniform1f(uniforms.uDpr, state.ratio);
      gl.uniform1f(uniforms.uScale, scale);
      gl.uniform1f(uniforms.uTime, state.time);
      gl.uniform1f(uniforms.uBeamX, beamX);
      gl.uniform4f(
        uniforms.uSurface,
        surface.left,
        surface.top,
        surface.right,
        surface.bottom,
      );
      gl.uniform1f(uniforms.uRadius, surface.radius);
      gl.uniform3f(uniforms.uIntro, front, bloom, flash);
      gl.uniform4f(uniforms.uPour, frontL, frontR, fillL, fillR);
      gl.uniform2f(uniforms.uRun, runFront, beadStrength);
      gl.uniform4f(
        uniforms.uLens,
        state.lens.x,
        state.lens.y,
        95 * scale,
        state.lens.strength,
      );
      resolveReveal(s);
      const { reveal } = state;
      const cover = Math.max(width / reveal.width, height / reveal.height);
      const coverWidth = reveal.width * cover;
      const coverHeight = reveal.height * cover;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, revealTexture);
      gl.uniform1i(uniforms.uReveal, 0);
      gl.uniform4f(
        uniforms.uRevealMap,
        1 / coverWidth,
        1 / coverHeight,
        (coverWidth - width) / 2 / coverWidth,
        (coverHeight - height) / 2 / coverHeight,
      );
      gl.uniform2f(
        uniforms.uRevealInfo,
        s.revealRadius,
        reveal.ready ? s.revealOpacity : 0,
      );
      gl.uniform1f(uniforms.uAtmosphere, atmosphere);
      gl.uniform4f(uniforms.uAmount, s.intensity, s.fog, s.dust, s.streaks);
      gl.uniform4f(uniforms.uShape, s.beamWidth, s.flare, s.spread, s.spill);
      gl.uniform4f(
        uniforms.uExtra,
        s.pulse,
        s.dots,
        34.34 + seedValue * 7.31,
        11.58 + seedValue * 3.17,
      );
      gl.uniform1f(uniforms.uTheme, s.theme === "light" ? 1 : 0);
      gl.uniform3fv(uniforms.uTint, state.tints);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const s = settingsRef.current;
      const baseDpr = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      const longest = Math.max(width, height) * baseDpr;
      const ratio =
        longest > MAX_RENDER_DIM
          ? (baseDpr * MAX_RENDER_DIM) / longest
          : baseDpr;
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      state.width = width;
      state.height = height;
      state.ratio = canvas.width / width;
      render();
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      if (!ready) {
        if (!gl.isContextLost() && !linked()) {
          raf = requestAnimationFrame(frame);
          return;
        }
        if (!resolveProgram()) {
          dispose();
          return;
        }
      }
      const s = settingsRef.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const moving = !s.paused && !reduce;
      if (moving) state.time += dt * s.speed;
      const introducing = state.introTime < INTRO_END;
      if (introducing)
        state.introTime = Math.min(INTRO_END, state.introTime + dt);

      const { pointer, lens } = state;
      const active = s.mouseInteraction && pointer.inside && !reduce;
      if (active && !lens.placed) {
        lens.x = pointer.x;
        lens.y = pointer.y;
        lens.vx = 0;
        lens.vy = 0;
        lens.placed = true;
      }
      const ax = 120 * (pointer.x - lens.x) - 19 * lens.vx;
      const ay = 120 * (pointer.y - lens.y) - 19 * lens.vy;
      lens.vx += ax * dt;
      lens.vy += ay * dt;
      lens.x += lens.vx * dt;
      lens.y += lens.vy * dt;
      const goal = active ? 1 : 0;
      lens.strength +=
        (goal - lens.strength) *
        (1 - Math.exp(-dt / (goal > lens.strength ? 0.3 : 0.55)));
      if (lens.strength < 0.001 && !active) lens.placed = false;

      render();
      const settling =
        Math.abs(
          state.lens.strength -
            (s.mouseInteraction && state.pointer.inside ? 1 : 0),
        ) > 0.002 || Math.hypot(state.lens.vx, state.lens.vy) > 0.5;
      if (moving || introducing || settling) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf && alive && visible && !document.hidden)
        raf = requestAnimationFrame(frame);
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      state.pointer.x = x;
      state.pointer.y = y;
      state.pointer.inside =
        x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      wake();
    };

    const onPointerLeave = () => {
      state.pointer.inside = false;
      wake();
    };

    const onVisibility = () => {
      last = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) {
        last = 0;
        wake();
      }
    });
    intersection.observe(container);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    const release = () => {
      if (gl.isContextLost()) return;
      if (!ready && !linked()) {
        requestAnimationFrame(release);
        return;
      }
      gl.deleteProgram(program);
    };

    function dispose() {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(raf);
      wakeRef.current = null;
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener(
        "pointerleave",
        onPointerLeave,
      );
      document.removeEventListener("visibilitychange", onVisibility);
      gl!.deleteTexture(revealTexture);
      gl!.deleteBuffer(buffer);
      gl!.deleteVertexArray(vao);
      release();
    }

    wakeRef.current = () => {
      if (!raf) render();
      wake();
    };

    if (parallel || resolveProgram()) {
      resize();
      wake();
    } else {
      dispose();
    }

    return () => {
      dispose();
      const free = () => {
        releaseRef.current = 0;
        if (!canvas.isConnected && !gl.isContextLost())
          gl.getExtension("WEBGL_lose_context")?.loseContext();
      };
      if (canvas.isConnected) releaseRef.current = requestAnimationFrame(free);
      else free();
    };
  }, []);

  // New props (a theme's colour, light/dark): redraw at once, even when the
  // loop is idle (reduced motion, paused).
  React.useEffect(() => {
    wakeRef.current?.();
  });

  return (
    <div
      ref={containerRef}
      className={cn("laser-flow", className)}
      data-testid={testId}
    >
      <canvas ref={canvasRef} className="laser-flow__canvas" aria-hidden />
    </div>
  );
}
