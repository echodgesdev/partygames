import { report, test } from './harness.js';

// Browser runner (open /test/). node test/run-node.mjs finds test files by itself; list them here too.
const files = [
  './base41.test.js',
  './codec.test.js',
  './compress.test.js',
  './games.test.js',
  './qr.test.js',
  './routes.test.js',
  './runner.test.js',
  './session.test.js',
  './store.test.js',
  './sw.test.js',
  './theme.test.js',
  './wizard-logic.test.js',
  './games/checklist.test.js',
  './games/elephant.test.js',
  './games/hunt.test.js',
  './games/slider.test.js',
  './games/trivia.test.js',
  './games/wordle.test.js',
];

for (const file of files) {
  try {
    await import(file);
  } catch (err) {
    test(`load ${file}`, () => { throw err; });
  }
}

report(document.getElementById('out'));
