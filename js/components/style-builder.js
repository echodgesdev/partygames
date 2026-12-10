// The Custom theme builder under the theme grid: three colours, a logo font, up to 4 emoji and an explosion style.
import { cls, div, input, label, labeledButton, plainButton, setPressed, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { confetti } from '../core/confetti.js';
import { iconId } from '../core/icons.js';
import { FONTS, MAX_EMOJI, OWN_BURST, cleanStyle, defaultStyle, emojiIn } from '../data/custom-theme.js';
import { BURSTS, JUICE, customJuice } from '../data/juice.js';
import { textField } from '../ui/controls.js';
import { tipLabel } from '../ui/parts.js';

const STR = {
  title: 'Your Style',
  hint: 'Pick a background, two colors, a font for the party name, up to 4 emoji and an explosion style. Shades shift a little where needed so text stays easy to read; the colors you picked are kept.',
  colours: { bg: 'Background', main: 'Main Color', second: 'Second Color' },
  font: 'Font',
  emoji: (n) => `Emoji (${n} of ${MAX_EMOJI})`,
  chosen: 'Chosen Emoji',
  suggested: 'Suggested Emoji',
  addEmoji: 'Type or paste emoji',
  remove: (e) => `Remove ${e}`,
  burst: 'Explosion Style',
  burstHint: 'What bursts across the screen when someone wins. Tap one to see it.',
  ownBurst: 'Your Emoji',
};
const PAPER = '🎊';

// [burst number, chip glyph, name]: the party's own emoji first, then each built-in theme's celebration.
const BURST_CHOICES = [
  [OWN_BURST, '🎉', STR.ownBurst],
  ...BURSTS.map(([n, theme]) => [n, JUICE[theme.id].glyphs?.find(Boolean) ?? PAPER, theme.name]),
];

export const SUGGESTED_EMOJI = Object.freeze(['🎉', '✨', '🎈', '🎂', '🥳', '💖', '🌟', '🔥', '🌈', '🍕', '🎶', '🏖️', '⚽', '🦄', '🍾', '🎁']);
const COLOURS = ['bg', 'main', 'second'];
const MOVES = { [keys.arrowLeft]: -1, [keys.arrowUp]: -1, [keys.arrowRight]: 1, [keys.arrowDown]: 1 };

// getStyle() -> the current style; onStyle(style) saves a changed one (called at most once per frame while a colour is dragged).
export function styleBuilder(getStyle, onStyle) {
  let style = cleanStyle(getStyle()) ?? defaultStyle();
  let frame = 0;
  const box = div('style-builder stack');

  function commit(now = true) {
    cancelAnimationFrame(frame);
    if (now) onStyle({ ...style, emoji: [...style.emoji] });
    else frame = requestAnimationFrame(() => commit(true));
  }

  // Colours
  const colourRow = div('style-colours');
  const pickers = COLOURS.map((key) => {
    const picker = input({ class: 'style-colour-input', type: 'color', 'aria-label': STR.colours[key] });
    picker.value = `#${style[key]}`;
    const onPick = () => {
      style = { ...style, [key]: picker.value.slice(1).toLowerCase() };
      commit(false);
    };
    picker.addEventListener(evt.input, onPick);
    picker.addEventListener(evt.change, () => {
      onPick();
      commit(true);
    });
    const item = label('style-colour');
    item.append(picker, span('style-colour-name', STR.colours[key]));
    colourRow.append(item);
    return picker;
  });

  // Font
  const fontRow = div({ class: 'chips style-fonts', role: 'radiogroup', 'aria-label': STR.font });
  const fonts = FONTS.map((font, i) => {
    const chip = plainButton(font.name, 'btn chip style-font');
    chip.setAttribute('role', 'radio');
    chip.style.fontFamily = font.stack;
    chip.addEventListener(evt.click, () => pickFont(i, false));
    return chip;
  });
  fontRow.append(...fonts);

  function pickFont(i, focus) {
    if (style.font !== i) {
      style = { ...style, font: i };
      commit();
    }
    renderFonts();
    if (focus) fonts[i].focus();
  }

  const onFontKey = (e) => {
    const step = MOVES[e.key];
    if (!step) return;
    e.preventDefault();
    pickFont((style.font + step + FONTS.length) % FONTS.length, true);
  };
  fontRow.addEventListener(evt.keydown, onFontKey);

  function renderFonts() {
    fonts.forEach((chip, i) => {
      chip.setAttribute('aria-checked', String(i === style.font));
      chip.classList.toggle(cls.active, i === style.font);
      chip.tabIndex = i === style.font ? 0 : -1;
    });
  }

  // Explosion style
  const burstRow = div({ class: 'chips style-bursts', role: 'radiogroup', 'aria-label': STR.burst });
  const bursts = BURST_CHOICES.map(([n, glyph, name], i) => {
    const chip = plainButton(span({ 'aria-hidden': 'true' }, glyph), 'btn chip style-burst');
    chip.append(name);
    chip.setAttribute('role', 'radio');
    chip.setAttribute('aria-label', name);
    chip.addEventListener(evt.click, () => pickBurst(i, false));
    return chip;
  });
  burstRow.append(...bursts);
  const burstAt = () => Math.max(0, BURST_CHOICES.findIndex(([n]) => n === style.burst));

  function pickBurst(i, focus) {
    const n = BURST_CHOICES[i][0];
    if (style.burst !== n) {
      style = { ...style, burst: n };
      commit();
    }
    renderBursts();
    confetti(customJuice(style));
    if (focus) bursts[i].focus();
  }

  burstRow.addEventListener(evt.keydown, (e) => {
    const step = MOVES[e.key];
    if (!step) return;
    e.preventDefault();
    pickBurst((burstAt() + step + bursts.length) % bursts.length, true);
  });

  function renderBursts() {
    const at = burstAt();
    bursts.forEach((chip, i) => {
      chip.setAttribute('aria-checked', String(i === at));
      chip.classList.toggle(cls.active, i === at);
      chip.tabIndex = i === at ? 0 : -1;
    });
  }

  // Emoji
  const emojiLabel = div('section-label');
  const chosenRow = div({ class: 'chips style-chosen', role: 'group', 'aria-label': STR.chosen });
  const field = textField(STR.addEmoji, 'style-emoji-field', { autocomplete: 'off', enterkeyhint: 'done' });
  const suggestRow = div({ class: 'chips style-suggest', role: 'group', 'aria-label': STR.suggested });
  const suggestions = SUGGESTED_EMOJI.map((emoji) => {
    const chip = plainButton(emoji, 'btn chip style-emoji');
    chip.addEventListener(evt.click, () => toggle(emoji));
    return chip;
  });
  suggestRow.append(...suggestions);

  function setEmoji(list) {
    style = { ...style, emoji: list };
    commit();
    renderEmoji();
  }

  function add(list) {
    const next = [...style.emoji];
    for (const emoji of list) {
      if (next.length < MAX_EMOJI && !next.includes(emoji)) next.push(emoji);
    }
    if (next.length !== style.emoji.length) setEmoji(next);
  }

  function remove(emoji) {
    if (style.emoji.length > 1) setEmoji(style.emoji.filter((e) => e !== emoji));
  }

  function toggle(emoji) {
    if (style.emoji.includes(emoji)) remove(emoji);
    else add([emoji]);
  }

  const onField = (e) => {
    if (e.isComposing) return;
    const found = emojiIn(field.value);
    field.value = '';
    if (found.length) add(found);
  };
  field.addEventListener(evt.input, onField);

  function chosenChip(emoji) {
    const chip = labeledButton(iconId.xmark, span({ 'aria-hidden': 'true' }, emoji), 'chip style-emoji style-chosen-chip');
    chip.setAttribute('aria-label', STR.remove(emoji));
    chip.disabled = style.emoji.length === 1;
    chip.addEventListener(evt.click, () => remove(emoji));
    return chip;
  }

  function renderEmoji() {
    const full = style.emoji.length >= MAX_EMOJI;
    emojiLabel.textContent = STR.emoji(style.emoji.length);
    chosenRow.replaceChildren(...style.emoji.map(chosenChip));
    suggestions.forEach((chip, i) => {
      const on = style.emoji.includes(SUGGESTED_EMOJI[i]);
      setPressed(chip, on);
      chip.disabled = on ? style.emoji.length === 1 : full;
    });
    field.disabled = full;
  }

  // Everything back from the current style (after the theme picker reopens the panel).
  function sync() {
    style = cleanStyle(getStyle()) ?? style;
    pickers.forEach((picker, i) => {
      picker.value = `#${style[COLOURS[i]]}`;
    });
    renderFonts();
    renderEmoji();
    renderBursts();
  }

  const fontBox = div('stack tight');
  fontBox.append(div('section-label', STR.font), fontRow);
  const emojiBox = div('stack tight style-emoji-box');
  emojiBox.append(emojiLabel, chosenRow, field, suggestRow);
  const burstBox = div('stack tight');
  burstBox.append(tipLabel(STR.burst, STR.burstHint), burstRow);
  box.append(tipLabel(STR.title, STR.hint), colourRow, fontBox, emojiBox, burstBox);
  sync();
  return { el: box, sync };
}
