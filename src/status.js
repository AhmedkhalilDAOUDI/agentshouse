// Task status comes from one of two sources with the same shape:
//   { state, task?, updatedAt }
// Simulated: a daily schedule or a button. Live: /status.json, served from this project.
export const STATES = ['working', 'idle', 'resting', 'sleeping'];
const STALE_AFTER = 30 * 60 * 1000;

const between = (minutes, from, to) => minutes >= from * 60 && minutes < to * 60;

export function scheduled(minutes) {
  if (between(minutes, 9, 12.5) || between(minutes, 13.5, 18)) return 'working';
  return idleAt(minutes);
}

// Nothing to do means the sofa by day and bed at night.
export const idleAt = (minutes) => (between(minutes, 7, 23) ? 'resting' : 'sleeping');

export function readStatus(payload, now, minutes) {
  const time = Date.parse(payload?.updatedAt);
  if (!STATES.includes(payload?.state) || Number.isNaN(time)) return { error: 'The status file isn’t in the expected format.' };
  const task = typeof payload.task === 'string' ? payload.task.trim().slice(0, 80) : '';
  // A task that never reported back should not keep it at the desk forever.
  if (payload.state === 'working' && now - time > STALE_AFTER) return { activity: idleAt(minutes), task: '', stale: true };
  return { activity: payload.state === 'idle' ? idleAt(minutes) : payload.state, task, stale: false };
}

export async function fetchStatus() {
  const response = await fetch('/status.json', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (response.status === 404) throw new Error('No status yet. Run “npm run status working” in the project folder.');
  if (!response.ok) throw new Error('The room’s server couldn’t read the status file.');
  return response.json();
}
