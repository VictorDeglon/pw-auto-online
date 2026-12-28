// He walks straight ahead as the game's own driver plays him, for compare.py:   node tools/humans/anim/play.mjs OUT.bin tools/humans/anim/walk.mjs [seconds]
export default async function (H, a) {
  const { humans } = H, r = await H.person('Hero_Marco', { quick: true }), h = r.hero; r.gun.visible = false; let yaw = 0;
  const step = dt => { const o = h.walk(dt, { ax: 0, az: 1, run: false, clear: false, yaw, dt0: dt }); yaw = o.yaw; r.g.position.x += o.x * dt; r.g.position.z += o.z * dt; r.g.rotation.y = yaw; r.body.rotation.set(h.lean, 0, h.bank); h.live(dt, { still: false, speed: o.speed, cam: 0, calm: false }); humans.animHuman(r, o.speed, dt, null); humans.tickCoats(dt); };
  H.mark('walk'); H.film(+a[0] || 7, step);
}
