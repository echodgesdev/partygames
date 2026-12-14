// My Passport: the passport of every party this phone joined, each in its own theme, as a keepsake (nothing is
import { markSeen } from '../components/home-news.js';
import { NEWS } from '../components/home-news-logic.js';
// playable). Several parties are pages you swipe through (swipe-pages.js). View Prints under them pops up the film
// strip of the passport in view (greyed out when that party has no Photo Booth photos).
import { screenHeader } from '../ui/parts.js';
import { passportPage } from '../components/passport.js';
import { albumShell, boothPhotos, drawPrint, joinedSessions, savePrint } from '../components/prints.js';
import { keepsakeCard, showKeepsakes } from '../components/swipe-pages.js';
import { clamp } from '../core/math.js';
import { classes, div, img, labeledButton } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { applyTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';

const STR = {
  empty: 'No passports yet. Join a party and play a game to start one.',
  join: 'Join A Party',
  prints: 'View Prints',
  alt: (name) => `Print from ${name}`,
  save: 'Save Image',
  carousel: { label: 'Passports', prev: 'Previous passport', next: 'Next passport', goTo: (n, name) => `Go to passport ${n}, ${name}` },
};

const MIN_STAMP_ZOOM = 0.55;

// Shrinks a passport's stamps when the card would be taller than room (px), so it fits one screen with no scrolling.
function fitBook(card, room) {
  const stamps = card.querySelector('.passport-stamps');
  if (!stamps) return;
  stamps.style.zoom = '';
  const box = getComputedStyle(card);
  const edges = parseFloat(box.paddingTop) + parseFloat(box.paddingBottom) + card.offsetHeight - card.clientHeight;
  const over = Math.ceil(card.firstElementChild.getBoundingClientRect().height + edges - room);
  if (over <= 0) return;
  const tall = stamps.offsetHeight;
  stamps.style.zoom = String(clamp((tall - over) / tall, MIN_STAMP_ZOOM, 1));
}

export function mount(root) {
  let disposed = false;
  const watch = new AbortController();
  let viewer = null;
  applyTheme(0);

  const page = div(classes('page', 'stack', 'passports'));
  const { urls, renderEmpty: showEmpty } = albumShell(page, routes.join);
  root.replaceChildren(screenHeader(strings.myPassport, routes.home), page);

  function passportCard(session) {
    const card = keepsakeCard(session.party, 'passport-book');
    card.append(passportPage(session, { live: false }));
    return card;
  }

  async function load() {
    const sessions = await joinedSessions(() => disposed);
    if (!sessions) return;
    if (!sessions.length) {
      showEmpty(STR.empty, STR.join);
      return;
    }
    const slides = sessions.map((session) => ({ node: passportCard(session), name: session.party.name || session.party.id }));
    // View Prints pops up the strip of the passport in view, drawn in its theme the first time (off without photos).
    const prints = new Map();
    let at = 0;
    const view = labeledButton(iconId.film, STR.prints, 'primary passport-prints-btn');
    view.setAttribute('aria-haspopup', 'dialog');
    const onShow = (i) => {
      at = i;
      view.disabled = !boothPhotos(sessions[i]).length;
    };
    view.addEventListener(evt.click, async () => {
      const i = at;
      view.disabled = true;
      if (!prints.has(i)) {
        const drawn = await drawPrint(sessions[i], slides[i].node);
        if (disposed) return;
        prints.set(i, drawn && { ...drawn, url: urls.make(drawn.blob) });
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
    const onFit = (room) => slides.forEach((s) => fitBook(s.node, room));
    showKeepsakes(page, slides, STR.carousel, { action: view, onShow, onFit, signal: watch.signal });
  }

  load();
  markSeen(NEWS.passports);
  return () => {
    disposed = true;
    watch.abort();
    viewer?.close();
    urls.revokeAll();
  };
}
