import { createScene } from './scene.js';
import { createCharacter } from './character.js';
import { createPrecipitation } from './precipitation.js';
import { createDeck } from './deck.js';
import { createPicker } from './picker.js';
import { daylight, WEATHER } from './daylight.js';
import { FACES } from './looks.js';
import { GATHER, House } from './life.js';
import { makePlan } from './plan.js';
import { fetchLocal, publicStatus, readStatus, scheduled, STATES } from './status.js';
import { LABELS, PHASES, publicEvents, Simulation, summarise } from './workflow.js';
import { fetchWeather, findCity } from './weather.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(pointer: coarse)').matches;
const plan = makePlan(), { roster, zones } = plan, ids = roster.map(({ id }) => id);

/* Choices are remembered on this device only. The address bar can override them for one
   visit, e.g. ?time=22:30&weather=snow&state=sleeping&room=julia, or &follow=codex */
const STORE = 'room', MODES = ['auto', ...STATES.filter((state) => state !== 'idle')];
const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } })();
const settings = { names: true, live: false, events: false, weather: 'clear', city: null, ...saved };
settings.modes = Object.fromEntries(ids.map((id, i) => [id, [saved.modes?.[id], !i && saved.mode].find((mode) => MODES.includes(mode)) ?? 'auto']));
delete settings.mode;   // from when only one of them lived here
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode: keep going unsaved */ } };
const query = new URLSearchParams(location.search);
if (MODES.includes(query.get('state'))) { settings.live = false; for (const id of ids) if (!query.get('follow') || query.get('follow') === id) settings.modes[id] = query.get('state'); }
if (WEATHER[query.get('weather')]) settings.weather = query.get('weather');
if (!WEATHER[settings.weather] && !(settings.weather === 'live' && settings.city)) settings.weather = 'clear';

let previewMinutes = null;
const asked = /^(\d{1,2}):(\d{2})$/.exec(query.get('time') ?? '');
if (asked) previewMinutes = (asked[1] * 60 + +asked[2]) % 1440;
const minutesNow = () => { const d = new Date(); return previewMinutes ?? d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };

/* Status: a real one if it is followed and there, otherwise simulated */
let live = null;
function statusOf(id) {
  const { hours } = roster.find((who) => who.id === id), minutes = minutesNow(), real = settings.live && readStatus(live?.agents?.[id], Date.now(), hours, minutes);
  if (real) return { activity: real.activity, strict: true, source: real.stale ? 'Live, but no update for 30 minutes' : 'Live status' };
  const mode = settings.live ? 'auto' : settings.modes[id], source = settings.live ? 'No live status, simulating' : 'Simulated status';
  return mode === 'auto' ? { activity: scheduled(hours, minutes), strict: false, source } : { activity: mode, strict: true, source };
}
async function pollStatus() {
  if (!settings.live || document.hidden) return;
  try { live = publicStatus(await fetchLocal('/status.json', 'No status yet. Run “npm run status codex working” in the project folder.'), ids); } catch (error) { live = { error: error.message }; }
  refresh();
}

/* Workflow events: read, never sent */
const simulation = new Simulation(ids);
let real = null;
const followed = () => (settings.events && real?.events ? { events: real.events, source: 'Real events from events.json' } : { events: simulation.events, source: settings.events ? 'Real events unavailable, showing simulated ones' : 'Simulated events' });
async function pollEvents() {
  if (!settings.events || document.hidden) return;
  try { real = { events: publicEvents(await fetchLocal('/events.json', 'No events yet. Run “npm run event codex plan” in the project folder.'), ids) }; } catch (error) { real = { error: error.message }; }
  refreshWorkflow();
}

/* The household */
let people = new Map(), deck, stage;
const house = new House(plan, {
  statusOf,
  busy: ({ id, task }) => Boolean(people.get(id)?.dancing || (task?.does === 'record' && deck?.starting)),
  acted: (resident, task) => { if (task.does === 'record' && (task.by === 'you' || !deck.on)) deck.start(task.by !== 'you'); },
});
// `picked` is who you direct; `looking` is what the camera shows: 'house', 'picked' or a room.
let picked = null, looking = 'house', lead = null, note = null;
const nameOf = (id) => house.get(id).who.name;
const tell = (text) => { note = { text, until: performance.now() + 4000 }; refresh(); };

