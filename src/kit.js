import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, seeded } from './textures.js';
import { BAKE_LAYER } from './bake.js';
import { createLight, lit } from './lamps.js';

/* Shapes everything is made from */
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Projects texture coordinates from positions so material scale stays constant.
// `grain` is the axis the texture's u direction follows.
export function projectUV(geometry, scale = 1, grain = 'x') {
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

// Small edges get one step of rounding, larger ones two.
export const box = (w, h, d, r = 0.008) => (r > 0.012 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : bevelled(w, h, d, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));

// A box with every edge broken: 24 points and 44 triangles. Light rolls over the narrow edges
// as if they were round, for a twentieth of the work of modelling the curve.
const STRIPS = (() => {
  const at = (axis, s, u, v) => ((axis * 2 + (s > 0 ? 1 : 0)) * 4) + (u > 0 ? 1 : 0) + (v > 0 ? 2 : 0), faces = [], quads = [], corners = [];
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) for (const v of [-1, 1]) for (const u of [-1, 1]) faces.push([axis, s, u, v]);   // u runs along axis + 1, v along axis + 2
  const quad = (a, b, c, d) => quads.push([a, b, c], [a, c, d]), on = [-1, 1];
  for (let a = 0; a < 3; a++) for (const s of on) { quad(at(a, s, -1, -1), at(a, s, 1, -1), at(a, s, 1, 1), at(a, s, -1, 1)); const b = (a + 1) % 3; for (const t of on) quad(at(a, s, t, -1), at(a, s, t, 1), at(b, t, 1, s), at(b, t, -1, s)); }
  for (const x of on) for (const y of on) for (const z of on) corners.push([at(0, x, y, z), at(1, y, z, x), at(2, z, x, y)]);
  return { faces, triangles: [...quads, ...corners] };
})();
function bevelled(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2], position = new Float32Array(72), normal = new Float32Array(72), index = [];
  STRIPS.faces.forEach(([axis, s, u, v], i) => { const b = (axis + 1) % 3, c = (axis + 2) % 3; position[i * 3 + axis] = s * half[axis]; position[i * 3 + b] = u * (half[b] - r); position[i * 3 + c] = v * (half[c] - r); normal[i * 3 + axis] = s; });
  const p = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
  for (const [i, j, k] of STRIPS.triangles) {   // wound to face outwards
    const [a, b, c] = [p(i), p(j), p(k)], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const out = (e[1] * f[2] - e[2] * f[1]) * (a[0] + b[0] + c[0]) + (e[2] * f[0] - e[0] * f[2]) * (a[1] + b[1] + c[1]) + (e[0] * f[1] - e[1] * f[0]) * (a[2] + b[2] + c[2]);
    index.push(i, ...(out < 0 ? [k, j] : [j, k]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setIndex(index);
  return projectUV(g);
}

export function rod(a, b, radius, radiusEnd = radius, sides = 10) {
  const geometry = new THREE.CylinderGeometry(radiusEnd, radius, a.distanceTo(b), sides);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return geometry.translate(mid.x, mid.y, mid.z);
}

export const tube = (points, radius, closed = false, segments = 40) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.2), segments, radius, 8, closed);

