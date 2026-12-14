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
const cards = new WeakMap(); // card -> { share, stop } for updateResultCard

// stats: [{ label, value, format?, countUp? }]. A number value counts up unless countUp is false; text shows as is.
// share: { title, text } builds a "Share result" button (share sheet, else copy). links: nodes before it (the first is
// the main action, so Share is then a plain button). actions: extra nodes after it.
export function resultCard({ glyph = '', title, sub = '', stats = [], share = null, links = [], actions = [] }) {
  const card = div({ class: 'result-card', role: 'group', 'aria-label': title });
  const stop = new AbortController();
  const live = { share, stop };
  cards.set(card, live);
  if (glyph) card.append(span({ class: 'result-glyph', 'aria-hidden': 'true' }, glyph));
  card.append(div('result-title', title));
  if (sub) card.append(div('result-sub', sub));
  const values = [];
  if (stats.length) {
    const grid = statGrid(stats);
    card.append(grid);
    stats.forEach((stat, i) => {
      if (typeof stat.value === 'number' && stat.countUp !== false) values.push({ el: grid.children[i].firstChild, to: stat.value, format: stat.format ?? String });
    });
  }
  const buttons = div('result-actions');
  buttons.append(...links);
  if (share) {
    const btn = labeledButton(iconId.arrowUpFromBracket, STR.share, links.length ? '' : 'primary');
    btn.addEventListener(evt.click, () => shareText(live.share.title, live.share.text, STR.copied));
    buttons.append(btn);
  }
  buttons.append(...actions);
  if (buttons.childElementCount) card.append(buttons);

  const play = async () => {
    for (const [i, { el, to, format }] of values.entries()) {
      if (!card.isConnected || stop.signal.aborted) return;
      if (i) await wait(STAGGER_MS);
      await tickingCountUp(el, to, { format, signal: stop.signal });
    }
    if (values.length && card.isConnected && !stop.signal.aborted) feel('good');
  };
  globalThis.requestAnimationFrame?.(() => play());
  return card;
}

// Updates a card from resultCard in place (title, sub, stats, share text) with no count-up and no animation.
// The glyph, links and actions stay; a share button is only there if the card was built with one.
export function updateResultCard(card, { title, sub = '', stats = [], share = null }) {
  const live = cards.get(card);
  if (!live) return;
  live.stop.abort();
  if (share) live.share = share;
  if (title) {
    card.setAttribute('aria-label', title);
    card.querySelector('.result-title').textContent = title;
  }
  let subEl = card.querySelector('.result-sub');
  if (sub && !subEl) {
    subEl = div('result-sub');
    card.querySelector('.result-title').after(subEl);
  }
  if (subEl && !sub) subEl.remove();
  else if (subEl) subEl.textContent = sub;
  const grid = card.querySelector('.result-stats');
  if (!stats.length) {
    grid?.remove();
    return;
  }
  const next = statGrid(stats);
  if (grid) grid.replaceWith(next);
  else (card.querySelector('.result-sub') ?? card.querySelector('.result-title')).after(next);
}

function statGrid(stats) {
  const grid = div('result-stats');
  for (const stat of stats) {
    const format = stat.format ?? String;
    const box = div('result-stat');
    box.append(span('result-value', typeof stat.value === 'number' ? format(stat.value) : String(stat.value)), span('result-label', stat.label));
    grid.append(box);
  }
  return grid;
}

const TICK_EVERY = 3; // a soft tick on every 3rd number change, so long count-ups stay soft
// countUp with a soft feel('tick') on every 3rd number change. Resolves when done.
export function tickingCountUp(el, to, { from = 0, ms, format, signal } = {}) {
  let steps = 0;
  return countUp(el, to, { from, ms, format, signal, onStep: () => (++steps % TICK_EVERY === 0 ? feel('tick') : null) });
}