/* Weather */
let report = null, weatherProblem = '';
async function pollWeather() {
  if (settings.weather !== 'live' || !settings.city) return;
  const { city } = settings;
  try { const next = await fetchWeather(city); if (city === settings.city) { report = next; weatherProblem = ''; } } catch (error) { weatherProblem = error.message; }
  refresh();
}
const isLiveWeather = () => settings.weather === 'live' && report;
const kind = () => (settings.weather === 'live' ? report?.kind ?? 'clear' : settings.weather);

/* Interface */
const say = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const make = (tag, text = '', rest = {}) => Object.assign(document.createElement(tag), { textContent: text }, rest);
const face = ({ look, color }) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'face'); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--of', color); s.innerHTML = FACES[look]; return s; };
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
let target;

function headline() {
  if (note && performance.now() < note.until) return [note.text, ''];
  const about = house.get(picked ?? lead);
  if (about) {
    const { task } = about, words = people.get(about.id)?.dancing ? 'Enjoying the music' : house.says(about);
    return [`${about.who.name}: ${words[0].toLowerCase()}${words.slice(1)}`, task.by === 'you' ? 'Your request, then back to usual' : statusOf(about.id).source];
  }
  const group = house.gatherings.find((g) => g.phase === 'together'), sources = new Set(ids.map((id) => statusOf(id).source));
  const count = (test) => house.residents.filter(test).length, asleep = count((r) => house.asleep(r)), working = count((r) => /:desk$/.test(r.task.spot) && !house.going(r));
  const text = group ? `${list(group.members.map((r) => r.who.name))} ${group.members.length > 1 ? 'are' : 'is'} ${(GATHER[group.kind]?.says ?? 'Chatting').toLowerCase()}`
    : asleep === ids.length ? 'Everyone’s asleep' : [working && `${working} at work`, asleep && `${asleep} asleep`, ids.length - working - asleep && `${ids.length - working - asleep} about the house`].filter(Boolean).join(', ');
  return [text, sources.size === 1 ? [...sources][0] : 'Live where there is one, otherwise simulated'];
}
function refresh() {
  const minutes = minutesNow(), date = new Date();
  target = daylight({ minutes, weather: kind(), ...(isLiveWeather() && report.sunrise !== undefined ? { sunrise: report.sunrise, sunset: report.sunset } : {}) });

  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  say($('clock'), `${pad(minutes / 60)}:${pad(minutes % 60)}`);
  say($('date'), date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  say($('weekday'), previewMinutes === null ? date.toLocaleDateString('en-GB', { weekday: 'long' }) : 'Time preview');
  say($('weather'), isLiveWeather() ? `${report.temperature} °C` : WEATHER[kind()].label);
  say($('weather-source'), settings.weather !== 'live' ? 'Simulated' : report ? `${WEATHER[report.kind].label} in ${settings.city.name}${weatherProblem ? ', last known' : ''}` : weatherProblem ? 'Live unavailable' : 'Checking');
  if (lead && house.get(lead).task.by !== 'you') lead = null;
  const [activity, source] = headline(); say($('activity'), activity); say($('source'), source);

  $('whole').ariaPressed = String(looking === 'house' && !picked);
  for (const { id } of roster) { const chip = $(`chip-${id}`); chip.ariaPressed = String(picked === id); say(chip.querySelector('small'), house.short(house.get(id))); }
  $('direct').hidden = !picked;
  if (picked) {
    say($('person-name'), nameOf(picked));
    $('modes').disabled = settings.live; document.querySelector(`#modes [value=${settings.modes[picked]}]`).checked = true;
    say($('mode-help'), settings.live ? 'Live status is on, so the day follows that.' : 'Auto keeps a simulated daily schedule. The others hold until you change them.');
    for (const button of $('person').querySelectorAll('[data-owner]')) button.hidden = button.dataset.owner !== picked && button.dataset.owner !== '';
    for (const button of $('visit').children) button.hidden = button.value === picked;
  }
  for (const button of $('room-list').children) {
    const inside = house.residents.filter((r) => r.walker.zone === button.value).map((r) => r.id).join();
    if (button.dataset.inside !== inside) { button.dataset.inside = inside; button.querySelectorAll('svg').forEach((s) => s.remove()); for (const id of inside.split(',').filter(Boolean)) button.append(face(house.get(id).who)); button.setAttribute('aria-label', `${zones[button.value].name}${inside ? `, ${list(inside.split(',').map(nameOf))} inside` : ''}`); }
  }
  $('live').checked = settings.live;
  say($('live-help'), (settings.live && live?.error) || 'Reads status.json from this project while it’s on: only a state and a time for each resident.');
  $('live-help').classList.toggle('problem', Boolean(settings.live && live?.error));
  $('now').hidden = previewMinutes === null;
  $('hour').value = minutes;
  $('hour').setAttribute('aria-valuetext', $('clock').textContent);

  const paper = `rgb(${target.background.map((v) => Math.round(v * 255)).join(' ')})`;
  document.documentElement.style.setProperty('--paper', paper);
  document.documentElement.classList.toggle('dark', target.dark);
  document.querySelector('meta[name=theme-color]').content = paper;
}

/* Residents, rooms and invitations */
function pick(id) { picked = id; looking = id ? 'picked' : 'house'; lead = null; note = null; frame(); refresh(); }
function lookAt(room) { looking = room; frame(); refresh(); }
const greet = (id) => { const r = house.get(id); r.hello = 1.7; r.towards = null; };
const closePanels = () => document.querySelector(':popover-open')?.hidePopover();
const button = (text, value, action, rest) => { const b = make('button', '', { type: 'button', value, ...rest }); b.append(make('span', text)); b.addEventListener('click', action); return b; };

$('whole').addEventListener('click', () => pick(null));
for (const who of roster) {
  const chip = make('button', '', { type: 'button', id: `chip-${who.id}` }); chip.append(face(who), make('span', who.name), make('small'));
  // Once to follow, and again to say what to do.
  chip.addEventListener('click', () => { if (picked === who.id && looking === 'picked') $('person').showPopover(); else { pick(who.id); greet(who.id); } });
  $('people').append(chip);
  const visit = button(who.name, who.id, () => { closePanels(); if (!house.visit(house.get(picked), house.get(who.id), 'you')) tell(`Somebody is already visiting ${who.name}`); refresh(); }); visit.prepend(face(who)); $('visit').append(visit);
  const guest = make('label', '', { className: 'choice' }); guest.append(make('input', '', { type: 'checkbox', name: 'guest', value: who.id, checked: true }), face(who), who.name); $('guests').append(guest);
}
for (const zone of Object.values(zones)) {
  $('room-list').append(button(zone.name, zone.id, () => { closePanels(); lookAt(zone.id); }));
  const go = button(zone.owner ? 'Own room' : zone.name, zone.id, () => { closePanels(); if (!house.goTo(house.get(picked), zone.id)) tell(`There’s no free seat in the ${zone.name.toLowerCase()}`); refresh(); });
  go.dataset.owner = zone.owner ?? ''; $('send').append(go);
}
for (const [name, { label }] of Object.entries(GATHER)) { const option = make('label', '', { className: 'choice' }); option.append(make('input', '', { type: 'radio', name: 'kind', value: name, checked: name === 'meeting' }), label); $('kinds').append(option); }
$('modes').addEventListener('change', (event) => { settings.modes[picked] = event.target.value; save(); house.release(house.get(picked)); refresh(); });
$('modes').addEventListener('click', (event) => { if (event.target.value === settings.modes[picked] && house.get(picked).task.by === 'you') { house.release(house.get(picked)); refresh(); } });   // also when it’s already on that one

const host = roster.find(({ id }) => plan.spots[`${id}:record`]), guests = () => [...document.querySelectorAll('[name=guest]:checked')].map((input) => house.get(input.value));
function checkInvite() {
  const { value } = document.querySelector('[name=kind]:checked'), needs = value === 'music' && host && !guests().some((r) => r.id === host.id);
  const count = guests().length + (needs ? 1 : 0), places = house.seatsFor(value).length, fits = count <= places;
  $('invite-form').querySelector('.main').disabled = count < 2 || !fits;
  say($('invite-help'), count < 2 ? 'Choose at least two.' : !fits ? `There’s room for ${places}${needs ? `, ${host.name} included` : ''}. Choose fewer.` : needs ? `${host.name} joins too, to put the record on.` : 'Anyone asleep gets up for it, then goes back to bed.');
}
$('invite-form').addEventListener('change', checkInvite);
$('invite-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const { value } = document.querySelector('[name=kind]:checked');
  if (value === 'music') deck?.unlock();
  const gathering = house.gather(value, guests(), 'you');
  if (!gathering) return say($('invite-help'), 'There aren’t enough free seats right now. Try again in a moment.');
  closePanels(); picked = null; lookAt(gathering.zone);
  tell(`${list(gathering.members.map((r) => r.who.name))} are on their way`);
});
$('invite').addEventListener('toggle', checkInvite);

