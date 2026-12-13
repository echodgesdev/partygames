import { button, classes, div, h2, iconButton, input, labeledButton, ol, li, p, plainButton, setPressed, span, strong, textarea } from '../core/dom.js';
import { feel } from '../data/juice.js';
import { evt } from '../core/events.js';
import { countUp, TIMING, wait } from '../core/feel.js';
import { endGame, liveRegion, shake } from '../ui/game-kit.js';
import { iconId } from '../core/icons.js';
import { clamp } from '../core/math.js';
import { textField } from '../ui/controls.js';
import {
  DEFAULT_POINTS,
  MAX_CHOICES,
  MIN_CHOICES,
  STARTERS,
  choiceLabel,
  correctCount,
  currentIndex,
  isCorrect,
  showsAnswers,
  isFinished,
  maxScore,
  mergeStarters,
  score,
  shareText,
  validAnswers,
  validatePoints,
  progress,
} from './trivia-logic.js';

const STR = {
  hint: 'Add questions with 2 to 6 choices, one of them correct, and the points each is worth. Guests lock in one answer per question. Trivia needs an access code so guests cannot peek at the answers.',
  showAnswers: 'Show Answers After Each Question',
  next: 'Next Question',
  seeResults: 'See Results',
  rightAnswer: 'Right Answer',
  correctAnnounce: 'Correct!',
  wrongAnnounce: (answer) => `Not quite. The answer was ${answer}.`,
  statCorrect: 'Correct',
  correctOf: (n, total) => `${n} of ${total}`,
  scoreLabel: (n) => `Score: ${n}`,
  progress: (n, total) => `Question ${n} of ${total}`,
  points: (n) => `${n} ${n === 1 ? 'point' : 'points'}`,
  lockIn: 'Lock In',
  lockTitle: 'Lock in this answer. You cannot change it afterward.',
  doneTitle: 'All Done',
  doneScore: (n, max) => `${n} of ${max} points`,
  doneNote: 'The host will reveal the answers.',
  adding: 'Adding up your score',
  statScore: 'Score',
  statAnswered: 'Answered',
  statPossible: 'Points Possible',
  empty: 'This trivia has no questions yet.',
  questionNo: (n) => `Question ${n}`,
  questionPlaceholder: 'Question',
  choicePlaceholder: (n) => `Choice ${n}`,
  correctTitle: 'Mark as the correct answer',
  correctFor: (n) => `Choice ${n} is the correct answer`,
  addChoice: 'Add Choice',
  removeChoice: 'Remove choice',
  addQuestion: 'Add Question',
  starter: 'Add Starter Questions',
  removeQuestion: 'Remove question',
  moveUp: 'Move question up',
  moveDown: 'Move question down',
  pointsLabel: 'Points',
  lockedAnnounce: (n, total, pts) => `Answer locked in for question ${n} of ${total}. Score: ${pts}.`,
  doneAnnounce: (pts, max) => `All done. ${pts} of ${max} points.`,
  choiceCount: (n) => `${n} choices`,
  keyMax: (max) => `Maximum total: ${max} points`,
  keyCorrect: 'Correct Answer',
  summaryPts: (n) => `${n} pts`,
  summaryDone: (n, max) => `${n}/${max} pts`,
  noQuestions: 'Add at least one question.',
  emptyQuestion: (n) => `Question ${n} has no text.`,
  fewChoices: (n) => `Question ${n} needs at least 2 choices.`,
  badCorrect: (n) => `Question ${n}: pick a correct answer from the filled-in choices.`,
  badPoints: (n) => `Question ${n}: points must be a whole number above 0.`,
};

const LETTERS = 'ABCDEF';
const TICK_EVERY = 3;
const ADDING_MS = 900; // the "adding up" pause before the final card: longer than TIMING.beat on purpose
const TROPHY = '🏆';
const SPARKS = 6;
const SPARK = '✦';

function withOption(q, on) {
  return on ? { q, r: 1 } : { q };
}

function blank() {
  return { q: [] };
}

function newQuestion() {
  return ['', ['', ''], 0, DEFAULT_POINTS];
}

function validate(def) {
  const q = Array.isArray(def?.q) ? def.q : [];
  if (!q.length) return [STR.noQuestions];
  const problems = [];
  q.forEach(([text, choices, correct, points], i) => {
    const n = i + 1;
    const list = Array.isArray(choices) ? choices : [];
    if (!String(text ?? '').trim()) problems.push(STR.emptyQuestion(n));
    if (list.filter((c) => String(c ?? '').trim()).length < MIN_CHOICES) problems.push(STR.fewChoices(n));
    else if (!Number.isInteger(correct) || correct < 0 || correct >= list.length || !String(list[correct] ?? '').trim()) {
      problems.push(STR.badCorrect(n));
    }
    if (!validatePoints(points)) problems.push(STR.badPoints(n));
  });
  return problems;
}

