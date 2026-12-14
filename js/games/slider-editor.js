import { button, div, iconButton, img, p, plainButton, setPressed, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { clamp } from '../core/math.js';
import { choiceToggle } from '../ui/rows.js';
import { textField } from '../ui/controls.js';
import { BUILT_INS, SIZES, builtIn, builtInRef, pictureUrl } from './slider-logic.js';

const STR = {
  gridLabel: (size) => `${size}×${size}`,
  addPicture: 'Add Picture',
  urlPlaceholder: 'Picture web address (https://...)',
  pickLabel: 'Or pick a built-in picture',
  pickedLabel: 'Picture web address',
  pick: (label) => `Use ${label}`,
  sizeTitle: 'Grid size',
  remove: 'Remove picture',
  up: 'Move up',
  down: 'Move down',
  noPreview: 'Preview',
  cantLoad: "Can't load",
  chars: (n) => `${n} characters`,
  total: (n) => `Pictures use ${n} characters of the QR code.`,
};

const PREVIEW_DELAY_MS = 450;
const DEFAULT_SIZE = SIZES[0];

export function editor(def, onChange) {
  let rows = (def?.p ?? []).map(([url, size]) => [String(url ?? ''), SIZES.includes(size) ? size : DEFAULT_SIZE]);
  const box = div('stack slider-editor');
  const list = div('stack');
  const total = p('muted slider-total');
  const add = button(STR.addPicture, STR.addPicture);

  function emit() {
    onChange({ p: rows.map(([url, size]) => [url, size]) });
    total.textContent = STR.total(rows.reduce((sum, [url]) => sum + url.length, 0));
  }

  function previewBox(url) {
    const node = div('slider-preview');
    const state = { timer: 0 };
    function show(address) {
      node.replaceChildren();
      node.classList.remove('bad');
      const trimmed = address.trim();
      if (!trimmed) {
        node.append(icon(iconId.image), span('slider-preview-text', STR.noPreview));
        return;
      }
      const picture = img({ alt: '' });
      picture.addEventListener(evt.error, () => {
        node.classList.add('bad');
        node.replaceChildren(span('slider-preview-text', STR.cantLoad));
      });
      picture.src = pictureUrl(trimmed);
      node.append(picture);
    }
    show(url);
    return {
      node,
      update(address) {
        clearTimeout(state.timer);
        state.timer = setTimeout(() => show(address), PREVIEW_DELAY_MS);
      },
    };
  }

  function row(entry, i) {
    const item = div('slider-edit-row');
    const preview = previewBox(entry[0]);
    const url = textField(STR.urlPlaceholder, null, { type: 'url', 'aria-label': STR.pickedLabel, inputmode: 'url', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    url.value = entry[0];
    const length = span('slider-chars muted', STR.chars(entry[0].length));
    const chosen = builtIn(entry[0]);
    if (chosen) {
      url.value = chosen.label;
      url.readOnly = true;
    }
    url.addEventListener(evt.input, () => {
      entry[0] = url.value.trim();
      length.textContent = STR.chars(entry[0].length);
      preview.update(entry[0]);
      emit();
    });
    const picker = div({ class: 'slider-picker', role: 'group', 'aria-label': STR.pickLabel });
    for (const b of BUILT_INS) {
      const pick = plainButton('', 'slider-pick');
      const ref = builtInRef(b.name);
      pick.title = STR.pick(b.label);
      pick.setAttribute('aria-label', STR.pick(b.label));
      pick.append(img({ src: pictureUrl(ref), alt: '' }));
      setPressed(pick, entry[0] === ref);
      pick.addEventListener(evt.click, () => {
        entry[0] = entry[0] === ref ? '' : ref;
        renderRows();
        emit();
      });
      picker.append(pick);
    }
    const sizes = choiceToggle(
      SIZES.map((n) => ({ id: n, label: STR.gridLabel(n), title: `${STR.sizeTitle} ${STR.gridLabel(n)}` })),
      entry[1],
      (size) => {
        if (entry[1] === size) return;
        entry[1] = size;
        emit();
      },
    );
    const up = iconButton(iconId.chevronUp, STR.up);
    const down = iconButton(iconId.chevronDown, STR.down);
    const remove = iconButton(iconId.trashCan, STR.remove, 'danger');
    up.disabled = i === 0;
    down.disabled = i === rows.length - 1;
    const shift = (by) => {
      const j = clamp(i + by, 0, rows.length - 1);
      [rows[i], rows[j]] = [rows[j], rows[i]];
      renderRows();
      emit();
    };
    up.addEventListener(evt.click, () => shift(-1));
    down.addEventListener(evt.click, () => shift(1));
    remove.addEventListener(evt.click, () => {
      rows.splice(i, 1);
      renderRows();
      emit();
    });
    const fields = div('stack tight slider-edit-fields');
    const tools = div('slider-edit-tools');
    tools.append(sizes, up, down, remove);
    fields.append(url, length, tools);
    item.append(preview.node, fields, picker);
    return item;
  }

  function renderRows() {
    list.replaceChildren(...rows.map(row));
  }

  add.addEventListener(evt.click, () => {
    rows = [...rows, ['', DEFAULT_SIZE]];
    renderRows();
    emit();
  });

  renderRows();
  total.textContent = STR.total(rows.reduce((sum, [url]) => sum + url.length, 0));
  box.append(list, add, total);
  return box;
}
