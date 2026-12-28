// The painted signs' sheets (kit.js SHEETS) kept as small as what is on them, and let go when nobody is near: a full one is 22 MB on the graphics card and 16 beside it, and a town has a hundred places.
//   fitSheet(SHEETS, M, name, SH, group)   once a place stands: its own sheet is cut off below the last picture (a sheet several places share stays whole, the next one may still draw on it); group.userData.left() when the place is dropped
//     (../index.js drop) frees it after the last of its places has gone. Coming back draws it again.
export function fitSheet(SHEETS, M, name, SH, group) {
  if (!SH || SHEETS.get(name) !== SH) return; SH.users = (SH.users || 0) + 1; const before = group.userData.left;
  group.userData.left = () => { if (before) before(); if (--SH.users > 0 || SHEETS.get(name) !== SH) return; SHEETS.delete(name); if (M['atlas:' + name] === SH.mat) delete M['atlas:' + name]; SH.tex.dispose(); const c = SH.tex.image; if (c) c.width = c.height = 1; };
  if (!group.name.endsWith('/' + name) || SH.cut || !SH.at.size) return; let low = 1; for (const a of SH.at.values()) low = Math.min(low, a[1]);
  const h = Math.min(SH.H, Math.ceil(((1 - low) * SH.H + 4) / 64) * 64); if (h > SH.H * 0.9) return; const c = document.createElement('canvas'), old = SH.tex.image; c.width = SH.W; c.height = h; const g = c.getContext('2d'); g.drawImage(old, 0, 0); SH.g = g; SH.cut = h; SH.tex.image = c; old.width = old.height = 1;
  SH.tex.repeat.set(1, SH.H / h); SH.tex.offset.set(0, 1 - SH.H / h); SH.tex.needsUpdate = true; } // (every picture keeps its place: the sheet's own transform does the sum)
