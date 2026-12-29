// The dark patch under what stands on the ground: every car and person near you, soft at its edge, so nothing floats. On the
// low presets the sun's map leaves people and cars out (src/cascades.js, createSunMap), and there it is all that ties a car to the road; with
// their own shadows on it is fainter and fills in under the body, where the shadow map leaks light. One draw for all of them.
//   const CONTACT = createContact({ THREE, scene, strong })     strong: no shadow of their own to help
//   CONTACT.sun.copy(dir); CONTACT.k = 0..1             strong: they throw a soft shadow away from the light too, as long as it is low
//   CONTACT.update(eye, vehicles, people, groundAt, more)       once a frame, after everything has moved (more: people not on that list: you)
const MAX = 260, FAR_CAR = 95, FAR_MAN = 42;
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
  // what a box as tall as h throws on the ground: the box moved and stretched away from the light, along the slope there
  const sun = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4();
  const cast = (o, yaw, hw, hl, h, a, groundAt) => { const f = Math.hypot(sun.x, sun.z), l = Math.min(h * 2.4, h * f / Math.max(0.05, sun.y)); if (a < 0.02 || f < 1e-3) return; const dx = -sun.x / f, dz = -sun.z / f, s = Math.sin(yaw), c = Math.cos(yaw);
    E.set(o.x + dx * l / 2, 0, o.z + dz * l / 2); hw += Math.abs(dx * c - dz * s) * l / 2; hl += Math.abs(dx * s + dz * c) * l / 2;
    const y0 = groundAt(E.x - s * hl, E.z - c * hl), y1 = groundAt(E.x + s * hl, E.z + c * hl), y2 = groundAt(E.x - c * hw, E.z + s * hw), y3 = groundAt(E.x + c * hw, E.z - s * hw); if (!(Math.max(y0, y1, y2, y3) - Math.min(y0, y1, y2, y3) < 1.2)) return; // (over a kerb or a wall it would float)
    Z.set(s * 2 * hl, y1 - y0, c * 2 * hl).normalize(); X.set(c * 2 * hw, y3 - y2, -s * 2 * hw).normalize(); W.crossVectors(Z, X).normalize(); X.crossVectors(W, Z); Q.setFromRotationMatrix(B.makeBasis(X, W, Z)); P.set(E.x, (y0 + y1 + y2 + y3) / 4 + 0.03, E.z); put(hw, hl, 0.16, a); };
  return {
    mesh, sun, k: 0,
    update(eye, vehicles, people, groundAt, more = []) {
      n = 0;
      for (const v of vehicles) { const dx = v.pos.x - eye.x, dz = v.pos.z - eye.z, d2 = dx * dx + dz * dz; if (d2 > FAR_CAR * FAR_CAR || v.removed || v.flipped || !v.m || !v.m.g.visible) continue; const s = v.spec;
        let a = dark * Math.min(1, (FAR_CAR - Math.sqrt(d2)) / 20); P.set(v.pos.x, v.pos.y + 0.025, v.pos.z); Q.copy(v.m.g.quaternion);
        if (v.air) { const y = groundAt(v.pos.x, v.pos.z), up = v.pos.y - y; if (!(up < 3)) continue; if (up > 0.05) { a *= 1 - up / 3; P.y = y + 0.03; Q.setFromAxisAngle(UP, v.rotY); } }
        else { U.set(0, 1, 0).applyQuaternion(Q); if (U.y < 0.8) continue; P.set(v.pos.x + U.x * (0.025 - s.H / 2), v.pos.y + s.H / 2 + U.y * (0.025 - s.H / 2), v.pos.z + U.z * (0.025 - s.H / 2)); } // (the body turns about its middle: where its floor is)
        put(s.W / 2 - 0.1, s.L / 2 - 0.2, soft, a); if (strong && !v.air) cast(v.pos, v.rotY, s.W / 2 - 0.15, s.L / 2 - 0.25, s.H * 0.75, this.k * 0.55 * Math.min(1, (FAR_CAR - Math.sqrt(d2)) / 20), groundAt); }
      for (const L of [people, more]) for (const p of L) { if (!p || !p.pos || p.removed || p.inCar || !p.rig || !p.rig.g.visible) continue; const dx = p.pos.x - eye.x, dz = p.pos.z - eye.z, d2 = dx * dx + dz * dz; if (d2 > FAR_MAN * FAR_MAN || p.state === 'swim' || p.air > 0.05) continue;
        P.set(p.pos.x, p.pos.y + 0.02, p.pos.z); Q.setFromAxisAngle(UP, p.rotY || 0); put(0.17, 0.14, strong ? 0.34 : 0.24, dark * 0.9 * Math.min(1, (FAR_MAN - Math.sqrt(d2)) / 10));
        if (strong) cast(p.pos, Math.atan2(-sun.x, -sun.z), 0.17, 0.05, 1.7, this.k * 0.55 * Math.min(1, (FAR_MAN - Math.sqrt(d2)) / 10), groundAt); }
      mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; box.needsUpdate = true; }
    },
  };
}
