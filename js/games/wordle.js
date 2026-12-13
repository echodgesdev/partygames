import { button, classes, div, iconButton, input, ol, li, p, span, strong } from '../core/dom.js';
import { endGame, liveRegion, shake } from '../ui/game-kit.js';
import { wait } from '../core/feel.js';
import { celebrate, feel } from '../data/juice.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { packTotal } from '../data/packs.js';
import { packPicker } from './pack-picker.js';
import {
  MARK, MAX_GUESSES, MAX_LEN, MIN_LEN,
  bestWord, cleanWord, currentStatus, done, guessesUsed, shareText, guessAnnouncement, keyMarksFor, nextRound, normalizeState, progress, scoreGuess, solvedCount, submitGuess,
  summaryText, tileLabel, validateWords,
} from './wordle-logic.js';

const STR = {
  round: (n, total) => `Round ${n} of ${total}`,
  tooShort: 'Not enough letters',
  won: ['Genius!', 'Magnificent!', 'Impressive!', 'Awesome!', 'Great!', 'Phew!'],
  lost: 'Out of guesses. The word was',
  next: 'Next Round',
  seeResults: 'See Results',
  solvedOf: (n, total) => `You Solved ${n} Of ${total}`,
  statSolved: 'Words Solved',
  statGuesses: 'Guesses Used',
  statBest: 'Best Word',
  best: (word, n) => `${word} in ${n}`,
  missed: 'Missed',
  guessesUsed: (n) => (n === 1 ? '1 guess' : `${n} guesses`),
  enter: 'Enter',
  backspace: 'Backspace',
  keyTitle: (letter) => letter,
  noWords: 'No words yet.',
  wordLabel: (n) => `Word ${n}`,
  letters: (n) => (n === 1 ? '1 letter' : `${n} letters`),
  badLength: `Use ${MIN_LEN} to ${MAX_LEN} letters`,
  add: 'Add Word',
  remove: 'Remove word',
  up: 'Move up',
  down: 'Move down',
  hint: 'Guests get 6 guesses per word. Any letters are accepted as a guess.',
  answerRound: (n) => `Round ${n}`,
  noAnswers: 'No words yet.',
};

const KEYBOARD = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const CLASS = { [MARK.correct]: 'wordle-c', [MARK.present]: 'wordle-p', [MARK.absent]: 'wordle-a' };
const FLIP_CLASS = 'wordle-flip';
const POP_CLASS = 'wordle-pop';
const WAVE_CLASS = 'wordle-wave';
const MESSAGE_MS = 1600;
const FLIP_STEP_MS = 250;
const FLIP_HALF_MS = 250;
const WAVE_STEP_MS = 70;

function blank() {
  return { w: [] };
}

function validate(def) {
  const own = words(def);
  if (!own.length && packTotal(def, 'wordle') > 0) return [];
  return validateWords(def?.w);
}

function words(def) {
  return Array.isArray(def?.w) ? def.w : [];
}

