import { button, classes, div, input, li, ol, p, plainButton, span, strong } from '../core/dom.js';
import { celebrate } from '../data/juice.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { randomInt } from '../core/math.js';
import { clockTime } from '../core/time.js';
import { choiceToggle, labeledField } from '../components/rows.js';
import { listEditor } from '../components/list-editor.js';
import { confirmDialog } from '../components/modal.js';
import {
  DEFAULT_TIME,
  LETTERS,
  MAX_ANSWER_LENGTH,
  MAX_CATEGORIES,
  MAX_CATEGORY_LENGTH,
  TIMES,
  cleanCategories,
  defaultCounts,
  isGoodScore,
  normaliseState,
  parseLetter,
  pickLetter,
  problems,
  roundTime,
  scoreOf,
  serialiseState,
  totalScore,
  usedLetters,
} from './scatter-logic.js';

const STR = {
  help: 'One player rolls the letter and reads it out, so everyone uses the same one (or types it in below). Everyone writes one answer per category that starts with it, then you compare out loud.',
  placeholder: 'Category, e.g. Animal',
  add: 'Add category',
  timeLabel: 'Time per round',
  time: (s) => `${s / 60} min`,
  timeTitle: (s) => `${s} seconds per round`,
  needCount: 'Add 3 to 20 categories',
  needLong: `Keep each category under ${MAX_CATEGORY_LENGTH + 1} characters`,
  needTime: 'Pick a round time from the list',
  roll: 'Roll a letter',
  rollTitle: 'Roll a random letter',
  enterLabel: 'Or enter a letter',
  enterPlaceholder: 'A-Z',
  start: 'Start round',
  startTitle: 'Start the timer',
  unknown: '?',
  letterLabel: (l) => `Letter ${l}`,
  timeLeft: (s) => `${s} seconds left`,
  oneMinute: '1 minute left',
  tenSeconds: '10 seconds left',
  timeUp: "Time's up",
  roundStarted: (letter) => `Round started. Letter ${letter}`,
  rolled: (letter) => `Letter ${letter}`,
  done: "I'm done",
  doneTitle: 'End the round early',
  countsTitle: (cat) => `Counts: ${cat}`,
  countsLabel: (cat, answer) => `Counts: ${cat}, ${answer || 'no answer'}`,
  noAnswer: 'No answer',
  scoreLine: (n, total) => `${n} of ${total}`,
  save: 'Save round',
  saveTitle: 'Save this round to your total',
  saved: (n, total) => `Round saved: ${n} of ${total}`,
  total: (n) => `Total: ${n} pts`,
  history: 'Rounds',
  round: (letter, n) => `${letter}: ${n} pts`,
  next: 'Next round',
  clear: 'Clear all rounds',
  clearAsk: 'Clear all rounds?',
  clearMessage: 'Your round history and total are removed.',
  clearGo: 'Clear',
  empty: 'This game has no categories yet.',
};

const FLICK_MS = 70;
const ROLL_MS = 600;
const TICK_MS = 250;
const SECOND_MS = 1000;
const WARN_S = 10;
const PHASE = Object.freeze({ start: 'start', round: 'round', score: 'score', saved: 'saved' });

function blank() {
  return { c: [] };
}

function validate(def) {
  const text = { count: STR.needCount, long: STR.needLong, time: STR.needTime };
  return problems(def).map((code) => text[code]);
}

function editor(def, onChange) {
  let categories = Array.isArray(def?.c) ? def.c.map(String) : [];
  let time = roundTime(def);
  const box = div('stack');

  function emit() {
    const next = { c: categories };
    if (time !== DEFAULT_TIME) next.t = time;
    onChange(next);
  }

  const list = listEditor({
    items: categories,
    placeholder: STR.placeholder,
    addLabel: STR.add,
    maxLength: MAX_CATEGORY_LENGTH,
    maxItems: MAX_CATEGORIES,
    onChange: (items) => {
      categories = items;
      emit();
    },
  });
  const times = choiceToggle(
    TIMES.map((s) => ({ id: s, label: STR.time(s), title: STR.timeTitle(s) })),
    time,
    (s) => {
      if (s === time) return;
      time = s;
      emit();
    },
  );
  box.append(list, labeledField(STR.timeLabel, times));
  return box;
}

