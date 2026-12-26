// The dark patch under what stands on the ground: every car and person near you, soft at its edge, so nothing floats. The
// low presets have no sun shadows and no contact shade (src/gfx.js), and there it is all that ties a car to the road; with
// shadows on it is fainter and fills in under the body, where the shadow map leaks light. One draw for all of them.
//   const CONTACT = createContact({ THREE, scene, strong })     strong: no sun shadows to help
//   CONTACT.update(eye, vehicles, people, groundAt, more)       once a frame, after everything has moved (more: people not on that list: you)
const MAX = 160, FAR_CAR = 95, FAR_MAN = 42;
export function createContact({ THREE, scene, strong = false }) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), box = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('box', box); // half width, half length, how far the edge fades, how dark
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // (it only takes light away)
    vertexShader: /* glsl */`attribute vec4 box; varying vec2 vP; varying vec4 vB;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vP = position.xz * 2.0 * (box.xy + box.z); vB = box; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position.x * 2.0 * (box.x + box.z), 0.0, position.z * 2.0 * (box.y + box.z), 1.0);
#include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`varying vec2 vP; varying vec4 vB;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
#include <logdepthbuf_fragment>
  float r = min(vB.x, vB.y) * 0.45, d = length(max(abs(vP) - (vB.xy - r), 0.0)) - r, a = 1.0 - smoothstep(-vB.z * 0.9, vB.z, d); // (a box with round corners)
  gl_FragColor = vec4(0.0, 0.0, 0.0, a * sqrt(a) * vB.w); }` });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.name = 'contact'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; mesh.count = 0; mesh.visible = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), U = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), dark = strong ? 0.74 : 0.36, soft = strong ? 0.62 : 0.34;
  let n = 0;
  const put = (hw, hl, fade, a) => { if (n >= MAX || a < 0.02) return; mesh.setMatrixAt(n, M.compose(P, Q, ONE)); box.setXYZW(n, hw, hl, fade, a); n++; };
  return {
    mesh,
    update(eye, vehicles, people, groundAt, more = []) {
      n = 0;
      for (const v of vehicles) { const dx = v.pos.x - eye.x, dz = v.pos.z - eye.z, d2 = dx * dx + dz * dz; if (d2 > FAR_CAR * FAR_CAR || v.removed || v.flipped || !v.m || !v.m.g.visible) continue; const s = v.spec;
        let a = dark * Math.min(1, (FAR_CAR - Math.sqrt(d2)) / 20); P.set(v.pos.x, v.pos.y + 0.025, v.pos.z); Q.copy(v.m.g.quaternion);
        if (v.air) { const y = groundAt(v.pos.x, v.pos.z), up = v.pos.y - y; if (!(up < 3)) continue; if (up > 0.05) { a *= 1 - up / 3; P.y = y + 0.03; Q.setFromAxisAngle(UP, v.rotY); } }
        else { U.set(0, 1, 0).applyQuaternion(Q); if (U.y < 0.8) continue; P.set(v.pos.x + U.x * (0.025 - s.H / 2), v.pos.y + s.H / 2 + U.y * (0.025 - s.H / 2), v.pos.z + U.z * (0.025 - s.H / 2)); } // (the body turns about its middle: where its floor is)
        put(s.W / 2 - 0.1, s.L / 2 - 0.2, soft, a); }
      for (const L of [people, more]) for (const p of L) { if (!p || !p.pos || p.removed || p.inCar || !p.rig || !p.rig.g.visible) continue; const dx = p.pos.x - eye.x, dz = p.pos.z - eye.z, d2 = dx * dx + dz * dz; if (d2 > FAR_MAN * FAR_MAN || p.state === 'swim' || p.air > 0.05) continue;
        P.set(p.pos.x, p.pos.y + 0.02, p.pos.z); Q.setFromAxisAngle(UP, p.rotY || 0); put(0.17, 0.14, strong ? 0.34 : 0.24, dark * 0.9 * Math.min(1, (FAR_MAN - Math.sqrt(d2)) / 10)); }
      mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; box.needsUpdate = true; }
    },
  };
}
