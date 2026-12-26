// How work goes round: plan, execute, evaluate, then revise until it is good enough, then complete.
// The view only ever reads events and never starts, changes or scores anything itself:
//   { resident, run, phase, round, score, at }   score: 0 to 1, from an evaluation; at: a time
// Simulated by default. Real ones can come from /events.json, served from this project.
export const PHASES = ['plan', 'execute', 'evaluate', 'revise', 'complete'];
export const LABELS = ['Plan', 'Execute', 'Evaluate', 'Revise', 'Complete'];
const KEEP = 300;

// Takes only the fields above, and only if they make sense. Names, prompts, results or anything
// else in the file never reach the page.
export function publicEvents(payload, ids) {
  const list = Array.isArray(payload) ? payload : Array.isArray(payload?.events) ? payload.events : [];
  return list.slice(-KEEP).flatMap((event) => {
    const { resident, run, phase, round = 1, score, at } = event ?? {}, time = typeof at === 'number' ? at : Date.parse(at);
    if (!ids.includes(resident) || !PHASES.includes(phase) || !/^[\w-]{1,24}$/.test(run) || !Number.isInteger(round) || round < 1 || round > 99 || !Number.isFinite(time)) return [];
    return [{ resident, run: String(run), phase, round, ...(typeof score === 'number' && score >= 0 && score <= 1 ? { score } : {}), at: time }];
  }).sort((a, b) => a.at - b.at);
}

// Where everybody’s latest run stands, and whether going round again has helped.
export function summarise(events) {
  const runs = new Map();
  for (const { resident, run, phase, round, score, at } of events) {
    const key = `${resident} ${run}`, known = runs.get(key) ?? { resident, run, scores: [] };
    runs.delete(key); runs.set(key, Object.assign(known, { phase, round, at }));   // the latest moves to the end
    if (score !== undefined) known.scores[phase === 'revise' ? Math.max(0, round - 2) : round - 1] = score;
  }
  const latest = {}, mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  for (const run of runs.values()) { run.scores = run.scores.filter((score) => score !== undefined); latest[run.resident] = run; }
  const finished = [...runs.values()].filter((run) => run.phase === 'complete'), scored = finished.filter((run) => run.scores.length);
  return { latest, finished: finished.length, first: mean(scored.map((run) => run.scores[0])), last: mean(scored.map((run) => run.scores.at(-1))) };
}

// Makes up plausible runs for whoever is at work, in the same shape as real events.
export class Simulation {
  constructor(ids, random = Math.random) { Object.assign(this, { random, events: [], count: 0, runs: Object.fromEntries(ids.map((id) => [id, null])) }); }
  say(resident, { run, phase, round }, now, score) { this.events.push({ resident, run, phase, round, ...(score === undefined ? {} : { score }), at: now }); if (this.events.length > KEEP) this.events.shift(); }
  // `working(id)`: a run only moves on while its resident is at work.
  update(dt, now, working) {
    for (const id of Object.keys(this.runs)) {
      if (!working(id)) continue;
      let run = this.runs[id];
      if (run && (run.left -= dt) > 0) continue;
      const long = { plan: 7, execute: 15, evaluate: 6, revise: 8, complete: 9 };
      let score;
      if (!run || run.phase === 'complete') run = this.runs[id] = { run: `sim-${++this.count}`, phase: 'plan', round: 1, quality: 0.45 + this.random() * 0.3 };
      else if (run.phase === 'plan' || run.phase === 'revise') run.phase = run.phase === 'plan' ? 'execute' : 'evaluate';
      else if (run.phase === 'execute') run.phase = 'evaluate';
      else {   // evaluated: good enough, or once more
        score = Math.round(run.quality * 100) / 100;
        if (score >= 0.8 || run.round === 4) run.phase = 'complete';
        else { run.phase = 'revise'; run.round++; run.quality = Math.min(0.97, run.quality + 0.05 + this.random() * 0.2); }
      }
      run.left = long[run.phase] * (0.7 + this.random() * 0.6);
      this.say(id, run, now, score);
    }
  }
}
