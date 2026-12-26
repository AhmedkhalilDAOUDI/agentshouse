import * as THREE from 'three';
import { V, TAU, bed, box, buttoned, canvas, cushion, mug, noise, outdoors, plant, pole, projectUV, rod, seeded, shell, stack, stool, tube } from './parts.js';
import { boards } from '../textures.js';

// Julia’s study: dark panelling, a fire, and the desk the house is coordinated from.
const CLOTH = ['#23392f', '#2f4a3a', '#5a2a3c', '#7d4867', '#3a2a22', '#7a5a34', '#a98b5f', '#c2ac7e', '#2b3340', '#4b3a2c', '#8a6a44', '#612f2a'];
const WINDOW = { u: 1.78, half: 0.34, y0: 1.3, spring: 2.45 };   // u runs from the garden end of the wall

export function build(kit, zone, plan) {
  const { mat, std, put, tint, lathe, frame, materials, mesh, mover, lamp, shines, textures, bookcase, panelled, root } = kit;
  materials({
    paint: { ...textures.plaster, color: 0x3f6250, bumpScale: 0.4, roughness: 0.92, shadowSide: THREE.DoubleSide },
    floor: { map: boards([104, 66, 42], { count: 9, repeat: 1.5, contrast: 0.26 }), roughness: 0.42 },
    walnut: { map: textures.grain, color: 0xc08a68, roughness: 0.42 }, panel: { map: textures.grain, color: 0x7d5a46, roughness: 0.5 },
    moss: { color: 0x4a5c3c, roughness: 0.92, bumpMap: textures.weave, bumpScale: 0.9, side: THREE.DoubleSide }, plum: { color: 0x6d3b58, roughness: 0.85, bumpMap: textures.weave, bumpScale: 0.7, side: THREE.DoubleSide },
    velvet: { color: 0x2f5341, roughness: 0.75, bumpMap: textures.weave, bumpScale: 0.3, side: THREE.DoubleSide }, linen: { color: 0xece2cf, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.5 },
    marble: { color: 0xcfc6b8, roughness: 0.35 }, brick: { color: 0x2a211d, roughness: 1 }, blotter: { color: 0x3b2433, roughness: 0.8, bumpMap: textures.weave, bumpScale: 0.4 },
    glass: { color: 0xdfe9e2, roughness: 0.04, transparent: true, opacity: 0.12, depthWrite: false }, silk: { color: 0xf5dfb8, emissive: 0xffc988, emissiveIntensity: 1, roughness: 0.9, side: THREE.DoubleSide },
    glow: { color: 0xffe6bf, emissive: 0xffc88a, emissiveIntensity: 1 }, ember: { color: 0x2a0f08, emissive: 0xff5a1c, emissiveIntensity: 1, roughness: 1 },
  });
  const D = zone.box[3] - zone.box[2], H = zone.height, hole = new THREE.Path(), { u: wu, half, y0, spring } = WINDOW;
  hole.moveTo(wu - half, y0); hole.lineTo(wu - half, spring); hole.absarc(wu, spring, half, Math.PI, 0, true); hole.lineTo(wu + half, y0); hole.closePath();
  const { on } = shell(kit, zone, { wall: 'paint', floor: 'floor', holes: [hole] }), plank = (w, h, d, r = 0.005, grain = 'x') => projectUV(r ? box(w, h, d, r) : new THREE.BoxGeometry(w, h, d), 0.9, grain);

  /* Panelling to shoulder height, a rail, and a cornice */
  const DADO = 1.18;
  on('panel', plank(D, DADO, 0.02, 0), D / 2, DADO / 2, 0.01);
  for (let i = 0; i < 9; i++) { const w = D / 9; panelled(on, w - 0.05, DADO - 0.3, (i + 0.5) * w, DADO / 2 + 0.05, 0.026, 0.03); }
  on('walnut', plank(D, 0.13, 0.035), D / 2, 0.065, 0.018); on('walnut', plank(D, 0.05, 0.06), D / 2, DADO + 0.02, 0.03); on('walnut', plank(D, 0.02, 0.085), D / 2, DADO + 0.05, 0.042);
  for (const [drop, out] of [[0, 0.11], [0.05, 0.07], [0.09, 0.03]]) on('walnut', plank(D, 0.05, out), D / 2, H - 0.03 - drop, out / 2);

  /* Window by the fireside chair: leaded, narrow, with a deep sill */
  on('walnut', tube([V(wu - half - 0.03, y0, 0), V(wu - half - 0.03, spring, 0), ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 - i / 10); return V(wu + Math.cos(a) * (half + 0.03), spring + Math.sin(a) * (half + 0.03), 0); }), V(wu + half + 0.03, y0, 0)], 0.032, false, 70), 0, 0, 0.015);
  on('walnut', plank(half * 2 + 0.2, 0.035, 0.16), wu, y0 - 0.015, 0.06);
  for (let i = -1; i <= 1; i++) on('black', new THREE.BoxGeometry(0.012, spring - y0 + (i ? half * 0.86 : half), 0.02), wu + i * half / 2, y0 + (spring - y0 + (i ? half * 0.86 : half)) / 2, -0.09);
  for (let j = 1; j < 9; j++) { const y = y0 + j * 0.165, wide = y > spring ? Math.sqrt(Math.max(0, half ** 2 - (y - spring) ** 2)) : half; on('black', new THREE.BoxGeometry(wide * 2, 0.009, 0.018), wu, y, -0.09); }
  // Twigs outside, turned to face this wall
  { const real = kit.put; const turned = { ...kit, put: (m, g) => real(m, g.rotateY(Math.PI / 2), 0, 0, D) }; outdoors(turned, wu - half - 0.05, wu + half + 0.05, y0, spring + half, 47); }
  plant(kit, 0.09, y0 + 0.004, D - wu + 0.16, { size: 0.42, kind: 'spire', count: 9, pot: 'brass' });

  /* Fireplace */
  const F = D - 1.8, fire = (m, g, u = 0, v = 0, w = 0) => on(m, g, F + u, v, w);
  fire('marble', box(1.44, 0.035, 0.62, 0.008), 0, 0.018, 0.31);
  for (const s of [-1, 1]) { fire('marble', box(0.2, 1.0, 0.24, 0.008), s * 0.56, 0.53, 0.12); fire('marble', box(0.24, 0.1, 0.28, 0.008), s * 0.56, 0.08, 0.14); fire('marble', box(0.24, 0.05, 0.28, 0.008), s * 0.56, 1.02, 0.14); fire('marble', box(0.11, 0.72, 0.012, 0.004), s * 0.56, 0.54, 0.246); }
  const front = new THREE.Shape(); front.moveTo(-0.46, 0); front.lineTo(-0.46, 1.08); front.lineTo(0.46, 1.08); front.lineTo(0.46, 0); front.lineTo(0.38, 0); front.lineTo(0.38, 0.5); front.absarc(0, 0.5, 0.38, 0, Math.PI, false); front.lineTo(-0.38, 0); front.closePath();
  fire('marble', new THREE.ExtrudeGeometry(front, { depth: 0.18, bevelEnabled: false, curveSegments: 28 }), 0, 0.03, 0.02);
  fire('brick', new THREE.BoxGeometry(0.92, 0.95, 0.01), 0, 0.5, 0.032); for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) fire('dyed', tint(new THREE.BoxGeometry(0.15, 0.075, 0.01), ['#3a2a24', '#443029', '#33251f'][(i * 2 + j) % 3]), -0.32 + i * 0.16 + (j % 2) * 0.05, 0.08 + j * 0.088, 0.036);
  fire('walnut', plank(1.52, 0.06, 0.36, 0.01), 0, 1.15, 0.18); fire('walnut', plank(1.44, 0.05, 0.31, 0.01), 0, 1.095, 0.155);
  for (let i = 0; i < 3; i++) fire('bark', new THREE.CylinderGeometry(0.036, 0.042, 0.46, 10).rotateZ(Math.PI / 2 + (i - 1) * 0.28), (i - 1) * 0.02, 0.13 + (i === 1 ? 0.075 : 0), 0.13 + i * 0.022);
  fire('ember', new THREE.IcosahedronGeometry(0.16, 1).scale(1.25, 0.22, 0.42), 0, 0.075, 0.13);
  for (const s of [-1, 1]) fire('brass', rod(V(s * 0.27, 0.04, 0), V(s * 0.27, 0.26, 0), 0.011), 0, 0, 0.23); fire('brass', rod(V(-0.36, 0.12, 0), V(0.36, 0.12, 0), 0.007), 0, 0, 0.23);
  fire('brass', tube([V(-0.5, 0.09, 0), V(-0.5, 0.09, 0.2), V(0.5, 0.09, 0.2), V(0.5, 0.09, 0)], 0.009, false, 40), 0, 0, 0.34);
  // Flames: three layers of drawn fire that sway out of step
  const flames = [0, 1, 2].map((i) => {
    const s = new THREE.Shape(), w = 0.15 - i * 0.035, h = 0.4 - i * 0.09; s.moveTo(-w, 0); s.bezierCurveTo(-w * 1.3, h * 0.45, -w * 0.3, h * 0.5, -w * 0.1, h); s.bezierCurveTo(w * 0.15, h * 0.62, w * 1.35, h * 0.5, w, 0); s.closePath();
    const material = new THREE.MeshBasicMaterial({ color: [0xe8501a, 0xff9a35, 0xffe39a][i], transparent: true, opacity: [0.85, 0.9, 0.95][i], side: THREE.DoubleSide, toneMapped: false });
    return [-0.12, 0.02, 0.13].map((x, k) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), material); m.position.set(0.14 + i * 0.012, 0.1, 1.8 - x); m.rotation.y = Math.PI / 2; m.userData = { shine: true, k: k * 2.1 + i, tall: [0.8, 1.1, 0.72][k] }; root.add(m); return m; });
  }).flat();
  const hearth = lamp(0.42, 0.42, 1.8, { color: 0xff8a45, power: 2.8, reach: 5.2, group: 'fire' });
  // Above the mantel: an evening landscape in an oval frame, a clock, candles
  const view = canvas(420, 520, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1d2a3c'); g.addColorStop(0.45, '#7d5a63'); g.addColorStop(0.62, '#d89a66'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#f3dfb0'; c.beginPath(); c.arc(w * 0.62, h * 0.3, 26, 0, TAU); c.fill(); const q = seeded(3); for (let k = 0; k < 4; k++) { c.fillStyle = ['#4d4452', '#34343f', '#22302a', '#141d19'][k]; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.62 + k * 0.08) - noise(x / 60 + k * 9, k * 7) * 60 - (k === 2 ? noise(x / 6, 3) * 26 : 0)); c.lineTo(w, h); c.fill(); } c.globalAlpha = 0.25; c.fillStyle = '#f0c890'; for (let i = 0; i < 26; i++) c.fillRect(w * 0.5 + (q() - 0.3) * 120, h * (0.86 + q() * 0.12), 20 + q() * 40, 2); });
  const oval = mesh(std({ map: view, roughness: 0.55 }), new THREE.CircleGeometry(1, 48).scale(0.3, 0.4, 1), root); oval.position.set(0.034, 1.98, 1.8); oval.rotation.y = Math.PI / 2;
  fire('brass', new THREE.TorusGeometry(1, 0.075, 8, 60).scale(0.32, 0.42, 0.32), 0, 1.98, 0.03); fire('brass', box(0.24, 0.02, 0.05, 0.006), 0, 2.5, 0.13); fire('brass', rod(V(0, 2.44, 0.01), V(0, 2.5, 0.12), 0.006));
  fire('walnut', lathe([[0, 0], [0.09, 0], [0.09, 0.02], [0.07, 0.03], [0.07, 0.16], [0.05, 0.2], [0, 0.21]], 4).rotateY(Math.PI / 4), 0, 1.18, 0.2); fire('marble', new THREE.CircleGeometry(0.036, 24), 0, 1.28, 0.252); fire('black', new THREE.BoxGeometry(0.003, 0.024, 0.002), 0, 1.29, 0.254);
  for (const u of [-0.56, -0.44, 0.52]) { const h = u === -0.44 ? 0.13 : 0.18; fire('brass', lathe([[0, 0], [0.036, 0], [0.036, 0.008], [0.01, 0.016], [0.01, 0.05], [0.02, 0.056], [0, 0.056]], 20), u, 1.18, 0.18); fire('linen', new THREE.CylinderGeometry(0.011, 0.012, h, 12), u, 1.236 + h / 2, 0.18); fire('glow', new THREE.SphereGeometry(0.009, 10, 8).scale(1, 1.8, 1), u, 1.25 + h, 0.18); }
  stack(kit, 0.2, 1.18, 1.52, ['#5a2a3c', '#a98b5f', '#23392f'], { w: 0.14, d: 0.19 });

  /* Glass-fronted bookcase */
  const tall = 3.12, wide = 1.06, shelfAt = (m, g, u, v, w) => on(m, g, D - wide - 0.01 + u, v, w), { shelve } = kit.shelving(seeded(21), CLOTH);
  shelfAt('panel', plank(wide, 0.62, 0.3, 0), wide / 2, 0.31, 0.15); for (const s of [0.27, 0.79]) { panelled(shelfAt, 0.48, 0.5, s, 0.33, 0.304); shelfAt('brass', new THREE.SphereGeometry(0.013, 12, 8), s + (s < 0.5 ? 0.19 : -0.19), 0.36, 0.33); }
  shelfAt('walnut', plank(wide + 0.02, 0.035, 0.34), wide / 2, 0.635, 0.17);
  bookcase((m, g, u, v, w) => shelfAt(m, g, u, v + 0.65, w), { width: wide, height: tall - 0.65, depth: 0.26, bays: 2, rows: 6 }, (u0, u1, v, clear, i, j) => {
    const at = (m, g, u, y, w) => shelfAt(m, g, u, y + 0.65, w);
    if (i + j * 2 === 5) { at('brass', new THREE.SphereGeometry(0.075, 24, 18), (u0 + u1) / 2, v + 0.14, 0.14); at('walnut', new THREE.CylinderGeometry(0.05, 0.06, 0.05, 20), (u0 + u1) / 2, v + 0.025, 0.14); return; }
    shelve(at, u0, u1, v, clear, 0.235);
  });
  for (const i of [0, 1]) { const u = 0.045 + i * 0.5075; shelfAt('glass', new THREE.PlaneGeometry(0.45, tall - 0.75), u + 0.24, 0.65 + (tall - 0.65) / 2, 0.275); for (let k = 1; k < 3; k++) shelfAt('brass', new THREE.BoxGeometry(0.006, tall - 0.72, 0.006), u + k * 0.16, 0.65 + (tall - 0.65) / 2, 0.278); }
  shelfAt('walnut', plank(wide + 0.08, 0.06, 0.34, 0.012), wide / 2, tall + 0.02, 0.17);
  for (const u of [0.28, 0.79]) { shelfAt('brass', new THREE.CylinderGeometry(0.018, 0.018, 0.24, 14).rotateZ(Math.PI / 2), u, tall + 0.07, 0.4); shelfAt('brass', rod(V(0, 0.05, 0.2), V(0, 0.07, 0.4), 0.006), u, tall, 0); shelfAt('glow', new THREE.BoxGeometry(0.22, 0.006, 0.016), u, tall + 0.051, 0.4); }
  lamp(0.55, tall - 0.12, 0.54, { color: 0xffcf96, power: 1.1, reach: 3.6 });

  /* The coordination desk. Its front faces the room; a switchboard holds one lamp for everybody at home. */
  const top = 0.74, desk = frame(2.28, 0, 1.49);
  desk('walnut', plank(1.52, 0.035, 0.62, 0.01), 0, top - 0.018, 0); desk('blotter', projectUV(box(0.72, 0.004, 0.36, 0.002), 5), 0.06, top + 0.002, -0.06);
  desk('brass', new THREE.BoxGeometry(1.5, 0.006, 0.004), 0, top - 0.03, 0.31);
  for (const s of [-1, 1]) { desk('panel', plank(0.4, top - 0.09, 0.54, 0.006), s * 0.53, (top - 0.09) / 2 + 0.05, 0); desk('walnut', plank(0.44, 0.06, 0.58, 0.008), s * 0.53, 0.03, 0); panelled((m, g, u, v, w) => desk(m, g, s * 0.53 + u, v, w), 0.36, 0.52, 0, 0.36, 0.276); for (let i = 0; i < 3; i++) desk('walnut', plank(0.34, 0.17, 0.014), s * 0.53, 0.18 + i * 0.19, -0.276); }
  desk('panel', plank(0.66, 0.5, 0.02), 0, 0.42, 0.2); panelled(desk, 0.62, 0.46, 0, 0.42, 0.214);
  desk('brass', new THREE.TorusGeometry(0.1, 0.007, 8, 40), 0, 0.42, 0.232); desk('brass', new THREE.CircleGeometry(0.03, 24), 0, 0.42, 0.23);
  // Switchboard
  const people = plan.roster, bw = Math.min(0.5, 0.12 + people.length * 0.075), bx = 2.28 + 0.74 - bw / 2 - 0.02, board = frame(bx, top, 1.52, 0.12);
  board('walnut', plank(bw, 0.24, 0.13, 0.012), 0, 0.12, 0); board('brass', box(bw - 0.03, 0.2, 0.008, 0.003), 0, 0.12, 0.067); board('brass', box(bw - 0.03, 0.2, 0.008, 0.003), 0, 0.12, -0.067);
  const signals = people.map((who, i) => {
    const u = (i - (people.length - 1) / 2) * ((bw - 0.08) / people.length), material = std({ color: who.color, emissive: who.color, emissiveIntensity: 1, roughness: 0.3 }), g = new THREE.Group(); g.position.set(bx, top, 1.52); g.rotation.y = 0.12; root.add(g);
    for (const s of [-1, 1]) { mesh(material, new THREE.SphereGeometry(0.0155, 18, 12), g).position.set(u, 0.165, s * 0.072); board('black', new THREE.CylinderGeometry(0.011, 0.011, 0.004, 16).rotateX(Math.PI / 2), u, 0.1, s * 0.072); board('black', new THREE.CylinderGeometry(0.011, 0.011, 0.004, 16).rotateX(Math.PI / 2), u, 0.058, s * 0.072); }
    g.traverse((o) => { o.userData.shine = true; });
    return { id: who.id, material };
  });
  for (let i = 0; i + 1 < people.length; i += 2) { const step = (bw - 0.08) / people.length, u = (i - (people.length - 1) / 2) * step; board('dyed', tint(tube([V(u, 0.1, 0.072), V(u, 0.08, 0.12), V(u + step / 2, 0.035, 0.13), V(u + step, 0.05, 0.12), V(u + step, 0.1, 0.072)], 0.0042, false, 26), '#7d4867')); }
  // Lamp, letters, bell, ink
  const L = frame(1.7, top, 1.62); L('brass', lathe([[0, 0], [0.07, 0], [0.07, 0.01], [0.02, 0.025], [0.011, 0.05], [0.011, 0.28], [0, 0.28]], 28)); L('silk', new THREE.CylinderGeometry(0.06, 0.11, 0.13, 32, 1, true), 0, 0.32, 0); L('plum', new THREE.TorusGeometry(0.11, 0.004, 6, 36).rotateX(Math.PI / 2), 0, 0.256, 0);
  lamp(1.7, top + 0.36, 1.6, { color: 0xffc888, power: 1.1, reach: 3.4 });
  const paper = [[0.0, 0.05, '#efe5cf'], [-0.03, 0.24, '#e6d8b8'], [0.02, -0.14, '#f3ebd8']]; paper.forEach(([u, a, tone], i) => desk('dyed', tint(new THREE.BoxGeometry(0.2, 0.002, 0.27).rotateY(a), tone), u, top + 0.006 + i * 0.002, -0.05)); for (let i = 0; i < 8; i++) desk('ink', new THREE.BoxGeometry(0.13 - (i % 3) * 0.03, 0.001, 0.003).rotateY(-0.14), 0.02 + (i % 3) * -0.012, top + 0.0115, -0.13 + i * 0.022);
  stack(kit, 1.94, top, 1.66, ['#7d4867', '#c2ac7e', '#23392f'], { w: 0.2, d: 0.14 }); mug(kit, 2.66, top, 1.32, 'marble', 0.6);
  desk('brass', new THREE.SphereGeometry(0.034, 20, 10, 0, TAU, 0, Math.PI / 2), 0.21, top + 0.01, 0.21); desk('walnut', new THREE.CylinderGeometry(0.042, 0.042, 0.012, 24), 0.21, top + 0.006, 0.21); desk('brass', new THREE.SphereGeometry(0.007, 8, 6), 0.21, top + 0.05, 0.21);
  // Her chair: a buttoned back on turned legs
  const chair = frame(2.35, 0, 0.87); chair('plum', projectUV(cushion(0.4, 0.38, 0.07, buttoned(0.13, 0.012), { rim: 0.06, segments: 32 }), 4), 0, 0.43, 0); chair('walnut', plank(0.4, 0.05, 0.38, 0.012), 0, 0.41, 0);
  const back = new THREE.Shape(); back.moveTo(-0.17, 0); back.lineTo(-0.2, 0.26); back.quadraticCurveTo(-0.19, 0.42, 0, 0.45); back.quadraticCurveTo(0.19, 0.42, 0.2, 0.26); back.lineTo(0.17, 0); back.closePath(); chair('walnut', projectUV(new THREE.ExtrudeGeometry(back, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 }).rotateX(-0.12), 0.9), 0, 0.5, -0.24); chair('plum', projectUV(cushion(0.3, 0.32, 0.035, buttoned(0.1, 0.012), { rim: 0.05, segments: 28 }).rotateX(Math.PI / 2 - 0.12), 4), 0, 0.7, -0.225);
  for (const [x, z] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]]) chair('walnut', lathe([[0, 0], [0.012, 0], [0.016, 0.08], [0.011, 0.1], [0.02, 0.2], [0.014, 0.3], [0.022, 0.4], [0, 0.4]], 12), x, 0, z);

  /* House board: who is where, one coloured token on each line */
  const B = frame(4.36, 0, 0.4), bh = 0.7; for (const s of [-1, 1]) { B('walnut', plank(0.035, 1.04, 0.035, 0.006, 'y'), s * 0.33, 0.52, 0); B('walnut', plank(0.045, 0.03, 0.12, 0.008), s * 0.33, 0.016, 0); B('brass', new THREE.SphereGeometry(0.02, 14, 10), s * 0.33, 1.05, 0); }
  B('walnut', plank(0.64, bh + 0.05, 0.022), 0, 0.655, 0); B('velvet', projectUV(new THREE.BoxGeometry(0.58, bh - 0.02, 0.004), 6), 0, 0.655, 0.012);
  const tokens = people.map((who, i) => { const y = 0.655 + bh / 2 - 0.085 - i * ((bh - 0.12) / Math.max(4, people.length)); B('brass', new THREE.BoxGeometry(0.5, 0.004, 0.004), 0, y, 0.017); for (let k = 0; k < 7; k++) B('brass', new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8).rotateX(Math.PI / 2), -0.24 + k * 0.08, y, 0.018); const m = mesh(std({ color: who.color, roughness: 0.4 }), new THREE.CylinderGeometry(0.03, 0.03, 0.014, 28).rotateX(Math.PI / 2), mover(new THREE.Group())); m.position.set(4.36 - 0.24, y, 0.425); return { id: who.id, m, goal: 0 }; });

  /* Wing armchair at the fire, turned into the room */
  const A = frame(0.76, 0, 3.0, 1.15);
  A('velvet', projectUV(cushion(0.52, 0.52, 0.13, undefined, { rim: 0.06, segments: 24 }), 4), 0, 0.29, 0.05); A('walnut', plank(0.62, 0.13, 0.58, 0.02), 0, 0.225, 0.0);
  const wing = new THREE.Shape(); wing.moveTo(-0.3, 0); wing.lineTo(-0.33, 0.5); wing.quadraticCurveTo(-0.3, 0.68, 0, 0.7); wing.quadraticCurveTo(0.3, 0.68, 0.33, 0.5); wing.lineTo(0.3, 0); wing.closePath();
  A('velvet', projectUV(new THREE.ExtrudeGeometry(wing, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 16 }).rotateX(-0.12), 4), 0, 0.27, -0.32); A('velvet', projectUV(cushion(0.44, 0.44, 0.05, buttoned(0.125, 0.02), { rim: 0.06, segments: 36 }).rotateX(Math.PI / 2 - 0.12), 4), 0, 0.68, -0.235);
  for (const s of [-1, 1]) { A('velvet', projectUV(box(0.1, 0.24, 0.5, 0.045), 4), s * 0.29, 0.4, 0); A('velvet', projectUV(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 18).rotateX(Math.PI / 2), 4), s * 0.29, 0.53, 0.01); A('velvet', projectUV(box(0.07, 0.36, 0.2, 0.033), 4), s * 0.31, 0.74, -0.2); for (const w of [-0.24, 0.25]) A('walnut', new THREE.CylinderGeometry(0.02, 0.012, 0.16, 12), s * 0.25, 0.08, w); }
  A('plum', projectUV(cushion(0.28, 0.26, 0.07, undefined, { rim: 0.1, segments: 16 }).rotateX(1.1), 5), 0.13, 0.52, -0.12);
  stool(kit, 2.55, 2.18, 0.4, { radius: 0.19, seat: 'plum', leg: 'walnut', pad: 0.09 });

  /* Bed under a crown of velvet */
  const bz = 4.12, half2 = 0.62;
  put('walnut', plank(2.02, 0.2, 0.05, 0.01), 1.12, 0.27, bz - half2 + 0.02); put('walnut', plank(2.02, 0.2, 0.05, 0.01), 1.12, 0.27, bz + half2 - 0.02); put('panel', plank(1.98, 0.12, half2 * 2 - 0.08, 0), 1.1, 0.27, bz);
  const sleigh = (tall, curl) => { const s = new THREE.Shape(), pts = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([curl * t ** 3, 0.12 + t * tall]); } pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x - 0.024, y)); pts.toReversed().forEach(([x, y]) => s.lineTo(x + 0.024, y)); return new THREE.ExtrudeGeometry(s, { depth: half2 * 2, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }).translate(0, 0, -half2); };
  put('walnut', projectUV(sleigh(0.86, -0.02), 0.9, 'z'), 0.1, 0, bz); put('walnut', projectUV(sleigh(0.48, 0.09), 0.9, 'z'), 2.13, 0, bz); put('walnut', projectUV(new THREE.CylinderGeometry(0.036, 0.036, half2 * 2 + 0.03, 18).rotateX(Math.PI / 2), 0.9, 'z'), 2.23, 0.61, bz);
  const sleep = bed(kit, { x: 0.1, z: bz, wide: 1.1, top: 0.455, sheet: 'linen', blanket: 'moss', throwing: 'plum', pillows: [-0.26, 0.26], pillowWide: 0.48 });
  const crownY = 2.62; put('walnut', projectUV(new THREE.CylinderGeometry(0.34, 0.32, 0.09, 40, 1, false, 0, Math.PI), 0.9), 0.01, crownY, bz); put('brass', new THREE.TorusGeometry(0.345, 0.01, 8, 40, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), 0.01, crownY + 0.045, bz); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI; put('brass', new THREE.SphereGeometry(0.018, 12, 8), 0.01 + Math.sin(a) * 0.335, crownY + 0.065, bz + Math.cos(a) * 0.335); }
  for (const s of [-1, 1]) {   // drapes: gathered at the crown, tied back by the headboard
    const g = new THREE.PlaneGeometry(1, 1, 44, 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, v = 0.5 - p.getY(i), a = t * Math.PI / 2, pull = Math.sin(Math.min(1, v / 0.72) * Math.PI / 2), fold = Math.cos(t * Math.PI * 9) * (0.012 + v * 0.016), wx = 0.02 + Math.cos(a) * 0 + Math.sin(a) * 0.33, tieX = 0.05 + t * 0.12; const x = THREE.MathUtils.lerp(wx, v < 0.72 ? tieX : tieX + (v - 0.72) * 0.35 * t, pull), z = THREE.MathUtils.lerp(Math.cos(a) * 0.33, 0.6 + (1 - t) * 0.03, pull); p.setXYZ(i, x + fold * 0.8, crownY - 0.03 - v * 2.2, bz + s * (z + fold)); }
    g.computeVertexNormals(); put('velvet', projectUV(g, 4), 0, 0, 0); put('brass', new THREE.TorusGeometry(0.065, 0.009, 8, 24).rotateX(Math.PI / 2).scale(1.35, 1, 0.8), 0.12, crownY - 0.03 - 1.58, bz + s * 0.61);
  }
  // Reading lamp with a silk shade
  pole(kit, 4.25, 3.65, 1.24, { base: 0.13 }); const pleats = new THREE.CylinderGeometry(0.1, 0.18, 0.24, 48, 1, true); put('silk', pleats, 4.25, 1.36, 3.65); for (const [y, r] of [[1.24, 0.181], [1.48, 0.101]]) put('plum', new THREE.TorusGeometry(r, 0.006, 6, 40).rotateX(Math.PI / 2), 4.25, y, 3.65); put('glow', new THREE.SphereGeometry(0.04, 16, 12), 4.25, 1.34, 3.65);
  lamp(4.25, 1.5, 3.65, { color: 0xffc98c, power: 3.0, reach: 6.5 });
  shines('silk', { low: 0.06, high: 0.8 }); shines('glow', { low: 0.1, high: 1.6 });

  /* Rug: moss, bordered, worn in the middle */
  const RW = 2.2, RD = 1.75, rug = canvas(660, 525, (c, w, h) => { c.fillStyle = '#26382c'; c.fillRect(0, 0, w, h); const ring = (i, tone) => { c.fillStyle = tone; c.fillRect(i, i, w - 2 * i, h - 2 * i); }; ring(14, '#b99f6b'); ring(20, '#4c2438'); c.fillStyle = '#b99f6b'; for (let x = 42; x < w - 30; x += 30) for (const y of [44, h - 44]) { c.beginPath(); c.ellipse(x, y, 9, 5, x % 60 ? 0.7 : -0.7, 0, TAU); c.fill(); } for (let y = 74; y < h - 60; y += 30) for (const x of [44, w - 44]) { c.beginPath(); c.ellipse(x, y, 5, 9, y % 60 ? 0.7 : -0.7, 0, TAU); c.fill(); } ring(68, '#b99f6b'); ring(73, '#35503f'); c.strokeStyle = '#7f8f5f'; c.lineWidth = 2; for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const x = 104 + i * 41, y = 104 + j * 40; c.beginPath(); c.moveTo(x, y + 11); c.quadraticCurveTo(x + (j % 2 ? 9 : -9), y, x, y - 11); c.stroke(); c.fillStyle = (i + j) % 3 ? '#b99f6b' : '#a05a72'; c.beginPath(); c.arc(x, y - 12, 4, 0, TAU); c.fill(); }
    const px = c.getImageData(0, 0, w, h); for (let i = 0; i < px.data.length; i += 4) { const k = (i / 4) % w, r = (i / 4 / w) | 0, l = 0.82 + noise(k / 3, r / 2) * 0.2 + noise(k / 90 + 5, r / 70) * 0.16; for (let q = 0; q < 3; q++) px.data[i + q] *= l; } c.putImageData(px, 0, 0); });
  const carpet = mesh(std({ map: rug, roughness: 1, bumpMap: textures.weave, bumpScale: 1.4 }), box(RW, 0.014, RD, 0.004), root); carpet.position.set(2.55, 0.008, 2.72); carpet.receiveShadow = true; { const uv = carpet.geometry.attributes.uv, p = carpet.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / RW + 0.5, 0.5 - p.getZ(i) / RD); }

  let time = 0;
  return {
    rugs: [[2.55, 2.72, 1.1, 0.875, 0.015]],
    windows: [{ u: wu, half, y0, y1: spring + half }],
    // The fire burns by day too, and sinks to embers when the room sleeps.
    shine({ env, dim }) { const beat = 0.82 + 0.12 * Math.sin(time * 9.1) + 0.1 * Math.sin(time * 5.3 + 1) * Math.sin(time * 13.7); hearth.level = (0.25 + env.lamps * 0.75) * (0.35 + 0.65 * dim) * beat; mat.ember.emissiveIntensity = 0.8 + 0.5 * beat; },
    // `known(id)` tells the switchboard and the house board about everybody: { on, room }.
    signal(id, on, place) { const s = signals.find((x) => x.id === id), t = tokens.find((x) => x.id === id); if (s) s.material.emissiveIntensity = on; if (t) t.goal = place; },
    stations: {
      bed: sleep,
      desk({ dt, calm }) { if (!calm) time += dt; for (const f of flames) f.scale.set(1 + 0.12 * Math.sin(time * 6 + f.userData.k), f.userData.tall * (0.82 + 0.2 * Math.sin(time * 7.3 + f.userData.k * 1.7) + 0.08 * Math.sin(time * 17 + f.userData.k)), 1); },
      extra({ dt }) { for (const t of tokens) t.m.position.x += (4.36 - 0.24 + t.goal * 0.08 - t.m.position.x) * (1 - Math.exp(-dt * 2)); },
    },
  };
}
