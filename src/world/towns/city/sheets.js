// The painted signs' sheets of Old Poway's kit (../old-poway/kit.js), kept small: one is 22 MB on the graphics card and 16 beside it, and the avenues have a hundred and sixty places.
//   lettered(P)   true once the faces the signs are painted in have arrived (or after two and a half seconds): painted once, then, not twice (P.redrawn)
//   signs(C)      once a place stands: its sheet is cut off below the lowest picture any of its meshes shows; group.userData.left(), called when the place is dropped (../index.js), takes it off the card. Coming back puts it there again.
let asked = 0, come = false;
export function lettered(P) { if (come || !globalThis.document?.fonts?.load) return true; const now = performance.now();
  if (!asked) { asked = now; Promise.all([...P.faces].map(f => document.fonts.load(f.replace('{s}', '40')).catch(() => 0))).then(() => { come = true; }); } return now - asked > 2500; }
export function signs(C) { let t = null, low = 1; C.group.traverse(o => { if (!o.isMesh || o.material.name !== 'op:signs') return; t = o.material.map; const v = o.geometry.attributes.uv; for (let i = 0; i < v.count; i++) low = Math.min(low, v.getY(i)); }); if (!t) return;
  const before = C.group.userData.left; C.group.userData.left = () => { if (before) before(); t.dispose(); }; if (t.userData.cut) return;
  const old = t.image, W = old.width, H = old.height, h = Math.min(H, Math.ceil(((1 - low) * H + 4) / 64) * 64); t.userData.cut = h; if (h > H * 0.9) return;
  const c = document.createElement('canvas'); c.width = W; c.height = h; c.getContext('2d').drawImage(old, 0, 0); old.width = old.height = 1; t.image = c; t.repeat.set(1, H / h); t.offset.set(0, 1 - H / h); t.needsUpdate = true; } // (every picture keeps its place: the texture's own transform does the sum)
