import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parquet, PARQUET, plaster, persian, walnut, woven, print, noise, seeded } from './textures.js';
import { BAKE_LAYER } from './bake.js';
import { NOOK, STAIRS } from './routine.js';

export const SIZE = 6.4;
export const HEIGHT = 4;
const WALL = 0.16;
const ARCH = { x: 1.5, half: 0.95, y0: 1.5, spring: 2.45 };   // over the bed: straight sides, then a half circle
const TALL = { x0: 4.8, x1: 6.0, y0: 1.36, y1: 3.4 };
export const SEATED = 1.75;                                    // which way it faces at the desk, and the keyboard with it
export const DIMMER = { x: 1.447, z: 5.183 };
export const RUG = { x: 5.24, z: 3.78, w: 2.2, d: 2.95 };

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Projects texture coordinates from positions so material scale stays constant.
// `grain` is the axis the texture's u direction follows.
function projectUV(geometry, scale = 1, grain = 'x') {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const g = 'xyz'.indexOf(grain);
  for (let i = 0; i < p.count; i++) {
    const normal = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const skip = normal.indexOf(Math.max(...normal));
    const axes = [0, 1, 2].filter((a) => a !== skip);
    if (axes[1] === g) axes.reverse();
    uv[i * 2] = p.getComponent(i, axes[0]) * scale;
    uv[i * 2 + 1] = p.getComponent(i, axes[1]) * scale;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

const box = (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

function rod(a, b, radius, radiusEnd = radius, sides = 10) {
  const geometry = new THREE.CylinderGeometry(radiusEnd, radius, a.distanceTo(b), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return geometry.translate(mid.x, mid.y, mid.z);
}

const tube = (points, radius, closed = false, segments = 40) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.2), segments, radius, 8, closed);

// A soft slab: `profile(x, z)` shapes the top, and the rim rolls down to the base.
function cushion(w, d, h, profile = () => 0, { rim = 0.05, segments = 48, skirt = 0 } = {}) {
  const geometry = new THREE.PlaneGeometry(w, d, segments, Math.round(segments * d / w)).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const edge = Math.max(0, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z), rim) / rim);
    const roll = Math.sqrt(1 - (1 - edge) ** 2);
    p.setY(i, -skirt + (h + skirt + profile(x, z)) * roll);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Buttoned leather: dimples at each button, with creases running between them.
const buttoned = (pitch, depth) => (x, z) => {
  const u = Math.abs(Math.sin((x / pitch) * Math.PI)), v = Math.abs(Math.sin((z / pitch) * Math.PI));
  return depth * (Math.sqrt(u * v) * 0.55 + Math.min(u, v) * 0.45 - 1);
};

// Recursive twigs. Calls `twig(a, b, r0, r1)` for each segment and `leaf` at the ends.
function grow(random, start, direction, length, radius, depth, spread, twig, leaf) {
  const end = start.clone().addScaledVector(direction, length);
  twig(start, end, radius, radius * 0.68);
  if (leaf && depth < 3) for (let i = 0; i < 6; i++) leaf(start.clone().lerp(end, random()), direction);
  if (!depth) return;
  const count = random() > 0.45 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const next = direction.clone().add(V((random() - 0.5) * spread.x, (random() - 0.35) * spread.y, (random() - 0.5) * spread.z)).normalize();
    grow(random, start.clone().lerp(end, i ? 0.45 + random() * 0.5 : 1), next, length * (0.62 + random() * 0.25), radius * 0.62, depth - 1, spread, twig, leaf);
  }
}

