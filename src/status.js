// What a resident should be doing comes from one of two sources with the same shape:
//   { state, updatedAt }
// Simulated: a daily schedule or a button. Live: /status.json, served from this project.
//   { "agents": { "codex": { "state": "working", "updatedAt": "…" } } }
// A file with just one state and time, as before, means the first resident on the roster.
export const STATES = ['working', 'idle', 'resting', 'sleeping'];
const STALE_AFTER = 30 * 60 * 1000;

const within = (hour, from, to) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

// The simulated day of one resident. `hours` is from the roster: { work: [[from, to]…], sleep: [from, to] }.
export function scheduled(hours, minutes) {
  return hours.work.some(([from, to]) => within(minutes / 60, from, to)) ? 'working' : idleAt(hours, minutes);
}
// Nothing to do means time off by day and bed at night.
export const idleAt = (hours, minutes) => (within(minutes / 60, ...hours.sleep) ? 'sleeping' : 'resting');

// Only a state and a time ever leave the file, for residents who live here. Anything else in it,
// such as what a task is about, is dropped: once by the server and again by the page.
export function publicStatus(payload, ids) {
  const entries = payload?.agents && typeof payload.agents === 'object' ? payload.agents : payload?.state ? { [ids[0]]: payload } : {};
  const agents = {};
  for (const id of ids) {
    const { state, updatedAt } = Object.hasOwn(entries, id) ? entries[id] ?? {} : {};
    if (STATES.includes(state) && typeof updatedAt === 'string' && !Number.isNaN(Date.parse(updatedAt))) agents[id] = { state, updatedAt: new Date(updatedAt).toISOString() };
  }
  return { agents };
}

// One resident’s live status, or null when there is none to follow.
export function readStatus(entry, now, hours, minutes) {
  if (!entry) return null;
  // Work that never reported back should not keep anyone at the desk forever.
  if (entry.state === 'working' && now - Date.parse(entry.updatedAt) > STALE_AFTER) return { activity: idleAt(hours, minutes), stale: true };
  return { activity: entry.state === 'idle' ? idleAt(hours, minutes) : entry.state, stale: false };
}

// Reads one of this project’s own files through its server. `hint` says how to make one.
export async function fetchLocal(path, hint) {
  let response;
  try { response = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(5000) }); } catch { throw new Error('Can’t reach the house’s server. Check that it’s still running.'); }
  if (response.status === 404) throw new Error(hint);
  if (!response.ok) throw new Error(`The house’s server couldn’t read ${path.slice(1)}.`);
  try { return await response.json(); } catch { throw new Error(`${path.slice(1)} isn’t valid JSON.`); }
}
