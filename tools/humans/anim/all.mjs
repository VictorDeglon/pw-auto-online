// Every movement and gesture he has, one after another, with the jacket's physics running:   node tools/humans/anim/play.mjs OUT.bin tools/humans/anim/all.mjs [gun] [name ...]   then clash.py says what goes through what
export default async function (H, only) {
  const { humans } = H, armed = only[0] === 'gun'; if (armed) only = only.slice(1); const r = await H.person('Hero_Marco', { quick: true }), h = r.hero, F = r.proto.pack.facts, names = Object.keys(F).filter(k => !only.length || only.includes(k)), dt = 1 / 60; H.still = true; r.gun.visible = armed; let i = 0;
  const step = () => { humans.animHuman(r, 0, dt, null); humans.tickCoats(dt); if (i++ % 4 === 0) H.keep(); };
  for (const k of names) { humans.stopOnce(r); h.stop && h.stop(); r.hero.calm && r.hero.calm(); for (let n = 0; n < 50; n++) { humans.animHuman(r, 0, dt, null); humans.tickCoats(dt); } H.mark(k); i = 0;
    if (r.proto.pack.layers.has(k)) h.do(k, { over: true }); else humans.playOnce(r, k, { hold: true, fade: .12 }); for (let n = 0; n < F[k].s * 60; n++) step(); }
}
