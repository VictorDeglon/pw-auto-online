// Who somebody is. Every half kilometre of the county has its own few dozen people, always the same ones: a name, work, a temper, something going on in their life, and what they think of you. You meet them again where you met them.
//   const F = createFolk({ save, clock: () => seconds, day: () => a number per game day })
//   F.ask(x, z, has(avatar)) -> an avatar to dress the next passer-by as somebody you have met here, or null       F.bind(p, zone) -> p.mind       F.gone(p)  left      F.dead(p)      F.keep()  into the save (only those you talked to)
//   mind: { id, sex, name, job, temper, thread, like -100..100, met (times talked), beat 0..3, knows (you know their name), hurt, saw, avatar }
import { NAMES, JOBS, BY_LOOK, BY_PLACE, THREADS, CAMPUS } from './words.js';
export const CELL = 500, EACH = 16; // people of each sex in a cell
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }, seq = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const from = (L, r) => L[Math.floor(r() * L.length)], TEMPER = { normal: ['warm', 'warm', 'shy', 'gruff'], coward: ['shy', 'shy', 'warm'], tough: ['gruff', 'gruff', 'warm'], karen: ['fussy'], cop: ['gruff', 'warm'] };
// the person number i of a cell, from nothing but the number
export function person(id, sex, kind, look = '', personality = 'normal', campus = false) {
  const r = seq(hash(id)), name = from(NAMES[sex] || NAMES.m, r), dress = Object.keys(BY_LOOK).find(k => look.startsWith(k)), fits = THREADS.filter(t => !t.kinds || t.kinds.includes(kind)), th = from(fits, r), job = campus ? from(Object.keys(CAMPUS.jobs), r) : dress ? from(BY_LOOK[dress], r) : from(BY_PLACE[kind] || BY_PLACE.suburb, r), t = r();
  return { id, sex, name, job: campus || JOBS[job] ? job : 'shop', campus, temper: (TEMPER[personality] || TEMPER.normal)[Math.floor(t * (TEMPER[personality] || TEMPER.normal).length)], thread: th.id, like: 0, met: 0, beat: 0, knows: false, hurt: null, saw: null, avatar: null, day: 0, said: {} };
}
export function createFolk({ save = {}, clock = () => 0, day = () => 0 }) {
  const all = new Map(), out = new Set(), cells = new Map(); let n = 0; // all: everybody who has shown themselves; out: who is about right now
  const KEEP = ['id', 'sex', 'name', 'job', 'campus', 'temper', 'thread', 'like', 'met', 'beat', 'knows', 'avatar', 'day', 'gone'], cellOf = (x, z) => Math.floor(x / CELL) + '_' + Math.floor(z / CELL), put = m => { all.set(m.id, m); const c = m.id.split(':')[0]; let L = cells.get(c); if (!L) cells.set(c, L = []); if (!L.includes(m)) L.push(m); };
  for (const a of Array.isArray(save.folk) ? save.folk : []) if (Array.isArray(a) && typeof a[0] === 'string') { const m = { hurt: null, saw: null, said: {} }; KEEP.forEach((k, i) => { m[k] = a[i]; }); m.like = +m.like || 0; m.met = +m.met || 0; m.beat = +m.beat || 0; put(m); }
  const F = {
    all, out,
    // now and then the next one to come along is somebody who was here before
    ask(x, z, has) { const L = cells.get(cellOf(x, z)); if (!L) return null; const C = L.filter(m => !out.has(m.id) && m.avatar && !(m.gone && m.gone >= day()) && has(m.avatar)); if (!C.length || Math.random() > 0.3 + C.filter(m => m.met).length * 0.08) return null; C.sort((a, b) => b.met - a.met); const m = C[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * C.length)]; F.next = m; return m.avatar; },
    bind(p, kind = 'suburb') {
      if (p.mind) return p.mind; const r = p.rig || {}, av = r.avatar || '', sex = r.sex === 'f' ? 'f' : 'm'; let m = F.next && F.next.avatar === av && !out.has(F.next.id) ? F.next : null; F.next = null;
      if (!m) { const c = cellOf(p.pos.x, p.pos.z), at = Math.floor(Math.random() * EACH); for (let i = 0; i < EACH && !m; i++) { const id = `${c}:${sex}${(at + i) % EACH}${p.campus ? 'c' : ''}`; if (!all.has(id)) m = person(id, sex, kind, av, p.personality, !!p.campus); } if (!m) m = person(`${c}:${sex}x${n++}`, sex, kind, av, p.personality, !!p.campus); m.avatar = av; put(m); }
      if (all.size > 600) for (const [id, q] of all) { if (all.size < 500) break; if (!q.met && !out.has(id)) { all.delete(id); const L = cells.get(id.split(':')[0]); if (L) L.splice(L.indexOf(q), 1); } } // strangers are forgotten first
      out.add(m.id); m.hurt = null; return p.mind = m;
    },
    gone(p) { if (p.mind) { out.delete(p.mind.id); p.mind.saw = null; } },
    dead(p) { if (p.mind) { p.mind.gone = day() + 7; p.mind.met = 0; p.mind.knows = false; } }, // not seen again for a week, and then it is somebody new
    keep() { save.folk = [...all.values()].filter(m => m.met > 0 || Math.abs(m.like) > 20).sort((a, b) => b.day - a.day).slice(0, 60).map(m => KEEP.map(k => m[k])); return save.folk; },
  };
  return F;
}
