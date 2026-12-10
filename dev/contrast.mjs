// WCAG contrast check for css/themes.css. Run: node dev/contrast.mjs
import { readFileSync } from 'node:fs';
import { THEME_COUNT } from '../js/data/theme.js';

const CSS = new URL('../css/themes.css', import.meta.url);
const TEXT = 4.5;
const LARGE = 3;
const WORDLE_GAP = 1.3;

const CHECKS = [
  ['fg', 'bg', TEXT], ['fg', 'surface', TEXT], ['fg', 'surface-2', TEXT],
  ['on-accent', 'accent', TEXT], ['on-accent', 'accent-2', TEXT],
  ['on-status', 'ok', TEXT], ['on-status', 'warn', TEXT], ['on-status', 'danger', TEXT],
  ['nav-fg', 'nav-bg', TEXT], ['nav-muted', 'nav-bg', TEXT], ['nav-danger', 'nav-bg', LARGE],
  ['muted', 'bg', LARGE], ['muted', 'surface', LARGE],
  ['accent', 'bg', LARGE], ['accent', 'surface', LARGE],
  ['badge-fg', 'surface', TEXT],
];
const DISTINCT = [['ok', 'warn'], ['ok', 'surface-2'], ['warn', 'surface-2']];

function parseThemes(css) {
  const themes = [];
  for (const m of css.matchAll(/\[data-theme="([^"]+)"\]\s*\{([^}]*)\}/g)) {
    const vars = {};
    for (const d of m[2].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
    themes.push({ id: m[1], vars });
  }
  return themes;
}

function resolve(vars, name, depth = 0) {
  let value = vars[name];
  if (value === undefined || depth > 8) return undefined;
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  return ref ? resolve(vars, ref[1], depth + 1) : value;
}

function toRgb(value) {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return null;
  let h = hex[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function luminance([r, g, b]) {
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = parseThemes(readFileSync(CSS, 'utf8'));
let failures = 0;
const fail = (id, text) => {
  failures++;
  console.log(`FAIL ${id}: ${text}`);
};

if (themes.length !== THEME_COUNT) fail('all', `expected ${THEME_COUNT} themes, found ${themes.length}`);

const rows = [];
for (const { id, vars } of themes) {
  let min = Infinity;
  let minName = '';
  for (const [fgName, bgName, need] of CHECKS) {
    const fg = toRgb(resolve(vars, fgName) ?? '');
    const bg = toRgb(resolve(vars, bgName) ?? '');
    if (!fg || !bg) { fail(id, `--${fgName} or --${bgName} missing or not a hex colour`); continue; }
    const r = ratio(fg, bg);
    if (r < min) { min = r; minName = `${fgName}/${bgName}`; }
    if (r < need) fail(id, `${fgName} on ${bgName} = ${r.toFixed(2)} (need ${need})`);
  }
  let gap = Infinity;
  for (const [x, y] of DISTINCT) {
    const a = toRgb(resolve(vars, x) ?? '');
    const b = toRgb(resolve(vars, y) ?? '');
    if (!a || !b) continue;
    const r = ratio(a, b);
    gap = Math.min(gap, r);
    if (r < WORDLE_GAP) fail(id, `${x} vs ${y} lightness gap ${r.toFixed(2)} (need ${WORDLE_GAP})`);
  }
  rows.push([id, min.toFixed(2), minName, gap.toFixed(2)]);
}

console.log('theme            min ratio  tightest pair            wordle gap');
for (const [id, min, name, gap] of rows) {
  console.log(`${id.padEnd(16)} ${min.padEnd(10)} ${name.padEnd(24)} ${gap}`);
}
console.log(failures ? `\n${failures} failure(s)` : '\nAll checks pass');
process.exit(failures ? 1 : 0);
