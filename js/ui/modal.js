import { classes, cls, dialog, div, h2, iconButton, labeledButton, p } from '../core/dom.js';
import { strings } from '../strings.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { clamp } from '../core/math.js';
import { textField } from './controls.js';
import { modalRow } from './rows.js';

const POPOVER_GAP = 8;
const POPOVER_EDGE = 16;

let modalCount = 0;
const CLOSE_ANIMATIONS = new Set(['modal-out', 'sheet-out']); // in app.css
const CLOSE_FALLBACK_MS = 400; // if the animation never runs (hidden tab), close anyway

// Gives a dialog an exit animation. Every way of closing it (the X, Escape, a tap outside, any caller's close())
// first adds cls.closing, then really closes when the animation ends, so the close event comes after it.
export function closeSmoothly(box) {
  const close = HTMLDialogElement.prototype.close.bind(box);
  let closing = false;
  box.close = (value) => {
    if (closing || !box.open) return;
    closing = true;
    box.classList.add(cls.closing);
    let timer = 0;
    const finish = () => {
      clearTimeout(timer);
      box.removeEventListener(evt.animationend, onEnd);
      box.classList.remove(cls.closing);
      closing = false;
      close(value);
    };
    const onEnd = (e) => {
      if (e.target === box && CLOSE_ANIMATIONS.has(e.animationName)) finish();
    };
    box.addEventListener(evt.animationend, onEnd);
    timer = setTimeout(finish, CLOSE_FALLBACK_MS);
  };
  box.addEventListener(evt.cancel, (e) => {
    e.preventDefault();
    box.close();
  });
  return box;
}

// Closes every open app dialog (modals, sheets, popovers, the splash) at once, skipping the exit animation.
// The close event still fires, so each dialog's own handlers remove it and settle their callers.
export function closeDialogs() {
  for (const box of document.querySelectorAll('dialog[open]')) {
    HTMLDialogElement.prototype.close.call(box);
  }
}

export function openModal(title, ...rows) {
  const titleId = `modal-title-${++modalCount}`;
  const modal = dialog(title ? { class: 'modal', 'aria-labelledby': titleId } : 'modal');
  const head = div('modal-head');
  const closeBtn = iconButton(iconId.xmark, strings.close, 'modal-close');
  if (title) head.append(h2({ class: 'modal-title', id: titleId }, title));
  head.append(closeBtn);

  modal.append(head, ...rows);
  document.body.append(modal);
  closeSmoothly(modal);

  closeBtn.addEventListener(evt.click, () => modal.close());
  modal.addEventListener(evt.click, (e) => {
    if (e.target === modal) modal.close();
  });
  modal.addEventListener(evt.close, () => modal.remove());

  modal.showModal();
  return modal;
}

function popoverAt(anchor, className, rows) {
  const popover = dialog(classes('popover', className));
  const name = anchor.getAttribute('aria-label') || anchor.title;
  if (name) popover.setAttribute('aria-label', name);
  popover.append(...rows);
  document.body.append(popover);
  closeSmoothly(popover);
  const placing = new AbortController();

  function place() {
    const box = anchor.getBoundingClientRect();
    const width = popover.offsetWidth;
    const height = popover.offsetHeight;
    const below = box.bottom + POPOVER_GAP;
    const above = box.top - POPOVER_GAP - height;
    const flip = below + height > window.innerHeight - POPOVER_EDGE && above >= POPOVER_EDGE;
    popover.style.top = `${flip ? above : below}px`;
    popover.style.left = `${clamp(box.right - width, POPOVER_EDGE, window.innerWidth - width - POPOVER_EDGE)}px`;
  }

  popover.addEventListener(evt.click, (e) => {
    if (e.target === popover) popover.close();
  });
  popover.addEventListener(evt.close, () => {
    placing.abort();
    popover.remove();
  });
  window.addEventListener(evt.resize, place, { signal: placing.signal });

  popover.showModal();
  place();
  return popover;
}

export function openPopover(anchor, ...rows) {
  return popoverAt(anchor, null, rows);
}

function attach(trigger, show, open) {
  let openDialog = null;
  let onClose = null;

  function teardown() {
    const fn = onClose;
    openDialog = null;
    onClose = null;
    fn?.();
  }

  const close = () => openDialog?.close();

  trigger.addEventListener(evt.click, () => {
    if (openDialog) return;
    const opened = open(close);
    const current = show([opened.header, ...opened.rows].filter(Boolean), opened);
    openDialog = current;
    onClose = opened.onClose;
    current.addEventListener(evt.close, () => {
      if (openDialog === current) teardown();
    });
  });

  return function dispose() {
    const current = openDialog;
    teardown();
    current?.close();
  };
}

export function attachDialog(trigger, title, open) {
  return attach(trigger, (rows) => openModal(title, ...rows), open);
}

export function attachPopover(trigger, open) {
  return attach(trigger, (rows, opened) => popoverAt(trigger, opened.popoverClass, rows), open);
}

export function confirmDialog({ title, message, confirmLabel = strings.confirm, danger = false }) {
  return new Promise((resolve) => {
    const cancelBtn = labeledButton(null, strings.cancel);
    const confirmBtn = labeledButton(null, confirmLabel, classes('confirm-go', danger && 'danger'));
    const rows = [modalRow(null, cancelBtn, confirmBtn)];
    if (message) rows.unshift(p('confirm-message', message));
    const modal = openModal(title, ...rows);
    let answer = false;
    cancelBtn.addEventListener(evt.click, () => modal.close());
    confirmBtn.addEventListener(evt.click, () => {
      answer = true;
      modal.close();
    });
    modal.addEventListener(evt.close, () => resolve(answer));
    cancelBtn.focus();
  });
}

export function promptNumber(title, value, { min, max }, onSet) {
  const field = textField(title, null, { type: 'number', inputmode: 'numeric', min, max, step: 1 });
  field.value = String(value);
  const setBtn = labeledButton(iconId.check, 'Set', 'primary');
  const modal = openModal(title, modalRow(null, field, setBtn));

  function apply() {
    const n = Number(field.value);
    if (field.value.trim() && Number.isFinite(n)) onSet(Math.round(n));
    modal.close();
  }

  setBtn.addEventListener(evt.click, apply);
  field.addEventListener(evt.keydown, (e) => {
    if (e.key !== keys.enter) return;
    e.preventDefault();
    apply();
  });
  field.focus();
  field.select();
}
