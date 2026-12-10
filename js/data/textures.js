// Background textures drawn as tiny SVG data URIs (noise, dots, lines), made in code with no image files.
// Ink is white on dark backgrounds and black on light ones, so any texture suits any colours of that scheme.
// dev/textures.mjs writes them into css/themes.css; a Custom party can borrow one (style.texture).
const INK = { dark: '1', light: '0' }; // white specks on dark themes, black on light ones
const GRAIN_BOOST = 2; // a bold swatch keeps its paper grain quieter than its pattern
const SWATCH_ZOOM = 0.35; // a bold swatch shrinks wide patterns (specks, clouds) so a small tile shows several
let boost = 1; // >1 only while textureFor draws a bold swatch

// An ink strength, made stronger for a bold swatch.
function ink(alpha, most = boost) {
  return most === 1 ? alpha : Number(Math.min(1, alpha * most).toFixed(3));
}

function uri(svg) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22')}")`;
}

function noise(scheme, { size = 180, freq = '0.85', octaves = 2, alpha = 0.1, paper = false } = {}) {
  const c = INK[scheme];
  alpha = ink(alpha, paper ? Math.min(boost, GRAIN_BOOST) : boost);
  if (boost > 1 && !paper) {
    size = Math.round(size * SWATCH_ZOOM);
    freq = freq.split(' ').map((f) => Number((Number(f) / SWATCH_ZOOM).toFixed(4))).join(' ');
  }
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${octaves}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${c} 0 0 0 0 ${c} 0 0 0 0 ${c} 0 0 0 ${alpha} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`);
}

function dots(scheme, { gap = 16, r = 1, alpha = 0.08 } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  alpha = ink(alpha);
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'><circle cx='${gap / 2}' cy='${gap / 2}' r='${r}' fill='${c}' fill-opacity='${alpha}'/></svg>`);
}

// A few scattered specks in a tile (stars, sparkles, bubbles). Fixed positions so the output never changes.
function specks(scheme, { size = 140, alpha = 0.22, ring = false } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  alpha = ink(alpha);
  const zoom = boost > 1 ? SWATCH_ZOOM : 1;
  const at = [[12, 18, 1.2], [58, 9, 0.8], [101, 30, 1.5], [33, 62, 0.9], [84, 71, 1.1], [124, 88, 0.7], [17, 112, 1.3], [66, 124, 0.9], [110, 128, 1.2]]
    .map(([x, y, r]) => [Number((x * zoom).toFixed(1)), Number((y * zoom).toFixed(1)), r]);
  size = Math.round(size * zoom);
  const shape = ([x, y, r]) => ring
    ? `<circle cx='${x}' cy='${y}' r='${r * 2.4}' fill='none' stroke='${c}' stroke-opacity='${alpha}' stroke-width='0.8'/>`
    : `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}' fill-opacity='${alpha}'/>`;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${at.map(shape).join('')}</svg>`);
}

function lines(scheme, { gap = 4, alpha = 0.05, angle = 0, both = false } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  alpha = ink(alpha);
  const one = (deg) => `<g transform='rotate(${deg} ${gap / 2} ${gap / 2})'><rect x='-${gap}' y='0' width='${gap * 3}' height='1' fill='${c}' fill-opacity='${alpha}'/></g>`;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'>${one(angle)}${both ? one(angle + 90) : ''}</svg>`);
}

function stripes(scheme, { gap = 28, alpha = 0.035 } = {}) {
  const c = scheme === 'dark' ? 'white' : 'black';
  alpha = ink(alpha);
  const w = gap / 2;
  return uri(`<svg xmlns='http://www.w3.org/2000/svg' width='${gap}' height='${gap}'><path d='M0 ${gap}L${gap} 0H${gap + w}L${w} ${gap}ZM-${w} ${w}L${w} -${w}H${gap}L0 ${gap - w}Z' fill='${c}' fill-opacity='${alpha}'/></svg>`);
}

const grain = (s, alpha) => noise(s, { alpha: alpha ?? (s === 'dark' ? 0.07 : 0.09), paper: true });

// Keyed by THEMES id. Each gives the background-image layers for a scheme ('light' or 'dark').
export const TEXTURES = Object.freeze({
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
});

// The looks a Custom party picks from (style.texture), each a family of theme textures that look alike; the first
// id is the one drawn. 'custom' is plain paper grain (texture 0).
export const TEXTURE_LOOKS = Object.freeze({
  plain: ['custom'],
  stars: ['midnight', 'disco', 'july4'],
  bubbles: ['champagne'],
  dots: ['confetti'],
  crosshatch: ['tiki'],
  grid: ['lodge', 'wedding'],
  scanlines: ['arcade'],
  stripes: ['fiesta', 'candy'],
  clouds: ['spooky', 'garden'],
  waves: ['ocean'],
});

// The CSS background-image value of a theme's texture for a scheme; '' for an unknown id.
// bold > 1 multiplies the ink (the paper grain at most GRAIN_BOOST times), for a small swatch that must read.
export function textureFor(id, scheme, { bold = 1 } = {}) {
  const make = TEXTURES[id];
  if (!make) return '';
  boost = bold;
  try {
    return make(scheme === 'light' ? 'light' : 'dark').join(', ');
  } finally {
    boost = 1;
  }
}
