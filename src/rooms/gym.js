import * as THREE from 'three';
import { V, TAU, box, canvas, cushion, projectUV, rod, tube } from './parts.js';
import { boards } from '../textures.js';

// The gym: rubber floor, blond wood and black iron. What somebody is lifting is in their hands,
// so the rack and the bench give up their bar while it is being used.
const disc = (r, thick, sides = 36) => new THREE.CylinderGeometry(r, r, thick, sides);
export const PLATES = ['#d2543a', '#2f6fd0', '#e0b13c'];

export const gym = { build(kit, zone) {
  const { put, tint, lathe, frame, materials, mesh, mover, lamp, shines, std } = kit, [x0, x1, z0, z1] = zone.box;
  const flecked = canvas(256, 256, (c, w, h) => { c.fillStyle = '#3d4045'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1300; i++) { c.fillStyle = ['#565a60', '#6d7378', '#2c2f33', '#8b7a4a'][i % 4]; c.fillRect((i * 97.3) % w, (i * 53.9 + (i * i) % 31) % h, 2, 2); } }); flecked.wrapS = flecked.wrapT = THREE.RepeatWrapping;
  materials({
    rubber: { map: flecked, roughness: 0.95 }, birch: { map: boards([214, 180, 132], { count: 7, contrast: 0.16 }), roughness: 0.5 }, iron: { color: 0x22252a, roughness: 0.45, metalness: 0.4 }, chrome: { color: 0xd0d4d6, roughness: 0.2, metalness: 0.9 },
    pad: { color: 0x9c3f2c, roughness: 0.5 }, belt: { color: 0x17191c, roughness: 0.85 }, line: { color: 0xe8e2d2, roughness: 0.9 }, tubes: { color: 0xffffff, emissive: 0xfff1d8, emissiveIntensity: 1 }, water: { color: 0x9fd4e8, roughness: 0.08, transparent: true, opacity: 0.55, depthWrite: false },
  });
  kit.face(kit.rect(0, x1 - x0, 0, z1 - z0), 'rubber', { at: V(x0, 0, z1), u: V(x1 - x0, 0, 0), v: V(0, 0, -(z1 - z0)) });
  for (const [x, z, w, d] of [[20.6, 9.75, 1.25, 1.1], [18.3, 10.35, 1.15, 1.6]]) put('birch', projectUV(box(w, 0.02, d, 0.004), 0.8), x, 0.011, z);   // lifting platforms

  /* Treadmill: the belt runs with whoever is on it */
  const T = frame(18.95, 0, 7.62); T('iron', box(1.4, 0.09, 0.6, 0.03), 0, 0.065, 0); for (const s of [-1, 1]) { T('birch', projectUV(box(1.36, 0.03, 0.07, 0.008), 0.8), 0, 0.122, s * 0.265); T('chrome', rod(V(0.5, 0.1, s * 0.27), V(0.62, 0.84, s * 0.27), 0.016)); T('iron', rod(V(0.62, 0.78, s * 0.27), V(0.2, 0.7, s * 0.27), 0.016)); T('iron', disc(0.05, 0.05).rotateX(Math.PI / 2), -0.66, 0.08, s * 0.27); }
  T('iron', box(0.05, 0.2, 0.52, 0.015).rotateZ(-0.3), 0.64, 0.84, 0);
  const marks = canvas(256, 64, (c) => { c.fillStyle = '#17191c'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#4a4e54'; for (let i = 0; i < 4; i++) c.fillRect(i * 64 + 20, 0, 5, 64); }); marks.wrapS = THREE.RepeatWrapping; const belt = mesh(std({ map: marks, roughness: 0.85 }), new THREE.PlaneGeometry(1.26, 0.44).rotateX(-Math.PI / 2), kit.root); belt.position.set(18.93, 0.1325, 7.62);
  const readout = canvas(200, 80, (c) => { c.fillStyle = '#10151a'; c.fillRect(0, 0, 200, 80); c.fillStyle = '#ffb35c'; for (let i = 0; i < 16; i++) c.fillRect(12 + i * 11, 66 - (18 + 30 * Math.abs(Math.sin(i * 0.7))), 7, 18 + 30 * Math.abs(Math.sin(i * 0.7))); }), display = std({ map: readout, emissive: 0xffffff, emissiveMap: readout, emissiveIntensity: 0.4 }); { const m = mesh(display, new THREE.PlaneGeometry(0.4, 0.14).rotateY(-Math.PI / 2), kit.root); m.position.set(18.95 + 0.606, 0.86, 7.62); m.rotation.z = -0.3; }

  /* Rowing machine: rail, flywheel, a seat that slides and a handle on its chain */
  const R = frame(19.5, 0, 0); R('chrome', box(0.07, 0.05, 1.3, 0.012), 0, 0.21, 9.98); R('iron', box(0.34, 0.03, 0.06, 0.01), 0, 0.02, 9.42); R('iron', rod(V(0, 0.02, 9.42), V(0, 0.2, 9.45), 0.018)); R('iron', box(0.4, 0.03, 0.06, 0.01), 0, 0.02, 10.86); R('iron', rod(V(0, 0.02, 10.86), V(0, 0.2, 10.62), 0.018)); R('birch', projectUV(disc(0.24, 0.08, 44).rotateZ(Math.PI / 2), 0.8), 0, 0.3, 10.76); R('iron', new THREE.TorusGeometry(0.24, 0.022, 10, 48).rotateY(Math.PI / 2), 0, 0.3, 10.76); for (const s of [-1, 1]) { R('chrome', new THREE.TorusGeometry(0.13, 0.008, 8, 40).rotateY(Math.PI / 2), s * 0.043, 0.3, 10.76); R('iron', box(0.1, 0.016, 0.19, 0.006).rotateX(-0.7), s * 0.12, 0.18, 10.4); }
  const slide = new THREE.Group(); slide.position.set(19.5, 0, 9.82); mover(slide); mesh('pad', projectUV(cushion(0.3, 0.24, 0.05, undefined, { rim: 0.05, segments: 16 })), slide).position.y = 0.25; mesh('iron', box(0.16, 0.04, 0.16, 0.01), slide).position.y = 0.24;
  const fan = new THREE.Group(); fan.position.set(19.545, 0.3, 10.76); mover(fan); for (let i = 0; i < 6; i++) mesh('iron', new THREE.BoxGeometry(0.004, 0.2, 0.02), fan).rotation.x = i * Math.PI / 6;
  const grip = mesh('birch', new THREE.CylinderGeometry(0.013, 0.013, 0.34, 14).rotateZ(Math.PI / 2), kit.root); grip.userData.shine = true;

  // A bar with its plates, lying along x
  const loaded = (parent, half, small = 1) => { const g = new THREE.Group(); mesh('chrome', new THREE.CylinderGeometry(0.0095, 0.0095, half * 2, 12).rotateZ(Math.PI / 2), g); for (const s of [-1, 1]) PLATES.slice(0, 2).forEach((tone, i) => { const m = mesh('dyed', tint(disc((0.125 - i * 0.03) * small, 0.026, 32).rotateZ(Math.PI / 2), tone), g); m.position.x = s * (half - 0.09 + i * 0.03); }); mover(g); return g; };
  /* Rack */
  const K = frame(20.6, 0, 10.42); for (const s of [-1, 1]) { K('iron', box(0.055, 1.28, 0.055, 0.006), s * 0.5, 0.64, 0); K('iron', box(0.055, 0.045, 0.2, 0.006), s * 0.5, 0.024, 0); K('chrome', box(0.05, 0.03, 0.08, 0.004), s * 0.5, 0.5, -0.05); for (let i = 0; i < 9; i++) K('chrome', disc(0.006, 0.057, 8).rotateX(Math.PI / 2), s * 0.5, 0.3 + i * 0.11, 0); for (const [i, tone] of PLATES.entries()) K('dyed', tint(disc(0.11 - i * 0.02, 0.026, 32).rotateZ(Math.PI / 2), tone), s * 0.56, 0.32 + i * 0.25, 0.0); } K('birch', projectUV(box(1.06, 0.07, 0.06, 0.008), 0.8), 0, 1.27, 0); K('iron', box(1.0, 0.035, 0.035, 0.005), 0, 0.06, 0);
  const racked = loaded(kit, 0.6); racked.position.set(20.6, 0.53, 10.36);

  /* Dumbbells, light to heavy, on two shelves */
  const D = frame(20.6, 0, 7.32); for (const s of [-1, 1]) D('birch', projectUV(box(0.04, 0.72, 0.36, 0.008), 0.8, 'y'), s * 0.48, 0.36, 0); for (const [y, w] of [[0.24, 0.02], [0.56, -0.04]]) { D('iron', box(0.93, 0.02, 0.28, 0.004).rotateX(0.22), 0, y, w); for (let i = 0; i < 5; i++) { const x = -0.36 + i * 0.18, k = (y < 0.4 ? 1.2 : 0.85) + i * 0.05, bell = (m, g, dz = 0) => D(m, g.rotateX(0.22), x, y + 0.045 * k + dz * -0.22, w + dz); bell('chrome', disc(0.009, 0.16, 10).rotateX(Math.PI / 2)); for (const s of [-1, 1]) bell('dyed', tint(new THREE.CylinderGeometry(0.036 * k, 0.036 * k, 0.05, 6).rotateX(Math.PI / 2), PLATES[i % 3]), s * 0.065); } }

  /* Bench press */
  const B = frame(18.3, 0, 10.4); B('pad', projectUV(box(0.34, 0.075, 1.2, 0.03), 4), 0, 0.322, 0); B('birch', projectUV(box(0.28, 0.025, 1.12, 0.005), 0.8, 'z'), 0, 0.275, 0); for (const z of [-0.46, 0.46]) { B('iron', box(0.05, 0.26, 0.05, 0.006), 0, 0.14, z); B('iron', box(0.36, 0.03, 0.055, 0.008), 0, 0.034, z); }
  for (const s of [-1, 1]) { B('iron', box(0.045, 0.82, 0.045, 0.006), s * 0.37, 0.41, -0.62); B('chrome', box(0.04, 0.03, 0.075, 0.004), s * 0.37, 0.7, -0.58); } B('iron', box(0.78, 0.035, 0.035, 0.005), 0, 0.2, -0.62); const bar = loaded(kit, 0.56); bar.position.set(18.3, 0.732, 9.83);

  /* Somewhere to sit, towels, water, a ball */
  const S = frame(16.78, 0, 9.42); S('birch', projectUV(box(0.36, 0.05, 1.68, 0.012), 0.8, 'z'), 0, 0.36, 0); for (const z of [-0.7, 0, 0.7]) { S('iron', box(0.3, 0.02, 0.04, 0.004), 0, 0.012, z); S('iron', box(0.04, 0.33, 0.04, 0.004), 0, 0.17, z); }
  for (let i = 0; i < 3; i++) S('dyed', tint(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 20).rotateZ(Math.PI / 2), ['#efe6d6', '#c9d6d2', '#efe6d6'][i]), 0, i === 2 ? 0.505 : 0.43, i === 2 ? 0.02 : -0.03 + i * 0.095);
  put('birch', projectUV(disc(0.14, 0.56), 0.8), 16.78, 0.28, 11.45); put('water', new THREE.CylinderGeometry(0.115, 0.115, 0.26, 32), 16.78, 0.76, 11.45); put('chrome', new THREE.TorusGeometry(0.117, 0.01, 8, 36).rotateX(Math.PI / 2), 16.78, 0.63, 11.45); put('chrome', disc(0.12, 0.02), 16.78, 0.9, 11.45); put('chrome', rod(V(16.9, 0.5, 11.45), V(16.96, 0.5, 11.45), 0.012));
  put('pad', new THREE.SphereGeometry(0.235, 36, 26), 18.3, 0.235, 11.55); for (let i = -2; i <= 2; i++) { const y = i * 0.07; put('iron', new THREE.TorusGeometry(Math.sqrt(0.2365 ** 2 - y * y), 0.003, 6, 48).rotateX(Math.PI / 2), 18.3, 0.235 + y, 11.55); }
  put('pad', projectUV(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 24).rotateX(Math.PI / 2), 4), 17.35, 0.065, 11.5, 0.5);   // a mat, rolled up

  /* Two hoops of light on thin posts */
  for (const [x, z] of [[17.4, 11.75], [21.1, 11.75]]) { put('iron', rod(V(x, 0, z), V(x, 1.5, z), 0.011)); put('iron', disc(0.1, 0.02), x, 0.012, z); put('tubes', new THREE.TorusGeometry(0.15, 0.013, 10, 44), x, 1.64, z, Math.PI / 4); lamp(x, 1.6, z - 0.1, { color: 0xffe9cc, power: 2.9, reach: 5.6 }); } lamp(18.95, 1.7, 7.4, { color: 0xffe9cc, power: 2.1, reach: 4.8 }); shines('tubes', { low: 0.15, high: 1.6 });

  let spin = 0;
  return { rugs: [[20.6, 9.75, 0.62, 0.55, 0.021], [18.3, 10.35, 0.57, 0.8, 0.021]], stations: {
    run({ busy, dt }) { marks.offset.x = (marks.offset.x + dt * busy * 1.5) % 1; display.emissiveIntensity = 0.35 + busy * 0.8; },
    row({ settled, phase = 0, busy, dt }) { slide.position.z = 9.82 + phase; spin += dt * (busy ? 5 + phase * 8 : 0); fan.rotation.x = spin; grip.visible = settled < 0.8; grip.position.set(19.5, 0.44, 10.62); },
    squat({ settled }) { racked.visible = settled < 0.8; },
    press({ settled }) { bar.visible = settled < 0.8; },
  } };
} };
