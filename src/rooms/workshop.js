import * as THREE from 'three';
import { V, TAU, bed, box, canvas, cushion, mug, outdoors, plant, pole, projectUV, rod, seeded, shell, stool, tube } from './parts.js';
import { boards, concrete } from '../textures.js';

// Codex’s workshop: pale ply, aluminium and slate, with every tool on its own outline.
const WINDOW = { x0: 2.1, x1: 3.95, y0: 1.2, y1: 2.75 };
const TEAL = '#2f8f83', ORANGE = '#e0713a';

export function build(kit, zone) {
  const { mat, std, put, tint, lathe, frame, rect, materials, mesh, mover, lamp, shines, textures } = kit;
  materials({
    paint: { ...textures.plaster, color: 0xe3e8e8, bumpScale: 0.2, roughness: 0.92, shadowSide: THREE.DoubleSide },
    floor: { map: concrete(), roughness: 0.55 },
    ply: { map: boards([226, 200, 160], { count: 1, repeat: 1.1, contrast: 0.04 }), roughness: 0.55 },
    edge: { color: 0xb08a5c, roughness: 0.7 },
    slate: { color: 0x33393d, roughness: 0.55, metalness: 0.2 }, steel: { color: 0xb4babd, roughness: 0.34, metalness: 0.75 },
    teal: { color: 0x2f8f83, roughness: 0.5 }, orange: { color: 0xe0713a, roughness: 0.5 }, white: { color: 0xeef0ee, roughness: 0.5 },
    quilt: { color: 0x4a5a64, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.8, side: THREE.DoubleSide }, linen: { color: 0xe4e7e6, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.5 },
    felt: { color: 0x3d4549, roughness: 1, bumpMap: textures.weave, bumpScale: 1.4 }, mustard: { color: 0xc99a3c, roughness: 0.95, bumpMap: textures.weave, bumpScale: 1.2, side: THREE.DoubleSide },
    led: { color: 0xffffff, emissive: 0xfff3e2, emissiveIntensity: 1 }, leaf: { color: 0x5d7a52, roughness: 0.7, side: THREE.DoubleSide },
    glass: { color: 0xcfe4e2, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false },
  });
  const plank = (w, h, d, r = 0.004) => projectUV(r ? box(w, h, d, r) : new THREE.BoxGeometry(w, h, d), 0.32);
  const { x0, x1, y0, y1 } = WINDOW, random = seeded(12), H = zone.height;
  shell(kit, zone, { wall: 'paint', floor: 'floor', holes: [rect(x0, x1, y0, y1, new THREE.Path())] });

  /* Steel window */
  for (let i = 0; i <= 4; i++) put('slate', new THREE.BoxGeometry(i % 4 ? 0.026 : 0.05, y1 - y0, 0.06), x0 + (x1 - x0) * i / 4 + (i ? (i === 4 ? -0.025 : 0) : 0.025), (y0 + y1) / 2, -0.08);
  for (let i = 0; i <= 3; i++) put('slate', new THREE.BoxGeometry(x1 - x0, i % 3 ? 0.026 : 0.05, 0.06), (x0 + x1) / 2, y0 + (y1 - y0) * i / 3 + (i ? (i === 3 ? -0.025 : 0) : 0.025), -0.08);
  put('ply', plank(x1 - x0 + 0.16, 0.03, 0.2), (x0 + x1) / 2, y0 - 0.015, 0.02);
  outdoors(kit, x0 - 0.1, x1 + 0.1, y0, y1 + 0.1, 61);
  // Birch panels along the foot of the wall, joints showing
  for (let i = 0; i < 4; i++) put('ply', plank(1.185, 0.92, 0.016), 0.6 + i * 1.2, 0.46, 0.01);
  put('teal', new THREE.BoxGeometry(4.8, 0.018, 0.022), 2.4, 0.93, 0.012);

  /* Pegboard: each tool hangs on its painted outline */
  const peg = frame(0.28, 1.08, 0.016);
  peg('ply', plank(1.6, 1.36, 0.018), 0.8, 0.68, 0);
  for (let i = 0; i < 26; i++) for (let j = 0; j < 22; j++) peg('slate', new THREE.CircleGeometry(0.0052, 6), 0.05 + i * 0.06, 0.05 + j * 0.06, 0.0095);
  const outline = (shape, u, v, turn, material = 'steel', thick = 0.014) => {
    const flat = (s, name, w) => peg(name, projectUV(new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 10 }).scale(s, s, 1).rotateZ(turn), 1), u, v, s > 1 ? 0.0095 : 0.024);
    peg('teal', new THREE.ShapeGeometry(shape).scale(1.1, 1.1, 1).rotateZ(turn), u, v, 0.0105); flat(1, material, thick);
  };
  const spanner = (l) => { const s = new THREE.Shape(), r = l * 0.13, t = l * 0.045; s.absarc(0, l / 2, r, -Math.PI / 2 + 0.35, Math.PI / 2 - 0.5, false); s.lineTo(0, l / 2 + r * 0.1); s.absarc(0, l / 2, r, Math.PI / 2 + 0.5, Math.PI * 1.5 - 0.35, false); s.lineTo(-t, -l / 2 + r); s.absarc(0, -l / 2, r, Math.PI - 0.4, TAU + 0.4, false); s.lineTo(t, l / 2 - r); s.closePath(); return s; };
  [0.34, 0.3, 0.26, 0.22, 0.18].forEach((l, i) => outline(spanner(l), 0.12 + i * 0.095, 1.08 + (0.34 - l) / 2, 0));
  const saw = new THREE.Shape([[0, 0], [0.4, 0.02], [0.4, 0.05], [0.02, 0.15]].map(([x, y]) => new THREE.Vector2(x, y))); outline(saw, 0.62, 1.07, 0, 'steel', 0.004); peg('edge', box(0.09, 0.16, 0.026, 0.02), 0.61, 1.14, 0.026);
  const square = new THREE.Shape([[0, 0], [0.24, 0], [0.24, 0.035], [0.035, 0.035], [0.035, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))); outline(square, 1.2, 1.06, 0, 'orange', 0.008);
  for (const [i, l] of [0.2, 0.18, 0.21, 0.17, 0.19, 0.16].entries()) {   // screwdrivers
    const u = 0.1 + i * 0.075; peg(i % 2 ? 'orange' : 'teal', new THREE.CylinderGeometry(0.015, 0.012, 0.085, 10), u, 0.77, 0.035); peg('steel', new THREE.CylinderGeometry(0.0045, 0.0045, l - 0.06, 8), u, 0.73 - (l - 0.06) / 2, 0.035);
  }
  for (const [u, v, l, head] of [[0.68, 0.68, 0.3, 'slate'], [0.86, 0.7, 0.26, 'orange']]) { peg('edge', new THREE.CylinderGeometry(0.011, 0.014, l, 10), u, v, 0.034); peg(head, box(0.13, 0.045, 0.045, 0.01), u, v + l / 2, 0.034); }
  peg('slate', new THREE.TorusGeometry(0.1, 0.014, 8, 40), 1.2, 0.76, 0.03); peg('slate', new THREE.TorusGeometry(0.078, 0.012, 8, 40), 1.2, 0.76, 0.042); peg('orange', box(0.05, 0.08, 0.03, 0.008), 1.2, 0.86, 0.04);
  for (const [i, tone] of [TEAL, ORANGE, '#d8dcdc', '#c99a3c', '#33393d'].entries()) {   // reels of filament on a rail
    peg('dyed', tint(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 32).rotateZ(Math.PI / 2), tone), 0.16 + i * 0.11, 0.24, 0.1);
    for (const s of [-1, 1]) peg('slate', new THREE.CylinderGeometry(0.095, 0.095, 0.005, 32).rotateZ(Math.PI / 2), 0.16 + i * 0.11 + s * 0.029, 0.24, 0.1);
  }
  peg('steel', rod(V(0.04, 0, 0), V(0.74, 0, 0), 0.01), 0, 0.24, 0.1);
  peg('ply', plank(0.62, 0.02, 0.13), 1.22, 0.14, 0.08);
  for (let i = 0; i < 5; i++) { peg('glass', new THREE.CylinderGeometry(0.036, 0.036, 0.1, 20), 0.98 + i * 0.115, 0.2, 0.09); peg('dyed', tint(new THREE.CylinderGeometry(0.031, 0.031, 0.05 + (i % 3) * 0.012, 16), ['#b4babd', '#c99a3c', '#33393d', '#e0713a', '#8b9296'][i]), 0.98 + i * 0.115, 0.18, 0.09); }

  /* Counter: bins, a scope, and things halfway through being repaired */
  const top = 0.74, counter = frame(0.26, 0, 0.02);
  counter('ply', plank(2.78, 0.045, 0.44), 1.39, top - 0.022, 0.22); counter('edge', new THREE.BoxGeometry(2.78, 0.012, 0.004), 1.39, top - 0.022, 0.441);
  counter('slate', box(2.72, 0.06, 0.38, 0.004), 1.39, 0.03, 0.2);
  for (const u of [0.02, 0.94, 1.86, 2.76]) counter('ply', plank(0.024, top - 0.045, 0.42), u, (top - 0.045) / 2, 0.21);
  for (let bay = 0; bay < 3; bay++) {
    const u = 0.04 + bay * 0.92, cols = bay === 1 ? 4 : 2, rows = bay === 1 ? 5 : 3;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const w = 0.88 / cols, h = 0.6 / rows, uu = u + (i + 0.5) * w, v = 0.08 + (j + 0.5) * h;
      counter('dyed', tint(box(w - 0.012, h - 0.012, 0.02, 0.004), bay === 1 ? ['#dfe3e2', '#dfe3e2', TEAL, '#cfd6d6', ORANGE][(i * 3 + j * 2) % 5] : '#e9ebe9'), uu, v, 0.42);
      counter('white', new THREE.BoxGeometry(w * 0.4, 0.022, 0.002), uu, v + h * 0.2, 0.431); counter('slate', box(w * 0.34, 0.01, 0.014, 0.003), uu, v - h * 0.12, 0.436);
    }
  }
  const scopeMap = canvas(256, 170, (c, w, h) => {
    c.fillStyle = '#06201d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17524b'; c.lineWidth = 1;
    for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.stroke(); } for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, i * 28); c.lineTo(w, i * 28); c.stroke(); }
  });
  const scopeMat = std({ color: 0x04100e, emissive: 0xffffff, emissiveMap: scopeMap, emissiveIntensity: 0.9, roughness: 0.25 });
  const scope = frame(1.98, top, 0.24, 0.22);
  scope('white', box(0.36, 0.25, 0.24, 0.018), 0, 0.135, 0); scope('slate', box(0.21, 0.155, 0.01, 0.006), -0.055, 0.15, 0.119);
  const glass = mesh(scopeMat, new THREE.PlaneGeometry(0.19, 0.135).translate(-0.055, 0.15, 0.1255).rotateY(0.22), kit.root); glass.position.set(1.98, top, 0.24);
  for (const [u, v, r] of [[0.095, 0.2, 0.02], [0.145, 0.2, 0.013], [0.095, 0.14, 0.013], [0.145, 0.14, 0.013], [0.12, 0.075, 0.017]]) scope(r > 0.015 ? 'teal' : 'slate', new THREE.CylinderGeometry(r, r, 0.02, 20).rotateX(Math.PI / 2), u, v, 0.127);
  for (const [i, tone] of [ORANGE, TEAL].entries()) scope('dyed', tint(tube([V(-0.05 + i * 0.05, 0.035, 0.12), V(0.02 + i * 0.05, 0.01, 0.2), V(0.18 + i * 0.03, 0.008, 0.17), V(0.32, 0.03, 0.05 + i * 0.04)], 0.004), tone));
  put('slate', box(0.17, 0.03, 0.12, 0.006), 2.42, top + 0.016, 0.22); put('edge', new THREE.CylinderGeometry(0.02, 0.026, 0.1, 6), 2.4, top + 0.08, 0.22);   // the board on the end of the scope’s leads
  put('dyed', tint(new THREE.BoxGeometry(0.15, 0.006, 0.1), '#1d6b4f'), 2.42, top + 0.034, 0.22, 0.1);
  for (let i = 0; i < 9; i++) put('dyed', tint(new THREE.BoxGeometry(0.014 + random() * 0.016, 0.01, 0.014), i % 3 ? '#20262a' : '#c9ccca'), 2.36 + (i % 4) * 0.035, top + 0.042, 0.19 + ((i / 4) | 0) * 0.03);
  plant(kit, 2.82, top, 0.24, { kind: 'spire', size: 0.62, pot: 'white', count: 12 });
  // Reference manuals, all the same height
  for (let i = 0; i < 11; i++) put('dyed', tint(new THREE.BoxGeometry(0.03, 0.2, 0.15), i % 4 === 1 ? TEAL : i % 5 === 3 ? ORANGE : '#d3d8d7'), 0.36 + i * 0.032, top + 0.1, 0.13);

  /* The bench it works at */
  const bench = frame(1.6, 0, 1.65);
  bench('ply', plank(2.1, 0.055, 0.66), 0, top - 0.028, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) bench('slate', box(0.05, top - 0.055, 0.05, 0.004), s * 0.98, (top - 0.055) / 2, e * 0.27);
  bench('slate', box(1.96, 0.05, 0.03, 0.004), 0, 0.62, -0.27); bench('slate', box(1.96, 0.05, 0.03, 0.004), 0, 0.62, 0.27); bench('ply', plank(1.94, 0.022, 0.52), 0, 0.16, 0);
  for (let i = 0; i < 4; i++) { bench('dyed', tint(box(0.4, 0.2, 0.4, 0.012), ['#dfe3e2', TEAL, '#dfe3e2', '#33393d'][i]), -0.72 + i * 0.48, 0.272, 0); bench('white', new THREE.BoxGeometry(0.13, 0.05, 0.003), -0.72 + i * 0.48, 0.3, 0.202); }
  bench('teal', box(0.86, 0.006, 0.44, 0.002), 0.02, top + 0.002, 0.06);
  for (let i = -5; i <= 5; i++) bench('white', new THREE.BoxGeometry(0.0022, 0.001, 0.4), 0.02 + i * 0.075, top + 0.0056, 0.06); for (let i = -2; i <= 2; i++) bench('white', new THREE.BoxGeometry(0.82, 0.001, 0.0022), 0.02, top + 0.0056, 0.06 + i * 0.08);
  // A gearbox, open
  const gear = (r, teeth, thick) => { const s = new THREE.Shape(); for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * TAU, q = i % 4 < 2 ? r : r * 0.84; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, r * 0.28, 0, TAU); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2); };
  const gears = [[-0.04, 0.1, 0.075, 14, 'steel'], [0.072, 0.1, 0.05, 10, 'orange'], [0.03, 0.192, 0.042, 8, 'steel']].map(([u, w, r, teeth, material]) => { const g = new THREE.Group(); mesh(material, gear(r, teeth, 0.024), g); mesh('slate', new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.05, 12).translate(0, 0.015, 0), g); g.position.set(1.62 + u, top + 0.022, 1.65 + w); g.userData.pace = 0.075 / r * (material === 'orange' || teeth === 8 ? -1 : 1); return mover(g); });
  bench('slate', box(0.34, 0.016, 0.26, 0.01), 0.03, top + 0.012, 0.13);
  // Vise, callipers, a coil of solder, coffee
  bench('orange', box(0.14, 0.09, 0.11, 0.012), -0.86, top + 0.05, 0.2); bench('steel', box(0.03, 0.06, 0.13, 0.004), -0.93, top + 0.11, 0.2); bench('steel', box(0.03, 0.06, 0.13, 0.004), -0.84, top + 0.11, 0.2); bench('steel', rod(V(-0.93, 0, 0), V(-1.05, 0, 0), 0.01), 0, top + 0.06, 0.2); bench('steel', rod(V(0, -0.06, 0), V(0, 0.06, 0), 0.006), -1.04, top + 0.06, 0.2);
  bench('steel', box(0.22, 0.006, 0.018, 0.001), -0.36, top + 0.006, 0.24); for (const u of [-0.45, -0.4]) bench('steel', box(0.012, 0.006, 0.06, 0.001), u, top + 0.006, 0.265);
  bench('steel', new THREE.TorusGeometry(0.03, 0.012, 8, 24).rotateX(Math.PI / 2), 0.55, top + 0.014, 0.18);
  mug(kit, 2.24, top, 1.52, 'orange'); put('white', projectUV(new THREE.BoxGeometry(0.3, 0.002, 0.21), 4), 0.98, top + 0.003, 1.74, 0.15);
  for (let i = 0; i < 7; i++) put('teal', new THREE.BoxGeometry(0.2 - (i % 3) * 0.04, 0.001, 0.003), 0.97, top + 0.0045, 1.68 + i * 0.02, 0.15);

  /* A small arm that fetches and holds */
  const arm = new THREE.Group(); arm.position.set(2.44, top, 1.78); mover(arm);
  mesh('slate', new THREE.CylinderGeometry(0.065, 0.075, 0.035, 28).translate(0, 0.018, 0), arm);
  const turret = new THREE.Group(); arm.add(turret); mesh('white', new THREE.CylinderGeometry(0.045, 0.05, 0.07, 24).translate(0, 0.07, 0), turret);
  const joint = (parent, y, long, thick) => { const g = new THREE.Group(); g.position.y = y; parent.add(g); mesh('teal', new THREE.CylinderGeometry(thick * 0.9, thick * 0.9, 0.075, 20).rotateX(Math.PI / 2), g); mesh('white', box(thick, long, 0.045, 0.014).translate(0, long / 2, 0), g); return g; };
  const shoulder = joint(turret, 0.11, 0.21, 0.042), elbow = joint(shoulder, 0.21, 0.18, 0.034), wrist = new THREE.Group(); wrist.position.y = 0.19; elbow.add(wrist);
  mesh('slate', new THREE.CylinderGeometry(0.02, 0.022, 0.03, 16), wrist); for (const s of [-1, 1]) mesh('steel', box(0.008, 0.055, 0.018, 0.002).translate(s * 0.017, 0.04, 0), wrist);

  /* The light over the bench hangs from the wall on two brackets */
  for (const x of [0.95, 2.25]) { put('slate', rod(V(x, 2.62, 0.02), V(x, 2.36, 1.42), 0.01)); put('slate', rod(V(x, 2.02, 0.02), V(x, 2.36, 1.42), 0.006)); put('slate', rod(V(x, 2.36, 1.42), V(x, 2.2, 1.42), 0.004)); }
  put('slate', box(1.7, 0.045, 0.1, 0.01), 1.6, 2.2, 1.42); put('led', new THREE.BoxGeometry(1.62, 0.012, 0.07), 1.6, 2.173, 1.42);
  shines('led', { low: 0.12, high: 1.5 });
  for (const x of [1.0, 2.2]) lamp(x, 2.1, 1.42, { color: 0xffe6c8, power: 2.0, reach: 5 });

  /* Rack: the lights are the only thing on it that move */
  const rack = frame(4.42, 0, 0.32); let blink = 0;
  rack('slate', box(0.58, 1.58, 0.56, 0.012), 0, 0.8, -0.01);
  const leds = ['teal', 'orange'].map((name, i) => { const material = std({ color: 0x111111, emissive: i ? 0xff9a55 : 0x63f0d6, emissiveIntensity: 1 }); return material; }), dots = [[], []];
  for (let i = 0; i < 9; i++) {
    const v = 0.2 + i * 0.155; rack('steel', box(0.5, 0.135, 0.012, 0.004), 0, v, 0.274);
    for (let k = 0; k < 9; k++) rack('ink', new THREE.BoxGeometry(0.008, 0.08, 0.002), -0.02 + k * 0.022, v, 0.2812);
    for (let k = 0; k < 3; k++) dots[(i + k) % 3 === 0 ? 1 : 0].push(new THREE.BoxGeometry(0.014, 0.014, 0.004).translate(4.42 - 0.2 + k * 0.03, v + 0.03, 0.32 + 0.283));
  }
  const lights = dots.map((list, i) => { const g = new THREE.Group(); for (const d of list) mesh(leds[i], d, g).userData.shine = true; kit.root.add(g); return g; });
  // A drawing of the arm, framed, above the rack
  const drawing = canvas(360, 500, (c, w, h) => {
    c.fillStyle = '#1f4a5c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgb(255 255 255 / .1)';
    for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(i * 20, 0); c.lineTo(i * 20, h); c.moveTo(0, i * 20); c.lineTo(w, i * 20); c.stroke(); }
    c.strokeStyle = '#dff1f0'; c.lineWidth = 3; c.strokeRect(18, 18, w - 36, h - 36);
    c.save(); c.translate(130, 400); c.strokeRect(-55, 0, 110, 26); c.strokeRect(-30, -50, 60, 50); c.rotate(-0.35); c.strokeRect(-17, -190, 34, 150); c.beginPath(); c.arc(0, -50, 24, 0, TAU); c.stroke(); c.translate(0, -190); c.rotate(1.5); c.strokeRect(-14, -140, 28, 130); c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.stroke(); c.translate(0, -150); c.strokeRect(-10, -26, 6, 30); c.strokeRect(4, -26, 6, 30); c.restore();
    c.lineWidth = 1.5; c.setLineDash([8, 5]); c.beginPath(); c.arc(130, 350, 180, -1.7, -0.1); c.stroke(); c.setLineDash([]); c.strokeStyle = '#f0a06c'; c.beginPath(); c.moveTo(250, 60); c.lineTo(330, 60); c.moveTo(250, 80); c.lineTo(310, 80); c.moveTo(250, 100); c.lineTo(322, 100); c.stroke();
  });
  put('ply', plank(0.56, 0.76, 0.024), 4.4, 2.3, 0.014); const sheet = mesh(std({ map: drawing, roughness: 0.8 }), new THREE.PlaneGeometry(0.5, 0.7), kit.root); sheet.position.set(4.4, 2.3, 0.028); sheet.receiveShadow = true;

  /* Printer on its cabinet */
  const P = V(4.35, 0.22, 3.6), print = frame(P.x, 0, P.z);
  print('ply', plank(0.62, 0.2, 0.62), 0, 0.11, 0); print('slate', box(0.56, 0.02, 0.56, 0.004), 0, 0.012, 0); print('white', box(0.56, 0.06, 0.56, 0.012), 0, 0.25, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) print('slate', box(0.026, 0.5, 0.026, 0.003), s * 0.262, 0.53, e * 0.262);
  for (const s of [-1, 1]) { print('slate', box(0.55, 0.026, 0.026, 0.003), 0, 0.78, s * 0.262); print('slate', box(0.026, 0.026, 0.55, 0.003), s * 0.262, 0.78, 0); }
  print('teal', new THREE.BoxGeometry(0.2, 0.022, 0.004), 0, 0.25, 0.282); print('steel', box(0.36, 0.01, 0.36, 0.003), 0, 0.32, 0);
  print('orange', new THREE.CylinderGeometry(0.07, 0.07, 0.045, 28), 0.1, 0.825, -0.12); print('slate', new THREE.CylinderGeometry(0.088, 0.088, 0.005, 28), 0.1, 0.85, -0.12); print('slate', new THREE.CylinderGeometry(0.088, 0.088, 0.005, 28), 0.1, 0.8, -0.12);
  const bar = mesh('steel', new THREE.BoxGeometry(0.5, 0.012, 0.016), mover(new THREE.Group())), head = mesh('orange', box(0.06, 0.06, 0.05, 0.008), bar.parent);
  const vase = lathe([[0.02, 0], [0.055, 0], [0.085, 0.07], [0.07, 0.14], [0.035, 0.19], [0.045, 0.22], [0.04, 0.22], [0.03, 0.19]], 9), part = mesh('teal', vase, mover(new THREE.Group())); part.position.set(P.x, 0.325, P.z);

  /* Bed: a platform with drawers, made to the millimetre */
  const under = frame(0.6, 0, 3.55);
  under('ply', plank(1.0, 0.16, 2.08), 0, 0.17, 0); under('slate', box(0.92, 0.09, 2.0, 0.004), 0, 0.045, 0);
  for (let i = 0; i < 3; i++) { under('edge', new THREE.BoxGeometry(0.004, 0.12, 0.006), 0.502, 0.17, -0.68 + i * 0.68 - 0.34); under('slate', box(0.01, 0.014, 0.14, 0.003), 0.506, 0.19, -0.68 + i * 0.68); }
  put('ply', plank(1.02, 0.56, 0.05), 0.6, 0.38, 2.475); put('ply', plank(1.02, 0.024, 0.14), 0.6, 0.665, 2.43); put('teal', box(0.09, 0.05, 0.06, 0.008), 0.24, 0.703, 2.42);
  put('led', new THREE.SphereGeometry(0.038, 24, 16), 0.93, 0.74, 2.42); put('steel', new THREE.CylinderGeometry(0.03, 0.035, 0.03, 24), 0.93, 0.69, 2.42);
  const sleep = bed(kit, { x: 0.6, z: 2.5, turn: -Math.PI / 2, wide: 0.96, top: 0.415, sheet: 'linen', blanket: 'quilt', throwing: 'mustard', pillowWide: 0.62 });

  /* Lounge chair: a bent ply shell and felt */
  const chair = frame(3.9, 0, 1.46);
  const shellShape = (w, d, bend) => { const g = new THREE.PlaneGeometry(w, d, 20, 14).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getZ(i) / d * 2; p.setY(i, bend * u * u + 0.03 * v * v); } g.computeVertexNormals(); return g; };
  materials({ shell: { map: textures.grain, color: 0xe0a878, roughness: 0.4, side: THREE.DoubleSide } });
  chair('shell', projectUV(shellShape(0.74, 0.66, 0.1), 0.9), 0, 0.3, 0.03); chair('felt', projectUV(cushion(0.62, 0.6, 0.1, (x, z) => 0.012 * Math.cos(z * 9) + 0.05 * (x / 0.31) ** 2, { rim: 0.05, segments: 30 }), 4), 0, 0.31, 0.04);
  chair('shell', projectUV(shellShape(0.74, 0.56, 0.1), 0.9).rotateX(1.25), 0, 0.66, -0.33); chair('felt', projectUV(cushion(0.62, 0.5, 0.09, (x, z) => 0.012 * Math.cos(z * 10) + 0.05 * (x / 0.31) ** 2, { rim: 0.05, segments: 30 }), 4).rotateX(1.25), 0, 0.66, -0.31);
  chair('slate', rod(V(0, 0.05, 0), V(0, 0.3, 0), 0.022)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; chair('steel', rod(V(0, 0.06, 0), V(Math.sin(a) * 0.3, 0.015, Math.cos(a) * 0.3), 0.014, 0.01)); }
  put('felt', projectUV(box(1.75, 0.012, 1.3, 0.004), 6), 3.72, 0.007, 1.75); put('teal', new THREE.BoxGeometry(1.75, 0.0125, 0.05), 3.72, 0.0072, 2.24);
  // Tripod work light
  pole(kit, 4.35, 2.43, 1.42, { metal: 'slate', base: 0.13 });
  put('orange', new THREE.CylinderGeometry(0.05, 0.1, 0.14, 28, 1, true).rotateX(0.5), 4.35, 1.47, 2.47); put('led', new THREE.CircleGeometry(0.088, 28).rotateX(Math.PI / 2 + 0.5), 4.35, 1.412, 2.5); put('slate', new THREE.SphereGeometry(0.03, 16, 12), 4.35, 1.53, 2.44);
  lamp(4.3, 1.35, 2.5, { color: 0xffdcb4, power: 1.5, reach: 4 });

  stool(kit, 1.6, 1.02, 0.5, { radius: 0.18, seat: 'orange', leg: 'steel', pad: 0.035 }); stool(kit, 1.95, 2.5, 0.4, { radius: 0.2, seat: 'felt', leg: 'steel' });
  // Lines painted on the floor: where to walk
  for (const [x, z, w, d] of [[2.16, 3.65, 0.03, 2.3], [3.04, 4.12, 0.03, 1.36]]) put('teal', new THREE.BoxGeometry(w, 0.002, d), x, 0.003, z);
  mat.led; const trace = scopeMap.image.getContext('2d'), background = trace.getImageData(0, 0, 256, 170);

  let time = 0, spin = 0, layer = 0.3, drawn = 0;
  return {
    rugs: [[3.72, 1.75, 0.875, 0.65, 0.013]],
    windows: [{ x0, x1, y0, y1 }],
    stations: {
      bed: sleep,
      desk({ settled, busy, dt, calm }) {
        time += dt; const on = busy * (calm ? 0 : 1); spin += dt * on * 1.6;
        for (const g of gears) g.rotation.y = spin * g.userData.pace;
        const idle = calm ? 0 : 0.15, a = time * (0.35 + on * 0.6);
        turret.rotation.y = -0.6 + Math.sin(a) * (idle + on * 0.7); shoulder.rotation.z = 0.35 + Math.sin(a * 1.3 + 1) * (idle * 0.4 + on * 0.18); elbow.rotation.z = 1.35 + Math.sin(a * 1.7) * (idle * 0.4 + on * 0.25); wrist.rotation.z = 0.9;
        if ((drawn += dt) > 0.08 && !calm) { drawn = 0; trace.putImageData(background, 0, 0); trace.strokeStyle = '#7df3dc'; trace.lineWidth = 3; trace.beginPath(); for (let x = 0; x <= 256; x += 4) trace.lineTo(x, 85 + Math.sin(x * 0.05 + time * 4) * 34 * Math.exp(-(((x - 128) / 90) ** 2)) + Math.sin(x * 0.21 + time * 9) * 7); trace.stroke(); scopeMap.needsUpdate = true; }
        if (!calm && (blink += dt) > 0.35) { blink = 0; leds.forEach((m) => { m.emissiveIntensity = 0.35 + Math.random() * 1.3; }); }
      },
      extra({ busy, dt, calm }) {
        if (!calm) layer += dt * (0.012 + busy * 0.03); if (layer > 1.12) layer = 0.02;
        const h = Math.min(1, layer); part.scale.set(1, Math.max(0.02, h), 1);
        bar.position.set(P.x, 0.36 + h * 0.22, P.z + Math.sin(time * 1.1) * 0.09); head.position.set(P.x + Math.sin(time * 2.7) * 0.09, bar.position.y - 0.01, bar.position.z);
      },
    },
  };
}
