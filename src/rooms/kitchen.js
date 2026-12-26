import * as THREE from 'three';
import { V, TAU, box, canvas, mug, noise, outdoors, plant, projectUV, rod, shell, stool, tube } from './parts.js';
import { boards, checks } from '../textures.js';

// The kitchen: checked tiles, copper, and an island everybody ends up at.
const WINDOW = { z0: 1.78, z1: 2.98, y0: 1.24, y1: 2.32 };

export function build(kit, zone, plan) {
  const { put, tint, lathe, frame, rect, materials, mesh, lamp, shines, textures, root, std } = kit;
  materials({
    wash: { ...textures.plaster, color: 0xf3e3bd, bumpScale: 0.35, roughness: 0.95, shadowSide: THREE.DoubleSide }, floor: { map: checks([176, 96, 66], [232, 218, 194]), roughness: 0.42 },
    sage: { color: 0x7e978f, roughness: 0.55 }, butter: { color: 0xecc873, roughness: 0.28 }, copper: { color: 0xc77a4b, roughness: 0.26, metalness: 0.9 }, chrome: { color: 0xc9cccc, roughness: 0.2, metalness: 0.85 },
    block: { map: boards([188, 132, 84], { count: 10, repeat: 0.7, contrast: 0.22 }), roughness: 0.5 }, enamel: { color: 0xf0ece2, roughness: 0.25 }, tile: { color: 0xf5f1e6, roughness: 0.18 },
    seat: { color: 0xb5583a, roughness: 0.6 }, gingham: { map: checks([190, 84, 62], [244, 236, 220], 0.12), roughness: 0.95, side: THREE.DoubleSide }, oven: { color: 0x1d1f20, roughness: 0.25 },
    glow: { color: 0xfff0d8, emissive: 0xffcf95, emissiveIntensity: 1 }, glass: { color: 0xe2f0ec, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }, leaf: { color: 0x6f8f52, roughness: 0.75, side: THREE.DoubleSide },
  });
  const D = zone.box[3] - zone.box[2], u = (z) => D - z, { z0, z1, y0, y1 } = WINDOW, top = 0.74;
  const { on } = shell(kit, zone, { wall: 'wash', floor: 'floor', holes: [rect(u(z1), u(z0), y0, y1, new THREE.Path())] });
  const at = (m, g, z, y, x) => on(m, g, u(z), y, x);       // on the wall, by its distance from the hall end

  /* Glazed tiles behind the counter, each a slightly different white */
  for (let j = 0; j < 4; j++) for (let i = 0; i < 29; i++) { const l = 0.86 + noise(i * 3.3, j * 7.1) * 0.16; at('dyed', tint(box(0.1, 0.1, 0.012, 0.004), new THREE.Color(l, l * 0.985, l * 0.93)), 0.96 + i * 0.1035, top + 0.055 + j * 0.1035, 0.006); }
  /* Window with a half curtain */
  for (const y of [y0, y1]) at('enamel', box(z1 - z0 + 0.12, 0.06, 0.07, 0.008), (z0 + z1) / 2, y, 0.01); for (const z of [z0, z1, (z0 + z1) / 2]) at('enamel', box(0.05, y1 - y0, 0.06, 0.006), z, (y0 + y1) / 2, -0.01); at('enamel', box(z1 - z0, 0.03, 0.04, 0.004), (z0 + z1) / 2, y0 + 0.62, -0.05);
  { const real = put, turned = { ...kit, put: (m, g) => real(m, g.rotateY(Math.PI / 2), 0, 0, D) }; outdoors(turned, u(z1) - 0.05, u(z0) + 0.05, y0, y1 + 0.05, 91); }
  at('copper', rod(V(-0.66, 0, 0), V(0.66, 0, 0), 0.008), (z0 + z1) / 2, y0 + 0.56, 0.08);
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.42, 0.5, 40, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) * 62) * 0.016); g.computeVertexNormals(); at('gingham', projectUV(g, 1), (z0 + z1) / 2 + s * 0.37, y0 + 0.31, 0.085); }

  /* Counter with a stove, a deep sink and cupboards */
  const cz0 = 0.9, cz1 = 3.86, long = cz1 - cz0, mid = (cz0 + cz1) / 2;
  put('block', projectUV(box(0.62, 0.045, long, 0.008), 0.32, 'z'), 0.31, top - 0.022, mid); put('oven', new THREE.BoxGeometry(0.5, 0.08, long - 0.04), 0.27, 0.04, mid);
  put('sage', new THREE.BoxGeometry(0.55, top - 0.125, long - 0.02), 0.285, (top - 0.045 + 0.08) / 2, mid);
  const door = (z, w, y, h, handle = 0) => { put('sage', box(0.02, h, w - 0.016, 0.005), 0.57, y, z); put('sage', box(0.012, h - 0.1, w - 0.11, 0.004), 0.583, y, z); put('copper', new THREE.SphereGeometry(0.014, 12, 8), 0.6, y + h / 2 - 0.05, z + handle * (w / 2 - 0.05)); };
  for (const [z, w] of [[2.02, 0.44], [2.46, 0.44], [2.98, 0.6], [3.57, 0.56]]) { if (w > 0.5) for (let k = 0; k < 3; k++) door(z, w, 0.19 + k * 0.2, 0.19); else door(z, w, 0.385, 0.58, z < 2.2 ? 1 : -1); }
  // Stove
  put('enamel', box(0.6, top - 0.09, 0.84, 0.012), 0.3, top / 2 + 0.035, 1.36); put('oven', box(0.012, 0.3, 0.6, 0.02), 0.603, 0.34, 1.36); put('chrome', rod(V(0.63, 0.53, 1.06), V(0.63, 0.53, 1.66), 0.011)); put('oven', box(0.5, 0.012, 0.76, 0.004), 0.32, top + 0.008, 1.36);
  for (let k = 0; k < 5; k++) put(k === 2 ? 'copper' : 'oven', new THREE.CylinderGeometry(0.022, 0.026, 0.03, 18).rotateZ(Math.PI / 2), 0.612, 0.62, 1.06 + k * 0.15);
  for (const [x, z] of [[0.2, 1.17], [0.44, 1.17], [0.2, 1.55], [0.44, 1.55]]) { put('black', new THREE.TorusGeometry(0.075, 0.008, 6, 28).rotateX(Math.PI / 2), x, top + 0.026, z); for (let k = 0; k < 2; k++) put('black', new THREE.BoxGeometry(0.17, 0.008, 0.01).rotateY(k * Math.PI / 2), x, top + 0.03, z); }
  const kettle = frame(0.43, top + 0.034, 1.17); kettle('copper', lathe([[0, 0], [0.085, 0], [0.095, 0.03], [0.08, 0.09], [0.035, 0.12], [0, 0.125]], 32)); kettle('copper', rod(V(0.06, 0.05, 0), V(0.15, 0.1, 0), 0.018, 0.009)); kettle('oven', new THREE.TorusGeometry(0.07, 0.008, 8, 24, Math.PI), 0, 0.1, 0); kettle('oven', new THREE.SphereGeometry(0.014, 12, 8), 0, 0.133, 0);
  put('seat', lathe([[0, 0], [0.095, 0], [0.105, 0.02], [0.105, 0.1], [0.1, 0.106], [0.03, 0.125], [0, 0.128]], 36), 0.2, top + 0.034, 1.55); put('copper', new THREE.SphereGeometry(0.016, 12, 8), 0.2, top + 0.17, 1.55);
  // Sink under the window
  put('enamel', box(0.44, 0.2, 0.56, 0.02), 0.4, top - 0.085, 2.38); put('chrome', new THREE.BoxGeometry(0.34, 0.004, 0.46), 0.4, top + 0.0165, 2.38); put('copper', tube([V(0.12, top, 2.38), V(0.12, top + 0.24, 2.38), V(0.2, top + 0.31, 2.38), V(0.3, top + 0.24, 2.38)], 0.012, false, 30)); for (const s of [-1, 1]) put('copper', rod(V(0.12, top + 0.04, 2.38), V(0.12, top + 0.07, 2.38 + s * 0.07), 0.008));
  // Bread, jars, herbs
  put('block', projectUV(box(0.24, 0.02, 0.38, 0.006), 0.32), 0.36, top + 0.01, 2.98); put('dyed', tint(new THREE.SphereGeometry(0.09, 24, 14).scale(0.8, 0.55, 1.35), '#b87b42'), 0.35, top + 0.055, 2.96); for (let k = 0; k < 3; k++) put('dyed', tint(new THREE.BoxGeometry(0.1, 0.004, 0.012), '#ead2a4'), 0.35, top + 0.103, 2.9 + k * 0.055, 0.5);
  for (let k = 0; k < 4; k++) { const h = 0.18 - k * 0.028, z = 3.36 + k * 0.125; put('enamel', new THREE.CylinderGeometry(0.052, 0.052, h, 28), 0.15, top + h / 2, z); put('block', new THREE.CylinderGeometry(0.054, 0.054, 0.018, 28), 0.15, top + h + 0.009, z); }
  put('enamel', lathe([[0, 0], [0.07, 0], [0.13, 0.07], [0.135, 0.075], [0.12, 0.072], [0.06, 0.012], [0, 0.012]], 36), 0.4, top, 3.56); for (let k = 0; k < 7; k++) put('dyed', tint(new THREE.SphereGeometry(0.036, 16, 12), ['#d98a35', '#c9402f', '#d9a83a'][k % 3]), 0.4 + Math.cos(k * 1.05) * (k ? 0.06 : 0), top + (k ? 0.062 : 0.1), 3.56 + Math.sin(k * 1.05) * (k ? 0.06 : 0));
  for (const [z, seed] of [[1.98, 2], [2.76, 6]]) plant(kit, 0.09, y0 + 0.03, z, { size: 0.4, count: 9, seed });

  /* Copper pans over the stove, dishes on open shelves */
  at('copper', rod(V(-0.42, 0, 0), V(0.42, 0, 0), 0.009), 1.33, 1.72, 0.09); for (const s of [-0.4, 0.4]) at('copper', rod(V(s, 0, 0), V(s, 0, 0.09), 0.007), 1.33, 1.72, 0);
  for (const [k, r] of [0.13, 0.11, 0.09, 0.075].entries()) { const z = 1.02 + k * 0.215, y = 1.66 - 0.17 - r; at('copper', new THREE.CylinderGeometry(r, r * 0.92, 0.05, 36).rotateX(Math.PI / 2), z, y, 0.07); at('oven', new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.004, 32).rotateX(Math.PI / 2), z, y, 0.0965); at('black', box(0.022, 0.19, 0.012, 0.005), z, y + r + 0.08, 0.075); }
  for (const y of [1.3, 1.66, 2.02]) { at('block', projectUV(box(0.74, 0.03, 0.22, 0.005), 0.32), 3.52, y, 0.11); for (const s of [-0.3, 0.3]) at('copper', rod(V(s, -0.09, 0.005), V(s, -0.015, 0.17), 0.006), 3.52, y, 0); }
  for (let k = 0; k < 7; k++) at('enamel', new THREE.CylinderGeometry(0.09, 0.05, 0.012, 32), 3.3, 1.325 + k * 0.014, 0.12); for (let k = 0; k < 4; k++) at(k % 2 ? 'sage' : 'enamel', lathe([[0, 0], [0.035, 0], [0.075, 0.05], [0.07, 0.05], [0.03, 0.008], [0, 0.008]], 28), 3.54, 1.316 + k * 0.022, 0.12); at('butter', lathe([[0, 0], [0.05, 0], [0.065, 0.06], [0.04, 0.14], [0.05, 0.19], [0.042, 0.19], [0.03, 0.14], [0, 0.13]], 28), 3.76, 1.315, 0.12);
  // One mug on a hook for everyone who lives here, in their own colour
  plan.roster.forEach((who, i) => { const z = 3.24 + i * (0.56 / Math.max(3, plan.roster.length - 1)); at('dyed', tint(lathe([[0, 0], [0.034, 0], [0.04, 0.01], [0.041, 0.074], [0.036, 0.074], [0.034, 0.012], [0, 0.012]], 26), who.color), z, 1.675, 0.12); at('dyed', tint(new THREE.TorusGeometry(0.022, 0.0055, 8, 18), who.color), z - 0.042, 1.714, 0.12); });
  for (const [k, h] of [0.2, 0.15, 0.22, 0.17].entries()) { at('glass', new THREE.CylinderGeometry(0.045, 0.045, h, 24), 3.27 + k * 0.15, 2.035 + h / 2, 0.11); at('dyed', tint(new THREE.CylinderGeometry(0.041, 0.041, h * 0.7, 20), ['#c98f4e', '#6b3d26', '#e4d3a8', '#8c9b5a'][k]), 3.27 + k * 0.15, 2.037 + h * 0.35, 0.11); }

  /* A round-shouldered fridge */
  const fridge = frame(0.33, 0, 0.42); fridge('butter', box(0.6, 1.46, 0.62, 0.075), 0, 0.8, 0); fridge('oven', new THREE.BoxGeometry(0.52, 0.08, 0.54), 0, 0.04, 0); fridge('chrome', new THREE.BoxGeometry(0.006, 0.012, 0.56), 0.301, 1.12, 0); fridge('chrome', box(0.025, 0.05, 0.16, 0.01), 0.318, 1.3, 0.16); fridge('chrome', box(0.025, 0.05, 0.16, 0.01), 0.318, 1.02, 0.16);
  const notes = [['#f4efe2', 0.09, 0.9], ['#d8b0a0', -0.06, 0.82], ['#b9cbc4', 0.02, 0.66], ['#f0dca0', -0.15, 0.98]]; for (const [tone, z, y] of notes) { fridge('dyed', tint(new THREE.BoxGeometry(0.003, 0.09, 0.075).rotateX((z * 9) % 0.3), tone), 0.303, y, z); fridge('seat', new THREE.SphereGeometry(0.008, 8, 6), 0.307, y + 0.04, z); }
  plant(kit, 0.3, 1.53, 0.4, { size: 0.75, count: 12, seed: 4, pot: 'enamel' });

  /* Island: butcher block on turned legs, with a frame of lamps over it */
  const isle = frame(2.45, 0, 2.07); isle('block', projectUV(box(0.72, 0.06, 2.26, 0.012), 0.32, 'z'), 0, top - 0.03, 0); isle('sage', box(0.44, 0.52, 1.9, 0.01), 0.08, 0.38, 0); isle('oven', new THREE.BoxGeometry(0.4, 0.12, 1.84), 0.08, 0.06, 0);
  for (let k = 0; k < 4; k++) { isle('sage', box(0.014, 0.42, 0.42, 0.004), 0.305, 0.39, -0.69 + k * 0.46); isle('copper', new THREE.SphereGeometry(0.013, 12, 8), 0.322, 0.54, -0.69 + k * 0.46 + (k % 2 ? -0.16 : 0.16)); }
  for (const s of [-1, 1]) { put('black', rod(V(2.72, top, 2.07 + s * 0.98), V(2.72, 1.72, 2.07 + s * 0.98), 0.011)); put('black', rod(V(2.72, 1.72, 2.07 + s * 0.98), V(2.45, 1.72, 2.07 + s * 0.98), 0.011)); } put('black', rod(V(2.45, 1.72, 1.07), V(2.45, 1.72, 3.07), 0.012));
  for (const z of [1.45, 2.07, 2.69]) { put('black', rod(V(2.45, 1.72, z), V(2.45, 1.6, z), 0.004)); put('enamel', lathe([[0.02, 0.13], [0.035, 0.11], [0.06, 0.06], [0.125, 0], [0.118, 0], [0.052, 0.055], [0.02, 0.1]], 36), 2.45, 1.47, z); put('glow', new THREE.SphereGeometry(0.03, 16, 12), 2.45, 1.5, z); }
  lamp(2.45, 1.44, 1.45, { color: 0xffd6a0, power: 1.3, reach: 4.4 }); lamp(2.45, 1.44, 2.69, { color: 0xffd6a0, power: 1.3, reach: 4.4 }); lamp(0.35, 1.9, 2.4, { color: 0xffd6a0, power: 0.7, reach: 3.4 }); shines('glow', { low: 0.1, high: 1.7 });
  for (const x of [1.62, 3.27]) for (const z of [1.35, 2.15, 2.95]) stool(kit, x, z, 0.5, { radius: 0.165, seat: 'seat', leg: 'black', pad: 0.045 });
  // On it: cake under glass, a cloth, a cup in use
  put('enamel', lathe([[0, 0], [0.07, 0], [0.02, 0.02], [0.02, 0.07], [0.15, 0.085], [0.15, 0.095], [0, 0.095]], 40), 2.5, top, 1.3); put('dyed', tint(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 36, 1, false, 0.5, TAU - 1), '#8a4f2c'), 2.5, top + 0.13, 1.3); put('dyed', tint(new THREE.CylinderGeometry(0.102, 0.102, 0.016, 36, 1, false, 0.5, TAU - 1), '#f1dfc6'), 2.5, top + 0.172, 1.3); put('glass', new THREE.SphereGeometry(0.13, 32, 14, 0, TAU, 0, Math.PI / 2), 2.5, top + 0.095, 1.3); put('copper', new THREE.SphereGeometry(0.014, 12, 8), 2.5, top + 0.236, 1.3);
  mug(kit, 2.24, top, 2.24, 'sage'); put('gingham', projectUV(new THREE.BoxGeometry(0.3, 0.004, 0.42), 1), 2.56, top + 0.002, 1.98, 0.2); for (let k = 0; k < 3; k++) put('dyed', tint(new THREE.SphereGeometry(0.035, 16, 12), ['#a9b84f', '#c9402f', '#d98a35'][k]), 2.54 + k * 0.05, top + 0.035, 1.95 + (k % 2) * 0.07);

  /* Coffee machine at the end of the island, and the step to reach it */
  const M = frame(2.45, top, 2.95); M('seat', box(0.4, 0.3, 0.3, 0.035), 0, 0.27, 0); M('chrome', box(0.42, 0.045, 0.36, 0.012), 0, 0.03, 0.02); M('chrome', box(0.4, 0.03, 0.31, 0.008), 0, 0.43, 0); for (const s of [-1, 1]) M('chrome', box(0.05, 0.1, 0.2, 0.01), s * 0.16, 0.09, -0.02);
  for (const s of [-1, 1]) { M('chrome', new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20), s * 0.09, 0.135, 0.12); M('oven', rod(V(s * 0.09, 0.12, 0.13), V(s * 0.09, 0.11, 0.24), 0.011)); M('enamel', lathe([[0, 0], [0.026, 0], [0.032, 0.05], [0.028, 0.05], [0, 0.008]], 20), s * 0.09, 0.053, 0.12); } M('copper', new THREE.CircleGeometry(0.035, 24), 0, 0.32, 0.151); M('oven', new THREE.BoxGeometry(0.003, 0.026, 0.002), 0, 0.328, 0.153);
  for (let k = 0; k < 4; k++) M('enamel', lathe([[0, 0], [0.026, 0], [0.032, 0.05], [0.028, 0.05], [0, 0.008]], 18), -0.12 + k * 0.08, 0.447, -0.04); M('chrome', rod(V(0.2, 0.3, 0.1), V(0.24, 0.13, 0.15), 0.006));
  put('block', projectUV(box(0.6, 0.04, 0.44, 0.008), 0.32), 2.45, 0.28, 3.64); for (const s of [-1, 1]) { put('sage', box(0.035, 0.26, 0.4, 0.006), 2.45 + s * 0.26, 0.13, 3.64); } put('sage', box(0.5, 0.05, 0.03, 0.006), 2.45, 0.13, 3.64);
  // A menu on a small slate, and a mat by the sink
  const slate = mesh(std({ map: canvas(200, 260, (c, w, h) => { c.fillStyle = '#262b2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#efe8d6'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(100, 88, 34, 0.1, Math.PI - 0.1); c.lineTo(66, 80); c.lineTo(134, 80); c.stroke(); c.beginPath(); c.arc(142, 96, 14, -1.2, 1.4); c.stroke(); for (const x of [84, 100, 116]) { c.beginPath(); c.moveTo(x, 66); c.quadraticCurveTo(x + 9, 54, x, 42); c.stroke(); } c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(44, 158 + k * 24); c.lineTo(110 + (k % 2) * 26, 158 + k * 24); c.stroke(); } }), roughness: 0.9 }), new THREE.PlaneGeometry(0.3, 0.4), root); slate.position.set(0.022, 1.98, 0.42); slate.rotation.y = Math.PI / 2; at('block', box(0.34, 0.44, 0.018, 0.004), 0.42, 1.98, 0.01);
  put('gingham', projectUV(box(0.5, 0.012, 0.95, 0.004), 0.6), 0.95, 0.007, 2.4);

  /* Steam from the machine */
  const steam = [0, 1, 2].map((k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.userData = { shine: true, k: k / 3 }; root.add(m); return m; });
  let time = 0;
  return {
    rugs: [[0.95, 2.4, 0.25, 0.475, 0.013]],
    windows: [{ u: (u(z0) + u(z1)) / 2, half: (z1 - z0) / 2, y0, y1 }],
    stations: { machine({ busy, dt, calm }) { if (!calm) time += dt * 0.55; for (const m of steam) { const t = (time + m.userData.k) % 1; m.position.set(2.45 + 0.09 + Math.sin(t * 6) * 0.015, top + 0.1 + t * 0.42, 3.12); m.scale.setScalar(0.4 + t * 1.3); m.material.opacity = busy * 0.32 * Math.sin(t * Math.PI); } } },
  };
}
