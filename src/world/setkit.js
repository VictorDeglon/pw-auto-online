// A builder's yard for places made by hand (gun shops: src/gunshop.js; the race, jump and hide-and-seek venues:
// src/games/entrances.js): walls with openings, posts, beams, sheets and turned parts in the game's scanned materials,
// textured by the metre, everything of one material merged into one mesh.
//   const K = createSetKit({ THREE, T, canvasTex })         T: the scanned sets (src/world/surfaces.js S.T)
//   K.mat(name)                       a shared material; 'in:' + name is the same one under a roof, lit by the room's lamps
//   const B = K.begin()               B.box(m, x0, x1, y0, y1, z0, z1, colour)   B.wall(m, axis, a0, a1, y0, y1, t0, t1, holes, colour)
//     B.post(m, x, z, y0, y1, r, colour, seg)   B.rod(m, a, b, r, colour, seg)   B.prism(m, pts, axis, t0, t1, colour)
//     B.sheet(m, a, b, c, d, colour, fit)   B.lathe(m, x, y, z, [[r, y]...], colour, seg)   B.ball(m, x, y, z, r, colour)
//     B.add(object, x, y, z, ry, rx, rz, s)   something already modelled, baked in
//     B.done(group, { cast })         -> the meshes
//   K.sign(draw, w, h, px, glow)      a board drawn on a canvas; K.neon(paths, colour)  bent glass tube
import { WEAR, WEAR_BUMP } from './wear.js';
// how each material wears (src/world/wear.js): what's under it (0 stucco's coats, 1 wood, 2 brick, 3 metal, 4 concrete), how
// much its edges lose, how much it cracks, how dirty it gets. Under a roof everything lasts longer. Not here: it doesn't.
const WEARS = { stucco: [0, 0.75, 0.55, 0.3], adobe: [0, 0.85, 0.7, 0.32], brick: [2, 0.6, 0.25, 0.35], siding: [1, 0.65, 0, 0.32], wood: [1, 0.7, 0, 0.3], planks: [1, 0.65, 0, 0.3], concrete: [4, 0.65, 0.65, 0.36], cast: [4, 0.65, 0.65, 0.34], stain: [4, 0.6, 0.7, 0.36],
  paint: [1, 0.55, 0.1, 0.22], trim: [3, 0.4, 0, 0.18], steel: [3, 0.35, 0, 0.25], iron: [3, 0.7, 0, 0.3], corr: [3, 0.6, 0, 0.4], rib: [3, 0.55, 0, 0.32], slat: [1, 0.4, 0, 0.2], clay: [2, 0.7, 0.2, 0.3], tile: [4, 0.35, 0.35, 0.22], vct: [4, 0.2, 0.15, 0.22], terrazzo: [4, 0.3, 0.3, 0.18],
  check: [4, 0.25, 0.3, 0.22], epoxy: [4, 0.4, 0.5, 0.3], maple: [1, 0.2, 0, 0.12], flat: [4, 0.3, 0.5, 0.42], roof: [4, 0.3, 0.5, 0.42], asphalt: [4, 0.4, 0.9, 0.4], acoustic: [4, 0.2, 0, 0.15] };
