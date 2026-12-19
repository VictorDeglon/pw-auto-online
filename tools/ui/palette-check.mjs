#!/usr/bin/env node
// Fails when the interface draws a colour that isn't one of the palette's nine (STYLE.md, src/ui/sunset.css :root).
// The palette block in sunset.css is the only place a UI colour may be written as a value. Checked:
//   - src/ui/sunset.css outside :root, and index.html's <style>: every declaration value
//   - every script in src/ and index.html: CSS written in strings (style="…", cssText, `color:#…` in a template)
//   - src/ui/*.js: every colour literal (they're all interface)
//   - index.html's map, wheel and garage code: every colour literal (canvas drawing is interface too)
// World colours (paint, buildings, skin, sky, textures) aren't interface and aren't checked.
//   node tools/ui/palette-check.mjs [repo root]      exit 1 and a list when anything is off-palette
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.argv[2] || new URL('../..', import.meta.url).pathname;
const HEX = '#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])';
const FN = '(?:rgba?|hsla?)\\(\\s*[\\d$][^)]*\\)';
const LIT = new RegExp(`${HEX}|${FN}`, 'g');
// index.html code that draws interface (by name): the maps, the radio and emote wheels, the garage panel
const UI_NAMES = ['roadStyle', 'groundTint', 'mapMask', 'LM_COLOR', 'mapMarks', 'minimapBase', 'drawMinimap', 'bigMapBase',
  'drawBigMap', 'STATION_COLORS', 'renderGarage', 'openGarage', 'btn', 'statBar', 'fmtDist', 'setWaypoint'];
const out = [];
const lineOf = (s, i) => s.slice(0, i).split('\n').length;
const rel = f => relative(ROOT, f);

// CSS: scan declaration values only (text after `prop:` that follows `{` or `;`), so selectors like #feed never count
function checkCss(file, css, base = 0, skipRoot = false) {
  let s = css;
  if (skipRoot) { const a = s.indexOf(':root{'); if (a >= 0) { const b = s.indexOf('\n}', a); s = s.slice(0, a) + s.slice(a, b).replace(/[^\n]/g, ' ') + s.slice(b); } }
  s = s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const DECL = /(?<=[{;])\s*(-?-?[a-z][a-z-]*)\s*:\s*([^;{}]+)/g;
  for (const m of s.matchAll(DECL)) {
    const v = m[2], at = m.index + m[0].length - v.length;
    for (const c of v.matchAll(LIT)) out.push([rel(file), base + lineOf(s, at + c.index), c[0], m[1]]);
  }
}

// script: colours inside CSS-looking strings (anywhere), or every literal (interface files and named interface code)
const CSS_IN_JS = new RegExp(`(?:style\\s*=\\s*["'\`][^"'\`]*?|cssText\\s*[=+]+\\s*["'\`][^"'\`]*?|(?:color|background(?:-color)?|border(?:-[a-z]+)?|fill|stroke|outline|box-shadow|text-shadow)\\s*:\\s*[^;"'\`]*?)(${HEX}|${FN})`, 'g');
const QUOTED = new RegExp(`(["'\`])(${HEX})\\1|(${FN})`, 'g');
function checkJs(file, src, base = 0, all = false) {
  const s = src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p) => p + ' '.repeat(m.length - p.length));
  const seen = new Set();
  const add = (i, lit) => { const ln = base + lineOf(s, i); const k = ln + lit; if (!seen.has(k)) { seen.add(k); out.push([rel(file), ln, lit, all ? 'draw' : 'css-in-js']); } };
  for (const m of s.matchAll(CSS_IN_JS)) add(m.index + m[0].length - m[1].length, m[1]);
  if (!all) return;
  for (const m of s.matchAll(QUOTED)) {
    const lit = m[2] || m[3];
    if (/(querySelector(All)?|getElementById|closest|matches)\(\s*$/.test(s.slice(Math.max(0, m.index - 24), m.index))) continue;
    add(m.index + (m[2] ? 1 : 0), lit);
  }
}

// the body of a named top-level function or const in index.html: from its line to the next line that starts at column 0
// (the file indents every body, so the next top-level statement ends it; brace counting trips on template strings)
function spanOf(s, name) {
  const m = new RegExp(`(?:^|\\n)((?:export\\s+)?(?:async\\s+)?function\\s+${name}\\s*\\(|const\\s+${name}\\s*=)`).exec(s); if (!m) return null;
  const start = m.index + (s[m.index] === '\n' ? 1 : 0);
  const re = /\n(?![\s})\]])/g; re.lastIndex = s.indexOf('\n', start) >= 0 ? s.indexOf('\n', start) : s.length;
  const e = re.exec(s);
  return [start, e ? e.index : s.length];
}

function walk(dir, acc = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, acc); else if (/\.(js|mjs)$/.test(n)) acc.push(p);
  }
  return acc;
}

// sunset.css
{ const f = join(ROOT, 'src/ui/sunset.css'); checkCss(f, readFileSync(f, 'utf8'), 0, true); }
// index.html: the <style>, the scripts' CSS strings, and the named interface code
{
  const f = join(ROOT, 'index.html'), s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) checkCss(f, m[1], lineOf(s, m.index) - 1);
  for (const m of s.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    const js = m[1], base = lineOf(s, m.index + m[0].indexOf(js)) - 1;
    checkJs(f, js, base);
    for (const n of UI_NAMES) { const sp = spanOf(js, n); if (sp) checkJs(f, js.slice(sp[0], sp[1]), base + lineOf(js, sp[0]) - 1, true); }
    for (const m2 of js.matchAll(/\n[^\n]*\b(?:notify|big)\([^\n]*/g)) checkJs(f, m2[0], base + lineOf(js, m2.index) - 1, true);
    for (const m2 of js.matchAll(/\n[^\n]*\bitems: \(\) =>[^\n]*/g)) checkJs(f, m2[0], base + lineOf(js, m2.index) - 1, true);
  }
}
// src
for (const f of walk(join(ROOT, 'src'))) {
  const s = readFileSync(f, 'utf8'), ui = /(^|[\\/])src[\\/]ui[\\/]/.test(rel(f)) && !f.endsWith('palette.js');
  checkJs(f, s, 0, ui);
  // interface drawn from outside src/ui: the sheriff's overlay on the maps
  for (const [file, name] of [['src/police.js', 'drawPoliceMap']]) if (rel(f) === file) { const sp = spanOf(s, name); if (sp) checkJs(f, s.slice(sp[0], sp[1]), lineOf(s, sp[0]) - 1, true); }
  if (!ui) for (const m of s.matchAll(/\n[^\n]*\bnotify\([^\n]*/g)) checkJs(f, m[0], lineOf(s, m.index) - 1, true);
}

// one finding per file:line:literal
const uniq = [...new Map(out.map(o => [o.slice(0, 3).join(':'), o])).values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
if (!uniq.length) { console.log('palette-check: every interface colour is from the palette'); process.exit(0); }
const by = {}; for (const [f] of uniq) by[f] = (by[f] || 0) + 1;
for (const [f, ln, lit, why] of uniq) console.log(`${f}:${ln}  ${lit}  (${why})`);
console.log(`\npalette-check: ${uniq.length} off-palette colour${uniq.length > 1 ? 's' : ''}: ` + Object.entries(by).map(([f, n]) => `${f} ${n}`).join(', '));
process.exit(1);
