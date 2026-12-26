import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));

// What can be tapped. The furniture is merged for speed, so taps are tested against these
// boxes instead of the drawn shapes. `label` is where its name appears.
// The first `front` boxes can hide the resident; otherwise a tap on it always means it, even
// when it is sitting inside a piece of furniture’s box.
export const THINGS = {
  computer: { front: 1, boxes: [box(1.42, 1.96, 0.74, 1.24, 4.16, 4.62), box(1.33, 1.53, 0.73, 0.79, 4.66, 5.1), box(1.29, 2.01, 0, 0.75, 3.98, 5.72), box(0.45, 1.05, 0.05, 1.02, 4.65, 5.25)], label: V(1.67, 1.26, 4.4) },
  deskLamp: { boxes: [box(1.65, 1.83, 0.74, 1.15, 5.27, 5.57), box(1.41, 1.49, 0.73, 0.78, 5.15, 5.22)], label: V(1.74, 1.17, 5.42) },
  book: { boxes: [box(4.62, 6.32, 0.05, 0.5, 2.15, 2.96), box(4.62, 6.32, 0.4, 0.9, 2.13, 2.42), box(5.46, 6.14, 0.38, 0.52, 3.68, 4.36), box(0, 0.36, 0, 3.95, 2.62, 6.4)], label: V(5.47, 0.95, 2.4) },
  bed: { boxes: [box(0.08, 2.3, 0.75, 1.3, 0.13, 1.64), box(0.03, 0.2, 0.8, 1.8, 0.13, 1.64)], label: V(1.3, 1.36, 0.9) },
  floorLamp: { boxes: [box(5.93, 6.23, 1.55, 1.85, 2.97, 3.27), box(6.15, 6.25, 0.02, 1.9, 3.32, 3.42)], label: V(6.08, 1.9, 3.12) },
  wallLamp: { boxes: [box(2.85, 3.01, 2.28, 2.5, 0, 0.26), box(4.12, 4.28, 2.28, 2.5, 0, 0.26), box(0.3, 0.54, 2.36, 2.58, 5.36, 5.52), box(0.3, 0.54, 2.36, 2.58, 3.5, 3.65), box(4.22, 4.34, 0.16, 0.31, 0, 0.06)], label: V(4.2, 2.52, 0.17) },
  record: { boxes: [box(4.74, 5.26, 0.64, 0.84, 0.1, 0.5), box(4.5, 4.74, 0.66, 1.09, 0.14, 0.42), box(6.1, 6.34, 0.66, 1.09, 0.14, 0.42), box(4.5, 6.36, 0.1, 0.66, 0.04, 0.55)], label: V(5.0, 0.88, 0.3) },
};

// Finds what is under a point on the screen, or close to it, so a fingertip is accurate enough.
export function createPicker(camera, resident) {
  const ray = new THREE.Raycaster(), point = new THREE.Vector2(), hit = V(0, 0, 0), body = new THREE.Box3();
  function at(x, y) {
    ray.setFromCamera(point.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
    const resident = ray.ray.intersectBox(body, hit);
    let best = resident && 'resident', nearest = resident ? hit.distanceTo(ray.ray.origin) : Infinity;
    for (const [name, { boxes, front = 0 }] of Object.entries(THINGS)) for (const [i, b] of boxes.entries()) {
      if (resident && i >= front) continue;
      if (!ray.ray.intersectBox(b, hit)) continue;
      const distance = hit.distanceTo(ray.ray.origin);
      if (distance < nearest) { nearest = distance; best = name; }
    }
    return best;
  }
  return (x, y, reach) => {
    body.setFromCenterAndSize(resident.middle, V(0.5, 0.42, 0.5));
    const direct = at(x, y);
    // On a phone it is smaller than a fingertip, so a near miss on what it sits in still means it.
    point.copy(hit.copy(resident.middle).project(camera));
    const near = Math.hypot((point.x + 1) / 2 * innerWidth - x, (1 - point.y) / 2 * innerHeight - y) < reach;
    if (near && reach > 10 && [null, false, 'computer', 'book', 'bed'].includes(direct)) return 'resident';
    if (direct) return direct;
    for (const r of [reach / 2, reach]) for (let i = 0; i < 8; i++) {
      const near = at(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r);
      if (near) return near;
    }
    return null;
  };
}
