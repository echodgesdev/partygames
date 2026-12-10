import { button, classes, div, h2, li, p, plainButton, span, strong, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { randomInt } from '../core/math.js';
import { holdWakeLock } from '../core/wakelock.js';
import { celebrate } from '../data/juice.js';
import { choiceToggle } from '../components/rows.js';
import { listEditor } from '../components/list-editor.js';
import {
  ANSWER,
  DEFAULT_SECONDS,
  MAX_WORD,
  MAX_WORDS,
  MIN_WORDS,
  SECONDS,
  bestScore,
  drawWord,
  newDetector,
  normaliseState,
  pitchFrom,
  recordTurn,
  stepDetector,
  summaryText,
  turnScore,
  turnSeconds,
  unusedIndices,
  validateDef,
  wordsOf,
} from './headbands-logic.js';

const STR = {
  hint: 'Words, names or phrases for the guesser. One phone is passed around: the guesser holds it on their forehead, screen facing friends, who shout clues. Tilt down (or tap the right side) for correct, tilt up (or tap the left side) to pass.',
  placeholder: 'Word or name',
  add: 'Add word',
  starter: 'Add starter words',
  secondsLabel: 'Seconds per turn',
  seconds: (n) => `${n}s`,
  tooFew: `Add at least ${MIN_WORDS} words`,
  tooLong: `Words can be up to ${MAX_WORD} characters`,
  badSeconds: 'Pick a turn length from the list',
  how1: 'Hold the phone on your forehead. Friends shout clues.',
  how2: 'Tilt down or tap right = correct. Tilt up or tap left = pass.',
  best: (n) => `Best ${n}`,
  last: (n) => `Last ${n}`,
  start: 'Start turn',
  getReady: 'Put the phone on your forehead',
  correct: 'Correct',
  pass: 'Pass',
  endTurn: 'End turn',
  timerLabel: 'Time left',
  score: (n) => `${n} correct`,
  timesUp: "Time's up",
  yes: 'Correct',
  no: 'Passed',
  nextPlayer: 'Next player',
  noWords: 'This game has no words yet.',
  keyTitle: (n) => `${n} words`,
  goSay: 'Go',
  announceCorrect: (n) => `Correct. ${n}`,
  announcePass: 'Pass',
  announceEnd: (n) => `Time's up. You got ${n} correct.`,
};

const STARTERS = [
  'Taylor Swift', 'Batman', 'Harry Potter', 'Albert Einstein', 'Mickey Mouse', 'Spider-Man',
  'Elsa', 'Shrek', 'Santa Claus', 'Pikachu', 'Elephant', 'Penguin', 'Giraffe', 'Kangaroo',
  'Octopus', 'Dolphin', 'Lion', 'Monkey', 'Pizza', 'Toothbrush', 'Umbrella', 'Bicycle',
  'Telescope', 'Volcano', 'Snowman', 'Eiffel Tower', 'Pirate', 'Astronaut', 'Dinosaur', 'Robot',
];

const ORIENTATION_EVENT = 'deviceorientation';
const COUNTDOWN_FROM = 3;
const TICK_MS = 250;
const MS = 1000;
const FLASH_MS = 450;
const BUZZ_MS = 60;
const PHASE = Object.freeze({ ready: 'ready', count: 'count', turn: 'turn', end: 'end' });

function blank() {
  return { w: [] };
}

function validate(def) {
  const problems = validateDef(def);
  const out = [];
  if (problems.words) out.push(STR.tooFew);
  if (problems.long) out.push(STR.tooLong);
  if (problems.seconds) out.push(STR.badSeconds);
  return out;
}

function editor(def, onChange) {
  let words = def?.w ?? [];
  let seconds = turnSeconds(def);
  const emit = () => {
    const next = { w: words };
    if (seconds !== DEFAULT_SECONDS) next.t = seconds;
    onChange(next);
  };
  const box = div('stack tight headbands-editor');
  const slot = div('headbands-list');
  const options = SECONDS.map((n) => ({ id: n, label: STR.seconds(n) }));
  const toggle = choiceToggle(options, seconds, (n) => {
    if (n === seconds) return;
    seconds = n;
    emit();
  });

  function renderList() {
    slot.replaceChildren(listEditor({
      items: words,
      placeholder: STR.placeholder,
      addLabel: STR.add,
      maxLength: MAX_WORD,
      maxItems: MAX_WORDS,
      onChange: (items) => {
        words = items;
        emit();
      },
    }));
  }

  const starter = button(STR.starter, STR.starter, 'headbands-starter');
  starter.addEventListener(evt.click, () => {
    const have = new Set(words.map((w) => w.toLowerCase()));
    const added = STARTERS.filter((w) => !have.has(w.toLowerCase()));
    words = [...words, ...added].slice(0, MAX_WORDS);
    renderList();
    emit();
  });
  renderList();
  box.append(span('section-label', STR.secondsLabel), toggle, slot, starter);
  return box;
}

function play(root, ctx) {
  const words = wordsOf(ctx.def);
  const total = unusedIndices(words, []).length;
  const length = turnSeconds(ctx.def);
  const life = new AbortController();
  let saved = normaliseState(ctx.state, words.length);
  let phase = PHASE.ready;
  let current = -1;
  let results = [];
  let endAt = 0;
  let timer = 0;
  let flashTimer = 0;
  let countTimer = 0;
  let turnLife = null;
  let detector = newDetector();
  let disposed = false;
  const box = div('stack center headbands-play');
  const announcer = div({ class: 'headbands-sr', role: 'status', 'aria-live': 'polite' });
  root.replaceChildren(box, announcer);

  function say(text) {
    announcer.textContent = text;
  }

  function persist() {
    ctx.save({ u: saved.u, s: saved.s });
  }

  function buzz() {
    try {
      navigator.vibrate?.(BUZZ_MS);
    } catch {
      // vibration is best effort
    }
  }

  function stopAll() {
    clearInterval(timer);
    clearTimeout(flashTimer);
    clearTimeout(countTimer);
    timer = 0;
    turnLife?.abort();
    turnLife = null;
  }

  function renderReady(lastScore = null) {
    phase = PHASE.ready;
    if (!total) {
      box.replaceChildren(p('muted', STR.noWords));
      return;
    }
    const start = button(STR.start, STR.start, 'primary headbands-start');
    start.addEventListener(evt.click, onStart);
    const parts = [p('headbands-how', STR.how1), p('headbands-how', STR.how2)];
    const stats = div('headbands-stats');
    const best = bestScore(saved.s);
    if (best > 0) stats.append(span('badge', STR.best(best)));
    if (saved.s.length) stats.append(span('badge', STR.last(saved.s.at(-1))));
    if (stats.childNodes.length) parts.push(stats);
    parts.push(start);
    if (lastScore !== null) parts.unshift(h2('headbands-result', STR.score(lastScore)));
    box.replaceChildren(...parts);
  }

  async function onStart() {
    if (phase !== PHASE.ready) return;
    phase = PHASE.count;
    const Orientation = globalThis.DeviceOrientationEvent;
    const asking = typeof Orientation?.requestPermission === 'function' ? Orientation.requestPermission() : null;
    try {
      await asking;
    } catch {
      // tap controls still work
    }
    if (disposed) return;
    turnLife = new AbortController();
    holdWakeLock(turnLife.signal);
    window.addEventListener(ORIENTATION_EVENT, onOrientation, { signal: turnLife.signal });
    countdown(COUNTDOWN_FROM);
  }

  function countdown(n) {
    const num = div({ class: 'headbands-count', role: 'timer' }, String(n));
    num.setAttribute('aria-hidden', 'true');
    box.replaceChildren(p('headbands-how', STR.getReady), num);
    if (n === COUNTDOWN_FROM) say(STR.getReady);
    countTimer = setTimeout(() => {
      if (n > 1) countdown(n - 1);
      else startTurn();
    }, MS);
  }

  function orientationAngle() {
    const angle = globalThis.screen?.orientation?.angle ?? window.orientation ?? 0;
    return Number.isFinite(angle) ? angle : 0;
  }

  function onOrientation(event) {
    if (phase !== PHASE.turn) return;
    const pitch = pitchFrom(event.beta, event.gamma, orientationAngle());
    const step = stepDetector(detector, pitch, Date.now());
    detector = step.det;
    if (step.answer) answer(step.answer === ANSWER.correct);
  }

  const wordNode = strong('headbands-word');
  const timerNode = div({ class: 'headbands-timer', role: 'timer', 'aria-label': STR.timerLabel });
  const scoreNode = div({ class: 'headbands-live', 'aria-hidden': 'true' });
  const stage = div('headbands-stage');

  function refresh() {
    timerNode.textContent = String(Math.max(0, Math.ceil((endAt - Date.now()) / MS)));
    wordNode.textContent = words[current] ?? '';
    scoreNode.textContent = String(turnScore(results));
  }

  function buildStage() {
    const passBtn = plainButton(span('headbands-label', STR.pass), 'headbands-zone headbands-zone-pass');
    const okBtn = plainButton(span('headbands-label', STR.correct), 'headbands-zone headbands-zone-ok');
    passBtn.addEventListener(evt.click, () => answer(false));
    okBtn.addEventListener(evt.click, () => answer(true));
    const end = plainButton(icon(iconId.xmark), 'headbands-end');
    end.setAttribute('aria-label', STR.endTurn);
    end.addEventListener(evt.click, endTurn);
    const top = div('headbands-top');
    top.append(timerNode, scoreNode);
    stage.className = 'headbands-stage';
    stage.replaceChildren(passBtn, okBtn, top, wordNode, end);
    box.replaceChildren(stage);
  }

  function startTurn() {
    phase = PHASE.turn;
    results = [];
    detector = newDetector();
    const first = drawWord(words, saved.u, -1, randomInt);
    current = first.index;
    saved = { u: first.used, s: saved.s };
    endAt = Date.now() + length * MS;
    say(STR.goSay);
    buildStage();
    refresh();
    timer = setInterval(() => {
      if (Date.now() >= endAt) endTurn();
      else refresh();
    }, TICK_MS);
  }

  function flash(ok) {
    clearTimeout(flashTimer);
    stage.classList.remove('headbands-flash-ok', 'headbands-flash-pass');
    stage.classList.add(ok ? 'headbands-flash-ok' : 'headbands-flash-pass');
    flashTimer = setTimeout(() => stage.classList.remove('headbands-flash-ok', 'headbands-flash-pass'), FLASH_MS);
  }

  function answer(ok) {
    if (phase !== PHASE.turn) return;
    results.push({ w: words[current], ok });
    flash(ok);
    buzz();
    say(ok ? STR.announceCorrect(turnScore(results)) : STR.announcePass);
    const next = drawWord(words, saved.u, current, randomInt);
    current = next.index;
    saved = { u: next.used, s: saved.s };
    persist();
    refresh();
  }

  function endTurn() {
    if (phase !== PHASE.turn) return;
    phase = PHASE.end;
    stopAll();
    saved = recordTurn(saved, results);
    persist();
    renderEnd();
    say(STR.announceEnd(turnScore(results)));
    if (turnScore(results) > 0) celebrate();
  }

  function renderEnd() {
    const score = turnScore(results);
    const list = ul('headbands-results');
    results.forEach((r) => {
      const mark = span(classes('headbands-mark', r.ok ? 'ok' : 'miss'), '');
      mark.append(icon(r.ok ? iconId.check : iconId.xmark));
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', r.ok ? STR.yes : STR.no);
      const row = li('headbands-result-row');
      row.append(mark, span('headbands-result-word', r.w));
      list.append(row);
    });
    const next = button(STR.nextPlayer, STR.nextPlayer, 'primary headbands-start');
    next.addEventListener(evt.click, () => renderReady(score));
    box.replaceChildren(
      p('headbands-how', STR.timesUp),
      div('headbands-big', String(score)),
      p('muted', STR.score(score)),
      list,
      next,
    );
  }

  renderReady();
  return () => {
    disposed = true;
    stopAll();
    life.abort();
  };
}

function answerKey() {
  return null;
}

function summary(def, state) {
  return summaryText(state);
}

export default {
  type: 'headbands',
  label: 'Headbands',
  help: STR.hint,
  icon: '🤔',
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
