// npm run status <working|idle|resting|sleeping> ["what it is working on"]
import { renameSync, writeFileSync } from 'node:fs';
import { STATES } from '../src/status.js';

const [state, ...words] = process.argv.slice(2);
if (!STATES.includes(state)) {
  console.error(`Usage: npm run status <${STATES.join('|')}> ["task"]`);
  process.exit(1);
}
const file = new URL('../status.json', import.meta.url), draft = new URL('../status.json.tmp', import.meta.url);
writeFileSync(draft, JSON.stringify({ state, task: words.join(' '), updatedAt: new Date().toISOString() }, null, 2) + '\n');
renameSync(draft, file);
console.log(`Status is now ${state}.`);
