import { report, test } from './harness.js';

const PREFIX = 'party.';

// The tests wipe party.* storage. Set this origin's real parties aside first and put them back after,
// so running /test/ on the dev server never loses a party you made there.
function partyEntries() {
  const entries = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith(PREFIX)) entries.push([key, localStorage.getItem(key)]);
  }
  return entries;
}

function clearParties() {
  for (const [key] of partyEntries()) localStorage.removeItem(key);
}

const kept = partyEntries();
clearParties();

// Browser runner (open /test/). node test/run-node.mjs finds test files by itself; list them here too.
const files = [
  './backup.test.js',
  './base41.test.js',
  './codec.test.js',
  './compress.test.js',
  './games.test.js',
  './juice.test.js',
  './qr.test.js',
  './routes.test.js',
  './runner.test.js',
  './screens.test.js',
  './session.test.js',
  './store.test.js',
  './sw.test.js',
  './theme.test.js',
  './wizard-logic.test.js',
  './games/bingo.test.js',
  './games/charades.test.js',
  './games/checklist.test.js',
  './games/crossword.test.js',
  './games/draw.test.js',
  './games/elephant.test.js',
  './games/headbands.test.js',
  './games/hunt.test.js',
  './games/mixer.test.js',
  './games/photobooth.test.js',
  './games/santa.test.js',
  './games/scatter.test.js',
  './games/slider.test.js',
  './games/spy.test.js',
  './games/trivia.test.js',
  './games/werewolf.test.js',
  './games/wheel.test.js',
  './games/wordle.test.js',
  './games/wordsearch.test.js',
  './games/wyr.test.js',
];

for (const file of files) {
  try {
    await import(file);
  } catch (err) {
    test(`load ${file}`, () => { throw err; });
  }
}

try {
  await report(document.getElementById('out'));
} finally {
  clearParties();
  for (const [key, value] of kept) localStorage.setItem(key, value);
}
