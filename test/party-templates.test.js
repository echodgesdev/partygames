import { test, eq } from './harness.js';
import { encodeParty, partyUrl } from '../js/data/codec.js';
import { THEMES } from '../js/data/theme.js';
import { gameType } from '../js/games/index.js';
import { dealRounds, placesOf } from '../js/games/spy-logic.js';
import { drawNames } from '../js/games/santa-logic.js';
import { usage } from '../js/ui/qr.js';
import { BLANK, TEMPLATES, applyTemplate } from '../js/components/party-templates.js';
import {
  addGuests,
  cleanParty,
  firstInvalidStep,
  newDraft,
  setSecret,
  validateStep,
} from '../js/components/wizard-logic.js';

const BASE = 'https://example.github.io/partygames/';
const NAMES = ['Ann', 'Bob', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal'];
const ORDER = ['birthday', 'holiday', 'gamenight', 'shower', 'wedding'];

function startParty({ open = false } = {}) {
  const party = newDraft('abc123').party;
  party.name = 'Our Party';
  party.date = '2026-12-19';
  if (open) party.open = true;
  else addGuests(party, NAMES);
  return party;
}

test('templates: the five, in order, with a theme found by id', () => {
  eq(TEMPLATES.map((t) => t.id), ORDER);
  for (const t of TEMPLATES) {
    eq(Number.isInteger(t.theme) && t.theme >= 0 && t.theme < THEMES.length, true, `${t.id} theme`);
    eq(t.caption.length > 0 && t.caption.length <= 40, true, `${t.id} caption`);
  }
  eq(TEMPLATES.map((t) => THEMES[t.theme].id), ['confetti', 'lodge', 'arcade', 'garden', 'wedding']);
});

test('templates: every game def passes its module validate', () => {
  for (const t of TEMPLATES) {
    for (const g of t.games) {
      const mod = gameType(g.type);
      eq(Boolean(mod), true, `${t.id}/${g.type} is a game`);
      eq(mod.validate(g.def), [], `${t.id}/${g.name}`);
    }
    eq(new Set(t.games.map((g) => g.name.toLowerCase())).size, t.games.length, `${t.id} names are unique`);
  }
});

test('templates: applied games pass the wizard games step (personal games wait for a deal)', () => {
  for (const t of TEMPLATES) {
    const party = applyTemplate(startParty(), t.id);
    const problems = validateStep({ party, pin: '', editing: false, step: 'games' }, 'games');
    const personal = party.games.filter((g) => gameType(g.type).personal);
    eq(problems.every((p) => personal.some((g) => p.startsWith(`${g.name}:`))), true, `${t.id}: ${problems.join(' | ')}`);
    eq(problems.length > 0, personal.length > 0, `${t.id} problems only for personal games`);
  }
});

test('templates: dealing Secret Santa and Spy lets the party reach Finish', () => {
  for (const id of ['holiday', 'gamenight']) {
    const party = applyTemplate(startParty(), id);
    for (const game of party.games) {
      if (game.type === 'santa') {
        const map = drawNames(NAMES, game.def.x);
        for (const g of party.guests) setSecret(party, game.id, g.key, map[g.name]);
      } else if (game.type === 'spy') {
        const { r, flags } = dealRounds(NAMES.length, placesOf(game.def).length, game.def.r.length, 1);
        game.def = { ...game.def, r };
        party.guests.forEach((g, i) => setSecret(party, game.id, g.key, flags[i]));
      }
    }
    const draft = { party, pin: 'HOST1', editing: false, step: 'finish' };
    eq(firstInvalidStep(draft), null, id);
  }
});

test('templates: each party with 8 guests fits in half of one QR code', async () => {
  for (const t of TEMPLATES) {
    const party = applyTemplate(startParty(), t.id);
    // deal the personal games so the party is the one a host would really print
    for (const game of party.games) {
      if (game.type === 'santa') {
        const map = drawNames(NAMES, []);
        for (const g of party.guests) setSecret(party, game.id, g.key, map[g.name]);
      } else if (game.type === 'spy') {
        const { flags } = dealRounds(NAMES.length, placesOf(game.def).length, game.def.r.length, 1);
        party.guests.forEach((g, i) => setSecret(party, game.id, g.key, flags[i]));
      }
    }
    const code = await encodeParty(cleanParty(party), 'HOST1');
    const used = usage(partyUrl(code, BASE));
    eq(used <= 0.5, true, `${t.id} uses ${Math.round(used * 100)}%`);
  }
});

test('applyTemplate: keeps id, name, date and guests, sets theme and tagline', () => {
  const before = startParty();
  const snapshot = JSON.stringify(before);
  const after = applyTemplate(before, 'wedding');
  eq(JSON.stringify(before), snapshot, 'the old party is untouched');
  eq([after.id, after.name, after.date], ['abc123', 'Our Party', '2026-12-19']);
  eq(after.guests.map((g) => [g.name, g.key]), before.guests.map((g) => [g.name, g.key]));
  eq(THEMES[after.theme].id, 'wedding');
  eq(after.caption, 'Love Is In The Air');
  eq(after.games.map((g) => g.type), ['trivia', 'mixer', 'bingo', 'wordsearch', 'checklist']);
});

test('applyTemplate: unique game ids, a lock code for trivia only, no stale secrets', () => {
  const before = startParty();
  const first = applyTemplate(before, 'holiday');
  const santa = first.games.find((g) => g.type === 'santa');
  setSecret(first, santa.id, first.guests[0].key, 'Bob');
  const again = applyTemplate(first, 'gamenight');
  const ids = again.games.map((g) => g.id);
  eq(new Set(ids).size, ids.length, 'unique ids');
  eq(ids.some((id) => first.games.some((g) => g.id === id)), false, 'new ids differ from the replaced ones');
  eq(again.guests.every((g) => Object.keys(g.secrets).length === 0), true, 'old secrets are gone');
  for (const g of first.games) {
    const mod = gameType(g.type);
    eq(mod.requiresLock ? /^[A-Z2-9]{3}$/.test(g.lock) : g.lock === null, true, `${g.name} lock`);
  }
});

test('applyTemplate: drops a custom style', () => {
  const party = startParty();
  party.theme = 14;
  party.style = { bg: '000000', main: 'ffffff', second: 'ff0000', font: 0, emoji: ['🎉'], burst: 0, texture: 0, sound: 0 };
  const after = applyTemplate(party, 'birthday');
  eq('style' in after, false);
  eq(THEMES[after.theme].id, 'confetti');
});

test('applyTemplate: an open party skips the personal games', () => {
  const open = startParty({ open: true });
  for (const id of ['holiday', 'gamenight']) {
    const after = applyTemplate(open, id);
    eq(after.open, true);
    eq(after.guests, []);
    eq(after.games.some((g) => gameType(g.type).personal), false, id);
    eq(after.games.length > 0, true, id);
    const draft = { party: after, pin: 'HOST1', editing: false, step: 'games' };
    eq(validateStep(draft, 'games'), [], id);
  }
});

test('applyTemplate: blank clears the games and tagline, keeps the rest', () => {
  const full = applyTemplate(startParty(), 'birthday');
  const blank = applyTemplate(full, BLANK);
  eq(blank.games, []);
  eq(blank.caption, '');
  eq([blank.id, blank.name, blank.date], ['abc123', 'Our Party', '2026-12-19']);
  eq(blank.guests.length, NAMES.length);
});
