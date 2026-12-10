import { DEFAULT_STYLE, OWN_TEXTURE, cleanStyle, customTokens } from './custom-theme.js';
import { textureFor } from './textures.js';

// The order of THEMES is permanent: the index is stored in the party QR code. Only append.
export const THEMES = Object.freeze([
  { id: 'midnight', name: 'Midnight', bar: '#0a1219' },
  { id: 'confetti', name: 'Confetti', bar: '#2a1f3d' },
  { id: 'tiki', name: 'Tiki', bar: '#081c20' },
  { id: 'lodge', name: 'Winter Lodge', bar: '#0b1a12' },
  { id: 'spooky', name: 'Spooky', bar: '#070510' },
  { id: 'disco', name: 'Disco', bar: '#12062a' },
  { id: 'garden', name: 'Garden Party', bar: '#26412e' },
  { id: 'arcade', name: 'Arcade', bar: '#05050d' },
  { id: 'champagne', name: 'Champagne', bar: '#3a2c14' },
  { id: 'fiesta', name: 'Fiesta', bar: '#1f080c' },
  { id: 'ocean', name: 'Ocean', bar: '#0b3550' },
  { id: 'candy', name: 'Candy Cane', bar: '#8c0c22' },
  { id: 'wedding', name: 'Wedding', bar: '#4a3439' },
  { id: 'july4', name: 'Independence Day', bar: '#081330' },
  { id: 'custom', name: 'Custom', bar: '#141320' },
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

// The built-in themes whose texture a custom party can borrow, as [texture number, theme].
export const TEXTURE_THEMES = Object.freeze(THEMES.map((theme, i) => [i + 1, theme]).filter(([n]) => n - 1 !== CUSTOM_THEME));

// A custom style's page texture in a scheme: the borrowed theme's texture, or '' for its own paper grain.
export function customTexture(style, scheme) {
  const n = style?.texture ?? OWN_TEXTURE;
  return n > OWN_TEXTURE && n - 1 !== CUSTOM_THEME && THEMES[n - 1] ? textureFor(THEMES[n - 1].id, scheme) : '';
}

// The style a party shows: for the Custom theme its own style when valid, else the default; null for other themes.
export function styleOf(index, style) {
  return index === CUSTOM_THEME ? cleanStyle(style) ?? cleanStyle(DEFAULT_STYLE) : null;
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
