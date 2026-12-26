import { createScene } from './scene.js';
import { createCharacter } from './character.js';
import { createPrecipitation } from './precipitation.js';
import { daylight, WEATHER } from './daylight.js';
import { PLACE } from './routine.js';
import { Errand } from './errands.js';
import { createDeck } from './deck.js';
import { createPicker, THINGS } from './things.js';
import { fetchStatus, readStatus, scheduled } from './status.js';
import { fetchWeather, findCity } from './weather.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(pointer: coarse)').matches;

/* Choices are remembered on this device only. The address bar can override them for one
   visit, e.g. ?time=22:30&weather=snow&state=sleeping&zoom=3 */
const STORE = 'room';
const saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } })();
const settings = { mode: 'auto', live: false, weather: 'clear', city: null, ...saved };
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode: keep going unsaved */ } };
const query = new URLSearchParams(location.search);
if (['auto', ...Object.keys(PLACE)].includes(query.get('state'))) { settings.mode = query.get('state'); settings.live = false; }
if (WEATHER[query.get('weather')]) settings.weather = query.get('weather');
if (!WEATHER[settings.weather] && !(settings.weather === 'live' && settings.city)) settings.weather = 'clear';

let previewMinutes = null;
const asked = /^(\d{1,2}):(\d{2})$/.exec(query.get('time') ?? '');
if (asked) previewMinutes = (asked[1] * 60 + +asked[2]) % 1440;
const minutesNow = () => { const d = new Date(); return previewMinutes ?? d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };

/* Status */
let live = null;
const DOING = { working: 'Working at the desk', resting: 'Reading on the sofa', sleeping: 'Asleep' };
const HEADED = { working: 'Walking to the desk', resting: 'Walking to the sofa', sleeping: 'Going to bed' };
function currentStatus() {
  const minutes = minutesNow();
  if (!settings.live) return { activity: settings.mode === 'auto' ? scheduled(minutes) : settings.mode, source: 'Simulated status' };
  if (!live) return { activity: scheduled(minutes), source: 'Waiting for live status' };
  if (live.error) return { activity: scheduled(minutes), source: 'Live status unavailable, simulating', problem: live.error };
  const status = readStatus(live.payload, Date.now(), minutes);
  if (status.error) return { activity: scheduled(minutes), source: 'Live status unavailable, simulating', problem: status.error };
  return { ...status, source: status.stale ? 'Live, but no update for 30 minutes' : 'Live status' };
}
async function pollStatus() {
  if (settings.live && !document.hidden) {
    try { live = { payload: await fetchStatus() }; } catch (error) { 
      const reason = error instanceof SyntaxError ? 'The status file isn’t valid JSON.'
        : error instanceof TypeError || error.name === 'TimeoutError' ? 'Can’t reach the room’s server. Check that it’s still running.' : error.message;
      live = { error: reason };
    }
    refresh();
  }
}

/* Visits: things it does when asked, on top of its status. Nothing here changes the
   status, so when a visit ends it simply goes back to whatever the status says by then. */
