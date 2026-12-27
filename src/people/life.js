// What keeps a person from looking stuffed: blinks, eyes that jump from point to point with the lids following, breath, small shifts of the head, a mood, and a mouth that follows words.
//   const L = live(root, { seed, animated });  each frame, after the skeleton's own animation: L.update(dt)
//   L.look(worldPoint | null)   L.mood('smile', 0.4)   L.say('Morning. Nice car.')  -> seconds it takes
// Works on the shapes of tools/humans/people/game.py (blink_l, jaw, oo ...); a person without them still breathes and looks about. animated: something else sets the bones each frame.
import * as THREE from 'three';
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), sat = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
// letters to mouth shapes: no dictionary, but the lips meet on m, b and p, the teeth on f and v, and vowels open; that is what people read
const SAY = { a: { jaw: 0.46, ee: 0.15 }, e: { jaw: 0.24, ee: 0.55 }, i: { jaw: 0.17, ee: 0.6 }, y: { jaw: 0.15, ee: 0.5 }, o: { jaw: 0.34, oo: 0.55 }, u: { jaw: 0.2, oo: 0.75 }, w: { jaw: 0.1, oo: 0.85 }, q: { jaw: 0.1, oo: 0.7 }, r: { jaw: 0.14, oo: 0.3 }, m: { press: 0.8 }, b: { press: 0.7 }, p: { press: 0.8 }, f: { ff: 0.8, jaw: 0.05 }, v: { ff: 0.7, jaw: 0.05 }, l: { jaw: 0.22, ee: 0.2 }, h: { jaw: 0.2 }, j: { jaw: 0.1, oo: 0.35 } }, REST = {}, ELSE = { jaw: 0.11, ee: 0.22 };
export function live(root, { seed = 1, animated = false } = {}) {
  let s = seed * 7919 % 2147483647 || 1; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, faces = [], bone = n => root.getObjectByName(n), B = { head: bone('Bip01_Head'), neck: bone('Bip01_Neck'), chest: bone('Bip01_Spine2'), l: bone('EyeL'), r: bone('EyeR'), cl: bone('Bip01_L_Clavicle'), cr: bone('Bip01_R_Clavicle') };
  root.traverse(o => { if (o.isMesh && o.morphTargetDictionary) faces.push(o); });
  const now = {}, want = {}, last = new Map(), q = new THREE.Quaternion(), p = new THREE.Vector3(), h = new THREE.Vector3();
  let t = rnd() * 9, blinkAt = 1 + rnd() * 3, blink = 1, twice = false, jumpAt = 0, gy = 0, gp = 0, ey = 0, ep = 0, hy = 0, hp = 0, target = null, words = null, spoken = 0, moods = {}, nod = 0;
  const set = (n, v) => { for (const f of faces) { const i = f.morphTargetDictionary[n]; if (i !== undefined) f.morphTargetInfluences[i] = v; } };
  // turns a bone a little on top of its pose; if nobody else moves it, last frame's little turn comes off first
  const nudge = (b, x, y) => { if (!b) return; const k = last.get(b); if (k && !animated) b.quaternion.multiply(k.invert()); const d = (k || new THREE.Quaternion()).setFromAxisAngle(Y, y).multiply(q.setFromAxisAngle(X, x)); b.quaternion.multiply(d); last.set(b, d); };
  const startBlink = () => { blink = 0; twice = rnd() < 0.14; };
  return {
    look(v) { target = v; }, mood(n, v = 1) { moods[n] = v; }, calm() { moods = {}; }, blink: startBlink, shapes: now,
    say(text) { words = text.toLowerCase(); spoken = 0; return words.length / 13.5 + 0.3; },
    update(dt) {
      dt = Math.min(dt, 0.1); t += dt;
      // where to look: a few degrees at a time, held for a moment; the eyes jump, the head comes after
      if (B.head && target) { B.head.getWorldPosition(h); p.copy(target).sub(h); B.head.parent.getWorldQuaternion(q).invert(); p.applyQuaternion(q); gy = sat(Math.atan2(p.x, p.z), -1, 1); gp = sat(Math.atan2(-p.y, Math.hypot(p.x, p.z)), -0.5, 0.6); }
      if (t > jumpAt) { const far = !target && rnd() < 0.3; jumpAt = t + (far ? 0.6 : 0.25) + rnd() * (target ? 0.9 : 2.2); if (!target) { gy = (rnd() - 0.5) * (far ? 0.7 : 0.2); gp = (rnd() - 0.45) * (far ? 0.22 : 0.08); } ey = (rnd() - 0.5) * 0.045; ep = (rnd() - 0.5) * 0.03; if (far && rnd() < 0.6) startBlink(); }
      const kh = 1 - Math.exp(-dt * 3.2); hy += (gy * 0.55 - hy) * kh; hp += (gp * 0.45 - hp) * kh; const vy = sat(gy - hy + ey, -0.55, 0.55), vp = sat(gp - hp + ep, -0.4, 0.45), ke = 1 - Math.exp(-dt * 45); now.y = (now.y || 0) + (vy - (now.y || 0)) * ke; now.p = (now.p || 0) + (vp - (now.p || 0)) * ke;
      nudge(B.l, now.p, now.y); nudge(B.r, now.p, now.y);
      // breath: in a little faster than out; chest and shoulders rise, the head stays level
      const br = (t * (words ? 0.36 : 0.24)) % 1, breath = br < 0.42 ? ease(br / 0.42) : 1 - ease((br - 0.42) / 0.58), sway = Math.sin(t * 0.53) * 0.006 + Math.sin(t * 0.31 + 2) * 0.008; nod += ((words ? Math.sin(t * 5.1) * 0.016 + Math.sin(t * 2.3) * 0.02 : 0) - nod) * kh * 2;
      nudge(B.chest, -0.012 * breath, 0); if (B.cl) nudge(B.cl, -0.010 * breath, 0); if (B.cr) nudge(B.cr, -0.010 * breath, 0); nudge(B.neck, hp * 0.4 + 0.006 * breath, hy * 0.4 + sway * 0.5); nudge(B.head, hp * 0.6 + 0.006 * breath + nod + sway * 0.4, hy * 0.6 + sway);
      if (!faces.length) return;
      // a blink: shut in 70 ms, open in 150, the lower lid hardly; every few seconds, never on a beat
      if (t > blinkAt) { startBlink(); blinkAt = t + 1.8 - Math.log(1 - rnd() * 0.97) * 3.6; } let shut = 0;
      if (blink < 1) { blink += dt / 0.24; const b = blink * 0.24; shut = b < 0.07 ? ease(b / 0.07) : b < 0.09 ? 1 : 1 - ease(sat((b - 0.09) / 0.15)); if (blink >= 1 && twice) { twice = false; blink = 0; } }
      // words
      for (const k of ['jaw', 'ee', 'oo', 'press', 'ff']) want[k] = 0; let talk = 0;
      if (words) { spoken += dt * 13.5; const i = Math.floor(spoken), c = words[i]; if (i >= words.length) words = null; else { talk = 1; const m = /[a-z]/.test(c) ? SAY[c] || ELSE : REST, m2 = SAY[words[i + 1]] || REST, f = spoken - i; for (const k of ['jaw', 'ee', 'oo', 'press', 'ff']) want[k] = (m[k] || 0) * (1 - f * 0.4) + (m2[k] || 0) * f * 0.4; want.press *= 1; } }
      for (const k of ['smile', 'frown', 'brow_up', 'brow_down', 'squint', 'wide', 'sneer']) want[k] = moods[k] || 0; want.brow_up += talk * (0.10 + 0.14 * sat(Math.sin(t * 1.9) * Math.sin(t * 0.7 + 1) * 2)); want.smile += 0.03 * Math.sin(t * 0.37); want.smile = Math.max(0, want.smile * (1 - 0.35 * talk));
      for (const k in want) { const fast = k === 'press' || k === 'ff' ? 30 : k === 'jaw' || k === 'ee' || k === 'oo' ? 20 : 5; now[k] = (now[k] || 0) + (want[k] - (now[k] || 0)) * (1 - Math.exp(-dt * fast)); set(k, now[k]); }
      const down = sat(now.p * 2.4); set('down', down * (1 - shut)); set('blink_l', shut); set('blink_r', shut * 0.97);
    }
  };
}
