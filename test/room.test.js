import test from 'node:test';
import assert from 'node:assert/strict';
import { daylight, WEATHER } from '../src/daylight.js';
import { FACING, NODES, NOOK, PIXEL, PLACE, Routine, STAIRS, ground, route } from '../src/routine.js';
import { ERRANDS, Errand } from '../src/errands.js';
import { idleAt, readStatus, scheduled } from '../src/status.js';
import { kindFromCode } from '../src/weather.js';

test('light stays in range at every minute and in every weather', () => {
  for (const weather of Object.keys(WEATHER)) for (let minutes = 0; minutes < 1440; minutes += 5) {
    const env = daylight({ minutes, weather });
    for (const value of [env.day, env.sun, env.sky, env.lamps, ...env.background]) assert.ok(value >= 0 && value <= 1, `${weather} ${minutes}: ${value}`);
  }
});

test('days are bright, nights are lamplit, and nothing jumps in between', () => {
  const at = (minutes, rest) => daylight({ minutes, ...rest });
  assert.ok(at(780).sun > 0.9 && at(780).lamps < 0.2 && !at(780).dark);
  assert.ok(at(60).sun < 0.25 && at(60).lamps > 0.9 && at(60).dark);
  assert.ok(at(780, { weather: 'rain' }).sun < 0.2);
  for (let m = 0; m < 1440; m++) for (const key of ['day', 'sun', 'lamps', 'sky']) assert.ok(Math.abs(at(m)[key] - at((m + 1) % 1440)[key]) < 0.03, `${key} jumps at ${m}`);
  // A far-away city can have a sunset after midnight on this clock.
  assert.ok(at(1430, { sunrise: 900, sunset: 120 }).day > 0.9 && at(500, { sunrise: 900, sunset: 120 }).dark);
});

test('the body never touches furniture, walls or stairs on any walk, at either pace', () => {
  const rise = NOOK.height / STAIRS.count, halfWidth = 8 * PIXEL, halfDepth = 3.5 * PIXEL;
  // Centre x, z, half width, half depth, bottom, top.
  const solids = {
    library: [0.17, 4.5, 0.17, 1.9, 0, 4], nook: [1.55, 1.3, 1.55, 1.3, 0, NOOK.height], landing: [3.55, 0.5, 0.45, 0.5, 0, NOOK.height],
    desk: [1.65, 4.85, 0.36, 0.87, 0, 0.75], chair: [0.76, 4.95, 0.3, 0.3, 0, 0.9], sofa: [5.47, 2.55, 0.86, 0.42, 0, 0.9], console: [5.42, 0.28, 0.93, 0.28, 0, 1.1],
    nightstand: [0.27, 1.9, 0.19, 0.19, NOOK.height, 1.17], basket: [2.3, 5.42, 0.13, 0.13, 0, 0.3], 'floor books': [2.33, 4.2, 0.16, 0.14, 0, 0.23],
    bed: [1.18, 0.88, 1.1, 0.77, NOOK.height, 1.6], 'front rail': [1.7, 2.57, 1.4, 0.03, NOOK.height, 1.25], 'side rail': [3.075, 1.8, 0.025, 0.78, NOOK.height, 1.25],
    'stair rail': [4.0, 1.18, 0.02, 1.18, 0, 1.25], 'back wall': [3.2, -0.5, 3.2, 0.5, 0, 4], 'left wall': [-0.5, 3.2, 0.5, 3.2, 0, 4],
  };
  for (let i = 0; i < STAIRS.count - 1; i++) solids[`step ${i + 1}`] = [3.55, STAIRS.z + (i + 0.5) * STAIRS.tread, 0.45, STAIRS.tread / 2, 0, NOOK.height - rise * (i + 1)];
  const discs = { table: [5.8, 4.02, 0.34], 'lamp stem': [6.2, 3.37, 0.0125], 'lamp base': [6.2, 3.37, 0.155] };
  // Separating axes between the turned body and an upright box; positive means a gap.
  const gap = (r, [x, z, w, d], wide, deep) => {
    const s = Math.sin(r.heading), c = Math.cos(r.heading), dx = r.x - x, dz = r.z - z;
    return Math.max(
      Math.abs(dx) - w - Math.abs(c) * wide - Math.abs(s) * deep,
      Math.abs(dz) - d - Math.abs(s) * wide - Math.abs(c) * deep,
      Math.abs(dx * c - dz * s) - wide - Math.abs(c) * w - Math.abs(s) * d,
      Math.abs(dx * s + dz * c) - deep - Math.abs(s) * w - Math.abs(c) * d,
    );
  };
  const discGap = (r, name, [x, z, radius]) => {
    const s = Math.sin(r.heading), c = Math.cos(r.heading), dx = x - r.x, dz = z - r.z;
    const width = name === 'lamp base' ? 6 * PIXEL : halfWidth;   // the arms pass above the base
    return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - width), Math.max(0, Math.abs(dx * s + dz * c) - halfDepth)) - radius;
  };
  let tightest = [9, ''], highest = 0;
  for (const haste of [1, 1.5]) for (const a of Object.keys(FACING)) for (const b of Object.keys(FACING)) if (a !== b) {
    const r = new Routine(a);
    r.heading = FACING[a]; r.haste = haste; r.goTo(b);
    for (let i = 0; i < 60 * 60 && !(r.place === b && r.settled === 1); i++) {
      const before = ground(r.x, r.z);
      r.update(1 / 60);
      if (!r.walking) continue;
      const y = ground(r.x, r.z);
      highest = Math.max(highest, y);
      assert.ok(Math.abs(y - before) < 0.05, `jumps ${(y - before).toFixed(3)} at ${r.x.toFixed(2)},${r.z.toFixed(2)}`);
      const note = (distance, name) => { if (distance < tightest[0]) tightest = [distance, `${name} on ${a} to ${b} at ${r.x.toFixed(2)},${r.z.toFixed(2)}`]; };
      for (const [name, solid] of Object.entries(solids)) {
        // The body rides two pixels above the feet, which are nearer the middle.
        for (const [wide, deep, low] of [[halfWidth, halfDepth, y + 2 * PIXEL], [5.1 * PIXEL, 1.95 * PIXEL, y]]) {
          if (low >= solid[5] - 1e-3 || y + 10 * PIXEL <= solid[4]) continue;
          note(gap(r, solid, wide, deep), name);
        }
      }
      if (y < 0.1) for (const [name, disc] of Object.entries(discs)) note(discGap(r, name, disc), name);
    }
    assert.equal(r.place, b, `${a} to ${b}`);
  }
  assert.ok(highest > NOOK.height - 1e-6, 'reaches the nook');
  if (process.env.SHOW) console.log(tightest);
  assert.ok(tightest[0] > 0, `clips the ${tightest[1]} by ${(-tightest[0]).toFixed(3)}`);
});