function play(root, ctx) {
  const categories = cleanCategories(ctx.def);
  const total = categories.length;
  const seconds = roundTime(ctx.def);
  const saved = normaliseState(ctx.state, ctx.def);
  let rounds = saved.r;
  let current = saved.a;
  let phase = current ? PHASE.score : PHASE.start;
  let pending = '';
  let counts = current ? defaultCounts(current[1], current[0]) : [];
  let lastScore = 0;
  let rolling = false;
  let endAt = 0;
  let flickTimer = 0;
  let landTimer = 0;
  let tickTimer = 0;
  let disposed = false;
  const box = div('stack scatter');
  const live = p({ class: 'scatter-sr', role: 'status', 'aria-live': 'polite' });
  root.replaceChildren(box, live);

  function persist() {
    ctx.save(serialiseState(rounds, current));
  }

  function stopTimers() {
    clearInterval(flickTimer);
    clearTimeout(landTimer);
    clearInterval(tickTimer);
    flickTimer = 0;
    landTimer = 0;
    tickTimer = 0;
  }

  function bigLetter(letter) {
    return div({ class: 'scatter-letter', role: 'img', 'aria-label': letter ? STR.letterLabel(letter) : STR.unknown }, letter || STR.unknown);
  }

  function historyBlock() {
    const block = div('stack tight scatter-history');
    if (!rounds.length) return block;
    block.append(strong('scatter-total', STR.total(totalScore(rounds))), span('section-label', STR.history));
    const list = ol('scatter-rounds');
    rounds.forEach(([letter, score]) => list.append(li('scatter-round', STR.round(letter, score))));
    const clear = button(STR.clear, STR.clear, 'danger');
    clear.addEventListener(evt.click, async () => {
      const ok = await confirmDialog({ title: STR.clearAsk, message: STR.clearMessage, confirmLabel: STR.clearGo, danger: true });
      if (!ok || disposed) return;
      rounds = [];
      persist();
      render();
    });
    block.append(list, clear);
    return block;
  }

  function renderStart() {
    const stage = div('scatter-stage');
    const show = (l) => stage.replaceChildren(bigLetter(l));
    show(pending);
    const startBtn = button(STR.start, STR.startTitle, 'primary scatter-go');
    startBtn.disabled = !pending;
    const rollBtn = button(STR.roll, STR.rollTitle, 'scatter-roll');
    const entry = input({
      class: 'field scatter-entry',
      type: 'text',
      maxlength: 1,
      placeholder: STR.enterPlaceholder,
      'aria-label': STR.enterLabel,
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false',
    });

    rollBtn.addEventListener(evt.click, () => {
      if (rolling) return;
      rolling = true;
      rollBtn.disabled = true;
      entry.disabled = true;
      startBtn.disabled = true;
      stage.classList.add('rolling');
      flickTimer = setInterval(() => show(LETTERS[randomInt(LETTERS.length)]), FLICK_MS);
      landTimer = setTimeout(() => {
        clearInterval(flickTimer);
        rolling = false;
        pending = pickLetter(usedLetters(rounds), randomInt);
        render();
        live.textContent = STR.rolled(pending);
      }, ROLL_MS);
    });
    entry.addEventListener(evt.input, () => {
      const l = parseLetter(entry.value);
      entry.value = l;
      pending = l;
      show(l);
      startBtn.disabled = !l;
    });
    startBtn.addEventListener(evt.click, () => {
      if (pending) startRound(pending);
    });

    box.replaceChildren(stage, rollBtn, labeledField(STR.enterLabel, entry), startBtn, historyBlock());
  }

  function startRound(letter) {
    stopTimers();
    current = [letter, categories.map(() => '')];
    counts = [];
    phase = PHASE.round;
    endAt = Date.now() + seconds * SECOND_MS;
    persist();
    render();
    live.textContent = STR.roundStarted(letter);
  }

  function finishRound() {
    stopTimers();
    counts = defaultCounts(current[1], current[0]);
    phase = PHASE.score;
    render();
  }

  function renderRound() {
    const clock = div({ class: 'scatter-clock', role: 'timer' });
    const said = new Set();
    const warn = (key, text) => {
      if (said.has(key)) return;
      said.add(key);
      live.textContent = text;
    };
    const paint = () => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / SECOND_MS));
      clock.textContent = clockTime(left * SECOND_MS);
      clock.classList.toggle('warn', left <= WARN_S);
      clock.setAttribute('aria-label', STR.timeLeft(left));
      if (left === 60 && seconds > 60) warn(60, STR.oneMinute);
      else if (left === WARN_S && seconds > WARN_S) warn(WARN_S, STR.tenSeconds);
      if (left <= 0) {
        live.textContent = STR.timeUp;
        finishRound();
      }
    };
    const head = div('scatter-head');
    head.append(bigLetter(current[0]), clock);
    const list = div('stack tight scatter-fields');
    categories.forEach((cat, i) => {
      const field = input({
        class: 'field scatter-input',
        type: 'text',
        maxlength: MAX_ANSWER_LENGTH,
        'aria-label': cat,
        autocomplete: 'off',
        spellcheck: 'false',
      });
      field.value = current[1][i];
      field.addEventListener(evt.input, () => {
        current[1][i] = field.value;
        persist();
      });
      const row = div('scatter-field');
      row.append(span('scatter-cat', cat), field);
      list.append(row);
    });
    const done = button(STR.done, STR.doneTitle, 'primary scatter-go');
    done.addEventListener(evt.click, finishRound);
    box.replaceChildren(head, list, done);
    tickTimer = setInterval(paint, TICK_MS);
    paint();
  }

  function renderScore() {
    const line = div('scatter-scoreline');
    const paint = () => {
      line.textContent = STR.scoreLine(scoreOf(counts), total);
    };
    const head = div('scatter-head');
    head.append(bigLetter(current[0]), line);
    const list = div('stack tight scatter-fields');
    categories.forEach((cat, i) => {
      const answer = current[1][i].trim();
      const tick = span('scatter-tick');
      tick.append(icon(iconId.check));
      const toggle = plainButton(tick, classes('scatter-count', counts[i] && 'active'));
      toggle.setAttribute('aria-pressed', String(counts[i]));
      toggle.setAttribute('aria-label', STR.countsLabel(cat, answer));
      toggle.title = STR.countsTitle(cat);
      toggle.addEventListener(evt.click, () => {
        counts[i] = !counts[i];
        toggle.classList.toggle('active', counts[i]);
        toggle.setAttribute('aria-pressed', String(counts[i]));
        paint();
        live.textContent = line.textContent;
      });
      const text = div('scatter-answer');
      text.append(span('scatter-cat', cat), span(answer ? 'scatter-text' : 'scatter-text muted', answer || STR.noAnswer));
      const row = div('scatter-score-row');
      row.append(text, toggle);
      list.append(row);
    });
    const save = button(STR.save, STR.saveTitle, 'primary scatter-go');
    save.addEventListener(evt.click, () => {
      lastScore = scoreOf(counts);
      rounds = [...rounds, [current[0], lastScore]];
      current = null;
      persist();
      phase = PHASE.saved;
      render();
      live.textContent = STR.saved(lastScore, total);
      if (isGoodScore(lastScore, total)) celebrate();
    });
    paint();
    box.replaceChildren(head, list, save);
  }

  function renderSaved() {
    const result = p('scatter-result', STR.saved(lastScore, total));
    const next = button(STR.next, STR.next, 'primary scatter-go');
    next.addEventListener(evt.click, () => {
      pending = '';
      phase = PHASE.start;
      render();
    });
    box.replaceChildren(result, next, historyBlock());
  }

  function render() {
    if (disposed) return;
    if (phase === PHASE.round) renderRound();
    else if (phase === PHASE.score) renderScore();
    else if (phase === PHASE.saved) renderSaved();
    else renderStart();
  }

  if (!total) box.replaceChildren(p('muted', STR.empty));
  else render();

  return () => {
    disposed = true;
    stopTimers();
    box.replaceChildren();
    live.remove();
  };
}

function answerKey() {
  return null;
}

function summary(def, state) {
  const { r } = normaliseState(state, def);
  return r.length ? `${totalScore(r)} pts` : '';
}

export default {
  type: 'scatter',
  label: 'Letter Categories',
  help: STR.help,
  icon: '🗂️',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
