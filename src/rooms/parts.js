import * as THREE from 'three';
import { V, box, buttoned, cushion, grow, projectUV, rod, tube } from '../kit.js';
import { noise, seeded } from '../textures.js';
import { WALL } from '../size.js';

// Pieces several rooms share the making of. What they look like is up to each room.
const { smoothstep } = THREE.MathUtils;
export const TAU = Math.PI * 2;

// The one full-height wall and the floor. `holes`: windows as shapes on the wall. Returns a
// frame on that wall: u from left to right as you look at it, v up, w out into the room.
export function shell(kit, zone, { wall = 'plaster', floor = 'oak', holes = [], curve = 40 } = {}) {
  const [x0, x1, z0, z1] = zone.box, w = x1 - x0, d = z1 - z0, h = zone.height, north = zone.side === 'north', long = north ? w : d;
  const on = north ? kit.frame(0, 0, 0, 0) : kit.frame(0, 0, d, Math.PI / 2);
  const thick = kit.rect(north ? 0 : -WALL, north ? w + WALL : d, 0, h), front = kit.rect(0, long, 0, h);
  thick.holes.push(...holes); front.holes.push(...holes);
  on(wall, projectUV(new THREE.ExtrudeGeometry(thick, { depth: WALL, bevelEnabled: false, curveSegments: curve }).translate(0, 0, -WALL - 0.003), 0.32));
  kit.face(front, wall, north ? { at: V(0, 0, 0), u: V(w, 0, 0), v: V(0, h, 0) } : { at: V(0, 0, d), u: V(0, 0, -d), v: V(0, h, 0) });
  kit.face(kit.rect(0, w, 0, d), floor, { at: V(0, 0, d), u: V(w, 0, 0), v: V(0, 0, -d) });
  return { on, w, d, h, long };
}

// A made bed with its head at (x, z). `turn` 0 puts the feet towards +x, -π/2 towards +z.
// Whoever is in it makes the blanket swell; returns the station that does that. `down`: how far the
// blanket is folded back, in metres, for a face that sits low on the body.
export function bed(kit, { x, z, turn = 0, wide, top, sheet = 'sheet', blanket, throwing, pillows = [0], pillowWide = 0.6, down = 0 }) {
  const at = kit.frame(x, 0, z, turn), detail = kit.mobile ? 64 : 96;
  at(sheet, projectUV(cushion(2.0, wide - 0.08, 0.15, undefined, { rim: 0.04, segments: 30 }), 5), 1.05, top - 0.15, 0);
  for (const w of pillows) at(sheet, projectUV(cushion(0.44, pillowWide, 0.09, (u, v) => 0.07 * Math.cos(u * 5) * Math.cos(v * 2.3 / pillowWide) + noise(u * 9 + 20, v * 9 + 20 + w) * 0.02, { rim: 0.17, segments: 24 }), 5).rotateZ(-0.16), 0.38, top + 0.015, w);
  const quilt = (u, v) => 0.03 + 0.035 * noise(u * 3 + 9 + x, v * 3 + 4) + 0.02 * Math.abs(Math.sin(u * 5 + noise(u * 2 + 5, v * 4 + 60) * 7)) * noise(u * 4 + 30, v * 2 + 8);
  const folds = (u, v) => quilt(u + down / 2, v);   // the same folds as the throw on top of it
  const options = { rim: 0.15, segments: detail, skirt: 0.17 }, long = 1.56 - down, flat = projectUV(cushion(long, wide + 0.05, 0.035, folds, options), 5);
  const swollen = cushion(long, wide + 0.05, 0.035, (u, v) => folds(u, v) + (1 - smoothstep(Math.abs(v), 0.31, Math.min(0.54, wide / 2 + 0.02))) * (1 - smoothstep(u, -0.56 + down / 2, -0.12 + down / 2)) * 0.43, options);
  flat.morphAttributes.position = [swollen.attributes.position]; flat.morphAttributes.normal = [swollen.attributes.normal];
  const holder = new THREE.Group(), duvet = kit.mesh(blanket, flat, holder);
  holder.position.set(x, 0, z); holder.rotation.y = turn; duvet.position.set(1.38 + down / 2, top, 0); kit.mover(holder);
  if (throwing) {
    const cloth = new THREE.PlaneGeometry(0.4, wide + 0.09, 12, 60).rotateX(-Math.PI / 2), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.42 + (noise(p.getZ(i) * 4 + 7, 2) - 0.5) * 0.05, v = p.getZ(i), rimmed = Math.max(0, Math.min(0.78 - Math.abs(u), wide / 2 + 0.03 - Math.abs(v), 0.15) / 0.15);
      p.setXYZ(i, u, -0.17 + (0.205 + quilt(u, v)) * Math.sqrt(1 - (1 - rimmed) ** 2) + 0.014 + noise(u * 12, v * 7 + 30) * 0.012, v * 1.012);
    }
    cloth.computeVertexNormals();
    at(throwing, projectUV(cloth, 7), 1.38, top, 0);
  }
  return ({ settled, breathe }) => { duvet.morphTargetInfluences[0] = smoothstep(settled, 0.5, 0.95) * (1 + breathe * 0.015); };
}

