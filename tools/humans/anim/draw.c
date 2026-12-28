// A small software renderer for posed bodies: textured triangles, one sun with a soft shadow map, sky and ground light.
// gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC draw.c -o draw.so -lm      (called by draw.py)
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { int w, h; const unsigned char *px; } Tex;
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
static float LIN[256]; static int ready = 0;
static void init(void) { if (ready) return; for (int i = 0; i < 256; i++) { float v = i / 255.f; LIN[i] = v <= .04045f ? v / 12.92f : powf((v + .055f) / 1.055f, 2.4f); } ready = 1; }
static inline void sample(const Tex *t, float u, float v, float *o) {
  u -= floorf(u); v -= floorf(v); float x = u * t->w - .5f, y = v * t->h - .5f; int x0 = (int)floorf(x), y0 = (int)floorf(y); float fx = x - x0, fy = y - y0; o[0] = o[1] = o[2] = o[3] = 0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { int a = (x0 + i + t->w) % t->w, b = (y0 + j + t->h) % t->h; const unsigned char *p = t->px + 4 * (b * t->w + a); float k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy); o[0] += k * LIN[p[0]]; o[1] += k * LIN[p[1]]; o[2] += k * LIN[p[2]]; o[3] += k * p[3] / 255.f; }
}
// S: view-projection rows (x, y, depth) for the sun; depth map sm of n x n
void shadow(int nV, const float *P, int nF, const int *F, const float *S, int n, float *sm) {
  (void)nV;
  for (int f = 0; f < nF; f++) { float s[3][3]; for (int k = 0; k < 3; k++) { const float *p = P + 3 * F[3 * f + k]; for (int r = 0; r < 3; r++) s[k][r] = S[4 * r] * p[0] + S[4 * r + 1] * p[1] + S[4 * r + 2] * p[2] + S[4 * r + 3]; }
    float A = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[1][1] - s[0][1]) * (s[2][0] - s[0][0]); if (fabsf(A) < 1e-9f) continue; int x0 = MAX(0, (int)floorf(fminf(s[0][0], fminf(s[1][0], s[2][0])))), x1 = MIN(n - 1, (int)ceilf(fmaxf(s[0][0], fmaxf(s[1][0], s[2][0])))), y0 = MAX(0, (int)floorf(fminf(s[0][1], fminf(s[1][1], s[2][1])))), y1 = MIN(n - 1, (int)ceilf(fmaxf(s[0][1], fmaxf(s[1][1], s[2][1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f, py = y + .5f, b1 = ((px - s[0][0]) * (s[2][1] - s[0][1]) - (py - s[0][1]) * (s[2][0] - s[0][0])) / A, b2 = ((s[1][0] - s[0][0]) * (py - s[0][1]) - (s[1][1] - s[0][1]) * (px - s[0][0])) / A, b0 = 1 - b1 - b2; if (b0 < -.02f || b1 < -.02f || b2 < -.02f) continue; float z = b0 * s[0][2] + b1 * s[1][2] + b2 * s[2][2]; if (z < sm[y * n + x]) sm[y * n + x] = z; } }
}
static inline float lit(const float *S, const float *p, const float *N, int n, const float *sm) {
  float q[3] = { p[0] + N[0] * .012f, p[1] + N[1] * .012f, p[2] + N[2] * .012f }, s[3]; for (int r = 0; r < 3; r++) s[r] = S[4 * r] * q[0] + S[4 * r + 1] * q[1] + S[4 * r + 2] * q[2] + S[4 * r + 3]; float a = 0; int c = 0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int x = (int)(s[0] + i * 1.3f), y = (int)(s[1] + j * 1.3f); c++; if (x < 0 || y < 0 || x >= n || y >= n) { a += 1; continue; } a += sm[y * n + x] > s[2] - .006f; } return a / c;
}
// mode: 0 plain, 1 skin (light wraps a little), 2 hair (cut-out, both sides), 3 flat colour per vertex; img linear rgb, zb depth, id mesh number
void draw(int W, int H, const float *V, const float *eye, const float *S, int n, const float *sm, const float *sun, const float *sunC, const float *sky, const float *gnd, const float *P, const float *N, const float *UV, const float *C, int nF, const int *F, const unsigned char *px, int tw, int th, int mode, int id, float *img, float *zb, int *idb) {
  init(); Tex t = { tw, th, px };
  #pragma omp parallel for schedule(static) num_threads(3)
  for (int band = 0; band < 24; band++) { int by0 = H * band / 24, by1 = H * (band + 1) / 24;
  for (int f = 0; f < nF; f++) { const int *q = F + 3 * f; float s[3][3]; int bad = 0; for (int k = 0; k < 3; k++) { const float *p = P + 3 * q[k]; float w = V[12] * p[0] + V[13] * p[1] + V[14] * p[2] + V[15]; if (w < .05f) { bad = 1; break; } s[k][2] = 1 / w; s[k][0] = (V[0] * p[0] + V[1] * p[1] + V[2] * p[2] + V[3]) / w; s[k][1] = (V[4] * p[0] + V[5] * p[1] + V[6] * p[2] + V[7]) / w; } if (bad) continue;
    float A = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[1][1] - s[0][1]) * (s[2][0] - s[0][0]); if (fabsf(A) < 1e-9f) continue;
    int x0 = MAX(0, (int)floorf(fminf(s[0][0], fminf(s[1][0], s[2][0])))), x1 = MIN(W - 1, (int)ceilf(fmaxf(s[0][0], fmaxf(s[1][0], s[2][0])))), y0 = MAX(by0, (int)floorf(fminf(s[0][1], fminf(s[1][1], s[2][1])))), y1 = MIN(by1 - 1, (int)ceilf(fmaxf(s[0][1], fmaxf(s[1][1], s[2][1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float X = x + .5f, Y = y + .5f, b1 = ((X - s[0][0]) * (s[2][1] - s[0][1]) - (Y - s[0][1]) * (s[2][0] - s[0][0])) / A, b2 = ((s[1][0] - s[0][0]) * (Y - s[0][1]) - (s[1][1] - s[0][1]) * (X - s[0][0])) / A, b0 = 1 - b1 - b2; if (b0 < 0 || b1 < 0 || b2 < 0) continue;
      float iz = b0 * s[0][2] + b1 * s[1][2] + b2 * s[2][2]; int o = y * W + x; if (iz <= zb[o]) continue; b0 *= s[0][2] / iz; b1 *= s[1][2] / iz; b2 *= s[2][2] / iz; float c[4] = { 1, 1, 1, 1 };
      if (px) { sample(&t, b0 * UV[2 * q[0]] + b1 * UV[2 * q[1]] + b2 * UV[2 * q[2]], b0 * UV[2 * q[0] + 1] + b1 * UV[2 * q[1] + 1] + b2 * UV[2 * q[2] + 1], c); if (mode == 2 && c[3] < .42f) continue; }
      if (C) for (int k = 0; k < 3; k++) c[k] *= b0 * C[3 * q[0] + k] + b1 * C[3 * q[1] + k] + b2 * C[3 * q[2] + k];
      float p[3], m[3], v[3]; for (int k = 0; k < 3; k++) { p[k] = b0 * P[3 * q[0] + k] + b1 * P[3 * q[1] + k] + b2 * P[3 * q[2] + k]; m[k] = b0 * N[3 * q[0] + k] + b1 * N[3 * q[1] + k] + b2 * N[3 * q[2] + k]; v[k] = eye[k] - p[k]; }
      float l = 1 / sqrtf(m[0] * m[0] + m[1] * m[1] + m[2] * m[2] + 1e-12f), lv = 1 / sqrtf(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); for (int k = 0; k < 3; k++) { m[k] *= l; v[k] *= lv; } float nv = m[0] * v[0] + m[1] * v[1] + m[2] * v[2]; if (nv < 0 && mode == 2) { for (int k = 0; k < 3; k++) m[k] = -m[k]; nv = -nv; }
      float nl = m[0] * sun[0] + m[1] * sun[1] + m[2] * sun[2], sh = lit(S, p, m, n, sm), up = .5f + .5f * m[1], h[3], hl = 0; for (int k = 0; k < 3; k++) { h[k] = v[k] + sun[k]; hl += h[k] * h[k]; } hl = 1 / sqrtf(hl); float nh = MAX(0.f, (m[0] * h[0] + m[1] * h[1] + m[2] * h[2]) * hl), spec = (mode == 1 ? .05f * powf(nh, 24) : mode == 2 ? .10f * powf(nh, 16) : .02f * powf(nh, 12)), rim = .04f * powf(1 - MAX(0.f, nv), 4);
      zb[o] = iz; idb[o] = id; for (int k = 0; k < 3; k++) { float w = mode == 1 ? (k == 0 ? .1f : k == 1 ? .05f : .035f) : mode == 2 ? .25f : 0, d = MAX(0.f, (nl + w) / (1 + w)); if (mode == 3) { img[3 * o + k] = c[k]; continue; } img[3 * o + k] = c[k] * (sunC[k] * d * sh + sky[k] * up + gnd[k] * (1 - up)) + spec * sunC[k] * sh * (nl > 0) + rim * sky[k]; } } } }
}
// how open each pixel is to the sky: looks at the depths around it (r: radius in m, f: pixels per m at 1 m)
void ao(int W, int H, const float *zb, float r, float f, float k, float *img) {
  static const float D[12][2] = {{1,0},{.86,.5},{.5,.86},{0,1},{-.5,.86},{-.86,.5},{-1,0},{-.86,-.5},{-.5,-.86},{0,-1},{.5,-.86},{.86,-.5}};
  #pragma omp parallel for schedule(static) num_threads(3)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { float iz = zb[y * W + x]; if (iz <= 0) continue; float z = 1 / iz, o = 0; int c = 0, j = (x * 7 + y * 13) & 3; for (int i = 0; i < 12; i++) for (int q = 0; q < 3; q++) { float R = r * f * iz * (q + .4f + j * .2f) / 3; int a = x + (int)(D[i][0] * R), b = y + (int)(D[i][1] * R); c++; if (a < 0 || b < 0 || a >= W || b >= H) continue; float t = zb[b * W + a]; if (t <= 0) continue; float d = z - 1 / t; if (d > .004f && d < r * 2.5f) o += 1 - d / (r * 2.5f); } float a = 1 - k * o / c; for (int q = 0; q < 3; q++) img[3 * (y * W + x) + q] *= a; }
}
