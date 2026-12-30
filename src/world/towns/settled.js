// When may something be set down on the ground outside Poway? A tile's heights arrive long before its ground does: at first there are posts 31 m apart, seconds later the land as it is drawn, cut to every
// street, with the graded banks beside the walks. A place built in between took its heights from the posts: Logan Avenue's shops stood 15 cm low after a jump across the map, and the bank came up over their concrete and doorsteps.
//   const ready = groundWatch({ outer: () => OUTER, core: (x, z) => is this Poway's own ground?, focus: () => { x, z }, view: () => metres })
//   ready(x, z) -> 0  wait: it comes in a moment      1  so far off that nothing is built there yet: go by the posts, and look again (./index.js)      2  as it will stay
const NEAR = 250, SPOTS = [[0, 0], [-45, -45], [45, -45], [-45, 45], [45, 45]];   // (tiles are built from 300 m past the view: outer.js BUILD_PAD); a place reaches about this far, so into the next tile too
export function groundWatch({ outer, core, focus, view }) {
  return (x, z) => { const o = outer(); if (!o.ready || core(x, z)) return 2; if (o.meshAt(x, z) === null) return 0;
    const T = o.idx.tile, f = focus(), far = view() + NEAR; let all = 2;
    for (const [a, b] of SPOTS) { const X = x + a, Z = z + b; if (core(X, Z) || o.builtAt(X, Z)) continue;
      const i = Math.floor(X / T), j = Math.floor(Z / T), t = o.tiles.get(i + '_' + j); if (t && (t.broken || t.failed)) continue;   // (it will never come: the posts are all there is)
      if (Math.hypot(Math.max(i * T - f.x, 0, f.x - i * T - T), Math.max(j * T - f.z, 0, f.z - j * T - T)) < far) return 0; all = 1; }
    return all; };
}
// the ground under a place in a few heights, and has it moved since?
export const groundUnder = (heightAt, x, z) => { const o = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) o.push(heightAt(x + i * 18, z + j * 18)); return o; };
export const moved = (a, b, by = 0.06) => a.some((h, i) => Math.abs(h - b[i]) > by);
