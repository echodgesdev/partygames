// The keepsake carousel shared by My Passport and Party Album: one card per page, swiped sideways (CSS scroll snap), with a
// nav pill pinned to the bottom of the screen (‹, one dot per page, "2 of 5", ›); arrow keys turn pages too.
import { div, iconButton, plainButton, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { iconId } from '../core/icons.js';

const PAGE_TOP_GAP = 8;
const MIN_FILL = 320;
const PAGE_KEYS = { [keys.arrowLeft]: -1, [keys.arrowRight]: 1 };

const STR = {
  page: (n, total) => `${n} of ${total}`,
  pageLabel: (n, total, name) => `${n} of ${total}: ${name}`,
};

// slides: [{ node, name }] (node is the page; name labels it and its dot). text: { label (the carousel), prev, next,
// goTo(n, name) }. start: the page shown first; onShow(i): called whenever the page in view changes. Returns [pages, nav].
export function swipePages(slides, text, { start = 0, onShow = () => {} } = {}) {
  const total = slides.length;
  const books = slides.map((s) => s.node);
  const pages = div({ class: 'swipe-pages', role: 'region', 'aria-roledescription': 'carousel', 'aria-label': text.label, tabindex: '0' });
  books.forEach((book, i) => {
    book.classList.add('swipe-page');
    book.setAttribute('aria-roledescription', 'slide');
    book.setAttribute('aria-label', STR.pageLabel(i + 1, total, slides[i].name));
  });
  pages.append(...books);
  const prev = iconButton(iconId.chevronLeft, text.prev, 'swipe-turn');
  const next = iconButton(iconId.chevronRight, text.next, 'swipe-turn');
  const dots = div('swipe-dots');
  const dotButtons = slides.map((slide, i) => {
    const dot = plainButton(span('swipe-dot'), 'swipe-dot-btn');
    dot.setAttribute('aria-label', text.goTo(i + 1, slide.name));
    dot.addEventListener(evt.click, () => go(i));
    return dot;
  });
  dots.append(...dotButtons);
  const count = span({ class: 'swipe-count', 'aria-live': 'polite' });
  const nav = div('swipe-nav');
  nav.append(prev, dots, count, next);
  let at = -1;

  // Pages differ in height: a new page starts at its top (just under the sticky toolbar) when the screen was scrolled down.
  function toTop() {
    const bar = document.querySelector('.hdr')?.getBoundingClientRect().bottom ?? 0;
    const top = pages.getBoundingClientRect().top - bar - PAGE_TOP_GAP;
    if (top < 0) window.scrollBy({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function show(i) {
    if (i === at) return;
    if (at !== -1) toTop();
    at = i;
    count.textContent = STR.page(i + 1, total);
    dotButtons.forEach((dot, n) => dot.setAttribute('aria-current', String(n === i)));
    books.forEach((book, n) => book.toggleAttribute('inert', n !== i));
    prev.disabled = i === 0;
    next.disabled = i === total - 1;
    onShow(i);
  }

  function go(i, instant = false) {
    const target = Math.min(Math.max(i, 0), total - 1);
    pages.scrollTo({ left: books[target].offsetLeft - books[0].offsetLeft, behavior: instant || reducedMotion() ? 'auto' : 'smooth' });
    show(target);
  }

  // The page nearest the scroll position, once per frame while swiping.
  let frame = 0;
  pages.addEventListener(evt.scroll, () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const width = books[1].offsetLeft - books[0].offsetLeft || 1;
      show(Math.min(Math.max(Math.round(pages.scrollLeft / width), 0), total - 1));
    });
  }, { passive: true });
  pages.addEventListener(evt.keydown, (e) => {
    const step = PAGE_KEYS[e.key];
    if (!step) return;
    e.preventDefault();
    go(at + step);
  });
  prev.addEventListener(evt.click, () => go(at - 1));
  next.addEventListener(evt.click, () => go(at + 1));
  const first = Math.min(Math.max(start, 0), total - 1);
  show(first);
  // Once on screen, jump straight to the first page shown.
  if (first > 0) requestAnimationFrame(() => go(first, true));
  return [pages, nav];
}

// Stretches target (the carousel, or a lone card) to fill the screen from where it starts down to the bottom nav, leaving
// room for whatever follows it on the page; also sets --fill-h (that height) for content sized to it. Refits on resize.
export function fillScreen(target, signal) {
  const fit = () => {
    const page = target.parentElement;
    const app = document.getElementById('app');
    if (!target.isConnected || !page || !app) return;
    target.style.minHeight = '';
    const box = target.getBoundingClientRect();
    const below = page.getBoundingClientRect().bottom - box.bottom;
    const pad = parseFloat(getComputedStyle(app).paddingBottom) || 0;
    const height = Math.max(MIN_FILL, Math.floor(innerHeight - (box.top + scrollY) - below - pad));
    target.style.setProperty('--fill-h', `${height}px`);
    target.style.minHeight = `${height}px`;
  };
  requestAnimationFrame(fit);
  window.addEventListener(evt.resize, fit, { signal });
}
