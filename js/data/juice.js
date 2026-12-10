import { confetti } from '../core/confetti.js';
import { haptic } from '../core/feel.js';
import { playSound } from '../core/sound.js';
import { readPref, writePref } from './prefs.js';
import { OWN_BURST } from './custom-theme.js';
import { CUSTOM_THEME, THEMES, activeStyle } from './theme.js';

const SOUND_PREF = 'sound';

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
  wedding: { motion: 'sway', glyphs: ['🤍', '🌸', '🕊️', null, null], count: 26, size: [14, 26], duration: [3000, 4000] },
  july4: { motion: 'burst', glyphs: ['🎆', '🎇', '⭐', '✨', null, null], count: 40, size: [14, 30], duration: [1300, 2000] },
  custom: { motion: 'fall', glyphs: ['🎉', '✨', null, null], count: 34, size: [16, 30], duration: [1800, 2800] },
});

// Sound is off until the player turns it on (the speaker button on game screens). Stored per phone.
export function soundOn() {
  return readPref(SOUND_PREF, false) === true;
}

export function setSoundOn(on) {
  writePref(SOUND_PREF, on === true);
}

// One game-feel moment: a haptic pattern plus, when sound is on, the matching sound.
// kinds: tap, tick, good, bad, win, warn, stamp, reveal (see HAPTICS in core/feel.js and core/sound.js).
export function feel(kind) {
  haptic(kind);
  if (soundOn()) playSound(kind);
}

// The built-in themes whose celebration a custom party can borrow, as [burst number, theme].
export const BURSTS = Object.freeze(THEMES.map((theme, i) => [i + 1, theme]).filter(([, theme]) => JUICE[theme.id] && theme.id !== THEMES[CUSTOM_THEME].id));

// A custom party's celebration: a built-in theme's when its explosion style names one,
// else its own emoji falling with a few paper pieces.
export function customJuice(style) {
  const borrowed = style?.burst > OWN_BURST ? THEMES[style.burst - 1] : null;
  if (borrowed && borrowed.id !== THEMES[CUSTOM_THEME].id && JUICE[borrowed.id]) return JUICE[borrowed.id];
  return style?.emoji?.length ? { ...JUICE.custom, glyphs: [...style.emoji, null, null] } : JUICE.custom;
}

// Plays the celebration for the theme now on screen (data-theme on <html>, set by applyTheme),
// with the win haptic and sound.
export function celebrate() {
  const id = globalThis.document?.documentElement.dataset.theme;
  confetti(id === 'custom' ? customJuice(activeStyle()) : JUICE[id] ?? JUICE.confetti);
  feel('win');
}
