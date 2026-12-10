import { button, classes, cls, div, iconButton, img, p, plainButton, setPressed, span, strong } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { celebrate, feel } from '../data/juice.js';
import { resultCard } from '../components/result-card.js';
import { clamp } from '../core/math.js';
import { clockTime } from '../core/time.js';
import { choiceToggle } from '../components/rows.js';
import { textField } from '../components/controls.js';
import { confirmDialog } from '../components/modal.js';
import { BUILT_INS, SIZES, builtIn, builtInRef, done, isPicture, isSolved, isValidBoard, move, pictureUrl, shareText, shuffleBoard, tileBackground, tileLabel } from './slider-logic.js';

const STR = {
  puzzle: (n) => `Puzzle ${n}`,
  gridLabel: (size) => `${size}×${size}`,
  notStarted: 'Not started',
  inProgress: 'In progress',
  solved: 'Solved',
  best: (moves, ms) => `Best ${moves} moves, ${clockTime(ms)}`,
  moves: 'Moves',
  time: 'Time',
  back: 'All puzzles',
  peek: 'Peek',
  peekTitle: 'Hold to see the picture',
  numbers: 'Numbers',
  numbersTitle: 'Show tile numbers',
  restart: 'Restart',
  restartTitle: 'Reshuffle this puzzle',
  restartAsk: 'Restart this puzzle?',
  restartMessage: 'The board is reshuffled and your moves and time start again.',
  restartGo: 'Restart',
  loading: 'Loading picture...',
  loadFailed: "The picture couldn't load, so this puzzle uses numbered tiles. Check your connection.",
  done: (moves, ms) => `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}, ${clockTime(ms)}`,
  next: 'Next puzzle',
  again: 'Play again',
  allDone: 'All puzzles solved',
  solvedTitle: 'Solved!',
  statMoves: 'Moves',
  statTime: 'Time',
  statBest: 'Best moves',
  list: 'Puzzles',
  addPicture: 'Add picture',
  urlPlaceholder: 'Picture web address (https://...)',
  pickLabel: 'Or pick a built-in picture',
  pickedLabel: 'Picture web address',
  pick: (label) => `Use ${label}`,
  sizeTitle: 'Grid size',
  remove: 'Remove picture',
  up: 'Move up',
  down: 'Move down',
  noPreview: 'Preview',
  cantLoad: "Can't load",
  chars: (n) => `${n} characters`,
  total: (n) => `Pictures use ${n} characters of the QR code.`,
  note: 'Pick one of the built-in pictures (they work offline and barely use any QR-code space), or paste a link to your own. Linked pictures need the internet at the party, and long links use up QR-code space, so use a short one.',
  validateNone: 'Add at least one picture',
  validateUrl: (n) => `Picture ${n}: pick a built-in picture or use an address starting with http:// or https://`,
  validateSize: (n) => `Picture ${n}: the grid size must be 3, 4, 5, 6 or 7`,
};

const LOAD_TIMEOUT_MS = 15000;
const PEEK_TAP_MS = 1500;
const NOTE_MS = 6000;
const CLOCK_TICK_MS = 500;
const PREVIEW_DELAY_MS = 450;
const DEFAULT_SIZE = SIZES[0];
const NO_VIEW = -1;
const DONE = 3;
const NUDGE_CLASS = 'slider-nudge';

function blank() {
  return { p: [] };
}

function validate(def) {
  const rows = def?.p;
  if (!Array.isArray(rows) || !rows.length) return [STR.validateNone];
  const problems = [];
  rows.forEach((row, i) => {
    if (!isPicture(row?.[0])) problems.push(STR.validateUrl(i + 1));
    if (!SIZES.includes(row?.[1])) problems.push(STR.validateSize(i + 1));
  });
  return problems;
}

