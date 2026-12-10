// DOM parts shared by the pass-the-phone word games (Charades, Headbands). Each game passes its own STR and class prefix.
import { button, div, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { countUp, wait } from '../core/feel.js';
import { celebrate, feel } from '../data/juice.js';
import { choiceToggle } from '../components/rows.js';
import { listEditor } from '../components/list-editor.js';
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
const BEAT_MS = 600;
const COUNT_MS = 700;
const SHAKE_MS = 500;

// The problems for a def, as the game's STR texts (tooFew, tooLong, badSeconds).
export function validateWords(def, STR) {
  const problems = validateDef(def);
  const out = [];
  if (problems.words) out.push(STR.tooFew);
  if (problems.long) out.push(STR.tooLong);
  if (problems.seconds) out.push(STR.badSeconds);
  return out;
}

// The wizard form body: seconds per turn, the word list and an "Add starter words" button. `type` prefixes the class names.
export function wordsEditor({ type, def, onChange, STR, starters }) {
  let words = def?.w ?? [];
  let seconds = turnSeconds(def);
  const emit = () => {
    const next = { w: words };
    if (seconds !== DEFAULT_SECONDS) next.t = seconds;
    onChange(next);
  };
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
        emit();
      },
    }));
  }

  const starter = button(STR.starter, STR.starter, `${type}-starter`);
  starter.addEventListener(evt.click, () => {
    words = mergeStarters(words, starters).items.slice(0, MAX_WORDS);
    renderList();
    emit();
  });
  renderList();
  box.append(span('section-label', STR.secondsLabel), toggle, slot, starter);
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
  timerNode.classList.remove('warn');
  timerNode.classList.add('danger', 'shake');
  feel('bad');
  await wait(SHAKE_MS, signal);
}

// Rolls `node` up from 0 to the turn's score with soft ticks, then cheers a non-zero score.
// `format(n)` is the text for a number (default: the number); `alive()` says the screen is still mounted.
export async function rollScore(node, to, { format = String, signal, alive }) {
  await wait(BEAT_MS, signal);
  if (!alive()) return;
  let steps = 0;
  await countUp(node, to, {
    ms: COUNT_MS,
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
