import { partyMessage } from '../components/invite-logic.js';
import { meter } from '../ui/parts.js';
import { openPrintDialog, removePrintPack } from '../components/print-pack.js';
import { qrSheet, qrVersion, usage } from '../ui/qr.js';
import { copyText, shareText } from '../ui/share.js';
import { a, classes, div, labeledButton, p } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { partyUrl } from '../data/codec.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Party QR Code',
  saved: 'Party saved. Show this code at the door so guests can scan it.',
  note: 'Scan to join the party',
  print: 'Print',
  share: 'Share',
  full: (pct) => `${pct}% full`,
  meterName: 'QR code space used',
  dense: 'This code is dense. Print it full-page and test a scan before the party.',
  tooBig: 'This party is too big for one QR code. Trim it in Edit Party (fewer or shorter games, photos or guests).',
  copied: 'Invite copied',
  tv: 'Show On TV',
};

const DENSE_VERSION = 25;

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session, onCleanup) => {
    const name = session.party.name;
    const url = partyUrl(session.code);
    const fraction = usage(url);
    const version = qrVersion(url);
    const page = div(classes('stack', 'page'));
    page.append(p('muted', STR.saved));

    const gauge = meter('', STR.meterName);
    gauge.set(fraction, STR.full(Math.round(fraction * 100)));
    page.append(gauge.el, qrSheet({ title: name, url, note: STR.note }));
    if (version == null) page.append(p('text-danger', STR.tooBig));
    else if (version >= DENSE_VERSION) page.append(p('text-warn', STR.dense));

    const printBtn = labeledButton(iconId.print, STR.print, 'primary');
    const copyBtn = labeledButton(iconId.copy, strings.copyLink);
    const shareBtn = labeledButton(iconId.arrowUpFromBracket, STR.share);
    printBtn.disabled = version == null;
    printBtn.addEventListener(evt.click, () => openPrintDialog(session));
    onCleanup(removePrintPack);
    const message = partyMessage(session.party, url);
    copyBtn.addEventListener(evt.click, () => copyText(message, STR.copied));
    shareBtn.addEventListener(evt.click, () => shareText(name, message, STR.copied));
    const actions = div('host-actions');
    const tvBtn = a({ class: 'btn', href: routes.tv(id) }, STR.tv);
    tvBtn.prepend(icon(iconId.tv));
    actions.append(printBtn, copyBtn, shareBtn, tvBtn);
    page.append(actions);
    return [hostHeader(session, STR.title), page];
  });
}