export function buildRoom({ mobile }) {
  const root = new THREE.Group();
  const plasterMaps = plaster(), oak = parquet(), grainMap = walnut(), weave = woven();
  for (const map of Object.values(oak)) map.repeat.setScalar(1 / (0.32 * PARQUET));
  const std = (options) => new THREE.MeshStandardMaterial(options);
  const mat = {
    // Both sides cast, otherwise sun leaks along the foot of the wall.
    plaster: std({ ...plasterMaps, bumpScale: 0.5, roughness: 0.95, shadowSide: THREE.DoubleSide }),
    oak: std({ ...oak, bumpScale: 0.8, roughness: 0.52 }),
    walnut: std({ map: grainMap, roughness: 0.5, color: 0xf0d2b4 }),
    panel: std({ map: grainMap, roughness: 0.6, color: 0xa98a70 }),         // the same wood in shadow: case backs and panelling
    dyed: std({ vertexColors: true, roughness: 0.78 }),                     // books and small things, each with its own colour
    black: std({ color: 0x17130f, roughness: 0.5, metalness: 0.4 }),
    leather: std({ color: 0x5a2f1b, roughness: 0.4, bumpMap: weave, bumpScale: 0.25 }),
    wine: std({ color: 0x6b1f24, roughness: 0.95, bumpMap: weave, bumpScale: 0.7, side: THREE.DoubleSide }),
    sheet: std({ color: 0xeadfcd, roughness: 0.95, bumpMap: weave, bumpScale: 0.6 }),
    wool: std({ color: 0xd2bd99, roughness: 1, bumpMap: weave, bumpScale: 2 }),
    clay: std({ color: 0x9a5c47, roughness: 0.9, bumpMap: weave, bumpScale: 0.8 }),
    cream: std({ color: 0xd9ccae, roughness: 0.55 }),                       // the plastic of old computers
    ink: std({ color: 0x3a3532, roughness: 0.8 }),
    silver: std({ color: 0x9b9da0, roughness: 0.38, metalness: 0.75 }),
    brass: std({ color: 0xb58d48, roughness: 0.32, metalness: 0.9 }),
    ceramic: std({ color: 0xa39180, roughness: 0.6 }),
    pot: std({ ...plasterMaps, roughness: 0.95, color: 0xc98f6c }),
    leaf: std({ color: 0x5f6e45, roughness: 0.75, side: THREE.DoubleSide }),
    bark: std({ color: 0x4d4339, roughness: 1 }),
    twig: std({ color: 0x2e2b29, roughness: 1 }),
    shade: std({ color: 0x0f5a38, emissive: 0x2f9a5c, emissiveIntensity: 1, roughness: 0.18 }),
    lava: std({ color: 0xffb27a, emissive: 0xff5a26, emissiveIntensity: 1, roughness: 0.2 }),
    globe: std({ color: 0xfff4e6, emissive: 0xffe2c0, emissiveIntensity: 1 }),
    bulb: std({ color: 0xfff0dc, emissive: 0xffd9a8, emissiveIntensity: 1 }),
  };

  // Static pieces are collected per material and merged, which keeps the six-sided
  // lamp shadow affordable at night.
  const batches = new Map();
  const put = (material, geometry, x = 0, y = 0, z = 0, turn = 0) => {
    if (turn) geometry.rotateY(turn);
    geometry.translate(x, y, z);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry, keep = ['position', 'normal', 'uv', ...(material === 'dyed' ? ['color'] : [])];
    for (const name of Object.keys(flat.attributes)) if (!keep.includes(name)) flat.deleteAttribute(name);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(flat);
  };
  const plank = (w, h, d, grain = 'x', r = 0.006) => projectUV(r ? box(w, h, d, r) : new THREE.BoxGeometry(w, h, d), 0.9, grain);
  const wood = (w, h, d, x, y, z, grain) => put('walnut', plank(w, h, d, grain), x, y, z);
  const tint = (geometry, color) => {
    const { r, g, b } = new THREE.Color(color), n = geometry.attributes.position.count, list = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) list.set([r, g, b], i * 3);
    return geometry.setAttribute('color', new THREE.BufferAttribute(list, 3));
  };
  const lathe = (points, sides = 36) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
  // Somewhere to build from: right (u), up (v) and out (w), wherever the piece ends up facing.
  const frame = (x, y, z, turn = 0) => (material, geometry, u = 0, v = 0, w = 0) => put(material, geometry.translate(u, v, w), x, y, z, turn);

  /* Shell */
  const archway = (path, grow = 0) => {
    const { x, half, y0, spring } = ARCH, r = half + grow;
    path.moveTo(x - r, y0 - grow); path.lineTo(x - r, spring);
    path.absarc(x, spring, r, Math.PI, 0, true);
    path.lineTo(x + r, y0 - grow); path.closePath();
    return path;
  };
  const oblong = (path, x0, x1, y0, y1) => { path.moveTo(x0, y0); path.lineTo(x0, y1); path.lineTo(x1, y1); path.lineTo(x1, y0); path.closePath(); return path; };
  const outline = oblong(new THREE.Shape(), 0, SIZE, 0, HEIGHT);
  outline.holes.push(archway(new THREE.Path()), oblong(new THREE.Path(), TALL.x0, TALL.x1, TALL.y0, TALL.y1));
  put('plaster', projectUV(new THREE.ExtrudeGeometry(outline, { depth: WALL, bevelEnabled: false, curveSegments: 40 }), 0.32), 0, 0, -WALL - 0.003);
  put('plaster', projectUV(new THREE.BoxGeometry(WALL, HEIGHT, SIZE + WALL), 0.32, 'z'), -WALL / 2 - 0.003, HEIGHT / 2, SIZE / 2 - WALL / 2);
  put('panel', projectUV(new THREE.BoxGeometry(SIZE + WALL, 0.24, SIZE + WALL), 0.5), SIZE / 2 - WALL / 2, -0.123, SIZE / 2 - WALL / 2);

  // The large faces carry the baked sky light on a second set of coordinates.
  const face = (geometry, wide, tall, material) => {
    const p = geometry.attributes.position;
    const uv1 = new Float32Array(p.count * 2), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv1[i * 2] = p.getX(i) / wide; uv1[i * 2 + 1] = p.getY(i) / tall;
      uv[i * 2] = p.getX(i) * 0.32; uv[i * 2 + 1] = p.getY(i) * 0.32;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    const mesh = new THREE.Mesh(geometry, material.clone());
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const H = NOOK.height, RISE = H / STAIRS.count, outer = STAIRS.x1;
  const windowWall = face(new THREE.ShapeGeometry(outline, 40), SIZE, HEIGHT, mat.plaster);
  const libraryWall = face(new THREE.ShapeGeometry(oblong(new THREE.Shape(), 0, SIZE, 0, HEIGHT)), SIZE, HEIGHT, mat.plaster);
  libraryWall.rotation.y = Math.PI / 2; libraryWall.position.z = SIZE;
  const floor = face(new THREE.ShapeGeometry(oblong(new THREE.Shape(), 0, SIZE, 0, SIZE)), SIZE, SIZE, mat.oak);
  floor.rotation.x = -Math.PI / 2; floor.position.z = SIZE;
  const deckShape = new THREE.Shape([[0, 0], [NOOK.x, 0], [NOOK.x, NOOK.z - STAIRS.z], [outer, NOOK.z - STAIRS.z], [outer, NOOK.z], [0, NOOK.z]].map(([x, y]) => new THREE.Vector2(x, y)));
  const deckTop = face(new THREE.ShapeGeometry(deckShape), outer, NOOK.z, mat.oak);
  deckTop.rotation.x = -Math.PI / 2; deckTop.position.set(0, H, NOOK.z);
  const surfaces = [
    { mesh: windowWall, origin: V(0, 0, 0.004), u: V(SIZE, 0, 0), v: V(0, HEIGHT, 0), normal: V(0, 0, 1) },
    { mesh: libraryWall, origin: V(0.004, 0, SIZE), u: V(0, 0, -SIZE), v: V(0, HEIGHT, 0), normal: V(1, 0, 0) },
    { mesh: floor, origin: V(0, 0.004, SIZE), u: V(SIZE, 0, 0), v: V(0, 0, -SIZE), normal: V(0, 1, 0) },
    { mesh: deckTop, origin: V(0, H + 0.004, NOOK.z), u: V(outer, 0, 0), v: V(0, 0, -NOOK.z), normal: V(0, 1, 0) },
  ];

  /* Joinery */
  const library = seeded(8);
  const CLOTH = ['#5b1d20', '#6e2b26', '#2c3a2f', '#3c4a38', '#27303f', '#39455a', '#8a6a44', '#a98b5f', '#c9b68f', '#93805f', '#4a3024', '#6b4a33', '#1f1b19', '#8b4a30', '#75603f'];
  const pick = (list) => list[(library() * list.length) | 0];
  // Fills a shelf the way people do: runs, sets, a lean, a few lying flat, some air.
  const shelve = (at, u0, u1, v, clear, front) => {
    let u = u0 + library() * 0.02;
    while (u < u1 - 0.03) {
      const kind = library();
      if (kind < 0.12 && u1 - u > 0.24) {
        const wide = 0.17 + library() * 0.05;
        for (let i = 0, n = 2 + ((library() * 3) | 0), y = v; i < n; i++) {
          const thick = 0.022 + library() * 0.018;
          at('dyed', tint(new THREE.BoxGeometry(wide - i * 0.012, thick, 0.15), pick(CLOTH)), u + wide / 2 + (library() - 0.5) * 0.014, y + thick / 2, front - 0.09);
          at('dyed', tint(new THREE.BoxGeometry(wide - i * 0.012 - 0.006, thick * 0.7, 0.002), '#d9ccae'), u + wide / 2, y + thick / 2, front - 0.0145);
          y += thick;
        }
        u += wide + 0.012;
        continue;
      }
      if (kind < 0.18) { u += 0.03 + library() * 0.05; continue; }
      const set = library() < 0.35, cloth = pick(CLOTH), height = clear * (0.62 + library() * 0.28), width = 0.018 + library() * 0.018;
      for (let i = 0, n = 4 + ((library() * 8) | 0); i < n; i++) {
        const thick = set ? width : 0.015 + library() * 0.024, tall = set ? height : clear * (0.6 + library() * 0.32), deep = 0.15 + library() * 0.03;
        if (u + thick > u1) return;
        const color = set ? cloth : pick(CLOTH), back = front - (set ? 0.02 : 0.012 + library() * 0.02);
        at('dyed', tint(new THREE.BoxGeometry(thick, tall, deep), color), u + thick / 2, v + tall / 2, back - deep / 2);
        if (set || library() > 0.5) for (const y of [0.16, 0.8]) at('dyed', tint(new THREE.BoxGeometry(thick * 0.94, 0.006, 0.002), color === '#c9b68f' ? '#6e2b26' : '#b99a5e'), u + thick / 2, v + tall * y, back + 0.0006);
        u += thick + 0.0012;
      }
    }
  };
  // An open case: uprights, shelves, a dark back. `cell` fills each opening.
  const bookcase = (at, { width, height, depth, bays, rows, side = 0.045, board = 0.026 }, cell) => {
    at('panel', plank(width, height, 0.014, 'y', 0), width / 2, height / 2, 0.008);
    const step = (width - side) / bays, rise = (height - board) / rows;
    for (let i = 0; i <= bays; i++) {
      at('walnut', plank(side, height, depth, 'y'), side / 2 + i * step, height / 2, depth / 2);
      at('walnut', plank(side + 0.018, height, 0.014, 'y', 0.004), side / 2 + i * step, height / 2, depth + 0.006);
    }
    for (let j = 0; j <= rows; j++) at('walnut', plank(width - 0.01, board, depth - 0.012, 'x', 0), width / 2, board / 2 + j * rise, depth / 2);
    for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) cell(side + i * step + 0.004, (i + 1) * step - 0.004, board + j * rise, rise - board, i, j);
  };
  // A raised frame, for doors, drawer fronts and panelling.
  const panelled = (at, w, h, u, v, z, rail = 0.032) => {
    at('walnut', plank(w, h, 0.012, 'y', 0.003), u, v, z);
    for (const s of [-1, 1]) {
      at('walnut', plank(w, rail, 0.012, 'x', 0.004), u, v + s * (h - rail) / 2, z + 0.01);
      at('walnut', plank(rail, h, 0.012, 'y', 0.004), u + s * (w - rail) / 2, v, z + 0.01);
    }
  };

  /* The library: cupboards below, books to the ceiling, along the whole of one wall */
  const TOP = HEIGHT - 0.1, base = 0.62, long = SIZE - NOOK.z - 0.02, deep = 0.32;
  const shelves = frame(0, 0, SIZE, Math.PI / 2);   // u runs from the open end towards the corner
  shelves('panel', plank(long, base, deep, 'x', 0), long / 2, base / 2, deep / 2);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const u = (i + 0.5) * long / 4 + s * long / 16;
    panelled(shelves, long / 8 - 0.012, base - 0.12, u, base / 2 + 0.03, deep + 0.004);
    shelves('brass', new THREE.SphereGeometry(0.011, 12, 8), u - s * (long / 16 - 0.03), base / 2 + 0.06, deep + 0.03);
  }
  shelves('walnut', plank(long, 0.03, deep + 0.05), long / 2, base, (deep + 0.05) / 2);
  const ornaments = [];
  const tall = (u, v, w) => ({ x: w, y: v, z: SIZE - u });
  bookcase((m, g, u, v, w) => shelves(m, g, u, v + base + 0.015, w), { width: long, height: TOP - base - 0.015, depth: deep - 0.04, bays: 4, rows: 9 }, (u0, u1, v, clear, i, j) => {
    const at = (m, g, u, y, w) => shelves(m, g, u, y + base + 0.015, w), middle = (u0 + u1) / 2, free = { '0,2': 'globe', '3,1': 'vase', '1,5': 'trail', '2,7': 'bowl', '3,4': 'radio' }[`${i},${j}`];
    if (free) ornaments.push([free, tall(middle, v + base + 0.015, deep - 0.14)]);
    shelve(at, u0, free ? middle - 0.17 : u1, v, clear, deep - 0.045);
    if (free) shelve(at, middle + 0.17, u1, v, clear, deep - 0.045);
  });
  // Over the bed the cases are shallower and start above the headboard.
  const nookLong = NOOK.z - 0.14, nookY = H + 1.16, overBed = frame(0, nookY, NOOK.z - 0.02, Math.PI / 2);
  bookcase(overBed, { width: nookLong, height: TOP - nookY, depth: 0.23, bays: 3, rows: 5 }, (u0, u1, v, clear, i, j) => {
    const middle = (u0 + u1) / 2, free = { '1,1': 'vase', '0,3': 'trail', '2,2': 'bowl' }[`${i},${j}`];
    if (free) ornaments.push([free, { x: 0.13, y: nookY + v, z: NOOK.z - 0.02 - middle }]);
    shelve(overBed, u0, free ? middle - 0.15 : u1, v, clear, 0.225);
    if (free) shelve(overBed, middle + 0.15, u1, v, clear, 0.225);
  });
  // One cornice ties both walls together.
  for (const [drop, out] of [[0, 0.1], [0.05, 0.06], [0.085, 0.03]]) {
    wood(deep + out, 0.045, long + out, (deep + out) / 2, TOP + 0.02 - drop, SIZE - (long + out) / 2, 'z');
    wood(0.23 + out, 0.045, NOOK.z, (0.23 + out) / 2, TOP + 0.02 - drop, NOOK.z / 2, 'z');
    wood(SIZE, 0.045, 0.02 + out, SIZE / 2, TOP + 0.02 - drop, (0.02 + out) / 2);
  }

  /* Raised nook: low bookcases under the front edge, then the steps beside them */
  put('panel', plank(NOOK.x, H - 0.012, NOOK.z - 0.3, 'x', 0), NOOK.x / 2, H / 2 - 0.006, (NOOK.z - 0.3) / 2);
  put('panel', plank(outer - NOOK.x, H - 0.012, STAIRS.z, 'x', 0), (NOOK.x + outer) / 2, H / 2 - 0.006, STAIRS.z / 2);
  const under = frame(0.36, 0, NOOK.z - 0.3);
  bookcase(under, { width: NOOK.x - 0.36, height: H - 0.03, depth: 0.28, bays: 3, rows: 2 }, (u0, u1, v, clear) => shelve(under, u0, u1, v, clear, 0.272));
  wood(NOOK.x - 0.34, 0.035, 0.05, (NOOK.x + 0.34) / 2, H - 0.0175, NOOK.z - 0.005);
  wood(0.05, 0.035, NOOK.z - STAIRS.z, NOOK.x - 0.024, H - 0.0175, (NOOK.z + STAIRS.z) / 2, 'z');
  for (let i = 0; i < STAIRS.count; i++) {
    const height = H - RISE * i, z = STAIRS.z + (i - 1) * STAIRS.tread, x = (NOOK.x + outer) / 2, wide = outer - NOOK.x;
    if (i) {
      put('panel', plank(wide, height - 0.03, STAIRS.tread, 'x', 0), x, (height - 0.03) / 2, z + STAIRS.tread / 2);
      wood(wide + 0.02, 0.03, STAIRS.tread + 0.024, x, height - 0.015, z + STAIRS.tread / 2 + 0.012);
      put('wine', projectUV(new THREE.BoxGeometry(0.5, 0.005, STAIRS.tread + 0.026), 6), x, height, z + STAIRS.tread / 2 + 0.013);
    }
    put('wine', projectUV(new THREE.BoxGeometry(0.5, RISE, 0.005), 6), x, height - RISE / 2, z + STAIRS.tread + (i ? 0.027 : 0.003));
    if (i) put('brass', new THREE.CylinderGeometry(0.005, 0.005, 0.54, 8).rotateZ(Math.PI / 2), x, height + 0.004, z + 0.01);
  }
  put('wine', projectUV(new THREE.BoxGeometry(0.5, 0.005, STAIRS.z - 0.12), 6), (NOOK.x + outer) / 2, H, 0.06 + STAIRS.z / 2);
  // Iron balusters under a walnut rail
  const RAIL = 0.46;
  const newel = (x, z, y) => {
    wood(0.055, RAIL + 0.1, 0.055, x, y + (RAIL + 0.1) / 2, z, 'y');
    wood(0.075, 0.02, 0.075, x, y + RAIL + 0.105, z);
    put('brass', new THREE.SphereGeometry(0.026, 20, 14), x, y + RAIL + 0.138, z);
  };
  const railing = (a, b, step = 0.105) => {
    const along = b.clone().sub(a), n = Math.max(2, Math.round(Math.hypot(along.x, along.z) / step));
    for (let i = 1; i < n; i++) { const p = a.clone().addScaledVector(along, i / n); put('black', rod(p, p.clone().add(V(0, RAIL, 0)), 0.0062, 0.0062, 6)); put('black', new THREE.SphereGeometry(0.0125, 8, 6), p.x, p.y + RAIL * 0.55, p.z); }
    for (const h of [0.05, RAIL]) put(h === RAIL ? 'walnut' : 'black', h === RAIL ? projectUV(rod(a.clone().setY(a.y + h), b.clone().setY(b.y + h), 0.02, 0.02, 12), 0.9) : rod(a.clone().setY(a.y + h), b.clone().setY(b.y + h), 0.006));
  };
  const front = NOOK.z - 0.03, edge = NOOK.x - 0.025, side = outer - 0.002;
  railing(V(0.36, H, front), V(edge, H, front)); railing(V(edge, H, front), V(edge, H, STAIRS.z + 0.05));
  railing(V(side, H, 0.04), V(side, H, STAIRS.z)); railing(V(side, H, STAIRS.z), V(side, RISE, STAIRS.z + 4 * STAIRS.tread - 0.03), 0.115);
  newel(edge, front, H); newel(edge, STAIRS.z + 0.04, H); newel(side, STAIRS.z, H); newel(side, STAIRS.z + 4 * STAIRS.tread - 0.03, RISE);

  /* Arched window over the bed, with leaded lights and curtains */
  const { x: ax, half, y0: ay, spring } = ARCH;
  const casing = archway(new THREE.Shape(), 0.085); casing.holes.push(archway(new THREE.Path()));
  put('walnut', projectUV(new THREE.ExtrudeGeometry(casing, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 40 }), 0.9, 'y'), 0, 0, 0.004);
  const inner = archway(new THREE.Shape(), 0.001); inner.holes.push(archway(new THREE.Path(), -0.04));
  put('black', projectUV(new THREE.ExtrudeGeometry(inner, { depth: 0.05, bevelEnabled: false, curveSegments: 40 }), 1), 0, 0, -0.12);
  wood(half * 2 + 0.26, 0.035, 0.2, ax, ay - 0.02, 0.0);
  const inside = (x, y) => y < spring || Math.hypot(x - ax, y - spring) < half - 0.02;
  for (const s of [-1, 1]) {
    const mx = ax + s * half / 3;
    put('black', box(0.038, spring - ay, 0.045), mx, (spring + ay) / 2, -0.095);
    for (const bend of [-1, 1]) {   // each upright splits into two arcs with the curve of the arch itself
      const points = [];
      for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI / 2, p = V(mx + bend * half * (1 - Math.cos(a)), spring + half * Math.sin(a), -0.095); if (inside(p.x, p.y)) points.push(p); }
      if (points.length > 2) put('black', tube(points, 0.017));
    }
  }
  for (let i = 1; i < 12; i++) { const x = ax - half + i * half / 6, top = spring + Math.sqrt(half * half - (x - ax) ** 2); put('black', rod(V(x, ay, -0.1), V(x, top, -0.1), 0.0045, 0.0045, 5)); }
  for (let y = ay + 0.17; y < spring + half; y += 0.17) { const w = y < spring ? half : Math.sqrt(half * half - (y - spring) ** 2); put('black', rod(V(ax - w, y, -0.1), V(ax + w, y, -0.1), 0.0045, 0.0045, 5)); }
  put('brass', rod(V(ax - half - 0.27, 3.58, 0.1), V(ax + half + 0.3, 3.58, 0.1), 0.012));
  for (const s of [-1, 1]) {
    const wide = 0.62, drop = 3.58 - H - 0.42, cloth = new THREE.PlaneGeometry(wide, drop, 72, 30), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / wide + 0.5, t = 0.5 - p.getY(i) / drop;   // u from the wall side, t from the top
      const tie = 0.66, held = t < tie ? 1 - 0.62 * THREE.MathUtils.smoothstep(t, 0.12, tie) : 0.38 + 0.2 * THREE.MathUtils.smoothstep(t, tie, 1);
      const fold = Math.sin(u * Math.PI * 2 * 7 + Math.sin(t * 3) * 0.7);
      p.setXYZ(i, -s * u * wide * held, p.getY(i), fold * (0.022 + 0.012 * t));
    }
    cloth.computeVertexNormals();
    put('wine', projectUV(cloth, 6), ax + s * (half + 0.24), 3.58 - drop / 2, 0.1);
    put('brass', new THREE.TorusGeometry(0.13, 0.011, 8, 32).rotateX(Math.PI / 2).scale(1, 1, 0.42), ax + s * (half + 0.12), 3.58 - drop * 0.66, 0.1);
  }
  // Fairy lights along the arch, on the wall-lamp switch
  for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18; put('bulb', new THREE.SphereGeometry(0.0135, 10, 8), ax - Math.cos(a) * (half + 0.045), spring + Math.sin(a) * (half + 0.045), 0.068); }

  /* Tall window over the listening corner */
  const { x0, x1, y0, y1 } = TALL, tx = (x0 + x1) / 2, ty = (y0 + y1) / 2, tw = x1 - x0, th = y1 - y0;
  for (const s of [-1, 1]) {
    wood(0.085, th + 0.17, 0.05, tx + s * (tw / 2 + 0.04), ty, 0.022, 'y');
    put('cream', box(0.05, th, 0.06), tx + s * (tw / 2 - 0.025), ty, -0.09);
    put('cream', box(tw, 0.05, 0.06), tx, ty + s * (th / 2 - 0.025), -0.09);
  }
  wood(tw + 0.24, 0.1, 0.06, tx, y1 + 0.05, 0.027); wood(tw + 0.24, 0.035, 0.2, tx, y0 - 0.018, 0.0);
  for (const i of [1, 2]) put('cream', box(0.028, th, 0.04), x0 + i * tw / 3, ty, -0.09);
  for (const i of [1, 2, 3]) put('cream', box(tw, 0.028, 0.04), tx, y0 + i * th / 4, -0.09);

  /* Bed */
  const bed = V(1.18, H, 0.88), WIDE = 1.5;
  wood(2.2, 0.17, WIDE, bed.x, H + 0.15, bed.z);
  for (const x of [0.2, 2.16]) for (const s of [-1, 1]) wood(0.08, 0.1, 0.08, x, H + 0.05, bed.z + s * (WIDE / 2 - 0.05), 'y');
  const crown = new THREE.Shape(); crown.moveTo(-WIDE / 2, 0); crown.lineTo(-WIDE / 2, 0.68); crown.bezierCurveTo(-0.45, 0.7, -0.4, 0.96, 0, 0.96); crown.bezierCurveTo(0.4, 0.96, 0.45, 0.7, WIDE / 2, 0.68); crown.lineTo(WIDE / 2, 0); crown.closePath();
  put('walnut', projectUV(new THREE.ExtrudeGeometry(crown, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), 0.9), 0.05, H + 0.12, bed.z, Math.PI / 2);
  put('sheet', projectUV(cushion(1.98, WIDE - 0.14, 0.15, undefined, { rim: 0.04 }), 5), bed.x + 0.05, H + 0.205, bed.z);
  for (const z of [-0.33, 0.33]) {
    const pillow = projectUV(cushion(0.44, 0.6, 0.09, (x, zz) => 0.07 * Math.cos(x * 5) * Math.cos(zz * 3.8) + noise(x * 9 + 20, zz * 9 + 20) * 0.02, { rim: 0.17, segments: 24 }), 5);
    put('sheet', pillow.rotateZ(-0.16), 0.46, H + 0.37, bed.z + z);
  }
  // The blanket has a second shape that swells over whoever is lying underneath.
  const quilt = (x, z) => 0.03 + 0.035 * noise(x * 3 + 9, z * 3 + 4) + 0.02 * Math.abs(Math.sin(x * 5 + noise(x * 2 + 5, z * 4 + 60) * 7)) * noise(x * 4 + 30, z * 2 + 8);
  const duvetOptions = { rim: 0.15, segments: mobile ? 90 : 150, skirt: 0.17 };
  const duvetGeometry = projectUV(cushion(1.56, WIDE + 0.05, 0.035, quilt, duvetOptions), 5);
  const covered = cushion(1.56, WIDE + 0.05, 0.035, (x, z) => {
    const { smoothstep } = THREE.MathUtils;
    const over = (1 - smoothstep(Math.abs(z - 0.2), 0.31, 0.54)) * (1 - smoothstep(x, -0.56, -0.12));
    return quilt(x, z) + over * 0.43;
  }, duvetOptions);
  duvetGeometry.morphAttributes.position = [covered.attributes.position];
  duvetGeometry.morphAttributes.normal = [covered.attributes.normal];
  const duvet = new THREE.Mesh(duvetGeometry, mat.wine);
  duvet.position.set(1.46, H + 0.355, bed.z);
  // A wool throw across the foot, following the blanket beneath it.
  const throwOver = new THREE.PlaneGeometry(0.4, WIDE + 0.09, 16, 100).rotateX(-Math.PI / 2), drape = throwOver.attributes.position;
  for (let i = 0; i < drape.count; i++) {
    const x = drape.getX(i) + 0.42 + (noise(drape.getZ(i) * 4 + 7, 2) - 0.5) * 0.05, z = drape.getZ(i);
    const rimmed = Math.max(0, Math.min(0.78 - Math.abs(x), WIDE / 2 + 0.03 - Math.abs(z), 0.15) / 0.15);
    drape.setXYZ(i, x, -0.17 + (0.205 + quilt(x, z)) * Math.sqrt(1 - (1 - rimmed) ** 2) + 0.012 + noise(x * 12, z * 7 + 30) * 0.012, z * 1.012);
  }
  throwOver.computeVertexNormals();
  put('wool', projectUV(throwOver, 7), 1.46, H + 0.355, bed.z);

  // Nightstand: a lava lamp and the book it did not finish
  const stand = V(0.27, H, 1.9);
  wood(0.33, 0.4, 0.33, stand.x, H + 0.22, stand.z, 'y'); wood(0.38, 0.025, 0.38, stand.x, H + 0.432, stand.z);
  for (const y of [0.13, 0.31]) panelled(frame(stand.x + 0.166, 0, stand.z, Math.PI / 2), 0.29, 0.155, 0, H + y, 0, 0.018);
  for (const y of [0.13, 0.31]) put('brass', new THREE.SphereGeometry(0.012, 12, 8), stand.x + 0.188, H + y, stand.z);
  put('brass', lathe([[0, 0], [0.05, 0], [0.03, 0.055], [0.036, 0.075], [0, 0.075]]), stand.x - 0.05, H + 0.445, stand.z + 0.08);
  put('lava', lathe([[0.034, 0.075], [0.046, 0.13], [0.024, 0.27]]), stand.x - 0.05, H + 0.445, stand.z + 0.08);
  put('brass', lathe([[0.025, 0.268], [0.017, 0.31], [0, 0.312]]), stand.x - 0.05, H + 0.445, stand.z + 0.08);
  put('dyed', tint(box(0.13, 0.028, 0.18, 0.003), '#27303f'), stand.x + 0.05, H + 0.46, stand.z - 0.07, 0.3);

  /* Partner's desk, out in the room with the library behind it */
  const desk = V(1.65, 0.74, 4.85);
  wood(0.72, 0.045, 1.72, desk.x, 0.7175, desk.z, 'z');
  put('dyed', tint(new THREE.BoxGeometry(0.52, 0.003, 1.44), '#2f4636'), desk.x, 0.7405, desk.z);   // green leather
  for (const s of [-1, 1]) {
    const z = desk.z + s * 0.61;
    put('panel', plank(0.62, 0.62, 0.44, 'y', 0.006), desk.x, 0.385, z);
    wood(0.66, 0.075, 0.48, desk.x, 0.038, z, 'z');
    const outside = frame(desk.x + 0.312, 0, z, Math.PI / 2), end = frame(desk.x, 0, z + s * 0.222, s > 0 ? 0 : Math.PI);
    for (let i = 0; i < 3; i++) {
      panelled(outside, 0.4, 0.185, 0, 0.18 + i * 0.2, 0, 0.018);
      outside('brass', new THREE.TorusGeometry(0.026, 0.0045, 6, 16, Math.PI).rotateZ(Math.PI), 0, 0.186 + i * 0.2, 0.026);
    }
    panelled(end, 0.56, 0.58, 0, 0.385, 0, 0.05);
  }
  panelled(frame(desk.x + 0.24, 0, desk.z, Math.PI / 2), 0.78, 0.6, 0, 0.395, 0, 0.05);

  /* The computer: a cream terminal, turned so both it and its user can be seen */
  const SCREEN = -0.34, terminal = frame(desk.x + 0.02, desk.y, 4.4, SCREEN);
  terminal('cream', box(0.46, 0.1, 0.42, 0.012), 0, 0.055, -0.01);
  for (const y of [0.04, 0.072]) terminal('ink', box(0.15, 0.012, 0.004, 0.001), 0.1, y, 0.2);
  for (let i = 0; i < 6; i++) terminal('ink', box(0.006, 0.05, 0.003, 0.001), -0.2 + i * 0.016, 0.055, 0.2);
  terminal('clay', box(0.014, 0.014, 0.004, 0.002), -0.07, 0.04, 0.2);
  terminal('cream', new THREE.CylinderGeometry(0.1, 0.12, 0.03, 32), 0, 0.12, -0.02);
  terminal('cream', box(0.43, 0.36, 0.17, 0.028), 0, 0.31, 0.09);
  terminal('cream', new THREE.CylinderGeometry(0.17, 0.27, 0.24, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1, 0.82, 1), 0, 0.31, -0.11);
  terminal('ink', box(0.35, 0.275, 0.02, 0.02), 0, 0.325, 0.168);
  terminal('clay', box(0.03, 0.008, 0.003, 0.001), -0.16, 0.155, 0.176);
  const page = document.createElement('canvas'); page.width = 256; page.height = 200;
  const pen = page.getContext('2d', { willReadFrequently: true }), typist = seeded(77), LINE = 13;
  pen.fillStyle = '#04110a'; pen.fillRect(0, 0, 256, 200);
  const screenMap = new THREE.CanvasTexture(page); screenMap.colorSpace = THREE.SRGBColorSpace;
  let column = 16, indent = 16, until = 170, pending = 0;
  // Lines of code-like marks that grow as it types.
  const type = (dt) => {
    pending += dt * 9;
    if (pending < 1) return;
    for (; pending >= 1; pending--) {
      if (column > until) {
        pen.drawImage(page, 0, -LINE);
        pen.fillStyle = '#04110a'; pen.fillRect(0, 200 - LINE, 256, LINE);
        indent = Math.max(16, Math.min(64, indent + ((typist() * 3 | 0) - 1) * 16)); column = indent; until = typist() < 0.14 ? 0 : 70 + typist() * 160;
      } else {
        const w = 8 + typist() * 26;
        pen.fillStyle = typist() < 0.16 ? '#ffd489' : typist() < 0.4 ? '#4fae72' : '#8cf0ab';
        pen.fillRect(column, 200 - LINE + 3, Math.min(w, 244 - column), 6); column += w + 6;
      }
    }
    screenMap.needsUpdate = true;
  };
  type(16);
  const screenMaterial = std({ color: 0x050a07, emissive: 0xffffff, emissiveMap: screenMap, emissiveIntensity: 1, roughness: 0.22 });
  const glass = new THREE.PlaneGeometry(0.31, 0.235, 16, 12), bulge = glass.attributes.position;
  for (let i = 0; i < bulge.count; i++) bulge.setZ(i, 0.014 * (1 - (bulge.getX(i) / 0.155) ** 2 * 0.5 - (bulge.getY(i) / 0.118) ** 2 * 0.5));
  glass.computeVertexNormals();
  const screen = new THREE.Mesh(glass.translate(0, 0.325, 0.179).rotateY(SCREEN), screenMaterial);
  screen.position.set(desk.x + 0.02, desk.y, 4.4);
  const keyboard = frame(1.435, desk.y, 4.886, SEATED);
  keyboard('cream', box(0.42, 0.022, 0.155, 0.007).rotateX(-0.07), 0, 0.014, 0);
  for (let row = 0; row < 5; row++) for (let i = 0; i < 14; i++) {
    if (row === 4 && ![3, 4, 6, 9, 10].includes(i)) continue;
    const space = row === 4 && i === 6, color = i === 0 || i > 12 || (row === 4 && !space) ? '#a08a6c' : row === 0 && i === 13 ? '#b0573a' : '#efe4cb';
    keyboard('dyed', tint(new THREE.BoxGeometry(space ? 0.11 : 0.021, 0.01, 0.02), color).rotateX(-0.07), -0.183 + i * 0.028 + (space ? 0.014 : 0), 0.029 - (row - 2) * 0.0019, 0.052 - (4 - row) * 0.026);
  }

  // Banker's lamp, and the dimmer beside it at the resident's reach
  const lampZ = 5.42, lampX = desk.x + 0.09;
  put('brass', lathe([[0, 0], [0.085, 0], [0.085, 0.014], [0.03, 0.026], [0.012, 0.045], [0.012, 0.05], [0, 0.05]]), lampX, desk.y, lampZ);
  put('brass', rod(V(lampX, desk.y + 0.04, lampZ), V(lampX, desk.y + 0.36, lampZ), 0.0075));
  put('shade', new THREE.CylinderGeometry(0.072, 0.072, 0.28, 28, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.85, 1), lampX, desk.y + 0.33, lampZ);
  for (const s of [-1, 1]) put('shade', new THREE.SphereGeometry(0.072, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 0.35), lampX, desk.y + 0.33, lampZ + s * 0.14);
  put('brass', new THREE.SphereGeometry(0.011, 12, 8), lampX, desk.y + 0.402, lampZ);
  put('brass', new THREE.CylinderGeometry(0.027, 0.029, 0.012, 32), DIMMER.x, 0.746, DIMMER.z);
  // Things in use
  const mug = V(1.88, desk.y, 5.02);
  put('clay', new THREE.CylinderGeometry(0.043, 0.039, 0.02, 32), mug.x, mug.y + 0.01, mug.z);
  put('sheet', lathe([[0.043, 0.02], [0.046, 0.03], [0.046, 0.094], [0.043, 0.098], [0.04, 0.094], [0.04, 0.03], [0, 0.03]]), mug.x, mug.y, mug.z);
  put('sheet', new THREE.TorusGeometry(0.026, 0.0065, 10, 24, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).rotateY(-0.9), mug.x + 0.028, mug.y + 0.06, mug.z + 0.035);
  put('bark', new THREE.CylinderGeometry(0.0405, 0.0405, 0.002, 28), mug.x, mug.y + 0.084, mug.z);
  for (const [turn, x, z] of [[0.3, 1.72, 4.86], [0.12, 1.73, 4.87]]) put('sheet', projectUV(new THREE.BoxGeometry(0.15, 0.002, 0.21), 4), x, desk.y + 0.004 + turn * 0.004, z, turn);
  put('dyed', tint(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 8).rotateX(Math.PI / 2), '#2c3a2f'), 1.71, desk.y + 0.011, 4.88, 0.7);
  put('ceramic', new THREE.CylinderGeometry(0.032, 0.03, 0.085, 24), 1.93, desk.y + 0.042, 4.76);
  for (let i = 0; i < 5; i++) put('dyed', tint(rod(V(0, 0.03, 0), V(Math.cos(i * 2.4) * 0.03, 0.15 + (i % 3) * 0.012, Math.sin(i * 2.4) * 0.03), 0.0035, 0.0035, 6), ['#8b4a30', '#c9b68f', '#27303f', '#b99a5e', '#5b1d20'][i]), 1.93, desk.y, 4.76);
  for (let i = 0; i < 3; i++) put('dyed', tint(box(0.2 - i * 0.02, 0.032, 0.15 - i * 0.01, 0.003), ['#27303f', '#6e2b26', '#c9b68f'][i]), 1.86, desk.y + 0.017 + i * 0.033, 5.58, 0.2 - i * 0.25);
  // Floppy disks, a waste basket, and books that never made it back to the shelf
  for (const [i, tone] of ['#1f1b19', '#8b4a30', '#27303f', '#c9b68f'].entries()) {
    const x = 1.52 + i * 0.012, z = 5.5 + (i % 2) * 0.014, turn = i * 0.35 - 0.4;
    put('dyed', tint(new THREE.BoxGeometry(0.09, 0.004, 0.09), tone), x, desk.y + 0.004 + i * 0.0045, z, turn);
    put('silver', new THREE.BoxGeometry(0.045, 0.0046, 0.026).translate(0, 0, -0.032), x, desk.y + 0.004 + i * 0.0045, z, turn);
  }
  put('black', new THREE.CylinderGeometry(0.13, 0.1, 0.28, 28, 1, true), 2.3, 0.14, 5.42); put('black', new THREE.CylinderGeometry(0.1, 0.1, 0.006, 28), 2.3, 0.006, 5.42);
  put('brass', new THREE.TorusGeometry(0.13, 0.006, 8, 36).rotateX(Math.PI / 2), 2.3, 0.28, 5.42);
  for (const [x, y, z] of [[-0.04, 0.24, 0.02], [0.05, 0.25, -0.03], [0, 0.27, 0.05], [0.02, 0.2, 0]]) put('sheet', new THREE.IcosahedronGeometry(0.045, 1).scale(1, 0.85, 1.1), 2.3 + x, y, 5.42 + z, x * 30);
  for (let i = 0; i < 6; i++) {
    const w = 0.25 - (i % 3) * 0.02, turn = [0.2, 0.32, 0.12, 0.45, 0.25, 0.6][i];
    put('dyed', tint(box(w, 0.034, 0.18, 0.003), CLOTH[(i * 4 + 1) % CLOTH.length]), 2.33, 0.019 + i * 0.035, 4.2, turn);
    put('dyed', tint(new THREE.BoxGeometry(w - 0.01, 0.024, 0.181), '#d9ccae'), 2.33, 0.019 + i * 0.035, 4.2, turn);
  }
  // A solved puzzle cube, for thinking
  for (let i = 0; i < 27; i++) put('dyed', tint(box(0.0165, 0.0165, 0.0165, 0.002), [['#c9b68f', '#e3d7bd'], ['#8b2f22', '#a5402e'], ['#2f5a3c', '#3c6d4a']][(i / 9) | 0][i % 2]), 1.9 + (i % 3) * 0.0175, desk.y + 0.012 + ((i / 9) | 0) * 0.0175, 5.2 + (((i / 3) | 0) % 3) * 0.0175);

  /* Chair, which swivels */
  const chair = new THREE.Group();
  chair.position.set(0.76, 0, 4.95);
  const chairAdd = (material, geometry, parent = chair) => { const m = new THREE.Mesh(geometry, mat[material]); parent.add(m); return m; };
  const seat = new THREE.Group(); chair.add(seat);
  const pad = (w, d, h, tuft = 0) => projectUV(cushion(w, d, h, tuft ? buttoned(0.105, tuft) : (x) => 0.012 * Math.cos(x * 5), { rim: 0.06, segments: 40 }), 4);
  chairAdd('leather', pad(0.56, 0.52, 0.1), seat).position.set(0, 0.42, 0.02);
  chairAdd('walnut', plank(0.54, 0.06, 0.5, 'x', 0.02), seat).position.set(0, 0.405, 0.02);
  const backrest = chairAdd('leather', pad(0.52, 0.42, 0.07, 0.02), seat); backrest.position.set(0, 0.79, -0.235); backrest.rotation.x = 1.42;
  const shell = chairAdd('walnut', plank(0.55, 0.45, 0.03, 'x', 0.014), seat); shell.position.set(0, 0.79, -0.25); shell.rotation.x = -0.15;
  for (const s of [-1, 1]) chairAdd('walnut', projectUV(rod(V(s * 0.2, 0.42, -0.2), V(s * 0.2, 0.7, -0.25), 0.017), 0.9), seat);
  chairAdd('brass', rod(V(0, 0.12, 0), V(0, 0.4, 0), 0.026));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, tip = V(Math.sin(a) * 0.28, 0.085, Math.cos(a) * 0.28);
    chairAdd('walnut', projectUV(rod(V(0, 0.14, 0), tip, 0.024, 0.016), 0.9));
    chairAdd('black', new THREE.CylinderGeometry(0.034, 0.034, 0.036, 16).rotateZ(Math.PI / 2).rotateY(a + 0.6).translate(tip.x, 0.035, tip.z));
  }

  /* Listening corner: record console, turntable, speakers */
  const cabinet = frame(4.5, 0.14, 0.05), LP = ['#5b1d20', '#27303f', '#c9b68f', '#8b4a30', '#3c4a38', '#1f1b19', '#a98b5f', '#ded0b2', '#39455a', '#75603f', '#9a5c47'];
  bookcase(cabinet, { width: 1.85, height: 0.52, depth: 0.47, bays: 4, rows: 1, board: 0.03 }, (u0, u1, v, clear, i) => {
    for (let u = u0 + 0.01; u < u1 - (i === 2 ? 0.12 : 0.02); u += 0.0085 + library() * 0.004) cabinet('dyed', tint(new THREE.BoxGeometry(0.0068, 0.315, 0.315), pick(LP)), u, v + 0.158, 0.27 + library() * 0.012);
  });
  wood(1.87, 0.02, 0.51, 5.425, 0.652, 0.29);
  for (const x of [4.58, 6.27]) for (const z of [0.12, 0.47]) wood(0.045, 0.14, 0.045, x, 0.07, z, 'y');
  const DECK = 4.99;   // centre of the turntable
  wood(0.5, 0.05, 0.37, DECK + 0.01, 0.698, 0.3);
  put('silver', box(0.47, 0.004, 0.34, 0.002), DECK + 0.01, 0.725, 0.3);
  for (const x of [-0.21, 0.21]) for (const z of [-0.145, 0.145]) put('brass', new THREE.CylinderGeometry(0.018, 0.02, 0.012, 20), DECK + 0.01 + x, 0.667, 0.3 + z);
  put('brass', new THREE.CylinderGeometry(0.013, 0.014, 0.014, 24), DECK - 0.2, 0.733, 0.44);
  put('silver', new THREE.CylinderGeometry(0.157, 0.159, 0.01, 72), DECK - 0.03, 0.732, 0.3);
  put('ink', new THREE.CylinderGeometry(0.152, 0.152, 0.003, 64), DECK - 0.03, 0.7375, 0.3);
  const record = new THREE.Group(); record.position.set(DECK - 0.03, 0.741, 0.3);
  record.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.004, 64), std({ color: 0x0c0a09, roughness: 0.3 })));
  record.add(new THREE.Mesh(mergeGeometries([0.066, 0.092, 0.118, 0.143].map((r) => new THREE.RingGeometry(r, r + 0.0016, 64).rotateX(-Math.PI / 2).translate(0, 0.0023, 0))), mat.ink));
  record.add(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.005, 32), mat.clay));
  record.add(new THREE.Mesh(box(0.034, 0.001, 0.012, 0.0004).translate(0.026, 0.003, 0), mat.sheet));   // printing on the label, so you can see it turn
  record.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 12).translate(0, 0.005, 0), mat.brass));
  // The tonearm turns about its post. The bend is where the resident takes hold of it.
  const tonearm = new THREE.Group(); tonearm.position.set(DECK + 0.19, 0.76, 0.17);
  tonearm.add(new THREE.Mesh(mergeGeometries([
    rod(V(0, 0, -0.05), V(0, 0, -0.02), 0.013, 0.013, 20), rod(V(0, 0, -0.02), V(0, 0, 0), 0.006), rod(V(0, 0, 0), V(-0.02, -0.003, 0.19), 0.005), rod(V(-0.02, -0.003, 0.19), V(-0.1, -0.005, 0.25), 0.005),
    new THREE.CylinderGeometry(0.004, 0.001, 0.012, 6).translate(-0.098, -0.011, 0.248),
  ]), mat.silver));
  put('brass', new THREE.CylinderGeometry(0.024, 0.027, 0.034, 28), DECK + 0.19, 0.742, 0.17);
  for (const x of [4.62, 6.22]) {
    const speaker = frame(x, 0.662, 0.27);
    speaker('walnut', plank(0.21, 0.42, 0.25, 'y', 0.01), 0, 0.21, 0);
    speaker('wool', projectUV(box(0.18, 0.39, 0.01, 0.004), 9), 0, 0.21, 0.126);
    for (const [y, r] of [[0.14, 0.072], [0.31, 0.036]]) {
      speaker('brass', new THREE.TorusGeometry(r, 0.005, 8, 40), 0, y, 0.133);
      speaker('ink', new THREE.CylinderGeometry(r, r * 0.45, 0.02, 40, 1, true).rotateX(Math.PI / 2), 0, y, 0.128);
      speaker('ink', new THREE.CircleGeometry(r, 40), 0, y, 0.1325);
      speaker('black', new THREE.SphereGeometry(r * 0.38, 20, 12).scale(1, 1, 0.4), 0, y, 0.133);
    }
  }
  // Sleeves propped against the wall, behind where it stands
  for (const [i, [x, tone, mark]] of [[5.42, '#27303f', '#c9b68f'], [5.62, '#a5523a', '#ded0b2'], [5.84, '#c9b68f', '#5b1d20']].entries()) {
    put('dyed', tint(box(0.31, 0.31, 0.006, 0.001).rotateX(-0.09), tone), x, 0.818, 0.052 + (i % 2) * 0.012);
    put('dyed', tint(new THREE.CircleGeometry(0.085, 40).rotateX(-0.09), mark), x, 0.822, 0.0565 + (i % 2) * 0.012);
    put('dyed', tint(new THREE.CircleGeometry(0.03, 32).rotateX(-0.09), tone), x, 0.822, 0.0575 + (i % 2) * 0.012);
  }

  /* Lounge: rug, chesterfield, table, reading lamp */
  const pile = new THREE.Mesh(box(RUG.w, 0.02, RUG.d, 0.008), std({ map: persian(RUG.w, RUG.d), roughness: 1 }));
  {
    const p = pile.geometry.attributes.position, uv = pile.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / RUG.w + 0.5, 0.5 - p.getZ(i) / RUG.d);
  }
  pile.position.set(RUG.x, 0.012, RUG.z); pile.receiveShadow = true;
  for (let i = 0; i < RUG.w / 0.032; i++) for (const s of [-1, 1]) {
    const x = RUG.x - RUG.w / 2 + 0.012 + i * 0.032, z = RUG.z + s * RUG.d / 2;
    put('wool', rod(V(x, 0.012, z), V(x + noise(i * 1.7, s + 9) * 0.014 - 0.007, 0.005, z + s * 0.055), 0.0055, 0.004, 5));
  }

  const sofa = frame(5.47, 0, 2.55), LONG = 1.7;
  sofa('leather', projectUV(box(LONG - 0.04, 0.2, 0.74, 0.03), 4), 0, 0.21, 0.0);
  for (const s of [-1, 1]) {
    sofa('leather', projectUV(cushion(0.7, 0.62, 0.13, () => 0, { rim: 0.05, segments: 36 }), 4), s * 0.351, 0.315, 0.08);
    sofa('leather', projectUV(box(0.13, 0.3, 0.76, 0.03), 4), s * (LONG / 2 - 0.075), 0.43, 0.01);
    sofa('leather', projectUV(new THREE.CylinderGeometry(0.075, 0.075, 0.76, 28).rotateX(Math.PI / 2), 4), s * (LONG / 2 - 0.066), 0.59, 0.01);
    sofa('walnut', projectUV(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 24).rotateX(Math.PI / 2), 0.9), s * (LONG / 2 - 0.066), 0.59, 0.393);
    for (let i = 0; i < 14; i++) sofa('brass', new THREE.SphereGeometry(0.006, 6, 4), s * (LONG / 2 - 0.066) + Math.cos(i / 14 * 6.283) * 0.062, 0.59 + Math.sin(i / 14 * 6.283) * 0.062, 0.39);
    for (const z of [-0.3, 0.3]) sofa('walnut', projectUV(new THREE.SphereGeometry(0.05, 18, 12), 0.9), s * (LONG / 2 - 0.11), 0.065, z);
  }
  sofa('leather', projectUV(cushion(LONG - 0.2, 0.5, 0.13, buttoned(0.135, 0.035), { rim: 0.06, segments: 130 }), 4).rotateX(Math.PI / 2 - 0.16), 0, 0.61, -0.26);
  sofa('leather', projectUV(box(LONG - 0.06, 0.56, 0.1, 0.03), 4), 0, 0.55, -0.335);
  sofa('leather', projectUV(new THREE.CylinderGeometry(0.078, 0.078, LONG - 0.02, 28).rotateZ(Math.PI / 2), 4), 0, 0.82, -0.32);
  sofa('sheet', projectUV(cushion(0.36, 0.36, 0.05, () => 0, { rim: 0.16, segments: 24, skirt: 0.05 }), 6).rotateX(1.15).rotateY(-0.25), 0.55, 0.62, -0.05);
  sofa('wine', projectUV(cushion(0.3, 0.3, 0.05, () => 0, { rim: 0.14, segments: 24, skirt: 0.05 }), 6).rotateX(1.0).rotateY(-0.1), 0.42, 0.57, 0.07);

  const table = V(5.8, 0.43, 4.02);
  put('walnut', projectUV(lathe([[0, 0], [0.33, 0], [0.34, 0.008], [0.34, 0.02], [0.33, 0.028], [0, 0.028]], 64), 0.9), table.x, table.y - 0.028, table.z);
  put('walnut', projectUV(lathe([[0, 0], [0.17, 0], [0.17, 0.018], [0.05, 0.035], [0.028, 0.08], [0.036, 0.2], [0.024, 0.3], [0.06, 0.38], [0, 0.38]]), 0.9), table.x, 0.022, table.z);
  for (const [i, [w, d, tone, turn]] of [[0.25, 0.18, '#2c3a2f', 0.4], [0.23, 0.16, '#8a6a44', 0.62]].entries()) {
    put('dyed', tint(box(w, 0.03, d, 0.003), tone), table.x + 0.09, table.y + 0.016 + i * 0.031, table.z + 0.03, turn);
    put('dyed', tint(new THREE.BoxGeometry(w - 0.008, 0.021, d + 0.001), '#ded0b2'), table.x + 0.091, table.y + 0.016 + i * 0.031, table.z + 0.031, turn);
  }

  const LAMP = V(6.2, 0, 3.37), globeAt = V(6.08, 1.7, 3.12);
  put('brass', new THREE.CylinderGeometry(0.15, 0.155, 0.018, 48), LAMP.x, 0.032, LAMP.z);
  put('brass', rod(V(LAMP.x, 0.03, LAMP.z), V(LAMP.x, 1.52, LAMP.z), 0.009));
  put('brass', tube([V(LAMP.x, 1.51, LAMP.z), V(LAMP.x - 0.005, 1.74, LAMP.z - 0.01), V(LAMP.x - 0.05, 1.9, LAMP.z - 0.1), V(globeAt.x, 1.89, globeAt.z), V(globeAt.x, 1.83, globeAt.z)], 0.008));
  put('brass', rod(V(LAMP.x, 0.21, LAMP.z), V(LAMP.x, 0.3, LAMP.z), 0.0135));   // where it is switched
  put('globe', new THREE.SphereGeometry(0.14, 48, 32), globeAt.x, globeAt.y, globeAt.z);

  /* The other wall: panelling, clock, picture, wall lamps and their switch */
  const panelling = frame(outer + 0.02, 0, 0), run = SIZE - outer - 0.02;
  panelling('panel', plank(run, 1.18, 0.012, 'y', 0), run / 2, 0.59, 0.007);
  for (let i = 0; i <= 5; i++) panelling('walnut', plank(0.06, 1.14, 0.012, 'y', 0.004), Math.min(run - 0.03, Math.max(0.03, i * run / 5)), 0.59, 0.017);
  panelling('walnut', plank(run, 0.12, 0.018, 'x', 0.004), run / 2, 0.06, 0.018); panelling('walnut', plank(run, 0.045, 0.04, 'x', 0.006), run / 2, 1.2, 0.02);
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), std({ map: print(), roughness: 0.9 }));
  picture.position.set(3.55, 2.06, 0.042); picture.receiveShadow = true;
  wood(0.78, 0.58, 0.03, 3.55, 2.06, 0.018); put('sheet', projectUV(new THREE.BoxGeometry(0.71, 0.51, 0.004), 4), 3.55, 2.06, 0.036);
  const clock = new THREE.Group(); clock.position.set(3.55, 2.86, 0.02);
  clock.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 64).rotateX(Math.PI / 2), std({ color: 0xe2d5bb, roughness: 0.9 })));
  clock.add(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 12, 64), mat.walnut));
  for (let i = 0; i < 12; i++) clock.add(new THREE.Mesh(box(0.009, i % 3 ? 0.024 : 0.048, 0.004, 0.001).translate(0, 0.195, 0.018).rotateZ(i * Math.PI / 6), mat.black));
  const hand = (w, l) => { const m = new THREE.Mesh(box(w, l, 0.005, 0.002).translate(0, l / 2 - 0.02, 0.023), mat.black); clock.add(m); return m; };
  const hourHand = hand(0.016, 0.13), minuteHand = hand(0.01, 0.195);
  const bulbsAt = [V(2.93, 2.42, 0.17), V(4.2, 2.42, 0.17), V(0.46, 2.5, 5.44), V(0.46, 2.5, 3.575)];   // two on the wall, two on the bookcase
  for (const { x, y, z } of bulbsAt.slice(0, 2)) {
    put('brass', new THREE.CylinderGeometry(0.045, 0.05, 0.02, 32).rotateX(Math.PI / 2), x, y - 0.1, 0.012);
    put('brass', tube([V(x, y - 0.1, 0.02), V(x, y - 0.13, 0.09), V(x, y - 0.12, z - 0.01), V(x, y - 0.07, z)], 0.008));
    put('brass', new THREE.CylinderGeometry(0.036, 0.024, 0.03, 24), x, y - 0.068, z);
    put('bulb', new THREE.SphereGeometry(0.068, 32, 24), x, y, z);
  }
  for (const { x, y, z } of bulbsAt.slice(2)) {
    put('brass', new THREE.CylinderGeometry(0.045, 0.05, 0.02, 32).rotateZ(-Math.PI / 2), 0.302, y - 0.1, z);
    put('brass', tube([V(0.31, y - 0.1, z), V(0.38, y - 0.13, z), V(x - 0.01, y - 0.12, z), V(x, y - 0.07, z)], 0.008));
    put('brass', new THREE.CylinderGeometry(0.036, 0.024, 0.03, 24), x, y - 0.068, z);
    put('bulb', new THREE.SphereGeometry(0.068, 32, 24), x, y, z);
  }
  put('sheet', box(0.07, 0.1, 0.012, 0.004), 4.28, 0.235, 0.03);
  put('brass', box(0.026, 0.044, 0.01, 0.003), 4.28, 0.235, 0.038);

  /* Plants */
  const plantRandom = seeded(5);
  const leafAt = (at, along, long, wide, loose) => {
    const leaf = new THREE.PlaneGeometry(wide, long, 1, 3), p = leaf.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (Math.abs(p.getY(i)) > long * 0.4 ? 0.25 : 1), p.getY(i), -((p.getY(i) / long) ** 2) * long * 0.6);
    leaf.computeVertexNormals();
    leaf.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along.clone().add(V(plantRandom() - 0.5, plantRandom() - 0.4, plantRandom() - 0.5).multiplyScalar(loose)).normalize()));
    put('leaf', leaf, at.x, at.y, at.z);
  };
  const tree = V(0.72, 0, 6.02);
  put('pot', projectUV(lathe([[0, 0], [0.16, 0], [0.2, 0.2], [0.215, 0.32], [0.225, 0.325], [0.225, 0.36], [0.2, 0.36], [0.195, 0.33], [0, 0.33]], 48), 0.8), tree.x, 0, tree.z);
  put('bark', new THREE.CylinderGeometry(0.195, 0.195, 0.01, 32), tree.x, 0.335, tree.z);
  const leaves = [];
  for (const lean of [-0.1, 0.14]) grow(plantRandom, V(tree.x, 0.33, tree.z), V(lean, 1, 0.05).normalize(), 0.5, 0.014, 4, V(1.05, 0.9, 1.05),
    (a, b, r0, r1) => { if (b.x > 0.38 && b.z < 6.36) put('bark', rod(a, b, r0, r1, 6)); },
    (at, along) => { if (at.x > 0.4 && at.z < 6.36) leaves.push([at, along]); });
  for (const [at, along] of leaves) leafAt(at.clone().add(V((plantRandom() - 0.5) * 0.05, 0, (plantRandom() - 0.5) * 0.05)), along, 0.055, 0.018, 1.7);

  // On the sill, where the light is
  for (const [x, tall, count] of [[4.98, 0.24, 16], [5.24, 0.13, 12], [5.8, 0.28, 18]]) {
    put('pot', projectUV(new THREE.CylinderGeometry(0.056, 0.042, 0.09, 28), 0.8), x, y0 + 0.045, 0.03);
    put('bark', new THREE.CylinderGeometry(0.05, 0.05, 0.004, 20), x, y0 + 0.088, 0.03);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, out = 0.25 + (i / count) * 0.75, along = V(Math.cos(a) * out, 1.1 - out * 0.5, Math.abs(Math.sin(a)) * out).normalize(), at = V(x, y0 + 0.09, 0.03).addScaledVector(along, tall * 0.5);
      leafAt(at, along, tall, 0.036, 0.1);
    }
  }

  /* Ornaments on the shelves */
  for (const [name, { x, y, z }] of ornaments) {
    if (name === 'vase') put('ceramic', lathe([[0, 0], [0.04, 0], [0.075, 0.07], [0.07, 0.12], [0.028, 0.17], [0.026, 0.2], [0.036, 0.215]]), x, y, z);
    if (name === 'bowl') put('pot', projectUV(lathe([[0, 0], [0.035, 0], [0.045, 0.006], [0.095, 0.07], [0.09, 0.072], [0.04, 0.014], [0, 0.012]], 40), 0.8), x, y, z);
    if (name === 'globe') {
      put('brass', lathe([[0, 0], [0.05, 0], [0.05, 0.01], [0.008, 0.02], [0.008, 0.045], [0, 0.045]]), x, y, z);
      put('dyed', tint(new THREE.SphereGeometry(0.082, 28, 20), '#39455a'), x, y + 0.128, z);
      for (let i = 0; i < 5; i++) put('dyed', tint(new THREE.SphereGeometry(0.0832, 12, 8, i * 1.25, 0.5 + (i % 3) * 0.22, 0.6 + (i % 2) * 0.5, 0.7), '#a98b5f'), x, y + 0.128, z);
      put('brass', new THREE.TorusGeometry(0.093, 0.004, 6, 32, Math.PI * 1.1).rotateZ(-1.2).rotateY(0.7), x, y + 0.128, z);
    }
    if (name === 'radio') {
      put('cream', box(0.13, 0.17, 0.26, 0.025), x, y + 0.087, z);
      put('wine', projectUV(box(0.004, 0.11, 0.13, 0.001), 9), x + 0.066, y + 0.09, z + 0.045);
      put('brass', new THREE.CylinderGeometry(0.03, 0.03, 0.008, 28).rotateZ(Math.PI / 2), x + 0.068, y + 0.11, z - 0.075);
      put('ink', new THREE.CylinderGeometry(0.012, 0.012, 0.014, 16).rotateZ(Math.PI / 2), x + 0.07, y + 0.05, z - 0.075);
    }
    if (name === 'trail') {
      put('pot', projectUV(new THREE.CylinderGeometry(0.06, 0.048, 0.1, 28), 0.8), x, y + 0.05, z);
      for (let i = 0; i < 9; i++) {
        const long = 0.25 + plantRandom() * 0.55, lean = (i / 8 - 0.5) * 0.24, points = [V(x, y + 0.1, z), V(x + 0.09, y + 0.13, z + lean * 0.7), V(x + 0.15, y + 0.02, z + lean), V(x + 0.155, y - long * 0.5, z + lean * 1.2), V(x + 0.15, y - long, z + lean * 1.3)];
        const vine = new THREE.CatmullRomCurve3(points);
        put('leaf', new THREE.TubeGeometry(vine, 20, 0.0025, 4));
        for (let k = 2; k < 12 + long * 14; k++) leafAt(vine.getPoint(k / (12 + long * 14)), V(plantRandom() * 0.8 + 0.2, -0.5, plantRandom() - 0.5), 0.045, 0.034, 0.7);
      }
    }
  }

  /* Winter trees outside, kept in a thin layer so they never show above the wall */
  const random = seeded(23);
  const outdoor = (a, b, r0, r1) => { if (b.y < 3.6 && b.x > 0.3 && b.x < 6.15) put('twig', rod(a, b, r0, r1, 5)); };
  grow(random, V(1.0, 0.8, -0.3), V(0.06, 1, 0).normalize(), 1.0, 0.05, 6, V(2.1, 1.3, 0.05), outdoor);
  grow(random, V(6.1, 1.0, -0.28), V(-0.35, 1, 0).normalize(), 0.8, 0.03, 6, V(1.9, 1.3, 0.05), outdoor);

  /* Assemble */
  const emitters = new Set(['globe', 'bulb', 'shade', 'lava']);
  for (const [name, list] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat[name]);
    mesh.castShadow = !emitters.has(name);
    mesh.receiveShadow = !emitters.has(name);
    if (mesh.castShadow) mesh.layers.enable(BAKE_LAYER);
    root.add(mesh);
  }
  for (const group of [chair, record, tonearm, clock, duvet]) {
    group.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.layers.enable(BAKE_LAYER); } });
    root.add(group);
  }
  root.add(picture, pile, screen);

  return {
    root, surfaces, mat, chair, seat, duvet, record, tonearm, screenMaterial, type, globeAt, bulbsAt,
    deskLampAt: V(lampX, desk.y + 0.33, lampZ), screenAt: V(desk.x + 0.02 + Math.sin(SCREEN) * 0.3, desk.y + 0.32, 4.4 + Math.cos(SCREEN) * 0.3),
    window: { x0: ARCH.x - ARCH.half, x1: TALL.x1, y0: TALL.y0, y1: TALL.y1 },
    setClock(minutes) {
      minuteHand.rotation.z = -(minutes % 60) / 60 * Math.PI * 2;
      hourHand.rotation.z = -(minutes % 720) / 720 * Math.PI * 2;
    },
  };
}