/* Workflow panel, and the same thing on the board in the meeting room */
for (const who of roster) {
  const row = make('div', '', { className: 'run', id: `run-${who.id}` }), steps = make('div', '', { className: 'steps' }); row.style.setProperty('--of', who.color);
  for (const label of LABELS) steps.append(make('span', label)); row.append(make('b', who.name), make('small'), steps); $('runs').append(row);
}
let drawn = '';
function refreshWorkflow() {
  const { events, source } = followed(), { latest, finished, first, last } = summarise(events), percent = (n) => Math.round(n * 100);
  say($('workflow-source'), `${source}. This only shows how work goes round; it can’t start or change any.`);
  for (const { id } of roster) {
    const run = latest[id], row = $(`run-${id}`), at = run ? PHASES.indexOf(run.phase) : -1;
    say(row.querySelector('small'), run ? `Round ${run.round}${run.scores.length ? `, scored ${run.scores.map(percent).join(' then ')}` : ''}` : 'Nothing yet');
    [...row.querySelectorAll('.steps span')].forEach((step, i) => { step.className = i === at ? 'now' : i < at && !(i === 3 && run.round === 1) ? 'past' : ''; if (i === at) step.ariaCurrent = 'step'; else step.removeAttribute('aria-current'); });
  }
  say($('progress-made'), first === null ? 'No scored run has finished yet.' : `${finished} finished. The average score went from ${percent(first)} at the first try to ${percent(last)} at the last.`);
  const time = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const recent = events.slice(-4).reverse().map((e) => `${time(e.at)} ${nameOf(e.resident)}: ${LABELS[PHASES.indexOf(e.phase)].toLowerCase()}, round ${e.round}${e.score === undefined ? '' : `, scored ${percent(e.score)}`}`);
  if ($('events').dataset.shown !== recent.join()) { $('events').dataset.shown = recent.join(); $('events').replaceChildren(...recent.map((text) => make('li', text))); }
  $('follow').checked = settings.events;
  say($('follow-help'), (settings.events && real?.error) || 'Reads events.json from this project while it’s on: resident, run, step, round, score and time, nothing else.');
  $('follow-help').classList.toggle('problem', Boolean(settings.events && real?.error));
  const runs = roster.filter(({ id }) => latest[id]).map(({ id, color }) => ({ color, phase: PHASES.indexOf(latest[id].phase), round: latest[id].round }));
  if (stage && drawn !== (drawn = JSON.stringify(runs))) for (const room of Object.values(stage.house.rooms)) room.draw?.(LABELS, runs);
}
$('follow').addEventListener('change', (event) => { settings.events = event.target.checked; real = null; save(); refreshWorkflow(); pollEvents(); });

