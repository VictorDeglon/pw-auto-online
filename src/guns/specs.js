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
// What a gun shop fits, on which guns, and what it changes (each is bought once a gun)
export const ATTACH = {
  muzzle: { name: 'Suppressor', note: 'Far quieter, no flash. A little less punch', cost: 700, on: ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'], dmg: 0.95, heard: 0.28, quiet: true },
  optic: { name: 'Red dot sight', note: 'Tighter when you aim', cost: 450, on: ['pistol', 'smg', 'rifle', 'shotgun'], aim: 0.65 },
  mag: { name: 'Extended magazine', note: 'Half as many rounds again before a reload', cost: 380, on: ['pistol', 'smg', 'rifle', 'sniper'], cap: 1.5 },
  grip: { name: 'Vertical grip', note: 'Kicks a third less', cost: 320, on: ['smg', 'rifle', 'shotgun'], kick: 0.66 },
  laser: { name: 'Laser', note: 'Tighter from the hip', cost: 360, on: ['pistol', 'smg', 'rifle', 'shotgun'], hip: 0.7 },
};
export const FINISHES = [['As it comes', 0], ['Desert tan', 150], ['Forest', 150], ['Nickel', 400], ['Oxblood', 300], ['Brass', 1200]];
export const magOf = (id, att) => { const G = GUNS[id]; return G && G.mag ? Math.round(G.mag * (att && att.mag ? ATTACH.mag.cap : 1)) : 0; };
export const has = (att, k) => !!(att && att[k]);
