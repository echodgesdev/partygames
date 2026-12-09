import { test, eq } from './harness.js';
import { ALPHABET, toBase41, fromBase41 } from '../js/core/base41.js';

function random(n) {
  const bytes = new Uint8Array(n);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

test('base41 alphabet is the fixed QR-alphanumeric set', () => {
  eq(ALPHABET, '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.:+$');
  eq(ALPHABET.length, 41);
});

test('base41 round-trips lengths 0-20', () => {
  for (let n = 0; n <= 20; n++) {
    const bytes = random(n);
    const text = toBase41(bytes);
    eq(text.length, Math.floor(n / 2) * 3 + (n % 2) * 2, `length ${n}`);
    eq([...fromBase41(text)], [...bytes], `bytes ${n}`);
  }
});

test('base41 round-trips random and edge buffers', () => {
  for (let i = 0; i < 50; i++) {
    const bytes = random(1 + Math.floor(Math.random() * 600));
    eq([...fromBase41(toBase41(bytes))], [...bytes]);
  }
  eq(toBase41(Uint8Array.of(0xff, 0xff)), ':$H');
  eq(toBase41(Uint8Array.of(0xff)), '69');
  eq([...fromBase41(':$h')], [0xff, 0xff], 'lowercase');
});

test('base41 rejects bad input', () => {
  eq(fromBase41(':$I'), null, 'value over 65535');
  eq(fromBase41('$$$'), null, 'value over 65535');
  eq(fromBase41('6A'), null, 'single byte over 255');
  eq(fromBase41('0'), null, 'impossible length');
  eq(fromBase41('00/'), null, 'outside alphabet');
  eq(fromBase41('00 '), null, 'space');
  eq([...fromBase41('')], []);
});
