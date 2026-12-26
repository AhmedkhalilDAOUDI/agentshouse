import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PIXEL as U } from './size.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './textures.js';

// What each resident looks like. All of them share one rig, so any of them can use any chair:
// about 12 pixels wide without the arms, 7 deep, arms at 3 and eyes at about 5 pixels up the body.
// A look returns { body, eyes, eye: { x, y, look }, arms, legs, foot, animate }.
//   eyes     two meshes that shut and glance; `look` is how far they may wander, in pixels
//   arms     two groups, 4 pixels long along x, that the poses move about
//   legs     groups pivoting at the hip, with their resting `x` and `z` in pixels; may be empty
//   animate  its own little movements: { time, calm, asleep, speed, joy, talking }
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material); m.position.set(x * U, y * U, z * U); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
};
const block = (w, h, d, r, n = 5) => new RoundedBoxGeometry(w * U, h * U, d * U, n, r * U);
const ball = (w, h, d, sides = 28) => new THREE.SphereGeometry(1, sides, Math.round(sides * 0.7)).scale(w / 2 * U, h / 2 * U, d / 2 * U);
const turned = (points, sides = 44) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r * U, y * U)), sides);
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x * U, y * U, z * U); parent.add(g); return g; };
const paint = (geometry, tone) => { const p = geometry.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Color(); for (let i = 0; i < p.count; i++) tone(v, p.getX(i) / U, p.getY(i) / U, p.getZ(i) / U).toArray(c, i * 3); return geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); };

// A mesh that moves by itself, not with the group it is in.
const live = (mesh) => { mesh.userData.live = true; return mesh; };

// A tube through a few points, thinnest at its ends. `end`: how thin, as a share of the middle.
function taper(points, radius, end = 0.3, steps = 24, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => V(x * U, y * U, z * U))), g = new THREE.TubeGeometry(curve, steps, radius * U, sides), p = g.attributes.position, c = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (sides + 1)) / steps, k = end + (1 - end) * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.6; curve.getPointAt(t, c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); }
  g.computeVertexNormals(); return g;
}

// Two bones and a joint between a shoulder and a hand. The elbow gives way towards `bend`, and
// both bones stretch a little when something is just out of reach.
function limb(parent, material, jointed, upper, lower, r0, r1, joint) {
  const bone = (r, s) => live(add(parent, new THREE.CylinderGeometry(s * U, r * U, 1, 14).translate(0, 0.5, 0), material)), a = bone(r0, r1 * 0.5 + r0 * 0.5), b = bone(r1 * 0.5 + r0 * 0.5, r1), knob = live(add(parent, ball(joint * 2, joint * 2, joint * 2, 14), jointed));
  const along = V(0, 0, 0), elbow = V(0, 0, 0), up = V(0, 1, 0), L = (upper + lower) * U, lay = (m, p, q) => { along.subVectors(q, p); const d = along.length(); m.position.copy(p); m.scale.y = d; m.quaternion.setFromUnitVectors(up, along.divideScalar(d || 1)); };
  return (from, to, bend) => {
    along.subVectors(to, from); const d = along.length(), out = Math.sqrt(Math.max(0, (L / 2) ** 2 - (d / 2) ** 2)); along.normalize();
    bend.addScaledVector(along, -bend.dot(along)).normalize(); elbow.lerpVectors(from, to, upper / (upper + lower)).addScaledVector(bend, out);
    lay(a, from, elbow); lay(b, elbow, to); knob.position.copy(elbow);
  };
}
// Where a hand goes: the end of the arm the poses move, or its own place at rest when they leave it alone.
const REST = V(0, 0, 0), REACH = V(0, 0, 0);
function tipOf(arm, side, out, x, y, z) {
  out.copy(REACH.set(side * 1.5 * U, 0, 0).applyQuaternion(arm.quaternion).add(arm.position)); REST.set(side * 7.5 * U, 3 * U, 0);
  const idle = 1 - THREE.MathUtils.smoothstep(out.distanceTo(REST), 0.9 * U, 3 * U); return out.lerp(REST.set(x * U, y * U, z * U), idle);
}

// Fine-grained clay: matte, with a slight unevenness that catches the light.
function grain() {
  const size = 128, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { const x = i % size, y = (i / size) | 0; data.fill(150 * noise(x / 8, y / 8, 16) + 105 * noise(x / 2, y / 2, 64), i * 4, i * 4 + 4); }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  return map;
}
let clay; const bump = () => (clay ??= grain());

