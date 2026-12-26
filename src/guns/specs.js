// How each gun behaves past its damage and range (index.html WEAPONS): the magazine, the reload, the recoil, what it
// throws out and how loud it is; and what a gun shop can fit to it. Units: seconds, metres, radians, metres a second.
//   mag: rounds in it (0: belt fed, never reloads)   reload: a full one   shell: one at a time, this long each
//   up / side: how far a shot kicks the view, up and sideways   settle: how fast it comes back   bloom: how much a
//   shot opens the spread, and the most it opens to (times the gun's own)   tracer: one round in this many glows
//   (0: none, as handgun and shotgun rounds don't)   v: muzzle velocity   casing: length and radius of the empty
//   flash: size of the muzzle flash   shake: how hard the camera is knocked   heard: how far people react to it
export const GUNS = {
  pistol: { mag: 15, reload: 1.55, up: 0.017, side: 0.005, settle: 9, bloom: [0.35, 2.2], tracer: 0, v: 370, casing: [0.019, 0.0049], flash: 0.55, shake: 0.05, heard: 60 },
  smg: { mag: 32, reload: 1.9, up: 0.0075, side: 0.006, settle: 8, bloom: [0.12, 2.4], tracer: 0, v: 390, casing: [0.019, 0.0049], flash: 0.5, shake: 0.035, heard: 60 },
  shotgun: { mag: 7, shell: 0.52, reload: 0.7, up: 0.062, side: 0.012, settle: 6, bloom: [0.2, 1.4], tracer: 0, v: 400, casing: [0.07, 0.0105, 1], flash: 1.15, shake: 0.16, heard: 85, cycle: 0.34 },
  rifle: { mag: 30, reload: 2.2, up: 0.0115, side: 0.0065, settle: 8, bloom: [0.13, 2.6], tracer: 5, v: 880, casing: [0.045, 0.0048], flash: 0.8, shake: 0.05, heard: 95 },
  sniper: { mag: 5, reload: 2.9, up: 0.075, side: 0.012, settle: 4.5, bloom: [0, 1], tracer: 0, v: 850, casing: [0.071, 0.006], flash: 1.3, shake: 0.2, heard: 120, cycle: 0.42 },
  minigun: { mag: 0, up: 0.0032, side: 0.0042, settle: 7, bloom: [0.05, 1.7], tracer: 4, v: 850, casing: [0.051, 0.0059], flash: 0.95, shake: 0.06, heard: 110, spin: 0.55 },
  rpg: { mag: 1, reload: 2.6, up: 0.05, side: 0.01, settle: 5, flash: 1.6, shake: 0.2, heard: 110 },
  gl: { mag: 6, reload: 3, up: 0.03, side: 0.006, settle: 6, flash: 0.5, shake: 0.09, heard: 60 },
};
// What a gun shop fits: slots, and in each slot parts to choose from. A gun's save is { slot: number, got_slot: 1, got_slot_n: 1, finish }: 0 is how it left the factory,
// 1 has always been the first part (older saves keep theirs). on: the guns it fits. The rest multiplies what the gun does (tune below):
//   dmg, heard (how far it carries), quiet, kick (up), side, aim and hip (the spread), cap (rounds), v (speed), range, flash, reload, draw (how long it takes to come up), zoom (what aiming shows)
export const SLOTS = {
  barrel: { name: 'Barrel', of: [null,
    { name: 'Long barrel', note: 'Flatter and tighter far off, slower to bring up', cost: 520, on: ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'], v: 1.08, aim: 0.88, range: 1.12, draw: 1.15 },
    { name: 'Short barrel', note: 'Quick to bring up, a bigger flash', cost: 460, on: ['rifle', 'shotgun', 'sniper'], v: 0.9, aim: 1.12, range: 0.85, flash: 1.35, draw: 0.8 },
    { name: 'Heavy fluted barrel', note: 'Stays put through a long burst', cost: 680, on: ['rifle', 'smg'], kick: 0.86, side: 0.8, draw: 1.2 }] },
  muzzle: { name: 'Muzzle', of: [null,
    { name: 'Suppressor', note: 'Far quieter, no flash. A little less punch', cost: 700, on: ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'], dmg: 0.95, heard: 0.28, quiet: true, flash: 0.1 },
    { name: 'Compensator', note: 'Vents upward and holds the muzzle down', cost: 340, on: ['pistol', 'smg', 'rifle'], kick: 0.78, heard: 1.1, flash: 1.15 },
    { name: 'Muzzle brake', note: 'Side ports take a third off the kick. Loud', cost: 420, on: ['smg', 'rifle', 'shotgun'], kick: 0.68, side: 1.1, heard: 1.2, flash: 1.3 },
    { name: 'Flash hider', note: 'Three prongs that break the flash up', cost: 260, on: ['smg', 'rifle', 'sniper'], flash: 0.35 },
    { name: 'Choke', note: 'Keeps the shot together further out', cost: 180, on: ['shotgun'], aim: 0.74, hip: 0.8 }] },
  optic: { name: 'Sight', of: [null,
    { name: 'Red dot sight', note: 'Tighter when you aim', cost: 450, on: ['pistol', 'smg', 'rifle', 'shotgun', 'gl'], aim: 0.65 },
    { name: 'Holographic sight', note: 'A ring and a dot in a wide window', cost: 620, on: ['smg', 'rifle', 'shotgun', 'gl'], aim: 0.6, draw: 1.03 },
    { name: 'Prism scope 4x', note: 'Four times closer', cost: 780, on: ['smg', 'rifle', 'sniper'], aim: 0.5, zoom: 4, draw: 1.1 },
    { name: 'Scope 1-6x', note: 'One to six times, in a one-piece mount', cost: 1150, on: ['rifle'], aim: 0.42, zoom: 6, draw: 1.18 },
    { name: 'Long-range scope', note: 'Bigger glass, a taller turret', cost: 1600, on: ['sniper'], aim: 0.8, zoom: 14, draw: 1.1 }] },
  grip: { name: 'Underneath', of: [null,
    { name: 'Vertical grip', note: 'Kicks a third less', cost: 320, on: ['smg', 'rifle', 'shotgun'], kick: 0.66 },
    { name: 'Angled grip', note: 'Steadies it sideways, quick to bring up', cost: 300, on: ['smg', 'rifle', 'sniper'], kick: 0.84, side: 0.6, draw: 0.9 },
    { name: 'Bipod', note: 'Folded under the fore-end; steady when you crouch', cost: 420, on: ['rifle'], kick: 0.8, side: 0.75, draw: 1.12 },
    { name: 'Hand stop', note: 'Small, light, a little steadier', cost: 140, on: ['smg', 'rifle', 'sniper'], kick: 0.9, draw: 0.96 }] },
  laser: { name: 'Side rail', of: [null,
    { name: 'Laser', note: 'Tighter from the hip', cost: 360, on: ['pistol', 'smg', 'rifle', 'shotgun'], hip: 0.7 },
    { name: 'Weapon light', note: 'Lights up what you point it at', cost: 280, on: ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'], light: 1 },
    { name: 'Laser and light', note: 'Both in one housing', cost: 590, on: ['pistol', 'smg', 'rifle', 'shotgun'], hip: 0.7, light: 1, draw: 1.04 }] },
  mag: { name: 'Magazine', of: [null,
    { name: 'Extended magazine', note: 'Half as many rounds again before a reload', cost: 380, on: ['pistol', 'smg', 'rifle', 'sniper', 'shotgun'], cap: 1.5 },
    { name: 'Drum magazine', note: 'Two and a half times the rounds. Heavy, slow to change', cost: 900, on: ['pistol', 'smg', 'rifle'], cap: 2.5, reload: 1.35, draw: 1.2 },
    { name: 'Quick magazine', note: 'A pull loop: a quarter off the reload', cost: 240, on: ['pistol', 'smg', 'rifle', 'sniper'], reload: 0.75 }] },
  stock: { name: 'Stock', of: [null,
    { name: 'Precision stock', note: 'A cheek rest and a long pad: steady when you aim', cost: 540, on: ['rifle', 'smg', 'gl'], aim: 0.85, kick: 0.85, draw: 1.12 },
    { name: 'Compact stock', note: 'Two rods and a plate', cost: 380, on: ['rifle', 'gl'], kick: 1.06, draw: 0.88 },
    { name: 'No stock', note: 'As short as it gets. Kicks', cost: 60, on: ['rifle', 'smg'], kick: 1.35, side: 1.3, draw: 0.72 },
    { name: 'Black synthetic stock', note: 'A pistol grip and a skeleton behind it', cost: 480, on: ['shotgun'], kick: 0.88, reload: 0.95 },
    { name: 'Bird\'s-head grip', note: 'Cut down to a handle', cost: 290, on: ['shotgun'], kick: 1.35, draw: 0.7, hip: 1.1 },
    { name: 'Rubber grips', note: 'Black, moulded round the fingers', cost: 90, on: ['pistol'], kick: 0.93 },
    { name: 'Pearl grips', note: 'For show', cost: 650, on: ['pistol'] }] },
};
export const FINISHES = [['As it comes', 0], ['Desert tan', 150], ['Forest', 150], ['Nickel', 400], ['Oxblood', 300], ['Brass', 1200], ['Graphite', 180], ['Bare steel', 350], ['Navy', 180], ['Bronze', 260], ['Case-hardened', 900], ['Woodland camouflage', 420], ['Arid camouflage', 420], ['Urban camouflage', 420], ['Tiger stripe', 480]];
// two parts that get in each other's way on a gun (tools/guns/combos.mjs finds them; what isn't here must fit): [gun, slot, part, slot, part]
export const CLASH = [['shotgun', 'barrel', 2, 'mag', 1]];
export const partOf = (id, slot, n) => { const S = SLOTS[slot], P = S && S.of[n | 0]; return P && P.on.includes(id) ? P : null; };
export const partsFor = (id, slot) => SLOTS[slot].of.map((p, n) => (p && p.on.includes(id) ? n : 0)).filter(Boolean); // the numbers that fit this gun
export const slotsFor = id => Object.keys(SLOTS).filter(k => partsFor(id, k).length);
export const clashes = (id, att, slot, n) => CLASH.filter(c => c[0] === id && ((c[1] === slot && c[2] === n && (att[c[3]] | 0) === c[4]) || (c[3] === slot && c[4] === n && (att[c[1]] | 0) === c[2]))).map(c => (c[1] === slot ? c[3] : c[1])); // the slots that stop this part
export const has = (att, k) => !!(att && att[k]);
// everything fitted, multiplied together. Kept per gun and parts, so asking every frame costs nothing
const tuned = new Map(), MUL = ['dmg', 'heard', 'kick', 'side', 'aim', 'hip', 'cap', 'v', 'range', 'flash', 'reload', 'draw'];
export function tune(id, att) {
  let k = id; for (const s in SLOTS) k += (att && att[s]) | 0; let t = tuned.get(k); if (t) return t; t = { quiet: false, light: false, laser: false, zoom: 0 }; for (const m of MUL) t[m] = 1;
  for (const s in SLOTS) { const p = partOf(id, s, att && att[s]); if (!p) continue; for (const m of MUL) if (p[m]) t[m] *= p[m]; if (p.quiet) t.quiet = true; if (p.light) t.light = true; if (p.zoom) t.zoom = p.zoom; if (s === 'laser' && p.hip) t.laser = true; } tuned.set(k, t); return t;
}
export const magOf = (id, att) => { const G = GUNS[id]; return G && G.mag ? Math.round(G.mag * tune(id, att).cap) : 0; };
// the first part of each of the five old slots, as the shop's screen and index.html still read them
export const ATTACH = Object.fromEntries(['muzzle', 'optic', 'mag', 'grip', 'laser'].map(k => [k, SLOTS[k].of[1]]));
