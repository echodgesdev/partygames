import { test, eq } from './harness.js';
import { encodeParty, openParty } from '../js/data/codec.js';
import {
  KEY_ALPHABET,
  addGuests,
  cleanParty,
  draftFromParty,
  firstInvalidStep,
  hasUnfinishedDraft,
  gameProblems,
  joinNames,
  makeGuestList,
  makeOpen,
  measurableParty,
  moveGame,
  newDraft,
  needsGuestList,
  nextGameId,
  openSwitchLoss,
  openSwitchMessage,
  randomCode,
  regenerateKey,
  removeGame,
  removeGuest,
  restoreSecrets,
  reviveDraft,
  setSecret,
  snapshotSecrets,
  splitNames,
  uniqueGameName,
  validateDraft,
  validateStep,
} from '../js/components/wizard-logic.js';

function sampleDraft() {
  const draft = newDraft('abc123');
  draft.party.name = 'Birthday';
  addGuests(draft.party, ['Ann', 'Bob', 'Cy']);
  draft.party.games.push(
    { id: '1', type: 'wordle', name: 'Wordle', lock: null, def: { w: ['CRANE'] } },
    { id: '2', type: 'trivia', name: 'Trivia', lock: 'QZ7', def: { q: [['2+2?', ['3', '4'], 1, 1]] } },
    { id: '3', type: 'agent', name: 'Spies', lock: null, def: {} },
  );
  draft.pin = '1234';
  return draft;
}

test('wizard: keys use the unambiguous alphabet and avoid taken ones', () => {
  eq(/[0O1IL]/.test(KEY_ALPHABET), false);
  for (let i = 0; i < 200; i++) eq(/^[A-Z2-9]{3}$/.test(randomCode()) && !/[0O1IL]/.test(randomCode()), true);
  const taken = new Set();
  for (let i = 0; i < 50; i++) taken.add(randomCode(3, taken));
  eq(taken.size, 50);
});

test('wizard: guests are unique case-insensitively, non-empty, keyed', () => {
  const { party } = newDraft('abc123');
  const first = addGuests(party, ['Ann', ' bob ', 'ann', '', 'Cy']);
  eq(first.added.map((g) => g.name), ['Ann', 'bob', 'Cy']);
  eq(first.problems.length, 2);
  eq(new Set(party.guests.map((g) => g.key)).size, 3);
  eq(splitNames('Dee\r\nEd\n\n  Flo  '), ['Dee', 'Ed', 'Flo']);
});

test('wizard: regenerate changes only that key and keeps secrets; remove drops secrets', () => {
  const { party } = sampleDraft();
  const [ann, bob] = party.guests;
  setSecret(party, '3', ann.key, 'Steal a spoon');
  const old = ann.key;
  const bobKey = bob.key;
  const fresh = regenerateKey(party, old);
  eq(fresh !== old, true);
  eq(party.guests[0].secrets, { 3: 'Steal a spoon' });
  eq(party.guests[1].key, bobKey);
  removeGuest(party, fresh);
  eq(party.guests.map((g) => g.name), ['Bob', 'Cy']);
});

test('wizard: game ids are past the highest, never reused while retired', () => {
  const { party } = sampleDraft();
  eq(nextGameId(party), '4');
  party.games.push({ id: 'z', type: 'hunt', name: 'Hunt', lock: null, def: { i: ['x'] } });
  eq(nextGameId(party), '10');
  removeGame(party, 'z');
  eq(nextGameId(party, ['z']), '10');
});

test('wizard: duplicate game names get a number', () => {
  const { party } = sampleDraft();
  eq(uniqueGameName(party, 'Trivia'), 'Trivia 2');
  party.games.push({ id: '4', type: 'trivia', name: 'Trivia 2', lock: 'AAA', def: null });
  eq(uniqueGameName(party, 'trivia'), 'trivia 3');
  eq(uniqueGameName(party, 'Trivia', '2'), 'Trivia');
  eq(uniqueGameName(party, 'Hunt'), 'Hunt');
});

