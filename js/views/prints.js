// Party Album: every Photo Booth film strip on this phone, one page per party it joined, each in that party's theme, in
// the same carousel as My Passport (swipe-pages.js), and one Save Image under it for the strip in view. #/prints/<id>
// opens on that party's strip.
import { boothPhotos, drawPrint, joinedSessions, savePrint } from '../components/prints.js';
import { fillScreen, swipePages } from '../components/swipe-pages.js';
import { a, article, classes, div, img, labeledButton } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { applyTheme, paintTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { emptyState, screenHeader } from '../ui/parts.js';

const STR = {
  empty: 'Your album is empty. Snap some photos in a party’s Photo Booth and your strips show up here.',
  join: 'Join A Party',
  alt: (name) => `Photo strip from ${name}`,
  save: 'Save Image',
  carousel: { label: 'Prints', prev: 'Previous print', next: 'Next print', goTo: (n, name) => `Go to print ${n}, ${name}` },
};

export function mount(root, params = {}) {
  let disposed = false;
  const watch = new AbortController();
  const urls = [];
  applyTheme(0);

  const page = div(classes('page', 'stack', 'prints'));
  page.append(div('status', strings.loading));
  root.replaceChildren(screenHeader(strings.myPrints, routes.home), page);

  function renderEmpty() {
    const join = a({ class: 'btn primary', href: routes.join });
    join.append(icon(iconId.qrcode), STR.join);
    page.replaceChildren(emptyState(STR.empty, join));
  }

  // A party's page, painted in its theme; its film strip (which carries the party's name and date) arrives once drawn.
  function printCard(session) {
    const { party } = session;
    const card = article({ class: 'prints-item', 'aria-label': party.name || party.id });
    paintTheme(card, party.theme, party.style);
    const strip = div('prints-strip');
    strip.append(div('status', strings.loading));
    card.append(strip);
    return { card, strip };
  }

  async function load() {
    const sessions = await joinedSessions(() => disposed);
    if (!sessions) return;
    const withPhotos = sessions.filter((session) => boothPhotos(session).length);
    if (!withPhotos.length) {
      renderEmpty();
      return;
    }
    const cards = withPhotos.map((session) => ({ session, ...printCard(session) }));
    const prints = cards.map(() => null);
    // One Save Image under the album, for the page in view (off until its strip is drawn).
    const save = labeledButton(iconId.download, STR.save, 'primary prints-save');
    let at = Math.max(0, withPhotos.findIndex((s) => s.id === params.id));
    const start = at;
    const sync = () => {
      save.disabled = !prints[at];
    };
    save.addEventListener(evt.click, () => {
      if (prints[at]) savePrint(prints[at]);
    });
    const onShow = (i) => {
      at = i;
      sync();
    };
    const slides = cards.map(({ session, card }) => ({ node: card, name: session.party.name || session.party.id }));
    const parts = slides.length > 1 ? swipePages(slides, STR.carousel, { start, onShow }) : [slides[0].node];
    page.replaceChildren(...parts, save);
    fillScreen(parts[0], watch.signal);
    sync();
    // The chosen strip first, then the rest one at a time: each strip is a big canvas.
    const order = [start, ...cards.map((_, i) => i).filter((i) => i !== start)];
    for (const i of order) {
      const { session, card, strip } = cards[i];
      const print = await drawPrint(session, card);
      if (print) urls.push(print.url);
      if (disposed) return;
      prints[i] = print;
      if (print) strip.replaceChildren(img({ class: 'prints-image', src: print.url, alt: STR.alt(print.name) }));
      else strip.replaceChildren();
      sync();
    }
  }

  load();
  return () => {
    disposed = true;
    watch.abort();
    urls.forEach((url) => URL.revokeObjectURL(url));
  };
}
