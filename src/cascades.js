// The sun's shadows (Medium and up): a sharp map close around the camera and a coarse one a few hundred metres out, in place of one
// map stretched over 240 m (a lamp post was one texel wide in it and threw no shadow at all). The far map re-renders only every few
// frames (what it covers barely moves), and both snap to whole shadow texels so their edges don't crawl as you move.
// The sun stays the only light that shines. A second directional light (intensity 0) owns the far map, and three's
// light chunk is patched so that a scene with exactly two shadowed directional lights reads the second one as the far
// cascade of the first: near map inside its square, a blend at its rim, the far map beyond. Scenes with any other
// light setup compile three's code unchanged.
// Soft like the real ones: the sun is a disc half a degree wide, so a shadow is crisp at the foot of what throws it and wider the further it
// falls: a kerb's is a line, a roof's edge a hand wide, the top of a tall tree a blur of round spots of sun. sunSoft() looks for what stands
// between here and the sun, how far off it is on average, and blurs by that (percentage-closer soft shadows, Fernando 2005), its taps on a
// spiral turned by a different angle at each pixel; each tap is compared with the plane of the surface it falls on (its slope in the map),
// so slopes don't shade themselves and things don't come off their shadows.
// The far map is drawn in a pass of its own, just ahead of the frame's shadow pass (three only lets a shadow pass run
// inside its render: CASC.attach wraps renderer.shadowMap.render), with only what's on FAR_LAYER (the buildings and the
// trees' real meshes: index.html, src/nature/vegetation.js put them there) and SHADE_LAYER (the cars' plain stand-ins). Wheels, people and
// signs were most of its draws for shadows a few pixels long out there; the near map still has all.
//   const CASC = createCascades(THREE, scene, sun, { near, far, nearHalf, farHalf, farEvery, taps: [looking, blurring] })   CASC.update(camera, lightDir)
//   CASC.attach(renderer)   once       CASC.reach: how far there are shadows (m)
export const SOFT = { sun: 0.014, near: [0.055, 0.55], far: [0.2, 1.4] }; // half a shadow's blur per metre it falls (the real disc: 0.0047; under thin haze and a bright sky more), and its least and most (m) in each map
export const FAR_LAYER = 1;
// what only the near shadow map draws: simple casters standing in for detailed bodies (a car's: index.html sfProxy). The
// shadow pass reads nothing of the camera but its layers, so it gets one that has this layer and the picture's doesn't.
export const SHADE_LAYER = 2;
export function attachShade(THREE, renderer) {
  const sm = renderer.shadowMap, s0 = sm.render, eye = new THREE.Camera();
  sm.render = function (lights, sc, cam) { eye.layers.mask = cam.layers.mask | (cam.layers.mask & 1 ? 1 << SHADE_LAYER : 0); return s0.call(this, lights, sc, eye); };
}
// Potato and Low: one map, of what stands still (FAR_LAYER: buildings and trees), drawn again only when you have gone a tenth of its width, the
// sun has moved, or two seconds have passed and more of the town has gone up. Four reads a pixel. People and cars have their contact shade (createContact).
export function createSunMap(THREE, scene, sun, { size = 1024, half = 110 } = {}) {
  const C = THREE.ShaderChunk, at = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), Z = 1399, W = half * 2, one = '( NUM_DIR_LIGHTS == 1 ) && ( NUM_DIR_LIGHT_SHADOWS == 1 )';
  if (at < 0) { console.warn('[sunmap] three light chunk changed; no shadows'); return null; }
  C.shadowmap_pars_fragment += /* glsl */`
#if ${one} && defined( USE_SHADOWMAP )
	float sunOne( sampler2D map, vec3 c, vec3 dx, vec3 dy ) {
		float det = dx.x * dy.y - dx.y * dy.x; vec2 sl = abs( det ) > 1e-16 ? vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det : vec2( 0.0 );
		float steep = length( sl ) * ${(Z / W).toFixed(4)}; if ( steep > 3.0 ) { sl *= 3.0 / steep; steep = 3.0; }
		float eps = ( 0.012 + ${(W / size).toFixed(5)} * ( 0.35 + 0.8 * steep ) ) / ${Z}.0;
		vec2 g = c.xy * ${size}.0 - 0.5, b = floor( g ), f = g - b; f = f * f * ( 3.0 - 2.0 * f );
		#define SUN1( o ) step( c.z + dot( ( b + o + 0.5 ) / ${size}.0 - c.xy, sl ) - eps, unpackRGBAToDepth( texture2D( map, ( b + o + 0.5 ) / ${size}.0 ) ) )
		return mix( mix( SUN1( vec2( 0.0 ) ), SUN1( vec2( 1.0, 0.0 ) ), f.x ), mix( SUN1( vec2( 0.0, 1.0 ) ), SUN1( vec2( 1.0 ) ), f.x ), f.y );
	}
#endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, at) + /* glsl */`
#if ${one} && defined( RE_Direct ) && defined( USE_SHADOWMAP )
	DirectionalLight directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	{ vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz, ax = dFdx( c0 ), ay = dFdy( c0 ); vec2 e0 = abs( c0.xy - 0.5 ); float m0 = max( e0.x, e0.y );
		if ( directLight.visible && receiveShadow && m0 < 0.5 && c0.z < 1.0 ) directLight.color *= mix( sunOne( directionalShadowMap[ 0 ], c0, ax, ay ), 1.0, smoothstep( 0.4, 0.49, m0 ) ); }
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
` + C.lights_fragment_begin.slice(at).replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: Z + 1 });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = 0; sun.shadow.normalBias = 0.1; sun.shadow.autoUpdate = false;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), c = new THREE.Vector3(), at0 = new THREE.Vector3(1e9, 0, 0), ld0 = new THREE.Vector3(), pos = new THREE.Vector3(), tgt = new THREE.Vector3();
  const cam1 = new THREE.Camera(); cam1.layers.set(FAR_LAYER); let t0 = 0;
  return { far: null, reach: half * 0.8,
    update(camera, ld) {
      camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize(); c.copy(camera.position).addScaledVector(fwd, half * 0.4);
      const t = performance.now();
      if (c.distanceToSquared(at0) > (half * 0.2) ** 2 || ld.dot(ld0) < 0.99999 || t - t0 > 2000) {
        at0.copy(c); ld0.copy(ld); t0 = t; X.crossVectors(up, ld); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(ld, X); const q = W / size, x = c.dot(X), y = c.dot(Y);
        tgt.copy(c).addScaledVector(X, Math.round(x / q) * q - x).addScaledVector(Y, Math.round(y / q) * q - y); pos.copy(tgt).addScaledVector(ld, 700); sun.shadow.needsUpdate = true;
      }
      sun.target.position.copy(tgt); sun.position.copy(pos); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); // (between drawings the light stays where the map was drawn from)
    },
    attach(renderer) { const sm = renderer.shadowMap, s0 = sm.render; sm.render = function (lights, sc, cam) { return s0.call(this, lights, sc, sc === scene ? cam1 : cam); }; },
  };
}
export function createCascades(THREE, scene, sun, { near: nearSize = 2048, far: farSize = 2048, nearHalf = 34, farHalf = 300, farEvery = 3, taps = [8, 16] } = {}) {
  const C = THREE.ShaderChunk;
  const at = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  if (at < 0) { console.warn('[cascades] three light chunk changed; cascades off'); return null; }
  const f = v => { const t = String(v); return /[.e]/.test(t) ? t : t + '.0'; }, NEAR_Z = 899, FAR_Z = 1399;
  C.shadowmap_pars_fragment += /* glsl */`
