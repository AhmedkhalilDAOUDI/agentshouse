import * as THREE from 'three';
import { V, TAU, bed, box, buttoned, canvas, cushion, noise, outdoors, plant, pole, projectUV, rod, seeded, shell, stack, tube } from './parts.js';
import { checks } from '../textures.js';

// Hermes’s study: ivory, ink and gold. Letters are sorted on the wall, routed at the console and sent by tube.
const WINDOW = { z: 3.75, half: 0.44, y0: 1.36, spring: 2.32 };
const disc = (r, thick, sides = 32) => new THREE.CylinderGeometry(r, r, thick, sides);

// One wing, `s` for left or right: three rows of feathers.
function wing(s, k) {
  const parts = [];
  for (const [row, count, long] of [[0, 6, 0.3], [1, 5, 0.2], [2, 4, 0.12]]) for (let i = 0; i < count; i++) {
    const a = 0.95 - i * 0.24 - row * 0.05, l = long * k * (1 - i * 0.09), f = new THREE.SphereGeometry(1, 12, 8).scale(l / 2, 0.019 * k, 0.008 * k + row * 0.003 * k).translate(l / 2, 0, 0).rotateZ(a);
    parts.push(f.translate(0.02 * k + i * 0.012 * k, i * -0.012 * k, row * 0.006 * k)); if (s < 0) f.scale(-1, 1, 1);
  }
  if (s < 0) for (const f of parts) { const index = f.index.array; for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; }
  return parts;
}

