// Smooth ground. The land is a grid of heights drawn as triangles, and three's own computeVertexNormals leans each
// corner toward whichever triangles touch it: hillsides showed their triangles, and every tile's edge its seam. These
// normals come from the heights themselves, over the whole grid at once: the slope either side of each post, averaged
// with its neighbours' (a Sobel filter), so light runs over the hills without a crease.
//   const N = landNormals(H, nx, ny, dx, dz)      H: heights before roads were pressed in; dx, dz: metres a post
//   N.at(i, j, out, o)                            the normal at a post, into out[o..o+2]
//   N.blend(x, y, out, o)                         between posts (x, y in posts)
// edge(i, j): a height just past the grid's rim (a neighbour tile's), or null: the rim then leans on its own slope.
export function landNormals(H, nx, ny, dx, dz, edge = null) {
  const h = (i, j) => { if (i >= 0 && j >= 0 && i < nx && j < ny) return H[j * nx + i]; const e = edge ? edge(i, j) : null; if (e !== null && e === e) return e;
    const a = i < 0 ? 0 : i >= nx ? nx - 1 : i, b = j < 0 ? 0 : j >= ny ? ny - 1 : j, a2 = 2 * a - i, b2 = 2 * b - j; return 2 * H[b * nx + a] - H[Math.min(ny - 1, Math.max(0, b2)) * nx + Math.min(nx - 1, Math.max(0, a2))]; }; // carried on in a straight line
  const at = (i, j, out, o = 0) => {
    let a, b, c, d, f, g, p, q; // the eight posts round it: row above a b c, beside d f, below g p q
    if (i > 0 && j > 0 && i < nx - 1 && j < ny - 1) { const k = j * nx + i; a = H[k - nx - 1]; b = H[k - nx]; c = H[k - nx + 1]; d = H[k - 1]; f = H[k + 1]; g = H[k + nx - 1]; p = H[k + nx]; q = H[k + nx + 1]; }
    else { a = h(i - 1, j - 1); b = h(i, j - 1); c = h(i + 1, j - 1); d = h(i - 1, j); f = h(i + 1, j); g = h(i - 1, j + 1); p = h(i, j + 1); q = h(i + 1, j + 1); }
    const sx = -((c + 2 * f + q) - (a + 2 * d + g)) / (8 * dx), sz = -((g + 2 * p + q) - (a + 2 * b + c)) / (8 * dz), l = 1 / Math.sqrt(sx * sx + 1 + sz * sz);
    out[o] = sx * l; out[o + 1] = l; out[o + 2] = sz * l; return out;
  };
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0];
  const blend = (x, y, out, o = 0) => {
    const i = Math.max(0, Math.min(nx - 2, Math.floor(x))), j = Math.max(0, Math.min(ny - 2, Math.floor(y))), u = Math.max(0, Math.min(1, x - i)), v = Math.max(0, Math.min(1, y - j)); at(i, j, A); at(i + 1, j, B); at(i, j + 1, C); at(i + 1, j + 1, D);
    let l = 0; for (let k = 0; k < 3; k++) { const n = (A[k] * (1 - u) + B[k] * u) * (1 - v) + (C[k] * (1 - u) + D[k] * u) * v; out[o + k] = n; l += n * n; } l = 1 / Math.sqrt(l); for (let k = 0; k < 3; k++) out[o + k] *= l; return out;
  };
  return { at, blend };
}
