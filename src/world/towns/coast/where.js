// Which beach town a place belongs to. The neighbourhoods in src/world/regions.js are circles round an anchor, and between them lies the "county", the back country's; along the shore that is
// Leucadia, Cardiff, Bird Rock, Bay Park: beach streets all the same. The nearest of the coast's own anchors, each measured in its own reach, has them.
import { REGIONS } from '../../regions.js'; import { inland } from './seaside.js';
export const MINE = ['point-loma', 'ocean-beach', 'mission-beach', 'mission-bay', 'pacific-beach', 'la-jolla', 'torrey-pines', 'del-mar', 'solana-beach', 'rancho-santa-fe', 'encinitas', 'carlsbad', 'oceanside', 'camp-pendleton', 'coronado', 'imperial-beach', 'pacific'];
const own = new Set(MINE); let AN = null; const near = (x, z, all) => { let b = null, bd = 1e9; for (const r of all ? REGIONS : (AN ||= REGIONS.filter(r => own.has(r.id) && r.id !== 'pacific'))) { const d = ((r.x - x) ** 2 + (r.z - z) ** 2) / (r.r || 1700) ** 2; if (d < bd) { bd = d; b = r.id; } } return [b, Math.sqrt(bd)]; };
export const beachTown = (x, z, id) => own.has(id) ? id : near(x, z)[0];
const FAR = { 'rancho-santa-fe': 1.22, 'camp-pendleton': 0, carlsbad: 1.6, oceanside: 1.35 }; // (inland of these it is Vista's hills and the new tracts)
// is a place nobody named ('county') the coast's? its nearest anchor of all is one of ours, and not too far; or it lies by the open sea, whoever's anchor is nearer (La Jolla Farms and the road past Scripps are nearest to University City's)
export const isOurs = (x, z) => { const [id, d] = near(x, z, true); return own.has(id) && id !== 'pacific' && d < (FAR[id] ?? 1.9) || inland(x, z) < 1400 && id !== 'tijuana' && id !== 'san-ysidro' && near(x, z)[0] !== 'camp-pendleton'; }; // (nor over the border)
