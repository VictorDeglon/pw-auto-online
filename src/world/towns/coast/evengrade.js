// Even grades. src/world/roadsurface.js gives each piece of a street its own height profile and pins it to the next, and the map splits a street at every junction: a piece takes the next one's end height over that
// one's whole half width, so on a hill every piece began level for 8 m and then dived, a stair with a step a block (La Jolla Shores Drive: slope changes of 15 to 20% in 8 m; a street is built to 1 or 2).
// Here a street is one line from end to end, however many pieces the map has it in: it keeps to the land, holds the height of any bigger road it runs through, and between those bends as little as it can (the least
// change of slope: Whittaker's smoother, a banded system solved in one go). What stands beside it (walks, banks, rails) follows from the same line.
//   evenGrades(RoadSurface)       once, before any road is laid: its profileAt answers the even line. Handed over in requests.md
// Bridges and the pieces next to them keep the profile they have: their ramps are designed (roadsurface.js _lifts), and the line is held to them.
const ST = 2, LAND = 8, BEND = [170, 150, 130, 105, 85, 70, 50]; // metres between points of the line; how far a side street stays level before the road it meets; by class, the length of wave that is flattened out by half
const along = (p, s, o) => { let k = 0, c = 0, l = hyp(p[2] - p[0], p[3] - p[1]); while (s > c + l && k < p.length - 4) { c += l; k += 2; l = hyp(p[k + 2] - p[k], p[k + 3] - p[k + 1]); } const f = l ? (s - c) / l : 0; o[0] = p[k] + (p[k + 2] - p[k]) * f; o[1] = p[k + 1] + (p[k + 3] - p[k + 1]) * f; return o; };
// the line y nearest to d (each point's weight w) that bends least: (W + lam D'D) y = W d, D the second difference; five diagonals
import { closeCurbs } from './curbends.js'; // (and each curb ends where the next begins)
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot is ten times the work for the same number)
export function even(d, w, lam) { const n = d.length; if (n < 3) return Float64Array.from(d); const A = new Float64Array(n), B = new Float64Array(n), C = new Float64Array(n), y = new Float64Array(n); for (let i = 0; i < n; i++) { A[i] = w[i]; y[i] = w[i] * d[i]; }
  for (let i = 1; i + 1 < n; i++) { const l = typeof lam === 'number' ? lam : lam[i]; A[i - 1] += l; A[i] += 4 * l; A[i + 1] += l; B[i - 1] -= 2 * l; B[i] -= 2 * l; C[i - 1] += l; } // (B[i]: i with i+1, C[i]: i with i+2)
  for (let i = 0; i < n; i++) { if (i + 1 < n) { const m = B[i] / A[i]; A[i + 1] -= m * B[i]; if (i + 2 < n) B[i + 1] -= m * C[i]; y[i + 1] -= m * y[i]; } if (i + 2 < n) { const m = C[i] / A[i]; A[i + 2] -= m * C[i]; y[i + 2] -= m * y[i]; } }
  for (let i = n - 1; i >= 0; i--) y[i] = (y[i] - (i + 1 < n ? B[i] * y[i + 1] : 0) - (i + 2 < n ? C[i] * y[i + 2] : 0)) / A[i]; return y; }
