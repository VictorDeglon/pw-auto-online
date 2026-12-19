// Writes server/nakama/names.js: the game server's copy of the bad-word filter in src/online/moderation.js, so the
// server refuses the same usernames the game warns about and masks chat the same way. The word lists come from that
// file (its LISTS export); the matcher below is the same logic in the plain ES5 the server module is written in.
//   node tools/sync-names.mjs           write it
//   node tools/sync-names.mjs --check   exit 1 if it's out of date
//   node tools/sync-names.mjs --test    also check that both copies give the same answers on a corpus of names and chat
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'src/online/moderation.js'), DST = join(root, 'server/nakama/names.js');
const M = await import(pathToFileURL(SRC).href);

const MATCHER = String.raw`
  var esc = function (s) { return s.replace(/[\\\]^-]/g, '\\$&'); };
  function spell(word, exact) {
    var out = '';
    for (var i = 0; i < word.length; i++) {
      var c = word[i]; if (c === '!') continue;
      var cls = '[' + esc(L.LEET[c] || c) + ']', once = exact || word[i + 1] === '!';
      out += once ? cls : cls + '+';
    }
    return out;
  }
  function spellExact(w) { return spell(w, true); }
  var SUB_RE = L.SUB.map(function (w) { return new RegExp(spell(w), 'g'); });
  var WORD_RE = Object.keys(L.WORD).map(function (w) {
    var suf = L.WORD[w], root = w.replace(/!/g, ''), pre = L.PRE[root] || [];
    return new RegExp('^(?:' + pre.map(spellExact).join('|') + ')?' + spell(w) + '(?:' + suf.map(spellExact).join('|') + ')?$');
  });
  var ZW = /[\u200B-\u200D\u2060\uFEFF\u00AD\u180E]/, KEEP = /[a-z0-9@$!|+#]/, SPLIT = /[\s,;:?/"()[\]{}<>]/;
  var chars = function (t) { return t.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g) || []; }; // by code point, like for..of
  function norm(c) {
    if (ZW.test(c)) return '';
    var d = (c.normalize ? c.normalize('NFKD') : c).replace(/[\u0300-\u036F]/g, '').toLowerCase(), o = '', x = chars(d);
    for (var i = 0; i < x.length; i++) o += L.LOOK[x[i]] || x[i];
    return o;
  }
  function words(text) {
    var out = [], cur = null, i = 0, cs = chars(text);
    for (var k = 0; k < cs.length; k++) {
      var ch = cs[k], len = ch.length;
      if (SPLIT.test(ch)) { cur = null; i += len; continue; }
      if (!cur) { cur = { s: '', at: [], from: i, to: i }; out.push(cur); }
      var n = chars(norm(ch));
      for (var j = 0; j < n.length; j++) if (KEEP.test(n[j])) { cur.s += n[j]; cur.at.push(i); }
      cur.to = i + len; i += len;
    }
    return out.filter(function (w) { return w.to > w.from; });
  }
  var hasLetter = function (s) { return /[a-z]/.test(s); };
  function bad(s) {
    if (!s || !hasLetter(s)) return false;
    var plain = s.replace(/[^a-z]/g, ''), okHit = L.OK.some(function (w) { return plain.indexOf(w) >= 0; });
    for (var r = 0; r < SUB_RE.length; r++) {
      var re = SUB_RE[r], m; re.lastIndex = 0;
      while ((m = re.exec(s))) { if (hasLetter(m[0]) && !okHit) return true; if (!m[0].length) re.lastIndex++; }
    }
    var t = s.replace(/^[^a-z]+|[^a-z]+$/g, '');
    for (var q = 0; q < WORD_RE.length; q++) if (WORD_RE[q].test(s) || (t !== s && WORD_RE[q].test(t))) return true;
    return false;
  }
  function maskProfanity(text) {
    text = String(text == null ? '' : text); if (!text) return text;
    var W = words(text), hit = [], a, b, c, k;
    for (k = 0; k < W.length; k++) hit.push(bad(W[k].s));
    var join = function (x, y) { return W.slice(x, y + 1).map(function (w) { return w.s; }).join(''); };
    for (a = 0; a < W.length; a++) {
      if (hit[a] || W[a].s.length > 2) continue;
      var s = W[a].s;
      for (b = a + 1; b < W.length && !hit[b] && W[b].s.length <= 2 && b - a < 16; b++) {
        s += W[b].s; if (!bad(s)) continue;
        var to = b; for (c = b + 1; c < W.length && !hit[c] && W[c].s.length <= 2 && c - a < 16; c++) if (bad(join(a, c))) to = c;
        var from = a; while (from < to && bad(join(from + 1, to))) from++;
        for (k = from; k <= to; k++) hit[k] = true; break;
      }
    }
    if (hit.indexOf(true) < 0) return text;
    var cs = chars(text), idx = [], p = 0; for (k = 0; k < cs.length; k++) { idx.push(p); p += cs[k].length; }
    var spans = W.filter(function (w, n) { return hit[n]; }), out = '';
    for (k = 0; k < cs.length; k++) {
      var inSpan = false; for (var z = 0; z < spans.length; z++) if (idx[k] >= spans[z].from && idx[k] < spans[z].to) { inSpan = true; break; }
      out += inSpan && !/\s/.test(cs[k]) && !ZW.test(cs[k]) ? '*' : cs[k];
    }
    return out;
  }
  function isProfane(text) { return maskProfanity(text) !== String(text == null ? '' : text); }
  var NAME_SUB_RE = L.NAME_SUB.map(function (w) { return new RegExp(spell(w, true)); });
  var NAME_WORD_RE = new RegExp('^(?:' + L.NAME_WORD.map(function (w) { return spell(w, true); }).join('|') + ')$');
  function nameBad(letters) {
    var plain = letters.replace(/[^a-z]/g, '');
    if (L.NAME_OK.some(function (w) { return plain.indexOf(w) >= 0; })) return false;
    return NAME_SUB_RE.some(function (re) { return re.test(letters) || re.test(plain); }) || NAME_WORD_RE.test(plain);
  }
  function read(t) { return words(t).map(function (w) { return w.s; }).join(''); }
  function nameIsProfane(name) {
    name = String(name || ''); if (!name) return false;
    if (isProfane(name)) return true;
    if (nameBad(read(name))) return true;
    // the parts of a name: at underscores, lower to upper (bigAss), an acronym before a word (XXLove), letters and digits
    var parts = name.replace(/_+/g, ' ').replace(/([a-z])(?=[A-Z])/g, '$1 ').replace(/([A-Z])(?=[A-Z][a-z])/g, '$1 ')
      .replace(/([A-Za-z])(?=\d)/g, '$1 ').replace(/(\d)(?=[A-Za-z])/g, '$1 ').split(' ').filter(function (x) { return x; });
    return parts.length > 1 && parts.some(function (p) { return isProfane(p) || nameBad(read(p)); });
  }
  return { mask: maskProfanity, isProfane: isProfane, name: nameIsProfane };
`;