// A person in miniature. `style` says who.
function person(std, style) {
    const skin = std({ vertexColors: true, roughness: 0.62 }), hair = std({ vertexColors: true, roughness: 0.46, envMapIntensity: 1.5 }), dress = std({ color: style.dress, roughness: 0.92, bumpMap: bump(), bumpScale: 0.5 }), dark = std({ color: 0x1b1316, roughness: 0.5 }), boot = std({ color: style.boot, roughness: 0.42 }), gold = std({ color: 0xd6a951, roughness: 0.25, metalness: 0.85 }), white = std({ color: 0xf6f1ea, roughness: 0.3 }), iris = std({ vertexColors: true, roughness: 0.18, emissive: style.iris[2], emissiveIntensity: 0.4 }), brow = std({ color: style.brow, roughness: 0.8 }), rose = std({ color: style.lips, roughness: 0.5 }), glint = std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }), body = new THREE.Group();
    const tone = new THREE.Color(style.skin), warm = new THREE.Color(style.blush);
    /* Head: an oval, a little fuller at the cheeks, with a soft chin */
    const pivot = group(body, 0, 6, 0), head = group(pivot, 0, -6, 0), C = 8.15, [rx, ry, rz] = [2.72, 3.08, 2.6];
    const narrow = (y) => 1 - 0.2 * Math.max(0, -y / ry) ** 1.3, front = (x, y) => { const round = Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)), w = rx * narrow(y) * round; return 0.2 + rz * round * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + 0.3 * Math.max(0, -y / ry) ** 2; };
    const oval = new THREE.SphereGeometry(1, 56, 44), hp = oval.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i) * rx, y = hp.getY(i) * ry, z = hp.getZ(i) * rz; hp.setXYZ(i, x * narrow(y) * U, y * U, (z + 0.2 + (z > 0 ? 0.3 * Math.max(0, -y / ry) ** 2 : 0)) * U); } oval.computeVertexNormals();
    add(head, paint(oval, (v, x, y, z) => v.copy(tone).lerp(warm, z > 0 ? 0.42 * Math.exp(-(((Math.abs(x) - 1.55) / 0.62) ** 2) - ((y + 0.95) / 0.5) ** 2) : 0)), skin, 0, C, 0);
    const fair = (v) => v.copy(tone), nose = add(head, paint(ball(0.52, 0.86, 0.62, 18), (v) => v.copy(tone).lerp(warm, 0.14)), skin, 0, C - 0.88, front(0, -0.88) - 0.04); nose.castShadow = false; nose.rotation.x = -0.18;
    const lip = (points, r) => { const m = add(head, taper(points.map(([x, y]) => [x, C + y, front(x, y) + 0.02]), r), rose); m.castShadow = false; return m; };
    lip([[-0.62, -1.68], [-0.34, -1.68], [-0.13, -1.62], [0, -1.67], [0.13, -1.62], [0.34, -1.68], [0.62, -1.68]], 0.125);
    const under = live(lip([[-0.52, -1.74], [-0.26, -1.86], [0, -1.9], [0.26, -1.86], [0.52, -1.74]], 0.17));
    // Eyes: almond whites, green-hazel irises that wander, a dark line of lashes
    const EX = 1.12, EY = -0.12, irises = [], eyes = [-1, 1].map((s) => {
      const e = group(head, s * EX, C + EY, front(EX, EY) - 0.1); e.rotation.y = s * 0.3; add(e, ball(1.3, 0.94, 0.34, 26), white).castShadow = false;
      const look = group(e, 0, 0, 0.09); irises.push(look); add(look, paint(ball(0.78, 0.8, 0.24, 24), (v, x, y) => { const r = Math.hypot(x, y); return v.set(style.iris[0]).lerp(new THREE.Color(style.iris[1]), THREE.MathUtils.smoothstep(r, 0.12, 0.27)).lerp(new THREE.Color(style.iris[2]), THREE.MathUtils.smoothstep(r, 0.31, 0.39)); }), iris).castShadow = false; add(look, ball(0.36, 0.38, 0.14, 16), dark, 0, 0, 0.075).castShadow = false; add(look, ball(0.17, 0.17, 0.1, 10), glint, 0.13, 0.15, 0.125).castShadow = false;
      add(e, taper([[-0.68, -0.05, 0.02], [-0.42, 0.33, 0.12], [0, 0.48, 0.15], [0.42, 0.35, 0.12], [0.72 * (s > 0 ? 1.06 : 1), s > 0 ? 0.08 : -0.02, 0.02]], 0.105), dark).castShadow = false; add(e, taper([[s * 0.5, 0.26, 0.1], [s * 0.78, 0.3, 0.03]], 0.06), dark).castShadow = false; return e;
    });
    const brows = [-1, 1].map((s) => { const g = group(head, 0, 0, 0), at = (x, y) => [s * x, C + y, front(x, y) + 0.03]; add(g, taper([at(0.5, 0.86), at(0.88, 1.0), at(1.3, 1.03), at(1.68, 0.9), at(1.95, 0.66)], 0.165, 0.45), brow).castShadow = false; return g; });
    style.hair(head, hair);
    add(body, paint(new THREE.CylinderGeometry(0.72 * U, 0.86 * U, 1.7 * U, 20), fair), skin, 0, 5.75, 0.05);
    const skirt = group(body, 0, 2.7, 0); style.outfit({ body, skirt, dress, dark, boot, gold, white, std })?.head(head);
    const arms = [-1, 1].map(() => group(body)), hands = arms.map((_, i) => { const h = group(body), s = i ? 1 : -1; add(h, paint(ball(0.92, 0.72, 1.0, 18), fair), skin); add(h, paint(ball(0.36, 0.36, 0.72, 10), fair), skin, -s * 0.38, 0.12, 0.16); return h; }), limbs = arms.map((_, i) => { const sleeve = style.sleeves ? dress : skin; add(body, style.sleeves ? ball(1.5, 1.4, 1.35, 20) : paint(ball(1.24, 1.2, 1.15, 20), fair), sleeve, (i ? 1 : -1) * 1.85, 4.68, 0); return limb(body, sleeve, sleeve, 2.35, 2.25, style.sleeves ? 0.6 : 0.5, style.sleeves ? 0.47 : 0.4, style.sleeves ? 0.56 : 0.45); });
    const legs = [-1.12, 1.12].map((x) => { const g = new THREE.Group(); style.leg({ g, side: Math.sign(x), dark, boot, gold, white }); return { g, x, z: 0 }; });
    let nod = 0;
    return { body, eyes, eye: { x: EX, y: C + EY, look: 0 }, arms, legs, foot: 2, book: style.book, top: 12, faces: true,
      animate({ time, calm, asleep, talking, joy, glance, turned: towards, lounge, work, speed, stride, hello }) {
        const move = calm ? 0 : 1; nod += ((towards ?? 0) * 0.42 - nod) * (calm ? 1 : 0.08);
        pivot.rotation.set((move * (Math.sin(time * 0.6) * 0.025 + talking * Math.sin(time * 5.4) * 0.05) - work * -0.08) * (1 - asleep), nod * (1 - asleep), (move * (Math.sin(time * 0.43 + 1) * 0.035 + joy * Math.sin(time * 4.2) * 0.07) + hello * 0.12) * (1 - asleep));
        for (const look of irises) { look.position.x = THREE.MathUtils.clamp(glance, -1, 1) * 0.2 * U; look.position.y = -work * 0.07 * U; } brows.forEach((g, i) => { g.position.y = (move * (Math.max(0, Math.sin(time * 0.7 + 1)) ** 10 * 0.12 + talking * Math.max(0, Math.sin(time * 2.7)) * 0.14) + hello * 0.2) * U; });
        under.position.y = -move * talking * Math.abs(Math.sin(time * 9.5)) * 0.2 * U;
        // Seated, the skirt falls over the seat and the legs hang from the knee.
        skirt.scale.set(1 + lounge * 0.04, 1 + work * 0.44 - lounge * 0.12, 1 + work * 0.3 + lounge * 0.42); skirt.position.z = (work * 0.75 + lounge * 1.0) * U; skirt.rotation.z = move * Math.sin(stride) * 0.04 * speed;
        for (const { g, x } of legs) if (work > 0) { g.position.set(THREE.MathUtils.lerp(g.position.x, Math.sign(x) * 0.95 * U, work), THREE.MathUtils.lerp(g.position.y, 0.75 * U, work), THREE.MathUtils.lerp(g.position.z, 2.9 * U, work)); g.rotation.x += (0.12 - g.rotation.x) * work; }
        arms.forEach((arm, i) => { const s = i ? 1 : -1, swing = Math.sin(stride + (i ? Math.PI : 0)) * speed; tipOf(arm, s, hands[i].position, s * (3.05 - lounge * 1.5), 1.35 + lounge * 1.1, 0.5 + lounge * 2 + swing * 1.1); hands[i].quaternion.copy(arm.quaternion); limbs[i](V(s * 1.95 * U, 4.62 * U, 0), hands[i].position, V(s * 0.75, -0.55, -0.6)); });
      } };
  }

