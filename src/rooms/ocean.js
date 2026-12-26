import * as THREE from 'three';
import { V, TAU, bed, box, canvas, cushion, noise, outdoors, pole, projectUV, rod, seeded, shell, stack, tube } from './parts.js';
import { boards } from '../textures.js';

// DeepSeek’s ocean room: the sea in layers along the wall, an aquarium, and a table for long plans.
const PORT = { x: 1.55, y: 2.3, r: 0.6 };
const DEEP = ['#0f3a52', '#16566f', '#23788d', '#4f9fa9', '#8cc4c4'];
const disc = (r, thick, sides = 40) => new THREE.CylinderGeometry(r, r, thick, sides);

// The depth of the sea floor at a point of the chart, 0 to 1.
const depth = (x, y) => 0.55 * noise(x * 2.6 + 4, y * 2.6 + 9) + 0.3 * noise(x * 5.5 + 30, y * 5.5 + 2) + 0.15 * noise(x * 11 + 8, y * 11 + 50);

export function build(kit, zone, plan) {
  const { std, put, tint, lathe, materials, mesh, mover, lamp, shines, textures, root } = kit;
  materials({
    wash: { ...textures.plaster, color: 0xbcdce4, bumpScale: 0.35, roughness: 0.95, shadowSide: THREE.DoubleSide },
    drift: { map: boards([206, 196, 176], { count: 7, contrast: 0.16 }), roughness: 0.75 }, bleached: { map: boards([214, 200, 172], { count: 5, contrast: 0.18 }), roughness: 0.7 },
    copper: { color: 0xc98a5e, roughness: 0.3, metalness: 0.85 }, abyss: { color: 0x0e2f42, roughness: 0.5 }, teal: { color: 0x1c6478, roughness: 0.6 }, sand: { color: 0xe7d9b8, roughness: 0.95 },
    linen: { color: 0xf1f0e6, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.5 }, swell: { color: 0x2b7f95, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.8, side: THREE.DoubleSide }, foam: { color: 0xd8e8e2, roughness: 1, bumpMap: textures.weave, bumpScale: 1.6, side: THREE.DoubleSide },
    shellpink: { color: 0xf0cfc0, roughness: 0.75, bumpMap: textures.weave, bumpScale: 1, side: THREE.DoubleSide },
    water: { color: 0x3fb2c6, emissive: 0x1c8fb0, emissiveIntensity: 0.6, roughness: 0.3 }, bell: { color: 0xfbe9e2, emissive: 0xffc2b0, emissiveIntensity: 1, roughness: 0.5, side: THREE.DoubleSide },
    glass: { color: 0xd5f2f4, roughness: 0.04, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 2 },
  });
  const { x: px, y: py, r } = PORT, hole = new THREE.Path(); hole.absarc(px, py, r, 0, TAU, true);
  shell(kit, zone, { wall: 'wash', floor: 'drift', holes: [hole], curve: 64 });

  /* Waves in five depths, cut in relief across the whole wall, low on the left and breaking on the right */
  DEEP.toReversed().forEach((tone, k) => {
    const s = new THREE.Shape(), base = 1.62 - k * 0.27; s.moveTo(0.01, 0.02);
    for (let i = 0; i <= 90; i++) { const x = 0.01 + i / 90 * 4.78, swell = Math.sin(x * (1.5 + k * 0.22) + k * 1.9) * 0.11 + Math.sin(x * 3.7 + k * 4) * 0.03; s.lineTo(x, base + swell - 0.16 * Math.exp(-(((x - px) / 0.8) ** 2)) * (k < 2 ? 1 : 0)); }
    s.lineTo(4.79, 0.02); s.closePath();
    put('dyed', tint(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), tone), 0, 0, 0.004 + k * 0.021);
  });
  /* Porthole: a copper ring with its bolts */
  put('copper', new THREE.TorusGeometry(r + 0.035, 0.06, 14, 80), px, py, 0.03); put('copper', new THREE.TorusGeometry(r - 0.02, 0.022, 10, 80), px, py, -0.03);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put('abyss', disc(0.017, 0.02, 12).rotateX(Math.PI / 2), px + Math.cos(a) * (r + 0.036), py + Math.sin(a) * (r + 0.036), 0.092); }
  outdoors(kit, px - r, px + r, py - r, py + r, 61);

  /* A chart of the deep, framed */
  const map = canvas(420, 520, (c, w, h) => {
    const image = c.createImageData(w, h), tones = DEEP.map((t) => new THREE.Color(t).convertLinearToSRGB());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = depth(x / 210, y / 210) * 11, level = Math.min(4, Math.max(0, Math.floor(d - 3))), edge = d % 1 < 0.07 ? 0.75 : 1, t = tones[level], i = (y * w + x) * 4; image.data[i] = t.r * 255 * edge; image.data[i + 1] = t.g * 255 * edge; image.data[i + 2] = t.b * 255 * edge; image.data[i + 3] = 255; }
    c.putImageData(image, 0, 0); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * 70, 0); c.lineTo(i * 70, h); c.moveTo(0, i * 87); c.lineTo(w, i * 87); c.stroke(); }
    c.strokeStyle = '#f7b08f'; c.lineWidth = 5; c.setLineDash([12, 9]); c.beginPath(); c.moveTo(50, 460); c.bezierCurveTo(150, 330, 210, 420, 260, 250); c.bezierCurveTo(290, 150, 350, 160, 370, 60); c.stroke();
  });
  put('bleached', projectUV(box(0.82, 1.0, 0.03, 0.006), 0.8, 'y'), 2.72, 2.42, 0.02); const print = mesh(std({ map, roughness: 0.6 }), new THREE.PlaneGeometry(0.72, 0.9), root); print.position.set(2.72, 2.42, 0.037);
  // A shelf of finds: a diving helmet, shells, a bottle
  put('bleached', projectUV(box(1.36, 0.04, 0.27, 0.008), 0.6), 3.92, 2.2, 0.14); for (const x of [3.4, 4.44]) put('copper', rod(V(x, 2.0, 0.01), V(x, 2.18, 0.23), 0.008));
  { const y = 2.22, x = 3.62; put('copper', new THREE.SphereGeometry(0.15, 36, 26), x, y + 0.2, 0.14); put('copper', lathe([[0, 0], [0.17, 0], [0.175, 0.02], [0.13, 0.075], [0, 0.08]], 40), x, y, 0.14); put('abyss', disc(0.075, 0.03).rotateX(Math.PI / 2), x, y + 0.21, 0.275); put('copper', new THREE.TorusGeometry(0.08, 0.016, 10, 36), x, y + 0.21, 0.285); for (const s of [-1, 1]) { put('copper', new THREE.TorusGeometry(0.045, 0.011, 8, 28).rotateY(Math.PI / 2), x + s * 0.148, y + 0.21, 0.16); } for (let i = 0; i < 3; i++) put('copper', rod(V(x - 0.04 + i * 0.04, y + 0.145, 0.297), V(x - 0.04 + i * 0.04, y + 0.275, 0.297), 0.004)); }
  const spiral = (x, y, z, k, tone, turn = 0) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * TAU * 2.6, q = 0.07 * k * t ** 1.5; pts.push(V(Math.cos(a) * q, 0.075 * k + Math.sin(a) * q, 0)); } put('dyed', tint(tube(pts, 0.018 * k, false, 70), tone), x, y, z, turn); };
  spiral(4.02, 2.22, 0.15, 1.15, '#f0cfae', 0.4); spiral(4.2, 2.22, 0.12, 0.7, '#e7a98c', -0.3); put('glass', lathe([[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.13], [0.02, 0.19], [0.02, 0.24], [0.027, 0.245]], 26), 4.42, 2.22, 0.14); put('sand', disc(0.052, 0.04), 4.42, 2.245, 0.14);

  /* Aquarium: kelp, coral, a school that never stops */
  const A = { x: 3.9, w: 1.52, d: 0.5, y0: 0.52, y1: 1.5 }, tall = A.y1 - A.y0;
  put('bleached', projectUV(box(A.w + 0.06, A.y0 - 0.06, A.d + 0.05, 0.012), 0.8), A.x, A.y0 / 2 + 0.01, 0.3); put('abyss', box(A.w + 0.02, 0.06, A.d, 0.004), A.x, 0.03, 0.3);
  for (const s of [-1, 0, 1]) { put('teal', box(0.48, 0.32, 0.014, 0.01), A.x + s * 0.505, 0.27, 0.582); put('copper', new THREE.TorusGeometry(0.028, 0.006, 8, 24), A.x + s * 0.505, 0.36, 0.595); }
  put('water', new THREE.BoxGeometry(A.w - 0.03, tall - 0.08, 0.012), A.x, A.y0 + tall / 2, 0.07); put('sand', projectUV(cushion(A.w - 0.04, A.d - 0.06, 0.05, (x, z) => noise(x * 5 + 3, z * 5) * 0.05, { rim: 0.01, segments: 30 }), 1), A.x, A.y0, 0.3);
  for (const y of [A.y0, A.y1]) { put('copper', box(A.w + 0.05, 0.035, 0.03, 0.006), A.x, y, 0.3 + A.d / 2); put('copper', box(A.w + 0.05, 0.035, 0.03, 0.006), A.x, y, 0.3 - A.d / 2 + 0.01); for (const s of [-1, 1]) put('copper', box(0.03, 0.035, A.d, 0.006), A.x + s * (A.w / 2 + 0.01), y, 0.3); }
  for (const s of [-1, 1]) put('copper', box(0.028, tall, 0.028, 0.005), A.x + s * (A.w / 2 + 0.01), A.y0 + tall / 2, 0.3 + A.d / 2);
  put('glass', new THREE.BoxGeometry(A.w, tall, 0.01), A.x, A.y0 + tall / 2, 0.3 + A.d / 2); put('glass', new THREE.BoxGeometry(0.01, tall, A.d), A.x + A.w / 2, A.y0 + tall / 2, 0.3);
  const random = seeded(19);
  for (let k = 0; k < 9; k++) { const x = A.x + (k < 5 ? -0.66 : 0.42) + random() * 0.26, z = 0.14 + random() * 0.24, long = 0.45 + random() * 0.35, pts = []; for (let i = 0; i <= 6; i++) pts.push(V(x + Math.sin(i * 1.1 + k) * 0.03, A.y0 + 0.03 + long * i / 6, z)); put('dyed', tint(tube(pts, 0.011, false, 22).scale(1, 1, 1), k % 2 ? '#3f8f63' : '#2e7258')); for (let i = 1; i < 6; i++) { const leaf = new THREE.SphereGeometry(1, 8, 6).scale(0.045, 0.013, 0.02).rotateZ(i % 2 ? 0.6 : 2.5); put('dyed', tint(leaf, '#57a873'), pts[i].x + (i % 2 ? 0.035 : -0.035), pts[i].y + 0.02, z); } }
  for (const [x, z, k, tone] of [[-0.18, 0.34, 1, '#ef7f6a'], [0.18, 0.2, 0.8, '#f3b45c'], [0.02, 0.44, 0.55, '#e06a8c']]) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, b = V(A.x + x, A.y0 + 0.03, z), tip = V(A.x + x + Math.cos(a) * 0.1 * k, A.y0 + (0.16 + (i % 3) * 0.05) * k, z + Math.sin(a) * 0.06 * k); put('dyed', tint(rod(b, tip, 0.016 * k, 0.01 * k, 8), tone)); put('dyed', tint(new THREE.SphereGeometry(0.017 * k, 10, 8), tone), tip.x, tip.y, tip.z); }
  const swim = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(), tone = ['#ff8a4c', '#ffd15c', '#f4f6ff', '#ff8a4c', '#7fd8ff', '#ffd15c', '#ff6f7f'][i], body = std({ color: tone, emissive: tone, emissiveIntensity: 0.18, roughness: 0.4 }), k = 0.8 + (i % 3) * 0.2; const flank = new THREE.SphereGeometry(1, 14, 10).scale(0.052 * k, 0.034 * k, 0.018 * k), fluke = new THREE.ConeGeometry(0.03 * k, 0.045 * k, 4).scale(1, 1, 0.3).rotateZ(-Math.PI / 2).translate(-0.062 * k, 0, 0); mesh(body, flank, g); mesh(body, fluke, g); mover(g); return g; });
  lamp(A.x, 1.2, 0.85, { color: 0x9fe6f2, power: 0.8, reach: 2.8 }); shines('water', { low: 0.45, high: 1.25 });

  /* The chart table: a round of sea floor under a glass sheet, with the moves to come marked on it */
  const T = { x: 1.55, z: 1.6, top: 0.74, r: 0.54 };
  put('bleached', projectUV(lathe([[0, T.top - 0.07], [T.r - 0.02, T.top - 0.07], [T.r, T.top - 0.05], [T.r, T.top], [T.r - 0.05, T.top + 0.004], [T.r - 0.05, T.top - 0.02], [0, T.top - 0.02]], 72), 0.8), T.x, 0, T.z); put('copper', new THREE.TorusGeometry(T.r + 0.002, 0.009, 8, 80).rotateX(Math.PI / 2), T.x, T.top - 0.035, T.z);
  put('teal', projectUV(lathe([[0, 0], [0.32, 0], [0.33, 0.03], [0.14, 0.09], [0.1, 0.2], [0.1, 0.45], [0.18, 0.6], [0.4, T.top - 0.07], [0, T.top - 0.07]], 48), 0.8), T.x, 0, T.z);
  { const n = kit.mobile ? 48 : 72, g = new THREE.PlaneGeometry(0.98, 0.98, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, colors = new Float32Array(p.count * 3), c = new THREE.Color(), tones = DEEP.concat('#e9dcb6').map((t) => new THREE.Color(t));
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const q = Math.max(Math.abs(x), Math.abs(z)), l = Math.hypot(x, z) || 1; x *= q / l; z *= q / l; const level = Math.min(5, Math.max(0, Math.floor(depth(x * 2.2 + 1, z * 2.2 + 1) * 12 - 3))); p.setXYZ(i, x, level * 0.013, z); c.copy(tones[level]); colors.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); g.computeVertexNormals(); put('dyed', g, T.x, T.top - 0.016, T.z); }
  // One marker for everybody in the house, in their own colour, moved as the plan changes
  const tokens = plan.roster.slice(0, 8).map((who, i) => { const g = new THREE.Group(); mesh(std({ color: who.color, roughness: 0.35 }), lathe([[0, 0], [0.022, 0], [0.022, 0.01], [0.007, 0.022], [0.006, 0.045], [0, 0.05]], 16).translate(0, 0, 0), g); const head = mesh(g.children[0].material, new THREE.SphereGeometry(0.014, 12, 10), g); head.position.y = 0.055; const a = i / plan.roster.length * TAU + 0.4, q = 0.2 + (i % 3) * 0.09; g.position.set(T.x + Math.cos(a) * q, T.top + 0.052, T.z + Math.sin(a) * q); g.userData = { a, q }; mover(g); return g; });
  { const g = new THREE.Group(); g.position.set(T.x + 0.3, T.top + 0.055, T.z - 0.2); for (const s of [-1, 1]) put('copper', rod(V(T.x + 0.2, T.top + 0.2, T.z + 0.24), V(T.x + 0.2 + s * 0.05, T.top + 0.055, T.z + 0.24 + s * 0.02), 0.005, 0.002, 6)); }
  put('foam', projectUV(lathe([[0, 0], [0.17, 0], [0.19, 0.03], [0.18, 0.07], [0, 0.085]], 36), 4), 1.55, 0.415, 0.75); put('copper', disc(0.13, 0.014), 1.55, 0.408, 0.75); put('bleached', lathe([[0, 0], [0.16, 0], [0.165, 0.02], [0.05, 0.06], [0.04, 0.4], [0, 0.4]], 32), 1.55, 0, 0.75);

  /* Bed: a boat drawn up on the sand */
  { const L = 2.18, half = 0.53, rows = 40, cols = 18, position = [], index = [];   // the hull, stern at the pillow
    for (let i = 0; i <= rows; i++) { const t = i / rows, w = half * (1 + 0.03 * Math.sin(t * Math.PI)), rise = 0.4 + 0.3 * (t > 0.8 ? ((t - 0.8) / 0.2) ** 2 * 0.3 : 0) + 0.28 * Math.max(0, 0.18 - t) / 0.18; for (let j = 0; j <= cols; j++) { const a = (j / cols - 0.5) * Math.PI, x = Math.sin(a) * w, y = 0.05 + (1 - Math.cos(a) ** 0.6) * rise; position.push(x, y, t * L); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; index.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setIndex(index.filter((_, i) => i % 12 < 6)); g.computeVertexNormals(); materials({ hull: { map: boards([176, 142, 104], { count: 9, contrast: 0.2 }), roughness: 0.6, side: THREE.DoubleSide } }); put('hull', projectUV(g, 0.9, 'z'), 0.6, 0, 2.38);
    for (const s of [0, cols]) put('teal', tube(Array.from({ length: 21 }, (_, i) => { const k = (Math.round(i * rows / 20) * (cols + 1) + s) * 3; return V(0.6 + position[k], position[k + 1], 2.38 + position[k + 2]); }), 0.02, false, 60)); put('teal', box(1.08, 0.3, 0.05, 0.02), 0.6, 0.58, 2.38); { const e = new THREE.Shape(); e.moveTo(-0.53, 0); e.lineTo(-0.53, 0.44); e.quadraticCurveTo(-0.2, 0.5, 0, 0.66); e.quadraticCurveTo(0.2, 0.5, 0.53, 0.44); e.lineTo(0.53, 0); e.quadraticCurveTo(0, -0.05, -0.53, 0); put('teal', new THREE.ExtrudeGeometry(e, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), 0.6, 0.06, 4.55); put('copper', new THREE.TorusGeometry(0.05, 0.01, 8, 26), 0.6, 0.55, 4.6); } put('copper', new THREE.TorusGeometry(0.07, 0.012, 8, 30), 0.6, 0.61, 2.352); }
  const sleep = bed(kit, { x: 0.6, z: 2.42, turn: -Math.PI / 2, wide: 0.9, top: 0.415, sheet: 'linen', blanket: 'swell', throwing: 'foam', pillows: [0], pillowWide: 0.62, down: 0.2 });
  // Bedside: a drum with a lit float
  put('bleached', disc(0.16, 0.36), 0.32, 0.18, 2.08); put('copper', new THREE.TorusGeometry(0.16, 0.006, 6, 40).rotateX(Math.PI / 2), 0.32, 0.34, 2.08); put('bell', new THREE.SphereGeometry(0.075, 26, 18), 0.3, 0.435, 2.08); stack(kit, 0.4, 0.361, 2.14, ['#1c6478'], { w: 0.12, d: 0.08, thick: 0.018 }); lamp(0.4, 0.6, 2.1, { color: 0xffc9b4, power: 0.4, reach: 2 });

  /* The shell chair */
  { const g = new THREE.SphereGeometry(1, 72, 26, 0, TAU, 0, Math.PI * 0.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), q = Math.hypot(p.getX(i), p.getZ(i)), rib = 1 + 0.045 * Math.cos(a * 18) * q; p.setXYZ(i, Math.sin(a) * q * rib * 0.44, p.getY(i), Math.cos(a) * q * rib * 0.44); }
    // laid open: the bowl’s back half stands up as a fan, the front half is the seat
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.min(1, Math.hypot(x, z) / 0.44), back = Math.max(0, -z / 0.44); p.setXYZ(i, x * (1 - 0.06 * back), 0.3 + q ** 2.2 * 0.09 + back ** 1.25 * 0.66, z * (1 - 0.18 * back)); } g.computeVertexNormals(); put('shellpink', projectUV(g, 4), 3.85, 0.0, 1.43);
    put('foam', projectUV(cushion(0.62, 0.5, 0.09, undefined, { rim: 0.16, segments: 24 }), 4), 3.85, 0.33, 1.49); put('copper', lathe([[0, 0], [0.24, 0], [0.25, 0.02], [0.05, 0.05], [0.045, 0.28], [0.14, 0.32], [0, 0.32]], 40), 3.85, 0, 1.45); put('swell', projectUV(cushion(0.3, 0.28, 0.08, undefined, { rim: 0.1, segments: 18 }).rotateX(1.1), 5), 3.85, 0.56, 1.26); }

  /* Sonar: a round screen with a sweep that never settles */
  const S = { x: 4.35, z: 3.6 }; put('teal', lathe([[0, 0], [0.27, 0], [0.28, 0.03], [0.2, 0.08], [0.17, 0.5], [0.24, 0.72], [0, 0.72]], 44), S.x, 0, S.z); put('copper', new THREE.TorusGeometry(0.2, 0.008, 8, 44).rotateX(Math.PI / 2), S.x, 0.08, S.z);
  const head = new THREE.Group(); head.position.set(S.x, 0.82, S.z); head.rotation.set(0.42, 0, 0.42); mover(head); mesh('copper', new THREE.CylinderGeometry(0.28, 0.23, 0.14, 48), head);
  const scope = canvas(256, 256, (c) => { c.fillStyle = '#052a30'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#4fe0c0'; c.globalAlpha = 0.6; c.lineWidth = 2; for (const q of [38, 76, 114]) { c.beginPath(); c.arc(128, 128, q, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(14, 128); c.lineTo(242, 128); c.moveTo(128, 14); c.lineTo(128, 242); c.stroke(); c.globalAlpha = 1; c.fillStyle = '#a5ffe4'; for (const [x, y, q] of [[172, 82, 7], [92, 170, 5], [70, 96, 4], [190, 160, 5]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } });
  const dial = std({ map: scope, emissive: 0xffffff, emissiveMap: scope, emissiveIntensity: 0.9, roughness: 0.3 }); mesh(dial, new THREE.CircleGeometry(0.235, 48).rotateX(-Math.PI / 2), head).position.y = 0.0715;
  const sweep = mesh(new THREE.MeshBasicMaterial({ color: 0x7dffd8, transparent: true, opacity: 0.45, depthWrite: false }), new THREE.CircleGeometry(0.225, 16, 0, 0.7).rotateX(-Math.PI / 2), head); sweep.position.y = 0.074; sweep.userData.shine = true;
  for (let i = 0; i < 3; i++) put('copper', disc(0.022, 0.03, 18).rotateX(Math.PI / 2), S.x - 0.08 + i * 0.08, 0.56, S.z + 0.2);

  /* A jellyfish for a lamp */
  pole(kit, 4.32, 2.43, 1.52, { metal: 'copper', base: 0.14 }); put('bell', lathe([[0.0, 0.2], [0.07, 0.19], [0.14, 0.14], [0.18, 0.06], [0.185, 0.0], [0.17, -0.012], [0.15, 0.0]], 44), 4.32, 1.46, 2.43);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, long = 0.28 + (i % 3) * 0.09, q = 0.12 + (i % 2) * 0.03; put('bell', tube(Array.from({ length: 6 }, (_, k) => V(4.32 + Math.cos(a) * q + Math.sin(k * 1.5 + i) * 0.014, 1.46 - long * k / 5, 2.43 + Math.sin(a) * q + Math.cos(k * 1.3 + i) * 0.014)), 0.006, false, 14)); }
  shines('bell', { low: 0.12, high: 1.1 }); lamp(4.32, 1.35, 2.43, { color: 0xffd2bd, power: 2.3, reach: 5.2 });

  /* Pouf like an urchin, and a rug with the tide on it */
  put('teal', projectUV(lathe([[0, 0.02], [0.17, 0.02], [0.215, 0.1], [0.22, 0.19], [0.19, 0.3], [0.11, 0.35], [0, 0.36]], 40), 4), 1.95, 0, 2.55); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; put('foam', tube([0.04, 0.1, 0.19, 0.29, 0.35].map((y, k) => { const q = [0.187, 0.217, 0.222, 0.197, 0.112][k]; return V(1.95 + Math.cos(a) * q, y, 2.55 + Math.sin(a) * q); }), 0.004, false, 12)); }
  const RUG = [2.95, 2.95, 0.95, 0.8]; [['teal', 1], ['foam', 0.9], ['swell', 0.7], ['foam', 0.46], ['shellpink', 0.24]].forEach(([tone, k], i) => { const s = new THREE.Shape(); for (let j = 0; j <= 64; j++) { const a = j / 64 * TAU, q = k * (1 + 0.05 * Math.sin(a * 3 + i * 1.3) + 0.03 * Math.sin(a * 5 + i)); s[j ? 'lineTo' : 'moveTo'](Math.cos(a) * q * RUG[2], Math.sin(a) * q * RUG[3]); } put(tone, projectUV(new THREE.ExtrudeGeometry(s, { depth: 0.011 + i * 0.0006, bevelEnabled: false }).rotateX(-Math.PI / 2), 5), RUG[0], 0.001, RUG[1]); });
  // Shells and a float in the corner by the door
  spiral(0.3, 0, 4.55, 1.6, '#f3d8bd', 0.7);

  let time = 0, swept = 0;
  const school = (dt) => { time += dt; swim.forEach((g, i) => { const t = time * (0.22 + (i % 4) * 0.05) + i * 2.1, x = Math.sin(t), way = Math.cos(t); g.position.set(A.x + x * 0.58, A.y0 + 0.3 + (i * 0.37 % 1) * 0.5 + Math.sin(t * 2.3) * 0.03, 0.18 + (i * 0.61 % 1) * 0.24); g.rotation.y = Math.PI * (0.5 - 0.5 * THREE.MathUtils.clamp(way * 4, -1, 1)) + Math.sin(time * 9 + i) * 0.12; }); }; school(1);
  return {
    rugs: [[RUG[0], RUG[1], 0.7, 0.58, 0.014]],
    windows: [{ round: PORT }],
    stations: {
      bed: sleep,
      desk({ busy, dt, calm }) { if (!calm) school(dt); tokens.forEach((g, i) => { if (!calm) g.userData.a += dt * busy * 0.09 * (i % 2 ? 1 : -0.7); g.position.x = T.x + Math.cos(g.userData.a) * g.userData.q; g.position.z = T.z + Math.sin(g.userData.a) * g.userData.q; }); },
      extra({ busy, dt, calm }) { if (!calm) swept += dt * (1.1 + busy * 1.4); sweep.rotation.y = -swept; dial.emissiveIntensity = 0.75 + busy * 0.5; },
    },
  };
}