const lists = JSON.stringify(M.LISTS).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const out = `// Generated by tools/sync-names.mjs from src/online/moderation.js: don't edit. The game server's bad-word filter:
// BADWORDS.name(username) is true for a name nobody may take, BADWORDS.mask(text) stars out bad words in chat.
var BADWORDS = (function () {
  var L = ${lists};
${MATCHER.replace(/^\n/, '')}})();
`;

const have = (() => { try { return readFileSync(DST, 'utf8'); } catch (e) { return ''; } })();
const args = process.argv.slice(2);
if (args.includes('--check')) { if (have !== out) { console.error('server/nakama/names.js is out of date: run node tools/sync-names.mjs'); process.exit(1); } console.log('names.js is up to date'); }
else if (have !== out) { writeFileSync(DST, out); console.log('wrote server/nakama/names.js'); } else console.log('names.js already up to date');

if (args.includes('--test')) {
  const ctx = {}; vm.createContext(ctx); vm.runInContext(out + '\nthis.BADWORDS = BADWORDS;', ctx);
  const S = ctx.BADWORDS, L = M.LISTS, names = new Set(), chat = new Set();
  const leet = w => w.replace(/a/g, '4').replace(/e/g, '3').replace(/i/g, '1').replace(/o/g, '0').replace(/s/g, '5');
  for (const w of [...L.SUB, ...Object.keys(L.WORD).map(w => w.replace(/!/g, '')), ...L.NAME_SUB, ...L.NAME_WORD, ...L.OK, ...L.NAME_OK]) {
    const cap = w[0].toUpperCase() + w.slice(1);
    for (const n of [w, cap, 'Big' + cap, cap + '99', 'xX' + cap + 'Xx', 'the_' + w, leet(w), w.split('').join('_'), 'Mr' + cap + 'Man'])
      if (/^[A-Za-z0-9_]{3,16}$/.test(n)) names.add(n);
    for (const t of [w, `you ${w}`, w.split('').join(' '), w.split('').join('.'), leet(w), `${w}!!!`, w.toUpperCase(), `${w}s and ${w}ing`]) chat.add(t);
  }
  for (const n of ['Marcus', 'Tommy_22', 'SpeedDemon', 'Essex_Boy', 'Classic', 'Assassin', 'Scunthorpe', 'Cocktail', 'Therapist', 'Hello',
    'Dickens', 'Passion', 'Grass', 'Bass_Player', 'Shitake', 'PeacockFan', 'Hancock', 'Matsushita', 'Sussex', 'BigBalls', 'Montenegro',
    'XXLove', 'ABCDef', 'a1b2c3', 'SiteCheck', 'TesterA_101', 'Analyst', 'Canal', 'Penistone', 'Tittle', 'Cumbria', 'Kumquat'])
    names.add(n);
  for (const t of ['hello there', 'what the f u c k', 'nice shot', 'f.u.c.k you', 'ｆｕｃｋ', 'fսck', 'sh1t happens', 'class assignment',
    'a s s h o l e', 'I f u c k', 'go to hell', 'hello', 'cocktail party', 'the Scunthorpe problem', 'naïve café', 'z​ero width f​uck'])
    chat.add(t);
  let bad = 0;
  for (const n of names) { const a = M.nameIsProfane(n), b = S.name(n); if (a !== b) { bad++; console.error(`name ${n}: game ${a}, server ${b}`); } }
  for (const t of chat) { const a = M.maskProfanity(t), b = S.mask(t); if (a !== b) { bad++; console.error(`chat ${JSON.stringify(t)}: game ${JSON.stringify(a)}, server ${JSON.stringify(b)}`); } }
  console.log(`${names.size} names and ${chat.size} lines compared: ${bad ? bad + ' differ' : 'all the same'}`);
  if (bad) process.exit(1);
}
