// index.html's own gun code, cut out of the page so that it runs in Node: tools/guns/pagetest.mjs tries every line of it, tools/guns/playgl.mjs takes pictures of what it does.
//   const C = gunCode(page)      its text: how guns are held, the shots, what is thrown, the ranges      nothing   answers to anything and does nothing
//   runGunCode(C, given, onUse)  runs it with `given` standing in for the rest of the page (a name that isn't there is `nothing`) and hands back what the page has
export const nothing = new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () { } : k === 'then' ? undefined : k === 'length' ? 0 : nothing, set: () => true, apply: () => nothing, construct: () => nothing, has: () => true });
export function gunCode(page) {
  const L = page.split('\n'), line = (re, from = 0) => { const i = L.findIndex((l, k) => k >= from && re.test(l)); if (i < 0) throw new Error('not in the page any more: ' + re); return i; }, block = a => { let b = a; if (/\}\s*(\/\/.*)?$/.test(L[a]) && !/\{\s*$/.test(L[a])) return a; while (!/^\}/.test(L[++b])); return b; }, cut = (a, b) => L.slice(a, b + 1).join('\n');
  const g0 = line(/^const GUNWIND/), g1 = line(/^const GFXG/), g2 = (() => { let i = g1; while (!/\}\);\s*(\/\/.*)?$/.test(L[i])) i++; return i; })(), h0 = line(/^function hitscan/), h1 = block(line(/^function updateGun/)), r0 = line(/^const RCARD/), r1 = block(line(/^function setupRanges/)), k0 = line(/^const STRIKE/), l0 = line(/^const LOB/), l1 = block(line(/^function updateProjectiles/)), s0 = line(/^const _sfo\b/), s1 = block(line(/^function roundSeen/)), code = [cut(g0, g2), cut(k0, k0), cut(h0, h1), cut(l0, l1), cut(r0, r1), cut(s0, s1)];
  for (const re of [/^const HOLD\b/, /^function weaponStats/, /^function fitGun/]) { const a = L.findIndex(l => re.test(l)); if (a >= 0 && !(a >= h0 && a <= h1)) code.unshift(cut(a, /^const/.test(L[a]) ? (() => { let i = a; while (!/;\s*(\/\/.*)?$/.test(L[i])) i++; return i; })() : block(a))); }
  { const c0 = line(/^function copShot/); code.push(cut(c0, block(c0))); } // what the police fire at you
  return code.join('\n');
}
export function runGunCode(code, given, onUse = () => { }) {
  const scope = new Proxy(given, { has: (t, k) => typeof k === 'string' && (k in t || !(k in globalThis)), get: (t, k) => { if (k === Symbol.unscopables) return undefined; onUse(k); return k in t ? t[k] : nothing; }, set: (t, k, v) => { onUse(k); t[k] = v; return true; } });
  return new Function('scope', `with (scope) { ${code}\n return { updateProjectiles, LOB, STRIKE, CARGUN, carGun, detonateStickies, launchProjectile, pullTrigger, fitGun, playerShoot, updateGun, reloadGun, selectWeapon, setupRanges, hitscan, bulletHit, shotFrom, copShot, madeOf, muzzlePos, inMag, WEAPONS, GUN, GFXG, GMOD, FLIGHT, ACT, get ranges() { return RANGES; }${/function weaponStats/.test(code) ? ', weaponStats' : ''} }; }`)(scope);
}