// How each of the two is told apart: hair, eyes, clothes.
const STYLES = {
  /* Julia: a dark wavy bob with a soft side part, green-hazel eyes, a plum-black dress. */
  julia: {
    skin: '#f0cfba', blush: '#dc9a8a', iris: ['#8b7a3c', '#5d8357', '#2c4231'], brow: 0x261914, lips: 0xb2686a, dress: 0x33212c, boot: 0x3f2019, book: 0x23392f, sleeves: true,
    // A close cap, and locks combed from the part, over the ears, down to the shoulder in waves
    hair(head, hair) {
    const strands = [], shades = ['#2b1c17', '#35231c', '#231613', '#3e2a21'].map((t) => new THREE.Color(t)), H = [3.12, 3.42, 3.05], HZ = -0.2, HY = 8.3, tint = (g, i) => paint(g, (v, x, y) => v.copy(shades[i % 4]).lerp(shades[3], THREE.MathUtils.clamp((6.4 - y) / 6, 0, 0.5)));
    const cap = new THREE.SphereGeometry(1, 44, 32).scale(2.95 * U, 3.24 * U, 2.82 * U).translate(0, HY * U, -0.52 * U).toNonIndexed(); cap.deleteAttribute('uv'); strands.push(tint(cap, 2));
    for (const s of [-1, 1]) for (const [layer, count, first] of [[0, 15, 52], [1, 11, 60], [2, 9, 72]]) for (let k = 0; k < count; k++) {
      const t = k / (count - 1), a = THREE.MathUtils.degToRad(first + (180 - first) * t + (s > 0 ? 0 : 1.5)), shrink = 1 - layer * 0.075, from = V(0.42 / H[0], 0.96, 0.52 - t * 1.05).normalize(), side = V(s * Math.sin(a), -0.05, Math.cos(a)).normalize(), points = [];
      for (let i = 0; i <= 5; i++) { const p = from.clone().lerp(side, i / 5).normalize(), lift = 1 + (i === 1 || i === 2 ? 0.03 : 0); points.push([p.x * H[0] * shrink * lift, HY + p.y * H[1] * shrink * lift, HZ + p.z * H[2] * shrink]); }
      const phase = a * 2.2 + layer * 1.3, end = 4.95 + 0.35 * Math.sin(k * 2.7 + s) + layer * 0.3 + (1 - t) * 0.25, start = points.at(-1)[1];
      for (let i = 1; i <= 7; i++) { const d = i / 7, wave = Math.sin(phase + d * 8.2) * 0.26 * Math.min(1, d * 2), out = (1.0 + wave * 0.32 - 0.1 * d ** 2) * shrink + (d > 0.85 ? 0.03 : 0), b = a + wave * 0.13; points.push([s * Math.abs(Math.sin(b)) * H[0] * out, start + (end - start) * d, HZ + Math.cos(b) * H[2] * out]); }
      const g = taper(points, 0.5 - layer * 0.03, 0.35, 30, 7).toNonIndexed(); g.deleteAttribute('uv'); strands.push(tint(g, k + layer + (s > 0 ? 1 : 0)));
    }
      add(head, mergeGeometries(strands), hair);
    },
    // A long-sleeved dress, a fine chain, laced boots
    outfit({ body, skirt, dress, dark, gold }) {
    const shape = (points, depth) => { const g = turned(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(22).map((p) => [Math.max(0, p.x), p.y]), 40).scale(1, 1, depth); g.computeVertexNormals(); return g; };
    add(body, shape([[1.62, 2.3], [1.72, 2.9], [2.0, 3.9], [1.98, 4.7], [1.5, 5.25], [0.92, 5.42], [0, 5.42]], 0.76), dress); add(body, new THREE.TorusGeometry(0.9 * U, 0.17 * U, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 0.86), dress, 0, 5.42, 0.02);
    const folds = turned([[2.92, -3.15], [2.98, -3.0], [2.72, -1.9], [2.2, -0.8], [1.7, 0], [1.6, 0.15]], 60), fp = folds.attributes.position; for (let i = 0; i < fp.count; i++) { const a = Math.atan2(fp.getZ(i), fp.getX(i)), k = 1 + 0.045 * Math.sin(a * 11) * THREE.MathUtils.clamp(-fp.getY(i) / U / 3, 0, 1); fp.setX(i, fp.getX(i) * k); fp.setZ(i, fp.getZ(i) * k * 0.84); } folds.computeVertexNormals(); add(skirt, folds, dress); add(skirt, new THREE.CircleGeometry(2.7 * U, 36).rotateX(Math.PI / 2).scale(1, 1, 0.84), dark, 0, -2.9, 0);
    add(body, new THREE.TorusGeometry(1.68 * U, 0.15 * U, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 0.78), dark, 0, 2.72, 0); add(body, block(0.52, 0.44, 0.14, 0.06, 2), gold, 0, 2.72, 1.4);
    add(body, taper([[-0.82, 5.3, 0.72], [-0.5, 4.75, 1.36], [0, 4.4, 1.62], [0.5, 4.75, 1.36], [0.82, 5.3, 0.72]], 0.055, 1), gold).castShadow = false; add(body, ball(0.4, 0.46, 0.22, 14), gold, 0, 4.3, 1.66);
    },
    leg({ g, dark, boot }) { add(g, new THREE.CylinderGeometry(0.6 * U, 0.5 * U, 2.2 * U, 16), dark, 0, -0.4, 0); add(g, new THREE.CylinderGeometry(0.66 * U, 0.58 * U, 1.05 * U, 18), boot, 0, -1.1, 0); add(g, block(1.15, 0.7, 2.05, 0.32, 3), boot, 0, -1.62, 0.42); },
  },
  /* Hermes: ink on paper. A blunt fringe, long black hair that flicks out at the ends, a white
     headband, a white dress piped in black, and small gold wings at the ankles. */
  hermes: {
    skin: '#f6e6dc', blush: '#e6b3a8', iris: ['#4a4a52', '#26262c', '#101014'], brow: 0x111013, lips: 0x9a4d50, dress: 0xf4f1ea, boot: 0xf1ede4, book: 0x17161a, sleeves: false,
    hair(head, hair) {
      const strands = [], shades = ['#121116', '#1b1a21', '#0c0b0f', '#26252e'].map((t) => new THREE.Color(t)), H = [3.14, 3.46, 3.06], HZ = -0.2, HY = 8.32;
      // A band of shine round the crown, the way it is inked in the drawing
      const tint = (g, i) => paint(g, (v, x, y, z) => { const shine = Math.exp(-(((y - 10.1 + Math.sin(Math.atan2(x, z) * 17 + i) * 0.22) / 0.2) ** 2)); return v.copy(shades[i % 4]).lerp(SHINE, shine * 0.5); }), SHINE = new THREE.Color('#e9e8f2');
      const loose = (g, i) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); strands.push(tint(f, i)); };
      loose(new THREE.SphereGeometry(1, 44, 32).scale(2.98 * U, 3.28 * U, 2.84 * U).translate(0, HY * U, -0.5 * U), 2);
      for (const s of [-1, 1]) for (const [layer, count, first] of [[0, 15, 47], [1, 11, 56], [2, 9, 70]]) for (let k = 0; k < count; k++) {
        const t = k / (count - 1), a = THREE.MathUtils.degToRad(first + (180 - first) * t + (s > 0 ? 0 : 1.5)), shrink = 1 - layer * 0.07, from = V(0.02 * s, 0.98, 0.42 - t * 0.95).normalize(), side = V(s * Math.sin(a), -0.05, Math.cos(a)).normalize(), points = [];
        for (let i = 0; i <= 5; i++) { const p = from.clone().lerp(side, i / 5).normalize(); points.push([p.x * H[0] * shrink, HY + p.y * H[1] * shrink, HZ + p.z * H[2] * shrink]); }
        const start = points.at(-1)[1], end = 3.3 + layer * 0.35 + 0.25 * Math.sin(k * 2.1 + s);
        for (let i = 1; i <= 8; i++) { const d = i / 8, flick = Math.max(0, d - 0.62) / 0.38, out = (1 - 0.1 * Math.sin(Math.min(1, d * 1.3) * Math.PI) * 0.8 + flick ** 2 * 0.34) * shrink; points.push([s * Math.abs(Math.sin(a)) * H[0] * out, start + (end - start) * d + flick ** 3 * 0.85, HZ + Math.cos(a) * H[2] * out]); }
        loose(taper(points, 0.5 - layer * 0.03, 0.22, 30, 7), k + layer + (s > 0 ? 1 : 0));
      }
      // The fringe: straight across, just above the eyes, one gap in it
      for (let k = 0; k < 13; k++) {
        const a = THREE.MathUtils.degToRad(-50 + k * 8.35), points = [];
        for (let i = 0; i <= 7; i++) { const t = i / 7, up = 0.98 - t * 0.86, r = Math.sqrt(Math.max(0, 1 - up * up)); points.push([Math.sin(a) * r * H[0] * 1.0 + (k === 8 ? 0.12 : 0), HY + up * H[1] * 1.0 - t * 0.12, HZ + Math.cos(a) * r * H[2] * 1.05 + 0.1]); }
        loose(taper(points, 0.44, 0.55, 18, 7), k);
      }
      add(head, mergeGeometries(strands), hair);
    },
    outfit({ body, skirt, dress, dark, gold, std }) {
      const shape = (points, depth) => { const g = turned(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(22).map((p) => [Math.max(0, p.x), p.y]), 40).scale(1, 1, depth); g.computeVertexNormals(); return g; };
      add(body, shape([[1.6, 2.3], [1.72, 2.9], [1.98, 3.9], [1.9, 4.7], [1.42, 5.28], [0.98, 5.5], [0, 5.5]], 0.76), dress); add(body, new THREE.CylinderGeometry(0.93 * U, 1.0 * U, 0.55 * U, 26).scale(1, 1, 0.92), dress, 0, 5.68, 0.03);
      const piping = (points, r = 0.075) => { add(body, taper(points, r, 1), dark).castShadow = false; };
      for (const y of [5.46, 5.95]) add(body, new THREE.TorusGeometry(0.97 * U, 0.07 * U, 6, 30).rotateX(Math.PI / 2).scale(1, 1, 0.92), dark, 0, y, 0.03);
      for (const s of [-1, 1]) { piping([[s * 0.55, 5.45, 0.98], [s * 1.05, 4.6, 1.42], [s * 1.12, 3.6, 1.38], [s * 1.02, 2.75, 1.2]]); piping([[s * 1.35, 5.3, 0.55], [s * 1.66, 4.75, 0.86], [s * 1.72, 4.0, 0.9], [s * 1.62, 3.3, 0.86]], 0.06); }
      add(body, new THREE.TorusGeometry(1.68 * U, 0.16 * U, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 0.78), dark, 0, 2.72, 0); add(body, ball(0.5, 0.5, 0.2, 16), gold, 0, 2.72, 1.38);
      const folds = turned([[2.72, -2.75], [2.76, -2.6], [2.5, -1.7], [2.12, -0.8], [1.68, 0], [1.6, 0.15]], 60), fp = folds.attributes.position; for (let i = 0; i < fp.count; i++) { const a = Math.atan2(fp.getZ(i), fp.getX(i)), k = 1 + 0.06 * Math.sin(a * 9) * THREE.MathUtils.clamp(-fp.getY(i) / U / 3, 0, 1); fp.setX(i, fp.getX(i) * k); fp.setZ(i, fp.getZ(i) * k * 0.84); } folds.computeVertexNormals(); add(skirt, folds, dress); add(skirt, new THREE.CircleGeometry(2.55 * U, 36).rotateX(Math.PI / 2).scale(1, 1, 0.84), dark, 0, -2.55, 0);
      add(skirt, new THREE.TorusGeometry(2.72 * U, 0.09 * U, 6, 60).rotateX(Math.PI / 2).scale(1, 1, 0.84), dark, 0, -2.5, 0);
      // A satchel for the post, on a strap
      const leather = std({ color: 0x1a181c, roughness: 0.4 }); add(body, taper([[-1.35, 5.1, 0.75], [-0.4, 4.2, 1.62], [0.8, 3.2, 1.55], [1.9, 2.5, 0.75]], 0.13, 1), leather); add(body, block(0.9, 1.15, 1.35, 0.2, 2), leather, 2.2, 1.95, 0.1); add(body, block(0.12, 0.3, 0.3, 0.05, 1), gold, 2.68, 1.95, 0.1);
      // The headband, and the clip that holds it
      const band = std({ color: 0xfbfaf6, roughness: 0.35 }); return { head(head) { const g = group(head, 0, 8.28, 0.28); g.rotation.x = -0.12; add(g, new THREE.TorusGeometry(1, 0.052, 10, 60, Math.PI * 1.04).rotateZ(-Math.PI * 0.02).scale(3.3 * U, 3.62 * U, 7.5 * U), band); for (const s of [-1, 1]) { add(g, ball(0.42, 0.9, 0.9, 16), band, s * 3.28, -0.2, 0); add(g, ball(0.3, 0.42, 0.42, 12), gold, s * 3.46, -0.2, 0); } } };
    },
    leg({ g, side, dark, boot, gold }) {
      add(g, new THREE.CylinderGeometry(0.6 * U, 0.5 * U, 2.2 * U, 16), dark, 0, -0.4, 0); add(g, new THREE.CylinderGeometry(0.66 * U, 0.58 * U, 0.8 * U, 18), boot, 0, -1.2, 0); add(g, block(1.15, 0.7, 2.05, 0.32, 3), boot, 0, -1.62, 0.42); add(g, new THREE.CylinderGeometry(0.69 * U, 0.69 * U, 0.12 * U, 18), dark, 0, -0.82, 0);
      for (const [k, long] of [[0, 1.15], [1, 0.9], [2, 0.62]]) { const f = add(g, ball(0.16, 0.36, long, 10), gold, side * 0.72, -0.95 - k * 0.22, -0.42 - long * 0.18); f.rotation.x = 0.55 - k * 0.22; f.castShadow = false; }   // little wings
    },
  },
};

