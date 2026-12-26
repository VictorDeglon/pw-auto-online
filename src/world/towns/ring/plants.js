// What the owners of halls and offices plant: a hedge under the windows, a tree every so often in the strip before the front, colour by the door and the sign, pines and gums
// round the offices. (Trees seen from the air are in the game already; lawns and slopes grow by themselves.)
import { hallOf } from './tiltup.js';
import { SIGNS } from './lots.js';
import { rng, pick } from './kit.js';
export const ringPlants = (halls, offices) => (add, U) => {
  const G = U.heightAt, bed = (H, r, office) => {
    const kind = r(), tree = office ? pick(r, ['pine', 'eucalyptus', 'eucalyptus', 'crape', 'jacaranda']) : pick(r, ['crape', 'jacaranda', 'eucalyptus', 'palm_queen', 'pine', 'olive']), hh = 0.55 + r() * 0.4;
    for (const e of H.E) { const front = e === H.front; if (H.docks.has(e.i) || e.L < 7 || !front && r() < (office ? 0.15 : 0.55)) continue; const gap = [e.L / 2 - 3.4, e.L / 2 + 3.4]; let u = 1 + r() * 0.6, run = r() < 0.75;
      while (u < e.L - 1) { if (front && u > gap[0] && u < gap[1]) { u = gap[1]; continue; } if (r() < 0.06) run = !run; if (run) add('shrub', ...e.at(u, 1.15 + (r() - 0.5) * 0.35), hh * (0.8 + r() * 0.45)); if (run && r() < 0.16) add(r() < 0.6 ? 'gazania' : 'bottlebrush', ...e.at(u, 2.1 + r() * 0.8), 0.5 + r() * 0.5); u += 1.05 + r() * 0.55; }
      if (front || office) for (let v = 5 + r() * 5; v < e.L - 3; v += 10 + r() * 9) { if (front && Math.abs(v - e.L / 2) < 6) continue; add(tree, ...e.at(v, (office ? 5 : 3.6) + r() * 2.4), tree === 'crape' ? 3.4 + r() * 1.6 : tree === 'palm_queen' ? 7 + r() * 4 : tree === 'eucalyptus' || tree === 'pine' ? 8 + r() * 8 : 4.5 + r() * 2.5); } }
    const s = SIGNS[H.id]; if (s) { const c = Math.cos(s[2]), n = Math.sin(s[2]); for (let i = 0; i < 26; i++) { const u = (r() - 0.5) * 6.4, v = (r() < 0.5 ? -1 : 1) * (0.75 + r() * 1.3); add(r() < 0.55 ? 'gazania' : 'shrub', s[0] + u * c - v * n, s[1] + u * n + v * c, 0.3 + r() * 0.25); } if (kind < 0.6) for (const q of [-1, 1]) add(pick(r, ['crape', 'palm_queen', 'olive']), s[0] + q * (4.5 + r()) * c + 1.8 * n, s[1] + q * (4.5 + r()) * n - 1.8 * c, 4 + r() * 2.5); }
  };
  for (const s of halls) bed(hallOf(s, G), rng(s[0] * 71 + 9), false); for (const s of offices) bed(hallOf(s, G), rng(s[0] * 71 + 9), true);
};