function editor(def, onChange) {
  let questions = (Array.isArray(def?.q) ? def.q : []).map(([text, choices, correct, points]) => [
    text,
    [...choices],
    correct,
    points,
  ]);
  const box = div('stack trivia-editor');
  let reveal = Boolean(def?.r);
  const emit = () => onChange(withOption(questions.map(([t, c, k, pts]) => [t, [...c], k, pts]), reveal));
  const change = () => {
    emit();
    render();
  };

  function choiceRow(item, qi, ci) {
    const row = div('trivia-ed-choice');
    const radio = input({ type: 'radio', name: `trivia-correct-${qi}`, class: 'trivia-ed-radio', title: STR.correctTitle, 'aria-label': STR.correctFor(ci + 1) });
    radio.checked = item[2] === ci;
    radio.addEventListener(evt.change, () => {
      item[2] = ci;
      emit();
    });
    const field = textField(STR.choicePlaceholder(ci + 1), 'trivia-ed-input');
    field.setAttribute('aria-label', STR.choicePlaceholder(ci + 1));
    field.value = item[1][ci];
    field.addEventListener(evt.input, () => {
      item[1][ci] = field.value;
      emit();
    });
    const remove = iconButton(iconId.xmark, STR.removeChoice, 'trivia-ed-small');
    remove.disabled = item[1].length <= MIN_CHOICES;
    remove.addEventListener(evt.click, () => {
      item[1].splice(ci, 1);
      if (item[2] === ci) item[2] = 0;
      else if (item[2] > ci) item[2] -= 1;
      change();
    });
    row.append(radio, field, remove);
    return row;
  }

  function questionCard(item, qi) {
    const card = div('trivia-ed-card');
    const head = div('trivia-ed-head');
    const move = (by) => {
      const to = clamp(qi + by, 0, questions.length - 1);
      if (to === qi) return;
      questions.splice(to, 0, questions.splice(qi, 1)[0]);
      change();
    };
    const up = iconButton(iconId.chevronUp, STR.moveUp, 'trivia-ed-small');
    up.disabled = qi === 0;
    up.addEventListener(evt.click, () => move(-1));
    const down = iconButton(iconId.chevronDown, STR.moveDown, 'trivia-ed-small');
    down.disabled = qi === questions.length - 1;
    down.addEventListener(evt.click, () => move(1));
    const del = iconButton(iconId.trashCan, STR.removeQuestion, 'trivia-ed-small danger');
    del.addEventListener(evt.click, () => {
      questions.splice(qi, 1);
      change();
    });
    head.append(span('section-label', STR.questionNo(qi + 1)), span('trivia-ed-spacer'), up, down, del);

    const text = textarea({ class: 'field trivia-ed-question', rows: 2, placeholder: STR.questionPlaceholder, 'aria-label': STR.questionNo(qi + 1) });
    text.value = item[0];
    text.addEventListener(evt.input, () => {
      item[0] = text.value;
      emit();
    });

    const choices = div({ class: 'trivia-ed-choices', role: 'group', 'aria-label': STR.questionNo(qi + 1) });
    choices.append(...item[1].map((_, ci) => choiceRow(item, qi, ci)));

    const foot = div('trivia-ed-foot');
    const add = button(STR.addChoice, STR.addChoice);
    add.disabled = item[1].length >= MAX_CHOICES;
    add.addEventListener(evt.click, () => {
      item[1].push('');
      change();
    });
    const pts = input({ type: 'number', class: 'field trivia-ed-points', min: 1, step: 1, inputmode: 'numeric', 'aria-label': STR.pointsLabel });
    pts.value = item[3] ? String(item[3]) : '';
    pts.addEventListener(evt.input, () => {
      item[3] = pts.value === '' ? 0 : Number(pts.value);
      emit();
    });
    foot.append(add, span('trivia-ed-spacer'), span('muted', STR.pointsLabel), pts);

    card.append(head, text, choices, foot);
    return card;
  }

  function render() {
    const add = button(STR.addQuestion, STR.addQuestion, 'primary');
    add.addEventListener(evt.click, () => {
      questions.push(newQuestion());
      change();
    });
    const starter = button(STR.starter, STR.starter, 'trivia-starter');
    starter.addEventListener(evt.click, () => {
      questions = mergeStarters(questions, STARTERS).items;
      change();
    });
    const toggle = labeledButton(iconId.check, STR.showAnswers, 'trivia-reveal-toggle');
    setPressed(toggle, reveal);
    toggle.addEventListener(evt.click, () => {
      reveal = !reveal;
      setPressed(toggle, reveal);
      emit();
    });
    box.replaceChildren(toggle, ...questions.map(questionCard), add, starter);
  }

  render();
  return box;
}