let errand = null, resident, deck;
const lampOn = { floorLamp: true, wallLamp: true, deskLamp: true };
const LAMP = { floorLamp: 'floor lamp', wallLamp: 'wall lamp', deskLamp: 'desk lamp' };
const flick = (name) => `the ${LAMP[name]} ${lampOn[name] ? 'off' : 'on'}`;
const VISIT = {
  computer: ['Walking to the desk', 'Typing at the computer'], book: ['Walking to the sofa', 'Reading a few pages'], bed: ['Going to bed', 'Having a nap'],
  record: ['Walking to the record player', 'Putting the needle down'], floorLamp: ['Walking to the floor lamp'], wallLamp: ['Walking to the light switch'], deskLamp: ['Walking to the desk lamp'],
};
const BACK = { working: 'Go back to work', resting: 'Go back to resting', sleeping: 'Go back to bed' };
const visitText = () => (resident.dancing ? 'Enjoying the music' : walking ? VISIT[errand.name][0] : errand.name in LAMP ? `Reaching for the ${LAMP[errand.name]}` : VISIT[errand.name][1]);
function send(name) {
  if (errand?.name === name) return;
  setVisit(new Errand(name, resident.routine));
}
function setVisit(next) {
  errand = next;
  walking = onTheWay();   // now, so the text never claims it is somewhere it isn’t
  refresh(); refreshPlayer();
}
const endVisit = () => setVisit(null);
const destination = () => errand?.spot ?? PLACE[status.activity];
const onTheWay = ({ routine } = resident) => routine.walking || routine.place !== destination() || routine.settled < 0.8;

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
let target, status, walking = false;
function refresh() {
  const minutes = minutesNow(), date = new Date();
  target = daylight({ minutes, weather: kind(), ...(isLiveWeather() && report.sunrise !== undefined ? { sunrise: report.sunrise, sunset: report.sunset } : {}) });
  status = currentStatus();

  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  say($('clock'), `${pad(minutes / 60)}:${pad(minutes % 60)}`);
  say($('date'), date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  say($('weekday'), previewMinutes === null ? date.toLocaleDateString('en-GB', { weekday: 'long' }) : 'Time preview');
  say($('weather'), isLiveWeather() ? `${report.temperature} °C` : WEATHER[kind()].label);
  say($('weather-source'), settings.weather !== 'live' ? 'Simulated' : report ? `${WEATHER[report.kind].label} in ${settings.city.name}${weatherProblem ? ', last known' : ''}` : weatherProblem ? 'Live unavailable' : 'Checking');
  say($('activity'), errand ? visitText() : walking ? HEADED[status.activity] : status.task || DOING[status.activity]);
  say($('source'), errand ? 'Your request, then back to usual' : status.source);

  $('modes').hidden = settings.live;
  document.querySelector(`#modes [value=${settings.mode}]`).checked = true;
  $('live').checked = settings.live;
  say($('live-help'), status.problem ?? 'Reads status.json from this project while it’s on.');
  $('live-help').classList.toggle('problem', Boolean(status.problem));
  $('now').hidden = previewMinutes === null;
  $('hour').value = minutes;
  $('hour').setAttribute('aria-valuetext', $('clock').textContent);

  const paper = `rgb(${target.background.map((v) => Math.round(v * 255)).join(' ')})`;
  document.documentElement.style.setProperty('--paper', paper);
  document.documentElement.classList.toggle('dark', target.dark);
  document.querySelector('meta[name=theme-color]').content = paper;
}

for (const [value, { label }] of Object.entries(WEATHER)) $('sky').add(new Option(label, value));
$('sky').add(new Option('Live, by city', 'live'));
$('sky').value = settings.weather;
$('city-form').hidden = settings.weather !== 'live';
$('city').value = settings.city?.name ?? '';

$('modes').addEventListener('click', () => { if (errand) endVisit(); });   // also when it’s already on that one
$('modes').addEventListener('change', (event) => { settings.mode = event.target.value; save(); refresh(); });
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
  const button = event.target.querySelector('button'), help = $('city-help');
  button.disabled = true;
  try {
    settings.city = await findCity($('city').value.trim());
    settings.weather = 'live'; report = null; save();
    $('city').value = settings.city.name;
    help.innerHTML = cityHelp; help.classList.remove('problem');
    refresh();
    await pollWeather();
    if (weatherProblem) throw new Error(weatherProblem);
  } catch (error) { help.textContent = error.message; help.classList.add('problem'); }
  button.disabled = false;
});
$('hour').addEventListener('input', (event) => { previewMinutes = +event.target.value; refresh(); });
$('now').addEventListener('click', () => { previewMinutes = null; refresh(); $('hour').focus(); });

