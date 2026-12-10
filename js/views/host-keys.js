import { openModal } from '../components/modal.js';
import { emptyState, screenHeader, tipLabel } from '../components/parts.js';
import { qrSheet, qrVersion } from '../components/qr.js';
import { accordionRow, chipsRow, modalRow } from '../components/rows.js';
import { classes, div, h2, h3, labeledButton, p, section, span, table, tbody, td, th, thead, tr } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { partyUrl } from '../data/codec.js';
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
  print: 'Print',
  printTitle: 'Print a host pack',
  include: 'Include',
  poster: 'QR poster',
  slips: 'Guest keys',
  list: 'Guest list',
  answers: 'Answer keys',
  posterNote: 'Scan to join the party',
  slipHelp: "Scan the QR code, choose I'm a guest, enter your key",
  colName: 'Name',
  colKey: 'Key',
  accessCode: (code) => `Access code ${code}`,
};

const AFTER_PRINT = 'afterprint';
const SHORT_SECRET = 24;
const NO_SECRET_COLUMN = ['spy'];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

let pack = null;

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

function answerKeyNode(session, game) {
  try {
    return gameType(game.type)?.answerKey?.(game.def, gameCtx(session, game)) ?? null;
  } catch {
    return null;
  }
}

function keyBody(session, game) {
  const body = div('host-key-body');
  body.append(answerKeyNode(session, game) ?? p('muted', STR.noKey));
  return body;
}

function dateText(date) {
  const match = DATE_PATTERN.exec(date ?? '');
  if (!match) return '';
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const parts = Object.fromEntries(DATE_FORMAT.formatToParts(day).map((part) => [part.type, part.value]));
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

function packSection(party, title, ...content) {
  const node = section('print-section');
  const head = div('print-head');
  head.append(span('print-party', [party.name, dateText(party.date)].filter(Boolean).join(' · ')), h2('print-title', title));
  node.append(head, ...content);
  return node;
}

function slip(party, guest) {
  const node = div('print-slip');
  node.append(
    div('print-slip-party', party.name),
    div('print-slip-name', guest.name),
    div('print-slip-key', guest.key),
    div('print-slip-help', STR.slipHelp),
  );
  return node;
}

function secretGames(party) {
  return party.games.filter((game) => {
    if (NO_SECRET_COLUMN.includes(game.type)) return false;
    const values = party.guests.map((guest) => guest.secrets?.[game.id]).filter(Boolean);
    return values.length > 0 && values.every((value) => value.length <= SHORT_SECRET);
  });
}

function guestTable(party) {
  const games = secretGames(party);
  const headRow = tr();
  headRow.append(th(null, STR.colName), th(null, STR.colKey), ...games.map((game) => th(null, game.name)));
  const head = thead();
  head.append(headRow);
  const body = tbody();
  for (const guest of party.guests) {
    const row = tr();
    row.append(td(null, guest.name), td('print-key-cell', guest.key), ...games.map((game) => td(null, guest.secrets?.[game.id] ?? '')));
    body.append(row);
  }
  const node = table('print-table');
  node.append(head, body);
  return node;
}

function answerBlocks(session) {
  const blocks = [];
  for (const game of session.party.games) {
    const node = answerKeyNode(session, game);
    if (!node) continue;
    const meta = [gameType(game.type).label, game.lock ? STR.accessCode(game.lock) : ''].filter(Boolean).join(' · ');
    const block = div('print-answer');
    block.append(h3('print-answer-name', game.name), p('print-answer-meta', meta), node);
    blocks.push(block);
  }
  return blocks;
}

function posterSection(session, url) {
  return packSection(session.party, STR.poster, qrSheet({ title: session.party.name, url, note: STR.posterNote }));
}

function slipsSection(session) {
  const grid = div('print-slips');
  grid.append(...session.party.guests.map((guest) => slip(session.party, guest)));
  return packSection(session.party, STR.slips, grid);
}

function listSection(session) {
  return packSection(session.party, STR.list, guestTable(session.party));
}

function answersSection(session) {
  const blocks = answerBlocks(session);
  return blocks.length ? packSection(session.party, STR.answers, ...blocks) : null;
}

function packOptions(session, url) {
  const { guests, games } = session.party;
  return [
    qrVersion(url) != null && { id: 'poster', label: STR.poster, build: () => posterSection(session, url) },
    guests.length > 0 && { id: 'slips', label: STR.slips, build: () => slipsSection(session) },
    guests.length > 0 && { id: 'list', label: STR.list, build: () => listSection(session) },
    games.some((game) => gameType(game.type)?.answerKey) && { id: 'answers', label: STR.answers, build: () => answersSection(session) },
  ].filter(Boolean);
}

export function removePrintPack() {
  pack?.remove();
  pack = null;
}

function printPack(sections) {
  removePrintPack();
  pack = div('print-pack');
  pack.append(...sections.filter(Boolean));
  for (const node of pack.querySelectorAll('details')) node.open = true;
  document.body.append(pack);
  window.addEventListener(AFTER_PRINT, removePrintPack, { once: true });
  window.print();
}

export function openPrintDialog(session) {
  const options = packOptions(session, partyUrl(session.code));
  let chosen = options.map((option) => option.id);
  const printBtn = labeledButton(iconId.print, STR.print, 'primary');
  const modal = openModal(
    STR.printTitle,
    chipsRow(STR.include, options, chosen, (ids) => {
      chosen = ids;
      printBtn.disabled = !ids.length;
    }),
    modalRow(null, printBtn),
  );
  printBtn.disabled = !chosen.length;
  printBtn.addEventListener(evt.click, () => {
    modal.close();
    printPack(options.filter((option) => chosen.includes(option.id)).map((option) => option.build()));
  });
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
    const games = session.party.games;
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
    return [screenHeader(STR.title, routes.host(id)), page];
  });
}
