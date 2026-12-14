import { button, classes, div } from '../core/dom.js';
import { evt, keys } from '../core/events.js';

// The on-screen letter keyboard every typing game shares, so they all feel the same.
export const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

// Keys never take focus, so the field or grid being typed into keeps it.
export function keyButton(text, title, extra, onPress) {
  const key = button(text, title, null);
  key.className = classes('kb-key', extra);
  key.tabIndex = -1;
  key.addEventListener(evt.mousedown, (e) => e.preventDefault());
  key.addEventListener(evt.click, onPress);
  return key;
}

// onLetter(A-Z) and onBack(); enter = { text, title, onPress } (a key before Z); extra = a last row of keys:
// [{ text, title, extra, onPress }]; keyTitle(letter) names each letter key. Every letter key has data-key.
export function letterKeyboard({ onLetter, onBack, backTitle, enter = null, keyTitle = (l) => l, extra = [] }) {
  const kb = div('kb');
  KEY_ROWS.forEach((letters, i) => {
    const row = div('kb-row');
    const last = i === KEY_ROWS.length - 1;
    if (last && enter) row.append(keyButton(enter.text, enter.title, 'kb-key-wide', enter.onPress));
    for (const letter of letters) {
      const key = keyButton(letter, keyTitle(letter), null, () => onLetter(letter));
      key.dataset.key = letter;
      row.append(key);
    }
    if (last) row.append(keyButton('⌫', backTitle, 'kb-key-wide', onBack));
    kb.append(row);
  });
  if (extra.length) {
    const row = div('kb-row');
    for (const key of extra) row.append(keyButton(key.text, key.title, key.extra, key.onPress));
    kb.append(row);
  }
  return kb;
}

// The letter key (A-Z) of a keyboard from letterKeyboard, or null.
export function keyOf(kb, letter) {
  return kb.querySelector(`[data-key="${letter}"]`);
}

// Typing on a real keyboard: one document handler. Skips fields, Ctrl/Alt/Meta, and any open dialog.
export function physicalKeys({ onLetter, onBack, onEnter = null, onArrow = null, when = () => true, signal }) {
  document.addEventListener(evt.keydown, (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]')) return;
    if (document.querySelector('dialog[open]') || !when()) return;
    let handler = null;
    if (/^[a-zA-Z]$/.test(e.key)) handler = () => onLetter(e.key.toUpperCase());
    else if (e.key === keys.backspace) handler = onBack;
    else if (e.key === keys.enter) handler = onEnter;
    else if (onArrow && [keys.arrowUp, keys.arrowDown, keys.arrowLeft, keys.arrowRight].includes(e.key)) handler = () => onArrow(e.key);
    if (!handler) return;
    e.preventDefault();
    handler();
  }, { signal });
}