test('wizard: removing a game deletes its secrets; move reorders', () => {
  const { party } = sampleDraft();
  setSecret(party, '3', party.guests[0].key, 'Mission');
  setSecret(party, '1', party.guests[0].key, 'Other');
  removeGame(party, '3');
  eq(party.guests[0].secrets, { 1: 'Other' });
  eq(moveGame(party, '2', -1), true);
  eq(party.games.map((g) => g.id), ['2', '1']);
  eq(moveGame(party, '2', -1), false);
});

test('wizard: secrets snapshot restores a cancelled edit', () => {
  const { party } = sampleDraft();
  const [ann, bob] = party.guests;
  setSecret(party, '3', ann.key, 'Keep');
  const snap = snapshotSecrets(party, '3');
  setSecret(party, '3', ann.key, 'Changed');
  setSecret(party, '3', bob.key, 'New');
  restoreSecrets(party, '3', snap);
  eq(party.guests[0].secrets, { 3: 'Keep' });
  eq(party.guests[1].secrets, {});
  setSecret(party, '3', ann.key, '   ');
  eq(party.guests[0].secrets, {});
});

test('wizard: validation per step', () => {
  const draft = sampleDraft();
  for (const g of draft.party.guests) g.secrets['3'] = `Mission for ${g.name}`;
  eq(validateDraft(draft), { setup: [], theme: [], guests: [], games: [], finish: [] });
  draft.party.date = '2019-12-31';
  eq(validateStep(draft, 'setup').length, 1, 'a date the code cannot hold');
  eq(measurableParty(draft.party).date, '', 'the size meter measures without it');
  draft.party.date = '2026-12-19';
  eq(validateStep(draft, 'setup'), []);
  draft.party.name = ' ';
  draft.pin = '12';
  draft.party.games[1].lock = null;
  const v = validateDraft(draft);
  eq(v.setup.length, 1);
  eq(v.theme.length, 0);
  eq(v.finish.length, 1);
  eq(v.games.length, 1);
  eq(firstInvalidStep(draft), 'setup');
  const empty = newDraft('abc123');
  eq(validateStep(empty, 'games').length, 1);
  empty.party.games.push({ id: '1', type: 'agent', name: 'Spies', lock: null, def: {} });
  eq(validateStep(empty, 'guests').length, 1);
  eq(validateStep(empty, 'games').length, 1);
});

test('wizard: lock code rules', () => {
  const { party } = sampleDraft();
  const game = party.games[0];
  game.lock = '';
  eq(gameProblems(party, game).length, 1);
  game.lock = 'ab';
  eq(gameProblems(party, game).length, 1);
  game.lock = 'abcd';
  eq(gameProblems(party, game), []);
  game.lock = null;
  eq(gameProblems(party, game), []);
});

test('wizard: clean party round-trips through the codec', async () => {
  const draft = sampleDraft();
  const [ann] = draft.party.guests;
  setSecret(draft.party, '3', ann.key, ' Steal a spoon ');
  setSecret(draft.party, 'gone', ann.key, 'orphan');
  draft.party.games[1].lock = 'qz7';
  const party = cleanParty(draft.party);
  eq(party.guests[0].secrets, { 3: 'Steal a spoon' });
  eq(party.games[1].lock, 'QZ7');
  const code = await encodeParty(party, draft.pin);
  const host = await (await openParty(code)).asHost('1234');
  eq(host.guests, party.guests);
  eq(host.games, party.games);
  const again = draftFromParty(host, '1234');
  eq([again.editing, again.step, again.pin], [true, 'games', '1234']);
  eq(cleanParty(again.party), party);
});

test('wizard: measurable party encodes while unfinished; revive repairs junk', async () => {
  const draft = sampleDraft();
  draft.party.games[0].lock = '';
  await encodeParty(measurableParty(draft.party), 'XXXX');
  eq(reviveDraft(null), null);
  eq(reviveDraft({ party: { id: 'abc123' }, step: 'nope' }).step, 'setup');
  eq(reviveDraft({ party: { id: 'abc123' }, step: 'name' }).step, 'setup', 'a draft saved on the old Name step opens on Party Setup');
});

