import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Routine, FACING, PIXEL as U, NOOK, ground } from './routine.js';
import { RUG, SEATED } from './room.js';
import { noise } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { smoothstep, lerp } = THREE.MathUtils;

// Built on the terminal mascot's own pixel grid: a body 12 wide and 8 tall, arms 2 out to
// each side, eyes 1 by 2, and four feet 1 by 2 in two pairs. U is the size of one pixel.
const DEPTH = 7 * U, FRONT = DEPTH / 2;

// Fine-grained clay: matte, with a slight unevenness that catches the light.
function clay() {
  const size = 128, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = (i / size) | 0;
    data.fill(150 * noise(x / 8, y / 8, 16) + 105 * noise(x / 2, y / 2, 64), i * 4, i * 4 + 4);
  }
  const bumpMap = new THREE.DataTexture(data, size, size);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.magFilter = THREE.LinearFilter; bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.generateMipmaps = true; bumpMap.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ color: 0xdc845f, roughness: 0.78, bumpMap, bumpScale: 0.35, envMapIntensity: 1.2 });
}

export function createCharacter(room) {
  const skin = clay();
  const block = (w, h, d, r, material = skin) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w * U, h * U, d * U, 5, r * U), material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };

  // `root` sits on the ground between the feet; `body` holds everything above them.
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = block(12, 8, 7, 1.15);
  torso.position.y = 4 * U;
  body.add(torso);

  const dark = new THREE.MeshStandardMaterial({ color: 0x17100e, roughness: 0.35 });
  const eyes = [-1, 1].map((side) => {
    const eye = block(1, 2, 0.5, 0.24, dark);
    eye.castShadow = false;
    eye.position.set(side * 3.5 * U, 5 * U, FRONT);
    body.add(eye);
    return eye;
  });
  // Each arm is 4 long but half of it stays inside the body until it reaches for something.
  const arms = [-1, 1].map((side) => {
    const arm = block(4, 2, 2.4, 0.6);
    arm.position.set(side * 6 * U, 3 * U, 0);
    body.add(arm);
    return arm;
  });
  const LEGS = [-4.5, -2.5, 2.5, 4.5];
  const legs = LEGS.map((x) => {
    const leg = new THREE.Group(), foot = block(1.1, 2.6, 1.7, 0.4);
    foot.position.y = -0.7 * U;   // the top 0.6 is tucked into the body
    leg.add(foot);
    leg.position.x = x * U;
    root.add(leg);
    return leg;
  });

  // The book it reads on the sofa.
  const book = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.9 });
  const cover = new THREE.MeshStandardMaterial({ color: 0x4f5a4b, roughness: 0.75 });
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.18).translate(side * 0.065, 0.004, 0), paper),
      new THREE.Mesh(new THREE.BoxGeometry(0.137, 0.005, 0.19).translate(side * 0.067, -0.005, 0), cover),
    );
    half.rotation.z = side * 0.22;
    half.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    book.add(half);
  }
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.178).rotateX(-Math.PI / 2).translate(0.064, 0.013, 0), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.9, side: THREE.DoubleSide }));
  book.add(page);
  // Out over the lap and well below its eyes, far edge raised so the pages face them.
  const TILT = 0.35, BOOK = V(0, 1.9 * U, FRONT + 3.5 * U);
  book.position.copy(BOOK); book.rotation.x = -TILT;
  body.add(book);

  const routine = new Routine('desk');
  const up = V(0, 1, 0), from = V(0, 0, 0), to = V(0, 0, 0), subject = V(0, 0, 0);
  const facing = new THREE.Quaternion(), wanted = new THREE.Quaternion();
  const yaw = (angle) => wanted.setFromAxisAngle(up, angle);
  // Asleep on its back, head on the pillow and tipped up enough to see its face.
  const RECLINE = 0.56;
  const lying = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    V(0, 0, -1), V(-Math.cos(RECLINE), Math.sin(RECLINE), 0), V(Math.sin(RECLINE), Math.cos(RECLINE), 0),
  ));
  // At the lamps and the wall switch: which arm reaches, and how many pixels further out.
  const REACH = { lamp: [1, 1.65], switch: [1, 0.55] };
  const GREETING = 1.7, DANCE = 3;
  let time = 0, stride = 0, blink = 3, startHeading = 0, greeting = 0, dancing = 0, danced = 1, joy = 0;
  const middle = V(0, 0, 0), grip = V(0, 0, 0);

  // `errand` is the visit it is on, if any. With `calm` it holds still between poses.
  function update(dt, calm, errand) {
    if (!calm) time += dt;
    greeting = Math.max(0, greeting - dt);
    if (greeting && routine.walking) routine.speed = 0;   // stops to say hello
    else routine.update(dt);
    const hello = greeting ? Math.sin(Math.PI * Math.min(1, (1 - greeting / GREETING) * 1.15)) : 0;
    const doing = errand?.inPosition(routine) ? errand.name : null, t = doing ? errand.t : 0;
    // A happy little shuffle once the music starts. It leans into each beat on planted feet.
    if (doing !== 'record') dancing = 0;
    else if (t === 1) dancing = Math.max(0, dancing - dt);
    if (dancing) danced = 1 - dancing / DANCE;
    // Eases out rather than snapping upright if the visit is cut short.
    joy = lerp(joy, dancing && t === 1 ? smoothstep(danced, 0, 0.12) * (1 - smoothstep(danced, 0.86, 1)) : 0, 1 - Math.exp(-dt * 25));
    if (joy < 0.002) joy = 0;
    const beat = calm ? 0 : Math.sin(danced * DANCE * Math.PI * 2 * 1.35) * joy;
    const press = /Lamp/.test(doing) ? smoothstep(t, 0, 0.45) * (1 - smoothstep(t, 0.6, 1)) : 0;
    const { place, walking, settled } = routine;
    const at = (name) => (!walking && place === name ? settled : 0);
    const desk = at('desk'), sofa = at('sofa'), bed = at('bed');
    // Desk: hop on, swivel round, then roll in. Each step waits until the last one is clear.
    const mount = smoothstep(desk, 0.04, 0.4), swivel = smoothstep(desk, 0.38, 0.72), rollIn = smoothstep(desk, 0.7, 0.95);
    const typing = smoothstep(desk, 0.93, 1);
    const lounge = smoothstep(sofa, 0.05, 0.8), reading = smoothstep(sofa, 0.8, 1);
    const lie = smoothstep(bed, 0.05, 0.72), asleep = smoothstep(bed, 0.75, 1);
    const breathe = calm ? 0 : Math.sin(time * (asleep > 0.5 ? 1.15 : 1.9));
    const perch = smoothstep(at('record'), 0.05, 1);

    const seatYaw = lerp(2.1, SEATED, swivel);   // parked facing whoever comes to sit down
    room.chair.position.x = lerp(0.76, 1.08, rollIn);
    room.seat.rotation.y = seatYaw;
    room.seat.position.y = swivel * U;                      // up one notch, to reach the keys

    /* Whole-body placement */
    if (walking || settled === 0) startHeading = routine.heading;
    const onRug = Math.min(RUG.w / 2 - Math.abs(routine.x - RUG.x), RUG.d / 2 - Math.abs(routine.z - RUG.z));
    from.set(routine.x, ground(routine.x, routine.z) + 0.002 + 0.02 * smoothstep(onRug, -0.12, 0.04), routine.z);
    facing.setFromAxisAngle(up, startHeading);
    root.position.copy(from);
    // Up first, then across, then down, so it clears the edge of whatever it lands on.
    const hop = (t, height) => {
      root.position.lerpVectors(from, to, smoothstep(t, 0.28, 0.9));
      root.position.y = lerp(from.y, to.y, smoothstep(t, 0, 0.42)) + Math.sin(Math.PI * t) * height;
    };
    if (desk > 0) {
      to.set(room.chair.position.x, 0.524 + room.seat.position.y, room.chair.position.z);
      hop(mount, 0.2);
      facing.slerp(yaw(seatYaw), smoothstep(desk, 0, 0.3));
      routine.heading = FACING.desk;
    } else if (sofa > 0) {
      to.set(5.17, 0.445 - 2 * U + 0.004, 2.61);
      hop(lounge, 0.22);
      facing.slerp(yaw(0.14), smoothstep(sofa, 0, 0.4));
      routine.heading = FACING.sofa;
    } else if (bed > 0) {
      to.set(0.8, NOOK.height + 0.44, 1.08);
      hop(lie, 0.5);
      facing.slerp(lying, smoothstep(bed, 0.15, 0.65));
      routine.heading = FACING.bed;
    } else if (perch > 0) {
      to.set(5.56, 0.662, 0.3);                            // on top of the console, beside the turntable
      hop(at('record'), 0.2);
      facing.slerp(yaw(FACING.record), smoothstep(settled, 0, 0.3));
      routine.heading = FACING.record;
    } else if (!walking) {
      facing.slerp(yaw(FACING[place]), smoothstep(settled, 0, 1));
      routine.heading = FACING[place];
    }
    // Two small bounces hello, unless it is in bed.
    const bounce = calm || bed > 0 ? 0 : Math.abs(Math.sin((1 - greeting / GREETING) * Math.PI * 3)) * hello;
    root.position.y += bounce * 1.1 * U;
    root.quaternion.copy(facing);

    /* Sideways scuttle: feet step in alternate pairs and the body rocks over them */
    const pace = Math.min(1, routine.speed / 0.55);
    stride += routine.speed * dt * 24;
    legs.forEach((leg, i) => {
      const phase = stride + (i % 2) * Math.PI;
      const swing = Math.sin(phase) * 0.42 * pace;
      leg.rotation.z = routine.climbing ? 0 : swing * routine.side;
      leg.rotation.x = (routine.climbing ? swing * 0.6 : 0) - lounge * 1.5;   // legs straight out on the sofa
      leg.position.y = 2 * U + Math.max(0, Math.cos(phase)) * 0.55 * U * pace + lounge * 0.7 * U;
      leg.position.z = lerp(i === 0 || i === 3 ? -1.1 * U : 1.1 * U, FRONT - 0.6 * U, lounge);
    });
    if (joy) legs.forEach((leg, i) => {
      const sway = beat * 0.45 * U, resting = (i < 2) === beat > 0;
      leg.position.x = LEGS[i] * U + sway;
      leg.rotation.z = -Math.asin(sway / (2 * U));          // the foot stays put while the body moves over it
      if (resting) leg.position.y += Math.abs(beat) * 0.6 * U;   // and the other pair taps
    });
    else legs.forEach((leg, i) => { leg.position.x = LEGS[i] * U; });
    const push = Math.max(...[mount, lounge, lie, perch].map((v) => v * (1 - v))) * 4;
    const squash = 1 + breathe * 0.008 + push * 0.05;
    body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    body.position.y = 2 * U + Math.abs(Math.sin(stride)) * 0.35 * U * pace + Math.abs(beat) * 0.3 * U;
    body.position.x = beat * 0.45 * U;
    body.rotation.z = -beat * 0.06 + Math.sin(stride) * 0.05 * pace + (calm ? 0 : Math.sin(time * 9) * 0.035 * hello * (1 - bed));
    body.rotation.x = typing * 0.05 - lounge * 0.04;

    /* Arms */
    const burst = calm ? 0 : (doing === 'computer' ? 1 : smoothstep(Math.sin(time * 0.7) + Math.sin(time * 1.9) * 0.4, -0.7, 0)) * typing * (1 - press);
    const forward = Math.max(typing, reading);
    // Now and then the right hand lets go to turn a page.
    const flip = calm ? 0 : doing === 'book' ? smoothstep((t * 2.6) % 1, 0.4, 0.75) : smoothstep((time % 13) / 13, 0.88, 1);
    const turning = Math.sin(Math.PI * flip) * reading;
    arms.forEach((arm, i) => {
      const side = i ? 1 : -1, leaf = i ? turning : 0;
      const tap = Math.max(0, Math.sin(time * 14 + i * 2.3)) * 0.55 * U * burst;
      arm.position.set(
        side * lerp(6, lerp(2.7, 4.535, reading), forward) * U - smoothstep(leaf, 0.72, 1) * 0.7 * U,
        (3 + typing * 0.27 - reading * 0.85 + smoothstep(leaf, 0, 0.8) * 1.5) * U + tap,
        forward * (FRONT + 1.4 * U),
      );
      arm.rotation.set(0, -side * forward * Math.PI / 2, side * reading * 0.18 + side * (1 - forward) * (Math.sin(stride + i * Math.PI) * 0.16 * pace + push * 0.3), 'YXZ');

      const [reachSide, reachOut] = REACH[place] ?? [];
      if (doing === 'deskLamp' && !i) {                    // reaches over to the dimmer beside the keyboard
        arm.position.x = lerp(arm.position.x, -6.34 * U, press);
        arm.position.y = lerp(arm.position.y, (3.06 + smoothstep(Math.abs(t - 0.52), 0.03, 0.14)) * U, press);
      } else if (press && side === reachSide) arm.position.x += side * press * reachOut * U;
      else if (doing === 'record' && !i) {                 // hand on the bend of the tonearm, moving with it
        grip.set(-0.02, 0, 0.19).applyEuler(room.tonearm.rotation).add(room.tonearm.position);
        const hold = smoothstep(t, 0.04, 0.2) * (1 - smoothstep(t, 0.86, 1));
        const y = body.position.y + root.position.y;
        arm.position.x = lerp(arm.position.x, grip.x - root.position.x + 1.8 * U, hold);
        arm.position.y = lerp(arm.position.y, grip.y + 0.006 + U - y, hold);
        arm.position.z = lerp(arm.position.z, grip.z - root.position.z, hold);
      }
      // A quick wiggle of both arms in the middle of the dance.
      if (joy) {
        const lifted = (calm ? 0.55 : 0.35 + Math.sin(danced * DANCE * 17 + i * 1.6) * 0.3) * (calm ? 1 : smoothstep(danced, 0.25, 0.4) * (1 - smoothstep(danced, 0.7, 0.85)));
        arm.position.y += Math.sin(lifted) * 1.8 * U; arm.position.x += side * Math.sin(lifted) * 0.9 * U; arm.rotation.z += side * lifted;
      }
      // Waves with the arm nearest the room.
      if (hello && bed === 0 && !(doing && press) && doing !== 'record' && i === (place === 'desk' && !walking ? 0 : 1)) {
        const lifted = calm ? 0.9 : 0.95 + Math.sin(time * 13) * 0.28;
        grip.set(side * (5.4 + 1.5 * Math.cos(lifted)) * U, (3.6 + 1.5 * Math.sin(lifted)) * U, 0);
        arm.position.lerp(grip, hello);
        arm.rotation.set(0, lerp(arm.rotation.y, 0, hello), lerp(arm.rotation.z, side * lifted, hello), 'YXZ');
      }
    });

    /* Eyes: glance about, blink, close */
    const peek = bed > 0.5 ? hello : 0, glad = Math.max(joy, (1 - peek) * hello * (bed > 0.5 ? 0 : 1));   // one eye opens in bed, both smile otherwise
    const glance = Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1), lookUp = smoothstep(Math.sin(time * 0.23 + 2), 0.86, 0.97);
    if (!calm) blink -= dt;
    if (blink < 0) blink = 2.2 + Math.random() * 4.5;
    const closed = Math.max(smoothstep(bed, 0.5, 0.75), blink < 0.16 ? Math.sin(blink / 0.16 * Math.PI) : 0);
    eyes.forEach((eye, i) => {
      const shut = Math.max(closed * (1 - (i ? peek * 0.7 : 0)), glad * 0.62);
      eye.scale.set(1 + shut * 0.7, lerp(1, 0.16, shut), 1);
      eye.position.x = ((i ? 3.5 : -3.5) + glance * 0.35 - (walking ? routine.side * 0.4 : doing === 'record' ? 0.5 : 0)) * U;
      eye.position.y = (5 - (typing * 0.45 + reading * 0.45) * (1 - lookUp * 0.7) - closed * 0.3 * asleep) * U;
    });

    /* Things it touches */
    book.visible = reading > 0.01;
    book.scale.setScalar(Math.max(0.001, reading * 1.15));
    page.rotation.z = lerp(0.24, Math.PI - 0.24, smoothstep(flip, 0.3, 1)); page.visible = flip > 0.3 && flip < 1;
    room.duvet.morphTargetInfluences[0] = smoothstep(bed, 0.5, 0.95) * (1 + breathe * 0.015);
    room.screenMaterial.emissiveIntensity = lerp(0.3, 1.15, rollIn);   // dims when nobody is there
    if (burst) room.type(dt * burst);

    root.updateMatrixWorld();
    subject.set(0, 6 * U, 0).applyMatrix4(root.matrixWorld);
    middle.set(0, 4 * U, 0).applyMatrix4(body.matrixWorld);
    return { subject, asleep, walking, settled, place };
  }

  // Skip straight to a place, used for the first frame and for reduced motion.
  function place(name) {
    Object.assign(routine, new Routine(name));
    routine.heading = startHeading = FACING[name];
  }

  return { root, routine, update, place, middle, greet() { greeting = GREETING; }, dance() { dancing = DANCE; }, get dancing() { return dancing > 0; } };
}
