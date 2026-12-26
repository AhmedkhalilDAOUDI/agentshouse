import { Traffic, Walker, updateDoors } from './routine.js';

// What everyone does all day. Each resident has one task at a time. What you ask for comes
// first, then what they arranged together, then their status, then whatever they feel like.
// No rendering here, so whole days can be tested in seconds.

// Seconds something takes once in position, and the point in that time when the thing responds.
const DOES = {
  work: [8], read: [9], nap: [10], sit: [14], train: [22], use: [8], room: [16],
  lamp: [1.5, 0.5], dimmer: [1.5, 0.5], record: [4.6, 0.84],
};
export const GATHER = {
  meeting: { label: 'Hold a meeting', zone: 'meeting', lasts: 45, says: 'In a meeting', short: 'Meeting' },
  coffee: { label: 'Have coffee', zone: 'kitchen', lasts: 32, says: 'Having coffee together', short: 'Coffee' },
  talk: { label: 'Chat in the lounge', zone: 'lounge', lasts: 36, says: 'Chatting in the lounge', short: 'Chatting' },
  gym: { label: 'Train together', zone: 'gym', lasts: 40, says: 'Training together', short: 'Training', seats: /./ },
  fire: { label: 'Sit by the fire', zone: 'garden', lasts: 40, says: 'Sitting round the fire', short: 'By the fire', seats: /fire/ },
  music: { label: 'Listen to a record', zone: 'claude', lasts: 34, says: 'Listening to a record', short: 'Music' },
};
const PATIENCE = 70;      // seconds before those who made it start without the rest
const between = (random, a, b) => a + random() * (b - a);

export class House {
  // `statusOf(id)` says what someone should be doing: { activity, strict }. Strict means a
  // real status or your own choice, so no wandering off. `busy(resident)` can hold a task open.
  constructor(plan, { statusOf, random = Math.random, acted = () => {}, busy = () => false }) {
    Object.assign(this, { plan, statusOf, random, acted, busy, time: 0, gatherings: [], doors: plan.doors.map((door) => ({ ...door })) });
    this.traffic = new Traffic(plan, this.doors);
    this.lamps = Object.fromEntries(Object.values(plan.zones).map(({ id, design }) => [id, Object.fromEntries(Object.keys(design.lamps).map((name) => [name, true]))]));
    this.residents = plan.roster.map((who) => ({ id: who.id, who, task: null, hello: 0, met: {}, pause: 0, cue: null }));
    for (const resident of this.residents) {
      this.choose(resident);
      resident.task.lasts *= between(random, 0.15, 0.8);   // so they don’t all get up at once
      resident.walker = new Walker(plan, resident.task.spot);
    }
    this.traffic.walkers = this.residents.map((resident) => resident.walker);
    this.nextMeeting = between(random, 120, 300);
  }

  get(id) { return this.residents.find((resident) => resident.id === id); }
  spotsIn(zone) { return Object.keys(this.plan.spots).filter((id) => this.plan.spots[id].zone === zone); }
  // Somebody is there, on the way there, or has not quite left.
  taken(spot, except) { return this.residents.some((r) => r !== except && (r.task?.spot === spot || r.walker?.place === spot || r.walker?.goal === spot)); }
  settledIn({ walker, task }) { return !walker.walking && walker.place === task.spot && walker.settled === 1; }
  asleep(resident) { return resident.walker.place === `${resident.id}:bed` && resident.walker.settled > 0.5; }
  near(resident, spots) {
    const { x, z } = resident.walker, { nodes, spots: all } = this.plan, far = (id) => Math.hypot(nodes[all[id].node].x - x, nodes[all[id].node].z - z);
    return spots.toSorted((a, b) => far(a) - far(b));
  }

