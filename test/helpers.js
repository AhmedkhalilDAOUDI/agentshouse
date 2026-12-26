import assert from 'node:assert/strict';
import { ROSTER } from '../src/roster.js';
import { makePlan, route } from '../src/plan.js';
import { CUT, PIXEL, WALL, ground } from '../src/size.js';
import { GATHER, House } from '../src/life.js';
import { updateDoors } from '../src/routine.js';
import { scheduled } from '../src/status.js';

export const DT = 1 / 30;
export const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hours = (house) => house.minutes ?? 600;
export const make = (roster = ROSTER, { seed = 1, minutes = 600, statusOf, ...rest } = {}) => {
  const plan = makePlan(roster), clock = { minutes };
  const house = new House(plan, { random: seeded(seed), statusOf: statusOf ?? ((id) => ({ activity: scheduled(roster.find((r) => r.id === id).hours, clock.minutes) })), ...rest });
  return Object.assign(house, { clock });
};

/* The shapes that must never meet: a body 12 pixels wide and 7 deep, with thinner arms to 16. */
const PARTS = [[6 * PIXEL, 3.5 * PIXEL], [8 * PIXEL, 1.2 * PIXEL]];
const axes = (r) => { const s = Math.sin(r.heading), c = Math.cos(r.heading); return [[c, -s], [s, c]]; };
const apart = (p, [pw, pd], q, [qw, qd]) => {   // gap between two turned rectangles, by separating axes
  const A = axes(p), B = axes(q); let best = -Infinity;
  for (const [x, z] of [...A, ...B]) {
    const reach = (F, w, d) => Math.abs(F[0][0] * x + F[0][1] * z) * w + Math.abs(F[1][0] * x + F[1][1] * z) * d;
    best = Math.max(best, Math.abs((p.x - q.x) * x + (p.z - q.z) * z) - reach(A, pw, pd) - reach(B, qw, qd));
  }
  return best;
};
const gapTo = (r, [x, z, w, d]) => Math.max(...PARTS.map((part) => -apart(r, part, { x, z, heading: 0 }, [w, d]))) * -1;
const discGap = (r, [x, z, radius]) => Math.min(...PARTS.map(([w, d]) => { const [[ax, az], [bx, bz]] = axes(r), dx = x - r.x, dz = z - r.z; return Math.hypot(Math.max(0, Math.abs(dx * ax + dz * az) - w), Math.max(0, Math.abs(dx * bx + dz * bz) - d)) - radius; }));
const bodies = (p, q) => Math.min(...PARTS.flatMap((a) => PARTS.map((b) => apart(p, a, q, b))));

function walls(plan) {
  const list = {}, { zones, doors, width, depth } = plan;
  const run = (name, along, at, from, to, gaps = []) => {   // a wall with holes for its doors
    let start = from;
    for (const gap of [...gaps.map((g) => [g - 0.46, g + 0.46]).sort((a, b) => a[0] - b[0]), [to, to]]) {
      if (gap[0] - start > 0.01) { const middle = (start + gap[0]) / 2, half = (gap[0] - start) / 2; list[`${name} ${start.toFixed(1)}`] = along === 'x' ? [middle, at, half, WALL / 2, 0, CUT] : [at, middle, WALL / 2, half, 0, CUT]; }
      start = gap[1];
    }
  };
  run('back wall', 'x', -WALL / 2, 0, width); run('side wall', 'z', -WALL / 2, 0, depth);
  for (const { id, side, box: [x0, x1, z0, z1] } of Object.values(zones)) {
    const at = (along) => doors.filter((d) => d.id === id && d.along === along).map((d) => (along === 'x' ? d.x : d.z));
    if (side === 'north') { run(`${id} front`, 'x', z1 + WALL / 2, x0, x1, at('x')); run(`${id} left`, 'z', x0 - WALL / 2, z0, z1); run(`${id} right`, 'z', x1 + WALL / 2, z0, z1); }
    if (side === 'west') { run(`${id} front`, 'z', x1 + WALL / 2, z0, z1, at('z')); run(`${id} left`, 'x', z0 - WALL / 2, x0, x1); run(`${id} right`, 'x', z1 + WALL / 2, x0, x1); }
    if (side === 'corner') { run(`${id} front`, 'z', x1 + WALL / 2, z0, z1, at('z')); run(`${id} left`, 'x', z1 + WALL / 2, x0, x1); }
  }
  const [mx0, , mz0, mz1] = zones.meeting.box, gate = (id) => doors.find((d) => d.id === id);
  run('glass', 'x', mz0, mx0, width, [gate('meeting').x, gate('gym').x]); run('meeting side', 'z', mx0, mz0, mz1); run('gym side', 'z', zones.gym.box[0], mz0, mz1);
  run('garden glass', 'x', 11.92, 6.55, width); run('garden side', 'z', 6.55, 11.92, depth, [gate('garden').z]);
  return list;
}

