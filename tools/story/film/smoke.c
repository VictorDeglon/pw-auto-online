// Tyre smoke as air moves it: a box of air over the road, cut into cells, in which wheels leave hot smoke and shove the air about. Every step the air is carried along by itself, made to turn where it already turns (the curls a
// coarse grid would lose), pushed up where it is warm, held against the road, and made to neither gather nor thin (pressure). What comes out is how much smoke is where, sixty times a second, and how much of the sun gets to it.
//   gcc -O3 -march=native -fopenmp -o build/film2/smoke tools/story/film/smoke.c -lm
//   build/film2/smoke PLAN OUT      PLAN: plume.js writes it (what the wheels do); OUT: one file, read by plume.js frame by frame
// PLAN, as text: nx ny nz cell(m) steps-a-frame frames  |  sun x y z (towards it, in the box's own axes)  wind x y z  |  absorb rise curl fade  |  then for each frame: n, and n lines: x y z  vx vy vz  radius amount heat
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
typedef float F;
static int X, Y, Z, N; static F h;
#define I(x, y, z) ((x) + X * ((y) + Y * (z)))
#define EACH _Pragma("omp parallel for schedule(static)") for (int z = 1; z < Z - 1; z++) for (int y = 1; y < Y - 1; y++) for (int x = 1; x < X - 1; x++)
static inline F cl(F v, F a, F b) { return v < a ? a : v > b ? b : v; }
static inline F tri(const F *q, F x, F y, F z) { x = cl(x, 0, X - 1.001f); y = cl(y, 0, Y - 1.001f); z = cl(z, 0, Z - 1.001f); int i = x, j = y, k = z; F a = x - i, b = y - j, c = z - k; const F *p = q + I(i, j, k); int s = X, t = X * Y;
  return (1 - c) * ((1 - b) * ((1 - a) * p[0] + a * p[1]) + b * ((1 - a) * p[s] + a * p[s + 1])) + c * ((1 - b) * ((1 - a) * p[t] + a * p[t + 1]) + b * ((1 - a) * p[s + t] + a * p[s + t + 1])); }
static inline void span(const F *q, F x, F y, F z, F *lo, F *hi) { x = cl(x, 0, X - 1.001f); y = cl(y, 0, Y - 1.001f); z = cl(z, 0, Z - 1.001f); const F *p = q + I((int)x, (int)y, (int)z); int s = X, t = X * Y; F a = p[0], b = p[0], v; int o[7] = {1, s, s + 1, t, t + 1, s + t, s + t + 1}; for (int i = 0; i < 7; i++) { v = p[o[i]]; if (v < a) a = v; if (v > b) b = v; } *lo = a; *hi = b; }
// carried along, there and back again: what the trip there and back changed is put right (MacCormack), so edges stay edges
static void carry(F *out, const F *q, const F *u, const F *v, const F *w, F dt, F *tmp) { F k = dt / h;
  EACH { int i = I(x, y, z); tmp[i] = tri(q, x - k * u[i], y - k * v[i], z - k * w[i]); }
  EACH { int i = I(x, y, z); F bx = x - k * u[i], by = y - k * v[i], bz = z - k * w[i], b = tri(tmp, x + k * u[i], y + k * v[i], z + k * w[i]), lo, hi; span(q, bx, by, bz, &lo, &hi); out[i] = cl(tmp[i] + 0.5f * (q[i] - b), lo, hi); } }
static void walls(F *u, F *v, F *w) { // the road below lets nothing through; the other sides are open
#pragma omp parallel for
  for (int z = 0; z < Z; z++) for (int x = 0; x < X; x++) { v[I(x, 0, z)] = 0; if (v[I(x, 1, z)] < 0) v[I(x, 1, z)] = 0; u[I(x, 0, z)] = 0.7f * u[I(x, 1, z)]; w[I(x, 0, z)] = 0.7f * w[I(x, 1, z)]; v[I(x, Y - 1, z)] = v[I(x, Y - 2, z)]; }
#pragma omp parallel for
  for (int z = 0; z < Z; z++) for (int y = 0; y < Y; y++) { u[I(0, y, z)] = u[I(1, y, z)]; u[I(X - 1, y, z)] = u[I(X - 2, y, z)]; }
#pragma omp parallel for
  for (int y = 0; y < Y; y++) for (int x = 0; x < X; x++) { w[I(x, y, 0)] = w[I(x, y, 1)]; w[I(x, y, Z - 1)] = w[I(x, y, Z - 2)]; } }
