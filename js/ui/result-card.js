// The end-of-game results card: a glyph, a title, stats that count up, and an optional share button.
import { div, labeledButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { countUp, wait } from '../core/feel.js';
import { iconId } from '../core/icons.js';
import { feel } from '../data/juice.js';
import { shareText } from './share.js';

const STR = {
  share: 'Share Result',
  copied: 'Result copied. Paste it to your friends.',
};
const STAGGER_MS = 220;
const TICK_EVERY = 3; // play a tick on every 3rd number change, so long count-ups stay soft

// stats: [{ label, value, format?, countUp? }]. A number value counts up unless countUp is false; text shows as is.
// share: { title, text } builds a "Share result" button (share sheet, else copy). actions: extra nodes under it.
export function resultCard({ glyph = '', title, sub = '', stats = [], share = null, actions = [] }) {
  const card = div({ class: 'result-card', role: 'group', 'aria-label': title });
  if (glyph) card.append(span({ class: 'result-glyph', 'aria-hidden': 'true' }, glyph));
  card.append(div('result-title', title));
  if (sub) card.append(div('result-sub', sub));
  const values = [];
  if (stats.length) {
    const grid = div('result-stats');
    for (const stat of stats) {
      const format = stat.format ?? String;
      const value = span('result-value', typeof stat.value === 'number' ? format(stat.value) : String(stat.value));
      const box = div('result-stat');
      box.append(value, span('result-label', stat.label));
      grid.append(box);
      if (typeof stat.value === 'number' && stat.countUp !== false) values.push({ el: value, to: stat.value, format });
    }
    card.append(grid);
  }
  const buttons = div('result-actions');
  if (share) {
    const btn = labeledButton(iconId.arrowUpFromBracket, STR.share, 'primary');
    btn.addEventListener(evt.click, () => shareText(share.title, share.text, STR.copied));
    buttons.append(btn);
  }
  buttons.append(...actions);
  if (buttons.childElementCount) card.append(buttons);

  const play = async () => {
    for (const [i, { el, to, format }] of values.entries()) {
      if (!card.isConnected) return;
      if (i) await wait(STAGGER_MS);
      let steps = 0;
      await countUp(el, to, { format, onStep: () => (++steps % TICK_EVERY === 0 ? feel('tick') : null) });
    }
    if (values.length && card.isConnected) feel('good');
  };
  globalThis.requestAnimationFrame?.(() => play());
  return card;
}
