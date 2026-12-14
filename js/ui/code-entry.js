import { evt, keys } from '../core/events.js';
import { feel } from '../data/juice.js';
import { shake } from './game-kit.js';
import { codeField, fieldError } from './parts.js';

// A code field with its error line. `check(value)` resolves true for a right code. Typing clears the error; with `auto`
// it checks as soon as `max` characters are in, otherwise on Enter (a button can call `submit`). `el` holds the
// field and the error line (for callers that lay them out apart, use `field` and `error.el`).
// The field is switched off while checking and always switched back on, even if `check` throws.
export function codeEntry({ placeholder, min, max, auto = false, check, wrong, onOk, isDisposed = () => false, errorClass = 'guest-error text-danger' }) {
  const field = codeField(placeholder, max);
  field.classList.add('guest-code');
  const error = fieldError(field, errorClass);

  let busy = false;
  async function submit() {
    if (busy) return;
    const value = field.value.trim();
    if (value.length < min) return;
    busy = true;
    field.disabled = true;
    let ok = false;
    try {
      ok = await check(value);
    } finally {
      busy = false;
      if (!isDisposed()) field.disabled = false;
    }
    if (isDisposed()) return;
    if (ok) {
      feel('good');
      onOk(value);
      return;
    }
    feel('bad');
    error.set(wrong);
    shake(field);
    field.value = '';
    field.focus();
  }

  field.addEventListener(evt.input, () => {
    error.set('');
    if (auto && field.value.length >= max) submit();
  });
  if (!auto) {
    field.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      submit();
    });
  }
  const el = document.createDocumentFragment();
  el.append(field, error.el);
  return { el, field, error, submit, focus: () => field.focus() };
}
