// Night light that actually lights things: the street lamps nearest the camera get real spot lights (so cars, people
// and the road under them are lit, not just a glow painted on the ground), and every car's head and tail lights burn
// brighter after dark, with a soft pool of headlight on the road ahead.
//   const NL = createNightLights(THREE, scene, n)       // n lights, made once at boot so no shader ever recompiles
//   NL.update(camera, night, lampsNear)                  // lampsNear(x, z, r) -> [{ x, y, z, rot }] (lamp bases)
//   NL.carLights(model, night, brake)                    // per car: lamp materials (brake: the tail lamps bright) and the headlight pool
//   headlightBeam(THREE, length, width)                 // the headlight pool mesh buildCar hangs on each car

import { createMoths } from './world/lamps.js';
// lamps: src/world/lamps.js, whose bulbs say what each light gives this very moment (one that's striking lights the road in stutters)
export function createNightLights(THREE, scene, n, { lamps = null, moths = true } = {}) {
  const lights = [];
  for (let i = 0; i < n; i++) {
    // LED street light: warm white, a wide cone straight down, its pool reaching halfway to the next lamp
    const l = new THREE.SpotLight(0xffd9a8, 0, 44, 1.28, 0.9, 1.4); l.castShadow = false;
    scene.add(l, l.target); lights.push(l);
  }
  const fwd = new THREE.Vector3(), now = Array(n).fill(null), st = {}, moth = moths && n ? createMoths(THREE, scene) : null, heads = [];
  let t = 0, inRoom = false;
  return {
    lights,
    // room: the lamps of the garage the camera is in ([{ x, y, z }]): they light the car on its floor by day and by night, and the street's go out
    update(camera, night, lampsNear, dt = 0.1, time = 0, warm = 0.4, room = null) {
      if (room && n) { for (let i = 0; i < n; i++) { const l = lights[i], q = room[i]; now[i] = null; heads[i] = null; l.intensity = q ? 26 * Math.min(1, 4 / Math.min(n, room.length)) : 0; if (q) { l.color.setRGB(1, 0.95, 0.86); l.position.set(q.x, q.y, q.z); l.target.position.set(q.x, q.y - 4, q.z); l.target.updateMatrixWorld(); } } inRoom = true; t = 0; return; }
      if (inRoom) { inRoom = false; t = 0; for (const l of lights) { l.intensity = 0; l.color.set(0xffd9a8); } }
      if (n && night > 0.02) { for (let i = 0; i < n; i++) { const L = now[i], l = lights[i]; if (!L) continue; if (L.up) { l.color.setRGB(1, 0.97, 0.92); l.intensity = 34 * night; continue; } if (lamps) { lamps.state(L.x, L.z, st); l.color.setRGB(st.r, st.g * 0.93, st.b * 0.78); l.intensity = (L.low ? 15 : 30) * st.k; // (on the ground the glass and the dust in the air have warmed it)
        if (heads[i]) Object.assign(heads[i], st); } else l.intensity = 34 * night; } if (moth) moth.update(heads, time, warm); } else if (moth) moth.mesh.visible = false;
      t -= dt; if (t > 0 && night > 0.02) return; t = 0.25;
      if (!n) return;
      if (night < 0.02) { for (const l of lights) l.intensity = 0; return; }
      camera.getWorldDirection(fwd);
      const p = camera.position, list = lampsNear(p.x, p.z, 75);
      // nearest first, and the ones in front of the camera before the ones behind it
      for (const L of list) { const dx = L.x - p.x, dz = L.z - p.z, d = Math.hypot(dx, dz) || 1; L.score = d * (1.6 - 0.7 * (dx * fwd.x + dz * fwd.z) / d); }
      list.sort((a, b) => a.score - b.score);
      for (let i = 0; i < n; i++) {
        const l = lights[i], L = list[i];
        now[i] = L || null; heads[i] = null; if (!L) { l.intensity = 0; continue; }
        if (L.up) { heads[i] = null; l.position.set(L.x, L.y + L.up, L.z); l.target.position.set(L.x, L.y, L.z); l.target.updateMatrixWorld(); continue; } // straight down, from a canopy's soffit
        st.out = 1.76; st.up = 6.98; if (lamps) lamps.state(L.x, L.z, st); const out = st.out, up = st.up, sn = Math.sin(L.rot), cs = Math.cos(L.rot), hx = L.x + sn * Math.max(0, out - 0.18), hz = L.z + cs * Math.max(0, out - 0.18); L.low = up < 5; // (a globe on its post hangs over its own foot, and lower)
        heads[i] = { x: L.x + sn * out, y: L.y + up, z: L.z + cs * out, near: Math.hypot(L.x - p.x, L.z - p.z) < 38, k: 0 };
        l.position.set(hx, L.y + up - 0.18, hz); l.target.position.set(hx, L.y, hz); l.target.updateMatrixWorld();
        // ~1.5 under the lamp, ~0.5 at the edge of its pool (moonlight is ~0.3)
      }
    },
    carLights(m, night, brake) {
      if (m._lit === night && m._brk === !!brake) { if (m.beam) m.beam.visible = night > 0.05; return; } // nothing changed: no material writes
      m._lit = night; m._brk = !!brake;
      for (const mt of m.allMats) {
        const k = mt.userData.lamp; if (!k) continue;
        mt.emissiveIntensity = k === 'head' ? 0.25 + night * 3.2 : (brake ? 2.6 : 0.15) + night * 1.6;
      }
      if (m.beam) { m.beam.visible = night > 0.05; m.beam.material.opacity = night * 0.55; }
    },
  };
}

let beamTex = null;
// a soft, wide pool on the road ahead of a car's headlights (additive, no lighting needed)
export function headlightBeam(THREE, L, W) {
  if (!beamTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    const img = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      const v = y / 127, u = (x / 63 - 0.5) * 2, spread = 0.35 + v * 0.65;     // v: 0 at the bumper, 1 far ahead
      const a = Math.max(0, 1 - Math.pow(Math.abs(u) / spread, 2)) * Math.pow(1 - v, 1.4) * Math.min(1, v * 8);
      const k = (y * 64 + x) * 4; img.data[k] = 255; img.data[k + 1] = 236; img.data[k + 2] = 200; img.data[k + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0); beamTex = new THREE.CanvasTexture(c); beamTex.colorSpace = THREE.SRGBColorSpace;
  }
  const len = 16, wid = W * 2.6;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len).rotateX(-Math.PI / 2).translate(0, 0.06, L / 2 + len / 2 - 0.3),
    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  m.visible = false; m.renderOrder = 2; return m;
}
