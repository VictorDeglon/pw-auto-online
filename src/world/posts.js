// The outer tiles' height posts have holes where the elevation data has none (129 of ten million, along the shore north of Oceanside): they
// read 700 m under the sea, and the ground had a pit there. A post that can't be land takes the middle of its good neighbours'.
//   mendPosts(h, n) -> how many   h: n x n posts in decimetres over the sea, changed in place
export function mendPosts(h, n) {
  const bad = v => !(v > -600 && v < 25000); let N = 0;
  for (let k = 0; k < h.length; k++) { if (!bad(h[k])) continue; N++; const q = [], i = k % n, j = (k / n) | 0; for (let r = 1; r < n && q.length < 3; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r || i + a < 0 || j + b < 0 || i + a >= n || j + b >= n) continue; const v = h[k + b * n + a]; if (!bad(v)) q.push(v); }
    q.sort((a, b) => a - b); h[k] = q.length ? q[q.length >> 1] : 0; }
  return N;
}