  /* Choosing what to do */
  give(resident, spot, rest) {
    const previous = resident.task?.gathering;
    if (previous && previous !== rest.gathering) this.leave(resident);
    resident.task = { spot, t: 0, lasts: Infinity, acted: false, by: 'self', ...rest };
    return resident.task;
  }
  choose(resident) {
    const { id, who } = resident, { activity, strict } = this.statusOf(id), { random } = this, own = (name) => `${id}:${name}`;
    const usual = (name, lasts) => this.give(resident, own(name), { lasts: strict ? Infinity : lasts, activity, strict });
    if (activity === 'sleeping') return usual('bed', Infinity);
    if (strict) return usual(activity === 'working' ? 'desk' : 'rest', Infinity);
    // Back to work after every break, and a real rest between outings.
    if (activity === 'working' && resident.last !== 'desk') { resident.last = 'desk'; return usual('desk', between(random, 45, 120)); }
    const likes = Object.entries(who.likes).filter(([name]) => name !== resident.last && (name !== 'extra' || this.plan.spots[own('extra')]));
    let pick = random() * likes.reduce((sum, [, weight]) => sum + weight, 0);
    const [name] = likes.find(([, weight]) => (pick -= weight) < 0) ?? ['rest'];
    resident.last = name;
    if (resident.walker) {   // once everyone has moved in
      const others = this.residents.filter((r) => r !== resident && this.free(r) && (r.task.activity === 'resting' || random() < 0.35));
      const friend = others[(random() * others.length) | 0];
      if (friend && name === 'visit' && this.visit(resident, friend)) return resident.task;
      const kind = { garden: 'fire' }[name] ?? name;
      if (friend && (['coffee', 'talk', 'gym', 'fire'].includes(kind) || (name === 'music' && this.plan.spots[own('record')]))) {
        const company = [friend, ...others.filter((r) => r !== friend && random() < 0.4)].slice(0, 3);
        if (this.gather(kind, [resident, ...company])) return resident.task;
      }
      const alone = { coffee: 'kitchen', garden: 'garden', talk: 'lounge', gym: 'gym' }[name];
      const spots = alone ? this.spotsIn(alone).filter((spot) => !/lamp|fridge/.test(spot) && !this.taken(spot, resident)) : [];
      if (spots.length) return this.give(resident, spots[(random() * spots.length) | 0], { lasts: between(random, 18, 40), activity });
    }
    if (name === 'extra') return usual('extra', between(random, 14, 28));
    return usual('rest', between(random, 35, 80));
  }
  // Awake, on its own time and not already with someone.
  free(resident) { const { task } = resident; return task?.by === 'self' && !task.strict && !task.gathering && task.activity !== 'sleeping' && this.statusOf(resident.id).activity !== 'sleeping' && !this.asleep(resident); }

  /* What you can ask for */
  release(resident) { if (resident.task?.gathering) this.leave(resident); resident.task = null; this.choose(resident); }
  goTo(resident, zone) {
    if (zone === resident.id) return this.give(resident, `${zone}:rest`, { by: 'you', lasts: DOES.room[0], does: 'room' });
    const { owner } = this.plan.zones[zone], open = this.spotsIn(zone).filter((spot) => (owner ? this.plan.spots[spot].open : !/lamp|fridge/.test(spot)) && !this.taken(spot, resident));
    if (!open.length) return null;
    return this.give(resident, open[0], { by: 'you', lasts: DOES.room[0], does: 'room' });
  }
  // Who a thing is for: its owner, or whoever you have picked, or whoever is nearest.
  use(thingId, picked = null) {
    const { spot, does, zone, lamp } = this.plan.things[thingId], { owner } = this.plan.zones[zone], { open } = this.plan.spots[spot];
    let who = owner && !open ? this.get(owner) : picked && picked.id !== owner ? picked : null, at = spot;
    if (!who) {
      const others = this.residents.filter((r) => r.id !== owner && r.task.by !== 'you');
      who = others.toSorted((a, b) => this.asleep(a) - this.asleep(b) || Math.hypot(a.walker.x - this.plan.nodes[this.plan.spots[spot].node].x, a.walker.z - this.plan.nodes[this.plan.spots[spot].node].z) - Math.hypot(b.walker.x - this.plan.nodes[this.plan.spots[spot].node].x, b.walker.z - this.plan.nodes[this.plan.spots[spot].node].z))[0];
    }
    if (!who) return null;
    if (this.taken(at, who)) {   // another seat of the same kind will do
      if (does !== 'sit') return null;
      at = this.spotsIn(zone).find((id) => (owner ? this.plan.spots[id].open : /seat/.test(id)) && !this.taken(id, who));
      if (!at) return null;
    }
    if (who.task.by === 'you' && who.task.thing === thingId) return who;
    const [lasts, acts] = DOES[does];
    this.give(who, at, { by: 'you', lasts, acts, does, lamp, thing: thingId });
    return who;
  }