function play(root, ctx) {
  const def = ctx.def;
  const questions = Array.isArray(def?.q) ? def.q : [];
  let answers = validAnswers(def, ctx.state);
  let picked = null;
  let review = null;
  const reveal = showsAnswers(def);
  const life = new AbortController();
  const box = div('stack trivia-play');
  const live = liveRegion();

  function stateNow() {
    return { a: answers };
  }

  function scoreLine() {
    return div('trivia-score', STR.scoreLabel(score(def, stateNow())));
  }

  function rollScore(from) {
    const el = box.querySelector('.trivia-score');
    const to = score(def, stateNow());
    if (!el || from === to) return;
    let steps = 0;
    countUp(el, to, {
      from,
      ms: TIMING.count,
      format: STR.scoreLabel,
      onStep: () => (++steps % TICK_EVERY === 0 ? feel('tick') : null),
      signal: life.signal,
    });
  }

  function renderDone(beat) {
    const total = maxScore(def);
    const points = score(def, stateNow());
    const done = div('trivia-done stack center');
    box.replaceChildren(scoreLine(), done);
    const title = h2({ class: 'trivia-done-title', tabindex: '-1' }, STR.doneTitle);
    const showCard = (win) => {
      if (life.signal.aborted) return;
      title.classList.add('sr-only');
      done.replaceChildren(
        title,
        endGame({
          win,
          glyph: TROPHY,
          title: STR.doneTitle,
          sub: STR.doneNote,
          stats: reveal
            ? [
                { label: STR.statScore, value: points },
                { label: STR.statCorrect, value: correctCount(def, stateNow()), format: (n) => STR.correctOf(n, questions.length) },
                { label: STR.statPossible, value: total },
              ]
            : [
                { label: STR.statScore, value: points },
                { label: STR.statAnswered, value: answers.length },
                { label: STR.statPossible, value: total },
              ],
          share: { title: STR.doneTitle, text: shareText(ctx.partyName, points, total) },
        }),
      );
    };
    if (!beat) {
      showCard(false);
      return;
    }
    done.append(title, div({ class: 'trivia-adding', 'aria-hidden': 'true' }, STR.adding, span('trivia-dots', '')));
    wait(ADDING_MS, life.signal).then(() => {
      showCard(points * 2 >= total);
      feel('reveal');
    });
  }

  function sparkles() {
    const burst = span({ class: 'trivia-burst', 'aria-hidden': 'true' });
    for (let k = 0; k < SPARKS; k++) {
      const angle = (k / SPARKS) * Math.PI * 2 + 0.4;
      const spark = span('trivia-spark', SPARK);
      spark.style.setProperty('--dx', `${Math.round(Math.cos(angle) * 46)}px`);
      spark.style.setProperty('--dy', `${Math.round(Math.sin(angle) * 30)}px`);
      burst.append(spark);
    }
    return burst;
  }

  function lockIn(choice) {
    const i = answers.length;
    const ok = isCorrect(def, i, choice);
    const before = score(def, stateNow());
    answers = [...answers, choice];
    picked = null;
    ctx.save(stateNow());
    review = { i, choice, ok };
    const pts = score(def, stateNow());
    renderAll();
    rollScore(before);
    if (ok) {
      feel('good');
      live.say(STR.correctAnnounce);
    } else if (reveal) {
      feel('bad');
      live.say(STR.wrongAnnounce(questions[i][1][questions[i][2]]));
    } else {
      feel('stamp');
      live.say(STR.lockedAnnounce(answers.length, questions.length, pts));
    }
    box.querySelector('.trivia-next')?.focus();
  }

  function advance() {
    review = null;
    const finished = isFinished(def, stateNow());
    renderAll(finished, !finished);
    if (finished) {
      live.say(STR.doneAnnounce(score(def, stateNow()), maxScore(def)));
      box.querySelector('.trivia-done-title')?.focus();
    } else {
      box.querySelector('.trivia-question')?.focus();
    }
  }

  function reviewStatus(ci) {
    if (!review) return '';
    if (ci === review.choice) return review.ok ? 'ok' : reveal ? 'bad' : 'picked';
    if (reveal && !review.ok && ci === questions[review.i][2]) return 'reveal';
    return '';
  }

  function renderQuestion(slide) {
    const i = review ? review.i : currentIndex(def, stateNow());
    const [text, choices, , points] = questions[i];
    const lock = button(STR.lockIn, STR.lockTitle, 'primary trivia-lock');
    lock.disabled = picked === null;
    lock.addEventListener(evt.click, () => {
      if (picked !== null) lockIn(picked);
    });
    const list = div({ class: 'trivia-choices', role: 'group', 'aria-label': text });
    choices.forEach((choice, ci) => {
      const status = reviewStatus(ci);
      const chosen = review ? ci === review.choice : picked === ci;
      const tile = plainButton('', classes('trivia-choice', chosen && 'selected', status && `trivia-${status}`));
      tile.append(span({ class: 'trivia-letter', 'aria-hidden': 'true' }, LETTERS[ci]), span('trivia-choice-text', choice));
      tile.setAttribute('aria-label', choiceLabel(LETTERS[ci], choice, status));
      if (review) {
        tile.disabled = true;
        if (status === 'reveal') tile.append(span({ class: 'trivia-right', 'aria-hidden': 'true' }, STR.rightAnswer));
        if (status === 'ok') tile.append(sparkles());
        if (status === 'bad') shake(tile);
        list.append(tile);
        return;
      }
      tile.setAttribute('aria-pressed', String(picked === ci));
      tile.addEventListener(evt.click, () => {
        picked = ci;
        feel('tap');
        tile.classList.remove('pressed');
        void tile.offsetWidth;
        tile.classList.add('pressed');
        for (const [k, node] of [...list.children].entries()) {
          node.classList.toggle('selected', k === ci);
          node.setAttribute('aria-pressed', String(k === ci));
        }
        lock.disabled = false;
      });
      list.append(tile);
    });
    const meta = div('trivia-meta');
    meta.append(span('trivia-progress', STR.progress(i + 1, questions.length)), span('badge', STR.points(points)));
    const question = div({ class: 'trivia-question', tabindex: '-1' }, text);
    let action = lock;
    if (review) {
      action = button(i + 1 >= questions.length ? STR.seeResults : STR.next, '', 'primary trivia-lock trivia-next');
      action.addEventListener(evt.click, advance);
    }
    box.replaceChildren(scoreLine(), meta, question, list, action);
    if (slide) for (const node of [question, list]) node.classList.add('trivia-in');
  }

  function renderAll(beat = false, slide = false) {
    if (!questions.length) box.replaceChildren(p('muted', STR.empty));
    else if (review) renderQuestion(false);
    else if (isFinished(def, stateNow())) renderDone(beat);
    else renderQuestion(slide);
  }

  renderAll();
  root.replaceChildren(box, live.el);
  return () => life.abort();
}

