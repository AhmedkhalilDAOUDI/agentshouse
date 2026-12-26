// npm run event <resident> <plan|execute|evaluate|revise|complete> [run] [round] [score 0–1]
import { ROSTER } from '../src/roster.js';
import { PHASES, publicEvents } from '../src/workflow.js';
import { read, write } from './local.js';

const ids = ROSTER.map(({ id }) => id), [resident, phase, run = 'run-1', round = '1', score] = process.argv.slice(2);
const [event] = publicEvents([{ resident, phase, run, round: +round, ...(score === undefined ? {} : { score: +score }), at: Date.now() }], ids);
if (!event || (score !== undefined && event.score === undefined)) {
  console.error(`Usage: npm run event <${ids.join('|')}> <${PHASES.join('|')}> [run] [round] [score 0–1]`);
  process.exit(1);
}
const { at, ...rest } = event, before = publicEvents(read('events.json'), ids).map((e) => ({ ...e, at: new Date(e.at).toISOString() }));
write('events.json', { events: [...before, { ...rest, at: new Date(at).toISOString() }] });
console.log(`${ROSTER.find((who) => who.id === resident).name}: ${phase}, round ${round}${score === undefined ? '' : `, score ${score}`}.`);
