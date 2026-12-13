// My Prints: every Photo Booth film strip on this phone, one per party it joined, each drawn in that party's theme.
// Tap a strip to see it big and save it.
import { boothPhotos, joinedSessions, printThumb } from '../components/prints.js';
import { formatPartyDate } from '../components/parties-logic.js';
import { a, article, classes, div, p } from '../core/dom.js';
import { icon, iconId } from '../core/icons.js';
import { applyTheme, paintTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { emptyState, screenHeader } from '../ui/parts.js';

const STR = {
  empty: 'No prints yet. Snap some photos in a party’s Photo Booth and your strips show up here.',
  join: 'Join A Party',
};

export function mount(root) {
  let disposed = false;
  const urls = [];
  const viewers = [];
  applyTheme(0);

  const page = div(classes('page', 'stack', 'prints'));
  page.append(div('status', strings.loading));
  root.replaceChildren(screenHeader(strings.myPrints, routes.home), page);

  function renderEmpty() {
    const join = a({ class: 'btn primary', href: routes.join });
    join.append(icon(iconId.qrcode), STR.join);
    page.replaceChildren(emptyState(STR.empty, join));
  }

  async function load() {
    const sessions = await joinedSessions(() => disposed);
    if (!sessions) return;
    const withPhotos = sessions.filter((session) => boothPhotos(session).length);
    if (!withPhotos.length) {
      renderEmpty();
      return;
    }
    const grid = div({ class: 'prints-grid', role: 'list' });
    page.replaceChildren(grid);
    // One at a time: each strip is a big canvas.
    for (const session of withPhotos) {
      const { party } = session;
      const item = article({ class: 'prints-item', role: 'listitem', 'aria-label': party.name || party.id });
      paintTheme(item, party.theme, party.style);
      const print = await printThumb(session, item);
      if (print) {
        urls.push(print.url);
        viewers.push(print.close);
      }
      if (disposed) return;
      if (!print) continue;
      item.append(print.thumb, p('prints-name', party.name || party.id));
      const date = formatPartyDate(party.date);
      if (date) item.append(p('prints-date', date));
      grid.append(item);
    }
    if (!grid.children.length) renderEmpty();
  }

  load();
  return () => {
    disposed = true;
    viewers.forEach((close) => close());
    urls.forEach((url) => URL.revokeObjectURL(url));
  };
}