/* Record player */
const clockTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
function refreshPlayer() {
  if (!deck) return;
  const { on, paused, title, duration, audio } = deck, coming = errand?.name === 'record' && !on;
  say($('track'), title || 'No audio chosen');
  say($('player-help'), deck.problem || (coming ? 'On the way to put the needle down.' : title ? '' : on ? 'Spinning without sound.' : 'The record spins without sound until you choose some.'));
  $('player-help').classList.toggle('problem', Boolean(deck.problem));
  say($('play'), on ? (paused ? 'Resume' : 'Pause') : 'Play');
  $('play').disabled = coming;
  $('stop').disabled = !on && !coming;
  $('deck-button').classList.toggle('on', on);
  $('progress').hidden = !(on && duration);
  if (on && duration) {
    $('seek').max = duration; $('seek').value = audio.currentTime;
    $('seek').setAttribute('aria-valuetext', `${clockTime(audio.currentTime)} of ${clockTime(duration)}`);
    say($('times'), `${clockTime(audio.currentTime)} of ${clockTime(duration)}`);
  }
}
function setUpPlayer(room) {
  deck = createDeck(room, refreshPlayer, () => { if (errand?.name === 'record') { resident.dance(); refresh(); } });
  $('play').addEventListener('click', () => { if (deck.on) deck.toggle(); else { deck.unlock(); send('record'); } });
  $('stop').addEventListener('click', () => { deck.stop(); if (errand?.name === 'record') endVisit(); });
  $('file').addEventListener('change', (event) => { const [file] = event.target.files; if (file) deck.load(file); event.target.value = ''; });
  $('seek').addEventListener('input', (event) => { deck.audio.currentTime = +event.target.value; });
  $('volume').addEventListener('input', (event) => { deck.audio.volume = +event.target.value; });
  deck.audio.volume = $('volume').value = 0.8;
  $('volume-row').hidden = deck.audio.volume !== 0.8;   // iPhones only allow the side buttons
  refreshPlayer();
}

