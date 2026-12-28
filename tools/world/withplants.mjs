// The planted islands of Poway's divided roads, and the signs along the way, for tools/world/streetsoft.mjs (--with tools/world/withplants.mjs): the game's own planting (src/nature/medians.js) with the trees it grows.
// The low plants the game draws from its own sheets stand here as the nearest shrub that can be grown.
import signs from './signplace.mjs';
const TALL = { jacaranda: 7.5, pepper: 7, eucalyptus: 11, olive: 5, oak: 7.5, crape: 4.5, sycamore: 9 }, AS = { sage: 'sage', bush: 'chamise', shrub: 'scruboak', yucca: 'sage', gazania: 'sage', iceplant: 'sage' };
export default async function (C) {
  const { S, G, THREE, ROADS, ax, az, RAD, heightAt } = C, more = await signs(C).catch(e => (console.log('no signs:', e.message), null)), { medianPlants } = await S.game('src/nature/medians.js'), P = medianPlants(ROADS.medians || [], 22000), near = (x, z, m) => Math.abs(x - ax) < m && Math.abs(z - az) < m, box = new Map(); let n = 0, k = 0;
  const grow = async (sp, x, z, h, by = 'h') => { const v = Math.abs(Math.round(x * 7 + z * 3)) % 3, m = await S.tree(sp, v, x, heightAt(x, z), z, 1, x * 1.7 + z), key = sp + v; if (!box.has(key)) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; box.set(key, [b.max.y - b.min.y, b.max.x - b.min.x]); } const b = box.get(key); m.scale.setScalar(h / (by === 'w' ? b[1] : b[0])); m.castShadow = m.receiveShadow = true; G.scene.add(m); };
  for (const [sp, x, z] of P.trees) if (near(x, z, RAD * 1.6) && !ROADS.onAsphalt(x, z, 0.7)) { try { await grow(TALL[sp] ? sp : 'olive', x, z, (TALL[sp] || 5) * (0.85 + 0.3 * Math.abs(Math.sin(x * 12.9 + z * 7.7)))); n++; } catch (e) { console.log(sp, e.message); } }
  for (const q of P.low) if (near(q.x, q.z, RAD * 0.8)) { try { await grow(AS[q.sp] || 'sage', q.x, q.z, q.s, q.by); k++; } catch (e) { console.log(q.sp, e.message); break; } }
  console.log(`islands: ${n} trees, ${k} low plants here; ${P.trees.length} and ${P.low.length} in all`); return more;
}