// Every spot of every room to and from its door, and to each other, measured against every wall and piece of furniture.
export function walkEverywhere(wanted) {
  const plan = makePlan(), solids = { ...plan.solids, ...walls(plan) }, discs = plan.discs, step = 1 / 60;
  let tightest = [9, ''];
  const check = (r, label) => {
    const y = ground(r.x, r.z), reach = 1.2;
    for (const [name, s] of Object.entries(solids)) {
      if (y + 2 * PIXEL >= s[5] - 1e-3 && y >= s[5] - 1e-3) continue;
      if (y + 10 * PIXEL <= s[4] || Math.abs(r.x - s[0]) > s[2] + reach || Math.abs(r.z - s[1]) > s[3] + reach) continue;
      // The body rides two pixels above the feet, which are nearer the middle.
      const gap = y + 2 * PIXEL >= s[5] - 1e-3 ? -apart(r, [5.1 * PIXEL, 1.95 * PIXEL], { x: s[0], z: s[1], heading: 0 }, [s[2], s[3]]) * -1 : gapTo(r, s);
      if (gap < tightest[0]) tightest = [gap, `${name} ${label} at ${r.x.toFixed(2)},${r.z.toFixed(2)}`];
    }
    if (y < 0.1) for (const [name, d] of Object.entries(discs)) {
      const gap = d[4] <= 2 * PIXEL ? Math.hypot(d[0] - r.x, d[1] - r.z) - 6 * PIXEL - d[2] : discGap(r, d);
      if (gap < tightest[0]) tightest = [gap, `${name} ${label} at ${r.x.toFixed(2)},${r.z.toFixed(2)}`];
    }
  };
  // Every spot of every room to and from its door, and to each other.
  for (const haste of [1, 1.5]) for (const zone of Object.keys(plan.zones).filter(wanted)) {
    const spots = Object.keys(plan.spots).filter((id) => plan.spots[id].zone === zone), away = Object.keys(plan.spots).find((id) => plan.spots[id].zone === (zone === 'julia' ? 'garden' : 'julia'));
    const pairs = [...spots.flatMap((a) => spots.map((b) => [a, b])), ...spots.flatMap((a) => [[a, away], [away, a]])].filter(([a, b]) => a !== b);
    for (const [a, b] of pairs) {
      const house = make(); house.residents.length = 1; const [{ walker }] = house.residents; house.traffic.walkers = [walker];
      walker.put(a); walker.haste = haste; walker.goTo(b);
      let i = 0;
      for (; i < 60 * 90 && !(walker.place === b && walker.settled === 1); i++) { house.traffic.time += step; walker.update(step, house.traffic); updateDoors(house.doors, [walker], step); if (walker.walking) check(walker, `${a} to ${b}`); }
      assert.equal(walker.place, b, `${a} to ${b}`);
    }
  }
  if (process.env.SHOW) console.log('tightest', tightest);
  assert.ok(tightest[0] > 0, `clips ${tightest[1]} by ${(-tightest[0]).toFixed(3)}`);
}

