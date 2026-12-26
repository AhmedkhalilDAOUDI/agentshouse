import * as THREE from 'three';
import { createLight, lit } from './lamps.js';
import { compact } from './kit.js';
import { LOOKS } from './looks.js';
import { PIXEL as U, ground } from './size.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const FRONT = 3.5 * U, GREETING = 1.7, DANCE = 3;

// Small things to hold. Made once each, hidden until needed.
function props(std, cover) {
  const book = new THREE.Group(), paper = std({ color: 0xdedad0, roughness: 0.9 }), cloth = std({ color: cover, roughness: 0.75 });
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.18).translate(side * 0.065, 0.004, 0), paper), new THREE.Mesh(new THREE.BoxGeometry(0.137, 0.005, 0.19).translate(side * 0.067, -0.005, 0), cloth));
    half.rotation.z = side * 0.22; book.add(half);
  }
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.178).rotateX(-Math.PI / 2).translate(0.064, 0.013, 0), std({ color: 0xe8e4da, roughness: 0.9, side: THREE.DoubleSide })); book.add(page);
  book.position.set(0, 1.9 * U, FRONT + 3.5 * U); book.rotation.x = -0.35;   // over the lap and below the eyes, pages towards them
  const lathe = (points) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 26), china = std({ color: 0xf0e8da, roughness: 0.4 }), metal = std({ color: 0xb58d48, roughness: 0.35, metalness: 0.8 });
  const mug = new THREE.Group(); mug.add(new THREE.Mesh(lathe([[0, 0], [0.03, 0], [0.036, 0.01], [0.037, 0.068], [0.033, 0.068], [0.031, 0.056], [0, 0.054]]), china));
  const vial = new THREE.Group(); vial.add(new THREE.Mesh(lathe([[0, -0.09], [0.012, -0.085], [0.0155, -0.07], [0.0155, 0.06], [0.019, 0.063]]), std({ color: 0xe8f0ff, roughness: 0.08, transparent: true, opacity: 0.4 })), new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.075, 16).translate(0, -0.045, 0), std({ color: 0x2f7dff, emissive: 0x2b62ff, emissiveIntensity: 0.7, roughness: 0.2 })));
  const pen = new THREE.Group(); pen.add(new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.15, 8).rotateX(Math.PI).translate(0, 0.075, 0), china)); pen.rotation.set(-0.35, 0, -0.3);
  const can = new THREE.Group(); can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.085, 22), metal), new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.13, 8).rotateZ(-1.0).translate(0.09, 0.025, 0), metal), new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 6, 20, Math.PI).translate(0, 0.045, 0), metal));
  // A loaded bar, and a pair of dumbbells
  const steel = std({ color: 0xd0d4d6, roughness: 0.2, metalness: 0.9 }), red = std({ color: 0xd2543a, roughness: 0.5 }), blue = std({ color: 0x2f6fd0, roughness: 0.5 }), across = (r, long, sides = 28) => new THREE.CylinderGeometry(r, r, long, sides).rotateZ(Math.PI / 2);
  const bar = new THREE.Group(); bar.add(new THREE.Mesh(across(0.0095, 1.16, 12), steel)); for (const s of [-1, 1]) bar.add(new THREE.Mesh(across(0.125, 0.026).translate(s * 0.5, 0, 0), red), new THREE.Mesh(across(0.095, 0.026).translate(s * 0.53, 0, 0), blue));
  const bells = [-1, 1].map(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(across(0.009, 0.15, 10), steel), new THREE.Mesh(across(0.036, 0.045, 6).translate(-0.06, 0, 0), red), new THREE.Mesh(across(0.036, 0.045, 6).translate(0.06, 0, 0), red)); return g; });
  const oar = new THREE.Group(); oar.add(new THREE.Mesh(across(0.013, 0.34, 14), std({ color: 0xd6b484, roughness: 0.5 })));
  for (const g of [book, mug, vial, pen, can, bar, ...bells, oar]) { g.visible = false; g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); }
  return { book, page, mug, vial, pen, can, bar, bells, oar };
}

