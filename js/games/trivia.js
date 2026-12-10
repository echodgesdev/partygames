import { button, classes, div, h2, iconButton, input, ol, li, p, plainButton, span, strong, textarea } from '../core/dom.js';
import { celebrate } from '../data/juice.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { clamp } from '../core/math.js';
import { textField } from '../components/controls.js';
import {
  DEFAULT_POINTS,
  MAX_CHOICES,
  MIN_CHOICES,
  STARTERS,
  currentIndex,
  isFinished,
  maxScore,
  mergeStarters,
  score,
  validAnswers,
  validatePoints,
} from './trivia-logic.js';

const STR = {
  scoreLabel: (n) => `Score: ${n}`,
  progress: (n, total) => `Question ${n} of ${total}`,
  points: (n) => `${n} ${n === 1 ? 'point' : 'points'}`,
  lockIn: 'Lock in',
  lockTitle: 'Lock in this answer. You cannot change it afterwards.',
  doneTitle: 'All done',
  doneScore: (n, max) => `${n} of ${max} points`,
  doneNote: 'The host will reveal the answers.',
  empty: 'This trivia has no questions yet.',
  questionNo: (n) => `Question ${n}`,
  questionPlaceholder: 'Question',
  choicePlaceholder: (n) => `Choice ${n}`,
  correctTitle: 'Mark as the correct answer',
  correctFor: (n) => `Choice ${n} is the correct answer`,
  addChoice: 'Add choice',
  removeChoice: 'Remove choice',
  addQuestion: 'Add question',
  starter: 'Add starter questions',
  removeQuestion: 'Remove question',
  moveUp: 'Move question up',
  moveDown: 'Move question down',
  pointsLabel: 'Points',
  lockedAnnounce: (n, total, pts) => `Answer locked in for question ${n} of ${total}. Score: ${pts}.`,
  doneAnnounce: (pts, max) => `All done. ${pts} of ${max} points.`,
  choiceCount: (n) => `${n} choices`,
  keyMax: (max) => `Maximum total: ${max} points`,
  keyCorrect: 'Correct answer',
  summaryPts: (n) => `${n} pts`,
  summaryDone: (n, max) => `${n}/${max} pts`,
  noQuestions: 'Add at least one question.',
  emptyQuestion: (n) => `Question ${n} has no text.`,
  fewChoices: (n) => `Question ${n} needs at least 2 choices.`,
  badCorrect: (n) => `Question ${n}: pick a correct answer from the filled-in choices.`,
  badPoints: (n) => `Question ${n}: points must be a whole number above 0.`,
};

const LETTERS = 'ABCDEF';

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
  const emit = () => onChange({ q: questions.map(([t, c, k, pts]) => [t, [...c], k, pts]) });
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
    box.replaceChildren(...questions.map(questionCard), add, starter);
  }

  render();
  return box;
}

function play(root, ctx) {
  const def = ctx.def;
  const questions = Array.isArray(def?.q) ? def.q : [];
  let answers = validAnswers(def, ctx.state);
  let picked = null;
  const box = div('stack trivia-play');
  const live = div({ class: 'trivia-sr', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });

  function announce(text) {
    live.textContent = '';
    live.textContent = text;
  }

  function stateNow() {
    return { a: answers };
  }

  function scoreLine() {
    return div('trivia-score', STR.scoreLabel(score(def, stateNow())));
  }

  function renderDone() {
    const total = maxScore(def);
    const done = div('trivia-done stack center');
    box.replaceChildren(scoreLine(), done);
    done.append(
      h2({ class: 'trivia-done-title', tabindex: '-1' }, STR.doneTitle),
      div('trivia-done-score', STR.doneScore(score(def, stateNow()), total)),
      p('muted', STR.doneNote),
    );
  }

  function renderQuestion() {
    const i = currentIndex(def, stateNow());
    const [text, choices, , points] = questions[i];
    const lock = button(STR.lockIn, STR.lockTitle, 'primary trivia-lock');
    lock.disabled = picked === null;
    lock.addEventListener(evt.click, () => {
      if (picked === null) return;
      answers = [...answers, picked];
      picked = null;
      ctx.save(stateNow());
      const total = questions.length;
      const pts = score(def, stateNow());
      renderAll();
      if (isFinished(def, stateNow())) {
        announce(STR.doneAnnounce(pts, maxScore(def)));
        box.querySelector('.trivia-done-title')?.focus();
        celebrate();
      } else {
        announce(STR.lockedAnnounce(answers.length, total, pts));
        box.querySelector('.trivia-question')?.focus();
      }
    });
    const list = div({ class: 'trivia-choices', role: 'group', 'aria-label': text });
    choices.forEach((choice, ci) => {
      const tile = plainButton('', classes('trivia-choice', picked === ci && 'selected'));
      tile.setAttribute('aria-pressed', String(picked === ci));
      tile.append(span({ class: 'trivia-letter', 'aria-hidden': 'true' }, LETTERS[ci]), span('trivia-choice-text', choice));
      tile.setAttribute('aria-label', `${LETTERS[ci]}: ${choice}`);
      tile.addEventListener(evt.click, () => {
        picked = ci;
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
    box.replaceChildren(scoreLine(), meta, div({ class: 'trivia-question', tabindex: '-1' }, text), list, lock);
  }

  function renderAll() {
    if (!questions.length) box.replaceChildren(p('muted', STR.empty));
    else if (isFinished(def, stateNow())) renderDone();
    else renderQuestion();
  }

  renderAll();
  root.replaceChildren(box, live);
  return () => {};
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

export default {
  type: 'trivia',
  label: 'Trivia',
  icon: '❓',
  requiresLock: true,
  blank,
  validate,
  editor,
  play,
  answerKey,
  summary,
};
