import { icon, iconId } from '../core/icons.js';
import { a, classes, cls, div, h1, header, iconLink, input, newId, p, plainButton, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { openPopover } from './modal.js';

const METER_WARN = 0.6;

const STR = {
  locked: 'locked',
  shared: 'Party tools',
  tools: 'Host only',
  moreAbout: (topic) => `${strings.moreInfo}: ${topic}`,
};

const SPARKLES = 3;

function juicedTitle(title) {
  const wrap = div('hdr-juice');
  wrap.append(h1('hdr-title', title));
  for (let i = 0; i < SPARKLES; i++) wrap.append(span({ class: 'hdr-sparkle', 'aria-hidden': 'true' }, '✦'));
  return wrap;
}

// Two rows: a sticky toolbar (the back link on the left; the screen's actions, the party tools and the end buttons on
// the right) and a title row under it that scrolls away. Options:
//   title: the h1 text (and its accessible name); heading: a node shown as the h1 instead of the text (the party logo);
//   logo: a node shown above the title; back: back link href; actions: neutral buttons; tools: party tool buttons;
//   end: neutral buttons after the tools (the game screens' sound toggle);
//   compact: a smaller one-line title (game screens, so the game keeps its room).
// shared: tools everyone has (a plain pill); tools: special actions only this user has (the colourful pill).
export function headerBar({ title, heading = null, logo = null, back = null, actions = [], shared = [], tools = [], end = [], compact = false }) {
  const wrap = div(classes('hdr-wrap', compact && 'compact'));
  const bar = header('hdr');
  if (back) {
    const nav = div('hdr-nav');
    nav.append(iconLink(iconId.chevronLeft, strings.back, back));
    bar.append(nav);
  }
  bar.append(span('hdr-gap'));
  if (actions.length) {
    const box = div('hdr-actions');
    box.append(...actions);
    bar.append(box);
  }
  if (shared.length) {
    const box = div({ class: 'hdr-shared', role: 'group', 'aria-label': STR.shared });
    box.append(...shared);
    bar.append(box);
  }
  if (tools.length) {
    const box = div({ class: 'hdr-tools', role: 'group', 'aria-label': STR.tools });
    box.append(...tools);
    bar.append(box);
  }
  if (end.length) {
    const box = div('hdr-actions');
    box.append(...end);
    bar.append(box);
  }
  wrap.append(bar);
  const head = div('hdr-head');
  if (logo) head.append(logo);
  if (heading) {
    const h = h1({ class: 'hdr-title hdr-logo-title', 'aria-label': title });
    h.append(heading);
    head.append(h);
  } else head.append(juicedTitle(title));
  wrap.append(head);
  return wrap;
}

export function screenHeader(title, backHref, ...actions) {
  return headerBar({ title, back: backHref, actions });
}

export function card({ title, sub = '', badge = '', glyph = '', locked = false, href = null, onClick = null }) {
  const node = href ? a({ class: 'card', href }) : plainButton('', 'card');
  node.setAttribute('aria-label', [title, sub, locked ? STR.locked : badge].filter(Boolean).join(', '));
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

// A small info button that shows `text` in a popover. Use it for hints instead of an always-visible line.
export function infoTip(text, label = strings.moreInfo) {
  const tip = plainButton(icon(iconId.circleInfo), 'info-tip');
  tip.setAttribute('aria-label', label);
  tip.setAttribute('aria-haspopup', 'dialog');
  tip.title = label;
  tip.addEventListener(evt.click, (e) => {
    e.preventDefault();
    e.stopPropagation();
    const id = newId('tip');
    openPopover(tip, p({ class: 'info-tip-text', id }, text)).setAttribute('aria-describedby', id);
  });
  return tip;
}

// A .section-label with an info tip right after the text.
export function tipLabel(text, tip) {
  const box = div('section-label');
  const inner = span('tip-label');
  inner.append(span(null, text), infoTip(tip, STR.moreAbout(text)));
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

// An error line tied to a field: screen readers hear it (role="alert") and find it from the field (aria-describedby).
// set(message) shows it and marks the field (.over + aria-invalid); set('') clears both.
export function fieldError(field, className = 'text-danger') {
  const id = newId('err');
  const el = p({ class: className, id, role: 'alert' });
  field.setAttribute('aria-describedby', classes(field.getAttribute('aria-describedby'), id));
  return {
    el,
    set(message) {
      el.textContent = message;
      field.classList.toggle(cls.over, !!message);
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    },
  };
}

// `name` is what screen readers call the bar (defaults to `label`); they also hear the caption.
export function meter(label = '', name = label) {
  const el = div({ class: 'meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 });
  if (name) el.setAttribute('aria-label', name);
  const fill = div('meter-fill');
  const text = span('meter-text', label);
  el.append(fill, text);
  return {
    el,
    set(fraction, caption = '') {
      const pct = Math.round(fraction * 100);
      fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      el.setAttribute('aria-valuemax', String(Math.max(100, pct)));
      el.setAttribute('aria-valuenow', String(Math.max(0, pct)));
      if (caption) el.setAttribute('aria-valuetext', caption);
      else el.removeAttribute('aria-valuetext');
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
