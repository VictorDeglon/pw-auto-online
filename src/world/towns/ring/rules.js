// What tells the planned towns apart, house by house: a master plan fixed the roof, the paint and the cladding for a whole community, and thirty years of owners' rules have kept them.
//   placeOf(x, z) -> a key of TOWNS below, or null       look(o, S), plan(P, o, S): src/world/towns/index.js
// house: the styles of src/world/bldgen.js, weighed; roof: [kind of tile, colour, weight]; walls: paint; skin: cladding for a share of the houses (skinK) in place of the style's own;
// two: how many of the big ones are two floors high; stone: a foot of stone on the front; strip: how shops are fronted; clay: civic buildings roofed in clay
import { regionAt } from '../../regions.js'; import { inNorth } from '../../infill.js';
import { TYPE } from '../../bldgen.js'; import { setKept } from '../../../nature/kept.js';
const RED = [['clay', 0xa2654a, 5], ['clay', 0xb0785a, 4], ['clay', 0x955f4c, 3]], BLEND = [['tile', 0x9b5f43, 5], ['tile', 0xa97a5c, 4], ['tile', 0x8a5a44, 3], ['clay', 0xad7458, 2]], BROWN = [['tile', 0x6e5a4a, 5], ['tile', 0x7d6a58, 4], ['shingle', 0x5f5247, 4], ['tile', 0x8a7560, 2]], GREY = [['tile', 0x77756f, 5], ['tile', 0x666b66, 3], ['tile', 0x8b8174, 3], ['tile', 0x5d554d, 2]], COMP = [['shingle', 0x6a625a, 5], ['shingle', 0x77706a, 4], ['shingle', 0x55504b, 3], ['shingle', 0x7d6d5c, 3], ['tile', 0x8f7a64, 1]];
export const RULES = {
  // 1962 on, for people done with work: one floor, low red roofs, white and cream stucco, slump block, arches at the door
  bernardo: { house: [['spanish', 52], ['ranch', 26], ['tract', 22]], roof: RED, walls: [0xf3ead8, 0xefe2c9, 0xf6f1e6, 0xe6d5b8, 0xe9dcc6, 0xd9c4a3], skin: [['block_slump', 5], ['stucco_lace', 5], ['stucco_sand', 4]], skinK: 0.45, strip: [['tile', 88], ['canvas', 12]], clay: 0.95 },
  heights: { house: [['spanish', 40], ['tract', 46], ['estate', 14]], roof: [...RED, ...BLEND], walls: [0xf1e6d2, 0xead9be, 0xf4ede0, 0xe0c9a8, 0xe6cdb2], skinK: 0, strip: [['tile', 90], ['canvas', 10]], clay: 0.9 },
  // 1985 to 95, behind one long wall: two floors, peach and sand, blended tile, a round window over the door
  carmel: { house: [['tract', 82], ['spanish', 18]], roof: BLEND, walls: [0xefd9c0, 0xe8cbae, 0xf0e2ce, 0xe3c6a6, 0xead3bf, 0xd8b99a, 0xf2e8d9], skin: [['stucco', 6], ['stucco_sand', 4]], skinK: 0.9, strip: [['tile', 60], ['canvas', 40]], clay: 0.8 },
  // the same years down in the creek: greys and blues, lap siding on the street side, grey tile, gables
  sabre: { house: [['tract', 66], ['cottage', 14], ['ranch', 20]], roof: GREY, walls: [0xd9d6cb, 0xc9cbc4, 0xb9c0bf, 0xe2ddd0, 0xcfc4b2, 0xa9b0ad, 0xd6cbb8], skin: [['siding_lap', 5], ['stucco_sand', 5], ['siding_board_batten', 2]], skinK: 0.5, strip: [['metal', 50], ['tile', 50]] },
  // 1970 to 85 under Black Mountain: earth browns, wood and stucco by turns, shakes long since changed for shingle and flat tile
  penasquitos: { house: [['tract', 56], ['ranch', 34], ['spanish', 10]], roof: BROWN, walls: [0xd9c7a8, 0xc9b591, 0xe3d6bf, 0xb99f7c, 0xcfc0a4, 0xe9dfcc, 0xa98f70], skin: [['siding_board_batten', 3], ['stucco_sand', 5], ['planks_brown', 2], ['siding_lap', 2]], skinK: 0.5, strip: [['tile', 60], ['metal', 25], ['canvas', 15]] },
  // among the gums: wood and board in forest colours; the streets that burned in 2003 came back in stucco, stone and tile
  scripps: { house: [['ranch', 42], ['tract', 34], ['modern', 8], ['estate', 16]], roof: [...BROWN, ...GREY], walls: [0xa9a58c, 0x8f8c74, 0xb7a68a, 0xc9bda2, 0x7f8573, 0xd8cdb6, 0x9a8468], skin: [['siding_board_batten', 5], ['siding_lap', 4], ['stucco_sand', 4], ['planks_brown', 2]], skinK: 0.55, stone: 0.3, strip: [['tile', 40], ['metal', 60]] },
  // 2001 on: close-set, tall, dressed as Tuscany, Santa Barbara or a bungalow by turns, never two alike side by side; ledgestone, dark shutters, barrel tile
  four: { house: [['spanish', 46], ['estate', 26], ['cottage', 10], ['tract', 18]], roof: [['clay', 0xa86a4a, 4], ['clay', 0x9c7358, 4], ['clay', 0xb5805f, 3], ['tile', 0x6f6257, 3], ['tile', 0x7e7a72, 1]], walls: [0xdcc7a3, 0xcdb288, 0xe8dcc3, 0xb99c74, 0xd9b58c, 0xefe7d6, 0xa9977c, 0xc6a98a], skin: [['stucco_sand', 5], ['stucco_lace', 3], ['plaster_earth', 2]], skinK: 0.6, stone: 0.45, strip: [['tile', 50], ['canvas', 50]], clay: 0.7 },
  // Carmel Valley: the coast's version, 1988 to 2005: whiter, clay on all of it, bigger windows
  valley: { house: [['spanish', 50], ['tract', 32], ['estate', 18]], roof: [['clay', 0xb8755a, 5], ['clay', 0xa9694c, 4], ['clay', 0xc28a6c, 2], ['tile', 0x8a7766, 1]], walls: [0xf4eee2, 0xefe3cf, 0xf7f3ea, 0xe6d3b8, 0xeadccb, 0xdcc6a8], skin: [['stucco_fine', 5], ['stucco_lace', 4], ['plaster_smooth', 2]], skinK: 0.8, stone: 0.15, strip: [['tile', 65], ['canvas', 35]], clay: 0.9 },
  // 1971 on, on the old gunnery range: one set of browns for everyone, by the rules
  tierra: { house: [['tract', 64], ['ranch', 26], ['spanish', 10]], roof: [['tile', 0x6b4e3c, 5], ['clay', 0x8f4f38, 4], ['tile', 0x7a6350, 4]], walls: [0xcdb48f, 0xb89a74, 0xd8c5a6, 0xa98a66, 0xc4a985], skin: [['stucco_sand', 6], ['siding_board_batten', 3], ['planks_brown', 2]], skinK: 0.8, strip: [['tile', 75], ['metal', 25]] },
  // 1969 to 80, fast and cheap: one plan in four turned about; shingle, stucco with a board front, colours picked by each owner since
  mira: { house: [['tract', 48], ['ranch', 32], ['bungalow', 20]], roof: [...COMP, ['tile', 0x8f4f38, 2]], walls: [0xe6d9bf, 0xd3dce0, 0xe9e4d6, 0xc9b892, 0xb9c6b4, 0xe8cfae, 0xf0ead9, 0x9fb0b8, 0xd8a98a], skin: [['stucco', 4], ['siding_board_batten', 3], ['siding_lap', 2], ['stucco_aged', 3]], skinK: 0.6, strip: [['tile', 35], ['metal', 35], ['canvas', 30]] },
  // 1951 to 60: a thousand square feet, a low gable, a picture window, a carport shut in since; half of them done over
  clairemont: { house: [['ranch', 52], ['bungalow', 40], ['modern', 8]], roof: COMP, walls: [0xeee6d4, 0xdfe3df, 0xf4f0e6, 0xcdd9d6, 0xe7d3b4, 0xb8c4c9, 0xf0dcb8, 0xd9cdb8, 0x8fa3a0], skin: [['stucco_aged', 4], ['stucco', 4], ['siding_lap', 3], ['brick_painted', 1]], skinK: 0.6, one: true, strip: [['metal', 45], ['canvas', 35], ['tile', 20]] },
  // University City: 1960s ranch houses south of the canyon, tiled condominiums by the hundred north of it
  utc: { house: [['ranch', 45], ['tract', 40], ['modern', 15]], roof: [...COMP, ...BROWN], walls: [0xe9dfcc, 0xd8cbb2, 0xc9bca2, 0xefe9dc, 0xbfb39c], skinK: 0, flats: [['tile', 0x8a5a44, 4], ['clay', 0xa9614a, 4], ['tile', 0x6e5a4a, 2]], strip: [['tile', 40], ['metal', 60]] },
  mesa: { house: [['bungalow', 50], ['ranch', 50]], roof: COMP, walls: [0xe9e2d2, 0xd9d3c5, 0xc9c6bb], skinK: 0, strip: [['metal', 50], ['canvas', 30], ['tile', 20]] },
};
const BY = { 'rancho-bernardo': 'bernardo', westwood: 'bernardo', 'high-country': 'bernardo', 'bernardo-heights': 'heights', 'carmel-mountain': 'carmel', 'cm-plaza': 'carmel', 'highland-ranch': 'carmel', 'rolling-hills': 'carmel', 'sabre-springs': 'sabre', penasquitos: 'penasquitos', 'scripps-ranch': 'scripps', 'carmel-valley': 'valley', tierrasanta: 'tierra', 'mira-mesa': 'mira', clairemont: 'clairemont', utc: 'utc', 'kearny-mesa': 'mesa', miramar: 'mesa', 'sorrento-valley': 'mesa' };
export const FOURS = [-9300, -8400, -5450, -5350]; // (4S Ranch has no name of its own on the game's map: north of Black Mountain, west of the freeway)
export const placeOf = (x, z) => x > FOURS[0] && x < FOURS[2] && z > FOURS[1] && z < FOURS[3] ? 'four' : BY[regionAt(x, z).id] || (inNorth(x, z) ? 'bernardo' : null);
// Rancho Bernardo's lawns are its pride and its rules': thick, green and edged, all of them (src/nature/kept.js). East of Pomerado Road's last tracts the ranches begin, and the dry grass with them
setKept((x, z) => { const k = placeOf(x, z); return x < -1400 && (k === 'bernardo' || k === 'heights'); }, { x0: -7000, z0: -8390, x1: -1400, z1: -3010 });
const dice = (x, z, k) => { let h = Math.imul(Math.round(x * 2), 73856093) ^ Math.imul(Math.round(z * 2), 19349663) ^ Math.imul(k, 83492791); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
const draw = (L, u, w) => { let s = 0; for (const e of L) s += w(e); u *= s; for (const e of L) if ((u -= w(e)) <= 0) return e; return L[L.length - 1]; };
export function look(o) { const k = placeOf(o.x, o.z), T = RULES[k]; if (T) o.arch = { house: T.house, strip: T.strip, civicClay: T.clay }; }
// streets were laid out and painted in phases of a few dozen houses: what is near is alike, but no two neighbours share both the paint and the plan
export function plan(P, o) {
  const T = RULES[placeOf(o.x, o.z)]; if (!T) return P; const salt = o.salt || 0, d = k => dice(o.x, o.z, k + salt * 17), home = P.type === TYPE.house || P.type === TYPE.garage || P.type === TYPE.row || P.type === TYPE.apartment; if (!home) return P;
  const phase = dice(Math.floor(o.x / 130), Math.floor(o.z / 130), 5), roofs = (P.type === TYPE.row || P.type === TYPE.apartment) && T.flats || T.roof;
  if (P.wall === 0 || P.type !== TYPE.house) { const n = T.walls.length, i = d(1) < 0.7 ? Math.floor(phase * n) + Math.floor(d(2) * 3) : Math.floor(d(3) * n); P.wallHex = T.walls[i % n]; }
  if (P.roof && P.roof.form !== 'flat' && P.roof.mat !== 'membrane' && !(P.roof.col >= 0)) { const r = draw(roofs, d(4) < 0.62 ? phase : d(5), e => e[2]); P.roof.mat = r[0]; P.roof.col = r[1]; }
  if (P.type === TYPE.house && T.skinK && d(6) < T.skinK && T.skin) P.skin = draw(T.skin, d(7), e => e[1])[0];
  if (P.type === TYPE.house && T.stone && !P.wains && d(8) < T.stone) P.wains = { h: 0.7 + d(9) * 0.5, skin: d(10) < 0.7 ? 'stone_ledgestone' : 'stone_sand' };
  if (T.one && P.floors > 1 && d(11) < 0.8) P.split = null; return P;
}
