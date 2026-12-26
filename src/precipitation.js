import * as THREE from 'three';
import { seeded } from './textures.js';

const HAZE = { fog: 0.8, snow: 0.3, rain: 0.25, cloudy: 0.1, clear: 0 };

// Rain, snow and haze: in a thin layer behind every window, where it is only seen through the
// glass, and over the garden.
export function createPrecipitation(scene, house, plan) {
  const random = seeded(3), layers = [], hazes = [];
  // `across` × `deep` is the area it falls on, seen from `at`, and `low` to `high` how far.
  const layer = (at, turn, across, deep, low, high, count) => {
    const group = new THREE.Group(); group.position.set(...at); group.rotation.y = turn; scene.add(group);
    const drops = Array.from({ length: count }, () => ({ x: (random() - 0.5) * across, z: (random() - 0.5) * deep, y: random(), pace: 0.7 + random() * 0.6 })), tall = high - low;
    const make = (geometry, color, opacity) => { const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity }), count); mesh.frustumCulled = false; mesh.visible = false; group.add(mesh); return mesh; };
    layers.push({ drops, tall, low, rain: make(new THREE.BoxGeometry(0.004, 0.13, 0.004), 0x7d8a96, 0.55), snow: make(new THREE.SphereGeometry(0.013, 6, 5), 0xffffff, 0.95) });
    return group;
  };
  for (const { zone, windows = [], window, kit } of Object.values(house.rooms)) for (let frame of window ? [window] : windows) {
    if (frame.round) { const { x, y, r } = frame.round; frame = { x0: x - r, x1: x + r, y0: y - r, y1: y + r }; }
    const { y0, y1 } = frame, west = frame.u !== undefined, middle = west ? frame.u : (frame.x0 + frame.x1) / 2, wide = west ? frame.half * 2 : frame.x1 - frame.x0, [ox, oz] = zone.origin;
    const at = west ? [ox - 0.28, 0, oz + zone.design.size[1] - middle] : [ox + middle, 0, oz - 0.28];
    const group = layer(at, west ? Math.PI / 2 : 0, wide + 0.4, 0.16, y0 - 0.35, y1 + 0.1, Math.round(60 * wide));
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(wide + 0.2, y1 - y0 + 0.2), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, opacity: 0 }));
    haze.position.set(0, (y0 + y1) / 2, 0.09); group.add(haze); hazes.push(haze);
  }
  const [x0, x1, z0, z1] = plan.zones.garden.box;
  layer([(x0 + x1) / 2, 0, (z0 + z1) / 2], 0, x1 - x0 - 0.3, z1 - z0 - 0.3, 0, 2.3, 340);

  const matrix = new THREE.Matrix4();
  let time = 0;
  return (dt, kind, background) => {
    time += dt;
    for (const haze of hazes) { haze.material.color.copy(background); haze.material.opacity += (HAZE[kind] - haze.material.opacity) * (1 - Math.exp(-dt * 2)); haze.visible = haze.material.opacity > 0.01; }
    for (const { drops, tall, low, rain, snow } of layers) {
      rain.visible = kind === 'rain'; snow.visible = kind === 'snow';
      const mesh = rain.visible ? rain : snow.visible ? snow : null, speed = kind === 'rain' ? 1.7 : 0.17;
      if (!mesh) continue;
      drops.forEach((drop, i) => {
        const fall = (drop.y + time * speed * drop.pace) % 1, drift = kind === 'snow' ? Math.sin(time * 0.8 * drop.pace + i) * 0.05 : 0;
        mesh.setMatrixAt(i, matrix.makeTranslation(drop.x + drift, low + (1 - fall) * tall, drop.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