test('wizard: a game with validateGuests flags guests whose secrets no longer fit', () => {
  const game = { id: 's1', type: 'santa', name: 'Santa', lock: null, def: {} };
  const party = {
    id: 'abc123', name: 'P', theme: 0, games: [game],
    guests: [
      { name: 'Ann', key: 'AAA', secrets: { s1: 'Bob' } },
      { name: 'Bob', key: 'BBB', secrets: { s1: 'Cat' } },
      { name: 'Cat', key: 'CCC', secrets: { s1: 'Ann' } },
    ],
  };
  eq(gameProblems(party, game), []);
  party.guests.push({ name: 'Dan', key: 'DDD', secrets: {} });
  eq(gameProblems(party, game).length > 0, true, 'a new guest with no recipient needs a redraw');
});

test('wizard: open party switching names what goes, removes it, and keeps open through save and revive', async () => {
  const draft = sampleDraft();
  draft.party.games.push({ id: '4', type: 'werewolf', name: 'Werewolf', lock: null, def: { k: 1 } });
  draft.party.games[2].name = 'Secret Agent';
  eq([needsGuestList('agent'), needsGuestList('santa'), needsGuestList('spy'), needsGuestList('werewolf'), needsGuestList('wordle')], [true, true, true, true, false]);
  eq(joinNames(['A', 'B', 'C']), 'A, B and C');
  const loss = openSwitchLoss(draft.party);
  eq([loss.games.map((g) => g.id), loss.guests], [['3', '4'], 3]);
  eq(openSwitchMessage(loss), 'Secret Agent and Werewolf need a guest list and will be removed. Your 3 guests will be removed too.');
  eq(openSwitchMessage({ games: [], guests: 1 }), 'Your 1 guest will be removed.');
  eq(openSwitchMessage({ games: [{ name: 'Santa', type: 'santa' }], guests: 0 }), 'Santa needs a guest list and will be removed.');
  eq(openSwitchMessage({ games: [], guests: 0 }), '');

  const retired = [];
  makeOpen(draft.party, retired);
  eq([draft.party.open, draft.party.guests, draft.party.games.map((g) => g.id), retired], [true, [], ['1', '2'], ['3', '4']]);
  eq(validateStep(draft, 'guests'), []);
  eq(firstInvalidStep(draft), null);

  draft.party.games.push({ id: '5', type: 'santa', name: 'Santa', lock: null, def: {} });
  eq(validateStep(draft, 'games').includes('Santa needs a guest list. Remove it or switch to Guest List.'), true, 'personal games are refused');
  draft.party.games.pop();

  draft.party.guests = [{ name: 'Stray', key: 'SSS', secrets: {} }];
  const clean = cleanParty(draft.party);
  eq([clean.open, clean.guests], [true, []], 'save drops the guest list');
  const host = await (await openParty(await encodeParty(clean, draft.pin))).asHost(draft.pin);
  eq(draftFromParty(host, draft.pin).party.open, true, 'edit keeps open');
  eq(reviveDraft(JSON.parse(JSON.stringify(draft))).party.open, true, 'revive keeps open');

  makeGuestList(draft.party);
  eq('open' in draft.party, false);
  eq('open' in cleanParty(draft.party), false);
});

test('wizard: a custom style is kept only for the custom theme, through save, revive and edit', async () => {
  const style = { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 3, emoji: ['🎂', '🥳'], burst: 2, texture: 7, sound: 3 };
  const draft = sampleDraft();
  draft.party.theme = 14;
  draft.party.style = style;
  eq(validateStep(draft, 'theme'), [], 'theme 14 is valid');
  eq(cleanParty(draft.party).style, style);
  eq(reviveDraft(JSON.parse(JSON.stringify(draft))).party.style, style, 'revive keeps it');
  const host = await (await openParty(await encodeParty(cleanParty(draft.party), draft.pin))).asHost(draft.pin);
  eq(draftFromParty(host, draft.pin).party.style, style, 'edit keeps it');

  eq(reviveDraft({ ...draft, party: { ...draft.party, style: { bg: 'bad' } } }).party.style, undefined, 'revive drops a bad style');
  eq(cleanParty({ ...draft.party, style: { bg: 'bad' } }).style.bg, '1d1b2e', 'save gives a bad style the default');
  draft.party.theme = 2;
  eq('style' in cleanParty(draft.party), false, 'another theme drops it on save');
  eq('style' in reviveDraft(JSON.parse(JSON.stringify(draft))).party, false, 'and on revive');
  draft.party.theme = 15;
  eq(validateStep(draft, 'theme').length, 1, 'past the last theme');
  eq(validateStep(draft, 'setup'), [], 'the theme is not a Party Setup problem');
});

