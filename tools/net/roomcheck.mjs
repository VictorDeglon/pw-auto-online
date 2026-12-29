// What one player sends can't hurt the others: the room (server/nakama, in a stand-in for Nakama) stays open whatever
// arrives and whatever the database does, and the game bounds what other players' events ask of it (src/online/world.js).
// Nakama closes a room for everyone in it when an error gets out of its match functions. A second.   node tools/net/roomcheck.mjs
import vm from 'node:vm'; import { readFileSync } from 'node:fs'; import assert from 'node:assert/strict';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const store = new Map(); let down = false; const db = f => (...a) => { if (down) throw Error('the database is restarting'); return f(...a); };
const nk = { binaryToString: d => d, storageRead: db(r => r.map(q => store.get(q.userId + q.key)).filter(Boolean)), storageWrite: db(w => { for (const o of w) store.set(o.userId + o.key, { value: JSON.parse(JSON.stringify(o.value)), version: '1' }); }),
  leaderboardRecordWrite: db(() => ({ score: 1, rank: 1 })), leaderboardRecordsList: db(() => ({ records: [] })), localcachePut() { }, localcacheDelete() { }, localcacheGet: () => 1, accountGetId: u => ({ email: u + '@players.pw-auto-online.invalid', user: { username: u } }) };
const logger = { info() { }, warn() { }, error() { }, debug() { } };
const M = vm.createContext({ console }); vm.runInContext(['names', 'roads', 'traffic', 'peds', 'index'].map(f => read(`server/nakama/${f}.js`)).join('\n'), M);
const OP = vm.runInContext('OP', M);
let sent = [], kicked = []; const dispatcher = { broadcastMessage: (op, data, to) => sent.push({ op, d: JSON.parse(data), to: to && to.map(p => p.userId) }), matchKick: p => kicked.push(...p.map(x => x.userId)) };
const who = u => ({ userId: u, sessionId: 's-' + u, username: u }), say = (u, op, d) => ({ sender: who(u), opCode: op, data: typeof d === 'string' ? d : JSON.stringify(d) });
const join = (s, u, p = '{"x":0,"z":0}') => { assert.ok(M.matchJoinAttempt({}, logger, nk, dispatcher, 0, s, who(u), { p }).accept); M.matchJoin({}, logger, nk, dispatcher, 0, s, [who(u)]); };
const room = () => { down = false; sent = []; kicked = []; const s = M.matchInit({}, logger, nk, { sid: 'silverwood' }).state; join(s, 'alice'); join(s, 'bobby'); sent = []; return s; };
const tick = (s, ...m) => { const r = M.matchLoop({}, logger, nk, dispatcher, 1, s, m); assert.ok(r && r.state, 'the room is still open'); return s; };
const relayed = () => sent.filter(m => m.op === OP.EVENT_OUT).map(m => m.d), sniper = { v: 'bobby', w: 'sniper rifle', d: 400 };