// A lamp on a pole, with its switch at a resident’s reach.
export function pole(kit, x, z, height, { metal = 'brass', base = 0.14 } = {}) {
  kit.put(metal, new THREE.CylinderGeometry(base - 0.005, base, 0.018, 40), x, 0.01, z);
  kit.put(metal, rod(V(x, 0.02, z), V(x, height, z), 0.009));
  kit.put(metal, rod(V(x, 0.2, z), V(x, 0.29, z), 0.0135));
}

// A round seat, padded on top.
export function stool(kit, x, z, top, { radius = 0.18, seat = 'leather', leg = 'black', pad = 0.05, legs = 4 } = {}) {
  kit.put(seat, projectUV(kit.lathe([[0, 0], [radius * 0.9, 0], [radius, pad * 0.35], [radius * 0.97, pad * 0.75], [radius * 0.8, pad], [0, pad]], 40), 4), x, top - pad, z);
  kit.put(leg, new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.014, 32), x, top - pad - 0.006, z);
  for (let i = 0; i < legs; i++) {
    const a = (i + 0.5) / legs * TAU, c = Math.cos(a), s = Math.sin(a);
    kit.put(leg, rod(V(x + c * radius * 0.62, top - pad, z + s * radius * 0.62), V(x + c * radius * 0.92, 0, z + s * radius * 0.92), 0.009, 0.007, 8));
  }
  kit.put(leg, new THREE.TorusGeometry(radius * 0.8, 0.005, 6, 40).rotateX(Math.PI / 2), x, top * 0.36, z);
}
export function pouf(kit, x, z, top, radius, cloth, seam) {
  kit.put(cloth, projectUV(kit.lathe([[0, 0.02], [0.82, 0.02], [0.96, 0.18], [1, 0.52], [0.96, 0.82], [0.8, 0.96], [0.5, 1], [0, 1]].map(([r, y]) => [r * radius, y * top]), 44), 5), x, 0, z);
  if (seam) for (const y of [0.24, 0.8]) kit.put(seam, new THREE.TorusGeometry(radius * 0.965, 0.005, 6, 48).rotateX(Math.PI / 2), x, y * top, z);
}

export function mug(kit, x, y, z, glaze = 'sheet', turn = -0.9) {
  kit.put(glaze, kit.lathe([[0, 0], [0.034, 0], [0.04, 0.01], [0.041, 0.074], [0.038, 0.077], [0.036, 0.072], [0.036, 0.012], [0, 0.012]], 28), x, y, z);
  kit.put(glaze, new THREE.TorusGeometry(0.022, 0.0055, 8, 20, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).translate(0.038, 0.042, 0), x, y, z, turn);
  kit.put('bark', new THREE.CylinderGeometry(0.0362, 0.0362, 0.002, 24), x, y + 0.066, z);
}