/* Settings */
for (const [value, { label }] of Object.entries(WEATHER)) $('sky').add(new Option(label, value));
$('sky').add(new Option('Live, by city', 'live'));
$('sky').value = settings.weather;
$('city-form').hidden = settings.weather !== 'live';
$('city').value = settings.city?.name ?? '';
$('live').addEventListener('change', (event) => { settings.live = event.target.checked; live = null; save(); refresh(); pollStatus(); });
$('sky').addEventListener('change', (event) => {
  const wantsLive = event.target.value === 'live';
  $('city-form').hidden = !wantsLive;
  if (wantsLive && !settings.city) { $('city').focus(); return; }   // nothing is sent until a city is submitted
  settings.weather = event.target.value; save(); refresh(); pollWeather();
});
const cityHelp = $('city-help').innerHTML;
$('city-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = event.target.querySelector('button'), help = $('city-help');
  submit.disabled = true;
  try {
    settings.city = await findCity($('city').value.trim());
    settings.weather = 'live'; report = null; save();
    $('city').value = settings.city.name;
    help.innerHTML = cityHelp; help.classList.remove('problem');
    refresh();
    await pollWeather();
    if (weatherProblem) throw new Error(weatherProblem);
  } catch (error) { help.textContent = error.message; help.classList.add('problem'); }
  submit.disabled = false;
});
$('names').checked = settings.names;
$('names').addEventListener('change', (event) => { settings.names = event.target.checked; save(); });
$('hour').addEventListener('input', (event) => { previewMinutes = +event.target.value; refresh(); });
$('now').addEventListener('click', () => { previewMinutes = null; refresh(); $('hour').focus(); });

