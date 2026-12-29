// pictures by the viewer's own `shoot`: [[name, px, py, pz, tx, ty, tz, hour, fov], ...], from the middle of the place
export default async function (THREE, page, o) { for (const [n, ...v] of o.shots) { const q = await page.shoot(...v); page.save(n); page.say(n, JSON.stringify(q)); } }
