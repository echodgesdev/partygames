import { button, classes, cls, div, h3, iconButton, input, labeledButton, li, ol, p, plainButton, span, strong } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { TIMING } from '../core/feel.js';
import { endGame, liveRegion, shake } from '../ui/game-kit.js';
import { clockTime } from '../core/time.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { letterKeyboard } from '../ui/keyboard.js';
import { toast } from '../ui/toast.js';
import { packTotal } from '../data/packs.js';
import { packPicker } from './pack-picker.js';
import {
  DIRS, EMPTY, MAX_CLUE, MAX_LEN, MAX_WORDS, MIN_LEN, MIN_WORDS,
  cellLabel, cleanAnswer, done as isDone, entriesAt, entryAt, entryCorrect, entryFilled, filledCount, isSolved, layout, layoutFor, letterTotal,
  normalizeState, progress, setLetter, shareText, summaryText, validateDef, wrongCells,
} from './crossword-logic.js';

const STR = {
  hint: 'Type each answer and a short clue. The answers cross each other automatically, so use words that share letters. Spaces and punctuation are dropped (ICE CREAM becomes ICECREAM).',
  answer: 'Answer',
  clue: 'Clue',
  answerLabel: (n) => `Answer ${n}`,
  clueLabel: (n) => `Clue ${n}`,
  add: 'Add Word',
  remove: 'Remove word',
  letters: (n) => (n === 1 ? '1 letter' : `${n} letters`),
  badLength: `Use ${MIN_LEN} to ${MAX_LEN} letters`,
  fit: (n, total) => `${n} of ${total} words fit`,
  needMore: (n) => `Add at least ${n} words`,
  noCross: (list) => `Does not cross: ${list.join(', ')}`,
  previewLabel: 'Grid preview',
  gridLabel: 'Crossword grid',
  across: 'Across',
  down: 'Down',
  check: 'Check',
  checkTitle: 'Check my letters',
  progress: (n, total) => `${n}/${total} letters`,
  wrong: (n) => (n === 1 ? '1 letter is wrong' : `${n} letters are wrong`),
  allGood: 'No mistakes so far',
  empty: 'This crossword has no words yet.',
  done: 'Solved! Every word is right.',
  doneSub: 'Nice work, word wizard.',
  statTime: 'Time',
  statWords: 'Words',
  statChecks: 'Checks Used',
  prev: 'Previous clue',
  next: 'Next clue',
  backspace: 'Backspace',
  clueName: (n, dir) => `${n} ${dir === 'across' ? 'Across' : 'Down'}`,
  solvedLive: 'Puzzle solved. Every word is right.',
  unplaced: (list) => `Not in the grid (no crossing): ${list.join(', ')}`,
};

const WRONG_MS = 2200;
const START_ROWS = 3;
const POP_CLASS = 'crossword-pop';
const FLASH_CLASS = 'crossword-flash';
const ARROWS = {
  [keys.arrowLeft]: ['across', -1],
  [keys.arrowRight]: ['across', 1],
  [keys.arrowUp]: ['down', -1],
  [keys.arrowDown]: ['down', 1],
};

function blank() {
  return { w: [] };
}

function validate(def) {
  return validateDef(def);
}

function rawWords(def) {
  return (Array.isArray(def?.w) ? def.w : []).filter(Array.isArray).map(([a, c]) => ({ a: cleanAnswer(a), c: String(c ?? '') }));
}

// The grid as static squares (no buttons): used by the editor preview and the answer key.
function staticGrid(lay, extra) {
  const grid = div(classes('crossword-grid', extra));
  grid.setAttribute('aria-hidden', 'true');
  grid.style.setProperty('--cw-cols', String(lay.cols));
  grid.style.setProperty('--cw-rows', String(lay.rows));
  const numbers = numberMap(lay);
  lay.cells.forEach((letter, i) => {
    if (!letter) {
      grid.append(div('crossword-void'));
      return;
    }
    const cell = div('crossword-cell');
    if (numbers.has(i)) cell.append(span('crossword-num', String(numbers.get(i))));
    cell.append(span('crossword-letter', letter));
    grid.append(cell);
  });
  return grid;
}

