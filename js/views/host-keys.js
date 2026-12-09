import { emptyState, screenHeader, tipLabel } from '../components/parts.js';
import { accordionRow } from '../components/rows.js';
import { classes, div, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { gameCtx } from '../data/session.js';
import { gameType } from '../games/index.js';
import { routes } from '../routes.js';
import { mountHostScreen } from './host-common.js';

const STR = {
  title: 'Answer keys & access codes',
  pin: 'Host PIN',
  pinHint: 'Opens host mode for this party on any phone. Keep it to yourself.',
  pinLabel: 'Host mode',
  codes: 'Access codes',
  codesHint: 'Read a code out when you want a locked game to start.',
  noCodes: 'No game is locked.',
  keys: 'Answer keys',
  keysHint: 'Closed until you open one, so answers are not on show.',
  noKey: 'No answer key for this game',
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
  let node = null;
  try {
    node = gameType(game.type).answerKey(game.def, gameCtx(session, game));
  } catch {
    node = null;
  }
  body.append(node ?? p('muted', STR.noKey));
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
  return mountHostScreen(root, id, (session) => {
    const games = session.party.games;
    const page = div(classes('stack', 'page'));
    const accordions = div('host-accordions');
    accordions.append(...games.map((game) => keyRow(session, game)));
    page.append(
      ...(session.pin ? [tipLabel(STR.pin, STR.pinHint), pinRow(session.pin)] : []),
      tipLabel(STR.codes, STR.codesHint),
      ...codeRows(games),
      tipLabel(STR.keys, STR.keysHint),
      accordions,
    );
    return [screenHeader(STR.title, routes.host(id)), page];
  });
}
