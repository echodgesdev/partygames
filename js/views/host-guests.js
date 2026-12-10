import { emptyState, infoTip, screenHeader } from '../components/parts.js';
import { openModal } from '../components/modal.js';
import { classes, div, labeledButton, newId, plainButton, setPressed, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { routes } from '../routes.js';
import { mountHostScreen } from './host-common.js';

const STR = {
  title: 'Guest list',
  hide: 'Hide keys',
  masked: '•••',
  empty: 'No guests yet. Add guests in Edit party.',
  tapHint: 'Tap a guest to show only their key.',
  showKey: (name) => `Show key for ${name}`,
  keyOf: (name, key) => `${name}, key ${key.split('').join(' ')}`,
};

function showGuest(guest) {
  const nameId = newId('guest');
  const body = div('host-guest-big');
  body.append(div({ class: 'host-guest-name', id: nameId }, guest.name), div('host-guest-key', guest.key));
  const modal = openModal(null, body);
  modal.classList.add('host-guest-modal');
  modal.setAttribute('aria-labelledby', nameId);
  return modal;
}

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session, onCleanup) => {
    const guests = session.party.guests;
    const page = div(classes('stack', 'page'));
    const list = div('list host-guest-list');
    const revealed = new Set();
    let hidden = false;
    let openDialog = null;

    const hideBtn = labeledButton(iconId.eyeSlash, STR.hide);

    function renderList() {
      setPressed(hideBtn, hidden);
      list.replaceChildren(
        ...guests.map((guest, i) => {
          const masked = hidden && !revealed.has(i);
          const row = plainButton('', 'row');
          row.setAttribute('aria-label', masked ? STR.showKey(guest.name) : STR.keyOf(guest.name, guest.key));
          const main = span('row-main');
          main.append(span('row-title', guest.name));
          row.append(main, span(classes('host-key', masked && 'masked'), masked ? STR.masked : guest.key));
          row.addEventListener(evt.click, () => {
            if (masked) {
              revealed.add(i);
              renderList();
              return;
            }
            openDialog = showGuest(guest);
          });
          return row;
        }),
      );
    }

    hideBtn.addEventListener(evt.click, () => {
      hidden = !hidden;
      revealed.clear();
      renderList();
    });
    onCleanup(() => openDialog?.close());

    if (!guests.length) page.append(emptyState(STR.empty));
    else {
      const tools = div('tip-label');
      tools.append(hideBtn, infoTip(STR.tapHint));
      page.append(tools, list);
      renderList();
    }
    return [screenHeader(STR.title, routes.host(id)), page];
  });
}
