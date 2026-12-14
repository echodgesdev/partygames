import { icon } from './icons.js';

export const cls = Object.freeze({
  active: 'active',
  away: 'away',
  blocked: 'blocked',
  closing: 'closing',
  covering: 'covering',
  done: 'done',
  dragging: 'dragging',
  editing: 'editing',
  entering: 'entering',
  loading: 'loading',
  locked: 'locked',
  ok: 'ok',
  over: 'over',
  pressed: 'pressed',
  resizing: 'resizing',
  revealed: 'revealed',
  shake: 'shake',
  sparkle: 'sparkle',
  warn: 'warn',
});

function create(tag, attrs, text) {
  const node = document.createElement(tag);
  if (typeof attrs === 'string') {
    if (attrs) node.className = attrs;
  } else if (attrs) {
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function builder(tag) {
  return (attrs, text) => create(tag, attrs, text);
}

export const a = builder('a');
export const article = builder('article');
export const b = builder('b');
export const canvas = builder('canvas');
export const details = builder('details');
export const dialog = builder('dialog');
export const div = builder('div');
export const footer = builder('footer');
export const form = builder('form');
export const h1 = builder('h1');
export const h2 = builder('h2');
export const h3 = builder('h3');
export const header = builder('header');
export const img = builder('img');
export const input = builder('input');
export const label = builder('label');
export const li = builder('li');
export const ol = builder('ol');
export const optgroup = builder('optgroup');
export const option = builder('option');
export const p = builder('p');
export const pre = builder('pre');
export const section = builder('section');
export const select = builder('select');
export const small = builder('small');
export const span = builder('span');
export const strong = builder('strong');
export const summary = builder('summary');
export const table = builder('table');
export const tbody = builder('tbody');
export const td = builder('td');
export const textarea = builder('textarea');
export const th = builder('th');
export const thead = builder('thead');
export const tr = builder('tr');
export const ul = builder('ul');
export const video = builder('video');

let idCount = 0;

// A page-unique id, for aria-labelledby / aria-describedby links.
export function newId(prefix = 'id') {
  idCount += 1;
  return `${prefix}-${idCount}`;
}

export function classes(...names) {
  return names.filter(Boolean).join(' ');
}

export function setPressed(node, on) {
  node.classList.toggle(cls.active, on);
  node.setAttribute('aria-pressed', String(on));
}

export function setTitle(node, title) {
  node.title = title;
  node.setAttribute('aria-label', title);
}

export function plainButton(content, className) {
  const node = create('button', { class: className, type: 'button' });
  node.append(content);
  return node;
}

export function button(text, title, extra) {
  const attrs = { class: classes('btn', extra), type: 'button' };
  if (title) Object.assign(attrs, { title, 'aria-label': title });
  return create('button', attrs, text);
}

export function iconButton(name, title, extra) {
  const node = button('', title, classes('icon', extra));
  node.append(icon(name));
  return node;
}

export function labeledButton(name, content, extra) {
  const node = plainButton(content, classes('btn', extra));
  if (name) node.prepend(icon(name));
  return node;
}

export function iconLink(name, title, href, extra) {
  const node = a({ class: classes('btn icon', extra), href, title, 'aria-label': title });
  node.append(icon(name));
  return node;
}

// Restart a CSS animation: take off `add` (and any `remove` classes), force a reflow, then put `add` back.
export function replayClass(node, add, ...remove) {
  node.classList.remove(add, ...remove);
  void node.offsetWidth;
  node.classList.add(add);
}
