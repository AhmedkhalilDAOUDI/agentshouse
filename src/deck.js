import { MathUtils } from 'three';

const { lerp, smoothstep, damp } = MathUtils;
// Tonearm angles in radians: parked, first groove, last groove; and how far it tips up.
const REST = 0.28, START = -0.18, END = -0.43, LIFT = 0.2;
const SPIN = 33.33 / 60 * Math.PI * 2;

// The record player: the arm, the platter, and the sound if there is a file to play.
// `changed` is called whenever something the controls show has changed, and `began` once
// each time a recording is really heard to start: not on resume, nor if it fails or is silent.
export function createDeck({ record, tonearm }, changed, began = () => {}) {
  const audio = new Audio();
  audio.preload = 'metadata';
  let url = null, on = false, paused = false, swing = REST, lift = 0, speed = 0, problem = '', title = '', fresh = false, auto = false;

  const silence = () => { audio.pause(); };
  function sound() {
    if (!url || auto) return;
    audio.play().catch((error) => {
      if (error.name === 'AbortError') return;   // paused or replaced before it began
      paused = true;
      problem = error.name === 'NotAllowedError' ? 'The browser held the sound back. Press Resume.' : 'This browser can’t play that file. Try another.';
      changed();
    });
  }
  function stop() { on = paused = fresh = auto = false; silence(); changed(); }

  audio.addEventListener('ended', stop);
  audio.addEventListener('error', () => { if (url) { URL.revokeObjectURL(url); url = null; title = ''; problem = 'This browser can’t play that file. Try another.'; stop(); } });
  for (const name of ['loadedmetadata', 'timeupdate']) audio.addEventListener(name, changed);
  audio.addEventListener('playing', () => { if (on && fresh) { fresh = false; began(); } });
  // Headset buttons and phone calls can pause or resume the sound too.
  audio.addEventListener('pause', () => { if (on && !audio.ended) { paused = true; changed(); } });
  audio.addEventListener('play', () => { if (on) { paused = false; problem = ''; changed(); } });

  return {
    audio, stop,
    get on() { return on; },
    get paused() { return paused; },
    get auto() { return auto; },   // the residents put it on themselves: never with your sound
    get starting() { return on && fresh && !paused; },   // needle down, sound not heard yet: can take a second or two
    get problem() { return problem; },
    get title() { return title; },
    get duration() { return url && Number.isFinite(audio.duration) ? audio.duration : 0; },
    get spinning() { return speed > 0.5; },

    // The file is read straight from this device. Nothing is uploaded or stored.
    load(file) {
      stop();
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(file); title = file.name; problem = '';
      audio.src = url;
      changed();
    },
    // Browsers only allow sound that starts with a click, and the needle lands seconds
    // later, so the click itself starts and stops the player once.
    unlock() { problem = ''; if (url) { audio.play().catch(() => {}); audio.pause(); audio.currentTime = 0; } },
    start(byThemselves = false) { on = true; paused = false; auto = byThemselves; fresh = Boolean(url) && !auto; if (url && !auto) audio.currentTime = 0; sound(); changed(); },
    toggle() {
      if (!on) return;
      paused = !paused; problem = '';
      if (paused) silence(); else sound();
      changed();
    },

    // `hand` is how far through placing the needle the resident is, or null.
    update(dt, hand, calm) {
      const turning = (on && !paused) || (hand !== null && !on && hand > 0.1);
      speed = calm ? 0 : damp(speed, turning ? SPIN : 0, 2.2, dt);
      record.rotation.y -= speed * dt;
      const groove = lerp(START, END, this.duration && !auto ? audio.currentTime / audio.duration : 0);
      if (on) { swing = calm ? groove : damp(swing, groove, 6, dt); lift = calm ? 0 : damp(lift, 0, 10, dt); }
      else if (hand !== null) {
        lift = calm ? 0 : smoothstep(hand, 0.2, 0.36) * (1 - smoothstep(hand, 0.66, 0.84));
        swing = calm ? REST : lerp(REST, START, smoothstep(hand, 0.38, 0.64));
      } else if (calm) { swing = REST; lift = 0; }
      else if (REST - swing > 0.004) {   // returns by itself: up, across, down
        lift = Math.min(1, lift + dt * 2.5);
        if (lift === 1) swing = Math.min(REST, swing + dt * 0.45);
      } else lift = Math.max(0, lift - dt * 2);
      tonearm.rotation.set(-lift * LIFT, swing, 0, 'YXZ');
    },
  };
}