test('its feet rest on every step, never inside or far above one', () => {
  const rise = NOOK.height / STAIRS.count;
  const step = (z) => { const i = Math.floor((z - STAIRS.z) / STAIRS.tread); return i < 0 ? NOOK.height : i >= STAIRS.count - 1 ? 0 : NOOK.height - rise * (i + 1); };
  for (let z = 0.5; z < 3.4; z += 0.005) {
    const y = ground(3.55, z), under = Math.max(step(z - 0.09), step(z + 0.09));
    assert.ok(y >= under - 0.002 && y <= under + rise + 0.04, `z ${z.toFixed(2)}: feet ${y.toFixed(3)}, step ${under.toFixed(3)}`);
  }
});

test('a visit goes to its spot, acts once, and leaves the usual place alone', () => {
  for (const [name, { at }] of Object.entries(ERRANDS)) {
    for (const spot of at) assert.ok(NODES[spot] && FACING[spot] !== undefined, spot);
    for (const usual of Object.values(PLACE)) {
      const r = new Routine(usual), visit = new Errand(name, r);
      let acted = 0, frames = 0;
      while (!visit.done && frames++ < 60 * 60) { r.goTo(visit.spot); if (visit.update(1 / 60, r)) { acted++; assert.equal(r.place, visit.spot); } r.update(1 / 60); }
      assert.deepEqual([visit.done, acted], [true, 1], `${name} from ${usual}`);
      for (let i = 0; i < 60 * 60; i++) { r.goTo(usual); r.update(1 / 60); }
      assert.deepEqual([r.place, r.settled], [usual, 1]);
    }
  }
});

test('the routine arrives, settles, and copes with a change of plan mid-walk', () => {
  const run = (r, seconds) => { for (let i = 0; i < seconds * 60; i++) r.update(1 / 60); };
  const r = new Routine('desk');
  r.goTo('sofa'); run(r, 25);
  assert.deepEqual([r.place, r.settled, r.walking], ['sofa', 1, false]);
  for (const pause of [0.4, 2, 4.5, 7, 10, 13, 16]) {
    r.goTo('bed'); run(r, pause); r.goTo('desk'); 
    let { x, z } = r;
    for (let i = 0; i < 50 * 60; i++) { r.update(1 / 60); assert.ok(Math.hypot(r.x - x, r.z - z) < 0.02, 'no teleporting'); ({ x, z } = r); }
    assert.deepEqual([r.place, r.settled], ['desk', 1]);
    r.goTo('sofa'); run(r, 25);
  }
});

test('live status is validated, goes stale, and idle depends on the hour', () => {
  const now = Date.parse('2026-01-01T12:00:00Z'), noon = 720;
  const fresh = (rest) => readStatus({ state: 'working', updatedAt: '2026-01-01T11:55:00Z', ...rest }, now, noon);
  assert.deepEqual(fresh({ task: '  Writing tests ' }), { activity: 'working', task: 'Writing tests', stale: false });
  assert.equal(fresh({ task: 'x'.repeat(500) }).task.length, 80);
  assert.deepEqual(fresh({ updatedAt: '2026-01-01T10:00:00Z' }), { activity: 'resting', task: '', stale: true });
  assert.equal(readStatus({ state: 'idle', updatedAt: '2026-01-01T11:55:00Z' }, now, 30).activity, 'sleeping');
  for (const bad of [null, 'working', {}, { state: 'dancing', updatedAt: '2026-01-01T11:55:00Z' }, { state: 'working' }]) assert.ok(readStatus(bad, now, noon).error);
  assert.deepEqual([scheduled(600), scheduled(780), scheduled(1200), scheduled(30)], ['working', 'resting', 'resting', 'sleeping']);
  assert.equal(idleAt(1439), 'sleeping');
});

test('weather codes map to the five kinds the room can show', () => {
  assert.deepEqual([0, 3, 45, 61, 75, 82, 86, 95].map(kindFromCode), ['clear', 'cloudy', 'fog', 'rain', 'snow', 'rain', 'snow', 'rain']);
});