/* Using the room: by tap or click on the canvas, or by the buttons that mirror each thing */
const LABEL = {
  resident: () => 'Say hello', computer: () => 'Use the computer', book: () => 'Read on the sofa', bed: () => 'Take a nap', record: () => 'Record player',
  ...Object.fromEntries(Object.keys(LAMP).map((name) => [name, () => `Switch ${flick(name)}`])),
};
function use(name, x, y, byKeyboard) {
  if (name === 'resident') { resident.greet(); openMenu(x, y, byKeyboard); }
  else if (name === 'record') { $('player').showPopover(); if (byKeyboard) $('play').focus(); }
  else send(name);
}
function openMenu(x, y, byKeyboard) {
  const menu = $('menu'), { routine } = resident, away = (spot) => routine.walking || routine.place !== spot;
  const choices = [
    errand && [BACK[status.activity], endVisit],
    away('desk') && ['Do some typing', () => send('computer')],
    away('sofa') && ['Read a few pages', () => send('book')],
    away('bed') && ['Take a nap', () => send('bed')],
    deck.on ? ['Stop the record', () => deck.stop()] : ['Put a record on', () => use('record', x, y, byKeyboard)],
    target.dark && [`Switch ${flick('floorLamp')}`, () => send('floorLamp')],
  ].filter(Boolean);
  menu.replaceChildren(...choices.map(([text, action]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = text;
    button.addEventListener('click', () => { menu.hidePopover(); action(); });
    return button;
  }));
  menu.showPopover();
  // Beside it if there is room, otherwise below or above, so it stays in view.
  const { offsetWidth: w, offsetHeight: h } = menu, gap = 44;
  const beside = x + gap + w < innerWidth - 8 ? x + gap : x - gap - w > 8 ? x - gap - w : null;
  const top = beside !== null ? y - h / 2 : y + gap + h < innerHeight - 8 ? y + gap : y - gap - h;
  menu.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, beside ?? x - w / 2))}px`;
  menu.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, top))}px`;
  if (byKeyboard) menu.querySelector('button').focus();
}
function setUpTouch(canvas, stage) {
  const pick = createPicker(stage.camera, resident), tags = {}, at = stage.camera.position.clone();
  const spot = (name) => {
    const p = at.copy(name === 'resident' ? resident.middle : THINGS[name].label);
    if (name === 'resident') p.y += 0.3;
    p.project(stage.camera);
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  };
  for (const name of Object.keys(LABEL)) {
    const tag = tags[name] = document.createElement('button');
    tag.type = 'button'; tag.dataset.thing = name;
    tag.addEventListener('click', () => use(name, ...spot(name), true));
    $('things').append(tag);
  }
  // A tap that closes an open panel does only that.
  let closing = false, pointer = null, over = null;
  canvas.addEventListener('pointerdown', () => { closing = Boolean(document.querySelector(':popover-open')); pointer = null; }, true);
  canvas.addEventListener('pointermove', (event) => { pointer = event.pointerType === 'mouse' && !event.buttons ? event : null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  stage.onTap((event) => {
    const name = !closing && pick(event.clientX, event.clientY, event.pointerType === 'mouse' ? 6 : 20);
    if (name) setTimeout(() => use(name, event.clientX, event.clientY));   // after the browser has closed any open panel
  });
  return () => {
    const next = pointer && pick(pointer.clientX, pointer.clientY, 6);
    if (next !== over) { over = next; canvas.classList.toggle('over', Boolean(over)); }
    for (const [name, tag] of Object.entries(tags)) {
      say(tag, LABEL[name]());
      tag.classList.toggle('shown', name === over);
      if (name !== over && tag !== document.activeElement) continue;
      const [x, y] = spot(name), half = tag.offsetWidth / 2 + 8;
      tag.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, x))}px, ${Math.max(48, Math.min(innerHeight - 8, y))}px) translate(-50%, -100%)`;
    }
  };
}

/* Scene */
function start() {
  const canvas = $('room');
  const stage = createScene(canvas, { mobile });
  resident = createCharacter(stage.room);
  setUpPlayer(stage.room);
  const label = setUpTouch(canvas, stage), glow = { floorLamp: 1, wallLamp: 1, deskLamp: 1 };
  stage.scene.add(resident.root);
  const precipitation = createPrecipitation(stage.scene, stage.room.window);

  refresh();
  const now = structuredClone(target);
  resident.place(PLACE[status.activity]);
  if (+query.get('zoom')) { stage.camera.zoom = +query.get('zoom'); stage.zoomTo(stage.camera.zoom); }

  const closeup = () => stage.camera.zoom > 1.8;
  $('closeup').addEventListener('click', () => stage.zoomTo(closeup() ? 1 : 3));
  canvas.addEventListener('keydown', (event) => {
    const turn = { ArrowLeft: -0.12, ArrowRight: 0.12 }[event.key], tilt = { ArrowUp: -0.08, ArrowDown: 0.08 }[event.key], zoom = { '+': 1.25, '=': 1.25, '-': 0.8 }[event.key];
    if (turn) stage.turn(turn, 0); else if (tilt) stage.turn(0, tilt); else if (zoom) stage.zoomTo(stage.camera.zoom * zoom); else return;
    event.preventDefault();
  });

  let last = performance.now(), first = true;
  stage.renderer.setAnimationLoop((time) => {
    const dt = Math.min(0.05, Math.max(0, (time - last) / 1000));
    last = time;

    const place = destination();
    resident.routine.haste = errand ? 1.5 : 1;
    if (calm.matches && resident.routine.goal !== place) resident.place(place);
    resident.routine.goTo(place);
    if (errand?.update(dt, resident.routine)) { if (errand.name in lampOn) lampOn[errand.name] = !lampOn[errand.name]; else if (errand.name === 'record') deck.start(); }
    deck.update(dt, errand?.name === 'record' && !errand.acted && errand.inPosition(resident.routine) ? errand.t : null, calm.matches);
    const state = resident.update(dt, calm.matches, errand);
    if (errand?.done && !resident.dancing && !(errand.name === 'record' && deck.starting)) endVisit();
    const moving = onTheWay();
    if (moving !== walking) { walking = moving; refresh(); }

    // Ease towards the target light so changes feel like weather, not a switch.
    const ease = first ? 1 : 1 - Math.exp(-dt * 2.2);
    for (const key of ['sun', 'sky', 'lamps', 'day']) now[key] += (target[key] - now[key]) * ease;
    for (const key of ['direction', 'background', 'sunColor', 'skyColor']) now[key] = now[key].map((v, i) => v + (target[key][i] - v) * ease);
    stage.room.setClock(minutesNow());
    for (const name in glow) glow[name] += (lampOn[name] - glow[name]) * (1 - Math.exp(-dt * 14));
    stage.light(now, 1 - 0.96 * state.asleep, glow);
    precipitation(first ? 5 : dt, kind(), stage.scene.background);
    stage.view(first ? 5 : dt, state.subject);
    stage.render();
    label();
    if (String(closeup()) !== $('closeup').ariaPressed) $('closeup').ariaPressed = closeup();
    if (first) { first = false; document.body.classList.add('ready'); }
  });
}

refresh();
try { start(); } catch (error) {
  console.error(error);
  document.body.insertAdjacentHTML('beforeend', '<p class="message">The room needs WebGL 2 to draw. Turn on hardware acceleration, or open it in another browser.</p>');
}
setInterval(refresh, 1000);
setInterval(pollStatus, 3000);
setInterval(pollWeather, 15 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pollStatus(); refresh(); } });
pollStatus(); pollWeather();
