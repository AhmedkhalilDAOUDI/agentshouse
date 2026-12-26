import * as THREE from 'three';
import { compact, V, box, createKit, projectUV, rod } from './kit.js';
import { boards, createTextures, grass, limestone } from './textures.js';
import { CUT, WALL } from './size.js';
import * as studio from './rooms/studio.js';
import * as workshop from './rooms/workshop.js';
import * as laboratory from './rooms/laboratory.js';
import * as ocean from './rooms/ocean.js';
import * as dispatch from './rooms/dispatch.js';
import * as orbit from './rooms/orbit.js';
import { gym } from './rooms/gym.js';
import * as study from './rooms/study.js';
import * as kitchen from './rooms/kitchen.js';
import { garden, hallway, lounge, meeting } from './rooms/commons.js';

// Builds the whole house from its plan: a shell of cut walls and doors, and every room inside.
const ROOMS = { studio, workshop, laboratory, study, ocean, dispatch, orbit, kitchen, lounge, meeting, gym, garden };
const LEAF = 0.96;                     // height of a door

// Stand-in for a room that has no builder yet: plain blocks where its furniture will be.
const blocks = { build(kit, zone) {
  const [x0, x1, z0, z1] = zone.box, w = x1 - x0, d = z1 - z0;
  kit.materials({ block: { color: 0xd8d2c8, roughness: 0.9 } });
  if (zone.height) {
    if (zone.side === 'north') kit.face(kit.rect(0, w, 0, zone.height), 'plaster', { at: V(0, 0, 0), u: V(w, 0, 0), v: V(0, zone.height, 0) });
    else kit.face(kit.rect(0, d, 0, zone.height), 'plaster', { at: V(0, 0, d), u: V(0, 0, -d), v: V(0, zone.height, 0) });
    kit.face(kit.rect(0, w, 0, d), 'plaster', { at: V(0, 0, d), u: V(w, 0, 0), v: V(0, 0, -d) });
    kit.lamp(w / 2, 2, d / 2);
  }
  for (const [x, z, a, b, low, top] of Object.values(zone.design.solids)) kit.put('block', box(a * 2, top - low, b * 2), x, (top + low) / 2, z);
  for (const [x, z, r, low, top] of Object.values(zone.design.discs)) kit.put('block', new THREE.CylinderGeometry(r, r, top - low, 32), x, (top + low) / 2, z);
  return {};
} };

