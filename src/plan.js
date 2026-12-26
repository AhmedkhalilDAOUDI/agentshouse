import { DESIGNS, SHARED } from './designs.js';
import { ROSTER } from './roster.js';
import { WALL } from './size.js';

const GAP = 0.76;                 // between the two lanes of the hall: two bodies pass with room to spare
const INNER = 5.34, FOYER = 7.0;  // the lane next to the rooms, and where it bends round the studio’s corner
const STEP = 1.2, ROOM = 0.78;    // longest stretch of hall anyone claims at once, and the shortest worth stopping between
const DOOR = 0.92;

// Turns a roster into a house: every room at its place, and one graph to walk it.
export function makePlan(roster = ROSTER) {
  const zones = {}, nodes = {}, edges = [], spots = {}, solids = {}, discs = {}, things = {}, doors = [];
  let east = 6.4 + WALL, south = 6.4 + WALL;
  const place = (id, design, name, owner) => {
    const { side, size } = design, origin = side === 'north' ? [east, 0] : side === 'west' ? [0, south] : [0, 0];
    const box = design.box ?? [origin[0], origin[0] + size[0], origin[1], origin[1] + size[1]];
    if (side === 'north') east += size[0] + WALL;
    if (side === 'west') south += size[1] + WALL;
    zones[id] = { id, name, owner, side, design, origin, box, height: design.height ?? 0 };
  };
  for (const { id, room, design } of roster) place(id, DESIGNS[design], room, id);
  for (const [id, name] of Object.entries(SHARED)) place(id, DESIGNS[id], name, null);

  // The house stands on one plain rectangle. The gym runs to its edge, and the garden takes
  // everything the two wings and the shared rooms leave open.
  const width = Math.max(21.28, east - WALL), depth = Math.max(25.49, south - WALL), outline = [[0, 0], [width, 0], [width, depth], [0, depth]];
  zones.gym.box = zones.gym.box.with(1, width); zones.garden.box = zones.garden.box.with(1, width).with(3, depth);
  // `zone` is the room a point belongs to. `key` is what it takes to move there, one at a time: usually
  // the room itself, one corner of the garden, or nothing in the hall and on the garden path.
  const add = (id, x, z, zone = null, key = zone) => { nodes[id] = { x, z, zone, key }; };
  const join = (a, b, oneWay = false) => { edges.push([a, b]); if (!oneWay) edges.push([b, a]); };

  const spread = (from, to, stops) => {   // from, every stop on the way, and points between so nobody claims too much
    const marks = [...new Set([from, ...stops.filter((n) => n > from && n < to), to])].sort((a, b) => a - b);
    return marks.flatMap((n, i) => {
      if (!i) return [n];
      const last = marks[i - 1], parts = Math.max(1, Math.min(Math.ceil((n - last) / STEP - 1e-9), Math.floor((n - last) / ROOM)));
      return Array.from({ length: parts }, (_, k) => last + (n - last) * (k + 1) / parts);
    });
  };
  // A one-way path in a ring, given by its corners, and the ways off it.
  const ring = (id, { corners, off }) => {
    const at = ([x, z]) => { const node = `${id}:path ${x.toFixed(2)},${z.toFixed(2)}`; if (!nodes[node]) add(node, x, z, id, null); return node; };
    const marks = corners.flatMap((a, i) => {
      const b = corners[(i + 1) % corners.length], axis = a[0] === b[0] ? 1 : 0, stops = off.map(([, p]) => p).filter((p) => p[1 - axis] === a[1 - axis]).map((p) => p[axis]);
      const line = spread(Math.min(a[axis], b[axis]), Math.max(a[axis], b[axis]), stops); if (a[axis] > b[axis]) line.reverse();
      return line.slice(0, -1).map((n) => (axis ? [a[0], n] : [n, a[1]]));
    });
    marks.forEach((p, i) => join(at(p), at(marks[(i + 1) % marks.length]), true));
    for (const [node, p] of off) join(`${id}:${node}`, at(p));
  };

  const junctions = { x: new Set(), z: new Set() };
  const gates = [];                                   // [node, axis, where, lane it opens onto]
  for (const { id, side, origin: [ox, oz], design, box } of Object.values(zones)) {
    for (const [name, [x, z, corner]] of Object.entries(design.nodes)) add(`${id}:${name}`, ox + x, oz + z, id, corner ? `${id}/${corner}` : id);
    for (const [a, b] of design.edges) join(`${id}:${a}`, `${id}:${b}`);
    for (const [name, spot] of Object.entries(design.spots)) spots[`${id}:${name}`] = { ...spot, zone: id, node: `${id}:${spot.node}`, at: spot.at && [ox + spot.at[0], spot.at[1], oz + spot.at[2]] };
    for (const [name, [x, z, ...rest]] of Object.entries(design.solids)) solids[`${id}:${name}`] = [ox + x, oz + z, ...rest];
    for (const [name, [x, z, ...rest]] of Object.entries(design.discs)) discs[`${id}:${name}`] = [ox + x, oz + z, ...rest];
    for (const [name, thing] of Object.entries(design.things)) things[`${id}:${name}`] = {
      ...thing, zone: id, spot: thing.spot && `${id}:${thing.spot}`, tag: [ox + thing.tag[0], thing.tag[1], oz + thing.tag[2]],
      boxes: thing.boxes.map(([x0, x1, y0, y1, z0, z1]) => [ox + x0, ox + x1, y0, y1, oz + z0, oz + z1]),
    };
    // A door in the wall between the room and the hall. `along` is the direction of that wall.
    const doorway = (x, z, along) => {
      add(`${id}:door`, x, z, id, design.ring ? `${id}:door` : id);
      if (design.ring) { nodes[`${id}:door`].gate = true; ring(id, design.ring); } else join(`${id}:door`, `${id}:in`);
      doors.push({ id, x, z, along, width: DOOR, node: `${id}:door`, open: 0 });
    };
    if (side === 'north') { doorway(ox + design.door, box[3] + WALL / 2, 'x'); gates.push([`${id}:door`, 'x', ox + design.door, 'inner']); }
    if (side === 'west') { doorway(box[1] + WALL / 2, oz + design.door, 'z'); gates.push([`${id}:door`, 'z', oz + design.door, 'inner']); }
    if (side === 'corner') { doorway(box[1] + WALL / 2, design.door, 'z'); }
    if (side === 'open') {
      if (design.door) doorway(...design.door, design.door[1] === box[2] ? 'x' : 'z');
      for (const [node, axis, at] of design.joins) gates.push([`${id}:${node}`, axis, at, 'outer']);
    }
  }
  for (const [, axis, at] of gates) junctions[axis].add(at);

  /* The hall: a loop of two one-way lanes, bent round the studio, with a way across at every door */
  const endX = width - 0.45, endZ = depth - 1.07, OUTER = INNER + GAP, BEND = FOYER + GAP;
  const lane = (x, z) => { const id = `hall:${x.toFixed(2)},${z.toFixed(2)}`; if (!nodes[id]) add(id, x, z); return id; };
  const xs = spread(BEND, endX, [...junctions.x]), zs = spread(BEND, endZ, [...junctions.z]);
  const inner = [...zs.toReversed().map((z) => lane(INNER, z)), lane(INNER, FOYER), lane(FOYER, FOYER), lane(FOYER, 5.72), lane(FOYER, INNER), ...xs.map((x) => lane(x, INNER))];
  const outer = [...xs.toReversed().map((x) => lane(x, OUTER)), lane(BEND, BEND), ...zs.map((z) => lane(OUTER, z))];
  for (const way of [inner, outer]) for (let i = 1; i < way.length; i++) join(way[i - 1], way[i], true);
  for (const x of new Set([BEND, endX, ...junctions.x])) join(lane(x, INNER), lane(x, OUTER));
  for (const z of new Set([BEND, endZ, ...junctions.z])) join(lane(INNER, z), lane(OUTER, z));
  join(lane(BEND, BEND), lane(FOYER, FOYER));
  for (const [node, axis, at, side] of gates) {
    const offset = side === 'inner' ? INNER : OUTER;
    join(node, axis === 'x' ? lane(at, offset) : lane(offset, at));
  }
  for (const { id, side } of Object.values(zones)) if (side === 'corner') join(`${id}:door`, lane(FOYER, 5.72));

  const ways = Object.fromEntries(Object.keys(nodes).map((id) => [id, []]));
  for (const [a, b] of edges) ways[a].push([b, Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z)]);
  return { roster, zones, nodes, edges, ways, spots, solids, discs, things, doors, width, depth, outline, hall: { INNER, OUTER, FOYER, BEND, endX, endZ } };
}

// Shortest walk between two nodes. It never cuts through a room that is neither the start nor
// the end, and `avoid` steers round a stretch that is taken.
export function route(plan, from, to, avoid = null) {
  const { nodes, ways } = plan, best = { [from]: 0 }, before = {}, open = new Set([from]), done = new Set();
  const allowed = new Set([null, nodes[from].key, nodes[to].key]);
  while (open.size) {
    let here = null;
    for (const id of open) if (here === null || best[id] < best[here]) here = id;
    if (here === to) { const path = [to]; while (path[0] !== from) path.unshift(before[path[0]]); return path; }
    open.delete(here); done.add(here);
    for (const [next, length] of ways[here]) {
      if (done.has(next) || !(allowed.has(nodes[next].key) || nodes[next].gate) || (avoid && avoid[0] === here && avoid[1] === next)) continue;
      const cost = best[here] + length + 0.05;
      if (cost < (best[next] ?? Infinity)) { best[next] = cost; before[next] = here; open.add(next); }
    }
  }
  return null;
}
