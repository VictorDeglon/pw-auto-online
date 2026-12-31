// The community center on the park, finished in 2022: its measures, shared by the building (commcenter.js) and its rooms (commrooms.js). Off an aerial photograph (USGS/USDA, public domain) turned square to
// its walls, and off the builders' own pictures of the finished rooms, looked at and measured from; which door leads where is partly guessed.
//   a runs along the building (26 degrees south of east), b across it to the south, metres from O. world(a, b) -> [x, z]
export const O = [-1240, 680], A = 25.5 * Math.PI / 180, CA = Math.cos(A), SA = Math.sin(A), TURN = -A, world = (a, b) => [O[0] + a * CA - b * SA, O[1] + a * SA + b * CA];
// front: the hall under the timber roof with its two side pieces, the arched doors at either end; a wing each side; the court's three sides; the big halls in a row
export const FRONT = { x0: 26.6, x1: 39.4, z0: -4.6, z1: 13.4, mid: 33, low: 4.3, hi: 6.0, c0: 30.3, c1: 35.7, rise: 1.35 }, ARCH = { half: 1.2, spring: 2.3 };
export const WING = 4.3, WEST = { x0: -5.5, x1: 26, z0: 16.5, z1: 49, in: 15.5, n: 26, s: 39.5, h: 5.2 }, HALL = { x0: 39, x1: 63.5, z0: 16.5, z1: 33.5, h: 6.4 };
// the ballroom: u = b - 16.5 across, v = a - 39 in from the passage. windows [middle, half, from, to]
export const BALL = { W: 17, D: 24.5, H: 5.3, door: [8.5, 0.95, 2.3], outs: [[2.6, 0.92, 0, 2.3], [14.4, 0.92, 0, 2.3]], tall: [5.6, 8.5, 11.4].map(u => [u, 0.85, 0.9, 3.35]), high: [2.6, 6.4, 10, 14.6, 18.4, 22].map(v => [v, 0.72, 3.45, 4.85]), fold: 12.2 };
// the mirror room, in the west wing's south arm: u = 49 - b, v = 26 - a
export const MIRROR = { W: 9.1, D: 15.6, H: 3.5, door: [4.8, 0.95, 2.3], high: [2.4, 6.2, 10, 13.8].map(v => [v, 1.1, 2.35, 3.15]) };
// the bed before the front, between the forecourt and the drive: along a, how far north it goes (the edge of the mapped car park); its outline in world metres (rules.js: nothing wild in it)
export const BEDN = [[-5, -10.4], [4.3, -20.6], [15.1, -23.6], [48.4, -16.6], [52.5, -9.6]], BEDS = -8.7, BEDPOLY = [[-5, BEDS], ...BEDN, [52.5, BEDS]].flatMap(([a, b]) => world(a, b));