export function buildHouse(plan, { mobile }) {
  const root = new THREE.Group(), textures = createTextures(), rooms = {}, { zones, width, depth, hall } = plan;
  Object.assign(textures, { limestone: limestone(), deck: boards([150, 118, 84]), grass: grass() });

  /* Every room, in its own light */
  for (const zone of Object.values(zones)) {
    const kit = createKit(textures, zone.origin, zone.box, mobile), builder = ROOMS[zone.design.builder ?? zone.id] ?? ROOMS[plan.roster.find((r) => r.id === zone.id)?.design] ?? blocks;
    rooms[zone.id] = { kit, zone, stations: {}, ...builder.build(kit, zone, plan) };
  }

  /* The shell */
  const kit = createKit(textures, [0, 0], [0, width, 0, depth], mobile), { put, plank } = kit;
  kit.materials({
    wall: { ...textures.plaster, bumpScale: 0.4, roughness: 0.95, shadowSide: THREE.DoubleSide },
    cap: { color: 0x3b2a20, roughness: 0.7 },
    stone: { map: textures.limestone, roughness: 0.62 }, plinth: { color: 0x54483c, roughness: 0.85 },
    steel: { color: 0xb9bdbf, roughness: 0.35, metalness: 0.7 }, teal: { color: 0x2f8f83, roughness: 0.5 },
    pearl: { color: 0xe4e9f3, roughness: 0.45 }, forest: { color: 0x23392f, roughness: 0.5 }, jet: { color: 0x1b1a1f, roughness: 0.35 }, pebble: { color: 0xeef0f0, roughness: 0.32 }, linen: { color: 0xe6dcc8, roughness: 0.8 },
    glass: { color: 0xdfeeee, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false },
  });
  const rim = plan.outline.map(([x, z]) => new THREE.Vector2(x + (x ? WALL : -WALL), -z - (z ? WALL : -WALL)));
  put('plinth', new THREE.ExtrudeGeometry(new THREE.Shape(rim), { depth: 0.24, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, -0.243, 0);

  // The hall and the lounge share one stone floor. The glass rooms have their own.
  const h0 = hall.INNER - 0.38, w = width - h0, d = depth - h0, notch = 6.4 + WALL;
  const floor = new THREE.Shape([[notch, h0], [width, h0], [width, zones.meeting.box[2]], [zones.meeting.box[0], zones.meeting.box[2]], [zones.meeting.box[0], 11.92], [6.55, 11.92], [6.55, depth], [h0, depth], [h0, notch], [notch, notch]].map(([x, z]) => new THREE.Vector2(x - h0, depth - z)));
  kit.face(floor, 'stone', { at: V(h0, 0, depth), u: V(w, 0, 0), v: V(0, 0, -d) });

  hallway(kit, plan);

  // Inner walls are cut low so every room can be seen into. Where one meets a full-height
  // wall it sweeps up to join it. `tall`: height it rises to at its start.
  const cutWall = (x, z, along, from, to, { gaps = [], tall = 0, material = 'wall', sweep = 0.55 } = {}) => {
    let start = from;
    for (const [a, b] of [...gaps.map((g) => [g - 0.46, g + 0.46]).sort((p, q) => p[0] - q[0]), [to, to]]) {
      const long = a - start;
      if (long > 0.02) {
        const rise = tall && start === from, n = 14, top = (t) => CUT + (rise ? (tall - CUT) * Math.max(0, 1 - t / sweep) ** 2.4 : 0), line = [];
        if (rise) for (let i = 0; i <= n; i++) line.push([sweep * i / n, top(sweep * i / n)]);
        line.push([long, CUT]); if (!rise) line.unshift([0, CUT]);
        const body = new THREE.Shape(); body.moveTo(0, 0); for (const p of line) body.lineTo(...p); body.lineTo(long, 0);
        const edge = new THREE.Shape(); for (const [t, y] of line) edge.lineTo(t, y + 0.001); for (const [t, y] of line.toReversed()) edge.lineTo(t, y + 0.026);
        for (const [shape, name, thick] of [[body, material, WALL], [edge, 'cap', WALL + 0.012]]) {
          const g = projectUV(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2), 0.32);
          put(name, g, along === 'x' ? start : x, 0, along === 'x' ? z : start, along === 'x' ? 0 : -Math.PI / 2);
        }
      }
      start = b;
    }
  };
  const doorsOf = (id, along) => plan.doors.filter((door) => door.id === id && door.along === along).map((door) => (along === 'x' ? door.x : door.z));
  const list = Object.values(zones), corner = list.find((zone) => zone.side === 'corner'), north = list.filter((zone) => zone.side === 'north'), west = list.filter((zone) => zone.side === 'west');
  cutWall(corner.box[1] + WALL / 2, 0, 'z', -0.02, corner.box[3] + WALL, { gaps: doorsOf(corner.id, 'z'), tall: Math.min(corner.height, north[0].height) });
  cutWall(0, corner.box[3] + WALL / 2, 'x', -0.02, corner.box[1], { tall: Math.min(corner.height, west[0].height) });
  north.forEach((zone, i) => {
    cutWall(0, zone.box[3] + WALL / 2, 'x', zone.box[0], zone.box[1] + WALL, { gaps: doorsOf(zone.id, 'x') });
    cutWall(zone.box[1] + WALL / 2, 0, 'z', -0.02, zone.box[3], { tall: Math.min(zone.height, north[i + 1]?.height ?? zone.height) });
  });
  west.forEach((zone, i) => {
    cutWall(zone.box[1] + WALL / 2, 0, 'z', zone.box[2], zone.box[3] + (west[i + 1] ? WALL : 0), { gaps: doorsOf(zone.id, 'z') });
    cutWall(0, zone.box[3] + WALL / 2, 'x', -0.02, zone.box[1], { tall: Math.min(zone.height, west[i + 1]?.height ?? zone.height) });
  });
  // Full-height outer walls get a cap too, and close the gap at every inner wall.
  for (const zone of [corner, ...north]) { put('cap', new THREE.BoxGeometry(zone.box[1] - zone.box[0] + WALL * (zone === corner ? 2 : 1), 0.03, WALL + 0.02), (zone.box[0] + zone.box[1] + (zone === corner ? 0 : WALL)) / 2, zone.height + 0.013, -WALL / 2); }
  for (const zone of [corner, ...west]) put('cap', new THREE.BoxGeometry(WALL + 0.02, 0.03, zone.box[3] - zone.box[2] + WALL), -WALL / 2, zone.height + 0.013, (zone.box[2] + zone.box[3] + WALL) / 2);

  /* Doors slide along the wall, so they never swing into anybody */
  const STYLE = { studio: ['walnut', 'brass'], workshop: ['steel', 'teal'], laboratory: ['pearl', 'steel'], study: ['forest', 'brass'], ocean: ['teal', 'brass'], dispatch: ['jet', 'brass'], orbit: ['pebble', 'steel'], glass: ['glass', 'black'] };
  const SLIDE = { x: 1, z: 1 }, doors = plan.doors.map((door) => {
    const { id, x, z, along, width: gap } = door, zone = zones[id], design = plan.roster.find((r) => r.id === id)?.design;
    const style = STYLE[design] ?? STYLE.glass, plain = id === 'kitchen', trim = plain ? 'walnut' : design === 'workshop' ? 'steel' : design === 'laboratory' ? 'pearl' : design === 'study' ? 'forest' : design === 'ocean' ? 'pearl' : design === 'dispatch' || design === 'orbit' ? 'jet' : ['meeting', 'gym', 'garden'].includes(id) ? 'black' : 'walnut';
    const turn = along === 'x' ? 0 : -Math.PI / 2, post = kit.frame(x, 0, z, turn), side = id === 'claude' || design === 'laboratory' ? -1 : 1, face = (along === 'x' ? 1 : -1) * (id === 'garden' ? 1 : 1);
    for (const s of [-1, 1]) post(trim, plank(0.055, LEAF + 0.05, WALL + 0.04, 'y'), s * (gap / 2 + 0.008), (LEAF + 0.05) / 2, 0);
    post(trim, plank(gap + 0.13, 0.055, WALL + 0.05), 0, LEAF + 0.075, 0);
    post(plain ? 'walnut' : 'cap', new THREE.BoxGeometry(gap, 0.008, WALL + 0.02), 0, 0.004, 0);
    if (plain) return { door, leaf: null };
    const out = face * (WALL / 2 + 0.035), leaf = new THREE.Group();
    post(style[1], new THREE.BoxGeometry(gap * 2 + 0.1, 0.014, 0.014), side * gap / 2, LEAF + 0.035, out);   // the rail it hangs from
    post(style[1], new THREE.BoxGeometry(0.02, LEAF + 0.04, 0.02), side * (gap * 1.5 + 0.04), (LEAF + 0.04) / 2, out);
    leaf.position.set(x, 0, z); leaf.rotation.y = turn; kit.mover(leaf);
    const inner = new THREE.Group(); inner.position.z = out; leaf.add(inner);
    const add = (material, geometry, u, v, n = 0) => { const m = kit.mesh(material, geometry, inner); m.position.set(u, v, n); return m; };
    if (style[0] === 'glass') {
      add('glass', new THREE.BoxGeometry(gap - 0.05, LEAF - 0.06, 0.012), 0, LEAF / 2, 0);
      for (const s of [-1, 1]) { add('black', new THREE.BoxGeometry(0.03, LEAF, 0.026), s * (gap / 2 - 0.015), LEAF / 2); add('black', new THREE.BoxGeometry(gap, 0.03, 0.026), 0, s > 0 ? LEAF - 0.015 : 0.015); }
      add('black', new THREE.BoxGeometry(gap, 0.016, 0.02), 0, LEAF * 0.45);
    } else {
      add(style[0], plank(gap, LEAF, 0.032, 'y'), 0, LEAF / 2);
      for (const s of [-1, 1]) {   // both faces: each room’s own pattern
        const n = s * 0.018;
        if (design === 'workshop') { add('teal', new THREE.BoxGeometry(gap, 0.05, 0.006), 0, 0.3, n); const ring = add('black', new THREE.TorusGeometry(0.13, 0.016, 8, 36), 0, 0.64, n); ring.scale.z = 0.6; add('ink', new THREE.CircleGeometry(0.125, 32), 0, 0.64, n + s * 0.001).rotation.y = s < 0 ? Math.PI : 0; }
        else if (design === 'laboratory') for (const r of [0.3, 0.22, 0.14]) add('steel', new THREE.TorusGeometry(r, 0.007, 6, 6).rotateZ(Math.PI / 6), 0, 0.5, n);
        else if (design === 'ocean') { for (const r of [0.15, 0.105]) add('brass', new THREE.TorusGeometry(r, r > 0.12 ? 0.018 : 0.008, 8, 40), 0, 0.62, n).scale.z = 0.7; for (const v of [0.12, 0.2, 0.28]) add('pearl', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => V((i / 8 - 0.5) * gap * 0.92, v + Math.sin(i * 1.57) * 0.022, 0))), 40, 0.007, 6), 0, 0, n); }
        else if (design === 'dispatch') { const w = gap * 0.4, h = 0.17, line = (a, b) => add('brass', new THREE.TubeGeometry(new THREE.LineCurve3(V(...a, 0), V(...b, 0)), 1, 0.006, 6), 0, 0.6, n); line([-w, -h], [w, -h]); line([w, -h], [w, h]); line([w, h], [-w, h]); line([-w, h], [-w, -h]); line([-w, h], [0, -0.02]); line([w, h], [0, -0.02]); add('brass', new THREE.SphereGeometry(0.028, 16, 10), 0, 0.58, n).scale.z = 0.5; }
        else if (design === 'orbit') { for (const [r, thick] of [[0.24, 0.006], [0.15, 0.005]]) add('jet', new THREE.TorusGeometry(r, thick, 6, 48).scale(1, 1.15, 0.7), 0, 0.52, n); add('jet', new THREE.SphereGeometry(0.052, 20, 14), 0, 0.52, n).scale.z = 0.4; add('steel', new THREE.SphereGeometry(0.026, 16, 10), 0.17, 0.725, n).scale.z = 0.5; add('steel', new THREE.SphereGeometry(0.018, 16, 10), -0.13, 0.42, n).scale.z = 0.5; }
        else for (const [v, tall] of [[0.27, 0.4], [0.7, 0.34]]) for (const e of [-1, 1]) add(style[0], plank(gap * 0.36, tall, 0.012, 'y', 0.005), e * gap * 0.22, v, n);
      }
      add(style[1], new THREE.SphereGeometry(0.022, 16, 10), -side * (gap / 2 - 0.07), 0.46, 0.03 * face); add(style[1], new THREE.SphereGeometry(0.022, 16, 10), -side * (gap / 2 - 0.07), 0.46, -0.03 * face);
    }
    compact(inner); return { door, leaf: inner, side, gap };
  });

  // Glass between the great room, the meeting room and the garden: seen through, never in the way.
  const pane = (along, at, from, to, tall, gaps = []) => {
    let start = from;
    for (const [a, b] of [...gaps.map((g) => [g - 0.46, g + 0.46]), [to, to]]) {
      const long = a - start, n = Math.max(1, Math.round(long / 1.1)), turn = along === 'x' ? 0 : -Math.PI / 2;
      if (long > 0.05) {
        const run = along === 'x' ? kit.frame(start, 0, at, 0) : kit.frame(at, 0, start, turn);
        run('glass', new THREE.BoxGeometry(long, tall, 0.012), long / 2, tall / 2, 0);
        for (const y of [0.02, tall]) run('black', new THREE.BoxGeometry(long, 0.035, 0.045), long / 2, y, 0);
        for (let i = 0; i <= n; i++) run('black', new THREE.BoxGeometry(0.028, tall, 0.04), Math.min(long - 0.014, Math.max(0.014, long * i / n)), tall / 2, 0);
      }
      start = b;
    }
  };
  const [mx0, , mz0] = zones.meeting.box, gx0 = zones.gym.box[0];
  pane('x', mz0, mx0, width, 0.96, [...doorsOf('meeting', 'x'), ...doorsOf('gym', 'x')]); for (const x of [mx0, gx0]) pane('z', x, mz0, 11.92, 0.96);
  pane('x', 11.92, 6.55, width, 0.8); pane('z', 6.55, 11.92, depth, 0.8, doorsOf('garden', 'z'));

  // A room has eight lamps at most: three along one arm of the hall, four along the other, one for the lounge floor.
  for (let i = 0; i < 3; i++) kit.lamp(8.2 + (width - 11) * i / 2, 1.8, 5.7, { power: 1.5, reach: 5.6 });
  for (let i = 0; i < 4; i++) kit.lamp(5.7, 1.8, 9.6 + (depth - 12) * i / 3, { power: 1.5, reach: 5.6 });
  kit.lamp(9.9, 1.75, 9.9, { power: 2.6, reach: 5.2, group: 'lounge' });
  rooms.hall = { kit, zone: { id: 'hall', origin: [0, 0], box: [0, width, 0, depth] }, stations: {} };

  for (const room of Object.values(rooms)) root.add(room.kit.finish());
  const rugs = Object.values(rooms).flatMap(({ rugs: list = [], zone: { origin } }) => list.map(([x, z, ...rest]) => [x + origin[0], z + origin[1], ...rest]));
  return {
    root, rooms, surfaces: Object.values(rooms).flatMap((room) => room.kit.surfaces),
    // How thick the rug or deck under a point is.
    rug(x, z) { for (const [cx, cz, w, d, thick] of rugs) { const edge = Math.min(w - Math.abs(x - cx), d - Math.abs(z - cz)); if (edge > -0.12) return thick * THREE.MathUtils.smoothstep(edge, -0.12, 0.04); } return 0; },
    lightOf: (zone) => (rooms[zone] ?? rooms.hall).kit.light,
    slide(state) { doors.forEach(({ leaf, side, gap }, i) => { if (!leaf) return; const t = state[i].open; leaf.position.x = side * gap * 0.985 * t * t * (3 - 2 * t); }); },
  };
}
