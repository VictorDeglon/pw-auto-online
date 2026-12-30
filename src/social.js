// NPC Social Interactions, Status/Reputation Boosts, and Companion Friend Roles
// - Talk to anybody with [E]: the panel here, the people and their words in src/folk
// - Friends who come along:
//   1. BODYGUARD: Follows player with weapon, defends against aggressive hostiles/police
//   2. GETAWAY DRIVER: Takes the wheel or follows in convoy, ready for high-speed evasion
//   3. WINGMAN (GUNNER): Rides shotgun, shoots pursuers out the passenger window
//   4. LOOKOUT: Spots incoming cruisers and alerts the player before ambush
//   5. MECHANIC: Automatically repairs player vehicle to 100% when stopped

import { ctx } from './ctx.js';
import { skill } from './progress.js';

export const COMPANIONS = [];

const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const SOCIAL = {
  at: 0, shown: null,
  get isOpen() { const m = $('social-modal'); return !!m && !m.hidden; },
  // you face somebody and press E: who they are and what is said comes from src/folk (ctx.town). The mouse stays yours: 1 to 6 answers, the wheel and E choose, walking away ends it
  interact(ped) { const T = ctx.town; if (!T || !ped) return false; const C = T.talk(ped); if (!C) return false; this.at = 0; this.draw(); return true; },
  pick(i) { const T = ctx.town, C = T && T.now; if (!C || C.over || !C.options[i]) return; if (ctx.sfx && ctx.sfx.click) ctx.sfx.click(); T.pick(C.options[i].k); this.at = 0; this.draw(); },
  // a key while you talk: true if it was for the talk
  key(code) { if (!this.isOpen) return false; const C = ctx.town && ctx.town.now; if (!C) return false; const n = /^(Digit|Numpad)([1-9])$/.exec(code); if (n) { this.pick(+n[2] - 1); return true; } if (code === 'KeyE' || code === 'Enter') { if (C.over) ctx.town.end(); else this.pick(this.at); this.sync(); return true; } if (code === 'ArrowDown' || code === 'ArrowUp') { this.turn(code === 'ArrowDown' ? 1 : -1); return true; } if (code === 'Escape') { this.close(); return true; } return false; },
  turn(d) { const C = ctx.town && ctx.town.now; if (!this.isOpen || !C || !C.options.length) return false; this.at = (this.at + d + C.options.length) % C.options.length; const L = $('social-modal').querySelectorAll('.soc-a'); L.forEach((b, i) => b.classList.toggle('on', i === this.at)); return true; },
  close() { if (ctx.town) ctx.town.end(); this.sync(); },
  sync() { const m = $('social-modal'), C = ctx.town && ctx.town.now; if (m && !m.hidden && !C) m.hidden = true; if (!C && this.shown) { this.shown = null; document.body.classList.remove('talking'); } },
  draw() {
    const T = ctx.town, C = T.now, p = T.with; if (!C || !p) return this.sync(); let m = $('social-modal'); if (!m) { m = document.createElement('div'); m.id = 'social-modal'; m.className = 'soc'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-live', 'polite'); document.body.appendChild(m); m.addEventListener('click', e => { const b = e.target.closest('.soc-a'); if (b) this.pick(+b.dataset.i); }); }
    const M = p.mind || {}, who = p.isCop ? 'Deputy' : M.knows ? M.name : M.campus ? 'Somebody who works here' : 'A stranger'; m.setAttribute('aria-label', who);
    m.innerHTML = `<div class="soc-l"><span class="soc-w">${esc(who)}</span><p>${esc(C.line)}</p></div>` + (C.options.length ? `<div class="soc-o">${C.options.map((q, i) => `<button type="button" class="soc-a${i === this.at ? ' on' : ''}" data-i="${i}"><kbd>${i + 1}</kbd>${esc(q.t)}</button>`).join('')}</div>` : ''); m.hidden = false; this.shown = C.line; document.body.classList.add('talking');
  },

  recruitCompanion(ped, role) {
    if (COMPANIONS.length >= 3 + skill('leader')) { // Leader (src/progress.js)
      if (ctx.notify) ctx.notify(`Squad full (Max ${3 + skill('leader')} active companions). Dismiss one first.`, 'red', 2500);
      return;
    }

    ped.isCompanion = true;
    ped.companionRole = role;
    ped.state = 'companion';
    ped.health = 250;
    if (role === 'Bodyguard') ped.gun = 'smg';
    if (role === 'Wingman') ped.gun = 'pistol';

    COMPANIONS.push(ped);
    if (ctx.notify) ctx.notify(`<b>${role.toUpperCase()} RECRUITED!</b><br>They will follow and assist you.`, '', 4500);
  },

  update(dt) {
    this.sync(); const P = ctx.player;
    if (!P || P.dead) return;

    for (let i = COMPANIONS.length - 1; i >= 0; i--) {
      const c = COMPANIONS[i];
      if (c.removed) { COMPANIONS.splice(i, 1); continue; } // despawned (left far behind): frees the squad slot
      if (c.state === 'dead' || c.health <= 0) {
        COMPANIONS.splice(i, 1);
        if (ctx.notify) ctx.notify(`Your ${c.companionRole || 'companion'} went down!`, 'red', 3000);
        continue;
      }

      // Follow AI
      const dist = Math.hypot(P.pos.x - c.pos.x, P.pos.z - c.pos.z);
      if (dist > 3.0) {
        const dx = (P.pos.x - c.pos.x) / dist;
        const dz = (P.pos.z - c.pos.z) / dist;
        const spd = dist > 12 ? 5.6 : dist > 6 ? 3.6 : 1.6;
        c.pos.x += dx * spd * dt;
        c.pos.z += dz * spd * dt; c.follow = spd; // (their legs: index.html, 'companion')
        c.rotY = Math.atan2(dx, dz);
      } else c.follow = 0;

      // Role specific abilities
      if (c.companionRole === 'Bodyguard') {
        // Attack nearby pursuing cops or hostiles
        if (ctx.police && ctx.police.wanted > 0) {
          for (const v of ctx.vehicles || []) {
            if (v.isCop && !v.dead && Math.hypot(v.pos.x - c.pos.x, v.pos.z - c.pos.z) < 30) {
              if (Math.random() < dt * 1.5) {
                ctx.damageCar(v, 25, 'player');
                if (ctx.tracer) { ctx.tracer(c.pos.x, c.pos.y + 1.4, c.pos.z, v.pos.x, v.pos.y + 0.8, v.pos.z, 'pistol', true); if (ctx.sfx2) ctx.sfx2.gun('npc', 0.8, 3); }
                if (ctx.sfx && ctx.sfx.hit) ctx.sfx.hit(0.2);
              }
            }
          }
        }
      } else if (c.companionRole === 'Mechanic') {
        // Repair player vehicle if stopped
        if (P.inCar && P.inCar.vel.length() < 1 && P.inCar.health < 100) {
          P.inCar.health = Math.min(100, P.inCar.health + dt * 25);
          if (Math.random() < dt * 2) {
            if (ctx.sparks) ctx.sparks(P.inCar.pos.x, P.inCar.pos.y + 0.5, P.inCar.pos.z);
          }
        }
      } else if (c.companionRole === 'Lookout') {
        // Warn of approaching police
        c.lookoutT = (c.lookoutT || 0) - dt;
        if (c.lookoutT <= 0 && ctx.police && ctx.police.wanted > 0) {
          c.lookoutT = 8.0;
          if (ctx.notify) ctx.notify('<b>LOOKOUT:</b> "Squad cars closing in from the perimeter, stay sharp!"', 'blue', 3500);
        }
      }
    }
  }
};
