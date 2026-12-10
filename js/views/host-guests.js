import { inviteMessage } from '../components/invite-logic.js';
import { emptyState, infoTip } from '../components/parts.js';
import { openModal } from '../components/modal.js';
import { renderQr } from '../components/qr.js';
import { modalRow } from '../components/rows.js';
import { copyText, shareText } from '../components/share.js';
import { classes, div, iconButton, labeledButton, newId, p, plainButton, setPressed, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { inviteUrl, partyUrl } from '../data/codec.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Guest list',
  hide: 'Hide keys',
  masked: '•••',
  empty: 'No guests yet. Add guests in Edit party.',
  open: 'This is an open party: anyone with the link can play, no keys needed. Share the party QR code from the top bar.',
  tapHint: 'Tap a guest to show only their key. The QR button shows a personal invite: scanning it opens the party as that guest.',
  showKey: (name) => `Show key for ${name}`,
  keyOf: (name, key) => `${name}, key ${key.split('').join(' ')}`,
  inviteQr: (name) => `Show ${name}'s invite QR`,
  inviteTitle: (name) => `${name}'s invite`,
  inviteNote: (name) => `Scanning this opens the party as ${name}, no key to type.`,
  inviteKey: 'Key',
  copyInvite: 'Copy invite',
  share: 'Share',
  copied: 'Invite copied',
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

function showInvite(session, guest) {
  const message = inviteMessage(session.party, guest, partyUrl(session.code));
  const qr = div('guest-share-qr host-invite-qr');
  qr.append(renderQr(inviteUrl(session.code, guest.key)));
  const key = div('host-invite-key');
  key.append(span('muted', STR.inviteKey), span('host-key', guest.key));
  const shareBtn = labeledButton(iconId.arrowUpFromBracket, STR.share, 'primary');
  const copyBtn = labeledButton(iconId.copy, STR.copyInvite);
  shareBtn.addEventListener(evt.click, () => shareText(STR.inviteTitle(guest.name), message, STR.copied));
  copyBtn.addEventListener(evt.click, () => copyText(message, STR.copied));
  const actions = div('guest-share-actions');
  actions.append(shareBtn, copyBtn);
  return openModal(
    STR.inviteTitle(guest.name),
    modalRow(null, qr),
    modalRow(null, key),
    modalRow(null, p('muted guest-share-note', STR.inviteNote(guest.name))),
    modalRow(null, actions),
  );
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

    function guestRow(guest, i) {
      const masked = hidden && !revealed.has(i);
      const row = div('row host-guest-row');
      const show = plainButton('', 'host-guest-show');
      show.setAttribute('aria-label', masked ? STR.showKey(guest.name) : STR.keyOf(guest.name, guest.key));
      const main = span('row-main');
      main.append(span('row-title', guest.name));
      show.append(main, span(classes('host-key', masked && 'masked'), masked ? STR.masked : guest.key));
      show.addEventListener(evt.click, () => {
        if (masked) {
          revealed.add(i);
          renderList();
          return;
        }
        openDialog = showGuest(guest);
      });
      const invite = iconButton(iconId.qrcode, STR.inviteQr(guest.name), 'host-invite-btn');
      invite.addEventListener(evt.click, () => {
        openDialog = showInvite(session, guest);
      });
      row.append(show, invite);
      return row;
    }

    function renderList() {
      setPressed(hideBtn, hidden);
      list.replaceChildren(...guests.map(guestRow));
    }

    hideBtn.addEventListener(evt.click, () => {
      hidden = !hidden;
      revealed.clear();
      renderList();
    });
    onCleanup(() => openDialog?.close());

    if (session.party.open) page.append(emptyState(STR.open));
    else if (!guests.length) page.append(emptyState(STR.empty));
    else {
      const tools = div('tip-label');
      tools.append(hideBtn, infoTip(STR.tapHint));
      page.append(tools, list);
      renderList();
    }
    return [hostHeader(session, STR.title), page];
  });
}
