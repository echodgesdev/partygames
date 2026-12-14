import { test, eq } from './harness.js';
import { DEMO_ID, DEMO_KEY, DEMO_LOCK, DEMO_PIN, SEED_CHARS, SEED_LENGTH, cleanSeed, quickPlayParty, quickPlaySeed, newQuickPlaySeed, ownDraft, recipeFor, sameQuickPlay, storeQuickPlay } from '../js/components/quickplay-logic.js';
import { packCount, packInfo } from '../js/data/packs.js';
import { todayKey } from '../js/core/time.js';
import { openParty } from '../js/data/codec.js';
import { getGuestKey, getHostPin, getLastPartyId, getPartyCode, listParties, putParty, removeParty, setLastPartyId, setProgress, getProgress } from '../js/data/party-store.js';
import { dropSession, enterAsGuest, enterAsHost, loadSession, role } from '../js/data/session.js';
import { gameType } from '../js/games/index.js';


function clean() {
  removeParty(DEMO_ID);
  dropSession(DEMO_ID);
}

test('quickplay: id, theme, date and guests', () => {
  const party = quickPlayParty('2026-12-10');
  eq(/^[0-9a-f]{6}$/.test(DEMO_ID), true, 'a valid party id');
  eq(party.id, DEMO_ID);
  eq(party.name, recipeFor('DEMO').name);
  eq(party.date, '2026-12-10');
  eq(quickPlayParty().date, todayKey(), 'today by default');
  eq(party.caption.length <= 40, true, 'caption fits the keepsake');
  eq(party.guests.length, 4);
  eq(party.guests[0].name, 'You');
  eq(party.guests[0].key, DEMO_KEY);
  eq(new Set(party.guests.map((g) => g.key)).size, 4, 'unique keys');
  eq(party.guests.every((g) => /^[A-Z0-9]{3}$/.test(g.key)), true, '3-character keys');
  eq(/^[A-Z0-9]{4,6}$/.test(DEMO_PIN), true, '4-6 character PIN');
});

test('quickplay: every game validates against its module', () => {
  const party = quickPlayParty();
  eq(party.games.length, recipeFor('DEMO').games.length, 'one game per recipe slot');
  eq(new Set(party.games.map((g) => g.id)).size, party.games.length, 'unique game ids');
  for (const game of party.games) {
    eq(/^[a-z0-9]+$/.test(game.id), true, `${game.id} is a valid game id`);
    eq(gameType(game.type).validate(game.def), [], `${game.type} is valid`);
    eq(gameType(game.type).type, game.type, `${game.type} is registered`);
    if (gameType(game.type).requiresLock) eq(game.lock, DEMO_LOCK, `${game.type} is locked`);
    else eq(game.lock, null, `${game.type} is open`);
  }
});

// A seed whose recipe always has a trivia game.
function triviaSeed() {
  for (const a of SEED_CHARS) for (const b of SEED_CHARS) {
    const seed = `T${a}${b}`;
    if (recipeFor(seed).games.some((slot) => (slot.pick ?? [slot]).every((g) => g.type === 'trivia'))) return seed;
  }
  return 'DEMO';
}

test('quickplay: encodes and opens with the codec', async () => {
  clean();
  const seed = triviaSeed();
  const code = await storeQuickPlay('2026-12-10', seed);
  eq(getPartyCode(DEMO_ID), code);
  const opened = await openParty(code);
  eq(opened.party.id, DEMO_ID);
  eq(opened.party.name, recipeFor(seed).name);
  eq(opened.party.date, '2026-12-10');
  eq(opened.party.theme, quickPlayParty('2026-12-10', seed).theme);
  const quiz = opened.party.games.find((g) => g.type === 'trivia');
  eq([quiz.lock, quiz.def], [true, null], 'trivia is locked for guests');
  eq((await opened.asGuest(DEMO_KEY.toLowerCase()))?.name, 'You');
  eq(await opened.asGuest('ZZZ'), null);
  eq(await opened.unlockGame(quiz.id, 'demo'), quickPlayParty('2026-12-10', seed).games.find((g) => g.id === quiz.id).def);
  const host = await opened.asHost(DEMO_PIN);
  eq(sameQuickPlay(host, quickPlayParty('2026-12-10', seed)), true, 'the host view round-trips');
  eq(sameQuickPlay(host, quickPlayParty('2026-12-11', seed)), false, 'another day differs');
  clean();
});