// Pages: a stack of books lying flat.
export function stack(kit, x, y, z, tones, { w = 0.22, d = 0.16, thick = 0.032, random = seeded(x * 100 + z * 10) } = {}) {
  tones.forEach((tone, i) => {
    const wide = w - i * 0.012 - random() * 0.02, turn = (random() - 0.5) * 0.7, h = thick * (0.8 + random() * 0.4);
    kit.put('dyed', kit.tint(box(wide, h, d, 0.003), tone), x, y + h / 2, z, turn);
    kit.put('dyed', kit.tint(new THREE.BoxGeometry(wide - 0.008, h * 0.7, d + 0.001), '#ded0b2'), x + 0.001, y + h / 2, z + 0.001, turn);
    y += h;
  });
  return y;
}

// A potted plant. `kind` 'broad' has big leaves on stalks, 'spire' is upright blades, 'tree' branches.
export function plant(kit, x, y, z, { kind = 'broad', size = 1, pot = 'pot', count = 14, seed = 3, clip = () => true } = {}) {
  const random = seeded(seed + x * 7 + z * 13), r = 0.11 * size;
  kit.put(pot, projectUV(kit.lathe([[0, 0], [0.72, 0], [0.9, 0.55], [1, 1.3], [1.04, 1.32], [1.04, 1.5], [0.92, 1.5], [0.9, 1.36], [0, 1.36]].map(([a, b]) => [a * r, b * r]), 40), 0.8), x, y, z);
  kit.put('bark', new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.006, 28), x, y + r * 1.4, z);
  const from = V(x, y + r * 1.4, z);
  if (kind === 'tree') {
    const ends = [];
    grow(random, from, V(0.05, 1, 0.03).normalize(), 0.34 * size, 0.012 * size, 4, V(1.1, 0.8, 1.1), (a, b, r0, r1) => { if (clip(b)) kit.put('bark', rod(a, b, r0, r1, 5)); }, (at, along) => { if (clip(at)) ends.push([at, along]); });
    for (const [at, along] of ends) kit.leafAt(at.add(V((random() - 0.5) * 0.05, 0, (random() - 0.5) * 0.05)), along, 0.06 * size, 0.024 * size, 1.6);
    return;
  }
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + random() * 0.4, out = kind === 'spire' ? 0.1 + random() * 0.25 : 0.35 + (i / count) * 0.75, along = V(Math.cos(a) * out, 1.15 - out * 0.45, Math.sin(a) * out).normalize(), tall = size * (kind === 'spire' ? 0.42 + random() * 0.24 : 0.24 + random() * 0.2);
    if (kind === 'spire') { kit.leafAt(from.clone().addScaledVector(along, tall * 0.5), along, tall, 0.05 * size, 0.06); continue; }
    const tip = from.clone().addScaledVector(along, tall);
    if (!clip(tip)) continue;
    kit.put('leaf', rod(from, tip, 0.0035 * size, 0.0025 * size, 5));
    kit.leafAt(tip, along.clone().add(V(0, -0.5, 0)), 0.17 * size, 0.1 * size, 0.35);
  }
}

// Bare trees outside a window, in a layer too thin to show above the wall.
export function outdoors(kit, u0, u1, low, high, seed) {
  const random = seeded(seed), twig = (a, b, r0, r1) => { if (b.y < high && b.y > low - 0.4 && b.x > u0 && b.x < u1) kit.put('twig', rod(a, b, r0, r1, 5)); };
  grow(random, V(u0 + (u1 - u0) * 0.3, low - 0.5, -0.29), V(0.12, 1, 0).normalize(), 0.75, 0.036, 6, V(2.0, 1.3, 0.04), twig);
}

export const canvas = (w, h, draw) => {
  const page = document.createElement('canvas'); page.width = w; page.height = h;
  draw(page.getContext('2d', { willReadFrequently: true }), w, h);
  const map = new THREE.CanvasTexture(page); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return map;
};
export { V, box, buttoned, cushion, projectUV, rod, tube, noise, seeded, smoothstep };
