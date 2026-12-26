import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../src/roster.js';
import { makePlan, route } from '../src/plan.js';
import { DT, make } from './helpers.js';

test('every place can be reached from every other, without cutting through somebody’s room', () => {
  const plan = makePlan(), nodes = [...new Set(Object.values(plan.spots).map((s) => s.node))];
  for (const a of nodes) for (const b of nodes) {
    const path = route(plan, a, b);
    assert.ok(path, `${a} to ${b}`);
    const allowed = [null, plan.nodes[a].zone, plan.nodes[b].zone];
    for (const id of path) assert.ok(allowed.includes(plan.nodes[id].zone), `${a} to ${b} goes through ${id}`);
  }
});

test('what you ask for wins, happens once, and then they go back to their day', () => {
  const acted = [], house = make(ROSTER, { statusOf: () => ({ activity: 'working', strict: true }), acted: (r, task) => acted.push([r.id, task.does]) }), run = (seconds) => { for (let i = 0; i < seconds / DT; i++) house.update(DT); };
  run(5);
  assert.equal(house.use('claude:floorLamp').id, 'claude');
  run(60);
  assert.deepEqual([house.lamps.claude.floor, acted.length], [false, 1]);
  assert.notEqual(house.get('claude').task.by, 'you');
  assert.equal(house.use('codex:bench', house.get('julia')).id, 'codex', 'a workbench is for its owner');
  assert.equal(house.use('codex:guest', house.get('julia')).id, 'julia', 'a guest seat is for a guest');
  assert.equal(house.use('kitchen:machine', house.get('gemini')).id, 'gemini');
  assert.equal(house.use('kitchen:machine', house.get('claude')), null, 'one at a time');
  const meeting = house.gather('meeting', house.residents, 'you');
  for (let i = 0; i < 120 && meeting.phase === 'gathering'; i++) run(1);
  assert.equal(meeting.phase, 'together'); assert.ok(house.residents.every((r) => house.says(r) === 'In a meeting' && r.walker.zone === 'meeting'));
  assert.ok(house.goTo(house.get('codex'), 'garden')); run(1);
  assert.equal(meeting.members.length, ROSTER.length - 1, 'the others carry on');
  run(120);
  assert.equal(meeting.phase, 'over');
});
