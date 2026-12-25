// Bakes data/streams.json: the creeks src/world/streamtrace.js traces from the game's own terrain, the biome map and
// what's built (roads, buildings, lots), so src/world/streams.js only has to draw them.
//   node tools/world/streams.mjs                 loads the game headless (tools/worldcheck/run.mjs --repl), traces, writes
//   node tools/world/streams.mjs --port 9231     uses a worldcheck repl that's already running
// Re-run it when the terrain, the roads or the biome bake change.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
let port = +arg('port') || 0, child = null;

const TRACE = `(async () => {
  const G = __gtp, A = window.__gtpAudit, D = A.D;
  const B = await import('/src/world/biomes.js'), T = await import('/src/world/streamtrace.js?v=' + Date.now());
  const BM = await B.loadBiomes('/assets/world/'); if (!BM) throw new Error('no biome bake');
  const S = await T.traceStreams({ terrainAt: G.terrainAt, groundAt: G.groundAt, bounds: D.bounds, biomeAt: (x, z) => BM.at(x, z), BIOME: B.BIOME,
    blocked: (x, z) => G.offLimits(x, z, 1.5) || (G.ROADS && G.ROADS.onRoad(x, z, 2)) || A.inParkingLot(x, z) });
  return JSON.stringify(S);
})()`;

async function main() {
  if (!port) {
    port = 9300 + Math.floor(Math.random() * 400);
    child = spawn(process.execPath, [path.join(ROOT, 'tools/worldcheck/run.mjs'), '--gfx', 'low', '--repl', String(port)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((res, rej) => { let buf = ''; child.stdout.on('data', d => { buf += d; if (/repl on/.test(buf)) res(); }); child.on('exit', c => rej(new Error('worldcheck exited ' + c))); });
  }
  const r = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', body: TRACE });
  const txt = await r.text(); let S;
  try { S = JSON.parse(JSON.parse(txt)); } catch { throw new Error('the trace failed: ' + txt.slice(0, 400)); }
  const out = path.join(ROOT, 'data/streams.json');
  fs.writeFileSync(out, JSON.stringify({ v: S.v, cell: S.cell, lines: S.lines }) + '\n');
  console.log(`data/streams.json: ${S.stats.lines} creeks, ${S.stats.km} km (${fs.statSync(out).size} bytes)`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => { if (child) child.kill(); });
