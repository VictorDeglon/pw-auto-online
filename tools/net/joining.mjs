// Joining, tested: two or more players in one headless browser against a scratch game server (server/nakama/devserver.mjs)
// behind a line that can be slow, silent or cut (lab.mjs). No world is built: it is the page's real markup, menus and
// network code with a made-up world (joining.page.js), so all of it takes about a minute and 1 GB.
//   node tools/net/joining.mjs [--only words,...] [--at-once 6] [--times 1] [--lat 60] [--json file] [--all] [--log] [--list]
// --lat: one-way delay in ms (60: a home line to a server across the state). Prints how long each step took and what
// didn't hold; exit code 1 when something didn't. Nothing here touches the real server or Firebase.
// The arrival in the real world, with pictures: arrival.mjs.
import { writeFileSync } from 'node:fs';
import { crowd, gameServer, line, site, browser, shellPage, sleep } from './lab.mjs';
const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; }, has = n => argv.includes('--' + n);
const PASS = 'correct horse', SRV = n => `#servers .srv:nth-child(${n})`, LIVE = `!document.querySelector('${SRV(1)}').disabled`;
const IDS = ['silverwood', 'elysium', 'asgard', 'avalon', 'vaeloria'];

async function run() {
  const LAT = +opt('lat', 60), only = opt('only') ? opt('only').split(',') : null, rows = [], B = await browser(); let bad = 0, n = 0; const servers = new Set();
  const kill = setTimeout(() => { console.log('gave up after 4 minutes'); B.quit(); process.exit(2); }, 240000); process.on('exit', () => { for (const s of servers) s.stop(); });
  const name = () => 'Player_' + (++n);
  // one case's own things: its game server and the line to it, its site, its players, what it found
  const make = async k => { const S = await gameServer(), L = await line(S.port, LAT), W = await site(L.port, shellPage), now = { name: k, checks: [], times: [], bad: false }, mine = [], logged = who => S.count(new RegExp(`\\+ ${who} on `)); servers.add(S);
  const expect = (ok, what) => { now.checks.push([!!ok, what]); if (!ok) now.bad = true; }, took = (what, ms) => now.times.push([what, Math.round(ms)]);
  const page = async (name, q = '') => { const P = await B.player(name, `${W.url}/?nk=local${q}`, { block: ['*firebaseio.com*', '*firebaseapp.com*', '*.googleapis.com*', '*poway-data*', '*/assets/*'] }); mine.push(P); await P.until('window.G && G.ready', 20000, 'the page'); await P.click('#bootgo'); await P.until(`document.querySelector('#menu') && !document.querySelector('#menu').hidden`); await sleep(750); return P; };
  const at = async P => P.ev('Object.fromEntries(Object.entries(__t.at).map(([k, v]) => [k, Math.round(v - (__t.at.click || 0))]))');
  const signUp = async (P, name, srv = 1) => { await P.click('#mnav [data-go=online]'); await P.until(LIVE, 15000, 'the server list'); await P.click(SRV(srv)); await P.until(`!document.querySelector('#acctbox').hidden`); await P.ev(`document.querySelector('#accttabs [data-m=create]').click()`); await P.type('#acctname', name); await P.type('#acctpass', PASS); await P.type('#acctpass2', PASS); await P.until(`!document.querySelector('#acctgo').disabled`, 8000, 'the name check'); await P.click('#acctgo'); };
  const signIn = async (P, name) => { await P.until(`!document.querySelector('#acctbox').hidden`); await P.ev(`document.querySelector('#accttabs [data-m=signin]').click()`); await P.type('#acctname', name); await P.type('#acctpass', PASS); await P.click('#acctgo'); };
  const inside = P => P.until('G.control && G.NET.server', 20000, 'control'), menu = P => P.ev('G.toMenu()').then(() => P.until(`!document.querySelector('#menu').hidden`)), list = async P => { await P.click('#mnav [data-go=online]'); await P.until(LIVE, 15000, 'the server list'); };
  const shown = P => P.ev(`(document.querySelector('#netstate').textContent + ' ' + (document.querySelector('#cover') && document.querySelector('#cover').classList.contains('on') ? document.querySelector('#cover').textContent : '')).trim()`);
  const covered = P => P.ev(`!!(G.COVER.on)`), again = async (P, u) => { await P.go(u || undefined); await sleep(200); await P.until('window.G && G.ready', 20000, 'the page'); };
  return { S, L, W, now, mine, CASES: {
    async first() { // a first visit: straight to Play online, a new account, in
      const a = name(), P = await page(a), t0 = Date.now(); await P.click('#mnav [data-go=online]'); await P.until(LIVE, 15000); took('Play online to a list you can pick from', Date.now() - t0);
      await signUp2(P, a); await inside(P); const T = await at(P); took('Create to in the room', T.joined); took('Create to control', T.control); expect(await P.ev(`G.NET.name === '${a}'`), 'in under the new name'); expect(logged(a) === 1, 'joined once'); await P.close();
      async function signUp2(P, a) { await P.click(SRV(1)); await P.until(`!document.querySelector('#acctbox').hidden`); await P.ev(`document.querySelector('#accttabs [data-m=create]').click()`); await P.type('#acctname', a); await P.type('#acctpass', PASS); await P.type('#acctpass2', PASS); const t = Date.now(); await P.until(`!document.querySelector('#acctgo').disabled`, 8000); took('name typed to Create ready', Date.now() - t); await P.click('#acctgo'); }
    },
    async back() { // a returning visit: list, server, in; once taking their time and once as fast as they can
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await P.ev('G.walk(30, 12), G.rot = 1'); await sleep(200); await menu(P);
      await again(P); await P.click('#bootgo'); await sleep(900); await list(P); await sleep(1500); await P.click(SRV(1)); await inside(P); let T = await at(P); took('server click to in the room, unhurried', T.joined); took('server click to control, unhurried', T.control);
      const q = await P.ev('[G.pos.x, G.pos.z, G.rot]'); expect(Math.hypot(q[0] - 35, q[1] - 52) < 1.5 && Math.abs(q[2] - 1) < 0.01, `back where they were (${q.map(v => v.toFixed(1))})`); await menu(P);
      await again(P); await P.click('#bootgo'); await sleep(60); await P.ev(`document.querySelector('#mnav [data-go=online]').click()`); await P.until(LIVE, 15000); await P.click(SRV(1)); await inside(P); T = await at(P); took('server click to in the room, at once', T.joined); took('server click to control, at once', T.control); await P.close();
    },
    async twice() { // two quick clicks, and a click on another server while the first is still joining
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); await list(P); await sleep(300); const was = logged(a); L.lat = 250;
      await P.ev(`(() => { const s = document.querySelectorAll('#servers .srv'); s[1].click(); s[1].click(); s[2].click(); })()`); await inside(P); await sleep(1200); L.lat = LAT;
      expect(logged(a) === was + 1, `joined once (${logged(a) - was})`); expect(await P.ev(`G.NET.server === 'elysium'`), 'on the server clicked first'); expect(await P.ev('G.starts.length') === 2, 'the game started once for it'); await P.close();
    },
    async back_out() { // Back while it joins: at the menu, not in the room, and Free roam works right after
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); await list(P); const was = logged(a); L.mode = 'silent'; await P.click(SRV(2)); await sleep(1500);
      const b = await P.ev(`(() => { const e = document.querySelector('#cover button'); return !!e && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.5; })()`); expect(b, 'a Back button within 1.5 s');
      if (b) { await P.click('#cover button'); await sleep(400); expect(!(await covered(P)), 'the menu is back at once'); expect(await P.ev(`!document.querySelector('#menu').hidden && !G.NET.server`), 'at the menu, on no server'); }
      L.mode = 'ok'; const t0 = Date.now(); await P.click('#play').catch(e => expect(false, 'Free roam can be clicked')); await P.until('G.control && !G.online', 6000, 'free roam').then(() => took('Free roam to control', Date.now() - t0), () => expect(false, 'free roam starts')); await sleep(2500);
      expect(await P.ev(`!G.online && !G.NET.server`), 'the join never pulls them out of free roam'); expect(logged(a) === was, 'never in the room'); await P.close();
    },
    async silent() { // the server stops answering after the list is up: told so, in time, and nothing is stuck
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); await list(P); await sleep(300); L.mode = 'silent'; await P.click(SRV(3)); await sleep(700); expect(await covered(P) || /Joining/.test(await shown(P)), 'says it is joining');
      const t0 = Date.now(); await P.until(`/reach|answer|try again/i.test(document.querySelector('#netstate').textContent) && !G.COVER.on`, 40000, 'a way out').then(ms => { took('silent server to a message and the menu', ms + 700); expect(ms < 14500, 'within 15 s'); }, () => expect(false, 'gave up by itself within 40 s'));
      const was = logged(a); L.mode = 'ok'; await sleep(400); await P.until(LIVE, 15000); const t1 = Date.now(); const hit = await P.click(SRV(3)); await inside(P).then(() => took('the same click once it answers again', Date.now() - t1), async e => expect(false, `${e.message} (${JSON.stringify([hit, await P.ev(`[document.querySelector('#netstate').textContent, G.COVER.on, G.ARRIVE && G.ARRIVE.on, document.querySelector('#acctbox').hidden, __t.at, G.NET.server, G.starts]`)])})`)); await sleep(800); expect(logged(a) === was + 1, `then in, once (${logged(a) - was})`); await P.close();
    },
    async no_server() { // no server at all when the page loads: Free roam at once, Play online says so
      L.mode = 'refuse'; const a = name(), P = await page(a), t0 = Date.now(); await P.click('#play'); await P.until('G.control', 8000, 'free roam').then(() => took('Free roam to control, no server', Date.now() - t0), e => expect(false, e.message)); await P.ev('G.toMenu()'); await sleep(200);
      await P.click('#mnav [data-go=online]'); await P.until(`/reach|answer|set up|try again/i.test(document.querySelector('#netstate').textContent)`, 25000, 'a message').then(ms => took('Play online to a message, no server', ms), e => expect(false, e.message)); L.mode = 'ok'; await P.close();
    },
    async dropped() { // the line is cut for two seconds with others in the room: back by itself, in place, nobody doubled, nobody left behind
      const [a, b, c] = [name(), name(), name()], [P, Q, R] = await Promise.all([page(a), page(b, '&at=60,40,0'), page(c, '&at=80,40,0')]); for (const [X, x] of [[P, a], [Q, b], [R, c]]) { await signUp(X, x); await inside(X); }
      await P.ev('G.walk(20, 0)'); await P.until('G.REMOTES.size === 2', 8000); await sleep(400); const t0 = Date.now(); L.mode = 'refuse'; L.cut(); await P.until('!G.NET.connected', 4000); await R.close(); await sleep(2000); L.mode = 'ok'; const t1 = Date.now();
      await P.until('G.NET.connected && G.NET.server', 60000, 'the room again').then(() => took('line back to in the room again', Date.now() - t1), e => expect(false, e.message)); await Q.until('G.NET.connected', 60000); await P.until('G.REMOTES.size === 1 && [...G.REMOTES.values()][0].ped', 6000, 'one other player').catch(() => { });
      const s = await P.ev(`({ n: G.REMOTES.size, players: G.NET.players.size, pos: [G.pos.x, G.pos.z], bodies: G.seen.filter(q => !q.p.removed).length, control: G.control, menu: !document.querySelector('#menu').hidden })`);
      expect(s.players === 1 && s.n === 1, `whoever left meanwhile is gone (${s.players} listed, ${s.n} drawn)`); expect(s.bodies === 1, `nobody drawn twice (${s.bodies})`); expect(s.control && !s.menu, 'still playing, not sent to the menu');
      const o = await Q.ev(`[...G.REMOTES.values()].map(r => [r.name, r.st.x, r.st.z])`); expect(o.length === 1 && o[0][0] === a && Math.hypot(o[0][1] - s.pos[0], o[0][2] - s.pos[1]) < 0.5, 'the other one sees them in the same place'); void t0; await P.close(); await Q.close();
    },
    async lost() { // the line stays down: given up in time, at the menu with the reason, then in again where they were
      const a = name(), P = await page(a, '&rejoin=9000'); await signUp(P, a); await inside(P); await P.ev('G.walk(44, 5)'); await sleep(300); L.mode = 'refuse'; L.cut(); await P.until(`!document.querySelector('#menu').hidden`, 120000, 'the menu').then(ms => { took('line lost for good to the menu, tried for 9 s', ms); expect(ms < 20000, 'given up in time'); }, e => expect(false, e.message));
      expect(/lost|connection/i.test(await shown(P)), 'says why'); L.mode = 'ok'; await P.until(LIVE, 20000).catch(() => { }); await P.click(SRV(1)); await inside(P).catch(e => expect(false, e.message)); const q = await P.ev('[G.pos.x, G.pos.z]'); expect(Math.hypot(q[0] - 49, q[1] - 45) < 1.5, `back where they were (${q.map(v => v.toFixed(1))})`); await P.close();
    },
    async leave_silent() { // to the menu while the server is not answering
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); L.mode = 'silent'; const t0 = Date.now(); await P.ev('void G.toMenu()'); await P.until(`!document.querySelector('#menu').hidden`, 15000).then(() => { took('Main menu, silent server', Date.now() - t0); expect(Date.now() - t0 < 1500, 'at the menu within 1.5 s'); }, e => expect(false, e.message)); L.mode = 'ok'; await P.close();
    },
    async leave_join() { // out and in again, same server
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await P.ev('G.walk(10, 9), G.rot = 2'); await sleep(200); const t0 = Date.now(); await menu(P); took('Main menu', Date.now() - t0); await list(P); await P.click(SRV(1)); await inside(P); const T = await at(P), q = await P.ev('[G.pos.x, G.pos.z, G.rot]'); took('and in again', T.control);
      expect(Math.hypot(q[0] - 15, q[1] - 49) < 1.5 && Math.abs(q[2] - 2) < 0.01, 'back where they were'); await P.close();
    },
    async seen() { // how the others see someone arrive: once, by name, in their own look, at the place they arrive at
      const a = name(), b = name(), P = await page(a, '&at=60,40,0'); await signUp(P, a); await inside(P); const Q = await page(b, '&at=64,46,0'); await Q.ev(`localStorage.setItem('pw-auto-online-profile', JSON.stringify({ name: '', skin: 'Male_Adult_18~a1100000032', names: {}, last: '' }))`); await again(Q); await Q.click('#bootgo'); await sleep(900); await P.ev('G.seen.length = 0'); await signUp(Q, b); await inside(Q); await P.until('G.seen.length', 6000, 'them'); await sleep(1500);
      const s = await P.ev(`G.seen.map(q => [q.x, q.z])`), r = await P.ev(`[...G.REMOTES.values()].map(r => [r.name, r.skin])`), q = await Q.ev('[G.pos.x, G.pos.z]'); expect(s.length === 1, `one body for them (${s.length})`); expect(Math.hypot(s[0][0] - q[0], s[0][1] - q[1]) < 1, `first seen where they stand (${s[0].map(v => v.toFixed(0))} against ${q.map(v => v.toFixed(0))})`); expect(r.length === 1 && r[0][0] === b && r[0][1] === 'Male_Adult_18~a1100000032', 'their name and look'); await P.close(); await Q.close();
    },
    async same_spot() { // two players who last stood in the same place
      const a = name(), b = name(), P = await page(a, '&at=30,30,0'), Q = await page(b, '&at=30,30,0'); await signUp(P, a); await inside(P); await signUp(Q, b); await inside(Q); await sleep(300); const p = await P.ev('[G.pos.x, G.pos.z]'), q = await Q.ev('[G.pos.x, G.pos.z]'), d = Math.hypot(p[0] - q[0], p[1] - q[1]); expect(d > 0.9 && d < 6, `beside each other, not inside each other (${d.toFixed(1)} m)`); await P.close(); await Q.close();
    },
    async far() { // the ground there takes three seconds to build: joining and building run side by side, under the cover
      const a = name(), P = await page(a, '&at=30,30,0&build=3000'); await signUp(P, a); await inside(P); await menu(P); await again(P); await P.click('#bootgo'); await sleep(900); await list(P); await sleep(500); await P.click(SRV(1)); await sleep(1000); expect(await covered(P), 'covered while it is built'); await inside(P); const T = await at(P); took('server click to control, 3 s of building', T.control); const A = await P.ev('(t => [t.built - t.at, t.placed - t.at])(G.ARRIVE.t)'); expect(A[1] < Math.max(A[0], T.joined) + 900, `not one after the other (joined ${T.joined}, built ${Math.round(A[0])}, placed ${Math.round(A[1])})`); await P.close();
    },
    async never_built() { // the ground there never comes: at the front gates instead, in time
      const a = name(), P = await page(a, '&at=30,30,0&build=999999&limit=3000'); await signUp(P, a); await P.until('G.control && G.NET.server', 14000, 'control').then(async () => { const q = await P.ev('[G.pos.x, G.pos.z]'); expect(Math.hypot(q[0] - 5, q[1] - 40) < 8, `at the front gates (${q.map(v => v.toFixed(0))})`); }, e => expect(false, e.message)); await P.close();
    },
    async sign_in() { // signing in from the server list, which starts the page again for the account's save: it still joins the server picked
      const a = name(), P = await page(a, '&cash=987654'); await signUp(P, a); await inside(P); await menu(P); await P.close(); const Q = await page(a + '_pc', '&cash=1500'); await list(Q); await Q.click(SRV(4)); await signIn(Q, a); await Q.until(`window.G && G.ready && G.save.money === 987654 && !document.querySelector('#boot').hidden`, 20000, 'the page to start again').then(() => Q.click('#bootgo'), e => expect(false, e.message));
      await inside(Q).then(async () => expect(await Q.ev(`G.NET.server === 'avalon' && G.NET.name === '${a}'`), 'on the server they picked, as themselves'), e => expect(false, 'joined the server they picked'));
      await again(Q); await Q.ev('G.NET.ready || new Promise(r => setTimeout(r, 1500))'); await Q.ev('G.CLOUD.push(true)'); const kept = await Q.ev('G.ACCOUNT.readSave().then(c => [G.save.money, JSON.parse(c.keys["pw-auto-online-v3"]).money])'); expect(kept.join() === '987654,987654', `the account's save on this computer and still in the account (${kept})`); await Q.close();
    },
    async link() { // a friend's link: ?join=asgard
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); await again(P, `${W.url}/?nk=local&join=asgard`); await P.click('#bootgo'); await inside(P).then(async () => expect(await P.ev(`G.NET.server === 'asgard'`), 'on the server in the link'), e => expect(false, 'joined the server in the link')); await P.close();
    },
    async full() { // a full server: the list says so and it can't be picked; one that fills up between the list and the click says so at the menu
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); const C = await crowd(S.port, 'asgard', 19); await list(P); await P.until(`/19\\/20/.test(document.querySelector('${SRV(3)}').textContent)`, 9000, 'the count').catch(e => expect(false, e.message));
      const D = await crowd(S.port, 'asgard', 1, 50), hit = await P.click(SRV(3)); if (!hit.off) { await P.until(`/full/i.test(document.querySelector('#netstate').textContent) && !G.COVER.on`, 9000, 'told it is full').then(ms => took('a server that just filled up, to being told', ms), e => expect(false, e.message)); expect(!(await P.ev('G.NET.server')), 'not in it'); }
      await P.until(`document.querySelector('${SRV(3)}').disabled && /20\\/20/.test(document.querySelector('${SRV(3)}').textContent)`, 9000, 'the list to say 20/20').catch(e => expect(false, e.message));
      D.leave(); await P.until(`!document.querySelector('${SRV(3)}').disabled`, 9000, 'room again').catch(e => expect(false, e.message)); await P.click(SRV(3)); await inside(P).then(() => 0, e => expect(false, 'in once there is room')); expect(await P.ev(`G.REMOTES.size`) === 19, 'with the 19 others'); C.leave(); await P.close();
    },
    async back_built() { // in the room, the ground still building: Back leaves it again
      const a = name(), P = await page(a, '&at=30,30,0&build=999999'); await signUp(P, a); await P.until(`G.starts.length === 1`, 9000, 'the room'); await sleep(1200); expect(await covered(P), 'covered while it builds'); await P.click('#cover button').catch(e => expect(false, 'a Back button'));
      await sleep(600); expect(!(await covered(P)) && await P.ev(`!document.querySelector('#menu').hidden && !G.NET.server && !G.control`), 'at the menu, on no server'); await sleep(600); expect(S.count(new RegExp(`- ${a} `)) === 1 || await P.ev(`!G.NET.server`), 'out of the room'); await P.close();
    },
    async clicks() { // the list is redrawn while the mouse is down on a server: the click still counts, and the keyboard's place is kept
      const a = name(), P = await page(a); await signUp(P, a); await inside(P); await menu(P); await list(P); await P.ev(`(document.querySelectorAll('#servers .srv')[2].focus(), window.__f = document.activeElement)`); await sleep(9000); expect(await P.ev('document.activeElement === window.__f && window.__f.isConnected'), 'the server under the keyboard stays there while the counts come in'); await P.close();
    },
  } }; };
  const names = Object.keys((await make('')).CASES), todo = Array.from({ length: +opt('times', 1) }, () => names.filter(k => !only || only.includes(k))).flat(), t00 = Date.now();
  if (has('list')) { console.log(names.join('\n')); B.quit(); process.exit(0); }
  const wide = +opt('at-once', 6), SLOW = ['lost', 'dropped', 'silent', 'back_out', 'clicks']; todo.sort((a, b) => SLOW.includes(b) - SLOW.includes(a)); // the ones that mostly wait start first
  console.log(`joining: ${todo.length} cases, ${LAT} ms each way to the server, ${wide} at once`);
  const one = async k => { const C = await make(k), { now } = C, t0 = Date.now();
    try { await C.CASES[k](); } catch (e) { now.bad = true; now.checks.push([false, 'stopped: ' + String(e.message || e).slice(0, 240)]); } now.s = +((Date.now() - t0) / 1000).toFixed(1);
    for (const P of C.mine) { for (const e of P.errors) if (!/firebase/i.test(e)) { now.checks.push([false, 'page error: ' + e.slice(0, 260)]); now.bad = true; } P.close().catch(() => { }); }
    rows.push(now); bad += now.bad; const out = [`${now.bad ? 'FAIL' : 'ok  '} ${k} (${now.s} s)`]; for (const [w, ms] of now.times) out.push(`       ${String(ms).padStart(6)} ms  ${w}`); for (const [ok, w] of now.checks) if (!ok || has('all')) out.push(`       ${ok ? 'yes' : 'NO '} ${w}`);
    if (now.bad && has('log')) for (const P of C.mine) out.push(...P.console.slice(-10).map(l => '         | ' + l)); console.log(out.join('\n')); C.L.stop(); C.W.stop(); C.S.stop(); servers.delete(C.S); };
  await Promise.all(Array.from({ length: Math.min(wide, todo.length) }, async () => { while (todo.length) await one(todo.shift()); }));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify({ lat: LAT, rows }, null, 1)); console.log(`${bad ? `${bad} of ${rows.length} did not hold` : `all ${rows.length} hold`} (${((Date.now() - t00) / 1000).toFixed(0)} s)`); clearTimeout(kill); B.quit(); setTimeout(() => process.exit(bad ? 1 : 0), 300);
}
await run();