// Three dots in a bubble: who has the floor. What is said is never shown, because nothing is.
function bubble(color) {
  const page = document.createElement('canvas'); page.width = 160; page.height = 128;
  const c = page.getContext('2d'); c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(8, 8, 144, 84, 40); c.fill(); c.beginPath(); c.moveTo(58, 84); c.lineTo(66, 120); c.lineTo(94, 86); c.fill();
  c.fillStyle = color; for (const x of [46, 80, 114]) { c.beginPath(); c.arc(x, 50, 11, 0, 7); c.fill(); }
  const map = new THREE.CanvasTexture(page); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false, depthTest: false })); sprite.center.set(0.42, 0); sprite.renderOrder = 9; sprite.visible = false;
  return sprite;
}

// One resident: the body, and how it moves. Where it goes is up to its walker (routine.js).
export function createCharacter(who, plan, house) {
  const light = createLight(), std = (options, Kind = THREE.MeshStandardMaterial) => lit(new Kind(options), light);
  const look = LOOKS[who.look](std), { body, eyes, eye, arms, legs, foot } = look;
  // `root` sits on the ground between the feet; `body` holds everything above them.
  // Most of them scuttle sideways. A look with `faces` turns its figure to where it is going.
  const root = new THREE.Group(), figure = new THREE.Group(); root.add(figure); figure.add(body); for (const { g, x } of legs) { g.position.x = x * U; figure.add(g); }
  const TOP = look.top ?? 10;
  const { book, page, mug, vial, pen, can, bar, bells, oar } = props(std, look.book); body.add(book, mug, vial, pen, can, bar, ...bells, oar); const says = bubble(who.color); page.userData.live = true; compact(root); root.add(says);

  const up = V(0, 1, 0), from = V(0, 0, 0), to = V(0, 0, 0), middle = V(0, 0, 0), grip = V(0, 0, 0);
  const facing = new THREE.Quaternion(), wanted = new THREE.Quaternion();
  const yawed = (angle) => wanted.setFromAxisAngle(up, angle);
  // Asleep on its back, head on the pillow and tipped up enough to see its face.
  const RECLINE = 0.56, lying = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    V(0, 0, -1), V(-Math.cos(RECLINE), Math.sin(RECLINE), 0), V(Math.sin(RECLINE), Math.cos(RECLINE), 0),
  )), bedwards = new THREE.Quaternion();
  // On a bench it lies flat, eyes open.
  const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-Math.cos(0.1), Math.sin(0.1), 0), V(Math.sin(0.1), Math.cos(0.1), 0)));
  const seed = who.id.length * 7.3 + who.id.charCodeAt(0);
  let time = seed, stride = 0, blink = 1 + Math.random() * 3, startHeading = 0, dancing = 0, danced = 1, joy = 0, hands = 0, hugging = 0, turned = 0, chat = 0, sway = 0, last = null, yaw = 0, wasX = 0, wasZ = 0;

  // `walker` says where it is. `task` is what it is doing there. `partner` is a point to look
  // at, `talking` whether it has the floor, `music` whether a record is on in the room, and
  // `mugs` whether it has a cup. With `calm` it holds still between poses.
  function update(dt, { walker, task, hello: greeting, partner, talking, music, cup, calm }) {
    if (!calm) time += dt;
    const { place, walking, settled } = walker, spot = plan.spots[place], { pose, act } = walking ? {} : spot, zone = house.rooms[plan.nodes[walker.node].zone], name = place.split(':')[1];
    const with_ = task?.gathering?.phase === 'together', inPlace = !walking && settled === 1 && place === task?.spot, t = inPlace ? task.t : 0, does = inPlace ? task.does : null;
    const hello = greeting ? Math.sin(Math.PI * Math.min(1, (1 - greeting / GREETING) * 1.15)) : 0;
    // A happy little shuffle once the music starts. It leans into each beat on planted feet.
    if (act !== 'record') dancing = 0; else dancing = Math.max(0, dancing - dt);
    if (dancing) danced = 1 - dancing / DANCE;
    joy = lerp(joy, dancing ? smoothstep(danced, 0, 0.12) * (1 - smoothstep(danced, 0.86, 1)) : 0, 1 - Math.exp(-dt * 25)); if (joy < 0.002) joy = 0;
    const beat = calm ? 0 : Math.sin(danced * DANCE * Math.PI * 2 * 1.35) * joy;

    const at = (kind) => (!walking && pose === kind ? settled : 0), work = at('work'), seat = at('lounge'), bed = at('lie'), perching = at('perch'), benched = at('bench'), rolls = work > 0 && zone?.seatAt && name === 'desk';
    // At a desk: hop on, swivel round, then roll in. Each step waits until the last one is clear.
    const mount = smoothstep(work, 0.04, rolls ? 0.4 : 0.8), atWork = smoothstep(work, rolls ? 0.93 : 0.8, 1), lounge = smoothstep(seat, 0.05, 0.8);
    const lie = smoothstep(bed, 0.05, 0.72), asleep = smoothstep(bed, 0.75, 1), perch = smoothstep(perching, 0.05, 1);
    // At the gym: how hard it is at it, and where it is in the movement, 0 to 1. With Reduce Motion it holds the middle.
    const effort = ['run', 'row', 'squat', 'curl', 'bench'].includes(act) ? smoothstep(settled, 0.8, 1) : 0, wave = calm ? 0.5 : 0.5 - 0.5 * Math.cos(time * { row: 2.5, squat: 2.1, curl: 2.4, bench: 2.2 }[act]), rep = effort && act !== 'run' ? wave * effort : 0;
    const running = act === 'run' ? effort : 0, rowing = act === 'row' ? effort : 0, dip = act === 'squat' ? rep : 0, down = smoothstep(benched, 0.05, 0.75);
    const ease = 1 - Math.exp(-dt * 6);
    hands = lerp(hands, act === 'read' && settled > 0.8 && !with_ ? smoothstep(settled, 0.8, 1) : 0, calm ? 1 : ease); if (hands < 0.004) hands = 0;
    hugging = lerp(hugging, cup && settled > 0.8 ? 1 : 0, calm ? 1 : ease); if (hugging < 0.004) hugging = 0;
    chat = lerp(chat, talking && !calm ? 1 : 0, ease); sway = lerp(sway, music && !walking && !bed ? 1 : 0, 1 - Math.exp(-dt * 2));
    const breathe = calm ? 0 : Math.sin(time * (asleep > 0.5 ? 1.15 : 1.9));

    /* Whole-body placement */
    if (walking || settled === 0) startHeading = walker.heading;
    from.set(walker.x, ground(walker.x, walker.z) + 0.002 + house.rug(walker.x, walker.z), walker.z);
    facing.setFromAxisAngle(up, startHeading); root.position.copy(from);
    // Up first, then across, then down, so it clears the edge of whatever it lands on.
    const hop = (k, height) => { root.position.lerpVectors(from, to, smoothstep(k, 0.28, 0.9)); root.position.y = lerp(from.y, to.y, smoothstep(k, 0, 0.42)) + Math.sin(Math.PI * k) * height; };
    // Seated and in company, it turns a little towards whoever it is with.
    let side = 0;
    if (partner && !walking && bed === 0) side = clamp(Math.atan2(Math.sin(Math.atan2(partner.x - root.position.x, partner.z - root.position.z) - spot.yaw), Math.cos(Math.atan2(partner.x - root.position.x, partner.z - root.position.z) - spot.yaw)), -1.3, 1.3);
    turned = lerp(turned, side, 1 - Math.exp(-dt * 4));
    if (!walking) {
      if (spot.at) to.fromArray(spot.at);
      if (rolls) { zone.seatAt(to); hop(mount, 0.2); facing.slerp(yawed(zone.seatYaw()), smoothstep(work, 0, 0.3)); }
      else if (pose === 'work') { hop(mount, 0.2); facing.slerp(yawed(spot.yaw + turned * 0.14), smoothstep(work, 0, 0.4)); }
      else if (pose === 'lounge') { hop(lounge, 0.22); facing.slerp(yawed(spot.yaw + turned * 0.24), smoothstep(seat, 0, 0.4)); }
      else if (pose === 'lie') { hop(lie, 0.5); facing.slerp(bedwards.setFromAxisAngle(up, spot.yaw).multiply(lying), smoothstep(bed, 0.15, 0.65)); }
      else if (pose === 'bench') { hop(down, 0.3); facing.slerp(bedwards.setFromAxisAngle(up, spot.yaw).multiply(flat), smoothstep(benched, 0.15, 0.7)); }
      else if (pose === 'perch') { hop(perching, 0.2); facing.slerp(yawed(spot.yaw), smoothstep(settled, 0, 0.3)); }
      else facing.slerp(yawed(spot.yaw), settled);
      walker.heading = pose === 'lie' || pose === 'bench' ? 0 : spot.yaw;
      if (rowing) root.position.z += (rep - 0.5) * -0.3 * rowing;   // the seat slides along its rail
    }
    // Two small bounces hello, unless it is in bed.
    const bounce = calm || bed > 0 ? 0 : Math.abs(Math.sin((1 - greeting / GREETING) * Math.PI * 3)) * hello;
    root.position.y += bounce * 1.1 * U; root.quaternion.copy(facing);

    if (look.faces) {
      const dx = walker.x - wasX, dz = walker.z - wasZ, moved = Math.hypot(dx, dz), turn = walking && moved > 1e-5 && moved < 0.2 ? Math.atan2(dx, dz) - walker.heading : walking ? yaw : 0;
      yaw += Math.atan2(Math.sin(turn - yaw), Math.cos(turn - yaw)) * (calm ? 1 : 1 - Math.exp(-dt * 9)); figure.rotation.y = yaw; wasX = walker.x; wasZ = walker.z;
    }

    /* Sideways scuttle: feet step in alternate pairs and the body rocks over them */
    const pace = Math.max(calm ? 0 : running, Math.min(1, walker.speed / 0.55)), ahead = look.faces || running > 0;
    stride += (walker.speed * (legs.length === 2 ? 17 : 24) + (calm ? 0 : running * 12)) * dt;
    legs.forEach(({ g, x, z }, i) => {
      const phase = stride + (i % 2) * Math.PI, swing = Math.sin(phase) * 0.42 * pace;
      g.rotation.z = walker.climbing || ahead ? 0 : swing * walker.side; if (dip) g.rotation.z = Math.sign(x) * dip * 0.42;
      g.rotation.x = (ahead ? swing * 1.5 : walker.climbing ? swing * 0.6 : 0) - lounge * 1.5;            // legs straight out when it lounges
      g.position.set(x * U, foot * U + Math.max(0, Math.cos(phase)) * 0.55 * U * pace + lounge * 0.7 * U, lerp(z * U, FRONT - 0.6 * U, lounge));
      if (!joy) return;
      const shift = beat * 0.45 * U; g.position.x += shift; g.rotation.z = -Math.asin(shift / (2 * U));   // the foot stays put while the body moves over it
      if ((i < legs.length / 2) === beat > 0) g.position.y += Math.abs(beat) * 0.6 * U;                    // and the others tap
    });
    const push = Math.max(...[mount, lounge, lie, perch].map((v) => v * (1 - v))) * 4, squash = 1 + breathe * 0.008 + push * 0.05, groove = calm ? 0 : Math.sin(time * 4.2) * sway * (1 - joy);
    body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    body.position.set(beat * 0.45 * U, foot * U + Math.abs(Math.sin(stride)) * 0.35 * U * pace + (Math.abs(beat) * 0.3 + Math.abs(groove) * 0.18 - dip * 1.15) * U, -dip * 0.5 * U);
    body.rotation.z = -beat * 0.06 + groove * 0.045 + Math.sin(stride) * 0.05 * pace + (calm ? 0 : (Math.sin(time * 9) * 0.035 * hello + Math.sin(time * 5.1) * 0.02 * chat) * (1 - bed));
    const looking = act === 'look' ? settled : 0; body.rotation.x = atWork * 0.05 - lounge * 0.04 + looking * 0.12 + running * 0.09 + dip * 0.16 + rowing * (0.22 - rep * 0.42);

    /* Arms */
    const press = act === 'press' || does === 'dimmer' ? (task?.acts && inPlace ? smoothstep(t, 0, 0.45) * (1 - smoothstep(t, 0.6, 1)) : act === 'press' && !task?.acts ? smoothstep(calm ? 1 : Math.sin(time * 1.3), -0.4, 0.5) * smoothstep(settled, 0.8, 1) : 0) : 0;
    const busy = atWork * (1 - press) * (1 - hugging) * (with_ ? 0.15 : 1), burst = calm ? 0 : (does === 'work' ? 1 : smoothstep(Math.sin(time * 0.7) + Math.sin(time * 1.9) * 0.4, -0.7, 0)) * busy, typing = act === 'type' || act === 'tinker';
    const reading = hands, forward = Math.max(atWork, reading, hugging * lounge * 0.9);
    const flip = calm ? 0 : does === 'read' ? smoothstep((t * 2.6) % 1, 0.4, 0.75) : smoothstep((time % 13) / 13, 0.88, 1), turning = Math.sin(Math.PI * flip) * reading;   // now and then it lets go to turn a page
    const sip = hugging * (calm ? 0.2 : smoothstep(Math.sin(time * 0.8), 0.55, 0.95) * (1 - chat));
    const working = smoothstep(settled, 0.8, 1), reach = { press: 1, brew: 1, mix: 0, fridge: 0, tend: 1, water: 1 }[act];
    arms.forEach((arm, i) => {
      const s = i ? 1 : -1, leaf = i ? turning : 0, tap = Math.max(0, Math.sin(time * (act === 'tinker' ? 7 : 14) + i * 2.3)) * 0.55 * U * (typing ? burst : 0);
      arm.position.set(s * lerp(6, lerp(2.7, 4.535, reading), forward) * U - smoothstep(leaf, 0.72, 1) * 0.7 * U, (3 + atWork * 0.27 - reading * 0.85 + smoothstep(leaf, 0, 0.8) * 1.5) * U + tap, forward * (FRONT + 1.4 * U));
      arm.rotation.set(0, -s * forward * Math.PI / 2, s * reading * 0.18 + s * (1 - forward) * (Math.sin(stride + i * Math.PI) * 0.16 * pace + push * 0.3), 'YXZ');
      if (act === 'write' && i && atWork) { arm.position.x += Math.sin(time * 5) * 0.5 * U * burst - 0.6 * U * atWork; arm.position.z += Math.sin(time * 1.1) * 0.35 * U * burst; }
      if (sip && i) { arm.position.x = lerp(arm.position.x, 1.7 * U, sip); arm.position.y += sip * 1.15 * U; arm.rotation.z += sip * 0.2; }
      if (does === 'dimmer' && !i) {                                            // reaches over to the dimmer beside the keyboard
        arm.position.x = lerp(arm.position.x, -6.34 * U, press); arm.position.y = lerp(arm.position.y, (3.06 + smoothstep(Math.abs(t - 0.52), 0.03, 0.14)) * U, press);
      } else if (reach === i && !walking) {
        const k = act === 'press' ? press : working, far = spot.reach ?? 0.6, wave = calm ? 0 : Math.sin(time * (act === 'mix' ? 1.9 : 1.4));
        arm.position.x += s * k * (far + (act === 'mix' || act === 'tend' ? wave * 0.35 : 0)) * U;
        if (act !== 'press') { arm.position.y += k * ((spot.lift ?? 1) + wave * (act === 'mix' ? 1.1 : act === 'water' ? 0.2 : 0.45)) * U; arm.rotation.z += s * k * (act === 'mix' ? 0.3 : 0.12); arm.position.z += k * (act === 'mix' ? 0.6 : 0) * U; }
      } else if (does === 'record' && !i && zone?.tonearm) {                    // hand on the bend of the tonearm, moving with it
        grip.set(-0.02, 0, 0.19).applyEuler(zone.tonearm.rotation).add(zone.tonearm.position);
        const hold = smoothstep(t, 0.04, 0.2) * (1 - smoothstep(t, 0.86, 1)), y = body.position.y + root.position.y;
        arm.position.x = lerp(arm.position.x, grip.x - root.position.x + 1.8 * U, hold); arm.position.y = lerp(arm.position.y, grip.y + 0.006 + U - y, hold); arm.position.z = lerp(arm.position.z, grip.z - root.position.z, hold);
      }
      if (effort) {
        // Where the hands go: pumping, on the handle, under the bar, or one dumbbell each.
        const pump = Math.sin(stride + i * Math.PI) * (calm ? 0 : 1), curl = calm ? 0.5 : 0.5 - 0.5 * Math.cos(time * 2.4 + i * Math.PI);
        const [x, y, z, inward] = { run: [5.3, 3.6 + pump * 0.5, 1.2 + pump * 1.7, 0.5], row: [2.5, 3.5, FRONT / U + 3.0 - rep * 2.2, 1], squat: [3.6, 4.7, FRONT / U + 0.9, 1], curl: [5.0, 2.3 + curl * 2.4, 1.6 + Math.sin(curl * Math.PI) * 1.8, 0.8], bench: [3.6, 4.3, FRONT / U + 0.9 + rep * 2.0, 1] }[act];
        arm.position.x = lerp(arm.position.x, s * x * U, effort); arm.position.y = lerp(arm.position.y, y * U, effort); arm.position.z = lerp(arm.position.z, z * U, effort); arm.rotation.set(0, lerp(arm.rotation.y, -s * inward * Math.PI / 2, effort), lerp(arm.rotation.z, 0, effort), 'YXZ');
      }
      // Hands go along with what it is saying.
      if (chat && !reading && (i || !hugging)) { const say = chat * Math.max(0, Math.sin(time * 3.1 + i * 2)); arm.position.y += say * 1.1 * U; arm.rotation.z += s * say * 0.35 * (1 - forward); }
      // A quick wiggle of both arms in the middle of the dance.
      if (joy) {
        const lifted = (calm ? 0.55 : 0.35 + Math.sin(danced * DANCE * 17 + i * 1.6) * 0.3) * (calm ? 1 : smoothstep(danced, 0.25, 0.4) * (1 - smoothstep(danced, 0.7, 0.85)));
        arm.position.y += Math.sin(lifted) * 1.8 * U; arm.position.x += s * Math.sin(lifted) * 0.9 * U; arm.rotation.z += s * lifted;
      }
      // Waves with the arm nearest the room.
      if (hello && bed === 0 && !press && act !== 'record' && !hugging && i === (rolls ? 0 : 1)) {
        const lifted = calm ? 0.9 : 0.95 + Math.sin(time * 13) * 0.28;
        grip.set(s * (5.4 + 1.5 * Math.cos(lifted)) * U, (3.6 + 1.5 * Math.sin(lifted)) * U, 0);
        arm.position.lerp(grip, hello); arm.rotation.set(0, lerp(arm.rotation.y, 0, hello), lerp(arm.rotation.z, s * lifted, hello), 'YXZ');
      }
    });

    /* Eyes: glance about, blink, close */
    const peek = bed > 0.5 ? hello : 0, glad = Math.max(joy, sway * 0.55 * (bed ? 0 : 1), (1 - peek) * hello * (bed > 0.5 ? 0 : 1));   // one eye opens in bed, both smile otherwise
    const glance = partner ? clamp(Math.sin(turned) * 1.6, -1, 1) : Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1) * 0.35, lookUp = partner ? 1 : smoothstep(Math.sin(time * 0.23 + 2), 0.86, 0.97);
    if (!calm) blink -= dt;
    if (blink < 0) blink = 2.2 + Math.random() * 4.5;
    const closed = Math.max(smoothstep(bed, 0.5, 0.75), blink < 0.16 ? Math.sin(blink / 0.16 * Math.PI) : 0);
    eyes.forEach((m, i) => {
      const shut = Math.max(closed * (1 - (i ? peek * 0.7 : 0)), glad * (eye.smile ?? 0.62));
      m.scale.set(1 + shut * (eye.look > 0.5 ? 0.7 : 0.05), lerp(1, 0.16, shut), 1);
      m.position.x = ((i ? eye.x : -eye.x) + (glance - (walking && !look.faces ? walker.side * 0.4 : act === 'record' || act === 'mix' ? 0.5 : 0)) * eye.look) * U;
      m.position.y = (eye.y - ((atWork + reading) * 0.45 * (1 - lookUp * 0.7) + closed * 0.3 * asleep + looking * 0.4) * Math.min(1, eye.look + 0.2)) * U;
    });
    look.animate?.({ time, calm, asleep, speed: pace, joy: Math.max(joy, sway * 0.3), talking: chat, glance, turned: partner ? turned : 0, lounge, lie, work: mount, stride, hello });

    /* Things it holds */
    book.visible = reading > 0.01; book.scale.setScalar(Math.max(0.001, reading * 1.15));
    page.rotation.z = lerp(0.24, Math.PI - 0.24, smoothstep(flip, 0.3, 1)); page.visible = flip > 0.3 && flip < 1;
    const [left, right] = arms;
    if ((mug.visible = hugging > 0.05)) { mug.position.set(right.position.x - 0.3 * U, right.position.y + 0.5 * U, right.position.z + (forward > 0.5 ? 2.3 : 1.6) * U); mug.scale.setScalar(hugging); mug.rotation.x = -sip * 0.55; }
    if ((vial.visible = act === 'mix' && settled > 0.8)) { vial.position.set(left.position.x - 2.4 * U, left.position.y + 1.2 * U, left.position.z + 0.6 * U); vial.rotation.set(0.1, 0, 0.35 + (calm ? 0 : Math.sin(time * 1.9) * 0.45)); }
    if ((pen.visible = act === 'write' && atWork > 0.6 && !hugging && !with_)) pen.position.set(right.position.x - 0.5 * U, right.position.y - 0.8 * U, right.position.z + 2.1 * U);
    if ((can.visible = act === 'water' && settled > 0.8)) { can.position.set(right.position.x + 1.8 * U, right.position.y + 1.4 * U, right.position.z); can.rotation.z = -0.3 - (calm ? 0 : Math.max(0, Math.sin(time * 1.4)) * 0.4); }

    const [hx, hy, hz] = [(left.position.x + right.position.x) / 2, right.position.y, right.position.z + 1.5 * U];
    if ((bar.visible = effort > 0 && (act === 'squat' || act === 'bench'))) bar.position.set(hx, hy + 0.1 * U, hz);
    if ((oar.visible = rowing > 0)) oar.position.set(hx, hy, hz);
    bells.forEach((g, i) => { if ((g.visible = effort > 0 && act === 'curl')) g.position.set(arms[i].position.x, arms[i].position.y, arms[i].position.z + 1.5 * U); });

    if ((says.visible = chat > 0.05)) { says.position.set(0, (foot + TOP + 0.6) * U + body.position.y - foot * U, 0); says.scale.set(0.3, 0.24, 1).multiplyScalar(chat * (1 + Math.sin(time * 6) * 0.04)); }
    light.follow(house.lightOf(plan.nodes[walker.node].zone), last === null || calm ? 1 : 1 - Math.exp(-dt * 7)); last = place;
    root.updateMatrixWorld(); middle.set(0, TOP * 0.45 * U, 0).applyMatrix4(body.matrixWorld);
    return { asleep, busy: { station: name, zone: plan.nodes[walker.node].zone, burst: typing || act === 'write' || act === 'mix' ? Math.max(burst, act === 'mix' ? working * (does === 'work' ? 1 : 0.8) : 0) : act === 'brew' || act === 'tend' || act === 'press' ? working : effort && !calm ? effort : 0, phase: rowing ? (0.5 - rep) * 0.3 : 0, settled: walking ? 0 : settled, breathe } };
  }
  return { who, root, middle, update, dance() { dancing = DANCE; }, get speaking() { return says.visible; }, get dancing() { return dancing > 0; } };
}
