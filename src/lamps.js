import * as THREE from 'three';

// Lamplight for one room. Real-time lights are paid for by every surface in the house and shine
// through walls. These are part of a room’s own materials instead, so they cost the same however
// many rooms there are, and stop at the room’s edge.
export const LAMPS = 8;
export function createLight([x0, x1, z0, z1] = [-99, 99, -99, 99]) {
  const at = Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -50, 0, 1)), glow = at.map(() => new THREE.Vector3());
  const edge = new THREE.Vector4(x0, x1, z0, z1);
  return {
    uniforms: { lampAt: { value: at }, lampGlow: { value: glow }, lampEdge: { value: edge }, lampsLit: { value: 1 } },
    lamps: [],
    set(lamps) {
      if (lamps.length > LAMPS) throw new Error(`A room can have ${LAMPS} lamps, not ${lamps.length}`);
      this.lamps = lamps;
      lamps.forEach((lamp, i) => at[i].set(lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach));
    },
    // In full daylight they add next to nothing, so then they fade out and cost nothing.
    update() { let most = 0; this.lamps.forEach(({ color, power, level }, i) => { const shown = level * THREE.MathUtils.smoothstep(level, 0.1, 0.2); most = Math.max(most, shown); glow[i].set(color.r, color.g, color.b).multiplyScalar(power * shown); }); this.uniforms.lampsLit.value = most > 0 ? 1 : 0; },
    // A resident carries its own copy, which follows it from room to room.
    follow(other, ease) {
      const { uniforms } = other;
      edge.set(-99, 99, -99, 99);
      if (this.from !== other) { this.from = other; uniforms.lampAt.value.forEach((v, i) => at[i].copy(v)); for (const v of glow) v.set(0, 0, 0); }
      let most = 0; uniforms.lampGlow.value.forEach((v, i) => { most = Math.max(most, glow[i].lerp(v, ease).x); }); this.uniforms.lampsLit.value = most > 0.002 ? 1 : 0;
    },
  };
}

export function lit(material, light) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light.uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHouse;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHouse = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vHouse; uniform vec4 lampAt[${LAMPS}]; uniform vec3 lampGlow[${LAMPS}]; uniform vec4 lampEdge; uniform float lampsLit;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      if (lampsLit > .5) {
        vec3 up = transformDirectionByInverseViewMatrix(normal, viewMatrix), sum = vec3(0.);
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 to = lampAt[i].xyz - vHouse; float far = dot(to, to), edge = far / (lampAt[i].w * lampAt[i].w);
          float fade = clamp(1. - edge * edge, 0., 1.);
          sum += lampGlow[i] * max(dot(up, to) / sqrt(far), 0.) * fade * fade / max(far, .02);
        }
        sum *= smoothstep(lampEdge.x - .2, lampEdge.x - .15, vHouse.x) * smoothstep(-lampEdge.y - .17, -lampEdge.y - .12, -vHouse.x)
             * smoothstep(lampEdge.z - .2, lampEdge.z - .15, vHouse.z) * smoothstep(-lampEdge.w - .17, -lampEdge.w - .12, -vHouse.z);
        reflectedLight.directDiffuse += sum * RECIPROCAL_PI * material.diffuseColor;
      }`);
  };
  material.customProgramCacheKey = () => 'lit';
  return material;
}
