// Does a hand-picked Ultra settle at the frame rate, and stay put? Plays src/gfx.js's controllers against made-up machines
// (processor and graphics card so many times slower than one that just holds it) for ten minutes of game time each.
//   node tools/perf/keeper-check.mjs
import assert from 'node:assert';
const store = new Map([['pw-auto-online-gfx', JSON.stringify({ preset: 'ultra', dynamic: true })]]);
Object.assign(globalThis, { devicePixelRatio: 2, innerWidth: 1440, innerHeight: 900, location: { search: '' }, screen: { width: 1440, height: 900 }, matchMedia: () => ({ matches: false }), document: { createElement: () => ({ getContext: () => null }) },
  localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } });
const { loadGfx, makeScaler, makeKeeper, PRESETS } = await import('../../src/gfx.js');
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [name, cpu, gpu] of [['holds it', 0.8, 0.8], ['slow graphics', 0.8, 3], ['slow processor', 1.9, 0.8], ['both slow', 1.7, 3], ['very slow', 2.2, 6]]) {
  const G = loadGfx(); let ratio = 2, less = 0, moves = 0, t = 0, late = 0, n = 0, last = 0; const U = PRESETS.ultra, L = PRESETS.low, sc = makeScaler(G, r => { ratio = r; }), keep = makeKeeper(G, sc, (g, l) => { less = l; moves++; last = t; });
  while (t < 600) {
    const k = (G.view - L.view) / (U.view - L.view), work = 0.012 * cpu * (0.45 + 0.55 * k) * (0.95 + rnd() * 0.1), draw = 0.014 * gpu * (0.12 + 0.88 * (ratio / 2) ** 2 * (1 - less * 0.14)) * (0.95 + rnd() * 0.1);
    const sec = Math.max(1, Math.ceil(Math.max(work, draw) * 60 - 1e-6)) / 60; sc(sec); keep(sec, work, false); t += sec; if (t > 120) { n++; if (sec > 0.017) late++; }
  }
  console.log(name.padEnd(16), `late ${(late / n * 100).toFixed(1)}%`, `resolution x${ratio.toFixed(2)}`, `left out ${less}`, `view ${G.view}`, `moves ${moves}`, `last at ${last | 0} s`);
  if (name === 'very slow') assert(less === 3 && G.view === L.view && ratio < 1 && moves === 7, 'everything given up, once'); // (six times too slow: nothing left to give, and it stops trying)
  else assert(late / n < 0.05, name + ' does not settle');
}