export const LOOKS = {
  /* The terminal mascot, on its own pixel grid: 12 by 8, eyes 1 by 2, four feet in two pairs. */
  block(std) {
    const skin = std({ color: 0xdc845f, roughness: 0.78, bumpMap: bump(), bumpScale: 0.35, envMapIntensity: 1.2 }), dark = std({ color: 0x17100e, roughness: 0.35 }), body = new THREE.Group();
    add(body, block(12, 8, 7, 1.15), skin, 0, 4, 0);
    const eyes = [-1, 1].map((s) => live(add(body, block(1, 2, 0.5, 0.24), dark, s * 3.5, 5, 3.5)));
    const arms = [-1, 1].map(() => { const g = group(body); add(g, block(4, 2, 2.4, 0.6), skin); return g; });   // half of it stays inside the body until it reaches out
    const legs = [-4.5, -2.5, 2.5, 4.5].map((x, i) => { const g = new THREE.Group(); add(g, block(1.1, 2.6, 1.7, 0.4), skin, 0, -0.7, 0); return { g, x, z: i === 0 || i === 3 ? -1.1 : 1.1 }; });
    return { body, eyes, eye: { x: 3.5, y: 5, look: 1 }, arms, legs, foot: 2, book: 0x4f5a4b };
  },

  /* A small porcelain machine: dark visor, lit eyes, orange ears, an aerial. */
  machine(std) {
    const shell = std({ color: 0xeef0ec, roughness: 0.28, envMapIntensity: 1.3 }), graphite = std({ color: 0x30363a, roughness: 0.5, metalness: 0.25 }), orange = std({ color: 0xe0713a, roughness: 0.42 }), teal = std({ color: 0x2f8f83, roughness: 0.4 });
    const visor = std({ color: 0x0d1416, roughness: 0.12, envMapIntensity: 1.6 }), light = std({ color: 0x9ff5e2, emissive: 0x63f0d6, emissiveIntensity: 1.5, roughness: 0.3 }), body = new THREE.Group();
    add(body, block(11.6, 8.4, 7, 2.5, 7), shell, 0, 4.3, 0);
    add(body, block(9.4, 4.4, 1.2, 0.58, 5), visor, 0, 5.3, 3.1);
    add(body, block(11.7, 0.36, 7.1, 0.17, 2), graphite, 0, 2.35, 0);                    // the seam where the shell opens
    for (const s of [-1, 1]) { add(body, new THREE.CylinderGeometry(1.35 * U, 1.5 * U, 0.8 * U, 28).rotateZ(Math.PI / 2), orange, s * 5.9, 5.6, 0); add(body, new THREE.CylinderGeometry(0.7 * U, 0.7 * U, 0.3 * U, 20).rotateZ(Math.PI / 2), graphite, s * 6.35, 5.6, 0); }
    add(body, block(2.4, 0.5, 0.3, 0.14, 2), teal, 2.6, 1.35, 3.45); add(body, new THREE.CylinderGeometry(0.3 * U, 0.3 * U, 0.2 * U, 14).rotateX(Math.PI / 2), orange, -3.4, 1.35, 3.5);
    const aerial = group(body, 3, 8.3, -0.6); add(aerial, new THREE.CylinderGeometry(0.5 * U, 0.7 * U, 0.5 * U, 18), graphite); add(aerial, new THREE.CylinderGeometry(0.11 * U, 0.14 * U, 2.6 * U, 8), graphite, 0, 1.4, 0); const tip = add(aerial, ball(0.9, 0.9, 0.9, 16), light, 0, 2.9, 0); tip.castShadow = false;
    const eyes = [-1, 1].map((s) => { const e = add(body, block(1.15, 2, 0.24, 0.11, 3), light, s * 2.3, 5.3, 3.72); e.castShadow = false; return live(e); });
    const arms = [-1, 1].map((s) => { const g = group(body); add(g, new THREE.CapsuleGeometry(0.72 * U, 2.6 * U, 6, 16).rotateZ(Math.PI / 2), graphite); add(g, new THREE.CylinderGeometry(0.95 * U, 0.95 * U, 0.55 * U, 22).rotateZ(Math.PI / 2), orange, s * 0.85, 0, 0); add(g, block(1.2, 1.7, 1.9, 0.5, 3), shell, s * 1.65, 0, 0); return g; });
    const legs = [-2.9, 2.9].map((x) => { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(0.62 * U, 0.62 * U, 1.7 * U, 16), graphite, 0, -0.5, 0); add(g, block(3.5, 0.95, 4.6, 0.45, 3), shell, 0, -1.5, 0.3); add(g, block(3.55, 0.3, 4.65, 0.14, 2), orange, 0, -1.72, 0.3); return { g, x, z: 0 }; });
    return { body, eyes, eye: { x: 2.3, y: 5.3, look: 1.3 }, arms, legs, foot: 2, book: 0x2f8f83,
      animate({ time, calm, asleep, talking, speed }) { light.emissiveIntensity = (calm ? 1.4 : 1.35 + 0.15 * Math.sin(time * 2) + talking * 0.6 * Math.abs(Math.sin(time * 11))) * (1 - 0.85 * asleep); aerial.rotation.z = calm ? 0 : Math.sin(time * 7) * 0.12 * speed; } };
  },

  /* An element in person: a cut cobalt crystal, ball-and-stick limbs, and two electrons in orbit. */
  element(std) {
    const gem = std({ vertexColors: true, roughness: 0.16, emissive: 0x1836c8, emissiveIntensity: 0.2, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 560, envMapIntensity: 2.6 }, THREE.MeshPhysicalMaterial), bond = std({ color: 0xc9d2e6, roughness: 0.25, metalness: 0.7, envMapIntensity: 1.6 }), atom = std({ color: 0x2747c4, roughness: 0.25, envMapIntensity: 1.6 }), white = std({ color: 0xf6f9ff, emissive: 0xdfe9ff, emissiveIntensity: 0.45, roughness: 0.25 }), navy = std({ color: 0x0b1440, roughness: 0.2 }), ring = std({ color: 0x9fb4ff, emissive: 0x7f8cff, emissiveIntensity: 0.9, roughness: 0.4, transparent: true, opacity: 0.85 }), body = new THREE.Group();
    // Six sides, a flat one to the front for the face. Every facet has its own blue, a few catch violet or cyan.
    const facets = (points) => {
      const g = new ConvexGeometry(points.map(([x, y, z]) => V(x * U, y * U, z * U))), p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), tones = ['#1f45d6', '#2a56ea', '#1a37b0', '#3a6cf2', '#2340c4', '#5a4fe0', '#2f7fee'].map((t) => new THREE.Color(t));
      for (let i = 0; i < p.count; i++) { const k = Math.abs(Math.round(n.getX(i) * 9) * 5 + Math.round(n.getY(i) * 9) * 3 + Math.round(n.getZ(i) * 9) * 7) % tones.length; tones[k].toArray(c, i * 3); }
      return g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    };
    const D = 0.7, girdle = (r, y, turn = 0) => Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 + turn; return [Math.cos(a) * r, y, Math.sin(a) * r * D]; });
    add(body, facets([...girdle(2.5, -0.3), ...girdle(5.2, 2.1), ...girdle(5.2, 6.9), ...girdle(3.1, 9.2), [0.5, 10.6, -0.2]]), gem);
    const front = 5.2 * 0.866 * D, eyes = [-1, 1].map((s) => { const e = group(body, s * 1.42, 5.75, front + 0.02); add(e, ball(1.5, 2.1, 0.42, 24), white).castShadow = false; add(e, ball(0.82, 1.2, 0.3, 20), navy, 0, -0.06, 0.12).castShadow = false; add(e, ball(0.32, 0.36, 0.16, 10), white, 0.17, 0.3, 0.25).castShadow = false; return e; });
    const smile = add(body, taper([[-0.72, 4.18, front], [-0.36, 3.94, front + 0.05], [0, 3.86, front + 0.06], [0.36, 3.94, front + 0.05], [0.72, 4.18, front]], 0.12), white); live(smile).castShadow = false;
    // Its square of the periodic table: number 32, germanium
    const page = document.createElement('canvas'); page.width = page.height = 128; const c = page.getContext('2d'); c.fillStyle = '#eef2ff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#1b2f9c'; c.font = '700 70px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Ge', 64, 104); c.font = '700 26px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('32', 12, 32);
    const map = new THREE.CanvasTexture(page); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; add(body, block(1.62, 1.62, 0.16, 0.07, 2), bond, 0, 2.86, front + 0.02); add(body, new THREE.PlaneGeometry(1.44 * U, 1.44 * U), std({ map, roughness: 0.35 }), 0, 2.86, front + 0.115).castShadow = false;
    const arms = [-1, 1].map(() => group(body)), hands = arms.map(() => { const h = group(body); add(h, new THREE.IcosahedronGeometry(1.02 * U), atom); return h; }), limbs = arms.map((_, i) => { const s = i ? 1 : -1; add(body, ball(1.5, 1.5, 1.5, 18), atom, s * 4.75, 4.2, 0); return limb(body, bond, atom, 2.1, 2.1, 0.3, 0.27, 0.62); });
    const legs = [-1.9, 1.9].map((x) => { const g = new THREE.Group(), shin = group(g, 0, -0.75, 0); add(g, ball(1.15, 1.15, 1.15, 16), atom, 0, 0.25, 0); add(g, new THREE.CylinderGeometry(0.28 * U, 0.28 * U, 1 * U, 10), bond, 0, -0.3, 0); add(shin, ball(0.9, 0.9, 0.9, 14), atom); add(shin, new THREE.CylinderGeometry(0.27 * U, 0.27 * U, 0.9 * U, 10), bond, 0, -0.45, 0); add(shin, new THREE.CylinderGeometry(0.95 * U, 1.2 * U, 0.62 * U, 6).rotateY(Math.PI / 6), atom, 0, -0.94, 0.25); g.shin = shin; return { g, x, z: 0 }; });
    const orbits = [0.44, -0.44].map((lean, i) => {
      const g = group(body, 0, 4.7, 0), e = add(g, ball(0.78, 0.78, 0.78, 16), std({ color: i ? 0xbfa6ff : 0x9ff0ff, emissive: i ? 0x9a6bff : 0x37cdf0, emissiveIntensity: 1.3, roughness: 0.3 })); g.rotation.set(0.42, 0, lean);
      const line = add(g, new THREE.TorusGeometry(6.9 * U, 0.085 * U, 6, 80).rotateX(Math.PI / 2).scale(1, 1, 0.72), ring); line.castShadow = line.receiveShadow = e.castShadow = false; return live(e);
    });
    let turn = 0, last = 0;
    return { body, eyes, eye: { x: 1.42, y: 5.75, look: 0.5 }, arms, legs, foot: 2, book: 0x24389c, top: 11, extras: orbits.map((e) => e.parent),
      animate({ time, calm, asleep, joy, speed, talking, lounge }) {
        turn += (calm ? 0 : Math.max(0, time - last)) * (0.9 + joy * 4 + speed * 1.4) * (1 - 0.8 * asleep); last = time;
        orbits.forEach((e, i) => { const a = turn * (i ? -1.15 : 1) + i * 2.4; e.position.set(Math.cos(a) * 6.9 * U, 0, Math.sin(a) * 6.9 * 0.72 * U); e.material.emissiveIntensity = 1.3 - 1.05 * asleep; e.parent.visible = asleep < 0.5; });
        gem.emissiveIntensity = (calm ? 0.2 : 0.2 + Math.sin(time * 1.5) * 0.03 + talking * 0.22 * Math.abs(Math.sin(time * 9))) * (1 - 0.6 * asleep); smile.scale.y = 1 + (calm ? 0 : talking * Math.abs(Math.sin(time * 10)) * 0.12);
        for (const { g } of legs) { g.shin.rotation.z = -g.rotation.z * 0.7; g.shin.rotation.x = lounge * 0.5; }
        arms.forEach((arm, i) => { const s = i ? 1 : -1; tipOf(arm, s, hands[i].position, s * 6.5, 1.9, 0.5); hands[i].quaternion.copy(arm.quaternion); limbs[i](V(s * 4.75 * U, 4.2 * U, 0), hands[i].position, V(s * 0.8, -0.5, -0.45)); });
      } };
  },

  /* DeepSeek’s whale: round blue head, white cheek patches, flukes held high over its shoulder. */
  whale(std) {
    const blue = std({ vertexColors: true, roughness: 0.34, envMapIntensity: 1.5 }), plain = std({ color: 0x4d6bfe, roughness: 0.36, envMapIntensity: 1.4 }), white = std({ color: 0xffffff, roughness: 0.3 }), navy = std({ color: 0x101a4d, roughness: 0.2 }), pink = std({ color: 0xffb3bd, roughness: 0.6 }), spray = std({ color: 0xcfe0ff, emissive: 0x9fc0ff, emissiveIntensity: 0.5, roughness: 0.2 }), body = new THREE.Group();
    const back = new THREE.Color('#4d6bfe'), deep = new THREE.Color('#3450e6'), pale = new THREE.Color('#eef3ff'), R = [5.15, 4.7, 3.55], Y = 4.6;
    // Broad low head, white throat with its grooves
    const form = new THREE.SphereGeometry(1, 72, 54), p = form.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wide = 1 + 0.07 * Math.max(0, -y) - 0.1 * Math.max(0, y) ** 2, sq = (v) => Math.sign(v) * Math.abs(v) ** 0.93; p.setXYZ(i, sq(x) * R[0] * wide * U, sq(y) * R[1] * U, z * R[2] * U); } form.computeVertexNormals();
    const throat = (x, y) => -1.0 - 0.055 * x * x - y; add(body, paint(form, (v, x, y, z) => { const t = z > 0 ? THREE.MathUtils.smoothstep(throat(x, y), 0, 0.2) : 0, groove = t * (Math.abs(((x / 0.95) % 1 + 1) % 1 - 0.5) < 0.09 ? 0.3 : 0); return v.copy(back).lerp(deep, THREE.MathUtils.clamp(-z / 5, 0, 0.6)).lerp(pale, t).lerp(back, groove); }), blue, 0, Y, 0);
    const surface = (x, y) => R[2] * Math.sqrt(Math.max(0, 1 - (x / R[0]) ** 2 - ((y - Y) / R[1]) ** 2));
    // The comma-shaped patch of the logo beside each eye
    for (const s of [-1, 1]) { const patch = add(body, taper([[s * 2.35, 7.02], [s * 3.2, 6.75], [s * 3.72, 5.95], [s * 3.62, 5.0], [s * 3.2, 4.5]].map(([x, y]) => [x, y, surface(x, y) - 0.08]), 0.44, 0.42, 26, 12), white); patch.castShadow = false; const cheek = add(body, ball(1.0, 0.56, 0.2, 14), pink, s * 2.55, 4.02, surface(2.55, 4.02) + 0.01); cheek.rotation.y = s * 0.55; cheek.castShadow = false; }
    const EX = 2.05, EY = 5.5, eyes = [-1, 1].map((s) => { const e = group(body, s * EX, EY, surface(EX, EY) - 0.02); e.rotation.y = s * 0.3; add(e, ball(1.25, 1.55, 0.36, 22), navy).castShadow = false; add(e, ball(0.44, 0.5, 0.2, 12), white, 0.2, 0.36, 0.13).castShadow = false; add(e, ball(0.2, 0.22, 0.14, 10), white, -0.22, -0.32, 0.14).castShadow = false; return e; });
    const smile = add(body, taper([[-1.15, 4.12], [-0.6, 3.78], [0, 3.66], [0.6, 3.78], [1.15, 4.12]].map(([x, y]) => [x, y, surface(x, y) + 0.02]), 0.12, 0.6), navy); live(smile).castShadow = false;
    // The nick in the back, and the flukes over the left shoulder, as drawn
    const fin = add(body, new THREE.ConeGeometry(0.95 * U, 1.7 * U, 20).scale(0.45, 1, 1), plain, -1.5, 9.15, -0.9); fin.rotation.set(-0.45, 0, 0.18);
    const tail = group(body, 2.2, 6.7, -2.2), stalk = [[0, -0.6, 0], [1.0, 0.9, -0.5], [1.75, 2.4, -0.3], [1.9, 3.75, 0]], curve = new THREE.CatmullRomCurve3(stalk.map(([x, y, z]) => V(x * U, y * U, z * U))), tg = new THREE.TubeGeometry(curve, 24, U, 18), tp = tg.attributes.position, c = V(0, 0, 0);
    for (let i = 0; i < tp.count; i++) { const t = Math.floor(i / 19) / 24, k = 1.75 - 1.2 * t; curve.getPointAt(Math.min(1, t), c); tp.setXYZ(i, c.x + (tp.getX(i) - c.x) * k, c.y + (tp.getY(i) - c.y) * k, c.z + (tp.getZ(i) - c.z) * k); } tg.computeVertexNormals(); add(tail, tg, plain);
    const flukes = group(tail, 1.9, 3.6, 0), lobe = (s) => { const o = new THREE.Shape(); o.moveTo(0, -0.3); o.bezierCurveTo(s * 0.9, 0.2, s * 2.3, 0.35, s * 3.1, 1.75); o.bezierCurveTo(s * 3.25, 2.2, s * 2.85, 2.35, s * 2.45, 2.0); o.bezierCurveTo(s * 1.6, 1.45, s * 0.7, 1.75, 0, 0.95); o.closePath(); return new THREE.ExtrudeGeometry(o, { depth: 0.36, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 4, curveSegments: 16 }).translate(0, 0, -0.18).scale(U, U, U); };
    for (const s of [-1, 1]) add(flukes, lobe(s), plain); flukes.rotation.z = -0.22;
    // Flippers for arms, and two short feet, since it lives on land
    const arms = [-1, 1].map((s) => { const g = group(body), blade = add(g, ball(3.6, 1.0, 2.0, 24), plain, s * 0.05, 0, 0); blade.rotation.y = s * 0.12; add(g, ball(1.6, 0.5, 1.2, 14), std({ color: 0xdfe7ff, roughness: 0.4 }), s * 0.75, -0.32, 0.1); return g; });
    const legs = [-2.15, 2.15].map((x) => { const g = new THREE.Group(); add(g, ball(1.75, 2.2, 1.7, 18), plain, 0, -0.35, 0); add(g, ball(2.3, 1.0, 3.0, 20), plain, 0, -1.5, 0.5); return { g, x, z: 0 }; });
    const drops = Array.from({ length: 7 }, (_, i) => { const m = add(body, ball(0.42 + (i % 3) * 0.12, 0.5 + (i % 3) * 0.12, 0.42, 10), spray); m.castShadow = false; m.visible = false; return live(m); });
    return { body, eyes, eye: { x: EX, y: EY, look: 0.28 }, arms, legs, foot: 2, book: 0x1d3a8f, top: 11,
      animate({ time, calm, asleep, joy, hello, talking, lie, speed, stride }) {
        const t = calm ? 0 : time; tail.rotation.set(-lie * 0.35, 0, Math.sin(t * 1.3) * 0.07 + Math.sin(stride) * 0.12 * speed + Math.sin(t * 8) * 0.1 * joy); flukes.rotation.x = Math.sin(t * 1.3 + 0.8) * 0.2 * (1 - asleep * 0.7) + joy * Math.sin(t * 8) * 0.3; smile.scale.y = 1; smile.position.y = 0; smile.scale.x = 1 - talking * 0.25 * Math.abs(Math.sin(t * 9));
        // It blows when it says hello or likes a song.
        const blow = calm ? 0 : Math.max(hello, joy > 0.5 ? 1 : 0) * (1 - asleep); drops.forEach((m, i) => { const k = (time * 1.1 + i / 7) % 1; m.visible = blow > 0.1; m.position.set(Math.sin(i * 2.4) * k * 1.5 * U, (9.1 + Math.sin(k * Math.PI * 0.8) * 2.6) * U, (0.2 + Math.cos(i * 2.4) * k) * U); m.scale.setScalar(blow * (1 - k * 0.5)); });
      } };
  },

  /* Grok’s pebble: smooth, white, two slanted eyes and nothing else. It speaks with its eyes and its shape. */
  pebble(std) {
    const white = std({ color: 0xf1f1ef, roughness: 0.3, envMapIntensity: 1.1 }), black = std({ color: 0x08090a, roughness: 0.16, envMapIntensity: 1.3 }), body = new THREE.Group(), R = [5.35, 4.85, 3.8], Y = 4.95;
    const form = new THREE.SphereGeometry(1, 64, 48), p = form.attributes.position, full = (v) => Math.sign(v) * Math.abs(v) ** 0.94;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), wide = 1 + 0.05 * Math.max(0, -y) - 0.05 * Math.max(0, y) ** 2; p.setXYZ(i, full(p.getX(i)) * R[0] * wide * U, full(y) * R[1] * U, p.getZ(i) * R[2] * U); } form.computeVertexNormals();
    const shell = live(add(body, form, white, 0, Y, 0)), surface = (x, y) => R[2] * Math.sqrt(Math.max(0, 1 - (x / R[0]) ** 2 - ((y - Y) / R[1]) ** 2));
    // Both eyes slant the same way, always: that is the face. The slant is inside, so a blink closes them level.
    const EX = 1.75, EY = 5.75, SLANT = 0.44, inner = [], eyes = [-1, 1].map((s) => { const e = group(body, s * EX, EY, surface(EX, EY) + 0.02); e.rotation.set(-0.16, s * 0.26, 0); const m = live(add(e, new THREE.CapsuleGeometry(0.66 * U, 1.75 * U, 10, 24).scale(1, 1, 0.42), black)); m.rotation.z = -SLANT; m.castShadow = false; inner.push(m); return e; });
    const arms = [-1, 1].map((s) => { const g = group(body); add(g, ball(3.7, 1.75, 1.9, 22), white, -s * 0.05, 0, 0); return g; });
    const legs = [-1.95, 1.95].map((x) => { const g = new THREE.Group(); add(g, ball(2.7, 2.1, 3.1, 20), white, 0, -0.95, 0.35); return { g, x, z: 0 }; });
    return { body, eyes, eye: { x: EX, y: EY, look: 0.55, smile: 0 }, arms, legs, foot: 2, book: 0x17181a, top: 10,
      animate({ time, calm, asleep, joy, hello, talking }) {
        const t = calm ? 0 : time, glad = Math.max(joy, hello) * (1 - asleep), word = talking * Math.abs(Math.sin(t * 8.5));
        for (const m of inner) m.rotation.z = -SLANT * (1 - asleep * 0.6);
        inner.forEach((m, i) => m.scale.set(1 + word * 0.1 + glad * 0.16, 1 - word * 0.16 + glad * 0.2 + Math.max(0, Math.sin(t * 0.37 + i * 0.15) - 0.8) * 0.5 * (1 - asleep), 1));
        shell.scale.set(1 + word * 0.018 - joy * 0.02, 1 - word * 0.025 + joy * 0.03, 1);
      } };
  },

  woman: (std) => person(std, STYLES.julia),
  herald: (std) => person(std, STYLES.hermes),
};

