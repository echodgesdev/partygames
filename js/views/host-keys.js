import { emptyState, tipLabel } from '../ui/parts.js';
import { answerKeyNode, openPrintDialog, removePrintPack } from '../components/print-pack.js';
import { accordionRow } from '../ui/rows.js';
import { classes, div, labeledButton, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { isListed } from '../games/index.js';
import { hostHeader, mountHostScreen } from './host-common.js';

const STR = {
  title: 'Answer Keys & Access Codes',
  pin: 'Host PIN',
  pinHint: 'Opens host mode for this party on any phone. Keep it to yourself.',
  pinLabel: 'Host Mode',
  codes: 'Access Codes',
  codesHint: 'Read a code out when you want a locked game to start.',
  noCodes: 'No game is locked.',
  keys: 'Answer Keys',
  keysHint: 'Closed until you open one, so answers are not on show.',
  noKey: 'No answer key for this game',
  print: 'Print',
};

function pinRow(pin) {
  const row = div('row host-code-row');
  const main = div('row-main');
  main.append(div('row-title', STR.pinLabel));
  row.append(main, span('host-code', pin));
  return row;
}

function codeRows(games) {
  const locked = games.filter((game) => game.lock);
  if (!locked.length) return [emptyState(STR.noCodes)];
  return locked.map((game) => {
    const row = div('row host-code-row');
    const main = div('row-main');
    main.append(div('row-title', game.name));
    row.append(main, span('host-code', game.lock));
    return row;
  });
}

function keyBody(session, game) {
  const body = div('host-key-body');
  body.append(answerKeyNode(session, game) ?? p('muted', STR.noKey));
  return body;
}

function keyRow(session, game) {
  const row = accordionRow(game.name);
  let filled = false;
  row.addEventListener(evt.toggle, () => {
    if (!row.open || filled) return;
    filled = true;
    row.append(keyBody(session, game));
  });
  return row;
}

export function mount(root, params) {
  const { id } = params;
  return mountHostScreen(root, id, (session, onCleanup) => {
    const games = session.party.games.filter(isListed);
    const page = div(classes('stack', 'page'));
    const printBtn = labeledButton(iconId.print, STR.print);
    printBtn.addEventListener(evt.click, () => openPrintDialog(session));
    onCleanup(removePrintPack);
    const actions = div('host-actions');
    actions.append(printBtn);
    const accordions = div('host-accordions');
    accordions.append(...games.map((game) => keyRow(session, game)));
    page.append(
      actions,
      ...(session.pin ? [tipLabel(STR.pin, STR.pinHint), pinRow(session.pin)] : []),
      tipLabel(STR.codes, STR.codesHint),
      ...codeRows(games),
      tipLabel(STR.keys, STR.keysHint),
      accordions,
    );
    return [hostHeader(session, STR.title), page];
  });
}