#if ( NUM_DIR_LIGHTS == 2 ) && ( NUM_DIR_LIGHT_SHADOWS == 2 ) && defined( USE_SHADOWMAP )
	// how much of the sun is seen from c (in the map: across, up, depth). dx, dy: how c changes a pixel over; W: the map's width, Z its depth (m); lim: least and most blur
	float sunSoft( sampler2D map, vec3 c, vec3 dx, vec3 dy, float texel, float W, float Z, vec2 lim, float turn ) {
		float det = dx.x * dy.y - dx.y * dy.x; vec2 sl = abs( det ) > 1e-16 ? vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det : vec2( 0.0 );
		float k = W / Z, steep = length( sl ) / k; if ( steep > 3.0 ) { sl *= 3.0 / steep; steep = 3.0; } // (metres deeper a metre across; beyond that it's an edge, not a slope)
		float eps = ( 0.012 + texel * W * ( 0.35 + 0.8 * steep ) ) / Z, R = lim.y / W, n = 0.0, zb = 0.0;
		for ( int i = 0; i < ${taps[0]}; i ++ ) { float q = float( i ), a = q * 2.39996323 + turn; vec2 o = vec2( cos( a ), sin( a ) ) * ( q / ${f(taps[0])} ) * R;
			float d = unpackRGBAToDepth( texture2D( map, c.xy + o ) ); if ( d < c.z + dot( o, sl ) - eps ) { n += 1.0; zb += d; } }
		if ( n < 0.5 ) return 1.0;
		float r = clamp( ( c.z - zb / n ) * Z * ${f(SOFT.sun)}, lim.x, lim.y ) / W, s = 0.0;
		for ( int i = 0; i < ${taps[1]}; i ++ ) { float q = float( i ), a = q * 2.39996323 - turn; vec2 o = vec2( cos( a ), sin( a ) ) * sqrt( ( q + 0.5 ) / ${f(taps[1])} ) * r;
			s += step( c.z + dot( o, sl ) - eps, unpackRGBAToDepth( texture2D( map, c.xy + o ) ) ); }
		return s / ${f(taps[1])};
	}
#endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, at) + /* glsl */`
#if ( NUM_DIR_LIGHTS == 2 ) && ( NUM_DIR_LIGHT_SHADOWS == 2 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP )
	DirectionalLight directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	{
		vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz, c1 = vDirectionalShadowCoord[ 1 ].xyz, ax = dFdx( c0 ), ay = dFdy( c0 ), bx = dFdx( c1 ), by = dFdy( c1 );
		if ( directLight.visible && receiveShadow ) {
			vec2 e0 = abs( c0.xy - 0.5 ), e1 = abs( c1.xy - 0.5 ); float m0 = max( e0.x, e0.y ), m1 = max( e1.x, e1.y ), s = 1.0, turn = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
			if ( m0 < 0.49 ) s = sunSoft( directionalShadowMap[ 0 ], c0, ax, ay, 1.0 / directionalLightShadows[ 0 ].shadowMapSize.x, ${f(nearHalf * 2)}, ${f(NEAR_Z)}, vec2( ${f(SOFT.near[0])}, ${f(SOFT.near[1])} ), turn );
			if ( m0 > 0.42 && m1 < 0.5 && c1.z < 1.0 ) {
				float s1 = sunSoft( directionalShadowMap[ 1 ], c1, bx, by, 1.0 / directionalLightShadows[ 1 ].shadowMapSize.x, ${f(farHalf * 2)}, ${f(FAR_Z)}, vec2( ${f(SOFT.far[0])}, ${f(SOFT.far[1])} ), turn );
				s = mix( s, mix( s1, 1.0, smoothstep( 0.45, 0.5, m1 ) ), smoothstep( 0.42, 0.485, m0 ) );
			}
			directLight.color *= s;
		}
	}
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
` + C.lights_fragment_begin.slice(at).replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');

  sun.shadow.mapSize.set(nearSize, nearSize);
  Object.assign(sun.shadow.camera, { left: -nearHalf, right: nearHalf, top: nearHalf, bottom: -nearHalf, near: 1, far: 900 });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = 0; sun.shadow.normalBias = 0.02;
  const far = new THREE.DirectionalLight(0xffffff, 0); far.castShadow = true;
  far.shadow.mapSize.set(farSize, farSize);
  Object.assign(far.shadow.camera, { left: -farHalf, right: farHalf, top: farHalf, bottom: -farHalf, near: 1, far: 1400 });
  far.shadow.camera.updateProjectionMatrix(); far.shadow.bias = 0; far.shadow.normalBias = 0.1;
  far.shadow.autoUpdate = false;
  scene.add(far, far.target);

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), c = new THREE.Vector3();
  let frame = 0, farDue = false; const farCam = new THREE.Camera(); farCam.layers.set(FAR_LAYER); farCam.layers.enable(SHADE_LAYER); // (the shadow pass reads only the camera's layers)
  // centre a cascade's square on p, moved in whole texels of its map (in the light's own x / y)
  function place(light, p, half, ld, dist, size) {
    X.crossVectors(up, ld); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(ld, X);
    const t = half * 2 / (light.shadow.mapSize.x || size), x = p.dot(X), y = p.dot(Y);
    c.copy(p).addScaledVector(X, Math.round(x / t) * t - x).addScaledVector(Y, Math.round(y / t) * t - y);
    light.target.position.copy(c); light.position.copy(c).addScaledVector(ld, dist);
    light.target.updateMatrixWorld(); light.updateMatrixWorld();
  }
  return {
    far, reach: farHalf * 0.77,
    update(camera, ld) {
      camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
      place(sun, c.copy(camera.position).addScaledVector(fwd, nearHalf * 0.55), nearHalf, ld, 400, nearSize);
      if (frame++ % farEvery === 0) { place(far, c.copy(camera.position).addScaledVector(fwd, farHalf * 0.45), farHalf, ld, 700, farSize); farDue = true; }
    },
    attach(renderer) {
      const sm = renderer.shadowMap, s0 = sm.render;
      sm.render = function (lights, sc, cam) {
        if (farDue && sc === scene) { farDue = false; far.shadow.needsUpdate = true; s0.call(this, [far], sc, farCam); } // (the frame's own pass then skips it)
        return s0.call(this, lights, sc, cam);
      };
    },
  };
}
