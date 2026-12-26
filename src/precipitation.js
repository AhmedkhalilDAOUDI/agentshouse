import * as THREE from 'three';
import { seeded } from './textures.js';

// Rain, snow and haze in a thin layer behind the window, so it is only seen through it.
export function createPrecipitation(scene, { x0, x1, y0, y1 }) {
  const random = seeded(3), count = 260;
  const drops = Array.from({ length: count }, () => ({ x: x0 - 0.2 + random() * (x1 - x0 + 0.4), y: random(), z: -0.2 - random() * 0.16, pace: 0.7 + random() * 0.6 }));
  const make = (geometry, color, opacity) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity }), count);
    mesh.frustumCulled = false; mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const rain = make(new THREE.BoxGeometry(0.004, 0.13, 0.004), 0x7d8a96, 0.55);
  const snow = make(new THREE.SphereGeometry(0.013, 8, 6), 0xffffff, 0.95);
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.3, y1 - y0 + 0.2), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
  haze.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.19);
  scene.add(haze);
  const HAZE = { fog: 0.8, snow: 0.3, rain: 0.25, cloudy: 0.1, clear: 0 };
  const matrix = new THREE.Matrix4(), low = y0 - 0.35, tall = y1 + 0.1 - low;
  let time = 0;

  return (dt, kind, background) => {
    time += dt;
    haze.material.color.copy(background);
    haze.material.opacity += (HAZE[kind] - haze.material.opacity) * (1 - Math.exp(-dt * 2));
    rain.visible = kind === 'rain'; snow.visible = kind === 'snow';
    const mesh = rain.visible ? rain : snow.visible ? snow : null;
    if (!mesh) return;
    const speed = kind === 'rain' ? 1.7 : 0.17;
    drops.forEach((drop, i) => {
      const fall = (drop.y + time * speed * drop.pace) % 1;
      const drift = kind === 'snow' ? Math.sin(time * 0.8 * drop.pace + i) * 0.05 : 0;
      mesh.setMatrixAt(i, matrix.makeTranslation(drop.x + drift, low + (1 - fall) * tall, drop.z));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