  /* Doing things together */
  // Where people sit, or stand and train, when they get together.
  seatsFor(kind) {
    if (kind !== 'music') return this.spotsIn(GATHER[kind].zone).filter((spot) => (GATHER[kind].seats ?? /seat|machine/).test(spot));
    const host = this.residents.find(({ id }) => this.plan.spots[`${id}:record`]);
    return host ? ['record', 'guest', 'guest2', 'guest3'].map((name) => `${host.id}:${name}`) : [];
  }
  gather(kind, members, by = 'self') {
    const { zone, lasts } = GATHER[kind], all = [...members], seats = this.seatsFor(kind);
    if (kind === 'music') {
      const host = this.residents.find(({ id }) => this.plan.spots[`${id}:record`]);
      if (!host) return null;
      if (!all.includes(host)) { if (by === 'self' && !this.free(host)) return null; all.unshift(host); }
      all.sort((a, b) => (b === host) - (a === host));
    }
    if (kind === 'coffee') seats.sort((a, b) => /machine/.test(b) - /machine/.test(a));
    const going = new Set(all), empty = seats.filter((spot) => !this.residents.some((r) => !going.has(r) && (r.task?.spot === spot || r.walker.place === spot || r.walker.goal === spot)));
    if (all.length < 2 || empty.length < all.length) return null;
    const gathering = { kind, by, zone, lasts, members: [], t: 0, waited: 0, phase: 'gathering', speaker: null, turn: 0 };
    const chosen = new Map();
    // Anyone already sitting there keeps the seat, so nobody waits for a place that is not free yet.
    for (const r of all) if (empty.includes(r.walker.place) && !(kind === 'music' && chosen.size === 0 && r.walker.place !== seats[0])) chosen.set(r, r.walker.place);
    for (const r of all) if (!chosen.has(r)) {
      const left = empty.filter((spot) => ![...chosen.values()].includes(spot) && !all.some((o) => o !== r && o.walker.place === spot));
      const machines = left.filter((id) => kind === 'gym' && !/seat/.test(id)), spot = kind === 'music' || kind === 'coffee' ? left[0] : this.near(r, machines.length ? machines : left)[0];
      if (!spot) return null;
      chosen.set(r, spot);
    }
    this.gatherings.push(gathering);
    for (const [r, spot] of chosen) {
      this.give(r, spot, { by: by === 'you' ? 'you' : 'group', gathering, activity: this.statusOf(r.id).activity, ...(this.plan.spots[spot].act === 'record' ? { lasts: DOES.record[0], acts: DOES.record[1], does: 'record' } : {}) });
      gathering.members.push(r);
    }
    return gathering;
  }
  visit(guest, host, by = 'self') {
    const spot = `${host.id}:guest`;
    if (guest === host || !this.plan.spots[spot] || this.taken(spot, guest)) return null;
    const { place } = host.walker, home = [`${host.id}:desk`, `${host.id}:rest`], stay = home.includes(place) && host.walker.goal === place ? place : home[1];
    const gathering = { kind: 'visit', by, zone: host.id, lasts: 24, members: [], t: 0, waited: 0, phase: 'gathering', speaker: null, turn: 0, host };
    this.gatherings.push(gathering);
    for (const [r, at] of [[guest, spot], [host, stay]]) { this.give(r, at, { by: by === 'you' ? 'you' : 'group', gathering, activity: this.statusOf(r.id).activity }); gathering.members.push(r); }
    return gathering;
  }
  leave(resident) {
    const { gathering } = resident.task;
    gathering.members = gathering.members.filter((r) => r !== resident);
    resident.task.gathering = null;
    if (gathering.members.length < 2) this.end(gathering);
  }
  end(gathering) {
    this.gatherings = this.gatherings.filter((g) => g !== gathering);
    gathering.phase = 'over';
    for (const r of gathering.members.splice(0)) if (r.task?.gathering === gathering) { r.task.gathering = null; r.task.over = true; }
  }

