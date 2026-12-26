import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../src/roster.js';
import { makePlan, route } from '../src/plan.js';
import { WALL } from '../src/size.js';
import { soak } from './helpers.js';

test('with Reduce Motion they are simply there, one to a place', () => {
  const seen = soak(ROSTER, 9, 1800, { calm: true });
  assert.ok(seen.gatherings.size >= 4);
});

test('an eighth and ninth resident only need a line in the roster', () => {
  const more = [...ROSTER, { ...ROSTER[1], id: 'ada', name: 'Ada', room: 'Ada’s workshop' }, { ...ROSTER[2], id: 'lin', name: 'Lin', room: 'Lin’s laboratory' }];
  const plan = makePlan(more);
  assert.ok(plan.width > 26 && plan.zones.ada && plan.zones.lin);
  for (const a of Object.values(plan.spots)) assert.ok(route(plan, 'ada:bench', a.node) && route(plan, a.node, 'lin:easel'));
  for (const seed of [1, 2]) soak(more, seed, 2400);
});

test('the house fills one plain rectangle, however many live in it', () => {
  const north = { ...ROSTER[1], id: 'ada' }, west = { ...ROSTER[3], id: 'lin' };
  for (const roster of [ROSTER, [...ROSTER, north], [...ROSTER, west], [...ROSTER, north, west]]) {
    const { outline, width, depth, zones } = makePlan(roster), hall = [4.8, width, 4.8, 6.95], arm = [4.8, 6.62, 4.8, depth], lounge = [6.5, 12.2, 6.95, 11.98];
    assert.deepEqual(outline, [[0, 0], [width, 0], [width, depth], [0, depth]]);
    const floors = [hall, arm, lounge, ...Object.values(zones).map((zone) => zone.box)], bare = [];
    for (let x = 0.05; x < width; x += 0.1) for (let z = 0.05; z < depth; z += 0.1) if (!floors.some(([x0, x1, z0, z1]) => x > x0 - WALL && x < x1 + WALL && z > z0 - WALL && z < z1 + WALL)) bare.push([x.toFixed(1), z.toFixed(1)]);
    assert.deepEqual(bare, []);
  }
});
