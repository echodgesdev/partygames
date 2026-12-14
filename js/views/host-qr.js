import { partyMessage } from '../components/invite-logic.js';
import { meter } from '../ui/parts.js';
import { openPrintDialog, removePrintPack } from '../components/print-pack.js';
import { qrSheet, qrVersion, usage } from '../ui/qr.js';
import { copyText, shareText } from '../ui/share.js';
import { versionGlyphs } from '../components/party-bar.js';
import { a, classes, div, labeledButton, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { readPref, removePref } from '../data/prefs.js';
import { partyUrl } from '../data/codec.js';
import { routes } from '../routes.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Party QR Code',
  saved: 'Party saved! Guests scan this code to join.',
  updated: 'Party updated! Everyone must scan this new code. Reprint your QR poster and guest keys.',
  tv: 'TV Mode',
  note: 'Scan to join the party',
  print: 'Print',
  share: 'Share',
  copy: 'Copy Link',
  games: 'Go To Your Games',
  full: (pct) => `${pct}% full`,
  meterName: 'QR code space used',
  dense: 'This code is dense. Print it full-page and test a scan before the party.',
  tooBig: 'This party is too big for one QR code. Trim it in Edit Party (fewer or shorter games, photos or guests).',
  version: 'Party Version',
  versionNote: ': guests should see the same pair.',
  copied: 'Invite copied',
};

const DENSE_VERSION = 25;

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session, onCleanup) => {
    const name = session.party.name;
    const url = partyUrl(session.code);
    const fraction = usage(url);
    const version = qrVersion(url);
    const page = div(classes('stack', 'page', 'host-qr'));
    // The wizard leaves this note when it finishes an edit of this party; it is read once.
    const edited = readPref('justEdited', null, { session: true }) === id;
    if (edited) removePref('justEdited', { session: true });
    page.append(p('host-qr-saved', edited ? STR.updated : STR.saved));

    const gauge = meter('', STR.meterName);
    gauge.set(fraction, STR.full(Math.round(fraction * 100)));
    const versionLine = p('host-qr-version muted');
    versionLine.append(`${STR.version} `, versionGlyphs(session.code), STR.versionNote);
    page.append(gauge.el, qrSheet({ title: name, url, note: STR.note }), versionLine);
    if (version == null) page.append(p('text-danger', STR.tooBig));
    else if (version >= DENSE_VERSION) page.append(p('text-warn', STR.dense));

    const tile = (name, label) => labeledButton(name, span('tile-name', label), 'tile');
    const printBtn = tile(iconId.print, STR.print);
    const copyBtn = tile(iconId.copy, STR.copy);
    const shareBtn = tile(iconId.arrowUpFromBracket, STR.share);
    printBtn.disabled = version == null;
    printBtn.addEventListener(evt.click, () => openPrintDialog(session));
    onCleanup(removePrintPack);
    const message = partyMessage(session.party, url);
    copyBtn.addEventListener(evt.click, () => copyText(message, STR.copied));
    shareBtn.addEventListener(evt.click, () => shareText(name, message, STR.copied));
    const actions = div('host-qr-actions');
    actions.append(printBtn, copyBtn, shareBtn);
    if (edited) {
      const tvBtn = a({ class: 'btn tile', href: routes.tv(id) });
      tvBtn.append(icon(iconId.tv), span('tile-name', STR.tv));
      actions.append(tvBtn);
      actions.classList.add('has-tv');
    }
    // The way on after setup: a new host has never seen the lobby.
    const games = a({ class: 'btn primary host-qr-go', href: routes.party(id) }, STR.games);
    games.append(icon(iconId.chevronRight));
    page.append(actions, games);
    return [hostHeader(session, STR.title), page];
  });
}
