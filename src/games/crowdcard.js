// People in the stands seen from a way off: flat cards with one of 24 baked pictures of the crowd's body on them, eight
// ways round in three poses (standing, clapping, arms up), in place of the body itself (src/games/crowd.js). The sheet
// (assets/world/crowd.json, drawn by tools/world/crowdcards.mjs from that body) says only which part is where, no light
// and no colours: every person keeps their own clothes and the sun lights them as it does the bodies up close.
//   red: trousers, green: shirt, blue: skin, alpha: hair
// the body: feet at y = 0, facing +z. part: 0 legs, 1 torso, 2 left arm, 3 right arm, 4 head; cid (colour): 0 trousers, 1 shirt, 2 skin, 3 hair and shoes
export function body() {
  const pos = [], nor = [], part = [], col = [], idx = [];
  // each limb is a tube through rings [y, half width, half depth, x, z], open at its ends (the next one covers them, or it tapers shut), smooth round it: a person's own build where the cards (crowdcard.js) have boxes
  const tube = (rings, n, p, c) => {
    const base = pos.length / 3, m = rings.length;
    rings.forEach(([y, w, d, x, z], j) => { const a = rings[Math.max(0, j - 1)], b = rings[Math.min(m - 1, j + 1)], dy = b[0] - a[0] || 1e-3, sl = (a[1] + a[2] - b[1] - b[2]) / 2 / dy;
      for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2, s = Math.sin(q), k = Math.cos(q), nx = s / w, nz = k / d, l = Math.hypot(nx, nz), v = Math.hypot(1, sl); pos.push(x + s * w, y, z + k * d); nor.push(nx / l / v, sl / v, nz / l / v); part.push(p); col.push(c); } });
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, b = base + j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  };
  for (const s of [-1, 1]) {
    tube([[0.05, 0.048, 0.055, s * 0.105, -0.01], [0.46, 0.062, 0.07, s * 0.1, 0.01], [0.86, 0.09, 0.105, s * 0.082, 0]], 5, 0, 0);
    tube([[0, 0.05, 0.125, s * 0.11, 0.045], [0.05, 0.048, 0.115, s * 0.11, 0.04], [0.09, 0.036, 0.05, s * 0.107, -0.005]], 5, 0, 3); // shoes
    tube([[1.1, 0.052, 0.058, s * 0.268, 0.005], [1.27, 0.056, 0.062, s * 0.25, 0], [1.41, 0.045, 0.055, s * 0.205, 0]], 5, s < 0 ? 2 : 3, 1); // the sleeve, then the arm and hand
    tube([[0.75, 0.008, 0.012, s * 0.285, 0.055], [0.83, 0.03, 0.044, s * 0.284, 0.04], [1.12, 0.036, 0.04, s * 0.268, 0.006]], 4, s < 0 ? 2 : 3, 2);
  }
  tube([[0.8, 0.168, 0.118, 0, 0], [0.95, 0.158, 0.112, 0, 0.004], [1.2, 0.18, 0.12, 0, 0.004], [1.36, 0.19, 0.105, 0, -0.004], [1.45, 0.085, 0.066, 0, -0.01]], 7, 1, 1);
  tube([[1.41, 0.052, 0.055, 0, -0.008], [1.52, 0.05, 0.053, 0, 0]], 5, 4, 2);
  tube([[1.485, 0.034, 0.045, 0, 0.026], [1.53, 0.064, 0.082, 0, 0.012], [1.6, 0.076, 0.096, 0, 0.004], [1.68, 0.07, 0.088, 0, -0.002], [1.74, 0.02, 0.03, 0, -0.008]], 7, 4, 2);
  tube([[1.545, 0.058, 0.052, 0, -0.052], [1.6, 0.079, 0.072, 0, -0.034], [1.66, 0.082, 0.096, 0, -0.012], [1.715, 0.066, 0.08, 0, -0.012], [1.762, 0.006, 0.008, 0, -0.016]], 7, 4, 3); // hair: down the back of the head, up off the brow
  return { position: pos, normal: nor, part, cid: col, index: idx };
}
export const CARD = { w: 1.6, h: 2.2, views: 8, poses: [[0, 0], [1.2, 0], [0, 2.6]], cw: 48, ch: 66 }; // metres across and up; poses: an arm swung forward and up (radians); a picture's size
let sheet = null;
export const crowdSheet = THREE => sheet || (sheet = fetch('./assets/world/crowd.json').then(r => r.json()).then(J => { const s = atob(J.rgba), D = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) D[i] = s.charCodeAt(i);
  const t = new THREE.DataTexture(D, J.w, J.h); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }).catch(e => { console.warn('[crowd] no cards:', e.message); return null; }));
export function cardGeo(THREE) { const g = new THREE.PlaneGeometry(CARD.w, CARD.h).translate(0, CARD.h / 2, 0); return g; }
// the head and the body of the card's shaders: the crowd's own attributes and uniforms, one plane turned to the camera
export const CARD_VS_HEAD = `
attribute vec3 iShirt; attribute vec3 iPants; attribute vec3 iSkin; attribute vec3 iHair; attribute vec4 iAnim;
uniform float uTime; uniform float uCheer; uniform float uWave;
varying vec3 vC0; varying vec3 vC1; varying vec3 vC2; varying vec3 vC3; varying vec2 vCd;
`;
export const CARD_VS = `
  float ph = iAnim.x, st = iAnim.y, en = iAnim.w, t = uTime + ph * 6.2831;
  float ch = clamp(max(uCheer * (0.65 + 0.35 * en), uWave * smoothstep(0.55, 1.0, sin(uTime * 2.4 - iAnim.z * 0.09))), 0.0, 1.0);
  float clap = (1.0 - ch) * step(0.72, fract(ph * 7.31 + floor(uTime / 7.0) * 0.37)) * step(0.0, sin(t * 7.5));
  float pose = ch > 0.45 ? 2.0 : clap > 0.5 ? 1.0 : 0.0;
  mat3 iM = mat3(modelMatrix) * mat3(instanceMatrix); vec3 wp = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 toC = cameraPosition - wp; toC.y = 0.0; toC = normalize(toC + vec3(1e-4)); vec3 lc = normalize(transpose(iM) * toC); // the camera, as the person has it: straight ahead is +z
  float view = mod(floor(atan(lc.x, lc.z) / 6.2831853 * ${CARD.views}.0 + 0.5), ${CARD.views}.0);
  vec3 lr = normalize(vec3(lc.z, 0.0, -lc.x));
  vCd = vec2((view + position.x / ${CARD.w.toFixed(2)} + 0.5) / ${CARD.views}.0, (pose + clamp(position.y / ${CARD.h.toFixed(2)}, 0.01, 0.99)) / ${CARD.poses.length}.0);
  vC0 = iPants; vC1 = iShirt; vC2 = iSkin; vC3 = iHair;
  objectNormal = normalize(lc + vec3(0.0, 0.06, 0.0) + lr * position.x * 0.7);
`;
export const CARD_PS = `lr * position.x + vec3(0.0, position.y + ch * abs(sin(t * 4.6)) * (st > 1.5 ? 0.32 : 0.12), 0.0)`;
export const CARD_FS = `vec4 cw = texture2D(uCards, vCd); float cv = dot(cw, vec4(1.0)); if (cv < 0.42) discard;
  vec4 diffuseColor = vec4(diffuse * (vC0 * cw.r + vC1 * cw.g + vC2 * cw.b + vC3 * cw.a) / cv, opacity);`;
