// The places somebody modeled for this world, for both maps: a name and an icon on the flat one, a little model on the 3D one (src/ui/map3d.js has the models, by kind).
// [name, type (its icon and its row in the sidebar), kind, x, z, size in metres, shown until this many metres a pixel, turn (its +z), radians]
import { AIRPORTS } from '../world/airports.js';
const ROWS = [
  // Poway
  ['Old Poway Park', 'park', 'depot', -165, -1110, 190, 26, 0.3], ['Old Midland Road', 'attraction', 'row', -88, -945, 130, 5, 0], ['Poway High School', 'school', 'school', 900, -4380, 330, 26, 0],
  ['Poway City Hall', 'attraction', 'hall', -700, 655, 110, 8, 0], ['Palomar Medical Center', 'hospital', 'hospital', -1957, -4070, 190, 40, 0.2], ['Sheriff Station', 'police', 'sheriff', -1050, 535, 90, 10, 0],
  ['Sportspark', 'park', 'field', -597, 1898, 230, 12, 0], ['Lake Poway', 'water', 'dock', 2150, -5150, 420, 30, 0.6], ['Lake Poway Dam', 'attraction', 'dam', 2300, -5520, 260, 12, 0.2],
  ['Mount Woodson', 'peak', 'masts', 5800, -5418, 330, 45, 0], ['Outdoor Shooting Range', 'gun', 'range', 5982, -1686, 210, 26, Math.PI / 4],
  // round it
  ['Lake Ramona Dam', 'attraction', 'dam', 3520, -7050, 300, 20, -0.4], ['Rancho Bernardo Inn', 'attraction', 'mission', -2828, -6366, 210, 18, 0], ['Rancho Bernardo High School', 'school', 'school', -2916, -3807, 300, 14, 0.4], ['Bernardo Golf', 'park', 'golf', -3250, -4720, 420, 12, 0],
  ['Lake Hodges Bridge', 'attraction', 'bridge', -3592, -10748, 330, 24, 0], ['Lake Hodges Dam', 'attraction', 'dam', -8746, -9423, 230, 30, 1.2], ['Lake Miramar Dam', 'attraction', 'dam', -6560, 5090, 300, 26, 0.8], ['Old Mission Dam', 'attraction', 'dam', -770, 13288, 120, 20, 0],
  ['Miramar Tower', 'military', 'tower', -10380, 9270, 150, 60, 0], ['Geisel Library', 'library', 'library', -18921, 8720, 130, 45, 0],
  // the coast
  ['Oceanside Pier', 'pier', 'pier', -32785, -25793, 460, 90, -0.957], ['Scripps Pier', 'pier', 'pier', -20620, 10325, 330, 30, -1.884], ['Crystal Pier', 'pier', 'pier', -20850, 18131, 270, 40, -1.311], ['Ocean Beach Pier', 'pier', 'pier', -20655, 23358, 570, 60, -2.2], ['Imperial Beach Pier', 'pier', 'pier', -9310, 42055, 455, 90, -1.575],
  ['La Jolla Cove', 'beach', 'cove', -22205, 12118, 190, 40, 0], ['Casa Coralina', 'attraction', 'casa', -22299, 12319, 110, 12, 0.6], ['The Comber', 'attraction', 'coaster', -20233, 20866, 170, 70, 0], ['Hotel Coronet', 'attraction', 'hotel', -13385, 30850, 190, 80, 2.46],
  // downtown and the avenues
  ['The Ballpark', 'stadium', 'ballpark', -11401, 27963, 250, 75, 0.6], ['The Carrier', 'attraction', 'carrier', -13098, 27222, 310, 110, Math.PI / 2], ['Gaslamp Arch', 'attraction', 'arch', -11685, 27886, 26, 5, 0],
  ...[['Hillcrest', -11701, 23402], ['North Park', -8900, 23385], ['Normal Heights', -8115, 21737], ['Kensington', -6650, 21748], ['City Heights', -6272, 23254], ['University Heights', -10391, 22429], ['Barrio', -10274, 28656], ['The Boulevard', -9111, 22618], ['Third Avenue', -4324, 34833], ['El Cajon', 6752, 18245], ['Lakeside', 10590, 11190]].map(([n, x, z]) => [n + ' Sign', 'attraction', 'arch', x, z, 26, 9, 0]),
  ['La Mesa Clock', 'attraction', 'clock', 1458, 21570, 20, 12, 0], ['The Big Lemon', 'attraction', 'lemon', 385, 24044, 20, 40, 0], ['Tijuana Arch', 'attraction', 'bigarch', -192, 46812, 75, 110, 0],
  ['San Diego International Airport', 'airport', 'airport', -14617, 25104, 2860, 110, -1.85],
  ...AIRPORTS.map(a => [a.name, 'airport', 'airstrip', a.x, a.z, a.len, a.isGangBase ? 24 : 45, a.rot]),
];
export const MAPPLACES = ROWS.map(([name, type, model, x, z, size, far, turn]) => ({ name, type, model, x, z, size, far, turn, area: 0 }));
// joins them to the game's landmarks, in place of the map's own mark for the same thing
export function addMapPlaces(L) {
  for (const p of MAPPLACES) for (let i = L.length - 1; i >= 0; i--) { const q = L[i], d = Math.hypot(q.x - p.x, q.z - p.z); if (!q.model && (d < 60 && q.type === 'attraction' && p.type !== 'gun' || q.type === p.type && d < Math.max(140, p.size * (p.type === 'airport' ? 0.5 : 1)))) L.splice(i, 1); }
  L.push(...MAPPLACES);
}
