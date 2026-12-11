// DOM parts shared by the pass-the-phone word games (Charades, Headbands). Each game passes its own STR and class prefix.
import { button, div, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { countUp, TIMING, wait } from '../core/feel.js';
import { celebrate, feel } from '../data/juice.js';
import { shake } from '../ui/game-kit.js';
import { choiceToggle } from '../ui/rows.js';
import { listEditor } from '../ui/list-editor.js';
import { packPicker } from './pack-picker.js';
import {
  DEFAULT_SECONDS,
  MAX_WORD,
  MAX_WORDS,
  SECONDS,
  mergeStarters,
  turnSeconds,
  validateDef,
} from './word-turns-logic.js';

const TICK_EVERY = 3;

// The problems for a def, as the game's STR texts (tooFew, tooLong, badSeconds).
export function validateWords(def, STR, type) {
  const problems = validateDef(def, type);
  const out = [];
  if (problems.words) out.push(STR.tooFew);
  if (problems.many) out.push(STR.tooMany ?? `Use at most ${MAX_WORDS} words`);
  if (problems.long) out.push(STR.tooLong);
  if (problems.seconds) out.push(STR.badSeconds);
  return out;
}

// The wizard form body: seconds per turn, the word list and an "Add starter words" button. `type` prefixes the class names.
export function wordsEditor({ type, def, onChange, STR, starters }) {
  let words = def?.w ?? [];
  let seconds = turnSeconds(def);
  let pack = Array.isArray(def?.k) ? def.k : null;
  const ownCount = () => words.filter((w) => String(w ?? '').trim()).length;
  const emit = () => {
    const next = { w: words };
    if (pack) next.k = pack;
    if (seconds !== DEFAULT_SECONDS) next.t = seconds;
    onChange(next);
  };
  let picker = null;
  const box = div(`stack tight ${type}-editor`);
  const slot = div(`${type}-list`);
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
        picker?.setMax(MAX_WORDS - ownCount());
        emit();
      },
    }));
  }

  const starter = button(STR.starter, STR.starter, `${type}-starter`);
  starter.addEventListener(evt.click, () => {
    words = mergeStarters(words, starters).items.slice(0, MAX_WORDS);
    renderList();
    picker.setMax(MAX_WORDS - ownCount());
    emit();
  });
  renderList();
  picker = packPicker({
    type,
    value: pack,
    max: MAX_WORDS - ownCount(),
    step: 10,
    start: 40,
    onChange: (k) => {
      pack = k;
      emit();
    },
  });
  box.append(picker.el, span('section-label', STR.secondsLabel), toggle, slot, starter);
  return box;
}

// Restarts the word's swap animation (class `<type>-swap`).
export function swapWord(node, type) {
  const name = `${type}-swap`;
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}

// The turn clock's time-up beat: shows 0, shakes in red and buzzes. Resolves after the shake; the caller checks it is still mounted.
export async function shakeTimeUp(timerNode, signal) {
  timerNode.textContent = '0';
  timerNode.classList.remove('warn', 'tense'); // .tense's pulse would override the shake
  timerNode.classList.add('danger');
  shake(timerNode);
  feel('warn');
  await wait(TIMING.shake, signal);
}

// Rolls `node` up from 0 to the turn's score with soft ticks, then cheers a non-zero score.
// `format(n)` is the text for a number (default: the number); `alive()` says the screen is still mounted.
export async function rollScore(node, to, { format = String, signal, alive }) {
  await wait(TIMING.beat, signal);
  if (!alive()) return;
  let steps = 0;
  await countUp(node, to, {
    ms: TIMING.count,
    format,
    onStep: () => (++steps % TICK_EVERY === 0 ? feel('tick') : null),
    signal,
  });
  if (!alive()) return;
  node.textContent = format(to);
  if (to > 0) {
    feel('good');
    celebrate();
  }
}
