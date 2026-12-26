import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRoom, SIZE, HEIGHT } from './room.js';
import { bakeSkyLight } from './bake.js';

const AZIMUTH = Math.PI / 4, POLAR = THREE.MathUtils.degToRad(60);

export function createScene(canvas, { mobile }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const room = buildRoom({ mobile });
  scene.add(room.root);

  // Ground: receives the room's shadow, plus a soft baked contact shadow.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
  // Only the sun reaches the ground; without this the indoor lamp would cast through the walls.
  ground.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', THREE.ShaderChunk.shadowmask_pars_fragment.replace(/NUM_POINT_LIGHT_SHADOWS/g, '0'));
  };
  ground.position.y = -0.245;
  ground.receiveShadow = true;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false }));
  contact.position.set(SIZE / 2, -0.242, SIZE / 2);
  contact.geometry.setAttribute('uv1', contact.geometry.attributes.uv);
  scene.add(ground, contact);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const surfaces = [...room.surfaces, {
    mesh: contact, normal: V(0, 1, 0), u: V(20, 0, 0), v: V(0, 0, -20), origin: V(SIZE / 2 - 10, -0.242, SIZE / 2 + 10),
  }];
  const maps = bakeSkyLight(renderer, scene, surfaces, mobile ? 64 : 128);
  surfaces.forEach(({ mesh }, i) => {
    if (mesh === contact) {
      mesh.material.alphaMap = maps[i];
      mesh.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.a *= smoothstep(0., .9, 1. - texture2D(alphaMap, vAlphaMapUv).g);');
      };
    } else mesh.material.aoMap = maps[i];
  });

  /* Lights */
  const sky = new THREE.HemisphereLight(0xffffff, 0xb9b2a8, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5;
  sun.target.position.set(SIZE / 2, HEIGHT / 3, SIZE / 2);
  const globe = new THREE.PointLight(0xffd2a0, 1, 0, 2);
  globe.position.copy(room.globeAt);
  globe.castShadow = true;
  globe.shadow.mapSize.setScalar(mobile ? 512 : 1024);
  globe.shadow.camera.near = 0.16; globe.shadow.camera.far = 10;
  globe.shadow.bias = -0.003; globe.shadow.normalBias = 0.03; globe.shadow.radius = 5;
  const bulbs = room.bulbsAt.map((at) => { const bulb = new THREE.PointLight(0xffc98f, 1, 0, 2); bulb.position.copy(at); bulb.position[at.z < 1 ? 'z' : 'x'] += 0.1; return bulb; });
  const screen = new THREE.PointLight(0x9fffc0, 1, 1.6, 2);
  screen.position.copy(room.screenAt);
  const desk = new THREE.SpotLight(0xffd3a1, 1, 0, 0.95, 0.75, 2);
  desk.position.copy(room.deskLampAt); desk.target.position.set(1.5, 0.7, 5.1);
  scene.add(sky, sun, sun.target, globe, ...bulbs, screen, desk, desk.target);

  // The two shadow maps take turns, one per frame.
  sun.shadow.autoUpdate = globe.shadow.autoUpdate = false;
  let lampShadow = true, frame = 0;

  // `on` holds how far each lamp is switched on, 0 to 1, on top of the automatic level.
  function light(env, dim, on) {
    const lamps = env.lamps * dim;
    scene.background.setRGB(...env.background, THREE.SRGBColorSpace);
    sun.color.setRGB(...env.sunColor);
    sun.intensity = env.sun * 6;
    sun.position.set(...env.direction).normalize().multiplyScalar(15).add(sun.target.position);
    sky.color.setRGB(...env.skyColor);
    sky.intensity = env.sky * (0.62 + 0.2 * env.day) + (1 - dim) * (1 - env.day) * 0.2;   // eyes adjust once the lamps are out
    scene.environmentIntensity = 0.03 + env.sky * 0.2;
    ground.material.opacity = 0.18 * Math.min(1, env.sun * 1.4) * env.day;
    contact.material.opacity = 0.18 + 0.12 * env.day;
    globe.intensity = 7.5 * lamps * on.floorLamp;
    for (const bulb of bulbs) bulb.intensity = 1.6 * env.lamps * (0.22 + 0.78 * dim) * on.wallLamp;   // stays on low as a night light
    desk.intensity = on.deskLamp;
    screen.intensity = 0.35 * room.screenMaterial.emissiveIntensity * (1 - env.day * 0.7);
    room.mat.shade.emissiveIntensity = (0.12 + 0.5 * lamps) * on.deskLamp;
    lampShadow = lamps * on.floorLamp > 0.1;
    room.mat.lava.emissiveIntensity = 0.25 + 1.1 * (1 - env.day);
    room.mat.globe.emissiveIntensity = 0.03 + (0.09 + 0.95 * Math.max(dim * 0.75, lamps)) * on.floorLamp;
    room.mat.bulb.emissiveIntensity = 0.05 + (0.4 + 1.3 * Math.max(dim * 0.75, lamps)) * on.wallLamp;
  }

  // Lower the resolution a step whenever a second of frames averages under about 48 a second.
  let ratio = renderer.getPixelRatio(), frames = 0, spent = 0, previous = 0;
  function keepSmooth() {
    const now = performance.now(), dt = (now - previous) / 1000;
    previous = now;
    if (dt > 0.4) return;   // a background tab says nothing about steady speed
    frames++; spent += dt;
    if (spent < 1) return;
    if (spent / frames > 0.021 && ratio > 1) renderer.setPixelRatio(ratio = Math.max(1, ratio - 0.25));
    frames = spent = 0;
  }

  /* Camera */
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  const centre = V(SIZE / 2 - 0.05, 1.3, SIZE / 2 - 0.05);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(centre);
  camera.position.setFromSphericalCoords(24, POLAR, AZIMUTH).add(centre);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.07, enablePan: false, rotateSpeed: 0.55, minZoom: 0.8, maxZoom: 5,
    minAzimuthAngle: AZIMUTH - 0.6, maxAzimuthAngle: AZIMUTH + 0.45, minPolarAngle: 0.92, maxPolarAngle: 1.36,
  });
  controls.update();

  // How much of the screen the room covers from the starting angle, in world units.
  const extent = (() => {
    const right = V(0, 0, 0), top = V(0, 0, 0), xs = [], ys = [];
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, top, V(0, 0, 0));
    for (const x of [-0.16, SIZE]) for (const y of [-0.24, HEIGHT]) for (const z of [-0.16, SIZE]) {
      if (y > 0 && x > 0 && z > 0) continue;   // the open front corner has no walls
      const p = V(x, y, z).sub(centre); xs.push(p.dot(right)); ys.push(p.dot(top));
    }
    const low = Math.min(...ys), high = Math.max(...ys);
    return { wide: 2 * Math.max(...xs.map(Math.abs)), tall: high - low, middle: (high + low) / 2 };
  })();

  function resize() {
    const w = innerWidth, h = innerHeight, aspect = w / h;
    // Fit the room between the clock and the controls. On a phone held sideways they sit beside it.
    const [above, below] = h <= 480 ? [10, 10] : [100, 128];
    const height = Math.max(extent.tall * h / (h - above - below), extent.wide * 1.02 / aspect);
    const middle = extent.middle + (above - below) / 2 / h * height;
    camera.top = middle + height / 2; camera.bottom = middle - height / 2;
    camera.left = -height * aspect / 2; camera.right = height * aspect / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  addEventListener('resize', resize);
  resize();

  // Zooming in slides the view from the whole room to whoever lives there.
  let wantedZoom = null;
  const goal = V(0, 0, 0), step = V(0, 0, 0);
  function view(dt, subject) {
    if (wantedZoom) {
      camera.zoom += (wantedZoom - camera.zoom) * (1 - Math.exp(-dt * 4));
      if (Math.abs(wantedZoom - camera.zoom) < 0.01) wantedZoom = null;
      camera.updateProjectionMatrix();
    }
    goal.lerpVectors(centre, subject, THREE.MathUtils.smoothstep(camera.zoom, 1.1, 2.4));
    step.subVectors(goal, controls.target).multiplyScalar(1 - Math.exp(-dt * 5));
    controls.target.add(step); camera.position.add(step);
    controls.update();
  }
  canvas.addEventListener('wheel', () => { wantedZoom = null; }, { passive: true });

  // A tap is one finger or the main button, barely moving, briefly. Until it moves further
  // than that the room holds still, so tapping never nudges the view.
  let press = null, tapped = () => {};
  const fingers = new Set();
  canvas.addEventListener('pointerdown', () => { controls.enableRotate = true; }, true);   // before the controls see it
  canvas.addEventListener('pointerdown', (event) => {
    fingers.add(event.pointerId);
    if (fingers.size > 1 || event.button) { press = null; controls.enableRotate = true; wantedZoom = null; return; }
    press = { x: event.clientX, y: event.clientY, at: event.timeStamp, slack: event.pointerType === 'mouse' ? 5 : 11 };
    controls.enableRotate = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) <= press.slack) return;
    press = null; controls.enableRotate = true; wantedZoom = null;
  });
  for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, (event) => {
    fingers.delete(event.pointerId);
    if (name === 'pointerup' && press && event.timeStamp - press.at < 600) tapped(event);
    press = null; controls.enableRotate = true;
  });

  return {
    renderer, scene, camera, controls, room, light, view,
    onTap(callback) { tapped = callback; },
    zoomTo(zoom) { wantedZoom = THREE.MathUtils.clamp(zoom, controls.minZoom, controls.maxZoom); },
    turn(around, tilt) {
      const offset = camera.position.clone().sub(controls.target), at = new THREE.Spherical().setFromVector3(offset);
      at.theta += around; at.phi += tilt;   // controls.update() applies the limits
      camera.position.setFromSpherical(at).add(controls.target);
    },
    render() {
      const first = frame++ === 0;
      sun.shadow.needsUpdate = first || frame % 2 === 0;
      globe.shadow.needsUpdate = first || (lampShadow && frame % 4 === 1);
      renderer.render(scene, camera);
      keepSmooth();
    },
  };
}
