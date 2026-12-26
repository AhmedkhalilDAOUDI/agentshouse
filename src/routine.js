// One pixel of the character's grid, in metres. Its width is 16 of these with the arms.
export const PIXEL = 0.0465;

// The raised sleeping nook: floor height, extent, and the steps that lead up to it from
// the front. `z` is where the top step meets the nook, `tread` how deep each step is.
export const NOOK = { height: 0.72, x: 3.1, z: 2.6 };
export const STAIRS = { x0: 3.1, x1: 4.0, z: 1.0, tread: 0.34, count: 5 };
const RISE = NOOK.height / STAIRS.count;
const smooth = (n) => { const t = Math.min(1, Math.max(0, n)); return t * t * (3 - 2 * t); };

// Height of its feet at a point of the floor. On the stairs this is a hop per step: up
// before the edge, then across, so neither the feet nor the body meets the step ahead.
export function ground(x, z) {
  if (x < STAIRS.x0) return z < NOOK.z ? NOOK.height : 0;
  if (x > STAIRS.x1) return 0;
  let height = 0;
  for (let i = 0; i < STAIRS.count; i++) {
    const t = (0.225 - (z - STAIRS.z - i * STAIRS.tread)) / 0.115;
    height += RISE * smooth(t) + (t > 0 && t < 1.6 ? 0.035 * Math.sin(Math.PI * t / 1.6) : 0);
  }
  return height;
}

// Where the character can stand, and how it moves between the places it uses.
// No rendering here, so it can be tested on its own.
export const NODES = {
  desk: [0.8, 4.05],
  behind: [0.8, 3.32],
  foot: [3.55, 3.4],     // foot of the stairs, where the ways through the room meet
  top: [3.55, 0.5],
  landing: [2.72, 0.5],
  bedside: [2.6, 2.11],
  bed: [1.05, 2.11],
  gap: [4.3, 3.42],      // between the stairs and the sofa
  gapEnd: [4.31, 1.95],
  back: [4.46, 1.2],
  record: [5.57, 0.98],
  wall: [4.26, 1.3],
  switch: [4.26, 0.43],
  sofa: [5.1, 3.36],
  lamp: [5.75, 3.32],
};
export const EDGES = [
  ['desk', 'behind'], ['behind', 'foot'], ['foot', 'top'], ['top', 'landing'], ['landing', 'bedside'], ['bedside', 'bed'],
  ['foot', 'gap'], ['gap', 'sofa'], ['sofa', 'lamp'], ['gap', 'gapEnd'], ['gapEnd', 'back'], ['back', 'record'], ['gapEnd', 'wall'], ['wall', 'switch'],
];
// Which place each activity happens at.
export const PLACE = { working: 'desk', resting: 'sofa', sleeping: 'bed' };

// Which way it faces when it starts and finishes at each place.
export const FACING = { desk: Math.PI / 2, sofa: 0, bed: 0, lamp: 0, record: 0, switch: Math.PI / 2 };

export function route(from, to) {
  const queue = [[from]], seen = new Set([from]);
  while (queue.length) {
    const path = queue.shift(), last = path[path.length - 1];
    if (last === to) return path;
    for (const [a, b] of EDGES) {
      const next = a === last ? b : b === last ? a : null;
      if (next && !seen.has(next)) { seen.add(next); queue.push([...path, next]); }
    }
  }
  return null;
}

const SPEED = 0.55;
const SETTLE = { desk: 2.6, sofa: 1.4, bed: 2.1, lamp: 0.5, record: 1.6, switch: 0.5 };
const VIEWER = Math.PI / 4;   // the side the camera is on

export class Routine {
  constructor(place) {
    this.place = place;        // last spot reached
    this.settled = 1;          // 0 standing beside it, 1 fully seated or lying down
    this.path = [];
    [this.x, this.z] = NODES[place];
    this.heading = 0;
    this.speed = 0;
    this.side = 1;             // which way it is sidestepping
    this.goal = place;
    this.haste = 1;            // it hurries a little when asked for something
  }

  get walking() { return this.path.length > 0; }
  get climbing() { return this.walking && [this.path[0], this.previous].sort().join() === 'foot,top'; }

  goTo(goal) {
    if (goal === this.goal) return;
    this.goal = goal;
    if (!this.walking) return;
    // Mid-walk: carry on along the current leg, or turn back if that is shorter.
    const ahead = route(this.path[0], goal), back = route(this.previous, goal);
    this.path = ahead.length <= back.length || this.climbing ? ahead : back;   // no turning round on the stairs
    if (this.path === back) this.previous = ahead[0];
  }

  update(dt) {
    if (!this.walking) {
      const direction = this.place === this.goal ? 1 : -1;
      this.settled = Math.min(1, Math.max(0, this.settled + direction * dt / SETTLE[this.place]));
      this.speed = Math.max(0, this.speed - dt * 3);
      if (this.settled === 0 && direction < 0) {
        const path = route(this.place, this.goal);
        this.previous = this.place;
        this.path = path.slice(1);
      }
      return;
    }
    const [tx, tz] = NODES[this.path[0]];
    const dx = tx - this.x, dz = tz - this.z, left = Math.hypot(dx, dz);
    // It walks sideways like a crab: narrow enough for the gap behind the sofa, and
    // always showing its face to the room.
    const travel = Math.atan2(dx, dz);
    this.side = Math.cos(travel + Math.PI / 2 - VIEWER) >= 0 ? 1 : -1;
    // Too wide to take a step sideways, so it faces the way it is going on the stairs.
    const wanted = this.climbing ? travel : travel + this.side * Math.PI / 2;
    let turn = Math.atan2(Math.sin(wanted - this.heading), Math.cos(wanted - this.heading));
    this.heading += turn * (1 - Math.exp(-dt * 6));
    // Slow right down for sharp turns so it pivots on the spot, where there is room.
    const pace = SPEED * (this.climbing ? 0.8 : 1) * this.haste * Math.max(0.03, Math.cos(Math.min(Math.abs(turn), Math.PI / 2)) ** 4);
    this.speed += (pace - this.speed) * (1 - Math.exp(-dt * 8));
    const move = Math.min(left, this.speed * dt);
    if (left > 1e-6) { this.x += dx / left * move; this.z += dz / left * move; }
    if (left - move < 0.02) {
      this.previous = this.path.shift();
      if (!this.walking) { this.place = this.previous; this.settled = 0; }
    }
  }
}
