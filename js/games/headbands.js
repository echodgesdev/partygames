import { button, classes, div, h2, li, p, plainButton, span, strong, ul } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { randomInt } from '../core/math.js';
import { holdWakeLock } from '../core/wakelock.js';
import { countUp, TIMING } from '../core/feel.js';
import { feel } from '../data/juice.js';
import { liveRegion, resultSlot, turnClock } from '../ui/game-kit.js';
import { rollScore, shakeTimeUp, swapWord, validateWords, wordsEditor } from './word-turns.js';
import {
  ANSWER,
  MAX_WORD,
  MIN_WORDS,
  bestScore,
  done as turnsDone,
  drawWord,
  newDetector,
  normaliseState,
  pitchFrom,
  recordTurn,
  shareText,
  stepDetector,
  summaryText,
  turnScore,
  turnSeconds,
  unusedIndices,
  wordsOf,
  progress,
} from './headbands-logic.js';

const END_HOLD_MS = 600;

const STR = {
  hint: 'Words, names or phrases for the guesser. One phone is passed around: the guesser holds it on their forehead, screen facing friends, who shout clues. Tilt down (or tap the right side) for correct, tilt up (or tap the left side) to pass.',
  placeholder: 'Word or name',
  add: 'Add Word',
  starter: 'Add Starter Words',
  secondsLabel: 'Seconds Per Turn',
  seconds: (n) => `${n}s`,
  tooFew: `Add at least ${MIN_WORDS} words`,
  tooLong: `Words can be up to ${MAX_WORD} characters`,
  badSeconds: 'Pick a turn length from the list',
  how1: 'Hold the phone on your forehead. Friends shout clues.',
  how2: 'Tilt down or tap right = correct. Tilt up or tap left = pass.',
  start: 'Start Turn',
  getReady: 'Put the phone on your forehead',
  correct: 'Correct',
  pass: 'Pass',
  endTurn: 'End Turn',
  endTurnHold: 'Hold to end the turn',
  timerLabel: 'Time left',
  score: (n) => `${n} correct`,
  timesUp: "Time's up",
  yes: 'Correct',
  no: 'Passed',
  nextPlayer: 'Next Player',
  noWords: 'This game has no words yet.',
  keyTitle: (n) => `${n} words`,
  goSay: 'Go',
  announceCorrect: (n) => `Correct. ${n}`,
  announcePass: 'Pass',
  statBest: 'Best Turn',
  statLast: 'Last Turn',
  statTurns: 'Turns Played',
  resultsTitle: 'Your Turns',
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
const MS = 1000;
const SCORE_MS = 300;
const RESULT_GLYPH = '🤔';
const PHASE = Object.freeze({ ready: 'ready', count: 'count', turn: 'turn', shake: 'shake', end: 'end' });

function blank() {
  return { w: [] };
}

function validate(def) {
  return validateWords(def, STR, 'headbands');
}

function editor(def, onChange) {
  return wordsEditor({ type: 'headbands', def, onChange, STR, starters: STARTERS });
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
  let flashTimer = 0;
  let countTimer = 0;
  let turnLife = null;
  let detector = newDetector();
  let disposed = false;
  const box = div('stack center headbands-play');
  const live = liveRegion();
  root.replaceChildren(box, live.el);
  const endHost = div('result-slot');
  const endCard = resultSlot(endHost, ctx, { place: 'append' });

  function persist() {
    ctx.save({ u: saved.u, s: saved.s });
  }

  function stopAll() {
    clock.stop();
    clearTimeout(flashTimer);
    clearTimeout(countTimer);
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
    if (saved.s.length) {
      const best = bestScore(saved.s);
      endCard.show({
        glyph: RESULT_GLYPH,
        title: STR.resultsTitle,
        stats: [
          { label: STR.statBest, value: best },
          { label: STR.statLast, value: saved.s.at(-1) },
          { label: STR.statTurns, value: saved.s.length },
        ],
        share: { title: STR.resultsTitle, text: shareText(ctx.partyName, best) },
      });
      parts.push(endHost);
    }
    parts.push(start);
    if (lastScore !== null) parts.unshift(h2('headbands-result', STR.score(lastScore)));
    box.replaceChildren(...parts);
  }

  async function onStart() {
    if (phase !== PHASE.ready) return;
    phase = PHASE.count;
    endCard.clear(); // the next ready screen gets a fresh card with the new turn counted in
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
    if (n === COUNTDOWN_FROM) live.say(STR.getReady);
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
  const clock = turnClock({ node: timerNode, seconds: length, signal: life.signal, onEnd: timeUp });

  function refresh() {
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
    // A short hold, so a stray tap from the forehead cannot end the turn. Keyboard activation (detail 0) ends at once.
    let holdTimer = 0;
    const cancelHold = () => {
      clearTimeout(holdTimer);
      holdTimer = 0;
      end.classList.remove('holding');
    };
    end.addEventListener(evt.pointerdown, () => {
      end.classList.add('holding');
      holdTimer = setTimeout(() => {
        cancelHold();
        endTurn();
      }, END_HOLD_MS);
    });
    end.addEventListener(evt.pointerup, cancelHold);
    end.addEventListener(evt.pointercancel, cancelHold);
    end.addEventListener('pointerleave', cancelHold);
    end.addEventListener(evt.click, (e) => {
      if (e.detail === 0) endTurn();
    });
    end.title = STR.endTurnHold;
    const top = div('headbands-top');
    top.append(timerNode, scoreNode);
    stage.className = 'headbands-stage';
    stage.replaceChildren(passBtn, okBtn, top, wordNode, end);
    box.replaceChildren(stage);
  }

  function startTurn() {
    phase = PHASE.turn;
    timerNode.className = 'headbands-timer';
    results = [];
    detector = newDetector();
    const first = drawWord(words, saved.u, -1, randomInt);
    current = first.index;
    saved = { u: first.used, s: saved.s };
    live.say(STR.goSay);
    buildStage();
    refresh();
    clock.start();
  }

  function flash(ok) {
    clearTimeout(flashTimer);
    stage.classList.remove('headbands-flash-ok', 'headbands-flash-pass');
    stage.classList.add(ok ? 'headbands-flash-ok' : 'headbands-flash-pass');
    flashTimer = setTimeout(() => stage.classList.remove('headbands-flash-ok', 'headbands-flash-pass'), TIMING.flash);
  }

  function answer(ok) {
    if (phase !== PHASE.turn) return;
    results.push({ w: words[current], ok });
    flash(ok);
    feel(ok ? 'good' : 'bad');
    live.say(ok ? STR.announceCorrect(turnScore(results)) : STR.announcePass);
    const next = drawWord(words, saved.u, current, randomInt);
    current = next.index;
    saved = { u: next.used, s: saved.s };
    persist();
    refresh();
    swapWord(wordNode, 'headbands');
    if (ok) countUp(scoreNode, turnScore(results), { from: turnScore(results) - 1, ms: SCORE_MS, signal: life.signal });
  }

  async function timeUp() {
    if (phase !== PHASE.turn) return;
    phase = PHASE.shake;
    await shakeTimeUp(timerNode, life.signal);
    if (disposed) return;
    phase = PHASE.turn;
    endTurn();
  }

  function endTurn() {
    if (phase !== PHASE.turn) return;
    phase = PHASE.end;
    stopAll();
    saved = recordTurn(saved, results);
    persist();
    renderEnd();
    live.say(STR.announceEnd(turnScore(results)));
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
    const big = div('headbands-big', '0');
    box.replaceChildren(
      p('headbands-how', STR.timesUp),
      big,
      p('muted', STR.score(score)),
      list,
      next,
    );
    rollScore(big, score, { signal: life.signal, alive: () => !disposed && big.isConnected });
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

function done(def, state) {
  return turnsDone(state ?? null) === true;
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
  done,
  progress,
};
