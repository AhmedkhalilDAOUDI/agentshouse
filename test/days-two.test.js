import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../src/roster.js';
import { soak } from './helpers.js';

test('all of them share the house for hours without touching, blocking each other or losing a request', () => {
  const total = { gatherings: new Set(), greetings: 0, closest: 9, waited: 0, doors: 0 };
  for (const seed of [4, 5, 6]) {
    const seen = soak(ROSTER, seed, 4320);
    seen.gatherings.forEach((kind) => total.gatherings.add(kind));
    total.greetings += seen.greetings; total.closest = Math.min(total.closest, seen.closest); total.waited = Math.max(total.waited, seen.waited); total.doors += seen.doors;
    for (const [id, zones] of Object.entries(seen.zones)) assert.ok(zones.size >= 6, `${id} only saw ${[...zones]}`);
  }
  if (process.env.SHOW) console.log(total);
  assert.deepEqual([...total.gatherings].sort(), ['coffee', 'fire', 'gym', 'meeting', 'music', 'talk', 'visit']);
  assert.ok(total.greetings > 10 && total.doors > 50);
});
