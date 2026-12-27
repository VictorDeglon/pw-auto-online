// Clear lake shores alone, for a tree that has north (8)'s lake water from before they were added (asked-water.mjs holds both together): exact replacements in src/world/lakes.js.
export const CLEAR_SHORES = [
 {
  "file": "src/world/lakes.js",
  "from": "        if (uGrab.z > 0.5) { vec4 g = gRefract(slope, lDist); under = g.rgb; path = max(g.w, path * smoothstep(-3.0, -9.0, vD.x + (lF(lp * 0.13 + 6.0) - 0.5) * 5.0)); } // (the shelf along the bank ends where the terrain's fine cells do, in steps of twelve metres: by there the water is deep whatever is drawn under it)\n        vec3 through = exp(-path * mix(vec3(1.25, 1.0, 1.75), vec3(0.95, 0.55, 0.78), vD.w));                    // a pond is full of silt and tannin (blue goes first), the reservoir clearer (red does)",
  "to": "        if (uGrab.z > 0.5) { vec4 g = gRefract(slope, lDist); under = g.rgb; vec3 ray = vWP - cameraPosition; float len = length(ray), seen = g.w * len / lDist * abs(ray.y) / len; depth = mix(max(seen, 0.0), max(depth, seen), smoothstep(-2.5, -7.5, vD.x + (lF(lp * 0.13 + 6.0) - 0.5) * 3.0) * smoothstep(0.7, 1.9, seen)); } // (how deep it is under the spot you see; further out than the terrain's fine cells, by the distance to the shore; a shelf or a shoal you can see stays what it is)\n        // light bends down as it goes in: from the bank you look into the water far more steeply than at it, so sand under half a metre shows from wherever you stand\n        float dn = abs(normalize(vWP - cameraPosition).y), bent = sqrt(1.0 - (1.0 - dn * dn) / 1.777); path = depth * (1.0 / bent + 1.1); // (there and back: the sun's way in, and yours)\n        // the sun through the ripples: a net of bright lines that swims over the bed, sharp a foot down, gone two metres down\n        { float cd = max(length(dFdx(lp)), length(dFdy(lp))), on = smoothstep(0.02, 0.14, depth) * exp(-depth * 1.3) * (1.0 - smoothstep(0.05, 0.16, cd)) * uDay; if (on > 0.004) { vec2 c = lp + slope * depth * 1.6; float t = uTime * 0.55;\n          vec2 q = c * 1.9 + (vec2(lN(c * 1.3 + vec2(t, 0.0)), lN(c * 1.3 + vec2(5.0, -t))) - 0.5) * 1.5; float n1 = 1.0 - abs(lN(q + vec2(t * 0.7, -t * 0.4)) * 2.0 - 1.0), n2 = 1.0 - abs(lN(q * 1.37 + vec2(9.0 - t * 0.6, t * 0.5)) * 2.0 - 1.0); under *= 1.0 + on * (3.2 * pow(n1 * n2, 5.0) - 0.28); } }\n        vec3 through = exp(-path * mix(vec3(0.95, 0.8, 1.35), vec3(0.72, 0.27, 0.235), vD.w)); // a pond is full of silt and tannin (blue goes first); the reservoir is clear: red goes within a metre, then green, and three metres down only blue is left"
 },
 {
  "file": "src/world/lakes.js",
  "from": "        diffuseColor.rgb = mix(mix(mix(vec3(0.036, 0.038, 0.018), vec3(0.024, 0.036, 0.026), vD.w), mix(vec3(0.014, 0.02, 0.011), vec3(0.009, 0.024, 0.026), vD.w), smoothstep(0.4, 4.0, depth)), vec3(0.62, 0.62, 0.58), foam); // green over the shallows' silt, black-green over the deep`)",
  "to": "        diffuseColor.rgb = mix(mix(mix(vec3(0.036, 0.038, 0.018), vec3(0.026, 0.066, 0.06), vD.w), mix(vec3(0.014, 0.02, 0.011), vec3(0.006, 0.03, 0.056), vD.w), smoothstep(0.3, 3.4, depth)), vec3(0.62, 0.62, 0.58), foam); // what the water itself sends back: teal over the shelf, blue over the deep (a pond: silt, then black-green)`)"
 },
 {
  "file": "src/world/lakes.js",
  "from": "  m.customProgramCacheKey = () => 'lake3'; return m;",
  "to": "  m.customProgramCacheKey = () => 'lake4'; return m;"
 }
];
