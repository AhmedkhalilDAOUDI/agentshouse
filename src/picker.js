import * as THREE from 'three';

const V = () => new THREE.Vector3();

// Finds what is under a point on the screen, or close to it, so a fingertip is accurate enough:
// { kind: 'resident' | 'thing' | 'room', id }. The furniture is merged for speed, so taps are
// tested against the boxes in designs.js. `people` maps each resident to { middle, spot }.
export function createPicker(camera, plan, people) {
  const ray = new THREE.Raycaster(), point = new THREE.Vector2(), hit = V(), body = new THREE.Box3(), size = new THREE.Vector3(0.56, 0.5, 0.56), at = V();
  const boxed = ([x0, x1, y0, y1, z0, z1]) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const things = Object.entries(plan.things).map(([id, { zone, spot, front = 0, boxes }]) => ({ id, zone, spot, front, boxes: boxes.map(boxed) }));
  const rooms = Object.values(plan.zones).map(({ id, box: [x0, x1, z0, z1], height }) => ({ id, box: boxed([x0, x1, 0, height || 0.02, z0, z1]) }));
  const aim = (x, y) => ray.setFromCamera(point.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
  const away = () => hit.distanceTo(ray.ray.origin);

  function direct(x, y, zone) {
    aim(x, y);
    let best = null, nearest = Infinity;
    for (const [id, { middle }] of people) if (ray.ray.intersectBox(body.setFromCenterAndSize(middle, size), hit) && away() < nearest) { nearest = away(); best = { kind: 'resident', id }; }
    // The first `front` boxes of a thing can hide a resident. Otherwise a tap on one always
    // means it, even when it sits inside a piece of furniture’s box.
    const someone = best;
    for (const thing of things) if (thing.zone === zone) for (const [i, box] of thing.boxes.entries()) {
      if (someone && i >= thing.front) continue;
      if (ray.ray.intersectBox(box, hit) && away() < nearest) { nearest = away(); best = { kind: 'thing', id: thing.id }; }
    }
    return best;
  }
  // The room whose floor or outer wall is seen at that point. The walls between rooms are cut
  // low, so the line of sight ends at the floor or at one of the two outer walls.
  function room(x, y) {
    aim(x, y);
    const { origin, direction } = ray.ray, far = Math.min(...['x', 'y', 'z'].map((a) => (direction[a] < 0 ? -origin[a] / direction[a] : Infinity)));
    if (!Number.isFinite(far)) return null;
    hit.copy(origin).addScaledVector(direction, far);
    const found = rooms.find(({ box: { min, max } }) => hit.x >= min.x - 0.01 && hit.x <= max.x && hit.z >= min.z - 0.01 && hit.z <= max.z && hit.y <= max.y);
    return found ? { kind: 'room', id: found.id } : null;
  }
  // `zone`: the room whose things can be used now, or null.
  return (x, y, reach, zone) => {
    const found = direct(x, y, zone);
    if (found?.kind === 'resident') return found;
    // On a phone they are smaller than a fingertip, so a near miss still means the resident,
    // unless it lands on something else than what that resident is using.
    if (reach > 10) {
      let close = null, best = reach;
      for (const [id, { middle, spot }] of people) {
        at.copy(middle).project(camera);
        const far = Math.hypot((at.x + 1) / 2 * innerWidth - x, (1 - at.y) / 2 * innerHeight - y);
        if (far < best && (!found || plan.things[found.id].spot === spot)) { best = far; close = { kind: 'resident', id }; }
      }
      if (close) return close;
    }
    if (found) return found;
    if (zone) for (const r of [reach / 2, reach]) for (let i = 0; i < 8; i++) {
      const near = direct(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r, zone);
      if (near) return near;
    }
    return room(x, y);
  };
}