function numberMap(lay) {
  const map = new Map();
  for (const e of lay.entries) map.set(e.cells[0], e.number);
  return map;
}

const filledCount0 = (rows) => rows.filter((r) => r.a || r.c.trim()).length;

function editor(def, onChange) {
  const rows = rawWords(def);
  while (rows.length < START_ROWS) rows.push({ a: '', c: '' });
  const box = div('stack crossword-editor');
  const list = ol('crossword-edit-list');
  const add = labeledButton(iconId.plus, STR.add, 'crossword-add');
  const status = p('crossword-fit');
  const preview = div({ class: 'crossword-preview', 'aria-label': STR.previewLabel });
  const answerFields = [];
  let pack = Array.isArray(def?.k) ? def.k : null;
  const picker = packPicker({
    type: 'crossword',
    value: pack,
    max: MAX_WORDS - filledCount0(rows),
    step: 1,
    start: 12,
    onChange: (k) => {
      pack = k;
      commit();
    },
  });

  function packSize() {
    return packTotal({ k: pack }, 'crossword');
  }

  function filled() {
    return rows.filter((r) => r.a || r.c.trim());
  }

  function commit() {
    const next = { w: filled().map((r) => [r.a, r.c.trim()]) };
    if (pack) next.k = pack;
    onChange(next);
    refresh();
  }

  function refresh() {
    const used = filled();
    picker.setMax(MAX_WORDS - used.length);
    const lay = layout(used.map((r) => [r.a, r.c]));
    const good = used.filter((r) => r.a.length >= MIN_LEN && r.a.length <= MAX_LEN);
    const missing = new Set(lay.unplaced.filter((w) => w.answer.length >= MIN_LEN).map((w) => used[w.index]));
    rows.forEach((row, i) => answerFields[i]?.classList.toggle('crossword-miss', missing.has(row)));
    const placedCount = good.length - missing.size;
    const lines = [];
    if (good.length + (pack ? packSize() : 0) < MIN_WORDS) lines.push(span('text-warn', STR.needMore(MIN_WORDS)));
    else lines.push(span(missing.size ? 'text-warn' : 'text-ok', STR.fit(placedCount, good.length)));
    if (missing.size) lines.push(span('crossword-fit-miss', STR.noCross([...missing].map((r) => r.a))));
    status.replaceChildren(...lines);
    preview.replaceChildren(...(lay.cells.length ? [staticGrid(lay, 'crossword-mini')] : []));
    add.disabled = rows.length >= MAX_WORDS;
  }

  function editRow(row, i) {
    const item = li('crossword-edit-row');
    const top = div('crossword-edit-top');
    const answer = input({ class: 'field crossword-answer', type: 'text', placeholder: STR.answer, 'aria-label': STR.answerLabel(i + 1), autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'next' });
    answer.value = row.a;
    const count = span('crossword-count');
    const remove = iconButton(iconId.trashCan, STR.remove);
    const clue = input({ class: 'field crossword-clue-field', type: 'text', placeholder: STR.clue, 'aria-label': STR.clueLabel(i + 1), maxlength: MAX_CLUE, autocomplete: 'off', enterkeyhint: 'next' });
    clue.value = row.c;
    const paintCount = () => {
      const n = row.a.length;
      count.textContent = n ? String(n) : '';
      const bad = n > 0 && (n < MIN_LEN || n > MAX_LEN);
      answer.classList.toggle(cls.over, bad);
      count.classList.toggle('text-danger', bad);
      count.title = bad ? STR.badLength : STR.letters(n);
    };
    answer.addEventListener(evt.input, () => {
      const clean = cleanAnswer(answer.value).slice(0, MAX_LEN);
      if (answer.value !== clean) answer.value = clean;
      row.a = clean;
      paintCount();
      commit();
    });
    answer.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      clue.focus();
    });
    clue.addEventListener(evt.input, () => {
      row.c = clue.value;
      commit();
    });
    clue.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      const next = list.querySelectorAll('.crossword-answer')[i + 1];
      if (next) next.focus();
      else addRow();
    });
    remove.addEventListener(evt.click, () => {
      rows.splice(rows.indexOf(row), 1);
      if (!rows.length) rows.push({ a: '', c: '' });
      renderRows();
      commit();
    });
    paintCount();
    answerFields[i] = answer;
    top.append(answer, count, remove);
    item.append(top, clue);
    return item;
  }

  function renderRows() {
    answerFields.length = 0;
    list.replaceChildren(...rows.map(editRow));
  }

  function addRow() {
    if (rows.length >= MAX_WORDS) return;
    rows.push({ a: '', c: '' });
    renderRows();
    refresh();
    list.querySelectorAll('.crossword-answer')[rows.length - 1]?.focus();
  }

  add.addEventListener(evt.click, addRow);
  renderRows();
  refresh();
  box.append(picker.el, status, preview, list, add);
  return box;
}

