// The coast: Oceanside to Imperial Beach, La Jolla, Coronado, the bays, and Rancho Santa Fe behind it. What the hooks are: docs/TOWNS.md. What is here: docs/towns/coast.md.
import { oceanside, OCEANSIDE, scripps, SCRIPPS } from './coast/piers.js';
import { sunsetDrive, drivePlants, driveSkip, DRIVE } from './coast/drive.js';
const at = (P, s) => { const l = Math.hypot(P.ux, P.uz), p = [P.ox + P.ux / l * s, P.oz + P.uz / l * s]; return { x: p[0], z: p[1] }; };
export default {
  id: 'coast', regions: ['point-loma', 'ocean-beach', 'mission-beach', 'mission-bay', 'pacific-beach', 'la-jolla', 'torrey-pines', 'del-mar', 'solana-beach', 'rancho-santa-fe', 'encinitas', 'carlsbad', 'oceanside', 'camp-pendleton', 'coronado', 'imperial-beach', 'pacific'],
  skip: (flat, cx, cz) => driveSkip(cx, cz),
  plants(add, U) { drivePlants(add, U); },
  places: [
    { id: 'oceanside-pier', ...at(OCEANSIDE, 190), r: 1500, near: 1300, build: oceanside },
    { id: 'scripps-pier', ...at(SCRIPPS, 160), r: 1500, near: 1300, build: scripps },
    { id: 'sunset-drive', ...at(DRIVE, 110), r: 700, near: 600, build: sunsetDrive },
  ],
};
