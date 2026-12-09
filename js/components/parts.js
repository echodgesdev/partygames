import { icon, iconId } from '../core/icons.js';
import { a, classes, cls, div, h1, header, iconLink, input, p, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { openPopover } from './modal.js';

const METER_WARN = 0.6;

export function screenHeader(title, backHref, ...actions) {
  const bar = header('hdr');
  if (backHref) bar.append(iconLink(iconId.chevronLeft, strings.back, backHref));
  bar.append(h1('hdr-title', title));
  if (actions.length) {
    const tools = div('hdr-actions');
    tools.append(...actions);
    bar.append(tools);
  }
  return bar;
}

export function card({ title, sub = '', badge = '', glyph = '', locked = false, href = null, onClick = null }) {
  const node = href ? a({ class: 'card', href }) : plainButton('', 'card');
  node.classList.toggle(cls.locked, locked);
  if (glyph) node.append(span({ class: 'card-icon', 'aria-hidden': 'true' }, glyph));
  const main = span('card-main');
  main.append(span('card-title', title));
  if (sub) main.append(span('card-sub', sub));
  node.append(main);
  if (locked) {
    const lock = span({ class: 'card-lock', title: strings.locked });
    lock.append(icon(iconId.lock));
    node.append(lock);
  } else if (badge) node.append(span('badge', badge));
  if (onClick) node.addEventListener(evt.click, onClick);
  return node;
}

// A small ℹ️ button that shows `text` in a popover. Use it for hints instead of an always-visible line.
export function infoTip(text, label = strings.moreInfo) {
  const tip = plainButton(span({ 'aria-hidden': 'true' }, 'ℹ️'), 'info-tip');
  tip.setAttribute('aria-label', label);
  tip.title = label;
  tip.addEventListener(evt.click, (e) => {
    e.preventDefault();
    e.stopPropagation();
    openPopover(tip, p('info-tip-text', text));
  });
  return tip;
}

// A .section-label with an ℹ️ tip right after the text.
export function tipLabel(text, tip) {
  const box = div('section-label');
  const inner = span('tip-label');
  inner.append(span(null, text), infoTip(tip));
  box.append(inner);
  return box;
}

export function emptyState(text, ...actions) {
  const box = div('empty');
  box.append(p(null, text), ...actions);
  return box;
}

export function codeField(placeholder, maxLength = 6) {
  const field = input({
    class: 'code-input',
    type: 'text',
    placeholder,
    'aria-label': placeholder,
    maxlength: maxLength,
    autocapitalize: 'characters',
    autocomplete: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'go',
  });
  field.addEventListener(evt.input, () => {
    field.value = field.value.toUpperCase().replace(/\s+/g, '');
  });
  return field;
}

export function meter(label = '') {
  const el = div({ class: 'meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 });
  const fill = div('meter-fill');
  const text = span('meter-text', label);
  el.append(fill, text);
  return {
    el,
    set(fraction, caption = '') {
      const pct = Math.round(fraction * 100);
      fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      el.setAttribute('aria-valuenow', String(pct));
      el.classList.toggle(cls.over, fraction > 1);
      el.classList.toggle(cls.warn, fraction > METER_WARN && fraction <= 1);
      el.classList.toggle(cls.ok, fraction <= METER_WARN);
      text.textContent = caption;
    },
  };
}

export function mountNotFound(root, message = strings.notFound) {
  const wrap = div('status');
  wrap.append(p(null, message), a({ class: 'btn', href: routes.home }, strings.backHome));
  root.replaceChildren(wrap);
  return () => {};
}

export function mountStub(root, title, backHref, text) {
  const body = div(classes('stack', 'page'));
  body.append(p('muted', text));
  root.replaceChildren(screenHeader(title, backHref), body);
  return () => {};
}
