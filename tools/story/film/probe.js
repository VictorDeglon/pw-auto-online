// what is where: the road's own line and widths near the drive, and how long a plain frame takes
export default async function (THREE, page, o) {
  const { DRIVE, LINE } = await page.src('world/towns/coast/drive.js'); page.say('drive', JSON.stringify(DRIVE), JSON.stringify(LINE));
  for (const r of page.GR.list) { const p = r[3]; let d = 1e9; for (let i = 0; i < p.length; i += 2) d = Math.min(d, Math.hypot(p[i] - page.X0, p[i + 1] - page.Z0)); if (d < (o.r || 60)) page.say('road', r[0], r[1], r[2], p.length / 2, Math.round(d), JSON.stringify([p[0], p[1], p[p.length - 2], p[p.length - 1]].map(Math.round)), JSON.stringify(r.slice(4)).slice(0, 200)); }
  if (o.pic) { const [n, ...v] = o.pic; page.say('set', JSON.stringify(await page.shoot(...v))); page.say('trim', page.trim(), Math.round(process.memoryUsage().rss / 1048576), 'MB'); for (let i = 0; i < 5; i++) { const t = performance.now(); page.POST.render(page.scene, page.camera, page.night.value); page.renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); page.say('frame', Math.round(performance.now() - t), 'ms'); } page.save(n); }
}