function play(root, ctx) {
  const lay = layoutFor(ctx.def);
  const box = div('crossword');
  const live = liveRegion();
  root.replaceChildren(box, live.el);
  if (!lay.entries.length) {
    box.append(p('muted', STR.empty));
    return () => {};
  }

  const total = letterTotal(lay);
  const numbers = numberMap(lay);
  const start = normalizeState(lay, ctx.state);
  let guess = start.g;
  let done = start.done;
  let spent = start.t;
  let checks = start.k;
  let since = 0;
  let cur = lay.entries[0].cells[0];
  let dir = lay.entries[0].dir;
  let wrongTimer = 0;
  const abort = new AbortController();

  const progress = span('crossword-progress');
  const check = button(STR.check, STR.checkTitle, 'crossword-check');
  const head = div('crossword-head');
  head.append(progress, check);

  const grid = div({ class: 'crossword-grid', role: 'group', 'aria-label': STR.gridLabel });
  grid.style.setProperty('--cw-cols', String(lay.cols));
  grid.style.setProperty('--cw-rows', String(lay.rows));
  const cellEls = lay.cells.map((letter, i) => {
    if (!letter) {
      const v = div('crossword-void');
      grid.append(v);
      return null;
    }
    const cell = plainButton('', 'crossword-cell');
    const num = numbers.has(i) ? span('crossword-num', String(numbers.get(i))) : null;
    const text = span('crossword-letter');
    cell.replaceChildren(...[num, text].filter(Boolean));
    cell.addEventListener(evt.mousedown, (e) => e.preventDefault());
    cell.addEventListener(evt.click, () => onCell(i));
    grid.append(cell);
    return cell;
  });

  const clueEls = [];
  const lists = div('crossword-lists');
  for (const d of DIRS) {
    const group = div('crossword-list');
    const items = ol('crossword-clues');
    lay.entries.forEach((e, idx) => {
      if (e.dir !== d) return;
      const btn = plainButton('', 'crossword-clue-item');
      btn.append(span('crossword-clue-num', String(e.number)), span('crossword-clue-text', e.clue));
      btn.addEventListener(evt.click, () => jumpTo(idx));
      const item = li(null);
      item.append(btn);
      items.append(item);
      clueEls[idx] = btn;
    });
    if (items.children.length) {
      group.append(h3('crossword-list-title', d === 'across' ? STR.across : STR.down), items);
      lists.append(group);
    }
  }

  const clueName = strong('crossword-bar-name');
  const clueText = span('crossword-bar-text');
  const clueBox = div({ class: 'crossword-bar-clue', 'aria-live': 'polite' });
  clueBox.append(clueName, clueText);
  const prev = iconButton(iconId.chevronLeft, STR.prev, 'crossword-bar-btn');
  const next = iconButton(iconId.chevronRight, STR.next, 'crossword-bar-btn');
  prev.addEventListener(evt.click, () => step(-1));
  next.addEventListener(evt.click, () => step(1));
  const bar = div('crossword-bar');
  bar.append(prev, clueBox, next);
  const dock = div('crossword-dock');
  dock.append(bar, letterKeyboard({ onLetter, onBack, backTitle: STR.backspace }));

  let donePanel = null;
  let winning = false; // true only while the solving keystroke draws the card, so a re-render never celebrates

  function elapsed() {
    return spent + (since ? Date.now() - since : 0);
  }

  function resultsPanel(win) {
    const stats = [];
    if (spent > 0) stats.push({ label: STR.statTime, value: clockTime(spent) });
    stats.push({ label: STR.statWords, value: lay.entries.length });
    if (checks) stats.push({ label: STR.statChecks, value: checks });
    return endGame({
      win,
      glyph: '✏️',
      title: STR.done,
      sub: STR.doneSub,
      stats,
      share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}Crossword`, text: shareText(ctx.partyName ?? '', spent, checks) },
    });
  }

  box.append(head, grid, lists);

  function activeIndex() {
    return entryAt(lay, cur, dir);
  }

  function paint() {
    const idx = activeIndex();
    const entry = lay.entries[idx];
    const word = new Set(done ? [] : entry.cells);
    cellEls.forEach((cell, i) => {
      if (!cell) return;
      const letter = guess[i] === EMPTY ? '' : guess[i];
      cell.lastChild.textContent = letter;
      cell.classList.toggle('crossword-word', word.has(i));
      cell.classList.toggle(cls.active, !done && i === cur);
      cell.setAttribute('aria-label', cellLabel(lay, i, dir, letter));
      cell.tabIndex = i === cur && !done ? 0 : -1;
    });
    clueEls.forEach((btn, i) => {
      btn.classList.toggle(cls.active, !done && i === idx);
      btn.classList.toggle(cls.done, entryFilled(lay.entries[i], guess));
    });
    if (grid.contains(document.activeElement) && cellEls[cur] && document.activeElement !== cellEls[cur]) cellEls[cur].focus({ preventScroll: true });
    clueName.textContent = STR.clueName(entry.number, entry.dir);
    clueText.textContent = entry.clue;
    progress.textContent = STR.progress(filledCount(lay, guess), total);
    grid.classList.toggle(cls.done, done);
    check.hidden = done;
    if (done) {
      dock.remove();
      if (!donePanel) {
        donePanel = resultsPanel(winning);
        grid.after(donePanel);
      }
    } else if (!dock.isConnected) {
      box.append(dock);
    }
  }

  function save() {
    const state = { g: guess };
    const ms = Math.round(elapsed());
    if (ms) state.t = ms;
    if (checks) state.k = checks;
    if (done) state.d = 1;
    ctx.save(state);
  }

  function onCell(i) {
    if (done) return;
    feel('tap');
    if (i === cur) {
      const other = dir === 'across' ? 'down' : 'across';
      if (entriesAt(lay, i)[other] >= 0) dir = other;
    } else {
      cur = i;
      if (entriesAt(lay, i)[dir] < 0) dir = dir === 'across' ? 'down' : 'across';
    }
    paint();
  }

  function jumpTo(idx) {
    if (done) return;
    const entry = lay.entries[idx];
    dir = entry.dir;
    cur = entry.cells.find((i) => guess[i] === EMPTY) ?? entry.cells[0];
    paint();
    if (dock.isConnected) cellEls[cur]?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }

  function step(by) {
    const n = lay.entries.length;
    jumpTo((activeIndex() + by + n) % n);
  }

  function onLetter(letter) {
    if (done) return;
    if (!since) since = Date.now();
    feel('tap');
    const open = Object.values(entriesAt(lay, cur)).filter((n) => n >= 0 && !entryCorrect(lay, lay.entries[n], guess));
    guess = setLetter(guess, cur, letter);
    const cell = cellEls[cur];
    cell.classList.remove(POP_CLASS, 'crossword-wrong');
    void cell.offsetWidth;
    cell.classList.add(POP_CLASS);
    const entry = lay.entries[activeIndex()];
    const at = entry.cells.indexOf(cur);
    if (at < entry.cells.length - 1) cur = entry.cells[at + 1];
    const finished = open.filter((n) => entryCorrect(lay, lay.entries[n], guess));
    if (isSolved(lay, guess)) {
      spent = Math.round(elapsed());
      since = 0;
      done = true;
      save();
      winning = true;
      paint();
      winning = false;
      live.say(STR.solvedLive);
      return;
    }
    save();
    paint();
    if (finished.length) flash(finished);
  }

  function flash(entries) {
    feel('good');
    for (const n of entries) {
      lay.entries[n].cells.forEach((i, at) => {
        const cell = cellEls[i];
        cell.classList.remove(FLASH_CLASS);
        void cell.offsetWidth;
        cell.style.setProperty('--flash-delay', `${at * TIMING.stagger}ms`);
        cell.classList.add(FLASH_CLASS);
      });
    }
  }

  function onBack() {
    if (done) return;
    feel('tap');
    if (guess[cur] === EMPTY) {
      const entry = lay.entries[activeIndex()];
      const at = entry.cells.indexOf(cur);
      if (at > 0) cur = entry.cells[at - 1];
    }
    guess = setLetter(guess, cur, EMPTY);
    cellEls[cur].classList.remove('crossword-wrong');
    save();
    paint();
  }

  function move(axis, by) {
    if (done) return;
    const r = Math.floor(cur / lay.cols);
    const c = cur % lay.cols;
    let [rr, cc] = axis === 'across' ? [r, c + by] : [r + by, c];
    while (rr >= 0 && rr < lay.rows && cc >= 0 && cc < lay.cols) {
      const i = rr * lay.cols + cc;
      if (lay.cells[i]) {
        cur = i;
        if (entriesAt(lay, i)[axis] >= 0) dir = axis;
        else if (entriesAt(lay, i)[dir] < 0) dir = axis === 'across' ? 'down' : 'across';
        paint();
        return;
      }
      if (axis === 'across') cc += by;
      else rr += by;
    }
  }

  const onCheck = () => {
    const wrong = wrongCells(lay, guess);
    checks++;
    save();
    feel(wrong.length ? 'bad' : 'good');
    clearTimeout(wrongTimer);
    cellEls.forEach((cell) => cell?.classList.remove('crossword-wrong'));
    for (const i of wrong) cellEls[i].classList.add('crossword-wrong');
    if (wrong.length) shake(grid);
    wrongTimer = setTimeout(() => cellEls.forEach((cell) => cell?.classList.remove('crossword-wrong')), WRONG_MS);
    toast(wrong.length ? STR.wrong(wrong.length) : STR.allGood);
  };
  check.addEventListener(evt.click, onCheck);

  const onKey = (e) => {
    if (done || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.target?.closest?.('input, textarea, select, dialog')) return;
    if (e.key === keys.backspace) {
      e.preventDefault();
      onBack();
    } else if (ARROWS[e.key]) {
      e.preventDefault();
      move(...ARROWS[e.key]);
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      e.preventDefault();
      onLetter(e.key.toUpperCase());
    }
  };
  document.addEventListener(evt.keydown, onKey, { signal: abort.signal });

  paint();
  return () => {
    clearTimeout(wrongTimer);
    abort.abort();
  };
}

function answerKey(def) {
  const lay = layoutFor(def);
  const box = div('stack crossword-key-view');
  if (!lay.entries.length) {
    box.append(p('muted', STR.empty));
    return box;
  }
  box.append(staticGrid(lay, 'crossword-solution'));
  for (const d of DIRS) {
    const entries = lay.entries.filter((e) => e.dir === d);
    if (!entries.length) continue;
    const items = ol('crossword-clues');
    for (const e of entries) {
      const item = li('crossword-key-item');
      item.append(span('crossword-clue-num', String(e.number)), span('crossword-clue-text', e.clue), span('crossword-key-answer', e.answer));
      items.append(item);
    }
    const group = div('crossword-list');
    group.append(h3('crossword-list-title', d === 'across' ? STR.across : STR.down), items);
    box.append(group);
  }
  if (lay.unplaced.length) box.append(p('text-warn', STR.unplaced(lay.unplaced.map((w) => w.answer || '?'))));
  return box;
}

function summary(def, state) {
  return summaryText(def, state);
}

export default {
  type: 'crossword',
  label: 'Crossword',
  help: STR.hint,
  icon: '✏️',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done: isDone,
  progress,
};
