import { div, plainButton, span } from '../core/dom.js';
import { icon, iconId } from '../core/icons.js';
import { checkGame } from './check-game.js';

const STR = {
  placeholder: 'What happens',
  timePlaceholder: 'Time',
  add: 'Add Line',
  hint: 'The plan for the night. The time is optional.',
  none: 'Add at least one line',
  noText: (n) => `Line ${n} has a time but no text`,
  count: (n, total) => `${n} of ${total} done`,
  progressLabel: 'Lines done',
  cheer: 'Everything Is Done!',
  stat: 'Lines Done',
};

const TIME_MAX = 8;

function lines(def) {
  return (def?.i ?? []).map((line) => [String(line?.[0] ?? '').trim(), String(line?.[1] ?? '').trim()]);
}

function validate(def) {
  const all = lines(def);
  if (!all.some(([time, text]) => time || text)) return [STR.none];
  const problems = [];
  all.forEach(([time, text], i) => {
    if (time && !text) problems.push(STR.noText(i + 1));
  });
  return problems;
}

function rowContent([time, text]) {
  const line = div('checklist-line');
  const check = icon(iconId.check);
  check.classList.add('checklist-check');
  const label = span('checklist-text');
  label.append(span('checklist-strike', text));
  line.append(span('checklist-dot'), label, check);
  const row = plainButton(span('checklist-time', time), 'checklist-item');
  row.append(line);
  row.setAttribute('aria-label', `${time} ${text}`.trim());
  return row;
}

export default checkGame({
  type: 'checklist',
  label: 'Party Checklist',
  icon: '📋',
  celebrates: false,
  glyph: '📋',
  STR,
  rowsOf: lines,
  rowContent,
  validate,
  editorOptions: {
    placeholder: STR.placeholder,
    addLabel: STR.add,
    maxLength: 80,
    secondary: { placeholder: STR.timePlaceholder, maxLength: TIME_MAX },
  },
});