const T = {
  'every message, with every kind of nonsense in it'() { for (const [name, op] of Object.entries(OP)) for (const d of ['null', '5', '"x"', '[]', '{}', 'not json', '{"p":null}', '{"p":{"x":1e999,"z":0}}', '{"m":{"toString":1,"valueOf":1}}', '{"g":{"toString":1,"valueOf":1},"v":{"toString":1,"valueOf":1},"k":{"toString":1,"valueOf":1},"id":{"toString":1,"valueOf":1},"e":{"toString":1,"valueOf":1},"i":-1}']) { try { tick(room(), say('alice', op, d)); } catch (e) { throw Error(`${name} ${d}: ${e.message}`); } } },
  'and the next message still counts'() { const s = tick(room(), say('alice', OP.STATE, 'null'), say('alice', OP.STATE, { p: { x: 3, z: 4 } })); assert.equal(s.players.alice.p.x, 3); },
  'the database fails: during a kill, a goodbye, an arrival'() {
    const s = room(); down = true; tick(s, say('alice', OP.HIT, sniper), say('bobby', OP.CHAT, { m: 'hello' })); assert.ok(s.players.bobby.dead); assert.ok(sent.some(m => m.op === OP.CHAT_OUT));
    const t = room(); tick(t, say('alice', OP.HIT, { ...sniper, d: 20 })); down = true; M.matchLeave({}, logger, nk, dispatcher, 1, t, [who('bobby')]); assert.ok(!t.players.bobby); assert.ok(sent.some(m => m.op === OP.LEAVE));
    down = false; assert.ok(M.matchJoinAttempt({}, logger, nk, dispatcher, 0, t, who('carol'), {}).accept); down = true; M.matchJoin({}, logger, nk, dispatcher, 0, t, [who('carol')]); assert.deepEqual(kicked, ['carol']); assert.ok(t.players.alice && !t.players.carol); down = false; tick(t);
  },
  'a kill still pays when all is well'() { const s = tick(room(), say('alice', OP.HIT, sniper)); assert.equal(s.players.alice.sk, 1); assert.ok(sent.some(m => m.op === OP.FEED_OUT && m.d.k === 'kill')); },
  'events: passed on as the game sends them, nothing else, nothing huge'() {
    tick(room(), say('alice', OP.EVENT, { k: 'boom', x: 10.5, y: 2, z: -4, R: 8 })); const { t, ...ev } = relayed()[0]; assert.deepEqual(ev, { k: 'boom', x: 10.5, y: 2, z: -4, R: 8, u: 'alice' });
    tick(room(), say('alice', OP.EVENT, { k: 'cd', id: 'c12', d: 40, to: 'bobby', b: 1 })); assert.deepEqual([relayed()[0].id, relayed()[0].to, relayed()[0].b, relayed()[0].d], ['c12', 'bobby', 1, 40]);
    tick(room(), say('alice', OP.EVENT, { k: 'boom', x: 0, z: 0, R: 1e5, junk: 'x'.repeat(5000) })); assert.equal(relayed()[0].R, 20); assert.equal(relayed()[0].junk, undefined);
    for (const x of [1e300, '5', null]) for (const k of ['boom', 'nuke']) { tick(room(), say('alice', OP.EVENT, { k, x, z: 0 })); assert.equal(relayed().length, 0, `${k} at ${x}`); }
  },
  'nobody stands outside the world'() { const s = tick(room(), say('alice', OP.STATE, { p: { x: 1e300, z: 0 } })); assert.equal(s.players.alice.p.x, 0); const j = room(); join(j, 'carol', '{"x":1e300,"z":"7"}'); assert.equal(j.players.carol.p.x, 0); },
  'the game itself, on an older server: blasts bounded, far ones ignored'() {
    const src = read('src/online/world.js'), got = [], H = { boom: (...a) => got.push(a), nuke: (...a) => got.push(a) }, from = src.indexOf('// ---------------------------------------------------------------- events from everyone');
    const onEvent = new Function('H', 'NET', src.slice(from).replace(/^export /gm, '') + '\nreturn onEvent;')(H, { uid: 'me' });
    onEvent({ k: 'boom', x: 1, y: 2, z: 3, R: 8 }); onEvent({ k: 'boom', x: 1, z: 3, R: 1e5 }); onEvent({ k: 'boom', x: 1, z: 3 }); onEvent({ k: 'nuke', x: 9, z: 9 }); assert.deepEqual(got, [[1, 2, 3, 8], [1, 0, 3, 20], [1, 0, 3, 7], [9, 9]]);
    got.length = 0; for (const x of [1e300, Infinity, '5', undefined]) for (const k of ['boom', 'nuke']) { onEvent({ k, x, z: 0 }); onEvent({ k, x: 0, z: x }); } assert.equal(got.length, 0);
  },
};
let bad = 0; for (const [n, f] of Object.entries(T)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('BAD  ' + n + '\n     ' + String(e.message).split('\n').slice(0, 5).join('\n     ')); } }
console.log(bad ? `${bad} of ${Object.keys(T).length} do not hold` : `all ${Object.keys(T).length} hold`); process.exit(bad ? 1 : 0);
