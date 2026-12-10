// Writes the --texture token of every theme in css/themes.css: subtle background textures drawn as tiny
// SVG data URIs (noise, dots, lines), made in code with no image files. Run: node dev/textures.mjs
// The custom theme gets plain paper grain in both schemes (--texture-light, --texture-dark); its
// --texture points at the one for its scheme, and customTokens() repoints it for the party's colours.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../css/themes.css', import.meta.url);
const INK = { dark: '1', light: '0' }; // white specks on dark themes, black on light ones

function uri(svg) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22')}")`;
}

function noise(scheme, { size = 180, freq = '0.85', octaves = 2, alpha = 0.1 } = {}) {
  const c = INK[scheme];
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${octaves}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${c} 0 0 0 0 ${c} 0 0 0 0 ${c} 0 0 0 ${alpha} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`);
}

function dots(scheme, { gap = 16, r = 1, alpha = 0.08 } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'><circle cx='${gap / 2}' cy='${gap / 2}' r='${r}' fill='${c}' fill-opacity='${alpha}'/></svg>`);
}

// A few scattered specks in a tile (stars, sparkles, bubbles). Fixed positions so the output never changes.
function specks(scheme, { size = 140, alpha = 0.22, ring = false } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  const at = [[12, 18, 1.2], [58, 9, 0.8], [101, 30, 1.5], [33, 62, 0.9], [84, 71, 1.1], [124, 88, 0.7], [17, 112, 1.3], [66, 124, 0.9], [110, 128, 1.2]];
  const shape = ([x, y, r]) => ring
    ? `<circle cx='${x}' cy='${y}' r='${r * 2.4}' fill='none' stroke='${c}' stroke-opacity='${alpha}' stroke-width='0.8'/>`
    : `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}' fill-opacity='${alpha}'/>`;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${at.map(shape).join('')}</svg>`);
}

function lines(scheme, { gap = 4, alpha = 0.05, angle = 0, both = false } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  const one = (deg) => `<g transform='rotate(${deg} ${gap / 2} ${gap / 2})'><rect x='-${gap}' y='0' width='${gap * 3}' height='1' fill='${c}' fill-opacity='${alpha}'/></g>`;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'>${one(angle)}${both ? one(angle + 90) : ''}</svg>`);
}

function stripes(scheme, { gap = 28, alpha = 0.035 } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  const w = gap / 2;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'><path d='M0 ${gap}L${gap} 0H${gap + w}L${w} ${gap}ZM-${w} ${w}L${w} -${w}H${gap}L0 ${gap - w}Z' fill='${c}' fill-opacity='${alpha}'/></svg>`);
}

const grain = (s, alpha) => noise(s, { alpha: alpha ?? (s === 'dark' ? 0.07 : 0.09) });

const TEXTURES = {
  midnight: (s) => [specks(s, { alpha: 0.28 }), grain(s)],
  confetti: (s) => [dots(s, { gap: 22, r: 1.2, alpha: 0.06 }), grain(s)],
  tiki: (s) => [lines(s, { gap: 10, angle: 45, both: true, alpha: 0.05 }), grain(s)],
  lodge: (s) => [lines(s, { gap: 6, both: true, alpha: 0.045 }), grain(s, 0.09)],
  spooky: (s) => [noise(s, { size: 400, freq: '0.012', octaves: 3, alpha: 0.09 }), grain(s, 0.08)],
  disco: (s) => [specks(s, { size: 90, alpha: 0.3 }), grain(s)],
  garden: (s) => [noise(s, { size: 360, freq: '0.015', octaves: 3, alpha: 0.05 }), grain(s)],
  arcade: (s) => [lines(s, { gap: 3, alpha: 0.06 }), grain(s, 0.05)],
  champagne: (s) => [specks(s, { size: 120, alpha: 0.12, ring: true }), grain(s)],
  fiesta: (s) => [stripes(s, { gap: 36, alpha: 0.04 }), grain(s)],
  ocean: (s) => [noise(s, { size: 420, freq: '0.003 0.04', octaves: 2, alpha: 0.06 }), grain(s, 0.07)],
  candy: (s) => [stripes(s, { gap: 30, alpha: 0.03 }), grain(s)],
  july4: (s) => [specks(s, { size: 110, alpha: 0.26 }), grain(s)],
  wedding: (s) => [lines(s, { gap: 3, both: true, alpha: 0.016 }), grain(s, 0.08)],
  custom: (s) => [grain(s)],
};
const BOTH = new Set(['custom']);

let css = readFileSync(FILE, 'utf8');
css = css.replace(/\n {2}--texture(?:-light|-dark)?:[^\n]*;/g, '');
css = css.replace(/\[data-theme="([\w-]+)"\] \{([\s\S]*?)\n\}/g, (block, id, body) => {
  const scheme = /color-scheme:\s*light/.test(body) ? 'light' : 'dark';
  const make = TEXTURES[id];
  if (!make) throw new Error(`no texture for theme ${id}`);
  if (BOTH.has(id)) {
    const both = ['light', 'dark'].map((s) => `\n  --texture-${s}: ${make(s).join(', ')};`).join('');
    return `[data-theme="${id}"] {${body}${both}\n  --texture: var(--texture-${scheme});\n}`;
  }
  return `[data-theme="${id}"] {${body}\n  --texture: ${make(scheme).join(', ')};\n}`;
});
writeFileSync(FILE, css);
console.log(`textures written for ${Object.keys(TEXTURES).length} themes`);
