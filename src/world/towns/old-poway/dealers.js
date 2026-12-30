// Ten car lots along Poway Road where a car can really be bought: who sells it and where they stand, the turntable it turns on while you look, where it waits once it is yours. World metres; a turn r faces (sin r, cos r).
// The list goes to the game's dealers (src/dealers.js, asked for in the notes); the turntables are drawn here. The names are made up. No imports: rules.js reads it too.
export const DEALERS = [
  { name: 'Straight Deal Motors', at: [-2262.1, 780.8, 0.66], pad: [-2236, 768], exit: [-2254, 785, 0.69] },
  { name: 'High Mesa Motors', at: [-1893.9, 435.7, -1.08], pad: [-1915, 458], exit: [-1900, 458, 0.72] },
  { name: 'Red Mesa Auto', at: [-78.5, 446.5, Math.PI], pad: [-112, 433], exit: [-95, 440, Math.PI / 2] },
  { name: 'Big Sky Motors', at: [282, 444.5, Math.PI], pad: [300, 439], exit: [268, 431, Math.PI / 2] },
  { name: 'Tidewater Motors', at: [377, 375, 0], pad: [391, 379], exit: [365, 376.5, Math.PI / 2] },
  { name: 'Crossroads Pre-Owned', at: [543.5, 373.4, 0], pad: [515, 379.5], exit: [556, 373, Math.PI / 2] },
  { name: 'Silver Ridge Motors', at: [851, 369.6, 0], pad: [806, 364], exit: [835, 376, -Math.PI / 2] },
  { name: 'Valley Oak Motors', at: [-15.5, 452, Math.PI], pad: [-22, 434], exit: [-30, 443, Math.PI / 2] },
  { name: 'Wide Canyon Trucks', at: [199.2, 450.6, Math.PI], pad: [186, 441], exit: [207, 434, -Math.PI / 2] },
  { name: 'Second Owner Cars', at: [145.7, 475.6, -2.71], pad: [147, 458], exit: [138, 466, Math.PI / 2] }];
const sq = (x, z, r) => [x - r, z - r, x + r, z - r, x + r, z + r, x - r, z + r];
export const DEALYARD = DEALERS.flatMap(D => [sq(...D.pad, 6.4), sq(D.at[0], D.at[1], 1.4), sq(D.exit[0], D.exit[1], 2.6)]); // nothing parks or grows there
// the turntable: a steel disc a hand above the asphalt, checkered plate worn bright where the wheels go, a painted rim
export function turntable(P, name) { const D = DEALERS.find(q => q.name === name), x = D.pad[0] - P.C.x, z = D.pad[1] - P.C.z; let y = -1e9; for (let i = 0; i < 12; i++) y = Math.max(y, P.gy(x + Math.cos(i * 0.5236) * 3.2, z + Math.sin(i * 0.5236) * 3.2));
  P.lathe(x, y - 0.5, z, [[3.22, 0], [3.22, 0.53], [3.12, 0.56]], 0xd8b23a, { rough: 0.6, metal: 0.2, rust: 0.2, seg: 40 }); P.lathe(x, y - 0.5, z, [[3.12, 0.56], [2.2, 0.565], [2.2, 0.57], [0.4, 0.575], [0, 0.575]], 0x9a9d9e, { rough: 0.42, metal: 0.75, rust: 0.12, seg: 40 });
  P.near(() => { for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.2; P.rod([x + Math.cos(a) * 2.9, y + 0.062, z + Math.sin(a) * 2.9], [x + Math.cos(a) * 2.9, y + 0.07, z + Math.sin(a) * 2.9], 0.03, 0x55585a, { metal: 0.8, rough: 0.5 }); } }); }
