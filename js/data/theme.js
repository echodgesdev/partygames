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
].map((t) => Object.freeze(t)));

export const THEME_COUNT = THEMES.length;

const LIGHT_IDS = new Set(['confetti', 'garden', 'champagne', 'ocean', 'candy', 'wedding']);

export function applyTheme(index) {
  const i = Number.isInteger(index) && index >= 0 && index < THEME_COUNT ? index : 0;
  const theme = THEMES[i];
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  const bar = document.querySelector('meta[name="theme-color"]');
  if (bar) bar.setAttribute('content', theme.bar);
  const scheme = document.querySelector('meta[name="color-scheme"]');
  if (scheme) scheme.setAttribute('content', LIGHT_IDS.has(theme.id) ? 'light' : 'dark');
}