// A soft slab: `profile(x, z)` shapes the top, and the rim rolls down to the base.
export function cushion(w, d, h, profile = () => 0, { rim = 0.05, segments = 48, skirt = 0 } = {}) {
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
export const buttoned = (pitch, depth) => (x, z) => {
  const u = Math.abs(Math.sin((x / pitch) * Math.PI)), v = Math.abs(Math.sin((z / pitch) * Math.PI));
  return depth * (Math.sqrt(u * v) * 0.55 + Math.min(u, v) * 0.45 - 1);
};

// Recursive twigs. Calls `twig(a, b, r0, r1)` for each segment and `leaf` at the ends.
export function grow(random, start, direction, length, radius, depth, spread, twig, leaf) {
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

/* What things are made of. A room can add its own with `kit.materials`, or change these. */
const common = ({ plaster, oak, grain, weave }) => ({
    // Both sides cast, otherwise sun leaks along the foot of the wall.
    plaster: { ...plaster, bumpScale: 0.5, roughness: 0.95, shadowSide: THREE.DoubleSide },
    oak: { ...oak, bumpScale: 0.8, roughness: 0.52 },
    walnut: { map: grain, roughness: 0.5, color: 0xf0d2b4 },
    panel: { map: grain, roughness: 0.6, color: 0xa98a70 },         // the same wood in shadow: case backs and panelling
    dyed: { vertexColors: true, roughness: 0.78 },                     // books and small things, each with its own colour
    black: { color: 0x17130f, roughness: 0.5, metalness: 0.4 },
    leather: { color: 0x5a2f1b, roughness: 0.4, bumpMap: weave, bumpScale: 0.25 },
    wine: { color: 0x6b1f24, roughness: 0.95, bumpMap: weave, bumpScale: 0.7, side: THREE.DoubleSide },
    sheet: { color: 0xeadfcd, roughness: 0.95, bumpMap: weave, bumpScale: 0.6 },
    wool: { color: 0xd2bd99, roughness: 1, bumpMap: weave, bumpScale: 2 },
    clay: { color: 0x9a5c47, roughness: 0.9, bumpMap: weave, bumpScale: 0.8 },
    cream: { color: 0xd9ccae, roughness: 0.55 },                       // the plastic of old computers
    ink: { color: 0x3a3532, roughness: 0.8 },
    silver: { color: 0x9b9da0, roughness: 0.38, metalness: 0.75 },
    brass: { color: 0xb58d48, roughness: 0.32, metalness: 0.9 },
    ceramic: { color: 0xa39180, roughness: 0.6 },
    pot: { ...plaster, roughness: 0.95, color: 0xc98f6c },
    leaf: { color: 0x5f6e45, roughness: 0.75, side: THREE.DoubleSide },
    bark: { color: 0x4d4339, roughness: 1 },
    twig: { color: 0x2e2b29, roughness: 1 },
    shade: { color: 0x0f5a38, emissive: 0x2f9a5c, emissiveIntensity: 1, roughness: 0.18 },
    lava: { color: 0xffb27a, emissive: 0xff5a26, emissiveIntensity: 1, roughness: 0.2 },
    globe: { color: 0xfff4e6, emissive: 0xffe2c0, emissiveIntensity: 1 },
    bulb: { color: 0xfff0dc, emissive: 0xffd9a8, emissiveIntensity: 1 },
});

// Everything one room is built with: its materials, lit only by its own lamps, and helpers that
// gather still pieces per material and merge them, so a whole room is a few dozen draws.
// Positions are metres from the room’s own corner.
// Joins what never moves on its own: meshes in the same group that share a material become one,
// so a figure or a door is drawn in a few steps. `userData.live` marks a mesh that is animated.
export function compact(root) {
  root.traverse((group) => {
    const alike = new Map();
    for (const m of group.children) if (m.isMesh && !m.userData.live && !m.children.length && !m.morphTargetInfluences) { const key = `${m.material.uuid}${m.castShadow}${m.receiveShadow}`; alike.set(key, [...(alike.get(key) ?? []), m]); }
    for (const list of alike.values()) {
      if (list.length < 2) continue;
      const [first] = list, keep = ['position', 'normal', 'uv', 'color'].filter((name) => list.every((m) => m.geometry.attributes[name]));
      const parts = list.map((m) => {
        m.updateMatrix(); const g = new THREE.BufferGeometry(), from = m.geometry; for (const name of keep) g.setAttribute(name, from.attributes[name].clone());
        const index = from.index ? Array.from(from.index.array) : Array.from({ length: from.attributes.position.count }, (_, i) => i);
        if (m.matrix.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
        return g.setIndex(index).applyMatrix4(m.matrix);
      });
      const joined = new THREE.Mesh(mergeGeometries(parts), first.material); joined.castShadow = first.castShadow; joined.receiveShadow = first.receiveShadow; joined.layers.mask = first.layers.mask;
      group.remove(...list); group.add(joined);
    }
  });
  return root;
}

export function createKit(textures, [ox, oz], box3, mobile = false) {
  const root = new THREE.Group(); root.position.set(ox, 0, oz);
  const light = createLight(box3), recipes = common(textures), made = {};
  const std = (options) => lit(new THREE.MeshStandardMaterial(options), light);
  const mat = new Proxy(made, { get: (_, name) => (made[name] ??= std(recipes[name] ?? (() => { throw new Error(`No material called ${name}`); })())) });
  const lamps = [], glows = [], surfaces = [], movers = [], emitters = new Set(['globe', 'bulb', 'shade', 'lava']);

  const batches = new Map();
  const put = (material, geometry, x = 0, y = 0, z = 0, turn = 0) => {
    if (turn) geometry.rotateY(turn);
    geometry.translate(x, y, z);
    const flat = geometry, keep = ['position', 'normal', 'uv', ...(geometry.attributes.color ? ['color'] : [])];
    for (const name of Object.keys(flat.attributes)) if (!keep.includes(name)) flat.deleteAttribute(name);
    if (!flat.index) flat.setIndex(Array.from({ length: flat.attributes.position.count }, (_, i) => i));
    flat.morphAttributes = {}; flat.clearGroups();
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

  // A large flat face that carries the baked sky light on a second set of coordinates.
  // `scale`: texture repeats per metre. The rectangle starts at `at` and runs along `u` and `v`.
  const face = (shape, material, { at, u, v, scale = 0.32 }) => {
    const wide = u.length(), tall = v.length(), geometry = new THREE.ShapeGeometry(shape, 40), p = geometry.attributes.position;
    const uv1 = new Float32Array(p.count * 2), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv1.set([p.getX(i) / wide, p.getY(i) / tall], i * 2); uv.set([p.getX(i) * scale, p.getY(i) * scale], i * 2); }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
    const mesh = new THREE.Mesh(geometry, lit(mat[material].clone(), light)), normal = u.clone().cross(v).normalize();
    mesh.matrixAutoUpdate = false;
    mesh.matrix.makeBasis(u.clone().normalize(), v.clone().normalize(), normal).setPosition(at);
    mesh.receiveShadow = true; root.add(mesh);
    surfaces.push({ mesh, origin: at.clone().add(root.position).addScaledVector(normal, 0.004), u, v, normal });
    return mesh;
  };
  const rect = (x0, x1, y0, y1, path = new THREE.Shape()) => { path.moveTo(x0, y0); path.lineTo(x0, y1); path.lineTo(x1, y1); path.lineTo(x1, y0); path.closePath(); return path; };

  // Fills shelves the way people do. `cloth`: the colours of the bindings.
  const shelving = (random, CLOTH, { page = '#d9ccae', gilt = '#b99a5e' } = {}) => {
    const library = random, pick = (list) => list[(library() * list.length) | 0];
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
    return { shelve, pick };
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
  const plantRandom = seeded(5);
  const leafAt = (at, along, long, wide, loose) => {
    const leaf = new THREE.PlaneGeometry(wide, long, 1, 3), p = leaf.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (Math.abs(p.getY(i)) > long * 0.4 ? 0.25 : 1), p.getY(i), -((p.getY(i) / long) ** 2) * long * 0.6);
    leaf.computeVertexNormals();
    leaf.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along.clone().add(V(plantRandom() - 0.5, plantRandom() - 0.4, plantRandom() - 0.5).multiplyScalar(loose)).normalize()));
    put('leaf', leaf, at.x, at.y, at.z);
  };
  // Something that moves or is used: kept out of the merged pieces, but it still casts a shadow.
  const mover = (group, parent = root) => { movers.push(group); parent.add(group); return group; };
  const mesh = (material, geometry, parent) => { const m = new THREE.Mesh(geometry, typeof material === 'string' ? mat[material] : material); parent?.add(m); return m; };
  // A lamp lights this room only. `group`: which switch it is on. `power` in candela, `reach` in metres.
  const lamp = (x, y, z, { color = 0xffc98f, power = 1.6, reach = 6, group = 'room' } = {}) => { const item = { at: V(ox + x, y, oz + z), color: new THREE.Color(color), power, reach, group, level: 0 }; lamps.push(item); return item; };
  // A material that shines when its lamp is on: `low` when off, `high` more when full.
  const shines = (name, { group = 'room', low = 0.05, high = 1.2 } = {}) => { emitters.add(name); glows.push({ material: mat[name], group, low, high }); };

  function finish() {
    for (const [name, list] of batches) {
      const merged = new THREE.Mesh(mergeGeometries(list), mat[name]), solid = !emitters.has(name) && !mat[name].transparent;
      merged.castShadow = solid; merged.receiveShadow = !emitters.has(name);
      if (solid) merged.layers.enable(BAKE_LAYER);
      root.add(merged);
    }
    for (const group of movers) group.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.shine) { o.castShadow = o.receiveShadow = true; o.layers.enable(BAKE_LAYER); } });
    light.set(lamps);
    return root;
  }
  return { root, light, mat, std, mobile, textures, put, plank, wood, tint, lathe, frame, face, rect, shelving, bookcase, panelled, leafAt, plantRandom, mover, mesh, lamp, lamps, shines, glows, surfaces, emitters, finish, materials: (more) => Object.assign(recipes, more) };
}
