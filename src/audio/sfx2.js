// Procedural sound effects, second generation. Everything is synthesized (noise, oscillators, filters), nothing loaded.
// Distance matters: far sounds are quieter, duller (low-passed) and late (343 m/s), and every gunshot and explosion has
// an outdoor slap-back off the buildings.
//   const S = createSfx2(AC, master)
//   S.gun(id, vol, dist, suppressed)  S.clip(name, vol, dist, in)  S.boom(R, vol, dist)  S.ricochet(v)  S.glass(v)  S.crunch(v)  S.step(surface, v)  S.ui(kind)
//   S.engine(speed, throttle, on, real?)  S.screech(amount)  S.wind(amount)    (call the last three every frame)
import { createGunBank } from './guns.js';
export function createSfx2(AC, master, motor = master, nature = master) { // three ways out, each with its own volume in Settings
  const SR = AC.sampleRate, nb = AC.createBuffer(1, SR * 2, SR), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const brown = AC.createBuffer(1, SR * 2, SR), bd = brown.getChannelData(0); { let l = 0; for (let i = 0; i < bd.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = l * 3.5; } }
  const out = AC.createGain(); out.gain.value = 1; out.connect(master);
  // outdoor reflections: a short, bright, sparse impulse (slap-back off walls) rather than a hall
  const verb = AC.createConvolver(); { const L = Math.round(SR * 1.4), b = AC.createBuffer(2, L, SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < 7; k++) { const at = Math.round(SR * (0.06 + Math.random() * 0.35)), a = 0.5 * Math.pow(0.7, k); for (let i = 0; i < 300 && at + i < L; i++) d[at + i] += (Math.random() * 2 - 1) * a * (1 - i / 300); } for (let i = 0; i < L; i++) d[i] += (Math.random() * 2 - 1) * 0.08 * Math.pow(1 - i / L, 4); } verb.buffer = b; }
  const verbIn = AC.createGain(); verbIn.gain.value = 0.35; const verbLp = AC.createBiquadFilter(); verbLp.type = 'lowpass'; verbLp.frequency.value = 3500; verbIn.connect(verbLp).connect(verb).connect(out);
  const now = () => AC.currentTime;
  let booms = []; // when the last few booms started
  // a voice chain for one sound: distance low-pass + gain, then dry out and a verb send
  function chain(vol, dist = 0, wet = 0.4) {
    const g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(500, 18000 / (1 + dist / 60)); g.gain.value = vol / (1 + dist / 45);
    f.connect(g); g.connect(out); const s = AC.createGain(); s.gain.value = wet * Math.min(1.6, 0.6 + dist / 120); g.connect(s).connect(verbIn); return f;
  }
  function noise(dst, t, dur, type, freq, q, gain, attack = 0.001, buf = nb) {
    const s = AC.createBufferSource(); s.buffer = buf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dst); s.start(t, Math.random()); s.stop(t + dur + 0.05); return f;
  }
  function tone(dst, t, dur, type, f0, f1, gain) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + 0.05);
  }
  const BANK = createGunBank(AC); // gunshots and the sounds of handling guns, rendered once and played like recordings
  function play(buf, dst, t, gain = 1, rate = 1) { const b = AC.createBufferSource(), g = AC.createGain(); b.buffer = buf; b.playbackRate.value = rate; g.gain.value = gain; b.connect(g).connect(dst); b.start(t); return b; }
  const LAUNCH = { rocket: 'launch', rpg: 'launch', gl: 'thunk', grenade: 'throw', sticky: 'throw', airstrike: 'throw' };
  const api = {
    gun(id, vol = 1, dist = 0, quiet = false, at = 0) { // at: this much later (an automatic's rounds, spaced as they leave it and not as the frames fall). Near: the whole report. Far: it arrives late, dull and low, mostly its echo
      const t = now() + dist / 343 + at, k = LAUNCH[id];
      if (k) { const d = chain(vol, dist, 0.45);
        if (k === 'launch') { noise(d, t, 0.03, 'highpass', 2500, 0.6, 0.8); noise(d, t, 1.1, 'bandpass', 620, 0.5, 0.8, 0.01); noise(d, t, 0.35, 'lowpass', 260, 0.8, 1.3, 0.002, brown); noise(d, t + 0.05, 1.4, 'highpass', 1800, 0.5, 0.14, 0.12); }
        else if (k === 'thunk') { play(BANK.clip('tube'), d, t, 0.7, 1.3); noise(d, t, 0.09, 'lowpass', 420, 0.8, 1.4, 0.001, brown); noise(d, t, 0.05, 'bandpass', 1100, 0.8, 0.5); }
        else noise(d, t, 0.16, 'bandpass', 950, 0.7, 0.16, 0.05);
        return; }
      const shut = api.place === 'inside' || api.place === 'room', by = dist < 13, d = chain(vol * (quiet ? 0.55 : 0.95) * (shut && !by ? 0.42 : 1), quiet ? dist * 2.2 : dist * 0.8, shut ? 0.03 : quiet ? 0.1 : 0.22), b = BANK.shot(id, quiet), r = 0.965 + Math.random() * 0.07, P = shut && !by ? null : dist < 60 ? api.place : null; let out = d;
      if (shut && !by) { const m = AC.createBiquadFilter(); m.type = 'lowpass'; m.frequency.value = 620; m.Q.value = 0.5; m.connect(d); out = m; } // you're indoors and it's out there: through the walls comes the thump of it
      if (P && api.ears) { const m = AC.createBiquadFilter(), g = AC.createGain(); m.type = 'lowpass'; m.frequency.value = 1500; m.Q.value = 0.4; g.gain.value = 0.62; m.connect(g).connect(d); out = m; } // ear defenders: the top comes off it
      if (P === 'inside') { // a shop, a hall, a room at home: no hills to roll off, so the open air's tail is cut short, and the walls and the ceiling answer within a few hundredths, sooner in a small one
        const e = AC.createGain(), k = Math.min(2.2, Math.max(0.7, (api.high || 3) / 3)); e.gain.setValueAtTime(1, t); e.gain.setValueAtTime(1, t + 0.05); e.gain.exponentialRampToValueAtTime(0.012, t + 0.3 * k); e.connect(out); play(b, e, t, 1, r); const dull = quiet ? 0.5 : 1;
        for (const [at, g, f] of [[0.007, 0.5, 5200], [0.013, 0.44, 4300], [0.022, 0.36, 3500], [0.034, 0.27, 2800], [0.055, 0.18, 2100], [0.09, 0.1, 1500]]) { const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.Q.value = 0.5; l.connect(e); play(b, l, t + at * k * (0.92 + Math.random() * 0.16), g * dull, r * 0.995); } if (id === 'shotgun' || id === 'sniper') play(BANK.clip('rack'), d, t + (id === 'sniper' ? 0.42 : 0.34), 0.3); return; } // (the pump or the bolt worked after it, which the cut took with the tail)
      play(b, out, t, 1, r); if (!P) return; // where it is fired answers: block walls at once, from all sides; a valley late, from far off, twice
      const back = (at, gain, freq, q = 0.5) => { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q; f.connect(out); play(b, f, t + at, gain * (quiet ? 0.5 : 1), r * 0.995); };
      if (P === 'room') for (const [at, g, f] of [[0.011, 0.6, 3800], [0.019, 0.5, 3000], [0.031, 0.42, 2500], [0.047, 0.34, 2000], [0.083, 0.24, 1500], [0.14, 0.15, 1000]]) back(at * (0.92 + Math.random() * 0.16), g, f); else for (const [at, g, f] of [[0.16, 0.12, 1700], [0.62, 0.17, 620], [1.18, 0.09, 420]]) back(at * (0.94 + Math.random() * 0.12), g, f);
    },
    // handling and impacts: dry magout magin rack shell draw tube brass hull dirt stone metal flesh ric snap spin mark
    clip(name, vol = 1, dist = 0, at = 0, rate = 1) { play(BANK.clip(name), chain(vol, dist, 0.12), now() + dist / 343 + at, 1, (0.94 + Math.random() * 0.12) * rate); },
    place: null, ears: false, high: 3, // where you are: 'room' and 'valley' at the ranges (src/guns/range.js), 'inside' any other room, high: its ceiling in metres, null out of doors; and whether your ears are covered
    warmGun(id, quiet) { for (let i = 0; i < 3; i++) setTimeout(() => BANK.warm(id, quiet), 60 + i * 130); }, // before the first shot, a take at a time
    boom(R = 7, vol = 1, dist = 0) { // booms on top of each other share the loudness instead of stacking into a clip
      const T = now(); booms = booms.filter(b => T - b < 0.4); booms.push(T); const pile = 1 / Math.sqrt(booms.length);
      const t = T + dist / 343, d = chain(vol * (0.7 + R / 20) * 0.6 * pile, dist, 0.8), big = R >= 8;
      noise(d, t, 0.03, 'highpass', 3000, 0.6, 1);                                   // the crack of the blast front
      noise(d, t, big ? 2.4 : 1.6, 'lowpass', 260, 0.7, 1.2, 0.004, brown);           // the body
      noise(d, t, 0.8, 'bandpass', 900, 0.5, 0.5);
      tone(d, t, big ? 1.6 : 1.1, 'sine', 70, 24, 1);                                  // sub drop
      for (let i = 0; i < (big ? 14 : 8); i++) { const at = t + 0.35 + Math.random() * 1.6; noise(d, at, 0.05 + Math.random() * 0.08, 'bandpass', 1500 + Math.random() * 3000, 4, 0.08 + Math.random() * 0.12); } // debris coming down
      noise(d, t + 0.9 + dist / 900, 2.6, 'lowpass', 160, 0.7, 0.35, 0.3, brown);    // rolling back off the hills
    },
    ricochet(v = 1) { play(BANK.clip('ric'), chain(v * 0.5, 0, 0.4), now(), 1, 0.85 + Math.random() * 0.4); },
    glass(v = 1) { const t = now(), d = chain(v, 0, 0.4); noise(d, t, 0.45, 'highpass', 6000, 0.7, 0.5); for (let i = 0; i < 9; i++) tone(d, t + Math.random() * 0.25, 0.12 + Math.random() * 0.2, 'sine', 3000 + Math.random() * 5000, 0, 0.05 + Math.random() * 0.05); },
    crunch(v = 1) { // metal on metal: low body, resonant sweeps, clanks; glass if it was hard
      const t = now(), d = chain(v, 0, 0.35);
      noise(d, t, 0.5, 'lowpass', 500, 0.8, 0.9, 0.003, brown);
      for (let i = 0; i < 3; i++) { const f = noise(d, t + i * 0.03, 0.3, 'bandpass', 600 + Math.random() * 900, 9, 0.35); f.frequency.exponentialRampToValueAtTime(250 + Math.random() * 200, t + 0.3); }
      for (let i = 0; i < 4; i++) tone(d, t + 0.05 + Math.random() * 0.25, 0.18, 'square', 180 + Math.random() * 300, 90, 0.08);
      if (v > 0.7) api.glass(v * 0.7);
    },
    step(surface = 'asphalt', v = 1) {
      const t = now(), d = chain(v * 0.35, 0, 0.1);
      if (surface === 'grass') { noise(d, t, 0.09, 'lowpass', 900, 0.7, 0.5, 0.01); noise(d, t, 0.06, 'highpass', 4000, 0.6, 0.12, 0.01); }
      else if (surface === 'dirt') noise(d, t, 0.1, 'bandpass', 700, 0.8, 0.6, 0.005);
      else { noise(d, t, 0.05, 'bandpass', 1800 + Math.random() * 600, 1.2, 0.5); tone(d, t, 0.05, 'sine', 120, 60, 0.25); }
    },
    ui(kind = 'tick') { const t = now(), d = chain(0.25, 0, 0); if (kind === 'tick') tone(d, t, 0.03, 'sine', 2200, 1800, 0.12); else if (kind === 'click') { tone(d, t, 0.06, 'triangle', 900, 600, 0.25); noise(d, t, 0.03, 'highpass', 5000, 1, 0.1); } else if (kind === 'back') tone(d, t, 0.09, 'triangle', 600, 380, 0.22); },
  };
  // ---- loops: engine, tyre screech, wind
  const L = {};
  function loop(name, make) { if (!L[name]) L[name] = make(); return L[name]; }
  api.engine = (speed, thr, on, real) => { // real: { rpm, gear, cyl, red } from the car's own engine (src/carphys.js); without it, made up from the speed
    const E = loop('engine', () => {
      const g = AC.createGain(); g.gain.value = 0; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
      const o1 = AC.createOscillator(), o2 = AC.createOscillator(), o3 = AC.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sine';
      const g2 = AC.createGain(); g2.gain.value = 0.35; const g3 = AC.createGain(); g3.gain.value = 0.6;
      o1.connect(f); o2.connect(g2).connect(f); o3.connect(g3).connect(g); f.connect(g).connect(motor);
      const n = AC.createBufferSource(); n.buffer = nb; n.loop = true; const nf = AC.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 1.5; const ng = AC.createGain(); ng.gain.value = 0; n.connect(nf).connect(ng).connect(motor);
      for (const o of [o1, o2, o3]) o.start(); n.start();
      return { g, f, o1, o2, o3, ng, nf, gear: 1, rpm: 900 };
    });
    const t = now(), sp = Math.abs(speed), R = [0, 9, 16, 24, 33, 44]; // shift points (m/s) for gears 1..5
    let gear = 1, rpm, pulses = 2, top = 6000;
    if (real && real.cyl) { gear = real.gear; rpm = on ? Math.max(700, real.rpm) : 0; pulses = real.cyl / 2; top = real.red || 6500; } // a four-stroke fires half its cylinders a revolution
    else if (real) { gear = 1; rpm = on ? 600 + sp * 120 : 0; pulses = 0.5; top = 9000; } // electric: a motor's whine, no firing pulses
    else { while (gear < 5 && sp > R[gear]) gear++; const lo = R[gear - 1], hi = R[gear], k = Math.min(1.15, (sp - lo) / (hi - lo + 1e-6)); rpm = on ? 900 + (gear === 1 ? sp / R[1] : k) * 5200 + thr * 400 : 0; }
    if (gear !== E.gear && on) { E.g.gain.setTargetAtTime(0.02, t, 0.02); } E.gear = gear; // a dip at each shift
    E.rpm += (rpm - E.rpm) * 0.25;
    const f0 = Math.max(20, E.rpm / 60 * pulses);
    E.o1.frequency.setTargetAtTime(f0, t, 0.03); E.o2.frequency.setTargetAtTime(f0 * 0.5, t, 0.03); E.o3.frequency.setTargetAtTime(f0 * 0.5, t, 0.03);
    E.f.frequency.setTargetAtTime(300 + E.rpm * 0.25 + thr * 900, t, 0.05);
    E.g.gain.setTargetAtTime(on ? 0.05 + thr * 0.05 + E.rpm / top * 0.03 : 0, t, 0.06);
    E.ng.gain.setTargetAtTime(on ? thr * 0.03 + sp * 0.0012 : 0, t, 0.1); E.nf.frequency.setTargetAtTime(400 + E.rpm * 0.2, t, 0.1);
  };
  api.screech = a => {
    const S = loop('screech', () => { const n = AC.createBufferSource(); n.buffer = nb; n.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 6; const g = AC.createGain(); g.gain.value = 0; n.connect(f).connect(g).connect(out); n.start(); return { f, g }; });
    const t = now(); S.g.gain.setTargetAtTime(Math.min(0.22, a * 0.22), t, 0.05); S.f.frequency.setTargetAtTime(1900 + Math.sin(t * 23) * 250 + a * 500, t, 0.02);
  };
  api.wind = a => { a = a || 0; // (NaN would throw)
    const W = loop('wind', () => { const n = AC.createBufferSource(); n.buffer = brown; n.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; const g = AC.createGain(); g.gain.value = 0; n.connect(f).connect(g).connect(nature); n.start(); return { f, g }; });
    const t = now(); W.g.gain.setTargetAtTime(Math.min(0.5, a * 0.5), t, 0.2); W.f.frequency.setTargetAtTime(300 + a * 1600, t, 0.2);
  };
  api.silence = () => { for (const k in L) { const x = L[k]; x.g.gain.setTargetAtTime(0, now(), 0.05); if (x.ng) x.ng.gain.setTargetAtTime(0, now(), 0.05); } };
  return api;
}
