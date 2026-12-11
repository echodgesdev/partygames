import { button, classes, div } from '../core/dom.js';
import { evt } from '../core/events.js';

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

// onLetter(A-Z) and onBack(); extra = a last row of keys: [{ text, title, extra, onPress }].
export function letterKeyboard({ onLetter, onBack, backTitle, extra = [] }) {
  const kb = div('kb');
  KEY_ROWS.forEach((letters, i) => {
    const row = div('kb-row');
    for (const letter of letters) row.append(keyButton(letter, letter, null, () => onLetter(letter)));
    if (i === KEY_ROWS.length - 1) row.append(keyButton('⌫', backTitle, 'kb-key-wide', onBack));
    kb.append(row);
  });
  if (extra.length) {
    const row = div('kb-row');
    for (const key of extra) row.append(keyButton(key.text, key.title, key.extra, key.onPress));
    kb.append(row);
  }
  return kb;
}
