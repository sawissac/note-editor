/** Places a camera so that its subject has the asked size and place in the picture. */
import * as THREE from "three";

import { rad } from "./core";

export type Framing = {
  /** What has to fit; the rest of the scene may be cut off. */
  subject: THREE.Object3D;
  /** The most of the picture it may take, across and up, 0–1; more is cut off. */
  fill: readonly [wide: number, high: number];
  /**
   * Where its middle goes, 0–1 from the top left. It gives way where the
   * subject would leave the picture at a side or the top.
   */
  at?: readonly [x: number, y: number];
  /** How far the camera looks down, degrees. */
  above: number;
  fov: number;
};

const RATIO = 4 / 3;
/** Kept free between the subject and the edges. */
const EDGE = 0.05;

function corners(subject: THREE.Object3D) {
  const points: THREE.Vector3[] = [];
  subject.updateWorldMatrix(true, true);
  subject.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = object.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      points.push(
        new THREE.Vector3()
          .fromBufferAttribute(position, i)
          .applyMatrix4(object.matrixWorld),
      );
    }
  });
  return points;
}

export function frameSubject({
  subject,
  fill: [wide, high],
  at: [atX, atY] = [0.5, 0.5],
  above,
  fov,
}: Framing) {
  const camera = new THREE.PerspectiveCamera(fov, RATIO, 0.05, 200);
  camera.rotation.x = -rad(above);
  const points = corners(subject);
  const aim = new THREE.Box3()
    .setFromPoints(points)
    .getCenter(new THREE.Vector3());
  let distance = 5;
  const seen = new THREE.Box2();
  const size = new THREE.Vector2();
  const middle = new THREE.Vector2();
  const point = new THREE.Vector3();
  // Perspective makes size and place depend on each other: a few rounds settle it.
  for (let round = 0; round < 6; round++) {
    camera.position
      .set(0, 0, distance)
      .applyQuaternion(camera.quaternion)
      .add(aim);
    camera.updateMatrixWorld(true);
    seen.makeEmpty();
    for (const corner of points) {
      point.copy(corner).project(camera);
      seen.expandByPoint(middle.set(point.x, point.y));
    }
    seen.getSize(size).divideScalar(2);
    seen.getCenter(middle);
    const half = distance * Math.tan(rad(fov / 2));
    aim.add(
      point
        .set(middle.x * half * RATIO, middle.y * half, 0)
        .applyQuaternion(camera.quaternion),
    );
    distance *= Math.max(size.x / wide, size.y / high);
  }
  camera.position
    .set(0, 0, distance)
    .applyQuaternion(camera.quaternion)
    .add(aim);
  // The picture is shifted, not the camera: from the side, a box looks tipped.
  const x = THREE.MathUtils.clamp(
    atX,
    size.x / 2 + EDGE,
    Math.max(0.5, 1 - EDGE - size.x / 2),
  );
  const y = Math.max(atY, size.y / 2 + EDGE);
  camera.setViewOffset(1, 1, 0.5 - x, 0.5 - y, 1, 1);
  return camera;
}