  /* One step of the day */
  update(dt, { still = false } = {}) {
    this.time += dt; this.traffic.time += dt;
    for (const resident of this.residents) {
      const { task, walker } = resident, { activity, strict } = this.statusOf(resident.id);
      if (!task || (task.over && !this.busy(resident)) || (task.by === 'self' && (task.activity !== activity || Boolean(task.strict) !== Boolean(strict)))
        || (task.by === 'group' && (strict || activity === 'sleeping'))) this.release(resident);
      const { spot, by } = resident.task;
      walker.haste = by === 'you' ? 1.5 : by === 'group' ? 1.15 : 1;
      resident.hello = Math.max(0, resident.hello - dt); resident.pause = Math.max(0, resident.pause - dt);
      if (still && walker.goal !== spot && !this.residents.some((r) => r !== resident && r.walker.place === spot)) walker.put(spot);
      walker.goTo(spot);
      if (resident.pause && walker.walking) walker.speed = 0; else walker.update(dt, this.traffic);
    }
    updateDoors(this.doors, this.traffic.walkers, dt);
    for (const resident of this.residents) {
      const { task } = resident;
      if (!this.settledIn(resident)) continue;
      if (task.lasts !== Infinity) task.t = Math.min(1, task.t + dt / task.lasts);
      if (task.acts && !task.acted && task.t >= task.acts) {
        task.acted = true;
        if (task.lamp) { const lamps = this.lamps[this.plan.things[task.thing].zone]; lamps[task.lamp] = !lamps[task.lamp]; }
        this.acted(resident, task);
      }
      if (task.t === 1 && !task.gathering) task.over = true;
    }
    for (const gathering of [...this.gatherings]) this.together(gathering, dt);
    this.greetings();
    if ((this.nextMeeting -= dt) < 0) {   // now and then those at work get round the table
      this.nextMeeting = between(this.random, 260, 480);
      const team = this.residents.filter((r) => this.free(r) && r.task.activity === 'working');
      if (team.length > 1) this.gather('meeting', team);
    }
  }
  together(gathering, dt) {
    const here = gathering.members.filter((r) => this.settledIn(r));
    if (gathering.phase === 'gathering') {
      gathering.waited += dt;
      if (here.length === gathering.members.length || (gathering.waited > PATIENCE && here.length > 1)) gathering.phase = 'together';
      else if (gathering.waited > PATIENCE * 3) this.end(gathering);
    } else {
      gathering.t += dt / gathering.lasts;
      // They take turns: somebody talks for a few seconds, then somebody else.
      if ((gathering.turn -= dt) < 0) {
        const next = here.filter((r) => r !== gathering.speaker);
        gathering.speaker = next[(this.random() * next.length) | 0] ?? null;
        gathering.turn = between(this.random, 2.2, 4.6);
      }
      if (gathering.t >= 1) this.end(gathering);
    }
  }
  greetings() {
    for (const [i, a] of this.residents.entries()) for (const b of this.residents.slice(i + 1)) {
      const p = a.walker, q = b.walker;
      if (!(p.walking || q.walking) || Math.hypot(p.x - q.x, p.z - q.z) > 1.5 || p.zone !== q.zone || this.asleep(a) || this.asleep(b)) continue;
      if (this.time - (a.met[b.id] ?? -Infinity) < 80) continue;
      a.met[b.id] = b.met[a.id] = this.time;
      for (const [one, other] of [[a, b], [b, a]]) { one.hello = 1.7; one.towards = other; if (p.zone === null) one.pause = 1.1; }
    }
  }

  /* In words */
  going({ walker, task }) { return walker.walking || walker.place !== task.spot || walker.settled < 0.8; }
  whereabouts({ walker }) { return walker.zone ? this.plan.zones[walker.zone].name : 'Hall'; }
  says(resident) {
    const { task } = resident, { gathering } = task, spot = this.plan.spots[task.spot];
    if (this.going(resident)) return spot.says[0];
    if (gathering?.phase === 'gathering') return gathering.kind === 'visit' ? 'Expecting a visitor' : 'Waiting for the others';
    if (gathering?.kind === 'visit') return `Chatting with ${gathering.members.find((r) => r !== resident)?.who.name}`;
    if (gathering) return GATHER[gathering.kind].says;
    if (spot.act === 'meet') return 'Sitting in the meeting room';
    return task.does === 'nap' ? 'Having a nap' : spot.says[1];
  }
  short(resident) {
    const { task } = resident, { gathering } = task, { zone, pose, act } = this.plan.spots[task.spot];
    if (this.going(resident)) return 'Walking';
    if (gathering) return gathering.phase === 'gathering' ? 'Waiting' : GATHER[gathering.kind]?.short ?? 'Chatting';
    if (pose === 'lie') return task.does === 'nap' ? 'Napping' : 'Asleep';
    if (zone === 'garden') return 'Outside';
    if (zone === 'kitchen') return act === 'fridge' ? 'Snacking' : 'Coffee';
    if (zone === 'gym') return act ? 'Training' : 'Resting';
    if (/:desk$/.test(task.spot)) return 'Working';
    return /:extra$/.test(task.spot) ? 'Busy' : 'Resting';
  }
}
