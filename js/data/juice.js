import { confetti } from '../core/confetti.js';

// The win celebration for each theme, keyed by THEMES id. null in glyphs = a paper confetti shape in theme colours.
export const JUICE = Object.freeze({
  midnight: { motion: 'fall', glyphs: ['✦', '✧', '⋆', '★'], look: 'tint', count: 36, size: [14, 26], duration: [1800, 2800] },
  confetti: { motion: 'fall' },
  tiki: { motion: 'sway', glyphs: ['🌺', '🌴', '🍍', '🥥'], count: 22, size: [22, 34], duration: [2400, 3400] },
  lodge: { motion: 'sway', glyphs: ['❄', '❅', '❆'], look: 'snow', count: 40, size: [12, 26], duration: [2800, 3800] },
  spooky: { motion: 'rise', glyphs: ['🦇', '🦇', '👻', '🕸️'], count: 18, size: [24, 38], duration: [1800, 2800] },
  disco: { motion: 'burst', glyphs: ['✨', '🪩', '⭐', null, null], count: 36, size: [14, 30], duration: [1200, 1900] },
  garden: { motion: 'sway', glyphs: ['🌸', '🌼', '🦋', '🍃'], count: 24, size: [20, 30], duration: [2600, 3600] },
  arcade: { motion: 'pop', glyphs: ['🪙', '⭐', '👾', null], count: 26, size: [16, 30], duration: [1300, 1900] },
  champagne: { motion: 'rise', glyphs: [null], look: 'bubble', count: 40, size: [8, 22], duration: [1800, 3000] },
  fiesta: { motion: 'cannon', glyphs: [null, null, null, '🎉', '🌶️'], count: 48, size: [10, 24], duration: [1600, 2400] },
  ocean: { motion: 'rise', glyphs: ['🫧', '🫧', '🐠', '🐟'], count: 24, size: [18, 32], duration: [2200, 3200] },
  candy: { motion: 'fall', glyphs: ['🍬', '🍭', '🎄', null, null], count: 36, size: [12, 28], duration: [1700, 2600] },
});

const BUZZ = [18, 40, 28]; // ms on, off, on: a short happy double tap

// Plays the celebration for the theme now on screen (data-theme on <html>, set by applyTheme),
// with a short buzz on phones that support vibration (Android; iPhones ignore it).
export function celebrate() {
  const id = globalThis.document?.documentElement.dataset.theme;
  confetti(JUICE[id] ?? JUICE.confetti);
  try {
    const nav = globalThis.navigator;
    if (nav?.userActivation?.hasBeenActive !== false) nav?.vibrate?.(BUZZ); // browsers refuse (and log) before the first tap
  } catch {
    // Vibration is best effort.
  }
}