export function evenGrades(RoadSurface, { bend = BEND } = {}) {
  const Q = RoadSurface.prototype; if (Q.evenGrades) return; Q.evenGrades = true; const first = Q.profileAt, plan = Q.planJunctions;
  Q.planJunctions = function (...a) { const n = plan.apply(this, a); for (const c of this.corners) { c.swa = this.sw[c.ra]; c.swb = this.sw[c.rb]; } this.curbEnds = closeCurbs(this); return n; }; // (how wide each street's walk comes into the corner: roundwalk.js)
  const fresh = (R, ri) => { const P = R.prof && R.prof[ri]; return P && !(R.prov[ri] !== undefined && R.epoch && R.prov[ri] !== R.epoch()) ? P : null; };
  Q.profileAt = function (ri, s, ter) { if (this.given && this.given[ri]) return first.call(this, ri, s, ter); /* (worked out beforehand: src/world/grades.js) */ const E = this._even || (this._even = new Map()); let P = fresh(this, ri); // (E: the profiles made even, by the array itself: one built anew isn't)
    if (P && (E.get(ri) === P || E.get(ri) === 1)) { const n = P.length, x = Math.max(0, Math.min(n - 1.001, this.len[ri] > 0 ? s / this.len[ri] * (n - 1) : 0)), i = Math.floor(x); return P[i] + (P[i + 1] - P[i]) * (x - i); }
    if (E.get(ri) === 1) return first.call(this, ri, s, ter); // being made: as it was, for whoever asks meanwhile
    this._line(ri, ter, E); return first.call(this, ri, s, ter); };
  // the street ri is a piece of: [[piece, whether it runs backwards], ...] in order
  Q._street = function (ri) { const own = j => this.len[j] > 0 && !(this.spans && this.spans[j]) && !(this.given && this.given[j]), out = [[ri, 0]], seen = new Set([ri]); if (!own(ri)) return null;
    for (const way of [1, 0]) { let cur = ri, end = way, L = 0; while (L < 2500) { const c = this._next(cur, end); if (c < 0) break; const j = c >> 1, e = c & 1; if (seen.has(j) || !own(j)) break; const back = this._next(j, e); if (back >> 1 !== cur) break; /* (both ways the same: a fork's third arm is its own street) */ seen.add(j); L += this.len[j]; way ? out.push([j, e]) : out.unshift([j, 1 - e]); cur = j; end = 1 - e; } }
    return out; };
  Q._line = function (ri, ter, E) {
    const T = this._street(ri); if (!T) { E.set(ri, 1); first.call(this, ri, 0, ter); E.set(ri, this.prof[ri]); return; } for (const [j] of T) E.set(j, 1);
    const mine = new Set(T.map(t => t[0])), D = [], W = [], at = []; let base = 0, prov, none = false; const o = [0, 0], q = {};
    for (const [j, rev] of T) { first.call(this, j, 0, ter); const P = this.prof[j], L = this.len[j], n = P.length, raw = this._smooth(j, ter), S = raw.none ? P : raw.P, half = this.roads[j][2] / 2; if (this.prov[j] !== undefined) prov = this.prov[j]; if (!(P[0] === P[0])) none = true;
      const dual = !!(this.dcells || (this._mids && this._mids.get(j))), val = (A, s) => { const x = Math.min(n - 1.001, s / L * (n - 1)), i = Math.floor(x); return A[i] + (A[i + 1] - A[i]) * (x - i); };
      const big = new Set(), m = Math.max(1, Math.round(L / ST)); at.push([base, m, L]); for (let i = 0; i <= m; i++) { const s = (rev ? 1 - i / m : i / m) * L, k = base + i; along(this.roads[j][3], s, o); const u = this.query(o[0], o[1], q), far = u && u.road !== j && !mine.has(u.road) && this._dom(u.road, j) && u.d < this.roads[u.road][2] / 2 + 0.5; let d = val(S, s), w = 1;
        if (far) { d = val(P, s); w = 4000; big.add(u.road); } // in a bigger road: that one's height
        else if (dual) d = val(P, s); if (k < D.length) { if (w >= W[k]) { D[k] = w > W[k] ? d : (D[k] + d) / 2; W[k] = w; } } else { D.push(d); W.push(w); } } for (const r of big) { const h2 = this.roads[r][2] / 2, low = 0.02 * (h2 - 1), qn = {}; for (let i = 0; i <= m; i++) { const k = base + i; if (W[k] > 2) continue; const s = (rev ? 1 - i / m : i / m) * L; along(this.roads[j][3], s, o); this._near(r, o[0], o[1], qn); if (qn.d > h2 + LAND || qn.s < 0.01 || qn.s > this.len[r] - 0.01) continue; const h = this.profileAt(r, qn.s, ter) - low; if (h === h) { D[k] = h; W[k] = 300; } } } base += m; } // the landing before it
    if (!none && D.length > 3) { // its two ends: at a road it runs into, held (above); where it was pinned to something else, there
      for (const [k, [j, rev], fin] of [[0, T[0], 0], [D.length - 1, T[T.length - 1], 1]]) { const P = this.prof[j], up = (fin ? 1 - rev : rev) ? 1 : 0, e = P[up ? P.length - 1 : 0], raw = this._smooth(j, ter); if (!raw.none && this.dcells && this._deckEnd(j, up)) { D[k] = e; W[k] = 1e6; } /* (at a bridge: exactly there) */ else if (!raw.none && Math.abs(e - raw.P[(fin ? 1 - rev : rev) ? P.length - 1 : 0]) > 0.02 && W[k] < 2) { D[k] = e; W[k] = 4000; } }
      // near a height it is held to, the land counts for less: the way down from it is the line's own
      const F = W.slice(); W.forEach((w, i) => { if (w > 2) for (let d = 1; d < 22; d++) for (const k of [i - d, i + d]) if (F[k] < 2) F[k] = Math.min(F[k], 0.04 + 0.96 * (d / 22) ** 2); });
      const lam = (1 / (2 * Math.sin(Math.PI * ST / (bend[this.roads[ri][1]] || 80)))) ** 4; let Y = even(D, F, lam);
      { // a street that ends on its own middle (a loop on a stem), or where it began: there it is as high as itself
        const N = D.length, ends = [0, 1].map(fin => { const [j, rev] = T[fin ? T.length - 1 : 0], p = this.roads[j][3], up = (fin ? 1 - rev : rev) ? 1 : 0, o = up ? p.length - 2 : 0; return [p[o], p[o + 1], fin ? N - 1 : 0]; }); let tied = false;
        for (const [ex, ez, k] of ends) { if (F[k] > 1e5) continue; let hit = -1; T.forEach(([j, rev], t) => { const p = this.roads[j][3], [b, m, L] = at[t]; let c = 0, best = this.roads[j][2] / 2 + 0.5; /* (rounding the bends moved the corner it ended on: the nearest spot of the line) */
            for (let i = 0; i + 3 < p.length; i += 2) { const ux = p[i + 2] - p[i], uz = p[i + 3] - p[i + 1], l = hyp(ux, uz), f = l > 0 ? Math.max(0, Math.min(1, ((ex - p[i]) * ux + (ez - p[i + 1]) * uz) / (l * l))) : 0, d = hyp(p[i] + ux * f - ex, p[i + 1] + uz * f - ez); if (d < best) { const g = L > 0 ? (c + f * l) / L : 0, q = b + (rev ? 1 - g : g) * m; if (Math.abs(q - k) * ST > 14) { best = d; hit = Math.min(N - 1, Math.max(0, Math.round(q))); } } c += l; } });
          if (hit < 0) continue; const both = hit === 0 || hit === N - 1, h = both ? (Y[0] + Y[N - 1]) / 2 : Y[hit]; for (const i of both ? [hit, k] : [k]) { D[i] = h; F[i] = 4000; for (let d = 1; d < 22; d++) for (const v of [i - d, i + d]) if (F[v] < 2) F[v] = Math.min(F[v], 0.04 + 0.96 * (d / 22) ** 2); } tied = true; }
        if (tied) Y = even(D, F, lam); }
      T.forEach(([j, rev], t) => { const P = this.prof[j], n = P.length, [b, m] = at[t]; for (let i = 0; i < n; i++) { const x = Math.min(m - 0.001, (rev ? 1 - i / (n - 1) : i / (n - 1)) * m), k = Math.floor(x); P[i] = Y[b + k] + (Y[b + k + 1] - Y[b + k]) * (x - k); } }); }
    for (const [j] of T) { if (prov !== undefined) { this.prov[j] = prov; this.hadProv = true; } E.set(j, this.prof[j]); } };
}
