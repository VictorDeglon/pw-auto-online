// Calendar clock (docs/roadmap/00-foundations.md §4). The game date starts on the day you first played
// (Poway time, America/Los_Angeles) and advances with game time (1 game hour per real minute, so a game
// day is 24 real minutes and a season is roughly 36 hours of play). index.html still owns `hour`; it
// calls clock.addDays() when the hour wraps past midnight.
import { emit } from './events.js';

const LA = 'America/Los_Angeles';
const DAY = 86400000;
const SEASONS = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];
function laNow() {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: LA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: (+p.hour % 24) + +p.minute / 60 };
}
const toMs = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const toDate = ms => new Date(ms).toISOString().slice(0, 10);

export const clock = {
  date: null, startDate: null, hour: 10,
  init(saved) {
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved.date || '')) { this.date = saved.date; this.startDate = saved.startDate || saved.date; this.hour = Number.isFinite(saved.hour) ? saved.hour : 10; }
    else { const n = laNow(); this.date = this.startDate = n.date; this.hour = n.hour; }
  },
  toSave(hour) { if (Number.isFinite(hour)) this.hour = hour; return { date: this.date, startDate: this.startDate, hour: +this.hour.toFixed(3) }; },
  addDays(n = 1) { const prev = this.date; this.date = toDate(toMs(this.date) + n * DAY); emit('clock:day', { date: this.date, prev }); },
  get month() { return +this.date.slice(5, 7); },                       // 1-12
  get weekday() { return new Date(toMs(this.date)).getUTCDay(); },      // 0 = Sunday
  get doy() { return Math.round((toMs(this.date) - Date.UTC(+this.date.slice(0, 4), 0, 1)) / DAY) + 1; },
  get season() { return SEASONS[this.month - 1]; },
  get daysPlayed() { return Math.round((toMs(this.date) - toMs(this.startDate)) / DAY); },
  // Changes once per season (Dec-Feb, Mar-May, Jun-Aug, Sep-Nov). Seeds seasonal world dressing.
  get seasonKey() { const y = +this.date.slice(0, 4), m = this.month; return `${m === 12 ? y + 1 : y}-${this.season}`; },
  get isSchoolDay() { const w = this.weekday, m = this.month; return w > 0 && w < 6 && m !== 7 && !(m === 6 && +this.date.slice(8) > 12) && !(m === 8 && +this.date.slice(8) < 15); },
  label() {
    if (this._lbl && this._lbl[0] === this.date) return this._lbl[1]; // a new date formatter every call was a measurable slice of the HUD
    const v = this._label(); this._lbl = [this.date, v]; return v;
  },
  _label() {
    const d = new Date(toMs(this.date));
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  },
};

// ---- San Diego's weather, by the month and the hour: what the sky does in a spell of a few hours. About forty days a year have any rain, nearly all of them from November to March and
// most of them for an hour or three; from May to September it hardly ever rains. May and June are grey in the mornings (the marine layer in from the sea at night, burnt off by eleven); the
// Santa Anas blow from October to January, dry and hot off the desert. A thunderstorm is a thing you remember: the summer monsoon over the mountains, or a winter front.
// month: 1..12; r: 0..1, evenly spread
const RAIN = [0.075, 0.085, 0.065, 0.03, 0.01, 0.004, 0.003, 0.003, 0.006, 0.018, 0.04, 0.065], STORM = [0.004, 0.005, 0.004, 0.002, 0.001, 0, 0.004, 0.005, 0.004, 0.003, 0.003, 0.004];
const MARINE = [0.1, 0.12, 0.16, 0.24, 0.5, 0.56, 0.34, 0.26, 0.24, 0.2, 0.13, 0.1], SANTA = [0.14, 0.08, 0.05, 0.02, 0, 0, 0, 0, 0.05, 0.15, 0.19, 0.18];
const CLOUDY = [0.14, 0.14, 0.13, 0.1, 0.07, 0.05, 0.05, 0.05, 0.06, 0.09, 0.11, 0.14];
export function climate(r, month, hour) {
  const m = Math.max(0, Math.min(11, month - 1)), h = ((hour % 24) + 24) % 24, sea = h < 9 ? 1 : h < 11.5 ? 0.45 : h < 19 ? 0.02 : h < 22 ? 0.3 : 0.75; // the marine layer keeps its own hours
  for (const [k, p] of [['rain', RAIN[m]], ['storm', STORM[m]], ['santaana', SANTA[m]], ['fog', MARINE[m] * sea * 0.45], ['overcast', MARINE[m] * sea * 0.55 + RAIN[m] * 0.35], ['cloudy', CLOUDY[m]]]) { if (r < p) return k; r -= p; }
  return r < 0.33 ? 'sunny' : 'clear'; // (a few fair-weather clouds, or none)
}
let _mon = 0, _monAt = -1;
export function laMonth(t = Date.now()) { const d = Math.floor(t / 36e5); if (d !== _monAt) { _monAt = d; _mon = +new Intl.DateTimeFormat('en-US', { timeZone: LA, month: 'numeric' }).format(new Date(t)); } return _mon; } // the month it really is: one season for everyone on a server