/* A long day with all of them at once, and somebody pressing buttons at random */
export function soak(roster, seed, seconds, { calm = false } = {}) {
  const house = make(roster, { seed, minutes: 480 }), random = seeded(seed * 77 + 1), { plan } = house, seen = { greetings: 0, gatherings: new Set(), closest: 9, waited: 0, zones: {}, doors: 0 };
  const open = [], pick = (list) => list[(random() * list.length) | 0];
  let next = 5;
  for (let time = 0; time < seconds; time += DT) {
    house.clock.minutes = (480 + time / 3) % 1440;                  // a simulated day in 72 minutes
    if (time > next) {
      next = time + 4 + random() * 22;
      const who = pick(house.residents), kind = random();
      if (kind < 0.3) { if (house.goTo(who, pick(Object.keys(plan.zones)))) open.push([who, who.task, time]); }
      else if (kind < 0.55) house.gather(pick(Object.keys(GATHER)), house.residents.filter(() => random() < 0.6), 'you');
      else if (kind < 0.65) house.visit(who, pick(house.residents), 'you');
      else if (kind < 0.9) { const used = house.use(pick(Object.keys(plan.things).filter((id) => plan.things[id].spot)), random() < 0.5 ? who : null); if (used) open.push([used, used.task, time]); }
      else if (kind < 0.95) house.release(who);
    }
    house.update(DT, { still: calm });
    for (const g of house.gatherings) if (g.phase === 'together') seen.gatherings.add(g.kind);
    const places = house.residents.map((r) => r.task.spot);
    assert.equal(new Set(places).size, places.length, `two sent to one place at ${time.toFixed(1)}: ${places}`);
    for (const [i, a] of house.residents.entries()) {
      const p = a.walker;
      if (a.hello === 1.7) seen.greetings++;
      if (p.waited > seen.waited) seen.waited = p.waited;
      if (p.waited >= 60) assert.fail(`${a.id} held up for a minute at ${time.toFixed(0)}: ${house.residents.map(({ id, walker: w, task }) => `${id} ${w.node}>${w.path.slice(0, 2)} (${w.going ? 'going' : 'still'}, settled ${w.settled.toFixed(2)}, waited ${w.waited.toFixed(0)}) to ${w.goal} from ${w.place} by ${task.by}`).join('; ')}. Keys: ${[...house.traffic.keys].map(([z, h]) => `${z} ${house.residents.find((r) => r.walker === h).id}`)}`);
      seen.zones[a.id] ??= new Set(); seen.zones[a.id].add(p.zone);
      for (const door of house.doors) if (p.walking && Math.hypot(p.x - door.x, p.z - door.z) < 0.3) { seen.doors++; assert.ok(door.open > 0.95, `${door.id} door is only ${door.open.toFixed(2)} open for ${a.id}`); }
      if (p.settled > 0 && !p.walking && plan.spots[p.place].at) continue;
      for (const b of house.residents.slice(i + 1)) {
        const q = b.walker;
        if (q.settled > 0 && !q.walking && plan.spots[q.place].at) continue;
        if (Math.hypot(p.x - q.x, p.z - q.z) > 1.2) continue;
        const gap = bodies(p, q);
        seen.closest = Math.min(seen.closest, gap);
        assert.ok(gap > 0, `${a.id} and ${b.id} touch at ${p.x.toFixed(2)},${p.z.toFixed(2)} / ${q.x.toFixed(2)},${q.z.toFixed(2)} after ${time.toFixed(1)} s`);
      }
    }
    // Everything asked for happens, unless something newer was asked of the same resident.
    for (let i = open.length - 1; i >= 0; i--) {
      const [who, task, since] = open[i];
      if (who.task !== task) { if (task.t < 1 && !task.over) seen.replaced = (seen.replaced ?? 0) + 1; open.splice(i, 1); }
      else assert.ok(time - since < 240, `${who.id} never got to ${task.spot}`);
    }
    for (const [zone, holder] of house.traffic.keys) assert.ok(house.residents.some((r) => r.walker === holder), `lost key to ${zone}`);
  }
  // Leave them alone and every key comes back.
  for (const r of house.residents) house.release(r);
  house.statusOf = () => ({ activity: 'sleeping', strict: true });
  for (let i = 0; i < 240 / DT; i++) house.update(DT, { still: calm });
  for (const r of house.residents) assert.deepEqual([r.walker.place, r.walker.settled], [`${r.id}:bed`, 1], `${r.id} went to bed`);
  assert.equal(house.traffic.keys.size, 0); assert.equal(house.gatherings.length, 0);
  return seen;
}
