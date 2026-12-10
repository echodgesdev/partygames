// Writes the --texture token of every theme in css/themes.css: subtle background textures drawn as tiny
// SVG data URIs (noise, dots, lines), made in code with no image files. Run: node dev/textures.mjs
// The custom theme gets plain paper grain in both schemes (--texture-light, --texture-dark); its
// --texture points at the one for its scheme, and customTokens() repoints it for the party's colours.
import { readFileSync, writeFileSync } from 'node:fs';
import { TEXTURES } from '../js/data/textures.js';

const FILE = new URL('../css/themes.css', import.meta.url);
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
