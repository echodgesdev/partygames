import { DEFAULT_STYLE, OWN_TEXTURE, cleanStyle, customTokens } from './custom-theme.js';
import { TEXTURE_LOOKS, textureFor } from './textures.js';

// The order of THEMES is permanent: the index is stored in the party QR code. Only append.
// glyph: the theme's emoji, the party's icon in lists (the first emoji of its logo; a Custom party shows its own first emoji).
export const THEMES = Object.freeze([
  { id: 'midnight', name: 'Midnight', bar: '#0a1219', glyph: '🌙' },
  { id: 'confetti', name: 'Confetti', bar: '#2a1f3d', glyph: '🎈' },
  { id: 'tiki', name: 'Tiki', bar: '#081c20', glyph: '🌺' },
  { id: 'lodge', name: 'Winter Lodge', bar: '#0b1a12', glyph: '🌲' },
  { id: 'spooky', name: 'Spooky', bar: '#070510', glyph: '🦇' },
  { id: 'disco', name: 'Disco', bar: '#12062a', glyph: '🪩' },
  { id: 'garden', name: 'Garden Party', bar: '#26412e', glyph: '🦋' },
  { id: 'arcade', name: 'Arcade', bar: '#05050d', glyph: '👾' },
  { id: 'champagne', name: 'Champagne', bar: '#3a2c14', glyph: '🥂' },
  { id: 'fiesta', name: 'Fiesta', bar: '#1f080c', glyph: '🪅' },
  { id: 'ocean', name: 'Ocean', bar: '#0b3550', glyph: '🌊' },
  { id: 'candy', name: 'Candy Cane', bar: '#8c0c22', glyph: '🍬' },
  { id: 'wedding', name: 'Wedding', bar: '#4a3439', glyph: '💍' },
  { id: 'july4', name: 'Independence Day', bar: '#081330', glyph: '🎆' },
  { id: 'custom', name: 'Custom', bar: '#141320', glyph: '🎉' },
].map((t) => Object.freeze(t)));

export const THEME_COUNT = THEMES.length;
export const CUSTOM_THEME = THEMES.findIndex((t) => t.id === 'custom');

const LIGHT_IDS = new Set(['confetti', 'garden', 'champagne', 'ocean', 'candy', 'wedding']);
let props = null;
let active = null;

function propNames() {
  props ??= Object.keys(customTokens(DEFAULT_STYLE));
  return props;
}

function themeIndex(index) {
  return Number.isInteger(index) && index >= 0 && index < THEME_COUNT ? index : 0;
}

// A Custom party's textures (style.texture), one per look, as [texture number, look]: 0 = plain paper grain,
// n = the texture of built-in theme n - 1. Any other stored number shows as the look its theme's texture
// belongs to, so codes from before the list was trimmed keep their pattern.
const textureNumber = (id) => (id === 'custom' ? OWN_TEXTURE : THEMES.findIndex((t) => t.id === id) + 1);
export const TEXTURE_CHOICES = Object.freeze(Object.entries(TEXTURE_LOOKS).map(([look, [id]]) => [textureNumber(id), look]));

// The texture a stored number shows as (its texture number).
export function textureChoice(texture) {
  const id = texture > OWN_TEXTURE && texture - 1 !== CUSTOM_THEME ? THEMES[texture - 1]?.id : null;
  const family = Object.values(TEXTURE_LOOKS).find((ids) => ids.includes(id));
  return family ? textureNumber(family[0]) : OWN_TEXTURE;
}

// A custom style's page texture in a scheme: the borrowed theme's texture, or '' for its own paper grain.
export function customTexture(style, scheme) {
  const n = textureChoice(style?.texture);
  return n > OWN_TEXTURE ? textureFor(THEMES[n - 1].id, scheme) : '';
}

// The style a party shows: for the Custom theme its own style when valid, else the default; null for other themes.
export function styleOf(index, style) {
  return index === CUSTOM_THEME ? cleanStyle(style) ?? cleanStyle(DEFAULT_STYLE) : null;
}

// The emoji that stands for a party in lists: its theme's glyph, or a Custom party's first chosen emoji.
export function partyGlyph(party) {
  const index = Number.isInteger(party?.theme) && THEMES[party.theme] ? party.theme : 0;
  if (index === CUSTOM_THEME) return styleOf(index, party.style)?.emoji?.[0] ?? THEMES[index].glyph;
  return THEMES[index].glyph;
}

// Sets data-theme on el and, for the Custom theme, the derived tokens as inline custom properties
// (removed for any other theme). index null clears both, so el takes its parent's theme.
// Returns the custom tokens, or null.
export function paintTheme(el, index, style) {
  if (index === null) delete el.dataset.theme;
  else el.dataset.theme = THEMES[themeIndex(index)].id;
  const custom = index === null ? null : styleOf(themeIndex(index), style);
  const tokens = custom ? customTokens(custom) : null;
  const texture = tokens && customTexture(custom, tokens['color-scheme']);
  if (texture) tokens['--texture'] = texture;
  for (const name of propNames()) {
    if (tokens) el.style.setProperty(name, tokens[name]);
    else el.style.removeProperty(name);
  }
  return tokens;
}

// Themes the whole page (<html>), its theme-color and color-scheme metas. style: party.style for the Custom theme.
export function applyTheme(index, style) {
  const i = themeIndex(index);
  const theme = THEMES[i];
  const tokens = paintTheme(document.documentElement, i, style);
  active = tokens ? styleOf(i, style) : null;
  const bar = document.querySelector('meta[name="theme-color"]');
  if (bar) bar.setAttribute('content', tokens ? tokens['--nav-bg'] : theme.bar);
  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) scheme.setAttribute('content', tokens ? tokens['color-scheme'] : LIGHT_IDS.has(theme.id) ? 'light' : 'dark');
}

// The custom style now on the page (set by applyTheme), or null when another theme is showing.
export function activeStyle() {
  return active;
}
