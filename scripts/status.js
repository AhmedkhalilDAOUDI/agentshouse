// npm run status [resident] <working|idle|resting|sleeping>
import { ROSTER } from '../src/roster.js';
import { STATES, publicStatus } from '../src/status.js';
import { read, write } from './local.js';

const ids = ROSTER.map(({ id }) => id), words = process.argv.slice(2);
const id = ids.includes(words[0]) ? words.shift() : ids[0], [state] = words;
if (!STATES.includes(state) || words.length > 1) {
  console.error(`Usage: npm run status [${ids.join('|')}] <${STATES.join('|')}>`);
  process.exit(1);
}
const { agents } = publicStatus(read('status.json'), ids);
write('status.json', { agents: { ...agents, [id]: { state, updatedAt: new Date().toISOString() } } });
console.log(`${ROSTER.find((who) => who.id === id).name} is now ${state}.`);
