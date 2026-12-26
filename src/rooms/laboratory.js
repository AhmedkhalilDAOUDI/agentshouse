import * as THREE from 'three';
import { V, TAU, bed, box, canvas, cushion, noise, outdoors, plant, pole, projectUV, rod, seeded, shell, stack, tube } from './parts.js';
import { hexagons } from '../textures.js';

// Gemini’s laboratory: cobalt, white and glass, under one big round window.
const ROUND = { x: 1.5, y: 2.22, r: 0.86 };
const LIQUID = ['#2f5bff', '#7a5cf0', '#23b5cf', '#e0a63a', '#c45a9a', '#3f9e7a'];
const disc = (r, thick, sides = 28) => new THREE.CylinderGeometry(r, r, thick, sides);
const hex = (r, thick, turn = Math.PI / 6) => new THREE.CylinderGeometry(r, r, thick, 6).rotateY(turn);

// The periodic table: symbols in order, and the column each period starts to skip.
const SYMBOLS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
function cellOf(n) {   // [column, row], both from 0; the two long rows sit below
  if (n === 1) return [0, 0]; if (n === 2) return [17, 0];
  if (n <= 18) { const k = (n - 3) % 8; return [k < 2 ? k : k + 10, n <= 10 ? 1 : 2]; }
  if (n <= 54) return [(n - 19) % 18, n <= 36 ? 3 : 4];
  const row = n <= 86 ? 5 : 6, k = n - (row === 5 ? 55 : 87);
  return k < 2 ? [k, row] : k < 17 ? [k + 1, row + 2.35] : [k - 14, row];
}
const family = (n) => { const [column, row] = cellOf(n); return row > 7 ? '#8d7be0' : n === 1 || (column > 12 && column < 17 && [6, 7, 8, 15, 16, 34].includes(n)) ? '#59b7c9' : column === 17 ? '#b7a4f2' : column === 16 ? '#6fa7ee' : column < 2 ? '#3a63e6' : column < 12 ? '#24409f' : '#5d7fd8'; };