function editor(def, onChange) {
  let list = [...words(def)];
  let k = Array.isArray(def?.k) ? def.k : null;
  const box = div('stack wordle-editor');
  const rows = ol('wordle-edit-list');
  const add = button(STR.add, STR.add, 'primary');
  const picker = packPicker({
    type: 'wordle',
    value: k,
    max: Infinity,
    step: 1,
    start: 5,
    onChange: (next) => {
      k = next;
      commit();
    },
  });

  function commit() {
    const out = { w: [...list] };
    if (k) out.k = k;
    onChange(out);
  }

  function renderRows() {
    rows.replaceChildren(...list.map((word, i) => editRow(word, i)));
    if (!list.length) rows.replaceChildren(li('muted', STR.noWords));
  }

  function editRow(word, i) {
    const field = input({ class: 'field wordle-field', type: 'text', value: word, 'aria-label': STR.wordLabel(i + 1), autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' });
    const count = span('wordle-count');
    const refresh = () => {
      const n = list[i].length;
      count.textContent = STR.letters(n);
      const bad = n < MIN_LEN || n > MAX_LEN;
      count.classList.toggle('text-danger', bad);
      field.classList.toggle('over', bad);
      count.title = bad ? STR.badLength : '';
    };
    field.addEventListener(evt.input, () => {
      const clean = cleanWord(field.value);
      if (field.value !== clean) field.value = clean;
      list[i] = clean;
      refresh();
      commit();
    });
    const up = iconButton(iconId.chevronUp, STR.up);
    const down = iconButton(iconId.chevronDown, STR.down);
    const remove = iconButton(iconId.xmark, STR.remove);
    up.disabled = i === 0;
    down.disabled = i === list.length - 1;
    up.addEventListener(evt.click, () => move(i, -1));
    down.addEventListener(evt.click, () => move(i, 1));
    remove.addEventListener(evt.click, () => {
      list.splice(i, 1);
      renderRows();
      commit();
    });
    refresh();
    const item = li('wordle-edit-row');
    const tools = div('wordle-edit-tools');
    tools.append(up, down, remove);
    const main = div('wordle-edit-main');
    main.append(field, count);
    item.append(main, tools);
    return item;
  }

  function move(i, by) {
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    renderRows();
    commit();
  }

  add.addEventListener(evt.click, () => {
    list.push('');
    renderRows();
    commit();
    rows.querySelectorAll('input')[list.length - 1]?.focus();
  });

  renderRows();
  box.append(picker.el, rows, add);
  return box;
}

function tile(letter, mark, row, col) {
  const node = div(classes('wordle-tile', mark && CLASS[mark], letter && 'wordle-filled'), letter);
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', tileLabel(row, col, letter, mark));
  return node;
}

function play(root, ctx) {
  const def = { w: words(ctx.def) };
  let state = normalizeState(def, ctx.state);
  let cur = '';
  let message = '';
  let flipRow = -1;
  let timer = 0;
  let disposed = false;
  const abort = new AbortController();
  const box = div('wordle');
  const live = liveRegion();
  root.replaceChildren(box, live.el);

  if (!def.w.length) {
    box.append(p('muted wordle-msg', STR.noWords));
    return () => {};
  }

  const status = () => currentStatus(def, state);
  const answer = () => def.w[state.r];

  function say(text, sticky) {
    message = text;
    clearTimeout(timer);
    if (text && !sticky) {
      timer = setTimeout(() => {
        message = '';
        if (!disposed && msg) msg.textContent = '';
      }, MESSAGE_MS);
    }
    if (msg) msg.textContent = text;
  }

  let msg = null;
  let gridEl = null;
  let keyEls = {};

  function render() {
    if (status() === 'finished') {
      renderResults();
      return;
    }
    const len = answer().length;
    const guesses = state.g[state.r];
    const st = status();
    const head = div('wordle-head');
    head.append(span('wordle-round', STR.round(state.r + 1, def.w.length)));
    msg = p('wordle-msg', message);
    msg.setAttribute('aria-hidden', 'true');

    gridEl = div('wordle-grid');
    gridEl.setAttribute('role', 'group');
    gridEl.setAttribute('aria-label', STR.round(state.r + 1, def.w.length));
    gridEl.style.setProperty('--len', String(len));
    for (let r = 0; r < MAX_GUESSES; r++) {
      const row = div('wordle-row');
      if (r < guesses.length) {
        const marks = scoreGuess(guesses[r], answer());
        for (let c = 0; c < len; c++) {
          const t = tile(guesses[r][c], marks[c], r + 1, c + 1);
          if (r === flipRow) {
            const wave = st === 'won' && r === guesses.length - 1;
            t.classList.add(wave ? WAVE_CLASS : FLIP_CLASS);
            t.style.animationDelay = wave ? `${c * FLIP_STEP_MS}ms, ${len * FLIP_STEP_MS + c * WAVE_STEP_MS}ms` : `${c * FLIP_STEP_MS}ms`;
          }
          row.append(t);
        }
      } else if (r === guesses.length && st === 'playing') {
        row.dataset.current = '1';
        for (let c = 0; c < len; c++) row.append(tile(cur[c] ?? '', null, r + 1, c + 1));
      } else {
        for (let c = 0; c < len; c++) row.append(tile('', null, r + 1, c + 1));
      }
      gridEl.append(row);
    }
    flipRow = -1;

    box.replaceChildren(head, msg, gridEl);
    if (st === 'playing') {
      box.append(renderKeyboard(keyMarksFor(guesses, answer())));
    } else {
      box.append(renderEnd(st));
    }
  }

  function renderKeyboard(marks) {
    const kb = div('wordle-kb');
    keyEls = {};
    KEYBOARD.forEach((letters, i) => {
      const row = div('wordle-kb-row');
      if (i === 2) row.append(keyButton(STR.enter, STR.enter, 'wordle-key-wide', onEnter));
      for (const letter of letters) {
        const k = keyButton(letter, STR.keyTitle(letter), classes(marks[letter] && CLASS[marks[letter]]), () => onLetter(letter));
        keyEls[letter] = k;
        row.append(k);
      }
      if (i === 2) row.append(keyButton('⌫', STR.backspace, 'wordle-key-wide', onBack));
      kb.append(row);
    });
    return kb;
  }

  function keyButton(text, title, extra, handler) {
    const k = button(text, title, null);
    k.className = classes('wordle-key', extra);
    k.tabIndex = -1;
    k.addEventListener(evt.mousedown, (e) => e.preventDefault());
    k.addEventListener(evt.click, handler);
    return k;
  }

  function renderEnd(st) {
    const panel = div('wordle-end');
    const last = state.r === def.w.length - 1;
    if (st === 'won') {
      const n = state.g[state.r].length;
      panel.append(p('wordle-end-line text-ok', STR.won[n - 1] ?? STR.won[0]));
    } else {
      const line = p('wordle-end-line');
      line.append(`${STR.lost} `, strong(null, answer()));
      panel.append(line);
    }
    const next = button(last ? STR.seeResults : STR.next, last ? STR.seeResults : STR.next, 'primary');
    next.addEventListener(evt.click, () => {
      state = nextRound(def, state);
      cur = '';
      say('');
      ctx.save(state);
      render();
    });
    panel.append(next);
    return panel;
  }

  function renderResults() {
    const total = def.w.length;
    const wrap = div('wordle-results');
    const solved = solvedCount(def, state);
    const best = bestWord(def, state);
    const stats = [{ label: STR.statSolved, value: solved }, { label: STR.statGuesses, value: guessesUsed(def, state) }];
    if (best) stats.push({ label: STR.statBest, value: STR.best(best.word, best.guesses) });
    wrap.append(endGame({
      glyph: solved === total ? '🏆' : '🔤',
      title: STR.solvedOf(solved, total),
      sub: ctx.partyName ?? '',
      stats,
      share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}Wordle`, text: shareText(def, state, ctx.partyName ?? '') },
    }));
    const list = ol('wordle-result-list');
    def.w.forEach((word, i) => {
      const used = state.g[i].length;
      const won = state.g[i].includes(word);
      const item = li(classes('wordle-result', won ? 'wordle-result-won' : 'wordle-result-lost'));
      item.append(span('wordle-result-round', STR.answerRound(i + 1)), span('wordle-result-word', word), span('wordle-result-used', won ? STR.guessesUsed(used) : STR.missed));
      list.append(item);
    });
    wrap.append(list);
    box.replaceChildren(wrap);
  }

  function currentRowEl() {
    return gridEl?.querySelector('[data-current]');
  }

  function paintCurrent() {
    const row = currentRowEl();
    if (!row) return;
    const rowNo = state.g[state.r].length + 1;
    [...row.children].forEach((t, c) => {
      t.textContent = cur[c] ?? '';
      t.setAttribute('aria-label', tileLabel(rowNo, c + 1, cur[c] ?? '', null));
      t.classList.toggle('wordle-filled', Boolean(cur[c]));
    });
  }

  function onLetter(letter) {
    if (status() !== 'playing' || cur.length >= answer().length) return;
    cur += letter;
    feel('tap');
    paintCurrent();
    const t = currentRowEl()?.children[cur.length - 1];
    if (t) {
      t.classList.remove(POP_CLASS);
      void t.offsetWidth;
      t.classList.add(POP_CLASS);
    }
  }

  function onBack() {
    if (status() !== 'playing') return;
    cur = cur.slice(0, -1);
    feel('tap');
    paintCurrent();
  }

  function onEnter() {
    if (status() !== 'playing') return;
    const next = cur.length === answer().length ? submitGuess(def, state, cur) : null;
    if (!next) {
      say(STR.tooShort);
      live.say(STR.tooShort);
      feel('bad');
      const row = currentRowEl();
      if (row) shake(row);
      return;
    }
    state = next;
    cur = '';
    const rowNo = state.g[state.r].length;
    flipRow = rowNo - 1;
    say('');
    ctx.save(state);
    render();
    const guess = state.g[state.r][rowNo - 1];
    let spoken = guessAnnouncement(rowNo, guess, scoreGuess(guess, answer()));
    if (status() === 'won') spoken += `. ${STR.won[rowNo - 1] ?? STR.won[0]}`;
    else if (status() === 'lost') spoken += `. ${STR.lost} ${answer()}`;
    live.say(spoken);
    reveal(def.w[state.r].length, status(), state.r === def.w.length - 1);
  }

  async function reveal(len, st, lastRound) {
    for (let c = 0; c < len; c++) {
      await wait(c ? FLIP_STEP_MS : FLIP_HALF_MS, abort.signal);
      if (disposed) return;
      feel('tick');
    }
    await wait(FLIP_HALF_MS, abort.signal);
    if (disposed) return;
    if (st === 'won') {
      if (lastRound) celebrate();
      else feel('good');
    }
    else if (st === 'lost') feel('warn');
  }

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key === keys.enter) {
      if (status() === 'playing') {
        e.preventDefault();
        onEnter();
      }
    } else if (e.key === keys.backspace) {
      if (status() === 'playing') {
        e.preventDefault();
        onBack();
      }
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      onLetter(e.key.toUpperCase());
    }
  };
  document.addEventListener(evt.keydown, onKey, { signal: abort.signal });

  render();
  return () => {
    disposed = true;
    clearTimeout(timer);
    abort.abort();
  };
}

function answerKey(def) {
  const list = words(def);
  const box = div('stack');
  if (!list.length) {
    box.append(p('muted', STR.noAnswers));
    return box;
  }
  const items = ol('wordle-result-list');
  list.forEach((word, i) => {
    const item = li('wordle-result');
    item.append(span('wordle-result-round', STR.answerRound(i + 1)), span('wordle-result-word', word));
    items.append(item);
  });
  box.append(items);
  return box;
}

function summary(def, state) {
  return summaryText({ w: words(def) }, state);
}

export default {
  type: 'wordle',
  label: 'Wordle',
  help: STR.hint,
  icon: '🔤',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
  progress,
};
