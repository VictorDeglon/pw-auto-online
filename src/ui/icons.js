// The interface's one icon set (STYLE.md): drawn lines on a 24 px grid, 1.75 px stroke, round caps and joins, in the
// current colour. The same path data draws in the page (svg()) and on the canvas maps (draw(), through Path2D), so an
// icon looks the same everywhere. No emoji or Unicode symbols stand in for icons. A dot is a zero-length segment
// (`h.01`), which the round cap turns into a disc.
//   svg('lock')                         '<svg class="ic" …>'   (size and colour from CSS: width/height, color)
//   svg('star', 'on')                   with an extra class
//   draw(g, 'hospital', x, y, 20, col('bone'))   centred on x, y, 20 px across; stroke width scales with it
const P = {
  // the interface
  star: 'M12 3.6l2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.6l-5.1 2.73.98-5.68L3.75 9.63l5.7-.83z',
  lock: 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9.5h-13zM12 14.6v2.4',
  skull: 'M12 3.5c-4.3 0-7.5 3-7.5 7 0 2.3 1 4 2.6 5v3.5h9.8V15.5c1.6-1 2.6-2.7 2.6-5 0-4-3.2-7-7.5-7zM9.2 10.6h.01M14.8 10.6h.01M10.4 19v-2M13.6 19v-2',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  crosshair: 'M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  // places on the maps
  hospital: 'M9.5 4.5h5v5h5v5h-5v5h-5v-5h-5v-5h5z',
  police: 'M12 3.2l7 2.8v5.2c0 4.4-2.9 7.9-7 9.6-4.1-1.7-7-5.2-7-9.6V6zM12 8.4l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z',
  garage: 'M3.5 10.5L12 4.5l8.5 6v10h-17zM7 20.5v-6.5h10v6.5M7 17.2h10',
  crew: 'M3.5 10.5L12 4.5l8.5 6v10h-17zM12 10.5v6.5M9 14l3 3 3-3',
  gun: 'M17.5 12a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M12 12h.01',
  park: 'M12 21v-6.5M12 3.5c-3 0-5.4 2.3-5.4 5.2 0 .5.1 1 .3 1.5-1.4.7-2.4 2.1-2.4 3.7 0 2.4 2 4.1 4.5 4.1h6c2.5 0 4.5-1.7 4.5-4.1 0-1.6-1-3-2.4-3.7.2-.5.3-1 .3-1.5 0-2.9-2.4-5.2-5.4-5.2z',
  water: 'M3 9.5c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0M3 15c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0',
  school: 'M4 20.5V10l8-5.5 8 5.5v10.5zM9.6 20.5v-5h4.8v5M12 4.5V2.3M9.5 11h5',
  university: 'M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.6v4.4c3.3 2.3 7.7 2.3 11 0v-4.4M21.5 9.5v5',
  library: 'M12 6.6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6.6v13',
  fire_station: 'M12 21c3.6 0 6-2.4 6-5.7 0-3.6-2.6-5.3-3.4-8.8-1.6 1.2-2.4 2.7-2.6 4.3-1-.9-1.6-2.1-1.7-3.6C8.2 8.7 6 11.3 6 15.3 6 18.6 8.4 21 12 21z',
  beach: 'M12 11v9.5M4 11a8 8 0 0 1 16 0zM8.5 20.5h7',
  airport: 'M21 15.5l-7.5-3.5V6a1.5 1.5 0 0 0-3 0v6L3 15.5v2l7.5-2v3.6L8 20.6v1.1l4-1 4 1v-1.1l-2.5-1.5v-3.6l7.5 2z',
  stadium: 'M3.5 12a8.5 5 0 1 0 17 0 8.5 5 0 1 0-17 0zM8 12a4 2.2 0 1 0 8 0 4 2.2 0 1 0-8 0z',
  attraction: 'M12 3.6l2.55 5.2 5.7.83-4.13 4.02.98 5.68L12 16.6l-5.1 2.73.98-5.68L3.75 9.63l5.7-.83z',
  military: 'M5 9.5l7-4 7 4M5 14.5l7-4 7 4M5 19.5l7-4 7 4',
  mall: 'M5 8.5h14l-1 12H6zM9 8.5V7a3 3 0 0 1 6 0v1.5',
  shop: 'M5 8.5h14l-1 12H6zM9 8.5V7a3 3 0 0 1 6 0v1.5',
  pier: 'M3.5 9.5h17M3.5 14.5h17M7 9.5v11M12 9.5v11M17 9.5v11M7 9.5V6M17 9.5V6',
  peak: 'M2.5 19.5L9.5 7l4 7 2.5-3.5 5.5 9z',
  fuel: 'M5 20.5v-15A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5v15M3.5 20.5h12M7.5 8.5h4M14 10.5h2a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 0 3 0V8L18 5.5',
  cafe: 'M5 9.5h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5V6M12 3.5V6',
  fast_food: 'M4.5 11a7.5 7.5 0 0 1 15 0zM4 14.5h16M5 18h14l-1 2.5H6z',
  restaurant: 'M7 3.5v17M4.5 3.5v5a2.5 2.5 0 0 0 5 0v-5M16.5 20.5v-17c-2 1.5-3 4-3 7v3h3',
  bank: 'M3.5 9.5L12 4.5l8.5 5zM5.5 10v8M9.8 10v8M14.2 10v8M18.5 10v8M3.5 20.5h17',
  post_office: 'M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7',
  dead: 'M7 7l10 10M17 7L7 17',
  // achievements
  key: 'M12.5 11.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12.5 11.5h8M17.5 11.5v3M20.5 11.5v2.5',
  car: 'M3.5 15.5v-3l2-4.5h13l2 4.5v3zM3.5 15.5V18h3v-2.5M17.5 15.5V18h3v-2.5M7 12.6h.01M17 12.6h.01',
  gauge: 'M4 17a8 8 0 1 1 16 0M12 17l4-5',
  gauge2: 'M4 17a8 8 0 1 1 16 0M12 17l6.2-1.6M7 20.5h10',
  wing: 'M3.5 19.5h4M16.5 19.5h4M5.5 19.5c2-8.5 11-8.5 13 0M12 4v2.5M7.2 5.6l1.3 2.1M16.8 5.6l-1.3 2.1',
  plane: 'M21 4.5L3 11l7 2.5 2.5 7zM10 13.5L21 4.5',
  crash: 'M4 16.5V13l2-4h8.5l2 4v3.5zM4 16.5v2h2.5v-2M14 16.5v2h2.5v-2M19.5 6.5l2-2M20 10h2.5M17.5 4.5L18 2',
  crash2: 'M3.5 17.5l2-5.5 5-1.5 3 2 5-2 2 7zM6.5 17.5v2M17.5 17.5v2M9 6.5l1.5 2M13.5 4.5v3M18 6.5l-1.5 2',
  boom: 'M12 3l2 5 5-2-2.5 5 4.5 1.5-5 1.5 1.5 5-5-2.5-3 4-.5-5-5 .5 3.5-4L3.5 8l5 .5z',
  tower: 'M7 21V4.5h10V21M4 21h16M10 8.5h.01M14 8.5h.01M10 12.5h.01M14 12.5h.01M10 16.5h.01M14 16.5h.01',
  tower2: 'M4 21h16M6 21l2-12 5 1.5-1.5 10.5M14.5 21l3-8 3 2.5-2 5.5',
  tree: 'M12 21v-4M12 3.5L6 12h3l-4 5h14l-4-5h3z',
  lamp: 'M8 21V7a3 3 0 0 1 3-3h6M15 4v2.5h4V4M5.5 21h5',
  ghost: 'M6 20.5v-9a6 6 0 0 1 12 0v9l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5zM10 10.5h.01M14 10.5h.01',
  cuffs: 'M10.5 14.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM20.5 14.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM7 11V8.5A1.5 1.5 0 0 1 8.5 7h7A1.5 1.5 0 0 1 17 8.5V11',
  bag: 'M5 8.5h14l-1 12H6zM9 8.5V7a3 3 0 0 1 6 0v1.5',
  chevrons: 'M5 9.5l7-4 7 4M5 14.5l7-4 7 4M5 19.5l7-4 7 4',
  box: 'M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4zM3.5 7.5L12 11.5l8.5-4M12 11.5v9',
  pin: 'M12 21s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21zM14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  spanner: 'M14.5 4a4.5 4.5 0 0 0-4.2 6.1L4 16.4 7.6 20l6.3-6.3A4.5 4.5 0 0 0 20 9.5l-2.6 2.6-3-1-1-3L16 5.5A4.5 4.5 0 0 0 14.5 4z',
  target: 'M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM12 12h.01',
  bubble: 'M4.5 5.5h15v10h-8l-4.5 4v-4h-2.5zM8 9.5h8M8 12.5h5',
  globe: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM3.5 12h17M12 3.5c-2.8 2.5-2.8 14.5 0 17M12 3.5c2.8 2.5 2.8 14.5 0 17',
  swords: 'M5 5l12 12M19 5L7 17M15 19l4-4M9 19l-4-4',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  note: 'M9 18.5v-13l11-2v13M9 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
};
// the achievements' older names for the same pictures
const ALIAS = { key2: 'car', star5: 'star' };
export const ICON_NAMES = Object.keys(P);
const pathOf = n => P[n] || P[ALIAS[n]] || null;
export const hasIcon = n => !!pathOf(n);

export function svg(name, cls = '') {
  const d = pathOf(name); if (!d) return '';
  return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

const CACHE = new Map();
// on a canvas: centred on x, y, `size` px across, stroked in `color` (a palette colour from palette.js), `w` px wide
export function draw(g, name, x, y, size, color, w = 1.75 * size / 24) {
  const d = pathOf(name); if (!d) return false;
  let p = CACHE.get(name); if (!p) CACHE.set(name, p = new Path2D(d));
  const k = size / 24;
  g.save(); g.translate(x - 12 * k, y - 12 * k); g.scale(k, k);
  g.strokeStyle = color; g.lineWidth = w / k; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p);
  g.restore(); return true;
}
