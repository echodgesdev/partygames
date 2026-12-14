import { plainButton, span } from '../core/dom.js';
import { icon, iconId } from '../core/icons.js';
import { checkGame } from './check-game.js';

const STR = {
  placeholder: 'Something to find',
  add: 'Add Item',
  hint: 'Things to find at the party. One per line, or paste a list.',
  none: 'Add at least one item',
  cheer: 'You Found Everything!',
  stat: 'Items Found',
  count: (n, total) => `${n} of ${total} found`,
  progressLabel: 'Items found',
};

function rowContent(text) {
  const tick = span('hunt-tick');
  tick.append(icon(iconId.check));
  const row = plainButton(tick, 'hunt-item');
  const label = span('hunt-text');
  label.append(span('hunt-strike', text));
  row.append(label);
  return row;
}

export default checkGame({
  type: 'hunt',
  label: 'Scavenger Hunt',
  icon: '🔍',
  glyph: '🔍',
  STR,
  rowsOf: (def) => def?.i ?? [],
  rowContent,
  editorOptions: { placeholder: STR.placeholder, addLabel: STR.add, maxLength: 80 },
});
