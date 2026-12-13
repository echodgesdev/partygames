// My Passport: the passport of every party this phone joined, each in its own theme, as a keepsake (nothing is
// playable), with the Photo Booth prints when there are any. Several parties are pages you swipe through.
import { emptyState, screenHeader } from '../ui/parts.js';
import { passportPage } from '../components/passport.js';
import { joinedSessions, printThumb } from '../components/prints.js';
import { a, article, classes, div, iconButton, plainButton, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { icon, iconId } from '../core/icons.js';
import { applyTheme, paintTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const PAGE_TOP_GAP = 8;

const STR = {
  empty: 'No passports yet. Join a party and play a game to start one.',
  join: 'Join A Party',
  prints: 'Prints',
  pages: 'Passports',
  page: (n, total) => `${n} of ${total}`,
  pageLabel: (n, total, name) => `${n} of ${total}: ${name}`,
  prev: 'Previous passport',
  next: 'Next passport',
  goTo: (n, name) => `Go to passport ${n}, ${name}`,
};
const PAGE_KEYS = { [keys.arrowLeft]: -1, [keys.arrowRight]: 1 };

export function mount(root) {
  let disposed = false;
  const urls = [];
  const viewers = [];
  applyTheme(0);

  const page = div(classes('page', 'stack', 'passports'));
  page.append(div('status', strings.loading));
  root.replaceChildren(screenHeader(strings.myPassport, routes.home), page);

  // Draws the film strip in the card's own theme and shows it as a thumbnail that opens the viewer.
  async function addPrints(card, session) {
    const print = await printThumb(session, card);
    if (!print) return;
    urls.push(print.url);
    viewers.push(print.close);
    if (disposed) return;
    const row = div('passport-prints');
    row.append(div('section-label', STR.prints), print.thumb);
    card.append(row);
  }

  function passportCard(session) {
    const { party } = session;
    const card = article({ class: 'passport-book', 'aria-label': party.name || party.id });
    paintTheme(card, party.theme, party.style);
    card.append(passportPage(session, { live: false }));
    return card;
  }

  // One passport per page: swipe sideways (CSS scroll snap), or use the arrows, dots or arrow keys.
  // Returns [pages, nav].
  function swipePages(cards) {
    const total = cards.length;
    const books = cards.map(([, card]) => card);
    const pages = div({ class: 'passport-pages', role: 'region', 'aria-roledescription': 'carousel', 'aria-label': STR.pages, tabindex: '0' });
    books.forEach((book, i) => {
      book.setAttribute('aria-roledescription', 'slide');
      book.setAttribute('aria-label', STR.pageLabel(i + 1, total, book.getAttribute('aria-label')));
    });
    pages.append(...books);
    const prev = iconButton(iconId.chevronLeft, STR.prev, 'passport-turn');
    const next = iconButton(iconId.chevronRight, STR.next, 'passport-turn');
    const dots = div('passport-dots');
    const dotButtons = cards.map(([session], i) => {
      const dot = plainButton(span('passport-dot'), 'passport-dot-btn');
      dot.setAttribute('aria-label', STR.goTo(i + 1, session.party.name || session.party.id));
      dot.addEventListener(evt.click, () => go(i));
      return dot;
    });
    dots.append(...dotButtons);
    const count = span({ class: 'passport-page-count', 'aria-live': 'polite' });
    const nav = div('passport-nav');
    nav.append(prev, dots, count, next);
    let at = -1;

    // Passports differ in height: a new page starts at its top (just under the sticky toolbar) when the screen was scrolled down.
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
    }

    function go(i) {
      const target = Math.min(Math.max(i, 0), total - 1);
      pages.scrollTo({ left: books[target].offsetLeft - books[0].offsetLeft, behavior: reducedMotion() ? 'auto' : 'smooth' });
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
    show(0);
    return [pages, nav];
  }

  function renderEmpty() {
    const join = a({ class: 'btn primary', href: routes.join });
    join.append(icon(iconId.qrcode), STR.join);
    page.replaceChildren(emptyState(STR.empty, join));
  }

  async function load() {
    const sessions = await joinedSessions(() => disposed);
    if (!sessions) return;
    if (!sessions.length) {
      renderEmpty();
      return;
    }
    const cards = sessions.map((session) => [session, passportCard(session)]);
    page.replaceChildren(...(cards.length > 1 ? swipePages(cards) : cards.map(([, card]) => card)));
    // One at a time: each strip is a big canvas.
    for (const [session, card] of cards) {
      await addPrints(card, session);
      if (disposed) return;
    }
  }

  load();
  return () => {
    disposed = true;
    viewers.forEach((close) => close());
    urls.forEach((url) => URL.revokeObjectURL(url));
  };
}