export function build(kit, zone, plan) {
  const { std, put, tint, lathe, frame, materials, mesh, mover, lamp, shines, textures, root } = kit, people = plan.roster;
  materials({
    paper: { ...textures.plaster, color: 0xf0ebdf, bumpScale: 0.25, roughness: 0.95, shadowSide: THREE.DoubleSide }, marble: { map: checks([34, 32, 36], [240, 236, 226], 1.1), roughness: 0.22 },
    ivory: { color: 0xf3eee2, roughness: 0.5 }, onyx: { color: 0x17161a, roughness: 0.35 }, gold: { color: 0xd0a044, roughness: 0.26, metalness: 0.9 },
    satin: { color: 0xf5f1e8, roughness: 0.9, bumpMap: textures.weave, bumpScale: 0.5, side: THREE.DoubleSide }, night: { color: 0x211f27, roughness: 0.92, bumpMap: textures.weave, bumpScale: 0.8, side: THREE.DoubleSide }, amber: { color: 0xc98f2e, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.8, side: THREE.DoubleSide },
    hide: { color: 0x1b191e, roughness: 0.38 }, globe: { color: 0xfff3da, emissive: 0xffd694, emissiveIntensity: 1, roughness: 0.5 }, leaf: { color: 0x4f6b4a, roughness: 0.6, side: THREE.DoubleSide }, pot: { color: 0x17161a, roughness: 0.35 },
    pipe: { color: 0xf0e6cf, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 2 }, seal: { color: 0xa8322c, roughness: 0.5 },
  });
  const D = zone.box[3] - zone.box[2], u = (z) => D - z, { z: wz, half, y0, spring } = WINDOW, wu = u(wz);
  const hole = new THREE.Path(); hole.moveTo(wu - half, y0); hole.lineTo(wu - half, spring); hole.absarc(wu, spring, half, Math.PI, 0, true); hole.lineTo(wu + half, y0); hole.closePath();
  const { on } = shell(kit, zone, { wall: 'paper', floor: 'marble', holes: [hole] }), at = (m, g, z, y, x = 0) => on(m, g, u(z), y, x);

  /* Black skirting and a gold line; the arched window over the bed */
  on('onyx', box(D, 0.12, 0.024, 0.005), D / 2, 0.06, 0.012); on('gold', box(D, 0.01, 0.014, 0.002), D / 2, 2.86, 0.006); on('onyx', box(D, 0.03, 0.018, 0.004), D / 2, 2.93, 0.009);
  { const s = new THREE.Shape(), w = 0.055; s.moveTo(-half - w, 0); s.lineTo(-half - w, spring - y0); s.absarc(0, spring - y0, half + w, Math.PI, 0, true); s.lineTo(half + w, 0); s.closePath(); const o = new THREE.Path(); o.moveTo(-half, 0); o.lineTo(-half, spring - y0); o.absarc(0, spring - y0, half, Math.PI, 0, true); o.lineTo(half, 0); o.closePath(); s.holes.push(o); on('onyx', new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 40 }), wu, y0, 0); }
  on('onyx', box(half * 2 + 0.2, 0.045, 0.13, 0.008), wu, y0, 0.05); on('onyx', box(0.02, spring - y0 + half, 0.03, 0.003), wu, (y0 + spring + half) / 2, -0.06); for (const y of [1.68, 2.0, spring]) on('onyx', box(half * 2, 0.016, 0.026, 0.003), wu, y, -0.06); for (const a of [0.8, 2.34]) on('onyx', rod(V(0, 0, -0.06), V(Math.cos(a) * half, Math.sin(a) * half, -0.06), 0.009, 0.009, 6), wu, spring);
  { const real = kit.put, turned = { ...kit, put: (m, g) => real(m, g.rotateY(Math.PI / 2), 0, 0, D) }; outdoors(turned, wu - half - 0.05, wu + half + 0.05, y0, spring + half, 83); }

  /* The sorting wall: a column for everyone, letters waiting in it */
  const W = { z: 1.5, wide: 2.16, deep: 0.3, low: 0.12, high: 2.34 }, wall = frame(0, 0, W.z, Math.PI / 2), random = seeded(31), columns = 8, rows = 8, cw = (W.wide - 0.06) / columns, ch = (W.high - 0.62) / rows;
  wall('ivory', box(W.wide, W.high - W.low, 0.016, 0.003), 0, (W.high + W.low) / 2, 0.012); wall('onyx', box(W.wide - 0.04, 0.12, W.deep - 0.04, 0.004), 0, 0.06, W.deep / 2); wall('ivory', box(W.wide + 0.05, 0.05, W.deep + 0.04, 0.01), 0, W.high, W.deep / 2); wall('gold', box(W.wide + 0.056, 0.01, W.deep + 0.046, 0.002), 0, W.high - 0.03, W.deep / 2);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.53; wall('onyx', box(0.51, 0.38, 0.018, 0.006), x, 0.34, W.deep - 0.008); wall('gold', new THREE.TorusGeometry(0.024, 0.005, 8, 24), x, 0.42, W.deep + 0.006); } wall('ivory', box(W.wide, 0.44, W.deep - 0.02, 0.004), 0, 0.34, W.deep / 2 - 0.01);
  for (let i = 0; i <= columns; i++) wall('ivory', new THREE.BoxGeometry(0.014, W.high - 0.6, W.deep - 0.02), -W.wide / 2 + 0.03 + i * cw, (W.high + 0.58) / 2, W.deep / 2); for (let j = 0; j <= rows; j++) wall('ivory', new THREE.BoxGeometry(W.wide, 0.014, W.deep - 0.02), 0, 0.59 + j * ch, W.deep / 2);
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    const x = -W.wide / 2 + 0.03 + (i + 0.5) * cw, y = 0.597 + j * ch, who = people[i % people.length], n = Math.floor(random() * 4.4);
    for (let k = 0; k < n; k++) { const w = cw * (0.6 + random() * 0.2), g = box(w, 0.012, 0.17, 0.002).rotateY((random() - 0.5) * 0.16); wall('dyed', tint(g, k === n - 1 && random() > 0.6 ? new THREE.Color(who.color).lerp(new THREE.Color('#ffffff'), 0.2) : ['#efe6d2', '#e2d3b4', '#f6f1e6'][(i + j + k) % 3]), x, y + 0.012 + k * 0.0145, W.deep / 2 + 0.03); }
    if (j === rows - 1) wall('dyed', tint(new THREE.BoxGeometry(cw * 0.5, 0.018, 0.004), who.color), x, W.high - 0.045, W.deep + 0.004);
  }
  /* A gold caduceus between the wall of letters and the window */
  { const c = frame(0.045, 1.62, 2.86, Math.PI / 2); c('gold', rod(V(0, -0.42, 0), V(0, 0.44, 0), 0.012)); c('gold', new THREE.SphereGeometry(0.034, 20, 14), 0, 0.47, 0); for (const s of [-1, 1]) { c('gold', tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return V(s * Math.sin(t * Math.PI * 3) * (0.05 + t * 0.06), -0.36 + t * 0.66, Math.cos(t * Math.PI * 3) * 0.022 * s); }), 0.0105, false, 70)); for (const f of wing(s, 0.78)) c('gold', f, 0, 0.36, 0); } }

  /* The console: every route in the house, lit from below, and the cords that join them */
  const C = { x: 1.83, z: 1.6, top: 0.6 }, desk = frame(C.x, 0, C.z);
  desk('ivory', box(0.56, 0.05, 1.34, 0.02), 0, C.top, 0); desk('gold', box(0.566, 0.01, 1.346, 0.002), 0, C.top - 0.028, 0); for (const s of [-1, 1]) { desk('onyx', box(0.46, C.top - 0.06, 0.36, 0.012), 0.03, (C.top - 0.03) / 2, s * 0.46); for (let k = 0; k < 2; k++) { desk('ivory', box(0.012, 0.2, 0.3, 0.004), 0.264, 0.18 + k * 0.23, s * 0.46); desk('gold', new THREE.SphereGeometry(0.014, 12, 8), 0.276, 0.18 + k * 0.23, s * 0.46); } } desk('onyx', box(0.02, 0.34, 0.6, 0.004), 0.22, 0.39, 0);
  const spots = Array.from({ length: people.length }, (_, i) => { const a = i / people.length * TAU + 0.3; return [Math.cos(a) * 0.4 + 0.5, Math.sin(a) * 0.38 + 0.5]; });
  const routes = canvas(720, 300, (c, w, h) => { c.fillStyle = '#121116'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(222,178,86,.16)'; c.lineWidth = 1; for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.lineWidth = 4; c.strokeStyle = '#e3b04c'; for (const [i, [x, y]] of spots.entries()) for (const j of [1, 2]) { const [a, b] = spots[(i + j) % spots.length]; c.globalAlpha = j === 1 ? 0.95 : 0.4; c.beginPath(); c.moveTo(x * w, y * h); c.quadraticCurveTo(w / 2, h / 2, a * w, b * h); c.stroke(); } c.globalAlpha = 1;
    for (const [i, [x, y]] of spots.entries()) { c.fillStyle = '#fff6e0'; c.beginPath(); c.arc(x * w, y * h, 19, 0, 7); c.fill(); c.fillStyle = people[i].color; c.beginPath(); c.arc(x * w, y * h, 14, 0, 7); c.fill(); } });
  const board = std({ map: routes, emissive: 0xffffff, emissiveMap: routes, emissiveIntensity: 0.8, roughness: 0.2 }), screen = mesh(board, new THREE.PlaneGeometry(1.14, 0.44).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), root); screen.position.set(C.x + 0.02, C.top + 0.0275, C.z); desk('onyx', box(0.47, 0.006, 1.17, 0.002), 0.02, C.top + 0.024, 0);
  const point = ([x, y]) => V(C.x + 0.02 + (y - 0.5) * 0.44, C.top + 0.032, C.z + (0.5 - x) * 1.14);
  spots.forEach((p, i) => { const q = point(p); put('gold', new THREE.TorusGeometry(0.021, 0.005, 6, 22).rotateX(Math.PI / 2), q.x, q.y, q.z); if (i % 2) { const e = point(spots[(i + 1) % spots.length]), up = q.clone().lerp(e, 0.5); up.y += 0.13; put('dyed', tint(tube([q, q.clone().setY(q.y + 0.05), up, e.clone().setY(e.y + 0.05), e], 0.007, false, 36), people[i].color)); for (const o of [q, e]) put('gold', disc(0.01, 0.04, 14), o.x, o.y + 0.025, o.z); } });
  const pulses = [0, 1, 2].map(() => { const m = mesh('globe', new THREE.SphereGeometry(0.011, 10, 8), root); m.userData.shine = true; return m; });
  { const k = frame(1.83, C.top + 0.025, 0.99); k('gold', disc(0.05, 0.012)); k('gold', lathe([[0, 0.02], [0.045, 0.02], [0.04, 0.05], [0.015, 0.066], [0, 0.067]], 28), 0, 0, 0); }   // the bell that says one came in
  put('hide', projectUV(lathe([[0, 0], [0.165, 0], [0.18, 0.025], [0.17, 0.065], [0, 0.08]], 36), 4), 1.25, 0.42, 1.5); put('gold', disc(0.17, 0.012), 1.25, 0.415, 1.5); put('gold', lathe([[0, 0], [0.16, 0], [0.165, 0.018], [0.03, 0.05], [0.022, 0.41], [0, 0.41]], 32), 1.25, 0, 1.5);

  /* Tube post: up from its station, along the wall, and down behind the letters */
  const P = { x: 4.35, z: 3.8 }, high = 2.62; put('onyx', box(0.44, 0.62, 0.44, 0.02), P.x, 0.31, P.z); put('gold', box(0.46, 0.02, 0.46, 0.004), P.x, 0.63, P.z); put('ivory', box(0.4, 0.05, 0.4, 0.01), P.x, 0.665, P.z);
  for (const [x, z] of [[-0.1, -0.09], [0.1, 0.07]]) { put('gold', lathe([[0.075, 0], [0.08, 0.01], [0.062, 0.05], [0.062, 0.12], [0.07, 0.13]], 32), P.x + x, 0.69, P.z + z); } put('gold', new THREE.TorusGeometry(0.05, 0.009, 8, 30), P.x, 0.42, P.z + 0.226); for (let i = 0; i < 4; i++) put('dyed', tint(disc(0.014, 0.012, 14).rotateX(Math.PI / 2), people[i % people.length].color), P.x - 0.13 + i * 0.087, 0.54, P.z + 0.224);
  const run = (x, z, end, lift) => { const pts = [], a = V(P.x + x, 0.8, P.z + z), b = V(P.x + x, lift, P.z + z), c = V(0.2, lift, P.z + z), d = V(0.2, lift, end), e = V(0.2, 2.36, end), bend = 0.2; const corner = (o, p, q) => { const i = p.clone().addScaledVector(o.clone().sub(p).normalize(), bend), j = p.clone().addScaledVector(q.clone().sub(p).normalize(), bend); for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(i.clone().lerp(p, t).lerp(p.clone().lerp(j, t), t)); } }; pts.push(a); corner(a, b, c); corner(b, c, d); if (lift - 2.36 > bend) corner(c, d, e); else pts.push(d); pts.push(e); return pts; };
  const lines = [run(-0.1, -0.09, 1.95, high), run(0.1, 0.07, 1.05, high + 0.22)].map((pts) => { const path = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i])); return { pts, path }; });
  for (const { pts, path } of lines) { for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 0.001) put('pipe', new THREE.TubeGeometry(new THREE.LineCurve3(pts[i - 1], pts[i]), 1, 0.05, 16)); for (const t of [0.06, 0.16, 0.3, 0.42, 0.54, 0.68, 0.84]) { const p = path.getPointAt(t), dir = path.getTangentAt(t); put('gold', new THREE.TorusGeometry(0.053, 0.008, 8, 26).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir)), p.x, p.y, p.z); } }
  const capsules = lines.map((line, i) => { const g = new THREE.Group(); mover(g); mesh('gold', new THREE.CylinderGeometry(0.034, 0.034, 0.12, 20).rotateX(Math.PI / 2), g); for (const s of [-1, 1]) mesh('seal', new THREE.CylinderGeometry(0.038, 0.038, 0.018, 20).rotateX(Math.PI / 2), g).position.z = s * 0.05; return { g, line, t: i ? 0.55 : 0 }; }), ahead = V(0, 0, 0);

  /* Armchair: black, buttoned, with gold feet */
  { const a = frame(3.95, 0, 0.67); a('hide', box(0.8, 0.2, 0.74, 0.05), 0, 0.22, 0); a('hide', projectUV(cushion(0.5, 0.54, 0.12, undefined, { rim: 0.1, segments: 24 }), 4), 0, 0.31, 0.07); for (const s of [-1, 1]) { a('hide', box(0.15, 0.36, 0.7, 0.065), s * 0.325, 0.4, 0.01); a('hide', new THREE.CylinderGeometry(0.088, 0.088, 0.7, 26).rotateX(Math.PI / 2), s * 0.33, 0.57, 0.01); a('gold', disc(0.05, 0.008).rotateX(Math.PI / 2), s * 0.33, 0.57, 0.363); }
    a('hide', box(0.72, 0.66, 0.14, 0.06).rotateX(-0.12), 0, 0.68, -0.31); a('hide', projectUV(cushion(0.56, 0.52, 0.05, buttoned(0.14, 0.018), { rim: 0.08, segments: 48 }).rotateX(Math.PI / 2 - 0.12), 4), 0, 0.72, -0.24); for (const x of [-0.32, 0.32]) for (const z of [-0.29, 0.3]) a('gold', lathe([[0, 0], [0.018, 0], [0.03, 0.12], [0, 0.12]], 16), x, 0, z); a('amber', projectUV(cushion(0.3, 0.28, 0.08, undefined, { rim: 0.1, segments: 18 }).rotateX(1.15), 5), 0.1, 0.56, -0.12); }
  put('onyx', disc(0.17, 0.025), 4.59, 0.46, 0.3); put('gold', rod(V(4.59, 0, 0.3), V(4.59, 0.45, 0.3), 0.012)); put('gold', disc(0.13, 0.012), 4.59, 0.006, 0.3); stack(kit, 4.57, 0.473, 0.3, ['#efe6d2', '#c98f2e', '#17161a'], { w: 0.17, d: 0.12, thick: 0.022 });

  /* Daybed in black and ivory stripes */
  { const b = frame(1.13, 0, 4.12); b('onyx', box(2.1, 0.16, 1.1, 0.02), 0, 0.24, 0); b('gold', box(2.106, 0.012, 1.106, 0.003), 0, 0.17, 0); for (const x of [-0.96, 0.96]) for (const z of [-0.46, 0.46]) b('gold', lathe([[0, 0], [0.02, 0], [0.034, 0.17], [0, 0.17]], 16), x, 0, z);
    for (let i = 0; i < 9; i++) { const w = 1.1 / 9; b(i % 2 ? 'night' : 'satin', projectUV(box(0.09, 0.56, w - 0.003, 0.014), 5), -1.01, 0.58, -0.55 + (i + 0.5) * w); } b('gold', new THREE.CylinderGeometry(0.022, 0.022, 1.14, 18).rotateX(Math.PI / 2), -1.01, 0.87, 0); for (const z of [-0.58, 0.58]) b('gold', new THREE.SphereGeometry(0.036, 16, 12), -1.01, 0.87, z); }
  const sleep = bed(kit, { x: 0.12, z: 4.12, wide: 1.0, top: 0.445, sheet: 'satin', blanket: 'night', throwing: 'amber', pillows: [0], pillowWide: 0.66 });
  put('amber', projectUV(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 26).rotateX(Math.PI / 2), 5), 0.66, 0.53, 4.12);

  /* Lamp: a lit globe with wings */
  pole(kit, 4.42, 1.7, 1.32, { metal: 'gold', base: 0.135 }); put('globe', new THREE.SphereGeometry(0.125, 36, 24), 4.42, 1.44, 1.7); put('gold', new THREE.TorusGeometry(0.128, 0.007, 8, 48).rotateX(Math.PI / 2), 4.42, 1.44, 1.7); for (const s of [-1, 1]) for (const f of wing(s, 0.62)) put('gold', f.translate(s * 0.12, 0, 0), 4.42, 1.44, 1.7, Math.PI / 4);
  shines('globe', { low: 0.12, high: 1.15 }); lamp(4.42, 1.4, 1.7, { color: 0xffd9a0, power: 2.3, reach: 5.2 }); lamp(1.9, 1.35, 1.6, { color: 0xffd08a, power: 0.9, reach: 3 }); lamp(0.55, 1.35, 3.2, { color: 0xffd9a0, power: 0.7, reach: 3 });
  at('gold', rod(V(0, 0, 0), V(0, 0, 0.12), 0.007), 3.12, 1.38); at('globe', new THREE.SphereGeometry(0.055, 24, 16), 3.12, 1.42, 0.13);

  /* Ottoman, a rug edged like a letter, a trunk of parcels */
  put('night', projectUV(lathe([[0, 0.05], [0.18, 0.05], [0.205, 0.09], [0.21, 0.27], [0.18, 0.35], [0, 0.375]], 40), 4), 1.72, 0, 2.86); put('gold', new THREE.TorusGeometry(0.206, 0.007, 8, 48).rotateX(Math.PI / 2), 1.72, 0.1, 2.86); for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; put('gold', rod(V(1.72 + Math.cos(a) * 0.15, 0.06, 2.86 + Math.sin(a) * 0.15), V(1.72 + Math.cos(a) * 0.16, 0, 2.86 + Math.sin(a) * 0.16), 0.012)); }
  const RUG = { x: 3.2, z: 2.05, a: 0.72, b: 0.95 }; put('satin', projectUV(box(RUG.a * 2, 0.012, RUG.b * 2, 0.004), 6), RUG.x, 0.007, RUG.z); for (let i = 0; i < 38; i++) { const tone = ['#a8322c', '#f5f1e8', '#211f27', '#f5f1e8'][i % 4], long = RUG.b * 2, w = long / 38, z = RUG.z - RUG.b + (i + 0.5) * w; if (i % 2 === 0) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.1, 0.002, w), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + p.getX(k) * 0.35); put('dyed', tint(g, tone), RUG.x + s * (RUG.a - 0.06), 0.0138, z); } }
  { const s = [[-0.42, -0.3], [0.42, -0.3], [0.42, 0.3], [-0.42, 0.3]].map(([x, z]) => V(RUG.x + x, 0.0145, RUG.z + z)); for (let i = 0; i < 4; i++) put('night', rod(s[i], s[(i + 1) % 4], 0.006, 0.006, 6)); put('night', rod(s[3], V(RUG.x, 0.0145, RUG.z - 0.0), 0.006, 0.006, 6)); put('night', rod(s[2], V(RUG.x, 0.0145, RUG.z), 0.006, 0.006, 6)); put('seal', disc(0.07, 0.006), RUG.x, 0.016, RUG.z); }
  plant(kit, 0.32, 0, 2.95, { size: 1.15, count: 16, seed: 21 });

  let time = 0; const flow = new THREE.QuadraticBezierCurve3();
  const travel = (dt, busy) => { capsules.forEach((c, i) => { c.t += dt * (0.045 + busy * 0.16); if (c.t > 1.5) c.t = 0; const t = Math.min(1, c.t), k = i ? 1 - t : t; c.line.path.getPointAt(k, c.g.position); c.g.visible = c.t < 1; ahead.copy(c.line.path.getTangentAt(k)).add(c.g.position); c.g.lookAt(ahead.x + zone.origin[0], ahead.y, ahead.z + zone.origin[1]); }); }; travel(1, 0);
  return {
    rugs: [[RUG.x, RUG.z, RUG.a, RUG.b, 0.014]],
    windows: [{ u: wu, half, y0, y1: spring + half }],
    stations: {
      bed: sleep,
      desk({ busy, dt, calm }) { if (!calm) time += dt * (0.25 + busy * 0.75); board.emissiveIntensity = 0.65 + busy * 0.45; pulses.forEach((m, i) => { const t = (time * 0.6 + i * 0.37) % 1, n = (Math.floor(time * 0.6 + i * 0.37) * 2 + i) % spots.length; flow.v0.copy(point(spots[n])); flow.v1.set(C.x + 0.02, C.top + 0.032, C.z); flow.v2.copy(point(spots[(n + 1) % spots.length])); flow.getPoint(t, m.position); }); },
      extra({ busy, dt, calm }) { if (!calm) travel(dt, busy); },
    },
  };
}