/* Record player */
const clockTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const recordThing = Object.keys(plan.things).find((id) => plan.things[id].does === 'record');
const fetching = () => house.residents.find(({ task }) => task.does === 'record' && task.by === 'you' && !task.acted);
function refreshPlayer() {
  if (!deck) return;
  const { paused, title, duration, audio } = deck, on = deck.on && !deck.auto, coming = !on && fetching();
  say($('track'), title || 'No audio chosen');
  say($('player-help'), deck.problem || (coming ? 'On the way to put the needle down.' : deck.auto ? 'They put a record on for themselves. It spins without sound.' : title ? '' : on ? 'Spinning without sound.' : 'The record spins without sound until you choose some.'));
  $('player-help').classList.toggle('problem', Boolean(deck.problem));
  say($('play'), on ? (paused ? 'Resume' : 'Pause') : 'Play');
  $('play').disabled = Boolean(coming);
  $('stop').disabled = !deck.on && !coming;
  $('deck-button').classList.toggle('on', on);
  $('progress').hidden = !(on && duration);
  if (on && duration) {
    $('seek').max = duration; $('seek').value = audio.currentTime;
    $('seek').setAttribute('aria-valuetext', `${clockTime(audio.currentTime)} of ${clockTime(duration)}`);
    say($('times'), `${clockTime(audio.currentTime)} of ${clockTime(duration)}`);
  }
}
function setUpPlayer(room) {
  deck = createDeck(room, refreshPlayer, () => { const r = house.residents.find(({ task }) => task.does === 'record' && task.acted); if (r) { people.get(r.id).dance(); refresh(); } });
  $('play').addEventListener('click', () => { if (deck.on && !deck.auto) deck.toggle(); else { deck.unlock(); direct(recordThing); refreshPlayer(); } });
  $('stop').addEventListener('click', () => { deck.stop(); const r = fetching(); if (r) house.release(r); refresh(); refreshPlayer(); });
  $('file').addEventListener('change', (event) => { const [file] = event.target.files; if (file) deck.load(file); event.target.value = ''; });
  $('seek').addEventListener('input', (event) => { deck.audio.currentTime = +event.target.value; });
  $('volume').addEventListener('input', (event) => { deck.audio.volume = +event.target.value; });
  deck.audio.volume = $('volume').value = 0.8;
  $('volume-row').hidden = deck.audio.volume !== 0.8;   // iPhones only allow the side buttons
  refreshPlayer();
}

/* Using the house: by tap or click on the canvas, or by the buttons that mirror each thing */
function direct(thing) {
  const who = house.use(thing, picked && house.get(picked));
  if (!who) return tell('Somebody is using that');
  lead = who.id; note = null; refresh();
}
function useThing(id, byKeyboard) {
  const { does } = plan.things[id];
  if (does === 'record') { $('player').showPopover(); if (byKeyboard) $('play').focus(); }
  else if (does === 'workflow') { $('workflow').showPopover(); if (byKeyboard) $('follow').focus(); }
  else direct(id);
}
function useResident(id) { if (picked === id && looking === 'picked') $('person').showPopover(); else pick(id); greet(id); }
function labelOf(kindOf, id) {
  if (kindOf === 'resident') return picked === id && looking === 'picked' ? `Direct ${nameOf(id)}` : `${nameOf(id)}`;
  const { label, lamp, zone } = plan.things[id];
  return label ?? `Switch the ${zones[zone].design.lamps[lamp]} ${house.lamps[zone][lamp] ? 'off' : 'on'}`;
}
// The room whose things can be used: the one in view, close enough to tell them apart.
const inUse = () => (looking === 'house' || stage.camera.zoom < 1.4 ? null : looking === 'picked' ? house.get(picked).walker.zone : looking);

