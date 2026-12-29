// The condominiums, flats and duplexes of the planned towns, 317 of them, and seven clubs, churches and halls among them (ring/sites5.js; tools/world/towns/ringsites-homes.json names them, told apart on the air photo).
// Built with the clay-roof kit: deep windows, shutters, timber balconies, a door with its lantern and number. An estate was built and is painted as one, so what is drawn by lot is drawn by estate:
// stucco and roof from its town's own list (rules.js), clay where the photo shows clay, flat concrete tile where it shows grey.
import { SITES } from './sites5.js';
import { cellsOf, farPlace } from './park.js';
import { missionSteps, farMission, CLAY } from './mission.js';
import { RULES, placeOf } from './rules.js';
import { rng, pick } from './kit.js';

const bare = L => L.map(s => [...s.slice(0, 5), [], ...s.slice(6)]); // (nobody has a loading dock at home)
const clay = bare(SITES['flats-clay']), grey = bare(SITES['flats-grey']), CLUBS = bare(SITES.clubs), isClay = new Set(clay.map(s => s[0]));
// which estate a building belongs to: the ones within a street's width of each other, as they come
const ESTATE = new Map(); { const L = [...clay, ...grey].map(s => { const f = s[6]; let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i] * 2 / f.length; z += f[i + 1] * 2 / f.length; } return { id: s[0], x, z, c: isClay.has(s[0]) }; }); for (const a of L) { if (ESTATE.has(a.id)) continue; const Q = [a]; ESTATE.set(a.id, a.id); while (Q.length) { const b = Q.pop(); for (const c of L) if (!ESTATE.has(c.id) && c.c === b.c && Math.hypot(c.x - b.x, c.z - b.z) < 75) { ESTATE.set(c.id, a.id); Q.push(c); } } } }
const GREYS = [0x77756f, 0x6e675e, 0x7d6d5c, 0x6a625a, 0x8b8174], WOOD = [0x4a3524, 0x5b4630, 0x3f3a33, 0x6a5a48];
export const flatOf = H => { const e = ESTATE.get(H.id) ?? H.id, r = rng(e * 91 + 5), R = RULES[placeOf(H.cx, H.cz)] || RULES.bernardo, red = isClay.has(H.id), K = R.roof.filter(q => q[0] === 'clay' || q[0] === 'tile').map(q => q[1]), n = H.tall < 4.7 && H.A < 1300 ? 1 : H.tall < 8.7 ? 2 : 3, long = Math.max(...H.E.map(e => e.L)), deep = r() < 0.5;
  return { floors: n, storey: n === 1 ? 3.05 : 2.9, col: pick(r, R.walls), clay: red ? pick(r, K.length && R !== RULES.sabre && R !== RULES.mira ? K : CLAY) : pick(r, GREYS), wood: pick(r, WOOD), roof: H.A > 2600 ? 'skirt' : undefined, pitch: red ? 0.32 : 0.36, sides: q => q.L > 10 && (n > 1 || q.L > long * 0.6) ? 'balcony' : red && deep && q.L > 5 ? 'arch' : 'plain' }; };
const clubOf = H => ({ floors: 1, storey: Math.min(5.2, Math.max(3.9, H.tall - 1.6)), clay: H.id === 10689 || H.id === 2399 ? GREYS[1] : CLAY[H.id % CLAY.length], sides: e => e === H.front || e.L > 26 ? 'arch' : e.L > 11 ? 'balcony' : 'plain' });

const FLATS = [...clay, ...grey], cells = cellsOf(FLATS, { id: 'flats', size: 150, see: 140, one: true, make: (Y, F, H) => missionSteps(Y, F, H, flatOf(H)), grounds() { }, beds: { front: 0.7, side: 0.55, back: 0.5 } });
const clubs = cellsOf(CLUBS, { id: 'clubs', size: 300, see: 160, make: (Y, F, H) => missionSteps(Y, F, H, clubOf(H)), grounds() { }, beds: { front: 0.5, side: 0.8, back: 0.7 } });
// seen from afar: one mesh to a square kilometre
export const farBy = (id, cells, o, size = 1100) => { const by = new Map(); for (const c of cells) { const k = Math.floor(c.x / size) + '_' + Math.floor(c.z / size); (by.get(k) || by.set(k, []).get(k)).push(c); } return [...by].map(([k, q]) => farPlace(id + '-far' + k.replace(/-/g, 'm'), q.flatMap(c => c.sites), q, o)); };
export const homePlaces = [...cells, ...farBy('flats', cells, { far: farMission(flatOf), see: 2300 }), ...clubs, ...farBy('clubs', clubs, { far: farMission(clubOf), see: 2300 }, 2600)];
export const homesTaken = [...FLATS, ...CLUBS, ...SITES.gone.map(f => [0, 0, 0, 0, 0, [], f])];
