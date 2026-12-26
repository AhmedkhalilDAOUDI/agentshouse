import { route } from './plan.js';
import { PIXEL, STAIRS } from './size.js';

// How one resident walks, and how several share the floor. No rendering here, so it can be
// tested on its own.
const SPEED = 0.55, HALL = 1.65;          // metres a second in a room; the hall is quicker
const VIEWER = Math.PI / 4;               // the side the camera is on
const CLEAR = 0.74, BESIDE = 0.54;        // between two on the move; past someone standing still
const EARLY = 0.62;                       // asks for the next stretch this far ahead

const distance = (px, pz, ax, az, bx, bz) => {   // from a point to a stretch of floor
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
const between = (a, b, c, d) => {                // from one stretch to another
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0;
  return Math.min(distance(a.x, a.z, c.x, c.z, d.x, d.z), distance(b.x, b.z, c.x, c.z, d.x, d.z), distance(c.x, c.z, a.x, a.z, b.x, b.z), distance(d.x, d.z, a.x, a.z, b.x, b.z));
};

// Two rules keep everyone apart. Only one resident at a time moves about inside a room, or
// one corner of the garden, first come first served; and nobody sets off along a stretch of floor until it is clear.
export class Traffic {
  constructor(plan, doors = []) { this.plan = plan; this.doors = doors; this.walkers = []; this.keys = new Map(); this.queues = new Map(); this.time = 0; }

  key(walker, zone) {
    if (!zone) return true;
    const queue = this.queues.get(zone) ?? [], holder = this.keys.get(zone);
    this.queues.set(zone, queue);
    if (holder === walker) return true;
    const waiting = queue.find((entry) => entry.walker === walker);
    if (waiting) waiting.at = this.time; else queue.push({ walker, at: this.time });
    while (queue.length && this.time - queue[0].at > 0.3) queue.shift();   // gave up
    if (holder || queue[0]?.walker !== walker) return false;
    queue.shift(); this.keys.set(zone, walker);
    return true;
  }
  tidy(walker, needed) { for (const [zone, holder] of this.keys) if (holder === walker && !needed.includes(zone)) this.keys.delete(zone); }

  // Is the way from a to b free of everyone else?
  clear(walker, a, b) {
    for (const other of this.walkers) if (other !== walker) for (const [from, to, room] of other.claims()) {
      const now = distance(a.x, a.z, from.x, from.z, to.x, to.z);
      const nearest = between(a, b, from, to);
      if (nearest >= room) continue;
      if (nearest > now - 0.01 && distance(b.x, b.z, from.x, from.z, to.x, to.z) > now + 0.1) continue;   // already close, and only moving off
      return false;
    }
    return true;
  }
}

export class Walker {
  constructor(plan, spot) {
    this.plan = plan;
    this.speed = 0;
    this.side = 1;            // which way it is sidestepping
    this.haste = 1;           // it hurries a little when asked for something
    this.waited = 0;
    this.put(spot);
  }

  // Skip straight to a spot, used for the first frame and for Reduce Motion.
  put(spot) {
    const { node, yaw } = this.plan.spots[spot];
    Object.assign(this, { place: spot, goal: spot, node, path: [], settled: 1, going: false, ahead: false, speed: 0, waited: 0, blocked: false });
    ({ x: this.x, z: this.z } = this.plan.nodes[node]);
    this.heading = this.plan.spots[spot].pose === 'lie' ? 0 : yaw;
  }

  get walking() { return this.path.length > 0; }
  get zone() { return this.plan.nodes[this.node].zone; }
  get climbing() { return this.walking && this.x > STAIRS.x0 && this.x < STAIRS.x1 && [this.path[0], this.node].sort().join().replace(/\w+:/g, '') === 'foot,top'; }

  goTo(spot) {
    if (spot === this.goal) return;
    this.goal = spot;
    if (!this.walking) return;
    const { nodes, spots } = this.plan, to = spots[spot].node, next = this.path[0];
    // Mid-walk: carry on along this stretch, or turn back if that is shorter and nobody else is involved.
    const carry = route(this.plan, next, to), back = route(this.plan, this.node, to);
    const inside = nodes[next].key && nodes[next].key === nodes[this.node].key && ![next, this.node].some((id) => /:door$/.test(id));   // never in a doorway
    this.ahead = false;
    if (!this.going) this.path = back.slice(1);
    else if (inside && !this.climbing && back.length < carry.length) { this.path = back; this.node = next; }
    else this.path = carry;
    if (!this.walking) { this.place = spot; this.settled = 0; }
  }

  // The floor nobody else may use: where it is, to where it is going.
  claims() {
    const { nodes, spots } = this.plan, here = { x: this.x, z: this.z };
    if (this.walking) {
      if (!this.going) return [[here, here, CLEAR]];
      const next = nodes[this.path[0]], list = [[here, next, CLEAR]];
      if (this.path.length > 1 && (this.ahead || this.leaving(this.path[0], this.path[1]))) list.push([next, nodes[this.path[1]], CLEAR]);
      return list;
    }
    const { at } = spots[this.place];
    if (!at) return [[here, here, this.settled === 1 ? BESIDE : CLEAR]];
    return this.settled === 1 ? [] : [[here, { x: at[0], z: at[2] }, CLEAR]];
  }

  // Rooms it needs the key to for the stretch from a to b, given where it goes after that. The
  // last step in front of a door counts, so nobody waits in the way of someone coming out.
  rooms(a, b, c) {
    const zone = (id) => (id ? this.plan.nodes[id].key : null);
    return [...new Set([zone(a), zone(b), zone(b) ? null : zone(c)])].filter(Boolean);
  }
  // Nobody stops in a doorway: stepping out takes the door and the hall in front of it together.
  leaving(b, c) { return /:door$/.test(b) && !this.plan.nodes[c].key; }
  ask(traffic, a, b, c) {
    const { nodes } = this.plan;
    return this.rooms(a, b, c).map((zone) => traffic.key(this, zone)).every(Boolean) && traffic.clear(this, nodes[a], nodes[b])
      && (!c || !this.leaving(b, c) || traffic.clear(this, nodes[b], nodes[c]));
  }

  update(dt, traffic) {
    const { nodes, spots } = this.plan;
    if (!this.walking) {
      const staying = this.place === this.goal, zone = nodes[this.node].key;
      // Getting up needs the key as well: until then it stays comfortable.
      const free = staying || (traffic.key(this, zone) && (this.settled < 1 || !spots[this.place].at || traffic.clear(this, nodes[this.node], nodes[this.node])));
      this.blocked = !free; this.waited = free ? 0 : this.waited + dt;
      this.settled = Math.min(1, Math.max(0, this.settled + (free && !staying ? -1 : 1) * dt / spots[this.place].settle));
      this.speed = Math.max(0, this.speed - dt * 3);
      if (this.settled === 0 && !staying) {
        this.path = route(this.plan, this.node, spots[this.goal].node).slice(1);
        this.going = this.ahead = false;
        if (!this.walking) this.place = this.goal;
      }
      traffic.tidy(this, this.walking || this.settled < 1 || !staying || spots[this.place].through ? [zone] : []);
      return;
    }

    if (!this.going) {
      this.going = this.ask(traffic, this.node, this.path[0], this.path[1]);
      this.blocked = !this.going;
      if (!this.going) {
        this.waited += dt; this.speed = 0;
        this.around(traffic);
        traffic.tidy(this, this.rooms(this.node, this.path[0], this.path[1]));
        return;
      }
    }
    this.waited = 0;
    const next = nodes[this.path[0]], dx = next.x - this.x, dz = next.z - this.z, left = Math.hypot(dx, dz);
    if (!this.ahead && this.path.length > 1 && left < EARLY) this.ahead = this.ask(traffic, this.path[0], this.path[1], this.path[2]);

    // It walks sideways like a crab: narrow across its path, and always showing its face.
    const travel = Math.atan2(dx, dz);
    this.side = Math.cos(travel + Math.PI / 2 - VIEWER) >= 0 ? 1 : -1;
    // Too wide to take a step sideways, so it faces the way it is going on the stairs.
    const wanted = this.climbing ? travel : travel + this.side * Math.PI / 2;
    const turn = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
    this.heading += turn * (1 - Math.exp(-dt * 6));
    // Slow right down for sharp turns so it pivots on the spot, where there is room.
    const hall = nodes[this.node].key && next.key ? 1 : HALL;
    let pace = SPEED * hall * (this.climbing ? 0.8 : 1) * this.haste * Math.max(0.03, Math.cos(Math.min(Math.abs(turn), Math.PI / 2)) ** 4);
    if (!this.ahead && this.path.length > 1) pace = Math.min(pace, 0.06 + left * 3);   // may have to stop there
    if (left < 0.42 && traffic.doors.some((door) => door.node === this.path[0] && door.open < 0.95)) pace = this.speed = 0;   // waits for the door
    this.speed += (pace - this.speed) * (1 - Math.exp(-dt * 8));
    const move = Math.min(left, this.speed * dt);
    if (left > 1e-6) { this.x += dx / left * move; this.z += dz / left * move; }
    if (left - move < 0.02) {
      this.node = this.path.shift();
      this.going = this.ahead; this.ahead = false;
      if (!this.walking) { this.place = this.goal; this.settled = 0; this.going = false; }
    }
    traffic.tidy(this, this.walking ? [...this.rooms(this.node, this.path[0], this.path[1]), ...(this.ahead ? this.rooms(this.path[0], this.path[1], this.path[2]) : [])] : [nodes[this.node].key]);
  }

  // Held up: after a moment look for another way, and after a while step along and try from there.
  around(traffic) {
    const { nodes, ways, spots } = this.plan, to = spots[this.goal].node, tries = Math.floor(this.waited);
    if (nodes[this.node].key || tries < 2 || tries === this.tried) return;
    this.tried = tries;
    const other = route(this.plan, this.node, to, [this.node, this.path[0]]);
    const step = tries > 5 && ways[this.node].map(([id]) => id).find((id) => !nodes[id].key && this.ask(traffic, this.node, id, null));
    if (other && this.ask(traffic, this.node, other[1], other[2])) this.path = other.slice(1);
    else if (step) this.path = [step, ...route(this.plan, step, to).slice(1)];
  }
}

// Doors open for whoever is about to use them.
export function updateDoors(doors, walkers, dt) {
  for (const door of doors) {
    const wanted = walkers.some((w) => (w.walking && (w.path.slice(0, 3).includes(door.node) || w.node === door.node)) && Math.hypot(w.x - door.x, w.z - door.z) < 1.15);
    door.open = Math.min(1, Math.max(0, door.open + (wanted ? 3.2 : -1.6) * dt));
  }
}
export { PIXEL };
