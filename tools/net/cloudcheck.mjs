// Cloud saves, tested: every way one save could be written over another (src/online/cloud.js), against a server that
// keeps versions as Nakama does. No browser, a second.   node tools/net/cloudcheck.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('../../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const code = read('src/online/cloud.js').replace(/^import .*net\.js';$/m, '').replace(/^export /gm, '') + '\nreturn { push, load, keepMine, afterSignIn, start, other, get restarting() { return restarting; } };';
const SAVE = 'pw-auto-online-v3'; let clock = 1e12, ver = 0; const now = () => clock += 1000;
const server = () => ({ saves: new Map(), readFails: 0, answerLost: 0, tooBig: false });
const refuse = () => { throw { status: 400 }; };
function computer(S, uid, money, disk = new Map()) { // one browser: its storage, its page, its account
  const c = { S, uid, disk, asked: 0, NET: { uid } }, ls = { getItem: k => disk.has(k) ? disk.get(k) : null, setItem: (k, v) => disk.set(k, String(v)) };
  if (money !== undefined) ls.setItem(SAVE, JSON.stringify({ money }));
  const ACCOUNT = {
    async readSave() { if (S.readFails > 0) { S.readFails--; throw new Error('timeout'); } const o = S.saves.get(c.NET.uid); return o ? { ...JSON.parse(o.v), ver: o.ver } : null; },
    async writeSave(v, version) { const o = S.saves.get(c.NET.uid); assert.ok(version, 'every write names the save it replaces'); if (S.tooBig || (version === '*' ? o : !o || o.ver !== version)) refuse();
      S.saves.set(c.NET.uid, { v: JSON.stringify(v), ver: 'v' + ++ver }); if (S.answerLost > 0) { S.answerLost--; throw new Error('timeout'); } return 'v' + ver; },
  };
  c.page = () => { const memory = JSON.parse(ls.getItem(SAVE) || '{"money":0}'); // the page loads: the game holds its save in memory
    c.C = new Function('ACCOUNT', 'NET', 'localStorage', 'location', 'document', 'addEventListener', 'setInterval', 'Date', 'console', code)(ACCOUNT, c.NET, ls, { reload() { c.persist(); c.page(); } }, {}, () => { }, () => 1, { now }, { warn() { } });
    const C = c.C; c.persist = () => { if (C.restarting) return; memory.savedAt = now(); ls.setItem(SAVE, JSON.stringify(memory)); }; c.earn = n => { memory.money += n; c.persist(); }; };
  c.page(); c.money = () => JSON.parse(ls.getItem(SAVE)).money; c.begin = async () => { c.C.start(() => { c.asked++; }); await new Promise(r => setTimeout(r, 0)); }; return c;
}
const cloud = (S, uid = 'ann') => JSON.parse(JSON.parse(S.saves.get(uid).v).keys[SAVE]).money;
const rich = async S => { const a = computer(S, 'ann', 987654); await a.begin(); assert.equal(await a.C.push(true), true); return a; };
const signIn = c => Promise.race([c.C.afterSignIn(), new Promise(r => setTimeout(r, 5))]); // (it never answers when the page starts again)

const T = {
  async 'signing in on another computer brings the save, and keeps it'() { const S = server(); await rich(S); const b = computer(S, 'ann', 1500); await signIn(b); assert.equal(b.money(), 987654); b.persist(); await b.C.push(false); assert.equal(cloud(S), 987654); },
  async 'the save cannot be read once at sign-in: asked, nothing lost'() { const S = server(); await rich(S); const b = computer(S, 'ann', 1500); await b.begin(); b.asked = 0; S.readFails = 1; await signIn(b); assert.equal(cloud(S), 987654); assert.equal(b.asked, 1); await b.C.push(false); assert.equal(cloud(S), 987654); b.C.load(b.C.other()); assert.equal(b.money(), 987654); },
  async 'nor for a long time: still nothing lost'() { const S = server(); await rich(S); const b = computer(S, 'ann', 1500); S.readFails = 99; await b.begin(); await signIn(b); for (let i = 0; i < 5; i++) { b.earn(1); await b.C.push(false); } assert.equal(cloud(S), 987654); },
  async 'two computers open: the older one cannot write over the newer'() { const S = server(), a = await rich(S), b = computer(S, 'ann', 1500); await signIn(b); await b.begin(); b.earn(1000); assert.equal(await b.C.push(false), true); a.persist(); assert.equal(await a.C.push(false), false); assert.equal(cloud(S), 988654); assert.equal(a.asked, 1); a.earn(5); await a.C.push(false); assert.equal(a.asked, 1); assert.equal(await a.C.keepMine(), true); assert.equal(cloud(S), 987659); assert.equal(a.C.other(), null); },
  async 'a computer from before versions carries on without a question'() { const S = server(), a = await rich(S), m = JSON.parse(a.disk.get('pw-auto-online-sync')); a.disk.set('pw-auto-online-sync', JSON.stringify({ at: m.at, hash: m.hash })); a.page(); a.asked = 0; await a.begin(); a.earn(1); assert.equal(await a.C.push(false), true); assert.equal(a.asked, 0); assert.equal(cloud(S), 987655); },
  async 'a write whose answer got lost is still ours'() { const S = server(), a = await rich(S); a.earn(1); S.answerLost = 1; assert.equal(await a.C.push(false), false); a.earn(1); assert.equal(await a.C.push(false), true); assert.equal(a.asked, 0); assert.equal(cloud(S), 987656); },
  async 'two tabs of one browser: no question about each other'() { const S = server(), a = await rich(S), b = computer(S, 'ann', undefined, a.disk); a.asked = 0; await b.begin(); b.earn(1); assert.equal(await b.C.push(false), true); a.earn(2); assert.equal(await a.C.push(false), true); assert.equal(a.asked + b.asked, 0); },
  async 'another account afterwards: its own save, no old question'() { const S = server(), a = await rich(S); const b = computer(S, 'ann', 5); await b.begin(); assert.ok(b.C.other()); b.NET.uid = 'bob'; assert.equal(b.C.other(), null); assert.equal(await b.C.push(true), true); assert.equal(cloud(S, 'bob'), 5); assert.equal(cloud(S), 987654); a.NET.uid = 'cy'; assert.equal(await a.C.push(true), true); },
  async 'a save the server refuses for its size: no loop'() { const S = server(), a = await rich(S); S.tooBig = true; a.earn(1); assert.equal(await a.C.push(false), false); assert.equal(a.asked, 0); },
  async 'the game stops saving before a restart, for New game too'() { const h = read('index.html'); assert.match(h, /function persist\(\) \{\s*if \(restarting\) return;/); assert.match(h.split("$('newgame').addEventListener")[1].slice(0, 600), /\n  restart\(\);/); },
};
let bad = 0; for (const [n, f] of Object.entries(T)) { try { await f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('BAD  ' + n + '\n     ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n     ')); } }
console.log(bad ? `${bad} of ${Object.keys(T).length} do not hold` : `all ${Object.keys(T).length} hold`); process.exit(bad ? 1 : 0);
