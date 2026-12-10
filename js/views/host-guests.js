import { inviteMessage } from '../components/invite-logic.js';
import { emptyState, infoTip } from '../ui/parts.js';
import { openModal } from '../ui/modal.js';
import { renderQr } from '../ui/qr.js';
import { copyText, shareText } from '../ui/share.js';
import { classes, div, labeledButton, newId, p, plainButton, setPressed, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { inviteUrl, partyUrl } from '../data/codec.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Guest List',
  hide: 'Hide Keys',
  masked: '•••',
  empty: 'No guests yet. Add guests in Edit party.',
  open: 'This is an open party: anyone with the link can play, no keys needed. Share the party QR code from the top bar.',
  tapHint: 'Tap a guest to show their key and personal invite QR full screen. Scanning the QR opens the party as that guest, no key to type.',
  showGuest: (name) => `Show ${name}'s key and invite QR`,
  inviteTitle: (name) => `${name}'s Invite`,
  inviteNote: (name) => `Scanning this opens the party as ${name}, no key to type.`,
  copyInvite: 'Copy Invite',
  share: 'Share',
  copied: 'Invite copied',
};

// One full-screen card per guest: name, invite QR, key, and Share / Copy Invite.
function showGuest(session, guest) {
  const nameId = newId('guest');
  const message = inviteMessage(session.party, guest, partyUrl(session.code));
  const qr = div('qr-box host-guest-qr');
  qr.append(renderQr(inviteUrl(session.code, guest.key)));
  const shareBtn = labeledButton(iconId.arrowUpFromBracket, STR.share, 'primary');
  const copyBtn = labeledButton(iconId.copy, STR.copyInvite);
  shareBtn.addEventListener(evt.click, () => shareText(STR.inviteTitle(guest.name), message, STR.copied));
  copyBtn.addEventListener(evt.click, () => copyText(message, STR.copied));
  const actions = div('guest-share-actions');
  actions.append(shareBtn, copyBtn);
  const body = div('host-guest-big');
  body.append(
    div({ class: 'host-guest-name', id: nameId }, guest.name),
    qr,
    div('host-guest-key', guest.key),
    p('muted guest-share-note', STR.inviteNote(guest.name)),
    actions,
  );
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
    let hidden = false;
    let openDialog = null;

    const hideBtn = labeledButton(null, '', 'tile host-hide');

    // The whole row is one button: name, key (or dots while hidden) and a QR icon.
    function guestRow(guest) {
      const row = plainButton('', 'row host-guest-row');
      row.setAttribute('aria-label', STR.showGuest(guest.name));
      const main = span('row-main');
      main.append(span('row-title', guest.name));
      row.append(main, span(classes('host-key', hidden && 'masked'), hidden ? STR.masked : guest.key), icon(iconId.qrcode));
      row.addEventListener(evt.click, () => {
        openDialog = showGuest(session, guest);
      });
      return row;
    }

    function renderList() {
      setPressed(hideBtn, hidden);
      hideBtn.replaceChildren(icon(hidden ? iconId.eyeSlash : iconId.eye), span('tile-name', STR.hide));
      list.replaceChildren(...guests.map(guestRow));
    }

    hideBtn.addEventListener(evt.click, () => {
      hidden = !hidden;
      renderList();
    });
    onCleanup(() => openDialog?.close());

    if (session.party.open) page.append(emptyState(STR.open));
    else if (!guests.length) page.append(emptyState(STR.empty));
    else {
      const tools = div('host-guest-tools');
      tools.append(infoTip(STR.tapHint), hideBtn);
      page.append(tools, list);
      renderList();
    }
    return [hostHeader(session, STR.title), page];
  });
}
