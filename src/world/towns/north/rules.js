// What kind of house stands where, from the estates to the mountains: weights for src/world/bldgen.js's own styles, by neighbourhood. And barns: the map says "building" for nearly all of them out here;
// a plain box of a barn's size, well back from the street, on ranch land, is one.
const EST = { house: [['estate', 46], ['spanish', 30], ['ranch', 20], ['modern', 4]] }, RANCH = { house: [['ranch', 74], ['estate', 14], ['spanish', 12]], strip: [['metal', 60], ['canvas', 20], ['tile', 20]] }, OPEN = { house: [['ranch', 80], ['bungalow', 14], ['spanish', 6]], strip: [['metal', 60], ['canvas', 30], ['tile', 10]] };
const MOUNTAIN = { house: [['cottage', 62], ['ranch', 26], ['bungalow', 12]], strip: [['canvas', 55], ['metal', 45]] }, TRACT70 = { house: [['tract', 58], ['ranch', 32], ['spanish', 10]] };
export const LOOKS = { 'green-valley': EST, 'valle-verde': { house: [['spanish', 42], ['estate', 34], ['tract', 16], ['ranch', 8]] }, 'lake-poway': { house: [['spanish', 38], ['tract', 30], ['ranch', 22], ['estate', 10]] }, 'blue-sky': RANCH, 'mt-woodson': { house: [['estate', 34], ['ranch', 34], ['spanish', 26], ['modern', 6]] }, 'iron-mountain': RANCH, sycamore: RANCH,
  ramona: { house: [['ranch', 52], ['bungalow', 22], ['tract', 20], ['spanish', 6]], strip: [['metal', 44], ['canvas', 40], ['tile', 16]] }, julian: MOUNTAIN, palomar: MOUNTAIN, cuyamaca: MOUNTAIN, alpine: { house: [['ranch', 56], ['tract', 24], ['spanish', 20]] }, lakeside: { house: [['bungalow', 38], ['ranch', 38], ['tract', 24]], strip: [['metal', 55], ['canvas', 35], ['tile', 10]] },
  fallbrook: { house: [['ranch', 46], ['spanish', 28], ['bungalow', 16], ['tract', 10]], strip: [['canvas', 46], ['tile', 30], ['metal', 24]] }, 'valley-center': RANCH, 'safari-park': OPEN, 'lake-hodges': { house: [['spanish', 38], ['bungalow', 26], ['ranch', 26], ['modern', 10]] }, 'mission-trails': TRACT70, backcountry: OPEN, county: OPEN };
const HIGH = [2400, -4200, 5400, -600], PARK70 = [-1600, -6500, -300, -5600], within = (b, x, z) => x >= b[0] && x < b[2] && z >= b[1] && z < b[3];
const WORKING = new Set(['ramona', 'valley-center', 'julian', 'lakeside', 'alpine', 'fallbrook', 'iron-mountain', 'sycamore', 'backcountry', 'county', 'safari-park', 'mt-woodson', 'blue-sky']), HILLS = new Set(['julian', 'palomar', 'cuyamaca']);
const h1 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
export function look(o, S) {
  const high = within(HIGH, o.x, o.z), L = high ? RANCH : within(PARK70, o.x, o.z) ? TRACT70 : LOOKS[o.region]; if (L) o.arch = L;
  const cls = !o.cls || o.cls === '.' || o.cls === 'g' || o.cls === 's', back = !o.street || o.street.d > 38;
  if ((high || WORKING.has(o.region)) && cls && o.kind === 0 && back && S.A > 95 && S.A < 620 && S.fill > 0.92 && S.aspect < 3.4 && o.h < 7.5 && !(o.ctx && (o.ctx.parking || o.ctx.school)) && (o.ctx ? o.ctx.near >= 1 && o.ctx.near < 9 : true) && h1(o.x, o.z) < (S.aspect > 1.5 ? 0.62 : 0.4)) o.cls = 'y';
}
export function plan(P, o) { if (HILLS.has(o.region) && P.type === 'house') P.chimney = true; } // (a stove in every house where it snows)
