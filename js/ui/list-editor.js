// Editable list for a phone. Plain mode: items are strings. With `secondary`, items are [secondary, text] pairs.
import { div, iconButton, input, labeledButton } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { confirmDialog } from './modal.js';

const STR = {
  placeholder: 'One per line',
  addLabel: 'Add',
  up: 'Move up',
  down: 'Move down',
  remove: 'Remove',
};

const MAX_ITEMS = 200;

export function cleanItems(rows, hasSecondary) {
  if (!hasSecondary) return rows.map((r) => r.text.trim()).filter(Boolean);
  return rows
    .map((r) => [r.second.trim(), r.text.trim()])
    .filter(([second, text]) => second || text);
}

export function pasteLines(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/**
 * options: items, onChange(items), placeholder, addLabel, maxLength (text), maxItems,
 * secondary: { placeholder, maxLength } adds a small first field per row; items become [secondary, text].
 */
export function listEditor({
  items = [],
  onChange = () => {},
  placeholder = STR.placeholder,
  addLabel = STR.addLabel,
  maxLength = 0,
  maxItems = MAX_ITEMS,
  secondary = null,
} = {}) {
  const hasSecondary = Boolean(secondary);
  const root = div('list-editor stack tight');
  const rows = items.map((item) => (hasSecondary
    ? { second: String(item?.[0] ?? ''), text: String(item?.[1] ?? '') }
    : { second: '', text: String(item ?? '') }));
  if (!rows.length) rows.push(newRow());

  function newRow(text = '') {
    return { second: '', text };
  }

  function emit() {
    onChange(cleanItems(rows, hasSecondary));
  }

  function limit(text) {
    return maxLength ? text.slice(0, maxLength) : text;
  }

  function insertAfter(index, row) {
    if (rows.length >= maxItems) return false;
    rows.splice(index + 1, 0, row);
    return true;
  }

  function onPaste(event, row, index, field) {
    const lines = pasteLines(event.clipboardData?.getData('text') ?? '');
    if (lines.length < 2) return;
    event.preventDefault();
    const [first, ...rest] = lines;
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? field.value.length;
    row.text = limit(row.text.trim() ? field.value.slice(0, start) + first + field.value.slice(end) : first);
    let at = index;
    for (const line of rest) {
      if (!insertAfter(at, newRow(limit(line)))) break;
      at++;
    }
    render(at);
    emit();
  }

  function rowEl(row, index) {
    const box = div('list-editor-row');
    const fields = div('list-editor-fields');
    if (hasSecondary) {
      const second = input({
        class: 'field list-editor-second',
        type: 'text',
        placeholder: secondary.placeholder ?? '',
        'aria-label': secondary.placeholder ?? '',
        maxlength: secondary.maxLength ?? 8,
      });
      second.value = row.second;
      second.addEventListener(evt.input, () => {
        row.second = second.value;
        emit();
      });
      second.addEventListener(evt.keydown, (event) => {
        if (event.key !== keys.enter) return;
        event.preventDefault();
        text.focus();
      });
      fields.append(second);
    }
    const attrs = { class: 'field list-editor-text', type: 'text', placeholder, 'aria-label': placeholder, enterkeyhint: 'next' };
    if (maxLength) attrs.maxlength = maxLength;
    const text = input(attrs);
    text.value = row.text;
    text.addEventListener(evt.input, () => {
      row.text = text.value;
      emit();
    });
    text.addEventListener(evt.keydown, (event) => {
      if (event.key !== keys.enter) return;
      event.preventDefault();
      if (insertAfter(rows.indexOf(row), newRow())) {
        render(rows.indexOf(row) + 1);
        emit();
      }
    });
    text.addEventListener(evt.paste, (event) => onPaste(event, row, rows.indexOf(row), text));
    fields.append(text);

    const actions = div('list-editor-actions');
    const up = iconButton(iconId.chevronUp, STR.up, 'list-editor-up');
    const down = iconButton(iconId.chevronDown, STR.down);
    const remove = iconButton(iconId.trashCan, STR.remove);
    up.disabled = index === 0;
    down.disabled = index === rows.length - 1;
    up.addEventListener(evt.click, () => move(rows.indexOf(row), -1));
    down.addEventListener(evt.click, () => move(rows.indexOf(row), 1));
    remove.addEventListener(evt.click, () => {
      rows.splice(rows.indexOf(row), 1);
      if (!rows.length) rows.push(newRow());
      render();
      emit();
    });
    actions.append(up, down, remove);
    box.append(fields, actions);
    return box;
  }

  function move(index, delta) {
    const to = index + delta;
    if (to < 0 || to >= rows.length) return;
    [rows[index], rows[to]] = [rows[to], rows[index]];
    render(null, to, delta < 0 ? 'up' : 'down');
    emit();
  }

  function render(focusIndex = null, keepIndex = null, keepButton = null) {
    const list = div('list-editor-list');
    list.append(...rows.map(rowEl));
    const add = labeledButton(iconId.plus, addLabel, 'list-editor-add');
    add.disabled = rows.length >= maxItems;
    add.addEventListener(evt.click, () => {
      if (insertAfter(rows.length - 1, newRow())) {
        render(rows.length - 1);
        emit();
      }
    });
    root.replaceChildren(list, add);
    const target = focusIndex ?? keepIndex;
    if (target === null || target === undefined) return;
    const row = list.children[target];
    if (focusIndex !== null) {
      row?.querySelector('.list-editor-text')?.focus();
    } else {
      const btn = row?.querySelector(keepButton === 'up' ? '.list-editor-up' : '.list-editor-actions .btn:nth-child(2)');
      (btn && !btn.disabled ? btn : row?.querySelector('.list-editor-actions .btn:not(:disabled)'))?.focus();
    }
  }

  render();
  return root;
}

// Guest names trimmed, blanks dropped, each cut to maxLength, at most maxItems.
export function fillNames(names, maxLength = 0, maxItems = MAX_ITEMS) {
  return names
    .map((n) => String(n ?? '').trim())
    .filter(Boolean)
    .map((n) => (maxLength ? n.slice(0, maxLength) : n))
    .slice(0, maxItems);
}

/**
 * A list editor plus a button that fills it from `names` (an array, or a function returning one).
 * fill: { label, title, message, confirm }; the confirm dialog shows only when it would replace items.
 */
export function namesEditor({
  items = [],
  names = [],
  placeholder,
  addLabel,
  maxLength = 0,
  maxItems = MAX_ITEMS,
  fill,
  onChange = () => {},
} = {}) {
  let current = items;
  const box = div('stack tight');
  const holder = div();
  const button = labeledButton(iconId.users, fill.label);
  function mount() {
    holder.replaceChildren(listEditor({
      items: current,
      placeholder,
      addLabel,
      maxLength,
      maxItems,
      onChange: (next) => {
        current = next;
        onChange(next);
      },
    }));
  }
  button.addEventListener(evt.click, async () => {
    const list = fillNames(typeof names === 'function' ? names() : names, maxLength, maxItems);
    if (!list.length) return;
    if (current.some((n) => n.trim()) && !(await confirmDialog({
      title: fill.title,
      message: fill.message,
      confirmLabel: fill.confirm,
    }))) return;
    current = list;
    mount();
    onChange(current);
  });
  mount();
  box.append(button, holder);
  return box;
}