const WEAR_FS = /* glsl */`#include <color_fragment>
{ vec4 sE = vec4(vE.x, vE.y - vE.x, vE.z, vE.w - vE.z); float sEd = min(min(sE.x, sE.y), min(sE.z, sE.w)), sW = min(0.045, 0.2 * min(vE.y, vE.w)), sN = wFlake(vM + 0.37, 0.83) * 0.72 + wFlake(vM.yx, 0.19) * 0.28, sF = wFlake(vM, 0.27);
  float sP = vE.y > 1e-4 ? (1.0 - smoothstep(0.0, max(sW, 1e-4), sEd)) * uWr.y : 0.0; sChip = (1.0 - smoothstep(sP - 0.04, sP, sN)) * step(0.004, sP); float sDeep = 1.0 - smoothstep(sP * 0.4 - 0.03, sP * 0.4, sN), sRim = (1.0 - smoothstep(sP, sP + 0.08, sN)) * step(0.004, sP) - sChip;
  diffuseColor.rgb = mix(diffuseColor.rgb, wUnder(uWr.x, sDeep, sF), sChip * 0.92); diffuseColor.rgb *= 1.0 - 0.32 * sRim;
  vec2 sC = uWr.z > 0.0 ? wCrack(vM + 1.7, 3.3, uWr.z * smoothstep(0.3, 0.75, wFlake(vM, 12.7))) : vec2(0.0); diffuseColor.rgb *= (1.0 - 0.82 * sC.x) * (1.0 - 0.22 * sC.y);
  diffuseColor.rgb *= 1.0 - uWr.w * smoothstep(0.5, 0.97, wFlake(vM, 4.3)) * vec3(0.85, 0.95, 1.1); sRel = -0.0035 * sC.x - (0.0012 + 0.0025 * sDeep) * sChip; }`;
