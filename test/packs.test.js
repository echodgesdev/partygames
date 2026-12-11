import { test, eq } from './harness.js';
import { PACKS, PACK_GAMES, drawPack, entryProblems, loadPack, packCount, packInfo, packWords } from '../js/data/packs.js';

const PACK = {
  id: 99,
  cats: ['Pets', 'Farm'],
  words: [
    ['Cat', 0, 'chsx', 'Purring pet'],
    ['Dog', 0, 'chsx', 'Barking pet'],
    ['Horse', 1, 'chwsx', 'Animal you ride'],
    ['Golden retriever', 0, 'ch'],
    ['Goat', 1, 'chws'],
    ['Sheep', 1, 'chws'],
  ],
};

test('packs: entryProblems checks each game rule', () => {
  eq(entryProblems(['Horse', 0, 'chwsx', 'Animal you ride']), []);
  eq(entryProblems(['Golden retriever', 0, 'w']), ['does not suit game "w"'], 'wordle needs one word of 4-7 letters');
  eq(entryProblems(['Ox', 0, 's']), ['does not suit game "s"'], 'word search needs 3+ letters');
  eq(entryProblems(['Horse', 0, 'x']), ['does not suit game "x"'], 'crossword needs a clue');
  eq(entryProblems(['Horse', 0, 'x', 'A horse, of course']), ['does not suit game "x"'], 'the clue may not give the answer away');
  eq(entryProblems(['Horse', 0, '']), ['suits no game']);
  eq(entryProblems(['Horse', 0, 'q']), ['unknown game letter "q"']);
  eq(entryProblems([' Horse', 0, 'c']).length, 1, 'spaces around the word');
});

test('packs: packWords picks the words that suit a game, from the size the party saw', () => {
  eq(packWords(PACK, 'wordle').map((e) => e.word), ['Horse', 'Goat', 'Sheep']);
  eq(packWords(PACK, 'crossword').map((e) => [e.word, e.clue]), [['Cat', 'Purring pet'], ['Dog', 'Barking pet'], ['Horse', 'Animal you ride']]);
  eq(packWords(PACK, 'wordle', 4).map((e) => e.word), ['Horse'], 'words added after the party was made are left out');
  eq(packWords(PACK, 'charades')[3], { word: 'Golden retriever', clue: '', cat: 'Pets' });
  eq(packWords(PACK, 'trivia'), [], 'not a pack game');
  eq(packWords(null, 'wordle'), []);
  eq(Object.keys(PACK_GAMES), ['charades', 'headbands', 'wordle', 'wordsearch', 'crossword']);
});

test('packs: drawPack is the same on every phone for a seed, and differs between games', () => {
  const a = drawPack(PACK, 'charades', { count: 4, size: 6, seed: 'g1' }).map((e) => e.word);
  eq(drawPack(PACK, 'charades', { count: 4, size: 6, seed: 'g1' }).map((e) => e.word), a, 'same seed, same words');
  eq(a.length, 4);
  eq(new Set(a).size, 4, 'no repeats');
  const seeds = new Set(['g1', 'g2', 'g3', 'g4', 'g5'].map((seed) => drawPack(PACK, 'charades', { count: 6, size: 6, seed }).map((e) => e.word).join()));
  eq(seeds.size > 1, true, 'other games shuffle differently');
  eq(drawPack(PACK, 'wordle', { count: 10, size: 6, seed: 'g1' }).length, 3, 'never more than the pack has');
  eq(drawPack(PACK, 'wordsearch', { count: 9, size: 6, seed: 'g1', fits: (w) => w.length <= 4 }).map((e) => e.word).sort(), ['Cat', 'Dog', 'Goat'], 'fits narrows to a grid');
  // Frozen: changing the seeded shuffle would change every saved party's words.
  eq(drawPack(PACK, 'charades', { count: 6, size: 6, seed: 'frozen' }).map((e) => e.word).join(','), FROZEN);
});
const FROZEN = 'Goat,Sheep,Horse,Golden retriever,Dog,Cat';

test('packs: every built-in pack loads, passes its rules and matches the index', async () => {
  const ids = new Set();
  for (const info of PACKS) {
    eq(ids.has(info.id), false, `pack id ${info.id} is unique`);
    ids.add(info.id);
    eq(packInfo(info.id), info);
    const pack = await loadPack(info.id);
    eq(pack?.id, info.id, `${info.slug} loads`);
    eq(pack.words.length, info.size, `${info.slug} size`);
    const bad = pack.words.map((w) => [w[0], entryProblems(w)]).filter(([, p]) => p.length);
    eq(bad, [], `${info.slug} entries`);
    for (const [type, letter] of Object.entries(PACK_GAMES)) {
      eq(packWords(pack, type).length, info.counts[letter], `${info.slug} ${type} count`);
      eq(packCount(info.id, type), info.counts[letter]);
    }
  }
  eq(await loadPack(12345), null, 'an unknown pack');
});

test('packs: playDef mixes own words with the drawn pack words, the same every time', async () => {
  const { playDef, preloadPacks, packRef, packTotal } = await import('../js/data/packs.js');
  eq(packRef({ k: [1, 10, 500] }), { id: 1, count: 10, size: 500 });
  eq(packRef({ k: [12345, 10, 500] }), null, 'unknown pack');
  eq(packRef({ k: [1, 0, 500] }), null, 'none drawn');
  eq(packRef({ w: ['x'] }), null, 'no pack');
  eq(packTotal({ k: [1, 10, 500] }, 'wordle'), 10);
  eq(packTotal({ k: [1, 100000, 500] }, 'wordle'), packCount(1, 'wordle'), 'never more than the pack has');
  const def = { w: ['Dog', 'Our own word'], k: [1, 5, 500] };
  const unknown = { w: ['Dog'], k: [12345, 5, 500] };
  eq(playDef('charades', unknown, 'g1'), unknown, 'a pack that is not loaded: the def as is');
  await preloadPacks([{ type: 'charades', def }]);
  const a = playDef('charades', def, 'g1');
  eq(a.w.slice(0, 2), ['Dog', 'Our own word'], 'own words first');
  eq(a.w.length, 7, 'plus 5 pack words');
  eq(a.w.filter((w) => w.toUpperCase() === 'DOG').length, 1, 'no repeat of an own word');
  eq(playDef('charades', def, 'g1'), a, 'same game, same words');
  eq(def.w.length, 2, 'the stored def is untouched');
  const grid = playDef('wordsearch', { w: [], n: 8, k: [1, 30, 500] }, 'g2');
  eq(grid.w.every((w) => /^[A-Z]{3,8}$/.test(w)), true, 'word search words fit the grid, uppercase');
  const cross = playDef('crossword', { w: [], k: [1, 6, 500] }, 'g3');
  eq(cross.w.length, 6);
  eq(cross.w.every(([answer, clue]) => /^[A-Z]+$/.test(answer) && clue.length > 0), true, 'answers with clues');
  eq(playDef('hunt', { i: ['a'], k: [1, 5, 500] }, 'g4'), { i: ['a'], k: [1, 5, 500] }, 'not a pack game');
});
