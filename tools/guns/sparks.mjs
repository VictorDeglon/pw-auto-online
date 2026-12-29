// Dots far brighter than anything in the picture should be, or not a number at all: the game's glow makes a flare of each. They come where several samples are taken a pixel: at an edge a surface is read a hair
// outside its triangle, and a sum that is fine inside it (a root, a power) is not there. So: drawn as the game draws it, four samples a pixel, before the glow and the grade.
//   const look = sparks(THREE, renderer, w, h)      look(scene, camera, group, { over: 90 }) -> { n, said }   n: how many dots; said: how many, and for the first three how bright and on what
export function sparks(THREE, R, w, h) {
  const T = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), px = new Uint16Array(w * h * 4), half = THREE.DataUtils.fromHalfFloat, ray = new THREE.Raycaster();
  return (scene, camera, group, { over = 90 } = {}) => {
    const tone = R.toneMapping, was = R.getRenderTarget(); R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(T); R.clear(); R.render(scene, camera); R.readRenderTargetPixels(T, 0, 0, w, h, px); R.setRenderTarget(was); R.toneMapping = tone;
    const L = []; for (let i = 0; i < w * h; i++) { const v = half(px[i * 4]) + half(px[i * 4 + 1]) + half(px[i * 4 + 2]); if (!(v < over)) L.push([i % w, i / w | 0, v]); }
    return { n: L.length, said: L.length + ' sparks' + L.slice(0, 3).map(([x, y, v]) => { let t = null; try { ray.setFromCamera(new THREE.Vector2((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1), camera); t = ray.intersectObject(group || scene, true)[0]; } catch { } return ` (${v.toFixed(0)}${t ? ' at ' + t.point.toArray().map(q => q.toFixed(2)).join(',') + ' on ' + (t.object.material.name || t.object.material.type) : ''})`; }).join('') };
  };
}
