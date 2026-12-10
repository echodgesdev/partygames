// My Passport: the passport of every party this phone joined, each in its own theme, as a keepsake (nothing is
// playable), with the Photo Booth prints when there are any. Several parties are pages you swipe through.
import { emptyState, screenHeader } from '../ui/parts.js';
import { openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import { passportPage } from '../components/passport.js';
import { passportParties } from '../components/passport-logic.js';
import { formatPartyDate } from '../components/parties-logic.js';
import { a, article, classes, div, iconButton, img, labeledButton, plainButton, span } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { reducedMotion } from '../core/feel.js';
import { icon, iconId } from '../core/icons.js';
import { saveFile, safeFileName } from '../core/files.js';
import { getGuestKey, getHostPin, isPlusOne, listParties } from '../data/party-store.js';
import { gameState, readSession } from '../data/session.js';
import { applyTheme, paintTheme } from '../data/theme.js';
import { boothCaption, boothGame } from '../games/index.js';
import { photosOf } from '../games/photobooth-logic.js';
import { renderKeepsake } from '../games/photobooth-share.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const PAGE_TOP_GAP = 8;

const STR = {
  empty: 'No passports yet. Join a party and play a game to start one.',
  join: 'Join A Party',
  prints: 'Prints',
  viewPrints: (name) => `View prints from ${name}`,
  printAlt: (name) => `Photo strip from ${name}`,
  save: 'Save Image',
  fileName: (name) => `${name} photo strip`,
  pages: 'Passports',
  page: (n, total) => `${n} of ${total}`,
  pageLabel: (n, total, name) => `${n} of ${total}: ${name}`,
  prev: 'Previous passport',
  next: 'Next passport',
  goTo: (n, name) => `Go to passport ${n}, ${name}`,
};
const PAGE_KEYS = { [keys.arrowLeft]: -1, [keys.arrowRight]: 1 };

// This phone has a role in the party (host PIN, guest key or plus-one).
function joinedHere(id) {
  return Boolean(getHostPin(id) || getGuestKey(id) || isPlusOne(id));
}

function boothPhotos(session) {
  return photosOf(gameState(session, boothGame(session.party)));
}

export function mount(root) {
  let disposed = false;
  const urls = [];
  let viewer = null;
  applyTheme(0);

  const page = div(classes('page', 'stack', 'passports'));
  page.append(div('status', strings.loading));
  root.replaceChildren(screenHeader(strings.myPassport, routes.home), page);

  function openPrint(party, file, url) {
    const name = party.name || party.id;
    const picture = img({ class: 'passport-print-full', src: url, alt: STR.printAlt(name) });
    const save = labeledButton(iconId.download, STR.save, 'primary passport-print-save');
    save.addEventListener(evt.click, () => saveFile(file, name));
    viewer = openModal(STR.prints, modalRow(null, picture), modalRow(null, save));
    viewer.classList.add('passport-print-modal');
  }

  // Draws the film strip in the card's own theme and shows it as a thumbnail that opens the viewer.
  async function addPrints(card, session, photos) {
    const { party } = session;
    const name = party.name || party.id;
    const row = div('passport-prints');
    row.append(div('section-label', STR.prints));
    card.append(row);
    let blob;
    try {
      blob = await renderKeepsake({
        photos,
        title: name,
        caption: boothCaption(party),
        date: formatPartyDate(party.date),
        tokensFrom: card,
        theme: party.theme,
        style: party.style,
      });
    } catch {
      row.remove();
      return;
    }
    if (disposed) return;
    const url = URL.createObjectURL(blob);
    urls.push(url);
    const file = new File([blob], `${safeFileName(STR.fileName(name)) || 'photos'}.jpg`, { type: blob.type || 'image/jpeg' });
    const thumb = plainButton(img({ src: url, alt: '' }), 'passport-print');
    thumb.setAttribute('aria-label', STR.viewPrints(name));
    thumb.setAttribute('aria-haspopup', 'dialog');
    thumb.addEventListener(evt.click, () => openPrint(party, file, url));
    row.append(thumb);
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
    const sessions = [];
    for (const entry of passportParties(listParties(), joinedHere)) {
      const session = await readSession(entry.id);
      if (disposed) return;
      if (session?.role) sessions.push(session);
    }
    if (!sessions.length) {
      renderEmpty();
      return;
    }
    const cards = sessions.map((session) => [session, passportCard(session)]);
    page.replaceChildren(...(cards.length > 1 ? swipePages(cards) : cards.map(([, card]) => card)));
    // One at a time: each strip is a big canvas.
    for (const [session, card] of cards) {
      const photos = boothPhotos(session);
      if (photos.length) await addPrints(card, session, photos);
      if (disposed) return;
    }
  }

  load();
  return () => {
    disposed = true;
    viewer?.close();
    urls.forEach((url) => URL.revokeObjectURL(url));
  };
}
