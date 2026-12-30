// Dealers: car lots and a marina. Walk up to the salesperson and press E to browse; hover a listing and it turns on
// the lot's turntable with the camera circling it; buy it and it's yours (a car joins your garage list and waits at
// the lot's exit, a boat waits at the dock). Every car in the game (src/sf.js) is on sale, filtered by kind, sorted and
// searched, with the real car's own numbers (src/carphys.js via carBase): upgrades (src/carmods.js) multiply those, so a
// better car gets more out of the same upgrade.
//   const DL = createDealers(H)   DL.setup()   DL.openAt(D)   DL.close()   DL.open   DL.target (what the camera circles)
//   H: { THREE, scene, CAR, TUNE, buildCar, carBase, releaseCar(m), sfCars(), sfGet(id), sfLoad(id), sfReady, boatModel, boatKinds(), ll, site, heightAt, addPoly, addInteract, canvasTex, clearPlants(poly), lots() (the towns' own, see yard),
//        person(x, z, rot, i), money(), spend(n), addCar(listing, spot), addBoat(listing, D), notify, sfx, opened(), closed() }
import { hang } from './world/signboard.js';
import { CLS } from './world/signkit.js';
export function createDealers(H) {
  const { THREE } = H;
  const BOATS = [ // the boat models: src/world/boatmodels.js; how they handle: src/pilot.js BOATS
    { kind: 'kayak', name: 'Sit-on-top kayak', price: 650, blurb: 'A paddle and the whole lake.' },
    { kind: 'rowboat', name: 'Aluminium rowboat', price: 900, blurb: 'Oars and quiet.' },
    { kind: 'pedal', name: 'Pedal boat', price: 1400, blurb: 'Two seats, a canopy, your legs.' },
    { kind: 'jon', name: '14 ft fishing boat', price: 4800, blurb: 'Riveted aluminium and a 15 hp tiller.' },
    { kind: 'runabout', name: 'Bowrider', price: 18000, blurb: 'Bow seats, a split screen, a sterndrive.' },
    { kind: 'pontoon', name: 'Tritoon', price: 32000, blurb: 'A floating living room with a bimini.' },
    { kind: 'center', name: 'Center console', price: 68000, blurb: 'T-top, rod holders, twin 250s.' },
    { kind: 'speedboat', name: 'Sport boat', price: 95000, blurb: 'A deep V and twin 300s. Hold on.' },
    { kind: 'sailboat', name: '30 ft sloop', price: 74000, blurb: 'A cabin, a wheel, the wind (and a diesel).' },
    { kind: 'yacht', name: 'Flybridge yacht', price: 1250000, blurb: 'Fifty feet of it. Radar, a flybridge, a swim platform.' },
  ];
  const LOTS = [ // car lots: name, lat, lon (on the auto rows), and the marina
    ['Poway Auto Mall', 32.95745, -117.03915, 'car'], ['Parkway Motors', 32.94295, -117.05605, 'car'], ['Carmel Mountain Motors', 32.98075, -117.07955, 'car'],
    ['Lake Poway Marina', 33.0045, -117.0135, 'boat'],
  ];
  const D = { open: false, at: null, target: null, sel: 0 }, dealers = [], lotQ = []; let lotT = 0;

  // ---------------------------------------------------------------- places
  const mat = {
    asphalt: new THREE.MeshStandardMaterial({ map: H.canvasTex(256, 256, c => { c.fillStyle = '#2c2e31'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } c.fillStyle = '#e8e8e2'; for (let x = 0; x <= 256; x += 64) c.fillRect(x, 0, 3, 120); }), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.35, metalness: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fc2d6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
    white: new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.6 }),
    deck: new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.75 }),
    ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3df2ff).multiplyScalar(2.2), toneMapped: false }),
    pad: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.18, metalness: 0.35, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -24 }),
  };
  function groundPlane(g, cx, cz, rot, y, w, d, z0, m) { // a slab that follows the ground, w x d, from local z0
    const geo = new THREE.PlaneGeometry(w, d, 14, 14).rotateX(-Math.PI / 2), pa = geo.attributes.position;
    for (let k = 0; k < pa.count; k++) { const lx = pa.getX(k), lz = pa.getZ(k) + z0 + d / 2, wx = cx + Math.cos(rot) * lx + Math.sin(rot) * lz, wz = cz - Math.sin(rot) * lx + Math.cos(rot) * lz; pa.setXYZ(k, lx, H.heightAt(wx, wz) - y + 0.04, lz); }
    geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); o.receiveShadow = true; g.add(o); return o;
  }
  // a lit cabinet with the name in it, its case behind the face (src/world/signboard.js); h over w: a pylon's, the name over the line
  const sign = (text, sub, w, h, col, seed = 0.3) => hang(THREE, { w, h, seed, age: 0.12 + 0.3 * seed, cls: CLS.plastic, lit: 1, fonts: ['poster', 'geo'] }, s => { s.box(-0.05, -0.05, -0.12, w + 0.05, h + 0.05, -0.004, '#1b1d20', 0); s.plate({ bg: '#101a2c', line: col, r: 0.03, bi: 0.05, bw: 0.022, back: false }); const t = h > w; s.text(text, { font: 'poster', cap: t ? h * 0.2 : h * 0.42, y: t ? h * 0.52 : h * 0.4, max: w * 0.84, col: '#ffffff' }); s.text(sub, { font: 'geo', cap: t ? h * 0.12 : h * 0.12, y: t ? h * 0.24 : h * 0.17, max: w * 0.8, col, sp: 0.1 }); });
  function carLot(name, s, idx) {
    const y = H.heightAt(s.x, s.z), g = new THREE.Group(); g.position.set(s.x, y, s.z); g.rotation.y = s.rot;
    const wp = (lx, lz) => [s.x + Math.cos(s.rot) * lx + Math.sin(s.rot) * lz, s.z - Math.sin(s.rot) * lx + Math.cos(s.rot) * lz];
    groundPlane(g, s.x, s.z, s.rot, y, 22, 21, 0, mat.asphalt); H.clearPlants([...wp(-13, -4), ...wp(13, -4), ...wp(13, 23), ...wp(-13, 23)]);
    // the glass showroom at the back
    const box = (w, h, d, x, yy, z, m, sh = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); o.castShadow = sh; o.receiveShadow = true; g.add(o); return o; };
    for (const [x, z] of [[-11, 13], [-11, 20.5], [-1, 13], [-1, 20.5], [-6, 13]]) box(0.25, 4.6, 0.25, x, 2.3, z, mat.frame);
    box(10.6, 0.35, 8, -6, 4.75, 16.75, mat.frame, false); box(10.2, 4.4, 0.06, -6, 2.25, 13, mat.glass, false); box(0.06, 4.4, 7.5, -11, 2.25, 16.75, mat.glass, false); box(0.06, 4.4, 7.5, -1, 2.25, 16.75, mat.glass, false);
    box(10.2, 4.4, 0.2, -6, 2.25, 20.5, mat.white); groundPlane(g, s.x, s.z, s.rot, y, 10, 7.5, 13, mat.white).position.y += 0.02;
    const sg = sign(name.toUpperCase(), 'NEW · PRE-OWNED · EXOTIC', 10, 1.1, '#6fd6ff', 0.2 + idx * 0.23 % 0.7); sg.position.set(-6, 5.5, 12.85); sg.rotation.y = Math.PI; g.add(sg);
    // a pylon sign at the road and flags
    box(0.5, 9, 0.5, 10.4, 4.5, 1.2, mat.frame); const py = sign(name.split(' ')[0].toUpperCase(), 'CARS', 3, 3.6, '#f0b23a', 0.5 + idx * 0.17 % 0.5); py.position.set(10.4, 7.4, 0.9); py.rotation.y = Math.PI; g.add(py);
    for (let i = 0; i < 4; i++) { box(0.08, 7, 0.08, -10.5 + i * 6, 3.5, 0.6, mat.frame); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ color: [0xc4161c, 0x1f5fff, 0xf0b23a, 0xf2f2ef][i], side: THREE.DoubleSide, roughness: 0.8 })); f.position.set(-9.8 + i * 6, 6.4, 0.6); g.add(f); }
    // the turntable for previews, and four cars on show
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.08, 48), mat.pad); pad.position.set(6, H.heightAt(...wp(6, 14)) - y + 0.07, 14); // the camera circles it 6-7 m out: nothing tall inside that ring pad.receiveShadow = true; g.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.035, 8, 64).rotateX(Math.PI / 2), mat.ring); ring.position.copy(pad.position).y += 0.045; g.add(ring);
    H.scene.add(g);
    for (const [x0, z0, x1, z1] of [[-11.2, 12.9, -0.8, 13.1], [-11.2, 12.9, -10.8, 20.7], [-1.2, 12.9, -0.8, 20.7], [-11.2, 20.3, -0.8, 20.7]]) { const a = wp(x0, z0), b = wp(x1, z0), c = wp(x1, z1), d = wp(x0, z1); H.addPoly([...a, ...b, ...c, ...d], y, y + 4.8); }
    // four cars on show, three out front and one in the showroom: everyday cars of every kind, solid from the start and
    // drawn once each model is in (one at a time, after the loading screen)
    (H.sfReady || Promise.resolve()).then(() => {
      const pool = (H.sfCars ? H.sfCars() : []).filter(e => (e.fw ?? 1) >= 0.2 && e.t !== 'police'); if (!pool.length) return;
      [[-8.5, 6], [-3.5, 6], [1.5, 6], [-6, 16.9]].forEach(([lx, lz], i) => {
        const e = pool[(idx * 37 + i * 11) % pool.length], [x, z] = wp(lx, lz), r = s.rot + Math.PI, y = H.heightAt(x, z);
        const c = Math.cos(r), sn = Math.sin(r), hl = e.L / 2, hw = e.W / 2, P = []; for (const [u, v] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) P.push(x + c * u + sn * v, z - sn * u + c * v); H.addPoly(P, y, y + e.H);
        lotQ.push({ x, z, load: () => H.sfLoad(e.id).then(sc => { if (!sc) return; const m = H.buildCar(e.t, 0xffffff, 'sf-' + e.id); m.g.position.set(x, y, z); m.g.rotation.y = r;
          H.TUNE.applyLook({ m, spec: { L: m.L, W: m.W, H: m.H } }, { paint: H.TUNE.COLORS[1 + ((idx * 7 + i * 5) % 23)][1], finish: (i + idx) % 3, parts: { rims: 1 + (i % 4) } }); }) });
      });
      if (!lotT) lotT = setTimeout(function next() { if (!lotQ.length) return; const p = H.at(), i = p ? lotQ.findIndex(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 640000) : -1; if (i < 0) return void setTimeout(next, 2000); lotQ.splice(i, 1)[0].load().catch(() => { }).then(() => setTimeout(next, 400)); }, 8000); // (each takes a third of a second to fit out: once you play, and only the lots within 800 m)
    });
    const [px, pz] = wp(6, 14), [sx, sz] = wp(9.8, 4.5), [ox, oz] = wp(-7.5, 2);
    const Dl = { name, kind: 'car', x: sx, z: sz, pad: { x: px, z: pz, y: H.heightAt(px, pz), rot: s.rot + Math.PI * 0.75 }, exit: { x: ox, z: oz, rot: s.rot + Math.PI }, g }; // a bought car waits at the front, nose to the road
    H.person(sx, sz, s.rot + Math.PI, idx); H.addInteract({ x: sx, z: sz, r: 3.4, label: () => `<b>${name}</b>: buy a car`, onUse: () => openAt(Dl) });
    dealers.push(Dl);
  }
  function marina(name, x0, z0, idx) {
    const W = H.water && H.water(x0, z0, 500); if (!W) return console.warn('[dealers] no shore for', name); // { x, z (the shore), dx, dz (out over the water), y (the water's surface) }
    const g = new THREE.Group(), y = W.y; g.position.set(W.x, 0, W.z); g.rotation.y = Math.atan2(W.dx, W.dz);
    H.clearPlants([W.x - W.dz * 9 - W.dx * 8, W.z + W.dx * 9 - W.dz * 8, W.x + W.dz * 9 - W.dx * 8, W.z - W.dx * 9 - W.dz * 8, W.x + W.dz * 9 + W.dx * 2, W.z - W.dx * 9 + W.dz * 2, W.x - W.dz * 9 + W.dx * 2, W.z + W.dx * 9 + W.dz * 2]); // the landing
    const plank = (w, d, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), mat.deck); o.position.set(0, y + 0.45, z); o.castShadow = o.receiveShadow = true; g.add(o); };
    plank(3, 34, 15); plank(14, 3, 26); plank(14, 3, 8);
    for (let z = 0; z <= 32; z += 4) for (const sx of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3, 8), mat.frame); p.position.set(sx, y - 0.8, z); g.add(p); }
    const sg = sign(name.toUpperCase(), 'BOATS · SALES · SLIPS', 7, 1.1, '#6fd6ff', 0.8); sg.position.set(0, y + 3.2, 0.2); sg.rotation.y = Math.PI; g.add(sg); /* read from the shore */ const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3, 0.25), mat.frame); post.position.set(0, y + 1.6, 0.4); g.add(post);
    H.scene.add(g);
    const at = d => ({ x: W.x + W.dx * d, z: W.z + W.dz * d });
    const sales = at(-3), padP = at(30), Dl = { name, kind: 'boat', x: sales.x, z: sales.z, pad: { x: padP.x + W.dz * 8, z: padP.z - W.dx * 8, y, rot: Math.atan2(W.dx, W.dz) + 1.2, water: true }, slip: k => { const p = at(6 + (k % 3) * 8), side = k % 6 < 3 ? 4.6 : -4.6; return { x: p.x + W.dz * side, z: p.z - W.dx * side, y, rot: Math.atan2(W.dx, W.dz) }; }, g, water: W }; // slip(k): where your k-th boat ties up, beside the dock
    H.person(sales.x, sales.z, Math.atan2(W.dx, W.dz), idx + 10); H.addInteract({ x: sales.x, z: sales.z, r: 3.6, label: () => `<b>${name}</b>: buy a boat`, onUse: () => openAt(Dl) });
    dealers.push(Dl);
  }
  // a town's own car lot, whose building, yard and turntable the town draws (townDealers in src/world/towns/index.js): somebody to buy from. q: { name, at: [x, z, turn], pad: [x, z], exit: [x, z, turn] }, a turn r faces (sin r, cos r)
  function yard(q, i) {
    const [x, z, r] = q.at, [px, pz] = q.pad, [ex, ez, er] = q.exit, Dl = { name: q.name, kind: 'car', x, z, pad: { x: px, z: pz, y: H.heightAt(px, pz) + 0.05, rot: r - 0.8 }, exit: { x: ex, z: ez, rot: er } };
    H.person(x, z, r, i + 20); H.addInteract({ x, z, r: 3.4, label: () => `<b>${q.name}</b>: buy a car`, onUse: () => openAt(Dl) }); dealers.push(Dl);
  }
  function setup() {
    const own = H.lots ? H.lots() : []; own.forEach(yard);
    LOTS.forEach(([name, lat, lon, kind], i) => {
      const p = H.ll(lat, lon); if (!p || kind === 'car' && own.some(q => Math.hypot(q.at[0] - p.x, q.at[1] - p.z) < 900)) return; // (a town with real lots of its own needs no made-up one)
      if (kind === 'boat') return marina(name, p.x, p.z, i);
      const s = H.site(p.x, p.z, e => e.t >= 1 && e.t <= 4, [0, 60, 120, 200, 300, 420, 560, 700, 780, 860, 940, 1020, 1100, 1200, 1300, 1450, 1600], 11, 21); if (s) carLot(name, s, i); else console.warn('[dealers] no room for', name);
    });
  }

  // ---------------------------------------------------------------- every Sketchfab car (src/sf.js) is on sale too, with its own numbers
  // and its showroom name (catalog g: real makers are only named in the credits). The price follows its class and its
  // top speed (the real car's, in m/s).
  const TIER = ['Economy', 'Everyday', 'Luxury', 'Exotic'], TIER_PRICE = [6500, 15000, 42000, 150000], MPH_PER_V = 2.237;
  let sfL = null;
  function sfListings() {
    if (sfL) return sfL; const cars = H.sfCars ? H.sfCars() : []; if (!cars.length) return [];
    return (sfL = cars.map(e => {
      const b = H.CAR[e.t]; if (!b || !e.v) return null;
      const base = H.carBase(e.t, 'sf-' + e.id), mph = Math.round(base.vmax * MPH_PER_V); // what it does here (src/carphys.js topOf)
      return { sf: e.id, type: e.t, model: 'sf-' + e.id, name: e.g || e.n, trim: '', tier: e.tier | 0, mph, base: { vmax: base.vmax, acc: base.acc, turn: b.turn, u: 3 },
        price: Math.round(TIER_PRICE[e.tier | 0] * Math.min(3, Math.max(0.5, (e.v / 58) ** 1.6)) / 500) * 500,
        blurb: `${TIER[e.tier | 0]} ${e.t === 'suv' ? 'SUV' : e.t}, ${mph} mph flat out. Model by ${e.a}.` };
    }).filter(Boolean));
  }
  const KINDS = [['all', 'All'], ['sports', 'Sports'], ['sedan', 'Sedans'], ['suv', 'SUVs'], ['pickup', 'Pickups'], ['van', 'Vans'], ['police', 'Police']];
  const F = { kind: 'all', sort: 'price', q: '' };
  let view = []; // the car listings that pass the filter, in order
  function filtered() {
    const all = sfListings(), q = F.q.trim().toLowerCase();
    const v = all.filter(l => (F.kind === 'all' || l.type === F.kind) && (!q || l.name.toLowerCase().includes(q)));
    if (F.sort === 'price') v.sort((a, b) => a.price - b.price); else if (F.sort === 'speed') v.sort((a, b) => b.base.vmax - a.base.vmax); else v.sort((a, b) => a.name.localeCompare(b.name));
    return v;
  }

  // ---------------------------------------------------------------- the preview on the turntable
  let shown = null, want = 0;
  const lookFor = () => ({ paint: null, finish: 0, parts: {} }); // the car you see is the car you get (a Sketchfab car in its own paint)
  function unshow() { if (!shown) return; H.scene.remove(shown.g); if (shown.m && H.releaseCar) H.releaseCar(shown.m); shown = null; }
  function preview(i) {
    const at = D.at, L = list()[i], ask = ++want; if (!at || !L) return;
    if (L.sf && H.sfGet && !H.sfGet(L.sf)) { // not loaded yet: the turntable waits for it (a stock stand-in would be the wrong car)
      D.loading = L.sf; H.sfLoad(L.sf).then(() => { if (ask === want && D.open) { D.loading = null; preview(i); details(); } }); return;
    }
    D.loading = null; unshow();
    if (at.kind === 'car') { const m = H.buildCar(L.type, 0xffffff, L.model); H.TUNE.applyLook({ m, spec: { L: m.L, W: m.W, H: m.H } }, lookFor(L, i)); m.g.position.set(at.pad.x, at.pad.y + 0.06, at.pad.z); m.g.rotation.y = at.pad.rot; H.scene.add(m.g); shown = { g: m.g, m, L: m.L, H: m.H }; }
    else { const g = H.boatModel(L.kind); if (!g) return; g.position.set(at.pad.x, at.pad.y, at.pad.z); g.rotation.y = at.pad.rot; H.scene.add(g); const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()); shown = { g, L: Math.max(sz.x, sz.z), H: sz.y }; }
    D.target = { pos: shown.g.position, spec: { L: shown.L, H: shown.H }, rotY: shown.g.rotation.y };
  }
  const list = () => !D.at ? [] : D.at.kind === 'car' ? view : BOATS.filter(b => H.boatKinds().includes(b.kind));

  // ---------------------------------------------------------------- the menu: filters on top, the chosen car under them, then the list
  const $ = id => document.getElementById(id), fmt = n => '$' + Math.round(n).toLocaleString();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const bar = (label, n) => `<div class="dl-bar"><span>${label}</span><i><b style="width:${n * 10}%"></b></i><em>${n.toFixed(1)}</em></div>`;
  const trimTag = x => x.trim ? ` <span class="dl-trim t-${x.trim.toLowerCase()}">${x.trim}</span>` : '';
  function render() {
    let el = $('dealer');
    if (!el) {
      el = document.createElement('div'); el.id = 'dealer'; document.body.appendChild(el); el.addEventListener('click', click);
      let hov = 0; el.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('[data-i]'); if (!b || +b.dataset.i === D.sel) return; clearTimeout(hov); hov = setTimeout(() => select(+b.dataset.i), 90); }); // a short wait: sweeping down the list doesn't fetch every car on the way
      el.addEventListener('input', e => { if (e.target.id === 'dlq') { F.q = e.target.value; refilter(); } });
      el.addEventListener('change', e => { if (e.target.id === 'dlsort') { F.sort = e.target.value; refilter(); } });
    }
    el.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;justify-content:flex-end;cursor:grab'; // drag the backdrop to turn the view
    const at = D.at, car = at.kind === 'car';
    let h = `<div class="dl"><div class="dl-head"><div class="dl-name">${esc(at.name)}</div><div class="dl-cash" id="dlcash"></div></div>`;
    if (car) {
      const all = sfListings(), n = k => k === 'all' ? all.length : all.filter(l => l.type === k).length;
      h += `<div class="chips dl-kinds">${KINDS.map(([k, t]) => `<button data-kind="${k}" class="${F.kind === k ? 'on' : ''}">${t} <small>${n(k)}</small></button>`).join('')}</div>`;
      h += `<div class="dl-tools"><input id="dlq" type="search" placeholder="Search by name" value="${esc(F.q)}" autocomplete="off"><select id="dlsort"><option value="price"${F.sort === 'price' ? ' selected' : ''}>Cheapest first</option><option value="speed"${F.sort === 'speed' ? ' selected' : ''}>Fastest first</option><option value="name"${F.sort === 'name' ? ' selected' : ''}>A to Z</option></select></div>`;
    }
    h += `<div class="dl-sel" id="dlsel"></div><div class="dl-list" id="dllist"></div><button data-close="1" class="mbtn small dl-close">Close <kbd>Esc</kbd></button></div>`;
    el.innerHTML = h; el.hidden = false; rows(); details();
  }
  function rows() {
    const L = list(), el = $('dllist'); if (!el) return;
    el.innerHTML = L.length ? L.map((x, i) => `<div data-i="${i}" tabindex="0" role="option" aria-selected="${i === D.sel}" class="dl-row${i === D.sel ? ' on' : ''}"><b>${esc(x.name)}${trimTag(x)}</b><span>${fmt(x.price)}</span></div>`).join('') : '<div class="dl-none">No cars by that name. Clear the search to see them all.</div>';
  }
  function details() {
    const L = list(), x = L[D.sel], el = $('dlsel'), money = H.money(); if ($('dlcash')) $('dlcash').textContent = fmt(money); if (!el) return;
    if (!x) { el.innerHTML = ''; return; }
    const R = D.at.kind === 'car' ? H.TUNE.ratings(x.base) : null, short = money < x.price;
    el.innerHTML = `<div class="dl-title"><b>${esc(x.name)}${trimTag(x)}</b><span>${fmt(x.price)}</span></div><div class="dl-blurb">${esc(x.blurb)}</div>` + (R ? bar('Speed', R.speed) + bar('Accel', R.accel) + bar('Handling', R.handling) : '') +
      `<button data-buy="${D.sel}" class="mbtn small${short ? '' : ' primary'}" ${short || D.loading ? 'disabled' : ''}>${D.loading ? 'Bringing it out…' : short ? 'Not enough money' : 'Buy for ' + fmt(x.price)}</button>`;
  }
  function select(i) {
    D.sel = i; const el = $('dllist'); if (el) for (const r of el.children) { r.classList.toggle('on', +r.dataset.i === i); r.setAttribute('aria-selected', +r.dataset.i === i); }
    preview(i); details();
  }
  function refilter() { view = filtered(); D.sel = 0; rows(); if ($('dllist')) $('dllist').scrollTop = 0; select(0); }
  function click(e) {
    const r = e.target.closest && e.target.closest('.dl-row'); if (r) { if (+r.dataset.i !== D.sel) select(+r.dataset.i); return; } // a tap, or A on a gamepad (src/ui/pad.js)
    const b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.dataset.close) return close();
    if (b.dataset.kind) { F.kind = b.dataset.kind; for (const c of b.parentNode.children) c.classList.toggle('on', c === b); refilter(); return; }
    if (b.dataset.buy != null) {
      const L = list()[+b.dataset.buy]; if (!L || H.money() < L.price || D.loading) return;
      const ok = D.at.kind === 'car' ? H.addCar(L, D.at.exit, lookFor(L, +b.dataset.buy)) : H.addBoat(L, D.at); if (!ok) return;
      H.spend(L.price); H.sfx && H.sfx.cash && H.sfx.cash(); H.notify(`${D.at.kind === 'car' ? `Your ${L.trim ? L.trim + ' ' : ''}${L.name} is parked at the lot's exit, and it's in your garage list` : `Your ${L.name} is waiting at the dock`}.`, 'green', 5000);
      close();
    }
  }
  function openAt(at) { if (D.open) return; D.open = true; D.at = at; D.sel = 0; view = at.kind === 'car' ? filtered() : []; render(); preview(0); details(); H.opened(); }
  function close() { if (!D.open) return; D.open = false; want++; D.loading = null; unshow(); D.target = null; const el = $('dealer'); if (el) el.hidden = true; H.closed(); }
  D.setup = setup; D.openAt = openAt; D.close = close; D.dealers = dealers; D.boats = BOATS;
  return D;
}
