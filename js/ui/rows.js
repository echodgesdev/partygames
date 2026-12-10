import { details, div, newId, span, summary, labeledButton, setPressed, setTitle } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { segToggle } from './controls.js';

const NAMEABLE = 'input, select, textarea, [role]';

// Names a lone control after its visible label when it has no name of its own.
function labelControl(text, control) {
  const id = newId('label');
  const node = span({ class: 'modal-label', id }, text);
  if (control?.matches?.(NAMEABLE) && !control.hasAttribute('aria-label') && !control.hasAttribute('aria-labelledby')) {
    control.setAttribute('aria-labelledby', id);
  }
  return node;
}

export function modalRow(label, ...controls) {
  const row = div('modal-row');
  if (label) row.append(controls.length === 1 ? labelControl(label, controls[0]) : span('modal-label', label));
  row.append(...controls);
  return row;
}

function optionButton(o) {
  const b = labeledButton(o.icon, span('opt-label', o.label));
  if (o.title) setTitle(b, o.title);
  return b;
}

// `label` (optional) names the group for screen readers.
export function choiceToggle(options, value, save, label = '') {
  const buttons = options.map((o) => [o.id, optionButton(o)]);

  function apply(id) {
    save(id);
    for (const [bid, b] of buttons) setPressed(b, bid === id);
  }

  for (const [id, b] of buttons) b.addEventListener(evt.click, () => apply(id));
  apply(value);
  const toggle = segToggle(...buttons.map(([, b]) => b));
  toggle.setAttribute('role', 'group');
  if (label) toggle.setAttribute('aria-label', label);
  return toggle;
}

export function choiceRow(label, options, value, save) {
  return modalRow(label, choiceToggle(options, value, save, label));
}

export function labeledField(label, control) {
  const field = div('field-stack');
  field.append(labelControl(label, control), control);
  return field;
}

export function chipsRow(label, items, shownIds, save) {
  const chips = div({ class: 'chips', role: 'group' });
  if (label) chips.setAttribute('aria-label', label);
  const shown = new Set(shownIds);

  for (const t of items) {
    const b = labeledButton(null, t.label, 'chip');
    const sync = () => setPressed(b, shown.has(t.id));
    b.addEventListener(evt.click, () => {
      if (shown.has(t.id)) shown.delete(t.id);
      else shown.add(t.id);
      save(items.filter((x) => shown.has(x.id)).map((x) => x.id));
      sync();
    });
    sync();
    chips.append(b);
  }

  return modalRow(label, chips);
}

export function accordionRow(title, ...rows) {
  const head = summary();
  head.append(span('accordion-title', title), icon(iconId.chevronDown));
  const node = details('modal-accordion');
  node.append(head, ...rows);
  return node;
}