test('wizard: the Photo Booth caption is cleaned on save, and an old photobooth game moves into it on edit', async () => {
  const draft = sampleDraft();
  eq(draft.party.caption, '', 'a new draft has no caption');
  draft.party.caption = '  Merry   Christmas! ';
  eq(cleanParty(draft.party).caption, 'Merry Christmas!');
  eq(cleanParty({ ...draft.party, caption: 'x'.repeat(60) }).caption.length, 40, 'capped');
  const host = await (await openParty(await encodeParty(cleanParty(draft.party), draft.pin))).asHost(draft.pin);
  eq(draftFromParty(host, draft.pin).party.caption, 'Merry Christmas!', 'edit keeps it');
  eq(reviveDraft(JSON.parse(JSON.stringify(draft))).party.caption, draft.party.caption, 'revive keeps it');

  const old = { ...cleanParty(sampleDraft().party), caption: '' };
  old.games.push({ id: '9', type: 'photobooth', name: 'Photo Booth', lock: null, def: { c: 'Old caption' } });
  const edit = draftFromParty(old, '1234');
  eq(edit.party.games.map((g) => g.type), ['wordle', 'trivia', 'agent'], 'the photobooth game is dropped');
  eq(edit.party.caption, 'Old caption', 'its caption moves to the party');
  eq(draftFromParty({ ...old, caption: 'Mine' }, '1234').party.caption, 'Mine', 'a party caption wins');
  eq(reviveDraft({ party: { id: 'abc123', games: old.games } }).party.games.some((g) => g.type === 'photobooth'), false, 'revive drops it too');
});

test('wizard keeps "wait for the party day" through save, edit and revive, only with a date', async () => {
  const party = { id: 'abc123', name: 'Later', theme: 0, date: '2026-12-19', wait: true, caption: '', games: [], guests: [{ name: 'Ann', key: 'ANN', secrets: {} }] };
  eq(cleanParty(party).wait, true, 'save keeps it');
  eq('wait' in cleanParty({ ...party, date: '' }), false, 'save drops it without a date');
  const host = await (await openParty(await encodeParty(cleanParty(party), '1234'))).asHost('1234');
  eq(draftFromParty(host, '1234').party.wait, true, 'edit keeps it');
  eq(reviveDraft({ party, pin: '1234' }).party.wait, true, 'revive keeps it');
});

test('wizard logic: one rule for an unfinished draft', () => {
  const blank = newDraft('abc123');
  eq(hasUnfinishedDraft(null), false);
  eq(hasUnfinishedDraft(blank), false, 'an untouched draft is not worth keeping');
  eq(hasUnfinishedDraft({ ...blank, party: { ...blank.party, name: '  ' } }), false);
  eq(hasUnfinishedDraft({ ...blank, party: { ...blank.party, name: 'Pizza' } }), true);
  eq(hasUnfinishedDraft({ ...blank, party: { ...blank.party, date: '2027-01-01' } }), true);
  eq(hasUnfinishedDraft({ ...blank, party: { ...blank.party, games: [{ id: 'a' }] } }), true);
  eq(hasUnfinishedDraft({ ...blank, party: { ...blank.party, guests: [{ name: 'A' }] } }), true);
  eq(hasUnfinishedDraft({ ...blank, editing: true }), true, 'an edit in progress counts');
});
