import test from 'node:test';
import assert from 'node:assert/strict';
import { daylight, WEATHER } from '../src/daylight.js';
import { ROSTER } from '../src/roster.js';
import { NOOK, STAIRS, ground } from '../src/size.js';
import { publicStatus, readStatus, scheduled } from '../src/status.js';
import { LABELS, PHASES, publicEvents, Simulation, summarise } from '../src/workflow.js';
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

test('its feet rest on every step, never inside or far above one', () => {
  const rise = NOOK.height / STAIRS.count;
  const step = (z) => { const i = Math.floor((z - STAIRS.z) / STAIRS.tread); return i < 0 ? NOOK.height : i >= STAIRS.count - 1 ? 0 : NOOK.height - rise * (i + 1); };
  for (let z = 0.5; z < 3.4; z += 0.005) {
    const y = ground(3.55, z), under = Math.max(step(z - 0.09), step(z + 0.09));
    assert.ok(y >= under - 0.002 && y <= under + rise + 0.04, `z ${z.toFixed(2)}: feet ${y.toFixed(3)}, step ${under.toFixed(3)}`);
  }
});

test('weather codes map to the five kinds the room can show', () => {
  assert.deepEqual([0, 3, 45, 61, 75, 82, 86, 95].map(kindFromCode), ['clear', 'cloudy', 'fog', 'rain', 'snow', 'rain', 'snow', 'rain']);
});

const ids = ROSTER.map(({ id }) => id), { hours } = ROSTER[0];
test('live status keeps a state and a time per resident, and drops everything else', () => {
  const updatedAt = '2026-01-01T11:55:00.000Z';
  const file = { agents: { codex: { state: 'working', updatedAt, task: 'a secret', user: 'someone' }, julia: { state: 'dancing', updatedAt }, gemini: { state: 'idle' }, claude: null, stranger: { state: 'idle', updatedAt }, __proto__: { state: 'idle', updatedAt } } };
  assert.deepEqual(publicStatus(file, ids), { agents: { codex: { state: 'working', updatedAt } } });
  assert.deepEqual(publicStatus({ state: 'resting', task: 'a secret', updatedAt }, ids), { agents: { claude: { state: 'resting', updatedAt } } }, 'the older shape means the first resident');
  for (const bad of [null, 7, 'working', {}, { agents: 'x' }, { agents: [] }, { state: 'working' }]) assert.deepEqual(publicStatus(bad, ids), { agents: {} });
});

test('live status goes stale, and idle depends on the hour', () => {
  const now = Date.parse('2026-01-01T12:00:00Z'), at = (updatedAt, state = 'working') => ({ state, updatedAt });
  assert.deepEqual(readStatus(at('2026-01-01T11:55:00Z'), now, hours, 720), { activity: 'working', stale: false });
  assert.deepEqual(readStatus(at('2026-01-01T10:00:00Z'), now, hours, 720), { activity: 'resting', stale: true });
  assert.equal(readStatus(at('2026-01-01T11:55:00Z', 'idle'), now, hours, 30).activity, 'sleeping');
  assert.equal(readStatus(undefined, now, hours, 720), null);
  assert.deepEqual([600, 780, 1200, 30].map((m) => scheduled(hours, m)), ['working', 'resting', 'resting', 'sleeping']);
});

test('workflow events keep only their own fields', () => {
  const at = '2026-01-01T12:00:00Z', good = { resident: 'codex', run: 'r1', phase: 'evaluate', round: 2, score: 0.7, at };
  const bad = [null, 3, {}, { ...good, resident: 'x' }, { ...good, phase: 'delete' }, { ...good, run: '<b>' }, { ...good, round: 0 }, { ...good, at: 'soon' }];
  assert.deepEqual(publicEvents({ events: [...bad, { ...good, prompt: 'a secret', output: 'more' }, { ...good, score: 9 }] }, ids), [{ ...good, at: Date.parse(at) }, { resident: 'codex', run: 'r1', phase: 'evaluate', round: 2, at: Date.parse(at) }]);
  for (const odd of [null, 'x', {}, { events: 4 }]) assert.deepEqual(publicEvents(odd, ids), []);
  assert.equal(publicEvents(Array(5000).fill(good), ids).length, 300);
  assert.equal(LABELS.length, PHASES.length);
});

test('simulated runs go round in order, only while their resident works, and end good enough or after four rounds', () => {
  const next = { plan: ['execute'], execute: ['evaluate'], evaluate: ['revise', 'complete'], revise: ['evaluate'], complete: ['plan'] };
  const sim = new Simulation(ids), seen = Object.fromEntries(ids.map((id) => [id, []]));
  const say = sim.say.bind(sim); sim.say = (id, run, now, score) => { seen[id].push({ ...run, score }); say(id, run, now, score); };
  for (let t = 0; t < 20000; t++) sim.update(0.5, t * 500, (id) => id !== 'julia');
  assert.equal(seen.julia.length, 0);
  for (const id of ['claude', 'codex', 'gemini']) {
    assert.ok(seen[id].length > 100);
    seen[id].forEach((e, i, all) => { if (i) { assert.ok(next[all[i - 1].phase].includes(e.phase), `${all[i - 1].phase} to ${e.phase}`); assert.equal(e.score !== undefined, all[i - 1].phase === 'evaluate'); if (e.phase === 'complete') assert.ok(e.score >= 0.8 || e.round === 4); } });
  }
  assert.deepEqual(publicEvents(sim.events, ids), sim.events, 'same shape as real ones');
  const { latest, finished, first, last } = summarise(sim.events);
  assert.ok(finished > 5 && last > first && !latest.julia && latest.codex.run === sim.runs.codex.run);
});

test('a summary keeps the scores of every round in order', () => {
  const event = (phase, round, score, at) => ({ resident: 'claude', run: 'a', phase, round, ...(score ? { score } : {}), at });
  const { latest, first, last } = summarise([event('plan', 1, 0, 1), event('execute', 1, 0, 2), event('evaluate', 1, 0, 3), event('revise', 2, 0.5, 4), event('evaluate', 2, 0, 5), event('complete', 2, 0.9, 6)]);
  assert.deepEqual([latest.claude.scores, latest.claude.round, first, last], [[0.5, 0.9], 2, 0.5, 0.9]);
});