// The same residents as small flat faces, for the buttons.
export const FACES = {
  block: '<path d="M4 6h16v11h-2v3h-2v-3h-1v3h-2v-3h-2v3H9v-3H8v3H6v-3H4z"/><path class="eye" d="M7 9h2v4H7zM15 9h2v4h-2z"/>',
  machine: '<path d="M12 2.5v3"/><rect x="3" y="5" width="18" height="15" rx="5"/><rect class="eye" x="5.5" y="8" width="13" height="7.5" rx="2.5"/><path d="M8.7 9.8h1.6v3.8H8.7zM13.7 9.8h1.6v3.8h-1.6z"/>',
  element: '<path d="M12 3l6 3.5v8L12 19l-6-4.5v-8z"/><ellipse class="orbit" cx="12" cy="11.5" rx="10.5" ry="3.6" transform="rotate(-24 12 11.5)"/><circle cx="21.3" cy="7" r="1.5"/><ellipse class="eye" cx="10" cy="10.5" rx="1.1" ry="1.7"/><ellipse class="eye" cx="14" cy="10.5" rx="1.1" ry="1.7"/>',
  whale: '<path d="M3 12c0-4 3.6-6.5 8.3-6.5 3.3 0 5.2 1.6 6.7 3.6.9-.4 1.5-1.2 1.6-2.2-1.4-.6-2.2-1.9-2.2-3.6 1.3 0 2.3.5 3 1.4.7-.7 1.7-1 2.8-.7-.1 2.2-1 3.6-2.5 4.3C20.7 15 17.5 19.5 11.3 19.5 6.2 19.5 3 16.5 3 12z"/><circle class="eye" cx="8.3" cy="11.7" r="1.2"/><path class="eye" d="M11.5 9.5c2 .2 3.3 1.8 3 4-.9.6-2 .2-2.2-.9-.2-1.1-.9-1.5-1.5-1.7z"/>',
  herald: '<path d="M12 2.5c-5.2 0-7.8 3.3-7.8 8 0 4-.2 6.8-2.7 9 2.7.8 4.7 0 5.7-1.5h9.6c1 1.5 3 2.3 5.7 1.5-2.5-2.2-2.7-5-2.7-9 0-4.7-2.6-8-7.8-8z"/><path class="eye" d="M7.3 10.5h9.4c.1 4-1.8 6.9-4.7 6.9s-4.8-2.9-4.7-6.9z"/><path class="eye" d="M5.3 6.7C7 4.3 9.3 3.7 12 3.7s5 .6 6.7 3l-.9.8C16.3 5.6 14.4 5 12 5s-4.3.6-5.8 2.5z"/>',
  pebble: '<path style="fill:#f6f6f4" d="M12 4.2c5 0 8.8 3.3 8.8 8 0 4.6-3.8 7.6-8.8 7.6s-8.8-3-8.8-7.6c0-4.7 3.8-8 8.8-8z"/><path style="stroke:#08090a;stroke-width:2.3;stroke-linecap:round" d="M8.4 13.2l1.4-3.4M14 13.2l1.4-3.4"/>',
  woman: '<path d="M12 3c-5 0-7.5 3-7.5 7.5 0 3.5-.5 5.5-1.5 7.5 3 1.5 6 1 9 1s6 .5 9-1c-1-2-1.5-4-1.5-7.5C19.5 6 17 3 12 3z"/><path class="eye" d="M13 6.5c-1 2-3.5 3-5.3 3.2 0 4.3 1.5 7.3 4.3 7.3s4.3-3 4.3-7.3C14.8 9.3 13.6 8.3 13 6.5z"/>',
};
