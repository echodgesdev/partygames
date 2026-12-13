// My Passport: the passport of every party this phone joined, each in its own theme, as a keepsake (nothing is
// playable). Several parties are pages you swipe through (swipe-pages.js). View Prints under them pops up the film
// strip of the passport in view (greyed out when that party has no Photo Booth photos).
import { emptyState, screenHeader } from '../ui/parts.js';
import { passportPage } from '../components/passport.js';
import { boothPhotos, drawPrint, joinedSessions, savePrint } from '../components/prints.js';
import { fillScreen, swipePages } from '../components/swipe-pages.js';
import { a, article, classes, div, img, labeledButton } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { applyTheme, paintTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';

const STR = {
  empty: 'No passports yet. Join a party and play a game to start one.',
  join: 'Join A Party',
  prints: 'View Prints',
  alt: (name) => `Photo strip from ${name}`,
  save: 'Save Image',
  carousel: { label: 'Passports', prev: 'Previous passport', next: 'Next passport', goTo: (n, name) => `Go to passport ${n}, ${name}` },
};

export function mount(root) {
  let disposed = false;
  const watch = new AbortController();
  const urls = [];
  let viewer = null;
  applyTheme(0);

  const page = div(classes('page', 'stack', 'passports'));
  page.append(div('status', strings.loading));
  root.replaceChildren(screenHeader(strings.myPassport, routes.home), page);

  function passportCard(session) {
    const { party } = session;
    const card = article({ class: 'passport-book', 'aria-label': party.name || party.id });
    paintTheme(card, party.theme, party.style);
    card.append(passportPage(session, { live: false }));
    return card;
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
    const slides = sessions.map((session) => ({ node: passportCard(session), name: session.party.name || session.party.id }));
    // View Prints pops up the strip of the passport in view, drawn in its theme the first time (off without photos).
    const prints = new Map();
    let at = 0;
    const view = labeledButton(iconId.film, STR.prints, 'passport-prints-btn');
    view.setAttribute('aria-haspopup', 'dialog');
    const onShow = (i) => {
      at = i;
      view.disabled = !boothPhotos(sessions[i]).length;
    };
    view.addEventListener(evt.click, async () => {
      const i = at;
      view.disabled = true;
      if (!prints.has(i)) {
        const print = await drawPrint(sessions[i], slides[i].node);
        if (print) urls.push(print.url);
        prints.set(i, print);
      }
      if (disposed) return;
      onShow(at);
      const print = prints.get(i);
      if (!print) return;
      const save = labeledButton(iconId.download, STR.save, 'primary prints-save');
      save.addEventListener(evt.click, () => savePrint(print));
      viewer = openModal(print.name, modalRow(null, img({ class: 'prints-image', src: print.url, alt: STR.alt(print.name) })), modalRow(null, save));
      viewer.classList.add('prints-modal');
    });
    const parts = slides.length > 1 ? swipePages(slides, STR.carousel, { onShow }) : [slides[0].node];
    onShow(0);
    page.replaceChildren(...parts, view);
    fillScreen(parts[0], watch.signal);
  }

  load();
  return () => {
    disposed = true;
    watch.abort();
    viewer?.close();
    urls.forEach((url) => URL.revokeObjectURL(url));
  };
}