// A faceted crystal standing on its foot.
const crystal = (r, tall, sides = 6) => { const g = new THREE.LatheGeometry([[0, 0], [r * 0.8, 0], [r, tall * 0.12], [r * 0.94, tall * 0.74], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed(); g.computeVertexNormals(); return g; };

export function build(kit, zone) {
  const { std, put, tint, lathe, frame, materials, mesh, mover, lamp, shines, textures, root } = kit;
  materials({
    wash: { ...textures.plaster, color: 0xe6ebf4, bumpScale: 0.3, roughness: 0.95, shadowSide: THREE.DoubleSide },
    floor: { map: hexagons(), roughness: 0.24 },
    white: { color: 0xf3f5f8, roughness: 0.32 }, cobalt: { color: 0x1f3fae, roughness: 0.34 }, navy: { color: 0x16224f, roughness: 0.5 },
    steel: { color: 0xc3cbd8, roughness: 0.26, metalness: 0.85 },
    velvet: { color: 0x2544ac, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.8, side: THREE.DoubleSide }, frost: { color: 0xc8c6ea, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.9, side: THREE.DoubleSide }, linen: { color: 0xf0f2f7, roughness: 0.95, bumpMap: textures.weave, bumpScale: 0.5 },
    boucle: { color: 0xe3e6ee, roughness: 1, bumpMap: textures.weave, bumpScale: 3 }, stone: { color: 0xdadee6, roughness: 0.6 },
    gem: { vertexColors: true, roughness: 0.14, metalness: 0.15, flatShading: true, envMapIntensity: 2.2 },
    fluid: { vertexColors: true, roughness: 0.12, envMapIntensity: 1.5 },
    paper: { color: 0xf4f8ff, emissive: 0xcfdcff, emissiveIntensity: 1, roughness: 0.6 }, halo: { color: 0xffffff, emissive: 0xaecbff, emissiveIntensity: 1 }, glowing: { color: 0x9fb8ff, emissive: 0x4a74ff, emissiveIntensity: 1, roughness: 0.2 },
    leaf: { color: 0x7d9a86, roughness: 0.7, side: THREE.DoubleSide }, pot: { color: 0xe9edf4, roughness: 0.5 },
    glass: { color: 0xdfeaff, roughness: 0.04, transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 2 },
  });
  const { x: cx, y: cy, r } = ROUND, hole = new THREE.Path(); hole.absarc(cx, cy, r, 0, TAU, true);
  shell(kit, zone, { wall: 'wash', floor: 'floor', holes: [hole], curve: 72 });

  /* The round window: a white reveal, a six-sided ring of bars, and a line of light behind the rim */
  put('white', new THREE.TorusGeometry(r + 0.01, 0.035, 10, 96), cx, cy, 0.012);
  put('halo', new THREE.TorusGeometry(r + 0.075, 0.011, 8, 96), cx, cy, 0.02);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6, b = a + TAU / 6, q = r * 0.5, at = (t, k) => V(cx + Math.cos(t) * k, cy + Math.sin(t) * k, -0.08); put('cobalt', rod(at(a, q), at(b, q), 0.013, 0.013, 6)); put('cobalt', rod(at(a, q), at(a, r), 0.013, 0.013, 6)); }
  outdoors(kit, cx - r, cx + r, cy - r, cy + r, 23);
  shines('halo', { low: 0.35, high: 1.5 });
  lamp(cx, cy, 0.5, { color: 0xcfdcff, power: 1.1, reach: 4 });

  /* The periodic table, enamelled, with its owner’s own square lit */
  const chart = canvas(1024, 560, (c, w, h) => {
    c.fillStyle = '#101a44'; c.fillRect(0, 0, w, h); const cw = (w - 60) / 18, ch = (h - 60) / 9.35; c.textAlign = 'center';
    SYMBOLS.forEach((symbol, i) => { const [column, row] = cellOf(i + 1), x = 30 + column * cw, y = 28 + row * ch, own = symbol === 'Ge'; c.fillStyle = own ? '#ffffff' : family(i + 1); c.beginPath(); c.roundRect(x + 2, y + 2, cw - 4, ch - 4, 5); c.fill(); c.fillStyle = own ? '#1b2f9c' : '#f4f7ff'; c.font = '700 24px system-ui, sans-serif'; c.fillText(symbol, x + cw / 2, y + ch * 0.72); c.font = '500 11px system-ui, sans-serif'; c.fillText(String(i + 1), x + cw * 0.27, y + ch * 0.3); });
  });
  put('steel', box(1.98, 1.1, 0.026, 0.008), 3.74, 1.98, 0.014); const table = mesh(std({ map: chart, roughness: 0.28 }), new THREE.PlaneGeometry(1.94, 1.06), root); table.position.set(3.74, 1.98, 0.0285); table.receiveShadow = true;
  put('white', projectUV(box(4.8, 0.09, 0.022, 0.006), 1), 2.4, 0.045, 0.011);

  /* Bench of glassware under the window */
  const bench = frame(1.4, 0, 0.24), top = 0.66;
  bench('white', box(2.3, 0.04, 0.46, 0.012), 0, top - 0.02, 0); bench('cobalt', box(2.3, 0.018, 0.462, 0.004), 0, top - 0.05, 0);
  for (const u of [-0.8, 0.02, 0.84]) { bench('white', box(0.56, 0.48, 0.38, 0.012), u, 0.36, -0.02); bench('navy', box(0.54, 0.1, 0.34, 0.004), u, 0.06, -0.03); for (let i = 0; i < 2; i++) { bench(i || u > 0.5 ? 'white' : 'cobalt', box(0.52, 0.2, 0.014, 0.004), u, 0.245 + i * 0.225, 0.176); bench('steel', box(0.2, 0.012, 0.018, 0.004), u, 0.31 + i * 0.225, 0.19); } }
  // Vessels: a profile in glass, and the same shape a little smaller, filled
  const vessel = (at, u, v, w, shape, tone, fill = 0.45) => { const tall = shape.at(-1)[1], inner = [[0, 0.006], ...shape.filter(([, y]) => y < tall * fill).map(([x, y]) => [Math.max(0, x - 0.004), y + 0.004])], level = tall * fill, i = shape.findIndex(([, y]) => y >= level), [x0, y0] = shape[i - 1], [x1, y1] = shape[i], edge = x0 + (x1 - x0) * (level - y0) / (y1 - y0) - 0.004; at('glass', lathe(shape, 26), u, v, w); at('fluid', tint(lathe([...inner, [edge, level], [0, level]], 24), tone), u, v, w); };
  const cone = (k) => [[0, 0], [0.056, 0], [0.06, 0.008], [0.02, 0.1], [0.018, 0.135], [0.023, 0.14]].map(([x, y]) => [x * k, y * k]), round = (k) => [[0, 0], ...Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i + 1) / 10 * 2.75; return [Math.cos(a) * 0.05, 0.05 + Math.sin(a) * 0.05]; }), [0.015, 0.105], [0.015, 0.16], [0.02, 0.165]].map(([x, y]) => [x * k, y * k]), beaker = (k) => [[0, 0], [0.042, 0], [0.045, 0.006], [0.045, 0.1], [0.049, 0.105]].map(([x, y]) => [x * k, y * k]);
  vessel(bench, -1.0, top, 0.02, cone(1.35), LIQUID[0], 0.4); vessel(bench, -0.84, top, -0.09, beaker(1.3), LIQUID[2], 0.6); vessel(bench, -0.72, top, 0.06, cone(1), LIQUID[1], 0.5);
  { const u = -0.48; for (const s of [-1, 1]) bench('steel', box(0.012, 0.11, 0.07, 0.003), u + s * 0.15, top + 0.055, 0.02); for (const y of [0.012, 0.085]) bench('steel', box(0.3, 0.008, 0.07, 0.002), u, top + y, 0.02); for (let i = 0; i < 6; i++) vessel(bench, u - 0.115 + i * 0.046, top + 0.016, 0.02, [[0, 0], [0.012, 0.004], [0.015, 0.016], [0.015, 0.15], [0.018, 0.152]], LIQUID[i], 0.32 + (i * 7 % 5) * 0.08); }
  { const u = -0.2; bench('steel', box(0.14, 0.014, 0.12, 0.004), u, top + 0.007, -0.04); bench('steel', rod(V(0, 0, 0), V(0, 0.5, 0), 0.006), u - 0.03, top, -0.07); bench('glass', disc(0.013, 0.32), u + 0.03, top + 0.32, -0.04); bench('fluid', tint(disc(0.0095, 0.2), LIQUID[4]), u + 0.03, top + 0.26, -0.04); bench('steel', rod(V(u - 0.03, top + 0.36, -0.07), V(u + 0.03, top + 0.36, -0.04), 0.004)); vessel(bench, u + 0.03, top + 0.014, -0.04, cone(0.85), LIQUID[4], 0.3); }
  { const at = frame(1.53, top, 0.24, 0.5);   // microscope
    at('navy', box(0.13, 0.024, 0.17, 0.008), 0, 0.012, 0); at('white', projectUV(tube([V(0, 0.02, -0.06), V(0, 0.14, -0.08), V(0, 0.24, -0.05), V(0, 0.27, 0.01)], 0.017, false, 20), 1)); at('navy', box(0.1, 0.01, 0.1, 0.003), 0, 0.09, 0.0); at('white', rod(V(0, 0.13, 0.0), V(0, 0.27, 0.0), 0.02)); at('steel', rod(V(0, 0.1, 0), V(0, 0.14, 0), 0.01)); at('navy', rod(V(0, 0.26, 0.0), V(0, 0.34, 0.06), 0.014)); at('steel', disc(0.018, 0.05).rotateZ(Math.PI / 2), 0, 0.12, -0.075); }
  vessel(bench, 0.4, top, -0.06, beaker(1.5), LIQUID[3], 0.35); vessel(bench, 0.52, top, 0.07, cone(1.1), LIQUID[0], 0.55);
  // A ball-and-stick model: benzene
  { const at = frame(2.05, top + 0.012, 0.24, 0.3); at('white', hex(0.12, 0.022)); at('steel', rod(V(0, 0, 0), V(0, 0.1, 0), 0.005)); for (let i = 0; i < 6; i++) { const p = (k, n) => V(Math.cos(i * TAU / 6 + n * TAU / 6) * k, 0.18 + Math.sin(i * TAU / 6 + n * TAU / 6) * k, 0); at('steel', rod(p(0.08, 0), p(0.08, 1), 0.006, 0.006, 8)); at('steel', rod(p(0.08, 0), p(0.135, 0), 0.005, 0.005, 8)); const c = p(0.08, 0), h = p(0.138, 0); at('cobalt', new THREE.SphereGeometry(0.023, 18, 12), c.x, c.y, c.z); at('white', new THREE.SphereGeometry(0.014, 14, 10), h.x, h.y, h.z); } }
  plant(kit, 2.36, top, 0.2, { size: 0.8, count: 11, seed: 9 });
  /* The reaction: a flask that simmers, a column it climbs, and a receiver that fills while its owner works */
  const E = { x: 1.34, z: 1.54, top: 0.42 }, rig = frame(E.x, 0, E.z, 0.1), glassAt = (parent, geometry) => mesh('glass', geometry, parent);
  rig('white', box(0.86, 0.035, 0.46, 0.012), 0, E.top - 0.018, 0); rig('cobalt', box(0.86, 0.016, 0.462, 0.004), 0, E.top - 0.044, 0); for (const u of [-0.38, 0.38]) for (const w of [-0.18, 0.18]) rig('steel', rod(V(u, 0, w), V(u, E.top - 0.04, w), 0.012)); rig('steel', box(0.78, 0.014, 0.4, 0.004), 0, 0.14, 0);
  for (const [u, tone] of [[-0.26, '#eef1f7'], [-0.02, '#1f3fae'], [0.22, '#eef1f7']]) rig('dyed', tint(box(0.21, 0.15, 0.3, 0.008), tone), u, 0.225, 0);
  rig('steel', rod(V(-0.05, E.top, -0.13), V(-0.05, 1.36, -0.13), 0.009)); rig('steel', box(0.3, 0.014, 0.16, 0.004), -0.05, E.top + 0.007, -0.1);
  for (const [u, y] of [[0.16, 0.74], [0.16, 1.12], [-0.27, 0.92]]) rig('steel', rod(V(-0.05, y, -0.13), V(u, y, 0), 0.006));
  rig('navy', disc(0.075, 0.05, 32), 0.16, E.top + 0.025, 0); rig('glowing', disc(0.06, 0.006, 32), 0.16, E.top + 0.053, 0);
  const works = new THREE.Group(); works.position.set(E.x, 0, E.z); works.rotation.y = 0.1; mover(works);
  const shine = std({ color: 0x3f6dff, emissive: 0x2b5cff, emissiveIntensity: 0.5, roughness: 0.12 }), caught = std({ color: 0x9a7bff, emissive: 0x7a4dff, emissiveIntensity: 0.4, roughness: 0.12 });
  glassAt(works, lathe([[0, 0], ...Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i + 1) / 12 * 2.85; return [Math.cos(a) * 0.105, 0.105 + Math.sin(a) * 0.105]; }), [0.026, 0.215], [0.026, 0.3], [0.032, 0.305]], 34)).position.set(0.16, E.top + 0.06, 0);
  mesh(shine, new THREE.SphereGeometry(0.098, 32, 18, 0, TAU, Math.PI * 0.47, Math.PI * 0.53), works).position.set(0.16, E.top + 0.165, 0); mesh(shine, disc(0.0975, 0.003, 32), works).position.set(0.16, E.top + 0.174, 0);
  glassAt(works, new THREE.CylinderGeometry(0.036, 0.036, 0.34, 28, 1, true)).position.set(0.16, 0.95, 0); const coil = mesh(shine, new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, out = V(0, 0, 0)) { const a = t * TAU * 7; return out.set(Math.cos(a) * 0.021, t * 0.32 - 0.16, Math.sin(a) * 0.021); } })(), 150, 0.0055, 7), works); coil.position.set(0.16, 0.95, 0);
  glassAt(works, tube([V(0.16, 1.12, 0), V(0.16, 1.22, 0), V(0.1, 1.28, 0), V(-0.12, 1.24, 0), V(-0.25, 1.14, 0), V(-0.27, 0.8, 0), V(-0.27, 0.64, 0)], 0.013, false, 60));
  glassAt(works, lathe([[0, 0], [0.086, 0], [0.092, 0.012], [0.03, 0.17], [0.027, 0.215], [0.034, 0.222]], 32)).position.set(-0.27, E.top, 0); const receiver = mesh(caught, new THREE.CylinderGeometry(0.03, 0.084, 0.15, 32).translate(0, 0.075, 0), works); receiver.position.set(-0.27, E.top + 0.005, 0);
  const pearls = Array.from({ length: 9 }, (_, i) => { const m = mesh('halo', new THREE.SphereGeometry(0.006 + (i % 3) * 0.002, 8, 6), works); m.userData.shine = true; return m; }), drip = mesh(caught, new THREE.SphereGeometry(0.008, 10, 8), works);
  // The round step it stands on
  put('white', lathe([[0, 0], [0.33, 0], [0.355, 0.02], [0.36, 0.15], [0.345, 0.18], [0, 0.18]], 64), 2.15, 0, 1.5); put('cobalt', new THREE.TorusGeometry(0.358, 0.007, 6, 64).rotateX(Math.PI / 2), 2.15, 0.05, 1.5); put('cobalt', new THREE.TorusGeometry(0.24, 0.004, 6, 6).rotateX(Math.PI / 2), 2.15, 0.181, 1.5);

  /* Bed: a low round-shouldered frame under a headboard grown from crystals */
  const frameShape = new THREE.Shape(), hw = 0.76, L = 2.08; frameShape.moveTo(0, -hw); frameShape.lineTo(L - 0.4, -hw); frameShape.absarc(L - 0.4, -hw + 0.4, 0.4, -Math.PI / 2, 0, false); frameShape.lineTo(L, hw - 0.4); frameShape.absarc(L - 0.4, hw - 0.4, 0.4, 0, Math.PI / 2, false); frameShape.lineTo(0, hw);
  put('boucle', projectUV(new THREE.ExtrudeGeometry(frameShape, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 20 }).rotateX(-Math.PI / 2), 5), 0.1, 0.07, 3.6);
  const blues = ['#1f45d6', '#8fa8ff', '#1a2f8c', '#a79bf0', '#2f6ff0'];
  for (let i = -4; i <= 4; i++) {
    const tall = [0.92, 0.74, 0.84, 0.58, 0.46][Math.abs(i)], lean = i * 0.115;
    put('gem', tint(crystal(0.105 - Math.abs(i) * 0.006, tall).rotateX(lean), blues[(i + 9) % 5]), 0.1 + (i % 2 ? 0.03 : 0), 0.2, 3.6 + i * 0.135);
  }
  const sleep = bed(kit, { x: 0.12, z: 3.6, wide: 1.36, top: 0.415, sheet: 'linen', blanket: 'velvet', throwing: 'frost', pillows: [-0.33, 0.33], pillowWide: 0.58, down: 0.2 });
  put('frost', projectUV(new THREE.IcosahedronGeometry(0.125, 0), 5), 0.62, 0.55, 3.94);
  // Bedside: a six-sided drum with a lit crystal
  put('white', hex(0.165, 0.34), 0.26, 0.17, 2.58); put('cobalt', hex(0.168, 0.012), 0.26, 0.345, 2.58); for (const [x, z, k] of [[0, 0, 1], [0.045, 0.03, 0.6], [-0.035, 0.035, 0.7]]) put('glowing', crystal(0.03 * k, 0.17 * k), 0.26 + x, 0.35, 2.58 + z); stack(kit, 0.3, 0.351, 2.68, ['#2544ac'], { w: 0.12, d: 0.08, thick: 0.018 });

  /* Chaise: one line, rolled up at the head */
  const line = new THREE.CatmullRomCurve3([V(-0.66, 0.33, 0), V(-0.3, 0.35, 0), V(0.15, 0.36, 0), V(0.42, 0.42, 0), V(0.6, 0.62, 0), V(0.7, 0.82, 0)]), spine = line.getSpacedPoints(26), seat = new THREE.Shape();
  spine.forEach((p, i) => { const n = line.getTangentAt(i / 26); seat[i ? 'lineTo' : 'moveTo'](p.x - n.y * 0.055, p.y + n.x * 0.055); }); spine.toReversed().forEach((p, i) => { const n = line.getTangentAt(1 - i / 26); seat.lineTo(p.x + n.y * 0.075, p.y - n.x * 0.075); });
  put('boucle', projectUV(new THREE.ExtrudeGeometry(seat, { depth: 0.66, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 4 }).translate(0, 0, -0.33), 5), 3.88, 0, 1.33);
  put('boucle', projectUV(cushion(1.0, 0.16, 0.36, (x) => 0.03 * Math.cos(x * 3), { rim: 0.07, segments: 26 }), 5), 3.72, 0.4, 1.0);
  put('white', box(1.05, 0.05, 0.5, 0.01), 3.82, 0.235, 1.33); for (const [x, z] of [[3.4, 1.14], [3.4, 1.52], [4.24, 1.14], [4.24, 1.52]]) put('steel', rod(V(x, 0.23, z), V(x + (x < 3.8 ? -0.03 : 0.03), 0, z), 0.014, 0.008));
  put('velvet', projectUV(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 28).rotateX(Math.PI / 2), 5), 4.33, 0.6, 1.33); put('velvet', projectUV(cushion(0.32, 0.3, 0.07, undefined, { rim: 0.1, segments: 18 }).rotateX(1.0), 5), 3.44, 0.56, 1.14);

  /* Reagent cabinet: glass doors, bottles by colour */
  const C = frame(3.88, 0, 0.24), cw = 1.36, chigh = 1.16;
  C('white', box(cw, 0.05, 0.4, 0.008), 0, 0.12, 0); C('white', box(cw, 0.04, 0.4, 0.008), 0, chigh, 0); C('cobalt', new THREE.BoxGeometry(cw - 0.02, chigh - 0.14, 0.012), 0, (chigh + 0.12) / 2, -0.19); for (const u of [-cw / 2 + 0.015, 0, cw / 2 - 0.015]) C('white', box(0.03, chigh - 0.1, 0.39, 0.006), u, (chigh + 0.12) / 2, 0);
  for (const u of [-0.6, 0.6]) for (const w of [-0.14, 0.14]) C('steel', rod(V(u, 0, w), V(u, 0.1, w), 0.013)); const random = seeded(77);
  for (let row = 0; row < 3; row++) { const y = 0.145 + row * 0.335; if (row) C('steel', box(cw - 0.05, 0.012, 0.36, 0.003), 0, y - 0.006, 0); for (const half of [-1, 1]) for (let i = 0; i < 5; i++) { const u = half * 0.335 - 0.24 + i * 0.12, w = -0.03 + random() * 0.1, h = 0.12 + random() * 0.08, tone = LIQUID[(row * 2 + i + (half > 0 ? 3 : 0)) % 6], k = 0.036 + random() * 0.008; C('fluid', tint(lathe([[0, 0], [k, 0], [k, h * 0.72], [k * 0.4, h * 0.86], [k * 0.4, h], [0, h]], 20), tone), u, y, w); C(i % 2 ? 'white' : 'steel', disc(k * 0.5, 0.022, 18), u, y + h + 0.01, w); C('white', new THREE.CylinderGeometry(k + 0.001, k + 0.001, h * 0.3, 18, 1, true, -0.8, 1.6), u, y + h * 0.36, w); } }
  for (const s of [-1, 1]) { C('glass', box(cw / 2 - 0.05, chigh - 0.18, 0.008, 0.002), s * cw / 4, (chigh + 0.12) / 2, 0.19); C('steel', box(0.012, 0.16, 0.016, 0.004), s * 0.045, 0.66, 0.205); }
  vessel(C, -0.42, chigh + 0.02, 0, round(1.5), LIQUID[1], 0.3); C('steel', new THREE.TorusGeometry(0.035, 0.007, 8, 28).rotateX(Math.PI / 2), -0.42, chigh + 0.024, 0); for (const [u, k, tone] of [[0.3, 1, 0], [0.38, 0.62, 3], [0.23, 0.7, 1]]) C('gem', tint(crystal(0.045 * k, 0.24 * k), blues[tone]), u, chigh + 0.018, 0.02);

  /* A crystal growing under glass, on a turning plinth */
  put('stone', lathe([[0, 0], [0.19, 0], [0.19, 0.4], [0.18, 0.42], [0, 0.42]], 6), 4.4, 0, 3.32, 0.3); put('steel', disc(0.165, 0.016, 44), 4.4, 0.43, 3.32);
  const seedling = new THREE.Group(); seedling.position.set(4.4, 0.437, 3.32); mover(seedling); const shards = [];
  for (const [x, z, k, lean, tone] of [[0, 0, 1, 0, 0], [0.055, 0.02, 0.62, -0.32, 4], [-0.05, 0.03, 0.7, 0.3, 3], [0.0, -0.06, 0.55, 0, 1], [-0.02, 0.07, 0.42, 0.1, 1]]) { const m = mesh('gem', tint(crystal(0.045 * k + 0.012, 0.3 * k).rotateZ(lean), blues[tone]), seedling); m.position.set(x, 0, z); shards.push(m); }
  put('glass', lathe([[0.15, 0], [0.15, 0.26], [0.138, 0.32], [0.1, 0.37], [0.05, 0.395], [0, 0.4]], 40), 4.4, 0.438, 3.32); put('steel', new THREE.SphereGeometry(0.014, 14, 10), 4.4, 0.85, 3.32);

  /* Lamp: one molecule of water, lit from inside */
  pole(kit, 4.35, 2.3, 1.12, { metal: 'steel', base: 0.13 }); put('paper', new THREE.SphereGeometry(0.15, 36, 24), 4.35, 1.26, 2.3);
  for (const s of [-1, 1]) { put('steel', rod(V(4.35, 1.26, 2.3), V(4.35 + s * 0.15, 1.42, 2.3 - s * 0.15), 0.014)); put('paper', new THREE.SphereGeometry(0.075, 26, 18), 4.35 + s * 0.16, 1.43, 2.3 - s * 0.16); }
  shines('paper', { low: 0.1, high: 1.05 }); shines('glowing', { low: 0.35, high: 1.5 }); lamp(4.35, 1.3, 2.3, { color: 0xffe6cf, power: 2.3, reach: 5.2 }); lamp(0.42, 0.55, 2.62, { color: 0xa9bcff, power: 0.4, reach: 2 });
  // A six-sided seat, and a rug with a ring in it
  put('velvet', projectUV(new THREE.LatheGeometry([[0, 0.05], [0.2, 0.05], [0.225, 0.08], [0.225, 0.28], [0.2, 0.335], [0, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed(), 5), 2.0, 0, 2.4, 0.2); put('steel', hex(0.19, 0.05, 0.2), 2.0, 0.025, 2.4);
  put('velvet', projectUV(hex(0.92, 0.012), 6), 3.7, 0.006, 2.45); put('boucle', projectUV(hex(0.84, 0.0135), 6), 3.7, 0.007, 2.45); { const ring = new THREE.RingGeometry(0.4, 0.45, 56).rotateX(-Math.PI / 2), six = new THREE.RingGeometry(0.62, 0.68, 6, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 6); put('velvet', projectUV(ring, 6), 3.7, 0.0145, 2.45); put('velvet', projectUV(six, 6), 3.7, 0.0145, 2.45); }

  /* An atom, hung from the wall above the bench: three shells that turn at their own pace */
  put('steel', rod(V(2.62, 3.25, 0), V(2.62, 3.25, 0.62), 0.008)); put('steel', rod(V(2.62, 2.95, 0), V(2.62, 3.25, 0.5), 0.005)); put('steel', rod(V(2.62, 3.25, 0.6), V(2.62, 2.62, 0.6), 0.002, 0.002, 5));
  const atom = new THREE.Group(); atom.position.set(2.62, 2.6, 0.6); mover(atom); const arms = [0.17, 0.25, 0.33].map((k, i) => { const g = new THREE.Group(); g.rotation.set(0.5 + i * 0.75, 0, i * 0.9); const spin = new THREE.Group(); g.add(spin); atom.add(g); mesh('steel', new THREE.TorusGeometry(k, 0.0035, 6, 72).rotateX(Math.PI / 2), g); for (let e = 0; e <= i; e++) { const a = e / (i + 1) * TAU; mesh('glowing', new THREE.SphereGeometry(0.018, 14, 10), spin).position.set(Math.cos(a) * k, 0, Math.sin(a) * k); } return spin; });
  for (const [x, y, z, tone] of [[0.03, 0.02, 0, 0], [-0.03, 0.015, 0.02, 3], [0, -0.03, 0.02, 4], [0, 0.01, -0.035, 1]]) mesh('gem', tint(new THREE.IcosahedronGeometry(0.045, 0), blues[tone]).translate(x, y, z), atom);

  let time = 0, turnTo = 0, filled = 0.45;
  return {
    rugs: [[3.7, 2.45, 0.74, 0.74, 0.014]],
    windows: [{ round: ROUND }],
    stations: {
      bed: sleep,
      desk({ busy, dt, calm }) {
        if (!calm) { time += dt; arms.forEach((g, i) => { g.rotation.y = time * (0.9 - i * 0.22) * (i % 2 ? -1 : 1); }); }
        // It simmers by itself, and boils when somebody sees to it. A full receiver drains and starts again.
        const heat = 0.25 + busy * 0.75; shine.emissiveIntensity = 0.45 + heat * 0.55; coil.rotation.y -= dt * heat * 3;
        pearls.forEach((m, i) => { const t = (time * (0.25 + heat * 0.5) * (0.8 + (i % 4) * 0.13) + i * 0.37) % 1; m.position.set(0.16 + Math.sin(i * 2.4) * 0.05 * (1 - t * 0.5), E.top + 0.08 + t * 0.1, Math.cos(i * 2.4) * 0.05 * (1 - t * 0.5)); m.visible = i < 3 + busy * 6; });
        const fall = (time * 0.8) % 1; drip.visible = busy > 0.1; drip.position.set(-0.27, 0.63 - fall * fall * 0.12, 0);
        filled += busy * dt * 0.018; if (filled > 1) filled = 0.12; const h = Math.min(1, filled); receiver.scale.set(1, h, 1); receiver.scale.y = h;
      },
      extra({ busy, dt }) { turnTo += dt * (0.08 + busy * 0.6); seedling.rotation.y = turnTo; shards.forEach((m, i) => { m.scale.y = 0.86 + 0.14 * Math.sin(turnTo * 0.4 + i); }); },
    },
  };
}