function setUpTouch(canvas, margins) {
  const under = createPicker(stage.camera, plan, new Map(house.residents.map((r) => [r.id, { get middle() { return people.get(r.id).middle; }, get spot() { return r.task.spot; } }]))), tags = [], at = stage.camera.position.clone(), placed = [];
  // A name stands for its resident, before whatever is behind it.
  const find = (x, y, reach, zone) => { const name = reach && placed.find((p) => Math.abs(p.left - x) < p.half - 6 && y <= p.bottom && y >= p.bottom - p.tall); return name ? { kind: 'resident', id: name.id } : under(x, y, reach, zone); };
  const add = (kindOf, id, zone, where, action) => { const tag = make('button', '', { type: 'button' }); tag.dataset[kindOf] = id; if (kindOf === 'resident') tag.style.setProperty('--of', house.get(id).who.color); tag.addEventListener('click', action); $('things').append(tag); tags.push({ kind: kindOf, id, zone, where, tag }); };
  for (const id of ids) add('resident', id, null, () => at.copy(people.get(id).middle).setY(people.get(id).middle.y + (people.get(id).speaking ? 0.52 : 0.34)), () => useResident(id));
  for (const [id, thing] of Object.entries(plan.things)) add('thing', id, thing.zone, () => at.set(...thing.tag), () => useThing(id, true));
  // A tap that closes an open panel does only that.
  let closing = false, pointer = null, over = null;
  canvas.addEventListener('pointerdown', () => { closing = Boolean(document.querySelector(':popover-open')); pointer = null; }, true);
  canvas.addEventListener('pointermove', (event) => { pointer = event.pointerType === 'mouse' && !event.buttons ? event : null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  stage.onTap((event) => {
    const found = !closing && find(event.clientX, event.clientY, event.pointerType === 'mouse' ? 6 : 20, inUse());
    if (found) setTimeout(() => {   // after the browser has closed any open panel
      if (found.kind === 'resident') useResident(found.id); else if (found.kind === 'thing') useThing(found.id); else if (found.id !== inUse()) lookAt(found.id);
    });
  });
  // Zooming in by wheel or fingers goes to the room you point at, and all the way out to the house.
  const seek = (x, y) => { if (looking === 'house' && stage.camera.zoom > 1.25) { const room = find(x, y, 0, null); if (room?.kind === 'room') { looking = room.id; frame(false); refresh(); } } };
  canvas.addEventListener('wheel', (event) => { if (event.deltaY < 0) seek(event.clientX, event.clientY); }, { passive: true });
  canvas.addEventListener('touchmove', (event) => { if (event.touches.length === 2) seek((event.touches[0].clientX + event.touches[1].clientX) / 2, (event.touches[0].clientY + event.touches[1].clientY) / 2); }, { passive: true });
  // Names stay up beside everybody, unless that is switched off. Where two would cover each other, one moves up.
  return () => {
    const zone = inUse(), next = pointer && find(pointer.clientX, pointer.clientY, 6, zone), name = next && next.kind !== 'room' ? next.id : null;
    if (Boolean(next) !== Boolean(over)) canvas.classList.toggle('over', Boolean(next)); over = next; placed.length = 0;
    for (const { kind: kindOf, id, zone: where, where: spot, tag } of tags) {
      const usable = !where || where === zone; if (tag.hidden === usable) tag.hidden = !usable; if (!usable) continue;
      const shown = name === id && next.kind === kindOf, active = shown || tag === document.activeElement, named = kindOf === 'resident' && settings.names, text = labelOf(kindOf, id);
      if (tag.ariaLabel !== text) tag.ariaLabel = text; say(tag, named && !active ? nameOf(id) : text);
      tag.classList.toggle('shown', shown); if (!named || active) tag.classList.remove('named');
      if (!active && !named) continue;
      const p = spot().project(stage.camera), half = tag.offsetWidth / 2 + 8, x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight, tall = tag.offsetHeight;
      // Nobody’s name hangs at the edge of the screen, or over the clock and the controls, when they are out of view.
      const [above, below, , right] = margins(), away = named && !active && (x < 0 || x > innerWidth - right || y < above - 14 || y > innerHeight - below + 20); tag.classList.toggle('named', named && !active && !away); if (away) continue;
      const left = Math.max(half, Math.min(innerWidth - half, x)); let bottom = Math.max(48, Math.min(innerHeight - 8, y));
      if (named) { for (const other of placed) if (Math.abs(other.left - left) < other.half + half - 12 && Math.abs(other.bottom - bottom) < tall) bottom = other.bottom - tall; placed.push({ id, left, bottom, half, tall }); }
      tag.style.transform = `translate(${left.toFixed(1)}px, ${bottom.toFixed(1)}px) translate(-50%, -100%)`;
    }
  };
}

/* What the camera shows */
function frame(zoom = true) {
  if (!stage) return;
  const zone = zones[looking];
  if (zone) { const [x0, x1, z0, z1] = zone.box, tall = zone.height || 1, at = stage.camera.position.clone().set((x0 + x1) / 2, tall / 2, (z0 + z1) / 2); stage.look({ at: () => at }, zoom && stage.fit(zone.box, tall)); }
  else if (looking === 'picked') { const { middle } = people.get(picked); stage.look({ at: () => middle, live: true }, zoom && stage.fit([0, 3, 0, 3], 1.5)); }
  else stage.look(null, zoom && 1);
}

/* Scene */
function start() {
  const canvas = $('room');
  // The house fits between the clock and the controls. On a phone held sideways they sit beside it.
  const margins = () => { if (innerHeight <= 480) return [10, 10, 8, innerWidth - document.querySelector('footer').getBoundingClientRect().left]; const below = innerHeight - document.querySelector('footer').getBoundingClientRect().top; document.documentElement.style.setProperty('--below', `${Math.round(below)}px`); return [document.querySelector('header').getBoundingClientRect().bottom + 20, below + 18, 0, 0]; };
  stage = createScene(canvas, plan, { mobile, margins });
  const { rooms } = stage.house, all = Object.values(rooms);
  people = new Map(house.residents.map((r) => [r.id, createCharacter(r.who, plan, stage.house)]));
  for (const { root } of people.values()) stage.scene.add(root);
  setUpPlayer(all.find((room) => room.tonearm));
  const label = setUpTouch(canvas, stage.margins), precipitation = createPrecipitation(stage.scene, stage.house, plan);
  const glow = Object.fromEntries(Object.entries(house.lamps).map(([zone, lamps]) => [zone, Object.fromEntries(Object.keys(lamps).map((name) => [name, 1]))])), dims = {}, places = Object.keys(zones);

  refresh(); refreshWorkflow();
  const now = structuredClone(target);
  if (house.get(query.get('follow'))) { picked = query.get('follow'); looking = 'picked'; } else if (zones[query.get('room')]) looking = query.get('room');
  frame();
  if (+query.get('zoom')) { stage.camera.zoom = +query.get('zoom'); stage.zoomTo(stage.camera.zoom); }
  refresh();
  addEventListener('resize', () => frame(looking !== 'house' && stage.camera.zoom > 1.4));

  canvas.addEventListener('keydown', (event) => {
    const turn = { ArrowLeft: -0.12, ArrowRight: 0.12 }[event.key], tilt = { ArrowUp: -0.08, ArrowDown: 0.08 }[event.key], zoom = { '+': 1.25, '=': 1.25, '-': 0.8 }[event.key];
    if (turn) stage.turn(turn, 0); else if (tilt) stage.turn(0, tilt); else if (zoom) stage.zoomTo(stage.camera.zoom * zoom); else if (event.key === 'Escape') pick(null); else return;
    event.preventDefault();
  });

  let last = performance.now(), first = true, before = '', since = 0;
  stage.renderer.setAnimationLoop((time) => {
    const dt = Math.min(0.05, Math.max(0, (time - last) / 1000)), still = calm.matches;
    last = time;

    house.update(dt, { still });
    simulation.update(dt, Date.now(), (id) => { const r = house.get(id); return r.walker.place === `${id}:desk` && r.walker.settled === 1; });
    const handing = house.residents.find((r) => r.task.does === 'record' && !r.task.acted && house.settledIn(r));
    if (deck.auto && !house.gatherings.some((g) => g.kind === 'music')) deck.stop();
    deck.update(dt, handing && !deck.on ? handing.task.t : null, still);

    /* Everybody, and the furniture they are using */
    const using = {};
    for (const resident of house.residents) {
      const { walker, task, id } = resident, { gathering } = task, body = people.get(id), together = gathering?.phase === 'together';
      const other = resident.hello && resident.towards ? resident.towards : together ? (gathering.speaker && gathering.speaker !== resident ? gathering.speaker : gathering.members.find((r) => r !== resident)) : null;
      const state = body.update(dt, {
        walker, task, hello: resident.hello, partner: other && !house.going(resident) ? people.get(other.id).middle : null, talking: together && gathering.speaker === resident,
        music: deck.on && !deck.paused && walker.zone === host?.id, cup: !walker.walking && plan.spots[walker.place].act === 'sip', calm: still,
      });
      if (body.asleep !== (body.asleep = state.asleep) || dims[id] === undefined) dims[id] = 1 - 0.96 * state.asleep;
      if (!walker.walking) using[walker.place] = state.busy;
    }
    for (const [id, room] of Object.entries(rooms)) for (const [name, run] of Object.entries(room.stations ?? {})) { const state = using[`${id}:${name}`]; run({ settled: state?.settled ?? 0, busy: state?.burst ?? 0, breathe: state?.breathe ?? 0, phase: state?.phase ?? 0, dt, calm: still }); }
    stage.house.slide(house.doors);
    if ((since += dt) > 0.4 || first) {
      since = 0;
      for (const room of all) { room.clock?.(minutesNow()); if (room.signal) house.residents.forEach((r) => room.signal(r.id, house.asleep(r) ? 0.04 : /:desk$/.test(r.walker.place) && !r.walker.walking ? 1.3 : 0.35, (r.walker.zone ? places.indexOf(r.walker.zone) : places.length) / places.length * 6)); }
      const words = house.residents.map((r) => house.says(r) + r.walker.zone).join(); if (words !== before) { before = words; refresh(); refreshPlayer(); }
    }

    // Ease towards the target light so changes feel like weather, not a switch.
    const ease = first ? 1 : 1 - Math.exp(-dt * 2.2);
    for (const key of ['sun', 'sky', 'lamps', 'day']) now[key] += (target[key] - now[key]) * ease;
    for (const key of ['direction', 'background', 'sunColor', 'skyColor']) now[key] = now[key].map((v, i) => v + (target[key][i] - v) * ease);
    for (const zone in glow) for (const name in glow[zone]) glow[zone][name] += (house.lamps[zone][name] - glow[zone][name]) * (first ? 1 : 1 - Math.exp(-dt * 14));
    stage.light(now, dims, glow);
    precipitation(first ? 5 : still ? 0 : dt, kind(), stage.scene.background);
    for (let i = 0; i < (first ? 6 : 1); i++) stage.view(first || still ? 5 : dt);
    if (looking !== 'house' && stage.camera.zoom < 1.05 && !stage.zooming) { looking = 'house'; frame(false); refresh(); }
    stage.render();
    label();
    if (first) { first = false; document.body.classList.add('ready'); }
  });
}

refresh(); refreshWorkflow();
try { start(); } catch (error) {
  console.error(error);
  document.body.insertAdjacentHTML('beforeend', '<p class="message">The house needs WebGL 2 to draw. Turn on hardware acceleration, or open it in another browser.</p>');
}
setInterval(refresh, 1000); setInterval(refreshWorkflow, 1000);
setInterval(() => { pollStatus(); pollEvents(); }, 3000);
setInterval(pollWeather, 15 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pollStatus(); pollEvents(); refresh(); } });
pollStatus(); pollEvents(); pollWeather();
if (import.meta.env.DEV) window.house = Object.assign(house, { people, stage, deck });   // for trying things from the console
