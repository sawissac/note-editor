/**
 * What hangs in the air of a picture: glows, light beams, dust and painted
 * skies. Everything fades by vertex color, so no scene needs a texture.
 */
import * as THREE from "three";

export type Vec = [number, number, number];

/** The same "random" numbers on every build, so a picture never flickers. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Colors every corner of `geometry`; `pick` sets the color it is handed. */
export function paint(
  geometry: THREE.BufferGeometry,
  pick: (color: THREE.Color, index: number, at: THREE.Vector3) => void,
) {
  const places = geometry.getAttribute("position");
  const values = new Float32Array(places.count * 3);
  const at = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < places.count; i++) {
    pick(color.set(0), i, at.fromBufferAttribute(places, i));
    color.toArray(values, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(values, 3));
  return geometry;
}

/** Adds its color to what is behind it: black is the same as nothing. */
function light() {
  return new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    side: THREE.DoubleSide,
  });
}

/** A round, soft glow facing +Z. */
export function glow(
  color: THREE.ColorRepresentation,
  radius: number,
  strength = 1,
  falloff = 2,
) {
  const disc = paint(new THREE.RingGeometry(0, radius, 40, 10), (out, _, at) =>
    out
      .set(color)
      .multiplyScalar(
        strength * Math.max(0, 1 - at.length() / radius) ** falloff,
      ),
  );
  return new THREE.Mesh(disc, light());
}

const ACROSS = 8;
const ALONG = 8;

/**
 * A shaft of light between two points, seen from the front: soft at the
 * sides and fading out toward `to`.
 */
export function beam(
  from: Vec,
  to: Vec,
  [start, end]: [number, number],
  color: THREE.ColorRepresentation,
  strength = 0.4,
) {
  const geometry = new THREE.PlaneGeometry(1, 1, ACROSS, ALONG);
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const side = b
    .clone()
    .sub(a)
    .cross(new THREE.Vector3(0, 0, 1))
    .normalize();
  const places = geometry.getAttribute("position");
  const at = new THREE.Vector3();
  for (let i = 0; i < places.count; i++) {
    const across = places.getX(i);
    const along = places.getY(i) + 0.5;
    at.lerpVectors(a, b, along);
    at.addScaledVector(side, across * (start + (end - start) * along));
    places.setXYZ(i, at.x, at.y, at.z);
  }
  paint(geometry, (out, i) => {
    const across = ((i % (ACROSS + 1)) / ACROSS) * 2 - 1;
    const along = 1 - Math.floor(i / (ACROSS + 1)) / ALONG;
    const soft = (1 - across * across) ** 2;
    out.set(color).multiplyScalar(strength * soft * (1 - along) ** 1.25);
  });
  return new THREE.Mesh(geometry, light());
}

export type Mote = {
  at: Vec;
  radius: number;
  color: THREE.ColorRepresentation;
  strength?: number;
};

const MOTE_SIDES = 10;

/**
 * Many small lights in one mesh: dust, far lamps, sparks. `hard` ones are
 * even discs, the others fade toward their edge.
 */
export function motes(list: readonly Mote[], hard = false) {
  const places: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  for (const { at, radius, color: hue, strength = 1 } of list) {
    color.set(hue).multiplyScalar(strength);
    const edge = hard ? 1 : 0;
    const corner = (turn: number) => {
      const angle = (turn / MOTE_SIDES) * Math.PI * 2;
      places.push(
        at[0] + Math.cos(angle) * radius,
        at[1] + Math.sin(angle) * radius,
        at[2],
      );
      colors.push(color.r * edge, color.g * edge, color.b * edge);
    };
    for (let i = 0; i < MOTE_SIDES; i++) {
      places.push(...at);
      colors.push(color.r, color.g, color.b);
      corner(i);
      corner(i + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(places, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, light());
}

/** Dust floating in the box between `min` and `max`. */
export function dust(
  count: number,
  min: Vec,
  max: Vec,
  color: THREE.ColorRepresentation,
  { size = 0.005, strength = 0.8, seed = 7 } = {},
) {
  const next = seeded(seed);
  const between = (axis: 0 | 1 | 2) =>
    min[axis] + (max[axis] - min[axis]) * next();
  return motes(
    Array.from({ length: count }, () => ({
      at: [between(0), between(1), between(2)] as Vec,
      radius: size * (0.5 + next() ** 3 * 2),
      color,
      strength: strength * (0.35 + 0.65 * next()),
    })),
  );
}

/** A painted wall or sky; `pick` gets 0–1 from the left and from the bottom. */
export function backdrop(
  [width, height]: [number, number],
  at: Vec,
  pick: (color: THREE.Color, x: number, y: number) => void,
) {
  const geometry = paint(
    new THREE.PlaneGeometry(width, height, 40, 30),
    (out, _, place) => pick(out, place.x / width + 0.5, place.y / height + 0.5),
  );
  const wall = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      fog: false,
    }),
  );
  wall.position.set(...at);
  return wall;
}
