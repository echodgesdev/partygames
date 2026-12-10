// The Custom theme builder under the theme grid: three colours, a logo font, up to 4 emoji, a transition, a texture and sounds.
import { cls, div, iconButton, input, label, labeledButton, plainButton, setPressed, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { confetti } from '../core/confetti.js';
import { iconId } from '../core/icons.js';
import { shuffle } from '../core/math.js';
import { SOUND_PACKS, playSound } from '../core/sound.js';
import { FONTS, MAX_EMOJI, cleanStyle, customTokens, defaultStyle, emojiIn } from '../data/custom-theme.js';
import { TRANSITIONS, customJuice, transitionOf } from '../data/juice.js';
import { TEXTURE_CHOICES, THEMES, textureChoice } from '../data/theme.js';
import { textureFor } from '../data/textures.js';
import { textField } from '../ui/controls.js';
import { tipLabel } from '../ui/parts.js';

const STR = {
  title: 'Custom',
  hint: 'Pick a background, two colors, a font for the party name, up to 4 emoji, a transition, a texture and sounds. Shades shift a little where needed so text stays easy to read; the colors you picked are kept.',
  colours: { bg: 'Background', main: 'Main Color', second: 'Second Color' },
  font: 'Font',
  emoji: (n) => `Emoji (${n} of ${MAX_EMOJI})`,
  chosen: 'Chosen Emoji',
  suggested: 'Suggested Emoji',
  addEmoji: 'Type or paste emoji',
  remove: (e) => `Remove ${e}`,
  burst: 'Transitions',
  burstHint: 'How your emoji fly across the screen when someone wins. Tap one to see it.',
  motions: { fall: 'Fall', sway: 'Sway', rise: 'Float', burst: 'Burst', pop: 'Pop', cannon: 'Cannon' },
  texture: 'Texture',
  textureHint: 'The pattern behind every screen, in your colors.',
  looks: {
    plain: 'Plain', stars: 'Stars', bubbles: 'Bubbles', dots: 'Dots', crosshatch: 'Crosshatch',
    grid: 'Grid', scanlines: 'Scanlines', stripes: 'Stripes', clouds: 'Clouds', waves: 'Waves',
  },
  shuffle: 'Shuffle emoji',
  sound: 'Sounds',
  soundHint: 'The taps, cheers and buzzers in every game (when the speaker is on). Tap one to hear it.',
  packs: { classic: 'Classic', sparkle: 'Sparkle', retro: 'Retro', marimba: 'Marimba', spooky: 'Spooky', jingle: 'Jingle', bubbly: 'Bubbly', fanfare: 'Fanfare' },
};
const PACK_GLYPHS = { classic: '🎶', sparkle: '🔔', retro: '👾', marimba: '🥁', spooky: '👻', jingle: '🛷', bubbly: '🫧', fanfare: '🎺' };
// The top line of each transition pill: a hint of the motion (the celebration itself uses the party's emoji).
const MOTION_GLYPHS = { fall: '🌧️', sway: '🍃', rise: '🎈', burst: '💥', pop: '✨', cannon: '🎉' };

// The emoji keyboard draws SUGGESTED of these at random each time it opens, and again on Shuffle.
export const EMOJI_POOL = Object.freeze([
  '🎉', '🥳', '🎈', '🎂', '🎁', '✨', '💖', '🌈', '🎶', '🦄', '🍾', '🎊', '🪩', '🎆', '🎇', '⭐', '🌟', '💫', '🔥', '💜',
  '💙', '💚', '🧡', '💛', '🌸', '🌺', '🌻', '🌼', '🍀', '🌴', '🌊', '🌙', '❄️', '⛄', '🎃', '👻', '🦇', '🍕', '🌮', '🍩',
  '🧁', '🍰', '🍭', '🍬', '🍓', '🍉', '🍹', '🥂', '🍻', '🎮', '👾', '🎲', '🎯', '🏆', '⚽', '🏀', '🎸', '🎤', '🎧', '💃',
  '🕺', '👑', '💎', '🦋', '🐝', '🐶', '🐱', '🦊', '🐼', '🐸', '🐙', '🦖', '🚀', '🛸', '🌍', '🏖️', '🎄', '🌵', '🍁', '🫧',
]);
const SUGGESTED = 11; // a row of 6, then 5 and the Shuffle button
const SWATCH_BOLD = 4; // swatches draw each texture this much stronger than the page does, so a small tile reads
const COLOURS = ['bg', 'main', 'second'];
const MOVES = { [keys.arrowLeft]: -1, [keys.arrowUp]: -1, [keys.arrowRight]: 1, [keys.arrowDown]: 1 };

// getStyle() -> the current style; onStyle(style) saves a changed one (called at most once per frame while a colour is dragged).
export function styleBuilder(getStyle, onStyle) {
  let style = cleanStyle(getStyle()) ?? defaultStyle();
  let frame = 0;
  const box = div('style-builder stack');

  function commit(now = true) {
    cancelAnimationFrame(frame);
    if (!now) {
      frame = requestAnimationFrame(() => commit(true));
      return;
    }
    onStyle({ ...style, emoji: [...style.emoji] });
    paintSwatches();
  }

  // A radio grid of two-line pills (top over name). choices: [[value, top node, name]]; get() -> the current
  // value; pick(value) changes it. Arrow keys move and pick.
  function pillGrid(name, choices, get, pick) {
    const row = div({ class: 'chips style-pills', role: 'radiogroup', 'aria-label': name });
    const pills = choices.map(([value, top, title], i) => {
      const pill = plainButton(top, 'btn chip style-pill');
      pill.append(span('style-pill-name', title));
      pill.setAttribute('role', 'radio');
      pill.setAttribute('aria-label', title);
      pill.addEventListener(evt.click, () => choose(i, false));
      return pill;
    });
    row.append(...pills);
    const at = () => Math.max(0, choices.findIndex(([value]) => value === get()));

    function choose(i, focus) {
      pick(choices[i][0]);
      render();
      if (focus) pills[i].focus();
    }

    function render() {
      const on = at();
      pills.forEach((pill, i) => {
        pill.setAttribute('aria-checked', String(i === on));
        pill.classList.toggle(cls.active, i === on);
        pill.tabIndex = i === on ? 0 : -1;
      });
    }

    row.addEventListener(evt.keydown, (e) => {
      const step = MOVES[e.key];
      if (!step) return;
      e.preventDefault();
      choose((at() + step + pills.length) % pills.length, true);
    });
    return { row, render };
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

  // Transitions (tapping one plays it with the party's emoji)
  const bursts = pillGrid(
    STR.burst,
    TRANSITIONS.map(([n, motion]) => [n, span({ class: 'style-pill-glyph', 'aria-hidden': 'true' }, MOTION_GLYPHS[motion]), STR.motions[motion]]),
    () => transitionOf(style.burst),
    (n) => {
      if (style.burst !== n) {
        style = { ...style, burst: n };
        commit();
      }
      confetti(customJuice(style));
    },
  );

  // Texture (each swatch shows a bold version of it on the party's background)
  const swatches = TEXTURE_CHOICES.map(() => span({ class: 'style-pill-swatch', 'aria-hidden': 'true' }));
  const textures = pillGrid(
    STR.texture,
    TEXTURE_CHOICES.map(([n, look], i) => [n, swatches[i], STR.looks[look]]),
    () => textureChoice(style.texture),
    (n) => {
      if (style.texture === n) return;
      style = { ...style, texture: n };
      commit();
    },
  );

  // Sounds (tapping one plays its win sound, even with the speaker off: the tap asks to hear it)
  const sounds = pillGrid(
    STR.sound,
    SOUND_PACKS.map((pack, n) => [n, span({ class: 'style-pill-glyph', 'aria-hidden': 'true' }, PACK_GLYPHS[pack]), STR.packs[pack]]),
    () => style.sound,
    (n) => {
      if (style.sound !== n) {
        style = { ...style, sound: n };
        commit();
      }
      playSound('win', SOUND_PACKS[n]);
    },
  );

  function paintSwatches() {
    const tokens = customTokens(style);
    const scheme = tokens['color-scheme'];
    swatches.forEach((swatch, i) => {
      swatch.style.backgroundColor = tokens['--bg'];
      const n = TEXTURE_CHOICES[i][0];
      swatch.style.backgroundImage = textureFor(n ? THEMES[n - 1].id : 'custom', scheme, { bold: SWATCH_BOLD });
    });
  }

  // Emoji
  const emojiLabel = div('section-label');
  const chosenRow = div({ class: 'chips style-chosen', role: 'group', 'aria-label': STR.chosen });
  const field = textField(STR.addEmoji, 'style-emoji-field', { autocomplete: 'off', enterkeyhint: 'done' });
  const suggestRow = div({ class: 'chips style-suggest', role: 'group', 'aria-label': STR.suggested });
  const shuffleBtn = iconButton(iconId.shuffle, STR.shuffle, 'chip style-emoji style-shuffle');
  let suggested = [];
  let suggestions = [];

  // A fresh random set on the keyboard (when the builder opens, and on Shuffle).
  function drawSuggestions() {
    suggested = shuffle(EMOJI_POOL).slice(0, SUGGESTED);
    suggestions = suggested.map((emoji) => {
      const chip = plainButton(emoji, 'btn chip style-emoji');
      chip.addEventListener(evt.click, () => toggle(emoji));
      return chip;
    });
    suggestRow.replaceChildren(...suggestions, shuffleBtn);
  }

  shuffleBtn.addEventListener(evt.click, () => {
    drawSuggestions();
    renderEmoji();
  });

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
      const on = style.emoji.includes(suggested[i]);
      setPressed(chip, on);
      chip.disabled = on ? style.emoji.length === 1 : full;
    });
    field.disabled = full;
  }

  // Everything back from the current style (after the theme picker reopens the panel), with a new emoji keyboard.
  function sync() {
    style = cleanStyle(getStyle()) ?? style;
    drawSuggestions();
    pickers.forEach((picker, i) => {
      picker.value = `#${style[COLOURS[i]]}`;
    });
    renderFonts();
    renderEmoji();
    bursts.render();
    textures.render();
    sounds.render();
    paintSwatches();
  }

  const fontBox = div('stack tight');
  fontBox.append(div('section-label', STR.font), fontRow);
  const emojiBox = div('stack tight style-emoji-box');
  emojiBox.append(emojiLabel, chosenRow, field, suggestRow);
  const burstBox = div('stack tight');
  burstBox.append(tipLabel(STR.burst, STR.burstHint), bursts.row);
  const textureBox = div('stack tight');
  textureBox.append(tipLabel(STR.texture, STR.textureHint), textures.row);
  const soundBox = div('stack tight');
  soundBox.append(tipLabel(STR.sound, STR.soundHint), sounds.row);
  box.append(tipLabel(STR.title, STR.hint), colourRow, fontBox, emojiBox, burstBox, textureBox, soundBox);
  sync();
  return { el: box, sync };
}
