import { button, classes, cls, div, iconButton, p, plainButton, setPressed, span, strong, replayClass } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { feel } from '../data/juice.js';
import { liveRegion, resultSlot } from '../ui/game-kit.js';
import { stopwatch } from '../core/turn-timer.js';
import { plural } from '../core/math.js';
import { clockTime } from '../core/time.js';
import { confirmDialog } from '../ui/modal.js';
import { NO_VIEW, SIZES, builtIn, done, isPicture, isSolved, move, pictureUrl, progress, readState, shareText, shuffleBoard, tileBackground, tileLabel } from './slider-logic.js';
import { editor } from './slider-editor.js';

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
  restartAsk: 'Restart This Puzzle?',
  restartMessage: 'The board is reshuffled and your moves and time start again.',
  restartGo: 'Restart',
  loading: 'Loading picture…',
  loadFailed: "The picture couldn't load, so this puzzle uses numbered tiles. Check your connection.",
  done: (moves, ms) => `Solved in ${moves} ${plural(moves, 'move')}, ${clockTime(ms)}`,
  next: 'Next Puzzle',
  allDone: 'All puzzles solved',
  solvedTitle: 'Solved!',
  statMoves: 'Moves',
  statTime: 'Time',
  statBest: 'Best Moves',
  list: 'Puzzles',
  note: 'Pick one of the built-in pictures (they work offline and barely use any QR-code space), or paste a link to your own. Linked pictures need the internet at the party, and long links use up QR-code space, so use a short one.',
  validateNone: 'Add at least one picture',
  validateUrl: (n) => `Picture ${n}: pick a built-in picture or use an address starting with http:// or https://`,
  validateSize: (n) => `Picture ${n}: the grid size must be 3, 4, 5, 6 or 7`,
};

const LOAD_TIMEOUT_MS = 15000;
const PEEK_TAP_MS = 1500;
const NOTE_MS = 6000;
const CLOCK_TICK_MS = 500;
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
  const model = readState(ctx.state, rows);
  const lifetime = new AbortController();
  const pictures = new Map();
  const box = div('stack slider');
  const live = liveRegion();
  root.replaceChildren(box, live.el);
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
    let tiles = [];
    let hasPicture = false;
    let peekTimer = 0;
    let noteTimer = 0;

    const clock = stopwatch({ ms: entry.ms, signal, onTick: () => paintStats(), tickMs: CLOCK_TICK_MS });
    const elapsed = () => clock.elapsed();
    const startClock = () => {
      if (ready && !isSolved(entry.tiles)) clock.start();
    };
    const stopClock = () => {
      clock.pause();
      entry.ms = clock.elapsed();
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
    let endCard = null; // made once the picture is in, so a puzzle that opens solved shows its card quietly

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
          const nextBtn = button(STR.next, STR.next);
          nextBtn.addEventListener(evt.click, () => showBoard(next));
          actions.push(nextBtn);
        }
        const sub = next === NO_VIEW && rows.length > 1 ? STR.allDone : ctx.partyName ?? '';
        endCard.clear();
        foot.replaceChildren();
        endCard.show({
          win: true,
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
          again: { onAgain: reshuffle },
        });
        return;
      }
      endCard?.clear();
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
      live.say('');
      entry.tiles = shuffleBoard(size);
      entry.moves = 0;
      entry.ms = 0;
      clock.reset(0);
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
      live.say(STR.done(entry.moves, entry.ms));
      renderFoot();
      paintStats();
    }

    function nudge(node) {
      replayClass(node, NUDGE_CLASS);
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
      endCard = resultSlot(foot, ctx, { place: 'append' });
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
        if (document.hidden) save(); // the clock itself resumes when the page is shown
      },
      { signal },
    );
    globalThis.addEventListener(evt.pagehide, save, { signal });

    const picturePromise = picture(index);
    persist();
    paintStats();
    load();

    return () => {
      stopClock();
      persist();
      ac.abort();
      clearTimeout(peekTimer);
      clearTimeout(noteTimer);
    };
  }

  if (rows.length === 1) showBoard(0);
  else if (model.open !== NO_VIEW) showBoard(model.open);
  else showList();

  return () => {
    disposed = true;
    live.el.remove();
    disposeBoard();
    lifetime.abort();
    box.replaceChildren();
  };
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
  progress,
};
