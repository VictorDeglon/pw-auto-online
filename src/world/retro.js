// Retroreflective sheeting and glass-beaded paint: light goes back the way it came. A sign face or a lane line lit by your own headlights is bright to
// you, because you sit next to the lamps, and to nobody else; a street lamp hardly shows on it.
//   retro(shader, how)   in a MeshStandardMaterial's onBeforeCompile; how: GLSL, how strongly this fragment does it (0: not at all)
export function retro(sh, how) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
    void RE_Direct_Retro(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 c, const in PhysicalMaterial m, inout ReflectedLight r) {
      RE_Direct_Physical(l, p, n, v, c, m, r); float k = ${how}, a = max(dot(v, l.direction), 0.0); if (k <= 0.0 || a < 0.9) return;
      r.directDiffuse += min(l.color * pow(a, 90.0) * k * smoothstep(0.05, 0.4, dot(n, l.direction)), vec3(1.4)) * m.diffuseColor; // (capped: at noon with the sun behind you it only freshens the colour)
    }
    #undef RE_Direct
    #define RE_Direct RE_Direct_Retro`);
}
