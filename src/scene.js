import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHouse } from './house.js';
import { bakeSkyLight } from './bake.js';

const AZIMUTH = Math.PI / 4, POLAR = THREE.MathUtils.degToRad(60);

// The house, its light and the camera.
export function createScene(canvas, plan, { mobile, margins = () => [100, 196, 0, 0] }) {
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

  const house = buildHouse(plan, { mobile }), { width, depth, zones } = plan, reach = Math.hypot(width, depth) / 2 + 2;
  scene.add(house.root);

  // Ground: receives the room's shadow, plus a soft baked contact shadow.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
  // Only the sun reaches the ground; without this the indoor lamp would cast through the walls.
  ground.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', THREE.ShaderChunk.shadowmask_pars_fragment.replace(/NUM_POINT_LIGHT_SHADOWS/g, '0'));
  };
  ground.position.y = -0.245;
  ground.receiveShadow = true;
  const SPREAD = reach * 3;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(SPREAD, SPREAD).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false }));
  contact.position.set(width / 2, -0.242, depth / 2);
  contact.geometry.setAttribute('uv1', contact.geometry.attributes.uv);
  scene.add(ground, contact);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const surfaces = [...house.surfaces, {
    mesh: contact, normal: V(0, 1, 0), u: V(SPREAD, 0, 0), v: V(0, 0, -SPREAD), origin: V(width / 2 - SPREAD / 2, -0.242, depth / 2 + SPREAD / 2),
  }];
  const maps = bakeSkyLight(renderer, scene, surfaces, { centre: V(width / 2, 1, depth / 2), reach, samples: mobile ? 56 : 112, size: mobile ? 256 : 512 });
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
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.012; sun.shadow.radius = 5;
  // The one lamp with shadows of its own: the globe in the studio. Every other lamp belongs to its
  // room’s materials, see lamps.js.
  const globe = new THREE.PointLight(0xffd2a0, 1, 9, 2), studio = Object.values(house.rooms).find((room) => room.globeAt);
  if (studio) globe.position.copy(studio.globeAt).add(studio.kit.root.position);
  globe.castShadow = true;
  globe.shadow.mapSize.setScalar(mobile ? 512 : 1024);
  globe.shadow.camera.near = 0.16; globe.shadow.camera.far = 9;
  globe.shadow.bias = -0.003; globe.shadow.normalBias = 0.03; globe.shadow.radius = 5;
  scene.add(sky, sun, sun.target, globe);

  // The two shadow maps take turns, one per frame.
  sun.shadow.autoUpdate = globe.shadow.autoUpdate = false;
  let lampShadow = true, frame = 0;
  const heading = V(0, 1, 0);

  // `on[room][lamp]` holds how far each lamp is switched on, 0 to 1, on top of the automatic
  // level. `dims[room]` is how far the room is lit at all: it sinks when its owner sleeps.
  function light(env, dims, on) {
    scene.background.setRGB(...env.background, THREE.SRGBColorSpace);
    sun.color.setRGB(...env.sunColor);
    sun.intensity = env.sun * 6;
    heading.set(...env.direction).normalize();
    sky.color.setRGB(...env.skyColor);
    sky.intensity = env.sky * (0.62 + 0.2 * env.day);
    scene.environmentIntensity = 0.03 + env.sky * 0.2;
    ground.material.opacity = 0.18 * Math.min(1, env.sun * 1.4) * env.day;
    contact.material.opacity = 0.18 + 0.12 * env.day;
    for (const [id, room] of Object.entries(house.rooms)) {
      const dim = dims[id] ?? 1, lamps = on[id] ?? {};
      if (room.lighting) { globe.intensity = room.lighting({ env, dim, on: lamps }); lampShadow = globe.intensity > 0.7; }
      else {
        const level = (group) => env.lamps * (0.12 + 0.88 * dim) * (id === 'hall' ? on[group]?.room ?? 1 : lamps[group] ?? 1);
        for (const lamp of room.kit.lamps) lamp.level = level(lamp.group);
        for (const { material, group, low, high } of room.kit.glows) material.emissiveIntensity = low + (high - low) * level(group);
        room.shine?.({ env, dim, level });
      }
      room.kit.light.update();
    }
  }

  // Resolution gives way before smoothness does. The target is the display’s own rate, read from
  // the shortest steady gaps of the last few seconds: 60 a second on most, up to 120 where the
  // screen can. It drops a step when a second of frames runs late, and climbs back when there has
  // been room for a while, waiting longer after every climb that did not hold. Where a smaller
  // picture is no faster (a browser that saves power at 30, say) it goes back to the sharp one.
  const full = renderer.getPixelRatio(), gaps = [], shortest = [];
  let ratio = full, previous = 0, budget = 1 / 60, calmFor = 0, patience = 4, climbed = -1e9, began = null, holdUntil = 0, hold = 60000;
  const setRatio = (next) => { renderer.setPixelRatio(ratio = next); };
  function keepSmooth() {
    const now = performance.now(), dt = (now - previous) / 1000;
    previous = now;
    if (dt > 0.4) { gaps.length = 0; return; }   // a background tab says nothing about steady speed
    gaps.push(dt);
    const total = gaps.reduce((a, b) => a + b);
    if (total < 1) return;
    const average = total / gaps.length;
    shortest.push(gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length * 0.3)]); if (shortest.length > 6) shortest.shift();
    budget = THREE.MathUtils.clamp(shortest.toSorted((a, b) => a - b)[Math.floor(shortest.length / 2)], 1 / 120, 1 / 60);
    gaps.length = 0;
    const late = average > budget * 1.18, floor = Math.min(full, average > 1.18 / 60 ? 1 : 1.5);   // past 60 it never gets blurry for speed
    if (!late) {
      began = null;
      if (ratio < full && ++calmFor >= patience) { calmFor = 0; climbed = now; setRatio(Math.min(full, ratio + 0.25)); }
      return;
    }
    calmFor = 0;
    if (now < holdUntil) return;
    if (ratio > floor) { began ??= { average, ratio }; if (now - climbed < 5000) patience = Math.min(120, patience * 2); setRatio(Math.max(floor, ratio - 0.25)); }
    else if (began && average > began.average * 0.9) { setRatio(began.ratio); began = null; holdUntil = now + hold; hold = Math.min(6e5, hold * 2); }
  }

  /* Camera */
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
  const centre = V(width / 2, 0.6, depth / 2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(centre);
  camera.position.setFromSphericalCoords(50, POLAR, AZIMUTH).add(centre);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.07, enablePan: false, rotateSpeed: 0.55, minZoom: 0.8, maxZoom: 14,
    minAzimuthAngle: AZIMUTH - 0.6, maxAzimuthAngle: AZIMUTH + 0.45, minPolarAngle: 0.92, maxPolarAngle: 1.36,
  });
  controls.update();

  // How much of the screen a set of points covers from the starting angle, in world units.
  camera.updateMatrixWorld();
  const right = V(0, 0, 0), top = V(0, 0, 0); camera.matrixWorld.extractBasis(right, top, V(0, 0, 0));
  const covers = (points, middle) => {
    const xs = points.map((p) => p.clone().sub(middle).dot(right)), ys = points.map((p) => p.clone().sub(middle).dot(top)), low = Math.min(...ys), high = Math.max(...ys);
    return { wide: 2 * Math.max(...xs.map(Math.abs)), tall: high - low, middle: (high + low) / 2 };
  };
  const walls = Object.values(zones).filter((zone) => zone.height).flatMap(({ box: [x0, x1, z0, z1], height, side }) => (side === 'north' ? [V(x1, height, 0)] : side === 'west' ? [V(0, height, z1)] : [V(0, height, 0), V(x1, height, 0), V(0, height, z1)]));
  const extent = covers([...plan.outline.slice(1).map(([x, z]) => V(x, -0.24, z)), ...walls], centre);
  let frameHeight = 1, shown = [100, 196, 0, 0], wantedZoom = null, focus = null;

  // The free part of the screen is not in its middle, and the house is taller on one side of its
  // centre. Close up, only the first of those still counts.
  function centreView() {
    const near = focus ? THREE.MathUtils.smoothstep(camera.zoom, 1.05, 1.9) : 0, middle = THREE.MathUtils.lerp(extent.middle, 0, near) + (shown[0] - shown[1]) / 2 / innerHeight * frameHeight / camera.zoom;
    const wide = frameHeight * innerWidth / innerHeight, aside = (shown[3] - shown[2]) / 2 / innerWidth * wide / camera.zoom;
    camera.left = aside - wide / 2; camera.right = aside + wide / 2;
    camera.top = middle + frameHeight / 2; camera.bottom = middle - frameHeight / 2; camera.updateProjectionMatrix();
  }
  function resize() {
    const w = innerWidth, h = innerHeight, aspect = w / h;
    // Fit the room between the clock and the controls. On a phone held sideways they sit beside it.
    const [above, below, left, right] = shown = margins();
    frameHeight = Math.max(extent.tall * h / (h - above - below), extent.wide * 1.02 / aspect * w / (w - left - right));
    centreView();
    renderer.setSize(w, h, false);
  }
  addEventListener('resize', resize);
  resize();

  // Something to look at: the whole house, or a point that can move, with a zoom that suits it.
  // Zooming out always slides back to the house.
  const goal = V(0, 0, 0), step = V(0, 0, 0);
  const fit = (box, tall) => {   // zoom that shows a room between the clock and the controls
    const [x0, x1, z0, z1] = box, middle = V((x0 + x1) / 2, tall / 2, (z0 + z1) / 2), c = covers([V(x0, 0, z1), V(x1, 0, z1), V(x1, 0, z0), V(x0, tall, z0), V(x1, tall, z0), V(x0, tall, z1)], middle);
    return Math.min(frameHeight * (innerHeight - shown[0] - shown[1]) / innerHeight / c.tall, frameHeight * (innerWidth - shown[2] - shown[3]) / innerHeight / c.wide) * 0.98;
  };
  function view(dt) {
    if (wantedZoom) {
      camera.zoom += (wantedZoom - camera.zoom) * (1 - Math.exp(-dt * 4));
      if (Math.abs(wantedZoom - camera.zoom) < 0.01) wantedZoom = null;
    }
    centreView();
    goal.copy(centre);
    if (focus) goal.lerp(focus.at(), THREE.MathUtils.smoothstep(camera.zoom, 1.05, 1.9));
    step.subVectors(goal, controls.target).multiplyScalar(1 - Math.exp(-dt * (focus?.live ? 5 : 3.5)));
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
    renderer, scene, camera, controls, house, light, view, fit, margins: () => shown, get pace() { return { ratio, full, target: Math.round(1 / budget) }; },
    look(next, zoom) { focus = next; if (zoom) wantedZoom = THREE.MathUtils.clamp(zoom, controls.minZoom, controls.maxZoom); },
    get zooming() { return wantedZoom !== null; },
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
      if (sun.shadow.needsUpdate) {   // the sun’s shadows cover what is in view, so they get finer up close
        const cover = Math.min(reach, Math.max(4, Math.hypot(camera.right - camera.left, camera.top - camera.bottom) / camera.zoom * 0.62)), texel = cover * 2 / sun.shadow.mapSize.x;
        const at = sun.target.position.lerpVectors(centre, controls.target, THREE.MathUtils.smoothstep(camera.zoom, 1, 2));
        for (const axis of ['x', 'y', 'z']) at[axis] = Math.round(at[axis] / texel) * texel;
        sun.position.copy(at).addScaledVector(heading, 32);
        const c = sun.shadow.camera; if (c.right !== cover) { Object.assign(c, { left: -cover, right: cover, top: cover, bottom: -cover }); c.updateProjectionMatrix(); }
      }
      globe.shadow.needsUpdate = first || (lampShadow && frame % 4 === 1);
      renderer.render(scene, camera);
      keepSmooth();
    },
  };
}
