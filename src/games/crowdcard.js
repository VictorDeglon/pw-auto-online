// People in the stands seen from a way off: flat cards with one of 24 baked pictures of the crowd's body on them, eight
// ways round in three poses (standing, clapping, arms up), in place of its eleven boxes (src/games/crowd.js). The sheet
// (assets/world/crowd.json, drawn by tools/world/crowdcards.mjs from BODY below) says only which part is where, no light
// and no colours: every person keeps their own clothes and the sun lights them as it does the bodies up close.
//   red: trousers, green: shirt, blue: skin, alpha: hair
// w, h, d, x, y, z, part (0 legs, 1 torso, 2 left arm, 3 right arm, 4 head), colour (0 trousers, 1 shirt, 2 skin, 3 hair); feet at y = 0, facing +z
export const BODY = [[0.15, 0.82, 0.17, -0.1, 0, 0, 0, 0], [0.15, 0.82, 0.17, 0.1, 0, 0, 0, 0], [0.4, 0.6, 0.23, 0, 0.82, 0, 1, 1],
  [0.11, 0.3, 0.12, -0.265, 1.12, 0, 2, 1], [0.1, 0.32, 0.11, -0.265, 0.8, 0, 2, 2], [0.11, 0.3, 0.12, 0.265, 1.12, 0, 3, 1], [0.1, 0.32, 0.11, 0.265, 0.8, 0, 3, 2],
  [0.09, 0.08, 0.09, 0, 1.42, 0, 4, 2], [0.2, 0.23, 0.21, 0, 1.49, 0.01, 4, 2], [0.22, 0.07, 0.23, 0, 1.7, 0, 4, 3], [0.22, 0.14, 0.05, 0, 1.57, -0.1, 4, 3]];
export const CARD = { w: 1.6, h: 2.2, views: 8, poses: [[0, 0], [1.2, 0], [0, 2.6]], cw: 32, ch: 48 }; // metres across and up; poses: an arm swung forward and up (radians); a picture's size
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