static unsigned R = 7; static F rnd(void) { R = R * 1664525u + 1013904223u; return (R >> 8) / 16777216.0f; }
int main(int c, char **a) { if (c < 3) return 1; FILE *p = fopen(a[1], "r"), *o = fopen(a[2], "wb"); int sub, fr; F S[3], W[3], ab, rise, curl, fade; if (!p || !o) return 2;
  if (fscanf(p, "%d %d %d %f %d %d %f %f %f %f %f %f %f %f %f %f", &X, &Y, &Z, &h, &sub, &fr, S, S + 1, S + 2, W, W + 1, W + 2, &ab, &rise, &curl, &fade) != 16) return 3; N = X * Y * Z;
#define G(n) F *n = calloc(N, sizeof(F));
  G(u) G(v) G(w) G(u1) G(v1) G(w1) G(d) G(d1) G(t) G(t1) G(tmp) G(pr) G(dv) G(cx) G(cy) G(cz) G(cm) G(li) unsigned char *B = malloc(N * 2); F dt = 1.0f / 60 / sub; int head[8] = {X, Y, Z, fr, 0, 0, 0, 0}; fwrite(head, 4, 8, o); fwrite(&h, 4, 1, o);
  for (int i = 0; i < N; i++) { u[i] = W[0]; v[i] = W[1]; w[i] = W[2]; }
  for (int f = 0; f < fr; f++) { int n; if (fscanf(p, "%d", &n) != 1) return 4; F *E = malloc(sizeof(F) * 9 * (n + 1)); for (int i = 0; i < n * 9; i++) if (fscanf(p, "%f", E + i) != 1) return 5;
    for (int s = 0; s < sub; s++) {
      for (int i = 0; i < n; i++) { F *e = E + i * 9, r = e[6] / h, jx = (rnd() - 0.5f) * r * 0.7f, jy = rnd() * r * 0.4f, jz = (rnd() - 0.5f) * r * 0.7f, gx = (rnd() - 0.5f) * 5.0f, gy = rnd() * 1.7f, gz = (rnd() - 0.5f) * 5.0f, q = e[7] * (0.35f + 1.3f * rnd()); int x0 = cl(e[0] / h - r * 1.6f, 1, X - 2), x1 = cl(e[0] / h + r * 1.6f, 1, X - 2), y0 = 1, y1 = cl(e[1] / h + r * 1.6f + 1, 1, Y - 2), z0 = cl(e[2] / h - r * 1.6f, 1, Z - 2), z1 = cl(e[2] / h + r * 1.6f, 1, Z - 2); // (never the same twice: a tyre slips and bites)
        for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { F dx = (x - e[0] / h - jx) / r, dy = (y - e[1] / h - jy) / r, dz = (z - e[2] / h - jz) / r, k = expf(-(dx * dx + dy * dy + dz * dz) * 2.4f); int j = I(x, y, z); d[j] += k * q * dt; t[j] += k * e[8] * dt; F m = 1 - expf(-k * 26 * dt); u[j] += (e[3] + gx - u[j]) * m; v[j] += (e[4] + gy - v[j]) * m; w[j] += (e[5] + gz - w[j]) * m; } }
      // the small gusts a grid this coarse doesn't have: a few hundred little whirls a second, in the smoke, each its own way
      for (int q = 0; q < 1500; q++) { int x = 3 + rnd() * (X - 6), y = 1 + rnd() * rnd() * (Y - 6), z = 3 + rnd() * (Z - 6), i = I(x, y, z); if (d[i] < 0.03f) continue; F ax = rnd() - 0.5f, ay = rnd() - 0.5f, az = rnd() - 0.5f, r = 1.6f + 2.6f * rnd(), p = 26.0f * (0.4f + rnd()); int n = r * 1.8f; for (int c = -n; c <= n; c++) for (int b = -n; b <= n; b++) for (int a = -n; a <= n; a++) { int X1 = x + a, Y1 = y + b, Z1 = z + c; if (X1 < 1 || Y1 < 1 || Z1 < 1 || X1 > X - 2 || Y1 > Y - 2 || Z1 > Z - 2) continue; F k = p * expf(-(a * a + b * b + c * c) / (r * r)) / r; int j = I(X1, Y1, Z1); u[j] += k * (ay * c - az * b); v[j] += k * (az * a - ax * c); w[j] += k * (ax * b - ay * a); } }
      // turning made stronger where it turns
      EACH { int i = I(x, y, z); cx[i] = (w[i + X] - w[i - X] - v[i + X * Y] + v[i - X * Y]) / (2 * h); cy[i] = (u[i + X * Y] - u[i - X * Y] - w[i + 1] + w[i - 1]) / (2 * h); cz[i] = (v[i + 1] - v[i - 1] - u[i + X] + u[i - X]) / (2 * h); cm[i] = sqrtf(cx[i] * cx[i] + cy[i] * cy[i] + cz[i] * cz[i]); }
      EACH { int i = I(x, y, z); F gx = cm[i + 1] - cm[i - 1], gy = cm[i + X] - cm[i - X], gz = cm[i + X * Y] - cm[i - X * Y], l = sqrtf(gx * gx + gy * gy + gz * gz) + 1e-5f, k = curl * h * dt * cl(d[i] * 6 + 0.1f, 0, 1); gx /= l; gy /= l; gz /= l; u[i] += k * (gy * cz[i] - gz * cy[i]); v[i] += k * (gz * cx[i] - gx * cz[i]) + dt * rise * t[i]; w[i] += k * (gx * cy[i] - gy * cx[i]); F b = dt * 0.35f; u[i] += (W[0] - u[i]) * b; w[i] += (W[2] - w[i]) * b; }
      walls(u, v, w); carry(u1, u, u, v, w, dt, tmp); carry(v1, v, u, v, w, dt, tmp); carry(w1, w, u, v, w, dt, tmp); F *q; q = u; u = u1; u1 = q; q = v; v = v1; v1 = q; q = w; w = w1; w1 = q; walls(u, v, w);
      EACH { int i = I(x, y, z); dv[i] = (u[i + 1] - u[i - 1] + v[i + X] - v[i - X] + w[i + X * Y] - w[i - X * Y]) * 0.5f * h; }
      for (int it = 0; it < 18; it++) for (int rb = 0; rb < 2; rb++) {
#pragma omp parallel for schedule(static)
        for (int z = 1; z < Z - 1; z++) for (int y = 1; y < Y - 1; y++) for (int x = 1 + ((y + z + rb) & 1); x < X - 1; x += 2) { int i = I(x, y, z); F g = (pr[i - 1] + pr[i + 1] + (y > 1 ? pr[i - X] : pr[i]) + pr[i + X] + pr[i - X * Y] + pr[i + X * Y] - dv[i]) / 6; pr[i] += 1.6f * (g - pr[i]); } }
      EACH { int i = I(x, y, z); u[i] -= 0.5f * (pr[i + 1] - pr[i - 1]) / h; v[i] -= 0.5f * (pr[i + X] - (y > 1 ? pr[i - X] : pr[i])) / h; w[i] -= 0.5f * (pr[i + X * Y] - pr[i - X * Y]) / h; }
      walls(u, v, w); carry(d1, d, u, v, w, dt, tmp); carry(t1, t, u, v, w, dt, tmp); q = d; d = d1; d1 = q; q = t; t = t1; t1 = q; F fd = expf(-fade * dt), ft = expf(-1.4f * dt); EACH { int i = I(x, y, z); d[i] *= fd; t[i] *= ft; } }
    // how much of the sun is left when it gets to a cell: handed on from slice to slice, away from the sun (it stands low, more along the road than across it: x is the way it comes)
    { int dir = S[0] > 0 ? -1 : 1, x0 = dir < 0 ? X - 1 : 0; F ax = fabsf(S[0]), sy = S[1] / ax, sz = S[2] / ax, len = h / ax * ab; for (int k = 0; k < X; k++) { int x = x0 + dir * k;
#pragma omp parallel for schedule(static)
        for (int z = 0; z < Z; z++) for (int y = 0; y < Y; y++) { int i = I(x, y, z); if (!k) { li[i] = 1; continue; } F py = y + sy, pz = z + sz; if (py > Y - 1.001f || pz < 0 || pz > Z - 1.001f) { li[i] = 1; continue; } int b = py, c = pz, q = I(x - dir, b, c); F u0 = py - b, v0 = pz - c, l = (1 - v0) * ((1 - u0) * li[q] + u0 * li[q + X]) + v0 * ((1 - u0) * li[q + X * Y] + u0 * li[q + X + X * Y]), m = (1 - v0) * ((1 - u0) * d[q] + u0 * d[q + X]) + v0 * ((1 - u0) * d[q + X * Y] + u0 * d[q + X + X * Y]); li[i] = l * expf(-0.5f * (m + d[i]) * len); } } }
#pragma omp parallel for schedule(static)
    for (int i = 0; i < N; i++) { B[i * 2] = (unsigned char)(255 * sqrtf(cl(d[i] / 4.0f, 0, 1)) + 0.5f); B[i * 2 + 1] = (unsigned char)(255 * li[i] + 0.5f); } fwrite(B, 1, N * 2, o); free(E); }
  fclose(o); return 0; }
