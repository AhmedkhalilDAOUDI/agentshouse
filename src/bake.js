import * as THREE from 'three';

export const BAKE_LAYER = 1;

// Measures how much open sky each surface sees and returns one greyscale map per
// surface. Runs once at load: `samples` depth renders from across the sky. `centre` and
// `reach` say where the house is and how far it extends from there.
export function bakeSkyLight(renderer, scene, surfaces, { centre, reach, samples = 96, size = 512 }) {
  const depth = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048) });
  const camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0.1, reach * 4);
  camera.layers.set(BAKE_LAYER);
  const blocker = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });

  const material = new THREE.ShaderMaterial({
    uniforms: {
      depthMap: { value: depth.depthTexture }, toSky: { value: new THREE.Matrix4() },
      origin: { value: null }, uAxis: { value: null }, vAxis: { value: null }, facing: { value: 0 }, bias: { value: 0.036 / (reach * 4) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      uniform sampler2D depthMap; uniform mat4 toSky; uniform vec3 origin, uAxis, vAxis; uniform float facing, bias;
      varying vec2 vUv;
      void main(){
        vec4 p = toSky * vec4(origin + uAxis * vUv.x + vAxis * vUv.y, 1.);
        vec3 s = p.xyz * .5 + .5;
        float open = s.z - bias < texture2D(depthMap, s.xy).r ? 1. : 0.;
        gl_FragColor = vec4(vec3(open * facing), facing);
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const quadScene = new THREE.Scene();
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  quadScene.children[0].frustumCulled = false;
  const quadCamera = new THREE.Camera();

  const sums = surfaces.map(() => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false }));
  const saved = { autoClear: renderer.autoClear, background: scene.background, shadows: renderer.shadowMap.enabled };
  scene.background = null;
  renderer.shadowMap.enabled = false;
  for (const sum of sums) { renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear(); }

  const direction = new THREE.Vector3();
  for (let i = 0; i < samples; i++) {
    // Fibonacci spread over the upper hemisphere.
    const y = 0.06 + 0.94 * ((i + 0.5) / samples);
    const angle = i * 2.399963;
    const r = Math.sqrt(1 - y * y);
    direction.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    camera.position.copy(centre).addScaledVector(direction, reach * 2);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    scene.overrideMaterial = blocker;
    renderer.autoClear = true;
    renderer.setRenderTarget(depth);
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    renderer.autoClear = false;
    material.uniforms.toSky.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    surfaces.forEach((surface, k) => {
      const facing = surface.normal.dot(direction);
      if (facing <= 0) return;
      material.uniforms.origin.value = surface.origin;
      material.uniforms.uAxis.value = surface.u;
      material.uniforms.vAxis.value = surface.v;
      material.uniforms.facing.value = facing;
      renderer.setRenderTarget(sums[k]);
      renderer.render(quadScene, quadCamera);
    });
  }

  // Normalise and blur slightly to hide the individual sample directions.
  const resolve = new THREE.ShaderMaterial({
    uniforms: { sum: { value: null }, texel: { value: 1 / size } },
    vertexShader: material.vertexShader,
    fragmentShader: `
      uniform sampler2D sum; uniform float texel; varying vec2 vUv;
      void main(){
        vec2 total = vec2(0.);
        for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) {
          vec4 s = texture2D(sum, vUv + vec2(x, y) * texel * 1.6);
          total += vec2(s.r, s.a) * exp(-float(x * x + y * y) / 6.);
        }
        gl_FragColor = vec4(vec3(total.x / max(total.y, .0001)), 1.);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  quadScene.children[0].material = resolve;
  const maps = sums.map((sum) => {
    const target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
    resolve.uniforms.sum.value = sum.texture;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
    sum.dispose();
    target.texture.channel = 1;
    return target.texture;
  });

  renderer.setRenderTarget(null);
  renderer.autoClear = saved.autoClear;
  renderer.shadowMap.enabled = saved.shadows;
  scene.background = saved.background;
  depth.dispose();
  return maps;
}
