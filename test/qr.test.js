import { test, eq } from './harness.js';
import qrcode from '../js/vendor/qrcode.js';
import { usage, qrVersion } from '../js/components/qr.js';

const BASE = 'https://example.github.io/party/#/p/';
const DATA_BITS = 2956 * 8;
const alnum = (n) => 'A1-.:+$'.repeat(Math.ceil(n / 7)).slice(0, n);

function modules(segments) {
  const qr = qrcode(0, 'L');
  for (const [data, mode] of segments) qr.addData(data, mode);
  qr.make();
  return qr.getModuleCount();
}

test('usage counts a byte segment plus an alphanumeric segment', () => {
  const bits = (4 + 16 + 8 * BASE.length) + (4 + 13 + 11 * 5 + 6);
  eq(usage(BASE + 'ABCDEFGHIJK'), bits / DATA_BITS);
  eq(usage(BASE + 'ABCDEFGHIJ'), ((4 + 16 + 8 * BASE.length) + (4 + 13 + 11 * 5)) / DATA_BITS);
});

test('usage falls back to one byte segment', () => {
  eq(usage('hello'), (4 + 16 + 40) / DATA_BITS);
  eq(usage(BASE + 'abc'), (4 + 16 + 8 * (BASE.length + 3)) / DATA_BITS);
  eq(usage(BASE), (4 + 16 + 8 * BASE.length) / DATA_BITS);
});

test('usage counts UTF-8 bytes', () => {
  eq(usage('é'), (4 + 16 + 16) / DATA_BITS);
});

test('a 4000 character code fits and a 4400 character one does not', () => {
  const fits = BASE + alnum(4000);
  const over = BASE + alnum(4400);
  eq(usage(fits) <= 1, true);
  eq(usage(over) > 1, true);
  eq(qrVersion(fits) >= 38, true);
  eq(qrVersion(over), null);
});

test('lowercase forces byte mode and costs more', () => {
  const upper = BASE + alnum(600);
  const mixed = BASE + alnum(599) + 'a';
  eq(usage(mixed) > usage(upper) * 1.4, true);
});

test('qrVersion grows with length and matches module count', () => {
  const versions = [10, 200, 800, 2000, 4000].map((n) => qrVersion(BASE + alnum(n)));
  eq(versions.every((v, i) => i === 0 || v > versions[i - 1]), true);
  for (const n of [10, 200, 800]) {
    const url = BASE + alnum(n);
    const count = modules([[BASE, 'Byte'], [alnum(n), 'Alphanumeric']]);
    eq(count, 17 + 4 * qrVersion(url));
  }
});

test('mixed segments pick a lower version than all-byte', () => {
  const code = alnum(1500);
  const mixed = modules([[BASE, 'Byte'], [code, 'Alphanumeric']]);
  const bytes = modules([[BASE + code, 'Byte']]);
  eq(mixed < bytes, true);
  eq((mixed - 17) % 4, 0);
  eq((bytes - 17) % 4, 0);
});

test('known small case: version 1 for a short alphanumeric payload', () => {
  eq(modules([['HELLO WORLD', 'Alphanumeric']]), 21);
  eq(modules([['a', 'Byte']]), 21);
});
