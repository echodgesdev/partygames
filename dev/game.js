import { a, div, h2, p, pre } from '../js/core/dom.js';
import { readPref, writePref, removePref } from '../js/data/prefs.js';
import { applyTheme } from '../js/data/theme.js';
import { packInfo, playDef, preloadPacks } from '../js/data/packs.js';
import { GAME_TYPES, gameType } from '../js/games/index.js';
import { screenHeader } from '../js/ui/parts.js';
import { DEV_GAME_ID, GUESTS, SAMPLES, SECRETS } from './samples.js';

const VIEWS = ['play', 'editor', 'key'];
const query = new URLSearchParams(location.search);
const type = query.get('type');
const view = VIEWS.includes(query.get('view')) ? query.get('view') : 'play';
const isHost = query.get('host') === '1';
const app = document.getElementById('app');
const stateKey = `dev.${type}`;

function href(changes) {
  const next = new URLSearchParams(query);
  next.delete('reset');
  for (const [k, v] of Object.entries(changes)) {
    if (v === null) next.delete(k);
    else next.set(k, v);
  }
  return `?${next}`;
}

function nav() {
  const links = div('stack tight');
  const views = div('chips');
  views.append(...VIEWS.map((v) => a({ class: v === view ? 'btn chip active' : 'btn chip', href: href({ view: v }) }, v)));
  views.append(a({ class: isHost ? 'btn chip active' : 'btn chip', href: href({ host: isHost ? null : '1' }) }, 'host'));
  views.append(a({ class: 'btn chip', href: href({ reset: '1' }) }, 'reset'));
  const types = div('chips');
  types.append(...GAME_TYPES.map((g) => a({ class: g.type === type ? 'btn chip active' : 'btn chip', href: href({ type: g.type }) }, g.icon)));
  links.append(views, types);
  return links;
}

function guestsCopy() {
  const own = SECRETS[new URLSearchParams(location.search).get('type')];
  return GUESTS.map((g, i) => ({ ...g, secrets: own ? { [DEV_GAME_ID]: own[i] } : { ...g.secrets } }));
}

const plus = new URLSearchParams(location.search).get('plus') === '1';
const PLUS_ONE = Object.freeze({ name: 'Plus-one', key: '', secrets: {} });

function playCtx(def, guests, host, onSave = () => {}) {
  return {
    gameId: DEV_GAME_ID,
    def,
    state: readPref(stateKey),
    save: (state) => {
      const ok = writePref(stateKey, state);
      onSave(state);
      return ok;
    },
    guest: host ? null : plus ? PLUS_ONE : guests[0],
    isHost: host,
    guests: host ? guests : null,
    names: guests.map((g) => g.name).filter((n) => host || plus || n !== guests[0].name),
    partyName: 'Dev Party',
  };
}

function mountPicker() {
  const body = div('stack page');
  body.append(p('muted', 'Pick a game type:'));
  for (const g of GAME_TYPES) {
    const row = div('chips');
    row.append(...VIEWS.map((v) => a({ class: 'btn chip', href: `?type=${g.type}&view=${v}` }, `${g.icon} ${g.label} ${v}`)));
    body.append(row);
  }
  app.replaceChildren(screenHeader('Game harness', null), body);
}

function mountEditor(game, body, guests, start) {
  let def = start;
  const dump = pre();
  const problems = div('stack tight');
  function show() {
    dump.textContent = JSON.stringify(def, null, 1);
    const list = game.validate(def);
    problems.replaceChildren(...(list.length ? list.map((t) => p('text-danger', t)) : [p('text-ok', 'validate(): OK')]));
  }
  const ctx = {
    gameId: DEV_GAME_ID,
    guests: guests.map(({ name, key }) => ({ name, key })),
    getSecret: (key) => guests.find((g) => g.key === key)?.secrets[DEV_GAME_ID] ?? '',
    setSecret: (key, text) => {
      const guest = guests.find((g) => g.key === key);
      if (guest) guest.secrets[DEV_GAME_ID] = text;
    },
  };
  body.append(game.editor(def, (next) => {
    def = next;
    show();
  }, ctx), h2(null, 'def'), dump, h2(null, 'validate()'), problems);
  show();
}

async function mount() {
  const game = gameType(type);
  if (!game) {
    mountPicker();
    return;
  }
  if (query.get('reset') === '1') removePref(stateKey);
  if (query.has('theme')) applyTheme(Number(query.get('theme')));
  const guests = guestsCopy();
  const sample = SAMPLES[game.type] ?? game.blank();
  // &pack=1:20 adds 20 words from pack 1 (the sample's own words stay).
  const [packId, count] = (query.get('pack') ?? '').split(':').map(Number);
  const stored = packInfo(packId) ? { ...sample, k: [packId, count || 10, packInfo(packId).size] } : sample;
  await preloadPacks([{ type: game.type, def: stored }]);
  const def = view === 'editor' ? stored : playDef(game.type, stored, DEV_GAME_ID);
  const body = div('stack page');
  body.append(nav());
  app.replaceChildren(screenHeader(`${game.label} - ${view}${isHost ? ' (host)' : ''}`, null), body);
  if (view === 'editor') {
    mountEditor(game, body, guests, def);
    return;
  }
  const box = div('stack');
  body.append(box);
  if (view === 'key') {
    const key = game.answerKey(def, playCtx(def, guests, true));
    box.append(key ?? p('muted', 'answerKey() returned null (no answer key for this game).'));
    return;
  }
  const summaryLine = p(null, JSON.stringify(game.summary(def, readPref(stateKey))));
  game.play(box, playCtx(def, guests, isHost, (state) => {
    summaryLine.textContent = JSON.stringify(game.summary(def, state));
  }));
  body.append(h2(null, 'summary()'), summaryLine);
}

mount();