function cssUrl(url) {
  return `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
}

function emptyEntry() {
  return { tiles: null, moves: 0, ms: 0, done: false, bm: 0, bt: 0 };
}

function count(n) {
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

function restore(saved, rows) {
  const fresh = () => ({ open: NO_VIEW, numbers: false, entries: rows.map(emptyEntry) });
  if (!saved || !Array.isArray(saved.s) || saved.s.length !== rows.length) return fresh();
  const entries = [];
  for (let i = 0; i < rows.length; i++) {
    const [tiles, moves, ms, done, bm, bt] = saved.s[i] ?? [];
    const numbers = [moves, ms, bm, bt].map(count);
    if (numbers.includes(null)) return fresh();
    if (tiles !== 0 && !isValidBoard(tiles, rows[i][1])) return fresh();
    const entry = { tiles: tiles || null, moves: numbers[0], ms: numbers[1], done: done === 1, bm: numbers[2], bt: numbers[3] };
    if (entry.tiles && isSolved(entry.tiles) && !entry.done) return fresh();
    entries.push(entry);
  }
  const open = Number.isInteger(saved.o) && saved.o >= 0 && saved.o < rows.length ? saved.o : NO_VIEW;
  return { open, numbers: saved.n === 1, entries };
}

function serialise(model) {
  return {
    o: model.open,
    n: model.numbers ? 1 : 0,
    s: model.entries.map((e) => [e.tiles ?? 0, e.moves, Math.round(e.ms), e.done ? 1 : 0, e.bm, e.bt]),
  };
}

function loadPicture(url, signal) {
  return new Promise((resolve) => {
    const image = new Image();
    let timer = 0;
    const finish = (value) => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(value);
    };
    image.onload = () => finish({ w: image.naturalWidth || 1, h: image.naturalHeight || 1 });
    image.onerror = () => finish(null);
    timer = setTimeout(() => finish(null), LOAD_TIMEOUT_MS);
    signal.addEventListener(evt.abort, () => finish(null), { once: true });
    image.src = url;
  });
}

function play(root, ctx) {
  const rows = ctx.def.p;
  const model = restore(ctx.state, rows);
  const lifetime = new AbortController();
  const pictures = new Map();
  const box = div('stack slider');
  const live = p({ class: 'slider-sr', role: 'status', 'aria-live': 'polite' });
  root.replaceChildren(box, live);
  let disposeBoard = () => {};
  let disposed = false;

  function persist() {
    ctx.save(serialise(model));
  }

  function picture(index) {
    if (!pictures.has(index)) {
      const [name] = rows[index];
      const known = builtIn(name);
      pictures.set(index, known ? Promise.resolve({ w: known.w, h: known.h }) : loadPicture(name, lifetime.signal));
    }
    return pictures.get(index);
  }

  function nextUnsolved(from) {
    for (let step = 1; step < rows.length; step++) {
      const i = (from + step) % rows.length;
      if (!model.entries[i].done) return i;
    }
    return NO_VIEW;
  }

  function showList() {
    disposeBoard();
    disposeBoard = () => {};
    model.open = NO_VIEW;
    const list = div('list slider-list');
    rows.forEach(([url, size], i) => {
      const entry = model.entries[i];
      const thumb = span({ class: 'slider-thumb', 'aria-hidden': 'true' });
      thumb.style.backgroundImage = cssUrl(pictureUrl(url));
      const main = span('row-main');
      const sub = [STR.gridLabel(size), entry.done ? STR.best(entry.bm, entry.bt) : entry.tiles ? STR.inProgress : STR.notStarted];
      main.append(span('row-title', STR.puzzle(i + 1)), span('row-sub', sub.join(' · ')));
      const item = plainButton('', classes('row', 'slider-item', entry.done && cls.done));
      item.append(thumb, main);
      if (entry.done) {
        const tick = span({ class: 'slider-tick', title: STR.solved });
        tick.append(icon(iconId.check));
        item.append(tick);
      }
      item.addEventListener(evt.click, () => showBoard(i));
      list.append(item);
    });
    box.replaceChildren(list);
  }

  function showBoard(index) {
    disposeBoard();
    disposeBoard = mountBoard(index);
  }

  function mountBoard(index) {
    const [picked, size] = rows[index];
    const url = pictureUrl(picked);
    const entry = model.entries[index];
    const ac = new AbortController();
    const { signal } = ac;
    const total = size * size;
    model.open = index;
    if (!entry.tiles) {
      entry.tiles = shuffleBoard(size);
      entry.moves = 0;
      entry.ms = 0;
    }
    let ready = false;
    let running = false;
    let startedAt = 0;
    let tiles = [];
    let hasPicture = false;
    let peekTimer = 0;
    let noteTimer = 0;
    let tick = 0;

    const elapsed = () => entry.ms + (running ? performance.now() - startedAt : 0);
    const startClock = () => {
      if (running || !ready || isSolved(entry.tiles) || document.hidden) return;
      running = true;
      startedAt = performance.now();
    };
    const stopClock = () => {
      if (!running) return;
      entry.ms += performance.now() - startedAt;
      running = false;
    };
    const save = () => {
      stopClock();
      persist();
      startClock();
    };

    const back = iconButton(iconId.chevronLeft, STR.back, 'slider-back');
    const movesText = strong('', '0');
    const timeText = strong('', '0:00');
    const bar = div('slider-bar');
    if (rows.length > 1) bar.append(back);
    bar.append(span('slider-stat', `${STR.moves} `), span('slider-stat', `${STR.time} `));
    bar.children[bar.children.length - 2].append(movesText);
    bar.children[bar.children.length - 1].append(timeText);

    const board = div({ class: 'slider-board loading', style: `--n:${size}` });
    const peekLayer = div({ class: 'slider-peek', 'aria-hidden': 'true' });
    const note = p({ class: 'slider-note', role: 'status' }, STR.loading);
    board.append(note);

    const foot = div('slider-foot');
    box.replaceChildren(bar, board, foot);

    function paintStats() {
      movesText.textContent = String(entry.moves);
      timeText.textContent = clockTime(elapsed());
    }

    function layout() {
      entry.tiles.forEach((value, i) => {
        const node = tiles[value];
        node.style.setProperty('--x', String(i % size));
        node.style.setProperty('--y', String(Math.floor(i / size)));
        node.tabIndex = value === total - 1 ? -1 : 0;
        if (value !== total - 1) node.setAttribute('aria-label', tileLabel(entry.tiles, size, value));
      });
    }

    function setNote(text) {
      clearTimeout(noteTimer);
      note.textContent = text;
      note.classList.toggle('show', Boolean(text));
      if (text && text !== STR.loading) noteTimer = setTimeout(() => note.classList.remove('show'), NOTE_MS);
    }

    function setPeek(on) {
      clearTimeout(peekTimer);
      peekLayer.classList.toggle('show', on);
    }

    function renderFoot() {
      if (isSolved(entry.tiles)) {
        const actions = [];
        const next = nextUnsolved(index);
        if (next !== NO_VIEW) {
          const nextBtn = button(STR.next, STR.next, 'primary');
          nextBtn.addEventListener(evt.click, () => showBoard(next));
          actions.push(nextBtn);
        }
        const again = button(STR.again, STR.again);
        again.addEventListener(evt.click, () => reshuffle());
        actions.push(again);
        const sub = next === NO_VIEW && rows.length > 1 ? STR.allDone : ctx.partyName ?? '';
        const result = div('slider-result');
        result.append(resultCard({
          glyph: '🧩',
          title: STR.solvedTitle,
          sub,
          stats: [
            { label: STR.statMoves, value: entry.moves },
            { label: STR.statTime, value: clockTime(entry.ms) },
            { label: STR.statBest, value: entry.bm },
          ],
          share: { title: `${ctx.partyName ? `${ctx.partyName} ` : ''}Puzzle Slider`, text: shareText(ctx.partyName ?? '', 1, entry.moves, entry.ms) },
          actions,
        }));
        foot.replaceChildren(result);
        return;
      }
      const controls = div('slider-controls');
      const peek = button(STR.peek, STR.peekTitle);
      const numbers = button(STR.numbers, STR.numbersTitle);
      const restart = button(STR.restart, STR.restartTitle);
      peek.disabled = !hasPicture;
      numbers.disabled = !hasPicture;
      setPressed(numbers, model.numbers && hasPicture);
      peek.addEventListener(evt.pointerdown, () => setPeek(true));
      for (const type of [evt.pointerup, evt.pointercancel, evt.pointerleave]) peek.addEventListener(type, () => setPeek(false));
      peek.addEventListener(evt.contextmenu, (e) => e.preventDefault());
      peek.addEventListener(evt.click, (e) => {
        if (e.detail !== 0) return;
        setPeek(true);
        peekTimer = setTimeout(() => setPeek(false), PEEK_TAP_MS);
      });
      numbers.addEventListener(evt.click, () => {
        model.numbers = !model.numbers;
        setPressed(numbers, model.numbers);
        board.classList.toggle('show-nums', model.numbers);
        persist();
      });
      restart.addEventListener(evt.click, async () => {
        const ok = await confirmDialog({ title: STR.restartAsk, message: STR.restartMessage, confirmLabel: STR.restartGo, danger: true });
        if (ok && !disposed && !signal.aborted) reshuffle();
      });
      controls.append(peek, numbers, restart);
      foot.replaceChildren(controls);
    }

    function reshuffle() {
      stopClock();
      live.textContent = '';
      entry.tiles = shuffleBoard(size);
      entry.moves = 0;
      entry.ms = 0;
      setPeek(false);
      board.classList.remove('solved');
      persist();
      layout();
      renderFoot();
      paintStats();
      startClock();
    }

    function finish() {
      stopClock();
      entry.done = true;
      entry.bm = entry.bm ? Math.min(entry.bm, entry.moves) : entry.moves;
      entry.bt = entry.bt ? Math.min(entry.bt, Math.round(entry.ms)) : Math.round(entry.ms);
      persist();
      board.classList.add('solved');
      live.textContent = STR.done(entry.moves, entry.ms);
      celebrate();
      renderFoot();
      paintStats();
    }

    function nudge(node) {
      node.classList.remove(NUDGE_CLASS);
      void node.offsetWidth;
      node.classList.add(NUDGE_CLASS);
    }

    function onTile(value) {
      if (!ready || isSolved(entry.tiles)) return;
      const next = move(entry.tiles, size, entry.tiles.indexOf(value));
      if (!next) {
        nudge(tiles[value]);
        feel('bad');
        return;
      }
      feel('tap');
      setPeek(false);
      entry.tiles = next;
      entry.moves += 1;
      layout();
      if (isSolved(next)) {
        finish();
        return;
      }
      save();
      paintStats();
    }

    function buildTiles(picture) {
      hasPicture = Boolean(picture);
      board.classList.toggle('plain', !hasPicture);
      board.classList.toggle('show-nums', model.numbers && hasPicture);
      tiles = Array.from({ length: total }, (_, value) => {
        const node = plainButton('', 'slider-tile');
        if (value === total - 1) node.setAttribute('aria-hidden', 'true');
        node.classList.toggle('blank', value === total - 1);
        node.append(span({ class: 'slider-num', 'aria-hidden': 'true' }, String(value + 1)));
        if (picture) {
          const spot = tileBackground(size, picture.w, picture.h, value % size, Math.floor(value / size));
          node.style.backgroundImage = cssUrl(url);
          node.style.backgroundSize = `${spot.width}% ${spot.height}%`;
          node.style.backgroundPosition = `${spot.x}% ${spot.y}%`;
        } else {
          node.classList.add((Math.floor(value / size) + (value % size)) % 2 ? 'alt' : 'base');
        }
        node.addEventListener(evt.click, () => onTile(value));
        return node;
      });
      if (picture) peekLayer.style.backgroundImage = cssUrl(url);
      board.append(...tiles);
      if (picture) board.append(peekLayer);
      board.append(note);
    }

    async function load() {
      const picture = await picturePromise;
      if (signal.aborted) return;
      board.classList.remove('loading');
      buildTiles(picture);
      setNote(picture ? '' : STR.loadFailed);
      if (isSolved(entry.tiles)) board.classList.add('solved');
      ready = true;
      layout();
      renderFoot();
      paintStats();
      startClock();
    }

    const onBack = () => {
      save();
      showList();
      persist();
    };
    back.addEventListener(evt.click, onBack);
    note.addEventListener(evt.click, () => note.classList.remove('show'));
    document.addEventListener(
      evt.visibilitychange,
      () => {
        if (document.hidden) save();
        else startClock();
      },
      { signal },
    );
    globalThis.addEventListener(evt.pagehide, save, { signal });
    tick = setInterval(() => {
      if (running) paintStats();
    }, CLOCK_TICK_MS);

    const picturePromise = picture(index);
    persist();
    paintStats();
    load();

    return () => {
      stopClock();
      persist();
      ac.abort();
      clearInterval(tick);
      clearTimeout(peekTimer);
      clearTimeout(noteTimer);
    };
  }

  if (rows.length === 1) showBoard(0);
  else if (model.open !== NO_VIEW) showBoard(model.open);
  else showList();

  return () => {
    disposed = true;
    live.remove();
    disposeBoard();
    lifetime.abort();
    box.replaceChildren();
  };
}

function editor(def, onChange) {
  let rows = (def?.p ?? []).map(([url, size]) => [String(url ?? ''), SIZES.includes(size) ? size : DEFAULT_SIZE]);
  const box = div('stack slider-editor');
  const list = div('stack');
  const total = p('muted slider-total');
  const add = button(STR.addPicture, STR.addPicture);

  function emit() {
    onChange({ p: rows.map(([url, size]) => [url, size]) });
    total.textContent = STR.total(rows.reduce((sum, [url]) => sum + url.length, 0));
  }

  function previewBox(url) {
    const node = div('slider-preview');
    const state = { timer: 0 };
    function show(address) {
      node.replaceChildren();
      node.classList.remove('bad');
      const trimmed = address.trim();
      if (!trimmed) {
        node.append(icon(iconId.image), span('slider-preview-text', STR.noPreview));
        return;
      }
      const picture = img({ alt: '' });
      picture.addEventListener(evt.error, () => {
        node.classList.add('bad');
        node.replaceChildren(span('slider-preview-text', STR.cantLoad));
      });
      picture.src = pictureUrl(trimmed);
      node.append(picture);
    }
    show(url);
    return {
      node,
      update(address) {
        clearTimeout(state.timer);
        state.timer = setTimeout(() => show(address), PREVIEW_DELAY_MS);
      },
    };
  }

  function row(entry, i) {
    const item = div('slider-edit-row');
    const preview = previewBox(entry[0]);
    const url = textField(STR.urlPlaceholder, null, { type: 'url', 'aria-label': STR.pickedLabel, inputmode: 'url', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    url.value = entry[0];
    const length = span('slider-chars muted', STR.chars(entry[0].length));
    const chosen = builtIn(entry[0]);
    if (chosen) {
      url.value = chosen.label;
      url.readOnly = true;
    }
    url.addEventListener(evt.input, () => {
      entry[0] = url.value.trim();
      length.textContent = STR.chars(entry[0].length);
      preview.update(entry[0]);
      emit();
    });
    const picker = div({ class: 'slider-picker', role: 'group', 'aria-label': STR.pickLabel });
    for (const b of BUILT_INS) {
      const pick = plainButton('', 'slider-pick');
      const ref = builtInRef(b.name);
      pick.title = STR.pick(b.label);
      pick.setAttribute('aria-label', STR.pick(b.label));
      pick.append(img({ src: pictureUrl(ref), alt: '' }));
      setPressed(pick, entry[0] === ref);
      pick.addEventListener(evt.click, () => {
        entry[0] = entry[0] === ref ? '' : ref;
        renderRows();
        emit();
      });
      picker.append(pick);
    }
    const sizes = choiceToggle(
      SIZES.map((n) => ({ id: n, label: STR.gridLabel(n), title: `${STR.sizeTitle} ${STR.gridLabel(n)}` })),
      entry[1],
      (size) => {
        if (entry[1] === size) return;
        entry[1] = size;
        emit();
      },
    );
    const up = iconButton(iconId.chevronUp, STR.up);
    const down = iconButton(iconId.chevronDown, STR.down);
    const remove = iconButton(iconId.trashCan, STR.remove, 'danger');
    up.disabled = i === 0;
    down.disabled = i === rows.length - 1;
    const shift = (by) => {
      const j = clamp(i + by, 0, rows.length - 1);
      [rows[i], rows[j]] = [rows[j], rows[i]];
      renderRows();
      emit();
    };
    up.addEventListener(evt.click, () => shift(-1));
    down.addEventListener(evt.click, () => shift(1));
    remove.addEventListener(evt.click, () => {
      rows.splice(i, 1);
      renderRows();
      emit();
    });
    const fields = div('stack tight slider-edit-fields');
    const tools = div('slider-edit-tools');
    tools.append(sizes, up, down, remove);
    fields.append(url, length, tools);
    item.append(preview.node, fields, picker);
    return item;
  }

  function renderRows() {
    list.replaceChildren(...rows.map(row));
  }

  add.addEventListener(evt.click, () => {
    rows = [...rows, ['', DEFAULT_SIZE]];
    renderRows();
    emit();
  });

  renderRows();
  total.textContent = STR.total(rows.reduce((sum, [url]) => sum + url.length, 0));
  box.append(list, add, total);
  return box;
}

function answerKey() {
  return null;
}

function summary(def, state) {
  const rowsCount = def?.p?.length ?? 0;
  if (!rowsCount || !Array.isArray(state?.s)) return '';
  const started = state.s.some((e) => Array.isArray(e) && (e[0] !== 0 || e[DONE] === 1));
  if (!started) return '';
  const solved = state.s.filter((e) => Array.isArray(e) && e[DONE] === 1).length;
  return `${solved}/${rowsCount}`;
}

export default {
  type: 'slider',
  label: 'Puzzle Slider',
  help: STR.note,
  icon: '🧩',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
};