function answerKey(def) {
  const q = Array.isArray(def?.q) ? def.q : [];
  const box = div('stack trivia-key');
  box.append(strong('trivia-key-max', STR.keyMax(maxScore(def))));
  const list = ol('trivia-key-list');
  for (const [text, choices, correct, points] of q) {
    const item = li('trivia-key-item');
    const head = div('trivia-key-head');
    head.append(span('trivia-key-q', text), span('badge', STR.points(points)));
    const opts = div('trivia-key-choices');
    choices.forEach((choice, ci) => {
      const row = div(classes('trivia-key-choice', ci === correct && 'correct'));
      row.append(span('trivia-letter', LETTERS[ci]), span('trivia-choice-text', choice));
      if (ci === correct) row.append(span('trivia-key-mark', STR.keyCorrect));
      opts.append(row);
    });
    item.append(head, opts);
    list.append(item);
  }
  box.append(list);
  return box;
}

function summary(def, state) {
  const answers = validAnswers(def, state);
  if (!answers.length) return '';
  const points = score(def, state);
  return isFinished(def, state) ? STR.summaryDone(points, maxScore(def)) : STR.summaryPts(points);
}

function done(def, state) {
  return isFinished(def, state ?? null) === true;
}

export default {
  type: 'trivia',
  label: 'Trivia',
  help: STR.hint,
  icon: '❓',
  requiresLock: true,
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
  done,
  progress,
};
