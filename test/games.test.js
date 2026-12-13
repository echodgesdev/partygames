import { test, eq } from './harness.js';
import { CATEGORIES, GAME_TYPES, boothCaption, boothGame, categoryOf, gameType, guardGame, isListed } from '../js/games/index.js';
import { BOOTH_ID } from '../js/data/session.js';

const TYPES = ['wordle', 'crossword', 'wordsearch', 'slider', 'trivia', 'charades', 'headbands', 'spy', 'werewolf', 'scatter', 'hunt', 'mixer', 'wyr', 'bingo', 'agent', 'santa', 'photobooth', 'wheel', 'elephant', 'draw', 'checklist'];
const METHODS = ['blank', 'validate', 'editor', 'play', 'answerKey', 'summary'];

test('registry lists every game type in order', () => {
  eq(GAME_TYPES.map((g) => g.type), TYPES);
  for (const type of TYPES) eq(gameType(type)?.type, type);
  eq(gameType('nope'), null);
});

test('every game module meets the contract', () => {
  for (const g of GAME_TYPES) {
    eq(typeof g.label === 'string' && g.label.length > 0, true, `${g.type} label`);
    eq(typeof g.icon === 'string' && g.icon.length > 0, true, `${g.type} icon`);
    for (const m of METHODS) eq(typeof g[m], 'function', `${g.type}.${m}`);
  }
  eq(gameType('trivia').requiresLock, true);
});

test('blank defs are JSON-safe and validate returns a list of strings', () => {
  for (const g of GAME_TYPES) {
    const def = g.blank();
    eq(JSON.parse(JSON.stringify(def)), def, `${g.type} blank is JSON-safe`);
    eq(g.blank() !== def, true, `${g.type} blank returns a new object`);
    const problems = g.validate(def);
    eq(Array.isArray(problems) && problems.every((t) => typeof t === 'string'), true, `${g.type} validate`);
    eq(typeof g.summary(def, null), 'string', `${g.type} summary with no state`);
    if (g.done !== undefined) {
      eq(typeof g.done, 'function', `${g.type}.done is a function`);
      eq(typeof g.done(def, null), 'boolean', `${g.type}.done returns a boolean with no state`);
    }
  }
});

test('every game type the host can add is in exactly one category, in display order; the built-in Photo Booth in none', () => {
  eq(CATEGORIES.flatMap((c) => c.types), TYPES.filter((type) => type !== 'photobooth'));
  for (const type of TYPES.filter((t) => t !== 'photobooth')) eq(typeof categoryOf(type)?.label, 'string', type);
  eq(categoryOf('photobooth'), null);
  eq(categoryOf('nope'), null);
});

test('every party has a built-in Photo Booth; an old photobooth game is hidden and lends its caption', () => {
  eq(boothGame({ games: [] }), { id: BOOTH_ID, type: 'photobooth', name: 'Photo Booth', lock: null, def: {} });
  eq(boothGame({ caption: ' Cheers ', games: [] }).def, { c: 'Cheers' });
  eq(/^[a-z0-9]+$/.test(BOOTH_ID), false, 'never a wizard game id');
  const old = { id: 'pb', type: 'photobooth', name: 'Photo Booth', lock: null, def: { c: 'Merry Christmas!' } };
  const hunt = { id: 'h', type: 'hunt', name: 'Hunt', lock: null, def: { i: ['Sock'] } };
  eq([isListed(old), isListed(hunt)], [false, true]);
  eq(boothCaption({ caption: '', games: [hunt, old] }), 'Merry Christmas!', 'the old game lends its caption');
  eq(boothCaption({ caption: 'Ours', games: [old] }), 'Ours', 'the party caption wins');
  eq(boothCaption({ games: [{ ...old, def: null }] }), '', 'a locked old booth has no caption to lend');
});

function brokenGame(extra = {}) {
  const fail = () => {
    throw new Error('bad saved state');
  };
  return { type: 'broken', label: 'Broken', icon: '💥', blank: () => ({}), validate: () => [], editor: fail, play: fail, summary: fail, done: fail, progress: fail, answerKey: fail, ...extra };
}

async function quietly(fn) {
  const log = console.error;
  const seen = [];
  console.error = (...args) => seen.push(args);
  try {
    await fn();
  } finally {
    console.error = log;
  }
  return seen;
}

test('a game that throws falls back: no badge, not done, no progress, no answer key', async () => {
  const safe = guardGame(brokenGame());
  const seen = await quietly(() => {
    eq(safe.summary({}, { x: 1 }), '');
    eq(safe.done({}, { x: 1 }), false);
    eq(safe.progress({}, { x: 1 }), 0);
    eq(safe.answerKey({}, {}), null);
  });
  eq(seen.length, 4, 'each failure is logged');
  eq([safe.type, safe.label, safe.icon, safe.validate({}), safe.blank()], ['broken', 'Broken', '💥', [], {}], 'the rest is kept');
  let threw = false;
  try {
    safe.editor({}, () => {}, {});
  } catch {
    threw = true;
  }
  eq(threw, true, 'editor errors are not swallowed (the wizard needs them)');
});

test('a guarded game keeps optional methods off when the module has none', () => {
  const { done, progress, answerKey, ...plain } = brokenGame();
  const safe = guardGame(plain);
  eq([safe.done, safe.progress, safe.answerKey], [undefined, undefined, undefined]);
  for (const type of ['agent', 'wheel', 'draw']) eq(gameType(type).progress, undefined, `${type} still has no ring`);
  eq(typeof gameType('hunt').progress, 'function');
});

test('a guarded game passes results through and swallows a cleanup that throws', async () => {
  const safe = guardGame(brokenGame({ summary: () => '3/5', play: () => () => { throw new Error('cleanup'); } }));
  eq(safe.summary({}, null), '3/5');
  const stop = safe.play(null, {});
  const seen = await quietly(() => stop());
  eq(seen.length, 1, 'the cleanup failure is logged');
});

test('a game whose play throws shows a message and a link back to the games', async () => {
  if (!globalThis.document) return;
  const root = document.createElement('div');
  const safe = guardGame(brokenGame());
  let stop;
  await quietly(() => {
    stop = safe.play(root, {}, { back: '#/party/abc123' });
  });
  eq(root.textContent.includes('This game could not open.'), true, 'the message');
  eq(root.querySelector('a.btn')?.getAttribute('href'), '#/party/abc123', 'the link back');
  eq(typeof stop, 'function', 'a cleanup');
  stop();
  const bare = document.createElement('div');
  await quietly(() => safe.play(bare, {}));
  eq(bare.querySelector('a'), null, 'no link when the lobby is not known');
});
