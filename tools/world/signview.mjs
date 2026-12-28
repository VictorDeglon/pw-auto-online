// The game's signs in Node, close to, from across the street and from down it, by day and by night, with the game's own sign code, shaders, light and grade (tools/world/glshot.mjs). Ten seconds or so.
//   node tools/world/signview.mjs street|wear|shops|centre|hung|all OUTDIR [--only name,name] [--size 1280x720]
//   needs build/softshot (see softshot.mjs) and, in build/softshot/fonts, the open typefaces the signs use (github.com/google/fonts): without one its letters fall back and it says so
import { readdirSync, existsSync, mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { createRequire } from 'node:module';
import { studio } from './softshot.mjs'; import { glstage } from './glshot.mjs';
const A = process.argv.slice(2), opt = k => { const i = A.indexOf('--' + k); return i < 0 ? null : A.splice(i, 2)[1]; }, only = (opt('only') || '').split(',').filter(Boolean), [w, h] = (opt('size') || '1280x720').split('x').map(Number), what = A[0] || 'street', OUT = A[1] || 'build/look/signs'; mkdirSync(OUT, { recursive: true });
const S = await studio(), { THREE } = S, { GlobalFonts, Path2D } = createRequire(join(S.home, 'x.js'))('@napi-rs/canvas'), FD = join(S.home, 'fonts'); globalThis.Path2D ??= Path2D; if (existsSync(FD)) for (const f of readdirSync(FD)) GlobalFonts.registerFromPath(join(FD, f)); else console.log('no fonts in', FD);
const { createType, TYPE } = await S.game('src/world/signtype.js'), { createSignKit } = await S.game('src/world/signkit.js'), { drawStreetSheet } = await S.game('src/world/streetsheet.js'), { createStreetSigns } = await S.game('src/world/streetsigns.js');
{ const have = new Set(GlobalFonts.families.map(f => f.family)); for (const k in TYPE) { const n = TYPE[k].f.replace(/^.*px /, '').replace(/"/g, ''); if (!have.has(n)) console.log('missing typeface:', n); } }
const G = await glstage(S, { w, h }), T = createType(THREE), t0 = performance.now(), SIGN = drawStreetSheet(), tex = new THREE.CanvasTexture(SIGN.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; console.log('the sheet', Math.round(performance.now() - t0), 'ms');
await T.wait(Object.keys(TYPE)); const kit = createSignKit(THREE, { T, atlas: tex }), want = n => !only.length || only.includes(n);
const lay = (kind, size, x, z, y = 0, rep = 2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: kind.c, roughness: 0.95, map: kind.map || null })); m.position.set(x, y, z); m.receiveShadow = true; G.scene.add(m); return m; };
const HEAD = new THREE.SpotLight(0xfff2dc, 0, 120, 0.5, 0.5, 1.2); G.scene.add(HEAD, HEAD.target);
const shoot = async (name, eye, at, o = {}) => { HEAD.intensity = o.hour > 19 && !o.dark ? 90 : 0; HEAD.position.set(eye[0] + 0.4, 0.8, eye[2] + 0.3); HEAD.target.position.set(at[0], at[1] * 0.75, at[2]); HEAD.target.updateMatrixWorld(); const night = o.hour > 19 || o.hour < 5; kit.U.night.value = night ? 1 : 0; const ph = ((o.hour ?? 10.5) - 6) / 12 * Math.PI; kit.U.shSun.value.set(Math.cos(ph), Math.sin(ph) * 0.94, Math.sin(ph) * 0.34).normalize(); await G.shoot({ eye, at, fov: 50, hour: 10.5, ...o, out: join(OUT, name + '.jpg') }); };
const ctx = { S, G, THREE, T, kit, SIGN, shoot, want, lay, createStreetSigns, asked: only };
if (what === 'street' || what === 'all') await street(ctx); if (what === 'wear' || what === 'all') await wear(ctx); if (what !== 'street' && what !== 'wear') { const m = await import('./signscenes.mjs').catch(e => { console.log(e.message); return {}; }); for (const k of what === 'all' ? Object.keys(m) : [what]) if (m[k]) await m[k](ctx); }
console.log('letters kept:', T.count, 'type sheet', (T.used * 100).toFixed(0) + ' %'); process.exit(0);

async function street({ G, THREE, SIGN, shoot, want, lay }) {
  lay({ c: 0x55565a }, [9, 160], 0, 0, 0); lay({ c: 0xaaa79f }, [2, 160], -6, 0, 0.12); lay({ c: 0x8a7a55 }, [60, 160], -37, 0, 0.1); lay({ c: 0x8a7a55 }, [60, 160], 35, 0, 0.05);
  // three rows along the walk: new, some years old, old; the seeds go by place, so the pictures show what the game would
  const at = createStreetSigns({ THREE, scene: G.scene, kit, SIGN, heightAt: () => 0.12 }), sets = [['stop', 0.75], ['speed35', 0], ['deadEnd', 0], ['rider', 0], ['sweep', 0], ['watch', 0], ['school', 0], ['noStop', 0], ['tow', 0], ['evac', 0], ['dumping', 0], ['trail', 0], ['ped', 0], ['oneWay', 0]], pick = k => k.startsWith('speed') ? SIGN.speed.get(+k.slice(5)) : SIGN[k];
  at.gate(1.2, 0.05, 26, -0.3, 0.95, 1.9, 1.75); at.gate(3.1, 0.05, 25.4, -0.3, 0.95, 1.9, 1.75); at.welcome(-9, 24, 0.35, 0.94);
  sets.forEach(([k], i) => { for (const r of [0, 1, 2]) { const x = -7.2 + (i % 7) * 1.35 - r * 0.07, z = 10 - r * 26 - Math.floor(i / 7) * 5; at.plate(pick(k), x, 0.12 + 1.9, z, 0, 1); at.post(x, z, 2.6); } });
  at.blades(-3.2, 30, [{ name: 'Midland Road', dx: 0, dz: -1, block: 14100 }, { name: 'Twin Peaks Road', dx: 1, dz: 0, block: 13600 }]); at.blades(-3.4, 40, [{ name: 'Old Metate Lane', dx: 0.2, dz: -0.98, block: 14700 }, { name: 'Community Road', dx: 0.98, dz: 0.2, block: 13400 }]);
  at.curb(-1.6, 0.02, 33, 0, 1, 13482); at.curb(-1.6, 0.02, 34, 0, 1, 13495);
  at.update(-3, 20, true); console.log(at.stats);
  if (want('blade2')) await shoot('street-blade2', [-3.9, 1.7, 32.1], [-3.2, 2.62, 30]); if (want('blade12')) await shoot('street-blade12', [2, 1.7, 40], [-3, 2.4, 30]); if (want('blade2b')) await shoot('street-blade2b', [-4.6, 1.7, 42], [-3.4, 2.62, 40]);
  if (want('near')) await shoot('street-near', [-6.4, 1.75, 12.6], [-6.2, 2.25, 10]); if (want('near2')) await shoot('street-near2', [-2.6, 1.75, 12.6], [-2.4, 2.25, 10]);
  if (want('mid')) await shoot('street-mid', [-3, 1.7, 21], [-3.4, 2.1, 0]); if (want('row2')) await shoot('street-row2', [-3.2, 1.7, -12], [-3.2, 2.1, -20]); if (want('row3')) await shoot('street-row3', [-3.2, 1.7, -38], [-3.2, 2.1, -46]); if (want('far')) await shoot('street-far', [1.6, 1.6, 70], [-3, 2, 10]);
  if (want('welcome')) await shoot('street-welcome', [-7.2, 1.7, 29], [-8.7, 1.5, 24]); if (want('gate')) await shoot('street-gate', [1.2, 1.6, 29.5], [2, 0.9, 25.8]); if (want('curb')) await shoot('street-curb', [-1.4, 1.1, 34.6], [-1.6, 0.05, 33.4]);
  if (want('night')) await shoot('street-night', [-3, 1.7, 21], [-3.4, 2.1, 0], { hour: 22 });
}

// one sign at six ages, new to old, three seeds of each: the ladder the wear is judged by
async function wear({ G, SIGN, shoot, want }) { const B = kit.builder(), put = (k, x, y, z, age, seed, shot = 0) => { const r = k.startsWith('speed') ? SIGN.speed.get(+k.slice(5)) : SIGN[k], [w, h] = SIGN.wh.get(r); B.sign({ x, y, z, fx: 0, fz: 1, w, h, seed, age, cls: 0, bolts: 1, shot }).face(r, SIGN.size, SIGN.cut.get(r)); };
  [0.05, 0.3, 0.5, 0.7, 0.85, 1].forEach((a, i) => { put('stop', i * 0.85, 2.2, 0, a, 0.13 + i * 0.137); put('speed35', i * 0.85, 1.35, 0, a, 0.71 - i * 0.093); put('deadEnd', i * 1.2, 0, -0.02 - 0, a, 0.37 + i * 0.111, i > 3 ? 1 : 0); }); const m = kit.mesh(B); m.updateMatrixWorld(); G.scene.add(m);
  if (want('ladder')) await shoot('wear-ladder', [2.2, 1.5, 3.7], [2.2, 1.5, 0]); if (want('close')) await shoot('wear-close', [3.4, 2.0, 1.5], [3.4, 2.05, 0]); if (want('wnight')) await shoot('wear-night', [2.2, 1.5, 3.9], [2.2, 1.5, 0], { hour: 22 }); }