export function createSetKit({ THREE, T = {}, canvasTex }) {
  const M = new Map(), S = (set, tile, o = {}) => ({ set, tile, ...o });
  const DEF = { // scanned: [set, metres a tile]; the rest are drawn or plain
    stucco: S('stucco', 2.6, { white: 1 }), adobe: S('stucco_rough', 2.2, { white: 1, bump: 1.4 }), brick: S('brick', 2.4), siding: S('siding', 2, { white: 0.7 }), wood: S('wood', 1.6), concrete: S('concrete', 2.6), cast: S('concrete', 2.6, { white: 1 }), maple: S('wood', 1.6, { white: 0.9 }), tiltup: S('tiltup', 3.5, { white: 1 }),
    stain: S('concrete_stain', 3), flat: S('roof_flat', 3), clay: S('roof_clay', 2), asphalt: S('asphalt', 3), gravel: S('gravel', 2),
    paint: { color: 0xffffff, rough: 0.62 }, trim: { color: 0xffffff, rough: 0.45 }, steel: { color: 0xffffff, rough: 0.36, metal: 0.85 }, iron: { color: 0xffffff, rough: 0.55, metal: 0.6 }, chrome: { color: 0xffffff, rough: 0.14, metal: 1 }, rubber: { color: 0xffffff, rough: 0.92 }, gloss: { color: 0xffffff, rough: 0.12 }, felt: { color: 0xffffff, rough: 1 }, leather: { color: 0xffffff, rough: 0.5 },
    corr: { draw: [128, 128, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 78 * Math.sin(x / w * Math.PI * 8); c.fillStyle = `rgb(${v | 0},${v | 0},${v + 4 | 0})`; c.fillRect(x, 0, 1, h); } c.fillStyle = 'rgba(90,60,30,.10)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 6 + Math.random() * 40); }], tile: 0.5, rough: 0.48, metal: 0.55, bump: 1.6 },
    rib: { draw: [128, 128, (c, w, h) => { c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { let g = c.createLinearGradient(x, 0, x + 22, 0); g.addColorStop(0, '#8d8d8d'); g.addColorStop(0.3, '#fff'); g.addColorStop(0.7, '#fff'); g.addColorStop(1, '#7c7c7c'); c.fillStyle = g; c.fillRect(x, 0, 22, h); } }], tile: 0.8, rough: 0.42, metal: 0.5, bump: 2 },
    slat: { draw: [64, 128, (c, w, h) => { c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { c.fillStyle = '#3c3c3c'; c.fillRect(0, y + 24, w, 6); c.fillStyle = '#9a9a9a'; c.fillRect(0, y + 30, w, 2); c.fillStyle = '#fafafa'; c.fillRect(0, y, w, 2); } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 14, 1); } }], tile: 0.4, rough: 0.6, bump: 1.2 },
    planks: { draw: [512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { const y = i * 64, v = 0.72 + Math.random() * 0.3; c.fillStyle = `rgb(${235 * v | 0},${226 * v | 0},${214 * v | 0})`; c.fillRect(0, y, w, 64); for (let k = 0; k < 30; k++) { c.strokeStyle = `rgba(60,40,24,${0.05 + Math.random() * 0.16})`; c.lineWidth = 0.6 + Math.random() * 1.8; const yy = y + Math.random() * 64; c.beginPath(); c.moveTo(0, yy); c.bezierCurveTo(w * .3, yy + Math.random() * 8 - 4, w * .7, yy + Math.random() * 8 - 4, w, yy + Math.random() * 4 - 2); c.stroke(); } if (Math.random() < 0.6) { const kx = Math.random() * w, ky = y + 14 + Math.random() * 36; for (let r = 9; r > 1; r -= 2) { c.strokeStyle = `rgba(50,30,16,${0.12 + 0.05 * r / 2})`; c.beginPath(); c.ellipse(kx, ky, r * 1.8, r * 0.8, 0, 0, 7); c.stroke(); } } c.fillStyle = 'rgba(20,12,6,.8)'; c.fillRect(0, y, w, 2.5); const cut = Math.random() * w; c.fillRect(cut, y, 2.5, 64); c.fillStyle = 'rgba(40,40,40,.8)'; for (const dx of [-9, 11]) for (const dy of [14, 50]) { c.beginPath(); c.arc(cut + dx, y + dy, 1.8, 0, 7); c.fill(); } } }], tile: 1.3, rough: 0.7, bump: 0.7 },
    check: { draw: [128, 128, (c, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) & 1 ? '#f2efe8' : '#25272b'; c.fillRect(i * 32, j * 32, 32, 32); } for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(120,110,100,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, Math.random() * w, 3, 3); } }], tile: 1.6, rough: 0.3 },
    epoxy: { draw: [256, 256, (c, w, h) => { c.fillStyle = '#c9ccd0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = Math.random(); c.fillStyle = v < 0.4 ? 'rgba(40,44,50,.5)' : v < 0.7 ? 'rgba(255,255,255,.6)' : 'rgba(150,120,90,.4)'; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.4, 1 + Math.random() * 2.4); } }], tile: 1.4, rough: 0.22 },
    vct: { draw: [512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 226 + ((i * 7 + j * 13 + i * j) % 5) * 6; c.fillStyle = `rgb(${v},${v},${v - 3})`; c.fillRect(i * 64, j * 64, 64, 64); } for (let i = 0; i < 5200; i++) { const v = Math.random(); c.fillStyle = v < 0.5 ? 'rgba(90,84,72,.13)' : 'rgba(255,255,255,.3)'; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 6, 1 + Math.random() * 2); } c.fillStyle = 'rgba(60,56,48,.3)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 64, 0, 1, h); c.fillRect(0, i * 64, w, 1); } }], tile: 2.44, rough: 0.34 },
    carpet: { draw: [256, 256, (c, w, h) => { c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { const v = Math.random(); c.fillStyle = v < 0.5 ? 'rgba(20,20,24,.2)' : 'rgba(255,255,255,.24)'; c.fillRect(Math.random() * w, Math.random() * h, 1.2, 2.2); } c.fillStyle = 'rgba(0,0,0,.09)'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); }], tile: 1.2, rough: 1, bump: 0.5 },
    tile: { draw: [256, 256, (c, w, h) => { c.fillStyle = '#9b978d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 222 + ((i * 5 + j * 11) % 7) * 5; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 1.5); } }], tile: 1.2, rough: 0.24, bump: 0.6 },
    terrazzo: { draw: [512, 512, (c, w, h) => { c.fillStyle = '#e2ddd2'; c.fillRect(0, 0, w, h); const K = ['#b9a88c', '#8f8a80', '#f7f4ec', '#6f7d74', '#c9b79a']; for (let i = 0; i < 4200; i++) { c.save(); c.translate(Math.random() * w, Math.random() * h); c.rotate(Math.random() * 6); c.fillStyle = K[i % 5]; const r = 1 + Math.random() * 3.4; c.fillRect(-r, -r * 0.6, r * 2, r * 1.2); c.restore(); } c.fillStyle = '#b08d4e'; c.fillRect(0, 0, w, 2); c.fillRect(0, 0, 2, h); }], tile: 1.8, rough: 0.2 },
    solar: { draw: [256, 512, (c, w, h) => { c.fillStyle = '#aeb4b8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { c.fillStyle = `rgb(${14 + (i * 3 + j) % 4 * 3},${24 + (i + j * 2) % 5 * 3},${46 + (i * 2 + j) % 4 * 5})`; c.fillRect(6 + i * 41, 6 + j * 41.8, 39, 39.8); c.fillStyle = 'rgba(190,200,210,.35)'; c.fillRect(6 + i * 41 + 12, 6 + j * 41.8, 1, 39.8); c.fillRect(6 + i * 41 + 26, 6 + j * 41.8, 1, 39.8); } }], tile: 1, rough: 0.12, metal: 0.4 },
    // a flat roof's cap sheet: metre-wide rolls of mineral felt, each lapped over the next and torched down, the bitumen squeezed out along the lap
    roof: { draw: [1024, 1024, (c, w, h) => { const R = w / 4; for (let i = 0; i < 4; i++) { const v = 214 + (i * 37 % 4) * 8; c.fillStyle = `rgb(${v},${v},${v - 2})`; c.fillRect(i * R, 0, R, h); } for (let i = 0; i < 60000; i++) { const v = Math.random(); c.fillStyle = v < 0.5 ? 'rgba(40,40,42,.22)' : 'rgba(255,255,255,.3)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
      const lap = (x, y, a, b) => { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x, y, a, b); }; for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(38,36,34,.6)'; for (let y = 0; y < h; y += 7) c.fillRect(i * R, y, 2 + Math.random() * 3.5, 7); lap(i * R - 3, 0, 3, h); const y = (i * 397 + 120) % h; c.fillRect(i * R, y, R, 3); c.fillStyle = 'rgba(38,36,34,.6)'; c.fillRect(i * R, y, R, 3); lap(i * R, y - 3, R, 3); } }], tile: 4, rough: 0.94, bump: 0.6 },
    acoustic: { draw: [128, 128, (c, w, h) => { c.fillStyle = '#ecebe6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = 'rgba(110,106,96,.2)'; c.fillRect(Math.random() * w, Math.random() * h, 1.2, 1.2); } c.fillStyle = '#b9b7ae'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h); }], tile: 0.6, rough: 1 },
    mesh: { draw: [64, 64, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = '#dfe2e6'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.stroke(); }], tile: 0.09, rough: 0.5, metal: 0.7, alpha: 0.4, two: 1 },
    glass: { glass: 0.2 }, dark: { glass: 0.82 }, glow: { glow: 1 },
  };
  const FILL = /* glsl */`#include <emissivemap_fragment>
{ float kUp = (vec4(normal, 0.0) * viewMatrix).y; totalEmissiveRadiance += diffuseColor.rgb * uFill * (0.86 + 0.3 * kUp); }`;
  const uFill = { value: 0.34 }; // how bright a lit room is: its lamps, by day and by night alike
  function mat(name) {
    let m = M.get(name); if (m) return m; const inside = name.startsWith('in:'), k = inside ? name.slice(3) : name, D = DEF[k]; if (!D) throw new Error('setkit: no material ' + name);
    if (D.glow) m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    else if (D.glass) m = new THREE.MeshStandardMaterial({ color: k === 'dark' ? 0x10161c : 0xbfd6de, roughness: 0.05, metalness: k === 'dark' ? 0.6 : 0.1, transparent: true, opacity: D.glass, depthWrite: false, vertexColors: true, side: THREE.DoubleSide });
    else {
      const s = D.set ? T[D.set] || {} : {}, o = { color: 0xffffff, vertexColors: true, roughness: D.set ? 1 : D.rough ?? 0.7, metalness: D.metal || 0 };
      if (D.set) { if (s.c) o.map = s.c; if (s.n) { o.normalMap = s.n; o.normalScale = new THREE.Vector2(D.bump || 1, D.bump || 1); } if (s.arm) o.roughnessMap = s.arm; }
      if (D.draw) { const t = canvasTex(...D.draw); t.anisotropy = 8; o.map = t; if (D.bump) { o.bumpMap = t; o.bumpScale = D.bump; } }
      if (D.alpha) { o.alphaTest = D.alpha; } if (D.two) o.side = THREE.DoubleSide;
      m = new THREE.MeshStandardMaterial(o);
      const white = D.white || 0; // a painted scan: its own colour taken out, so the paint is the colour given
      if (inside || white) { m.onBeforeCompile = sh => { sh.uniforms.uFill = uFill; if (inside) sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', FILL); if (white) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\n vec4 mTex = texture2D(map, vMapUv); float mL = dot(mTex.rgb, vec3(0.2126, 0.7152, 0.0722)); vec3 mFar = textureLod(map, vMapUv, 9.0).rgb; float mA = max(0.05, dot(mFar, vec3(0.2126, 0.7152, 0.0722)));\n diffuseColor.rgb *= mix(mTex.rgb, vec3(clamp(mix(1.0, mL / mA, 0.75), 0.35, 1.5)), ${white.toFixed(2)});\n#endif`); }; m.customProgramCacheKey = () => `setkit-${inside ? 1 : 0}-${white}`; }
    }
    const wr = WEARS[k]; if (wr && T.wear && !D.glow && !D.glass) { // it has been here a while
      const f = m.onBeforeCompile, key = inside || D.white ? m.customProgramCacheKey() : 'setkit-0-0', U = { value: new THREE.Vector4(wr[0], wr[1] * (inside ? 0.45 : 1), wr[2] * (inside ? 0.6 : 1), wr[3] * (inside ? 0.6 : 1)) }, tm = (D.tile || 1).toFixed(3);
      m.onBeforeCompile = (sh, r) => { f(sh, r); Object.assign(sh.uniforms, { uWr: U, uWear: { value: T.wear.c } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aE; varying vec4 vE; varying vec2 vM;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvE = aE; vM = uv * ${tm};`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uWr; varying vec4 vE; varying vec2 vM; float sChip = 0.0, sRel = 0.0;\n' + WEAR + WEAR_BUMP).replace('#include <color_fragment>', WEAR_FS).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.93, sChip);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - 0.85 * sChip;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (length(vViewPosition) < 22.0) normal = wBump(-vViewPosition, normal, sRel, faceDirection);'); };
      m.customProgramCacheKey = () => key + '-w' + tm;
    }
    m.name = 'set:' + name; m.userData.tile = D.tile || 1; M.set(name, m); return m;
  }
  const _c = new THREE.Color(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), Y = new THREE.Vector3(0, 1, 0), _e = new THREE.Euler();

  function begin() {
    const bins = new Map(), bin = m => { let b = bins.get(m); if (!b) bins.set(m, b = { p: [], n: [], u: [], c: [], e: [] }); return b; };
    // each corner knows how far it is from its face's own edges, in metres [along, of, up, of]; what has none is far from any
    const pad = b => { while (b.e.length < b.p.length / 3 * 4) b.e.push(9, 18, 9, 18); };
    const rgb = c => { if (Array.isArray(c)) return c; _c.setHex(c === undefined ? 0xffffff : c); return [_c.r, _c.g, _c.b]; };
    // a quad: corners in order (anticlockwise from outside), a normal, uv in metres
    function quad(name, a, b, c, d, n, uv, col, e) { const m = mat(name), B = bin(m), t = 1 / m.userData.tile, C = rgb(col); pad(B); if (e) for (const i of [0, 1, 2, 0, 2, 3]) B.e.push(e[i === 0 || i === 3 ? 0 : 1], e[2], e[i < 2 ? 3 : 4], e[5]); for (const i of [0, 1, 2, 0, 2, 3]) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d; B.p.push(p[0], p[1], p[2]); B.n.push(n[0], n[1], n[2]); B.u.push(uv[i * 2] * t, uv[i * 2 + 1] * t); B.c.push(C[0], C[1], C[2]); } }
    const norm = (a, b, c) => { _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _a.cross(_b).normalize(); return [_a.x, _a.y, _a.z]; };
    const B = {
      quad, bins,
      box(m, x0, x1, y0, y1, z0, z1, c) {
        if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return B;
        const w = x1 - x0, h = y1 - y0, d = z1 - z0, X0 = [0, w, w, 0, h, h], Z0 = [0, d, d, 0, h, h], XT = [0, w, w, 0, d, d];
        quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [x0, y0, x1, y0, x1, y1, x0, y1], c, X0); quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [-x1, y0, -x0, y0, -x0, y1, -x1, y1], c, X0);
        quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [-z1, y0, -z0, y0, -z0, y1, -z1, y1], c, Z0); quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [z0, y0, z1, y0, z1, y1, z0, y1], c, Z0);
        quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, -z1, x1, -z1, x1, -z0, x0, -z0], c, XT); quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [x0, z0, x1, z0, x1, z1, x0, z1], c, XT); return B;
      },
      // a wall along x (axis 'x', thickness t0..t1 in z) or along z (axis 'z', thickness in x), with rectangular holes [a0, a1, y0, y1]
      wall(m, axis, a0, a1, y0, y1, t0, t1, holes = [], c) {
        // one skin: faces only where there is air, and each corner knows the whole wall's edges, so no seam shows or wears
        const as = [...new Set([a0, a1, ...holes.flatMap(h => [h[0], h[1]])])].filter(v => v >= a0 && v <= a1).sort((p, q) => p - q), ys = [...new Set([y0, y1, ...holes.flatMap(h => [h[2], h[3]])])].filter(v => v >= y0 && v <= y1).sort((p, q) => p - q), nA = as.length - 1, nY = ys.length - 1;
        if (t1 - t0 < 1e-4) return B; const solid = (i, j) => i >= 0 && j >= 0 && i < nA && j < nY && !holes.some(h => (as[i] + as[i + 1]) / 2 > h[0] && (as[i] + as[i + 1]) / 2 < h[1] && (ys[j] + ys[j + 1]) / 2 > h[2] && (ys[j] + ys[j + 1]) / 2 < h[3]), X = axis === 'x', W = a1 - a0, H = y1 - y0, D = t1 - t0;
        // P: along, up, through -> the world; the faces of a wall along z are the same ones, turned
        const P = X ? (a, y, t) => [a, y, t] : (a, y, t) => [t, y, a], N = X ? (a, y, t) => [a, y, t] : (a, y, t) => [t, y, a], Q = (p, q, r, s, n, uv, e) => X ? quad(m, p, q, r, s, n, uv, c, e) : quad(m, q, p, s, r, n, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], c, [e[1], e[0], e[2], e[3], e[4], e[5]]);
        const span = (n, f, put) => { let s = -1; for (let k = 0; k <= n; k++) { const on = k < n && f(k); if (on && s < 0) s = k; if (!on && s >= 0) { put(s, k); s = -1; } } };
        for (let i = 0; i < nA; i++) span(nY, j => solid(i, j), (s, e) => { const u = as[i], v = as[i + 1], b = ys[s], h = ys[e], V = [b - y0, h - y0, H]; Q(P(u, b, t1), P(v, b, t1), P(v, h, t1), P(u, h, t1), N(0, 0, 1), [u, b, v, b, v, h, u, h], [u - a0, v - a0, W, ...V]); Q(P(v, b, t0), P(u, b, t0), P(u, h, t0), P(v, h, t0), N(0, 0, -1), [-v, b, -u, b, -u, h, -v, h], [a1 - v, a1 - u, W, ...V]); });
        for (let i = 0; i <= nA; i++) { const u = as[i]; span(nY, j => solid(i - 1, j) && !solid(i, j), (s, e) => { const b = ys[s], h = ys[e]; Q(P(u, b, t1), P(u, b, t0), P(u, h, t0), P(u, h, t1), N(1, 0, 0), [-t1, b, -t0, b, -t0, h, -t1, h], [0, D, D, 0, h - b, h - b]); }); span(nY, j => !solid(i - 1, j) && solid(i, j), (s, e) => { const b = ys[s], h = ys[e]; Q(P(u, b, t0), P(u, b, t1), P(u, h, t1), P(u, h, t0), N(-1, 0, 0), [t0, b, t1, b, t1, h, t0, h], [0, D, D, 0, h - b, h - b]); }); }
        for (let j = 0; j <= nY; j++) { const y = ys[j]; span(nA, i => solid(i, j - 1) && !solid(i, j), (s, e) => { const u = as[s], v = as[e]; Q(P(u, y, t1), P(v, y, t1), P(v, y, t0), P(u, y, t0), [0, 1, 0], [u, -t1, v, -t1, v, -t0, u, -t0], [0, v - u, v - u, 0, D, D]); }); span(nA, i => !solid(i, j - 1) && solid(i, j), (s, e) => { const u = as[s], v = as[e]; Q(P(u, y, t0), P(v, y, t0), P(v, y, t1), P(u, y, t1), [0, -1, 0], [u, t0, v, t0, v, t1, u, t1], [0, v - u, v - u, 0, D, D]); }); }
        return B;
      },
      // a round bar from a to b (r at a, r2 at b), its ends closed
      rod(m, a, b, r, c, seg = 10, r2 = r, caps = true) {
        _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _a.length(); if (L < 1e-4) return B; _q.setFromUnitVectors(Y, _a.divideScalar(L)); const P = (ang, rr, h) => { _v.set(Math.cos(ang) * rr, h, Math.sin(ang) * rr).applyQuaternion(_q); return [a[0] + _v.x, a[1] + _v.y, a[2] + _v.z]; }, N = ang => { _v.set(Math.cos(ang), (r - r2) / L, Math.sin(ang)).normalize().applyQuaternion(_q); return [_v.x, _v.y, _v.z]; }, M1 = mat(m), Bn = bin(M1), t = 1 / M1.userData.tile, C = rgb(c), ax = [_a.x, _a.y, _a.z];
        for (let i = 0; i < seg; i++) { const g0 = i / seg * 6.28319, g1 = (i + 1) / seg * 6.28319, p = [P(g1, r, 0), P(g0, r, 0), P(g0, r2, L), P(g1, r2, L)], n = [N(g1), N(g0), N(g0), N(g1)], uv = [g1 * r, 0, g0 * r, 0, g0 * r, L, g1 * r, L]; for (const k of [0, 1, 2, 0, 2, 3]) { Bn.p.push(...p[k]); Bn.n.push(...n[k]); Bn.u.push(uv[k * 2] * t, uv[k * 2 + 1] * t); Bn.c.push(...C); }
          if (caps) for (const [e, rr, s] of [[0, r, -1], [L, r2, 1]]) { if (rr < 1e-3) continue; const o = [a[0] + ax[0] * e, a[1] + ax[1] * e, a[2] + ax[2] * e], q0 = P(g0, rr, e), q1 = P(g1, rr, e); for (const [v, uu, vv] of s > 0 ? [[o, 0, 0], [q1, Math.cos(g1) * rr, Math.sin(g1) * rr], [q0, Math.cos(g0) * rr, Math.sin(g0) * rr]] : [[o, 0, 0], [q0, Math.cos(g0) * rr, Math.sin(g0) * rr], [q1, Math.cos(g1) * rr, Math.sin(g1) * rr]]) { Bn.p.push(...v); Bn.n.push(ax[0] * s, ax[1] * s, ax[2] * s); Bn.u.push(uu * t, vv * t); Bn.c.push(...C); } } }
        return B;
      },
      post(m, x, z, y0, y1, r, c, seg = 10, r2 = r) { return B.rod(m, [x, y0, z], [x, y1, z], r, c, seg, r2); },
      // a flat outline [[a, b]...] (anticlockwise) pushed along an axis: 'z' (a = x, b = y), 'x' (a = z, b = y), 'y' (a = x, b = z)
      prism(m, pts, axis, t0, t1, c) {
        const V = (p, t) => axis === 'z' ? [p[0], p[1], t] : axis === 'x' ? [t, p[1], p[0]] : [p[0], t, p[1]], tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), M1 = mat(m), Bn = bin(M1), k = 1 / M1.userData.tile, C = rgb(c);
        const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), flip = (area < 0) !== (axis !== 'z'), turn = axis !== 'z'; // (the triangles come out one way round whichever way the outline goes)
        for (const [t, s] of [[t1, 1], [t0, -1]]) { const n = axis === 'z' ? [0, 0, s] : axis === 'x' ? [s, 0, 0] : [0, s, 0]; for (const f of tri) { const o = (s > 0) !== turn ? f : [f[0], f[2], f[1]]; for (const i of o) { Bn.p.push(...V(pts[i], t)); Bn.n.push(...n); Bn.u.push(pts[i][0] * k, pts[i][1] * k); Bn.c.push(...C); } } }
        let run = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-5) continue; const A = flip ? [q, p] : [p, q], a = V(A[0], t1), b = V(A[0], t0), cc = V(A[1], t0), d = V(A[1], t1); quad(m, a, b, cc, d, norm(a, b, cc), [t1, run, t0, run, t0, run + L, t1, run + L], c); run += L; }
        return B;
      },
      sheet(m, a, b, c, d, col, uv) { const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]); quad(m, a, b, c, d, norm(a, b, c), uv || [0, 0, w, 0, w, h, 0, h], col); return B; },
      lathe(m, x, y, z, prof, c, seg = 14) { for (let i = 0; i + 1 < prof.length; i++) B.rod(m, [x, y + prof[i][1], z], [x, y + prof[i + 1][1], z], prof[i][0], c, seg, prof[i + 1][0], i === 0 || i === prof.length - 2); return B; },
      ball(m, x, y, z, r, c, seg = 10) { return B.lathe(m, x, y, z, Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + i / 6 * Math.PI; return [Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r]; }), c, seg); },
      add(o, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
        o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(), W = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
        o.traverse(q => { if (!q.isMesh || q.visible === false || q.userData.noBake) return; const g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, Bn = bin(q.material); _m.multiplyMatrices(W, inv).multiply(q.matrixWorld); _n3.getNormalMatrix(_m); Bn.raw = true;
          for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); Bn.p.push(_v.x, _v.y, _v.z); if (N) _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); else _v.set(0, 1, 0); Bn.n.push(_v.x, _v.y, _v.z); Bn.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); } }); return B;
      },
      done(group, o = {}) {
        const out = []; for (const [m, b] of bins) { if (!b.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); pad(b); if (WEARS[(m.name || '').replace(/^set:(in:)?/, '')]) g.setAttribute('aE', new THREE.Float32BufferAttribute(b.e, 4)); if (!b.raw) g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); const q = new THREE.Mesh(g, m), clear = m.transparent || m.isMeshBasicMaterial; q.castShadow = !clear && o.cast !== false; q.receiveShadow = !clear; group.add(q); out.push(q); }
        bins.clear(); return out;
      },
    };
    return B;
  }
  // a board: draw(ctx, w, h) on a canvas of px a metre; glow: how bright it burns (0: painted, lit like anything else)
  function sign(draw, w, h, px = 128, glow = 0) { const t = canvasTex(Math.round(w * px), Math.round(h * px), draw); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; const m = glow ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(glow, glow, glow), toneMapped: false, transparent: true, alphaTest: 0.02 }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: false }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); }
  // neon: each path a list of [x, y] points in metres, bent into glass tube
  function neon(paths, hex, r = 0.012, glow = 3) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(glow), toneMapped: false }); for (const p of paths) { const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], q[1], 0)), false, 'catmullrom', 0.25); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, p.length * 6, r, 6), m)); } return g; }
  return { mat, begin, sign, neon, uFill };
}