test('quickplay: stored again only when it changes, progress kept', async () => {
  clean();
  const first = await storeQuickPlay('2026-12-10');
  eq(await storeQuickPlay('2026-12-10'), first, 'same day: same code');
  const def = quickPlayParty().games[1].def;
  setProgress(DEMO_ID, 'g2', def, { a: [1] });
  const next = await storeQuickPlay('2026-12-11');
  eq(next === first, false, 'a new day: a new code');
  eq((await openParty(next)).party.date, '2026-12-11');
  eq(getProgress(DEMO_ID, 'g2', def), { a: [1] }, 'progress survives');
  putParty(DEMO_ID, 'NOT-A-CODE', 'Demo Party');
  eq((await openParty(await storeQuickPlay('2026-12-11'))).party.id, DEMO_ID, 'a damaged code is replaced');
  clean();
});

test('quickplay: guest key and PIN switch roles cleanly', async () => {
  clean();
  await storeQuickPlay(undefined, triviaSeed());
  const session = await loadSession(DEMO_ID);
  eq(session.role, null);
  eq(await enterAsGuest(session, DEMO_KEY), true);
  eq([session.role, session.guest.name, getGuestKey(DEMO_ID), getHostPin(DEMO_ID)], [role.guest, 'You', DEMO_KEY, null]);
  eq(await enterAsHost(session, DEMO_PIN), true);
  eq([session.role, session.isHost, getGuestKey(DEMO_ID), getHostPin(DEMO_ID)], [role.host, true, null, DEMO_PIN]);
  eq(session.party.guests.length, 4, 'the host sees the guest list');
  eq(session.party.games.find((g) => g.type === 'trivia').lock, DEMO_LOCK, 'and the access code');
  eq(await enterAsGuest(session, DEMO_KEY), true);
  eq([session.role, session.isHost, getHostPin(DEMO_ID)], [role.guest, false, null]);
  dropSession(DEMO_ID);
  eq((await loadSession(DEMO_ID)).role, role.guest, 'a reload restores the guest');
  clean();
});

test('quickplay: leaves no trace in lists or the last party', async () => {
  clean();
  putParty('abc123', 'CODE', 'Real Party');
  setLastPartyId('abc123');
  await storeQuickPlay();
  eq(listParties().map((p) => p.id), ['abc123'], 'not listed');
  await loadSession(DEMO_ID);
  eq(getLastPartyId(), 'abc123', 'opening the demo keeps the last party');
  setLastPartyId(DEMO_ID);
  eq(getLastPartyId(), 'abc123');
  removeParty('abc123');
  clean();
});

test('quickplay: seeds', async () => {
  eq(newQuickPlaySeed(() => 0), 'A'.repeat(SEED_LENGTH));
  eq(newQuickPlaySeed().length, SEED_LENGTH);
  eq([...newQuickPlaySeed()].every((c) => SEED_CHARS.includes(c)), true, 'only easy-to-read characters');
  eq([cleanSeed(' k7qm '), cleanSeed('no way'), cleanSeed(''), cleanSeed(null)], ['K7QM', null, null, null]);
  const a = quickPlayParty('2026-12-10', 'K7QM');
  eq(sameQuickPlay(a, quickPlayParty('2026-12-10', 'K7QM')), true, 'the same seed: the same demo');
  const packGames = (party) => party.games.filter((g) => g.def.k);
  eq(a.games.every((g) => g.id.endsWith('k7qm')), true, 'game ids carry the seed, so their words change with it');
  eq(packGames(a).every((g) => packCount(g.def.k[0], g.type) >= g.def.k[1] && g.def.k[2] === packInfo(g.def.k[0]).size), true, 'each pack has enough words');
  eq(sameQuickPlay(a, quickPlayParty('2026-12-10', 'B2CD')), false, 'another seed differs');
  clean();
  await storeQuickPlay('2026-12-10', 'K7QM');
  eq(quickPlaySeed(), 'K7QM', 'the seed is remembered');
  eq((await openParty(getPartyCode(DEMO_ID))).party.games[0].id, 'q0k7qm');
  clean();
});

test('quickplay: Make It Your Own drafts a new party from Quick Play', () => {
  const draft = ownDraft('abc123', '2026-12-13', 'K7QM');
  const party = quickPlayParty('2026-12-13', 'K7QM');
  eq([draft.editing, draft.step, draft.pin], [false, 'name', '']);
  eq([draft.party.id, draft.party.name, draft.party.date, draft.party.guests], ['abc123', '', '', []]);
  eq([draft.party.theme, draft.party.caption], [party.theme, party.caption]);
  eq(draft.party.games.map((g) => [g.id, g.type, g.def]), party.games.map((g) => [g.id, g.type, g.def]), 'same games and words');
});
