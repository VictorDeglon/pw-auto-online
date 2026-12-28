#!/usr/bin/env node
// Puts the site online: the same as `firebase deploy --only hosting --project pw-auto-online`, but it can't hang.
//   node tools/site-deploy.cjs [folder]        a clean checkout with nakama.json copied in (see tools/packs/README.md: packs first)
// The Firebase CLI doesn't read the answer to each upload. On a new Node (26) every upload then keeps its connection, and after
// some hundred files the queue stands still until each file times out. Here each answer is read to its end, 16 files at a time.
const { execSync } = require('child_process'), fs = require('fs'), path = require('path');
const T = path.resolve(fs.realpathSync(execSync('command -v firebase', { shell: '/bin/sh' }).toString().trim()), '../../..'), fb = require(T), { Uploader } = require(T + '/lib/deploy/hosting/uploader.js'), cwd = path.resolve(process.argv[2] || path.join(__dirname, '..'));
{ const r = require('child_process').spawnSync(process.execPath, [path.join(cwd, 'tools/bake/stamp.mjs'), cwd], { encoding: 'utf8' }); if (r.status) { console.error('assets/bake/ was not made from these files (run tools/bake/bake.mjs on them, then build the packs): ' + r.stdout + r.stderr); process.exit(1); } } // (players would get yesterday\'s land under today\'s roads)
let n = 0, bytes = 0; const log = s => console.log(new Date().toTimeString().slice(0, 8), s);
Uploader.prototype.uploadHandler = async function (hash) {
  const f = this.hashMap[hash], size = this.sizeMap[f] || 0, c = new AbortController(), t = setTimeout(() => c.abort(), 60000 + size / 20); // (50 kB/s is slow enough)
  try {
    const r = await this.uploadClient.request({ method: 'POST', path: `/${hash}`, body: this.zipStream(f), resolveOnHTTPError: true, responseType: 'stream', signal: c.signal });
    let s = ''; for await (const k of r.body) s += k; if (r.status !== 200) throw new Error('status ' + r.status + ' ' + s.slice(0, 160));
    bytes += size; if (++n % 50 === 0 || size > 2e6) log(`${n} files up, ${(bytes / 1e6).toFixed(1)} MB (${f})`);
  } catch (e) { log(`again: ${f} (${String(e.message).slice(0, 120)})`); throw e; } finally { clearTimeout(t); }
};
fb.deploy({ project: 'pw-auto-online', only: 'hosting', cwd, config: path.join(cwd, 'firebase.json'), uploadConcurrency: 16, nonInteractive: true }).then(() => { log(`deployed (${n} new files)`); process.exit(0); }, e => { log('failed: ' + String(e && e.message).slice(0, 300)); process.exit(1); });
