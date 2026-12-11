import { test, eq } from './harness.js';
import { FIRST_YEAR, LAST_YEAR, newPartyId, encodeParty, isCodableDate, openParty, partyUrl, extractCode, inviteKey, inviteUrl } from '../js/data/codec.js';
import { fromBase41 } from '../js/core/base41.js';
import { typicalParty, smallParty } from './fixtures/parties.js';
import { defaultStyle } from '../js/data/custom-theme.js';

const PIN = '4321';
const QR_LIMIT = 4200;

function party() {
  return {
    id: 'c0ffee',
    name: 'Zoë\'s party 🎉',
    theme: 7,
    date: '',
    caption: '',
    games: [
      { id: 'w1', type: 'wordle', name: 'Wörds 🔤', lock: null, def: { w: ['PARTY', 'CAKE'] } },
      { id: 't1', type: 'trivia', name: 'Quiz', lock: 'QZ9', def: { q: [['Qui a gagné? 🏆', ['Moi', 'Toi'], 1, 10]] } },
      { id: 'a1', type: 'agent', name: 'Agents', lock: null, def: { b: 'Shh 🤫' } },
      { id: 's1', type: 'slider', name: 'Locked slider', lock: 'SL1DE', def: { p: [['https://x.test/a.jpg', 3]] } },
    ],
    guests: [
      { name: 'Ann', key: 'A1B', secrets: { a1: 'Steal a spoon 🥄' } },
      { name: 'Bó', key: 'C2D', secrets: {} },
      { name: '李', key: 'E3F', secrets: { a1: 'Say “hello” in 3 languages' } },
    ],
  };
}

async function rejects(promise) {
  try {
    await promise;
  } catch {
    return true;
  }
  return false;
}

test('codec newPartyId is 6 hex chars', () => {
  eq(/^[0-9a-f]{6}$/.test(newPartyId()), true);
});

test('codec round-trips as host', async () => {
  const input = party();
  const code = await encodeParty(input, PIN);
  eq(/^[0-9A-Z\-.:+$]+3$/.test(code), true, 'alphabet and version digit');
  const opened = await openParty(code);
  eq(await opened.asHost(PIN), input);
  eq(await opened.asHost(' 4321 '), input, 'trimmed pin');
});

test('codec public view hides locked defs and guests', async () => {
  const { party: pub } = await openParty(await encodeParty(party(), PIN));
  eq(pub.id, 'c0ffee');
  eq(pub.name, 'Zoë\'s party 🎉');
  eq(pub.theme, 7);
  eq(pub.guests, []);
  eq(pub.games.map((g) => [g.id, g.type, g.name, g.lock]), [
    ['w1', 'wordle', 'Wörds 🔤', null], ['t1', 'trivia', 'Quiz', true], ['a1', 'agent', 'Agents', null], ['s1', 'slider', 'Locked slider', true],
  ]);
  eq(pub.games[0].def, { w: ['PARTY', 'CAKE'] });
  eq(pub.games[1].def, null);
  eq(pub.games[3].def, null);
});

test('codec asGuest returns only that guest; lowercase works', async () => {
  const opened = await openParty(await encodeParty(party(), PIN));
  eq(await opened.asGuest('E3F'), { name: '李', key: 'E3F', secrets: { a1: 'Say “hello” in 3 languages' } });
  eq(await opened.asGuest(' a1b '), { name: 'Ann', key: 'A1B', secrets: { a1: 'Steal a spoon 🥄' } });
  eq(await opened.asGuest('c2d'), { name: 'Bó', key: 'C2D', secrets: {} });
});

test('codec unlockGame returns the def for the right code only', async () => {
  const opened = await openParty(await encodeParty(party(), PIN));
  eq(await opened.unlockGame('t1', 'qz9'), party().games[1].def);
  eq(await opened.unlockGame('s1', 'SL1DE'), party().games[3].def);
  eq(await opened.unlockGame('t1', 'SL1DE'), null, 'other game code');
  eq(await opened.unlockGame('w1', 'QZ9'), null, 'unlocked game');
  eq(await opened.unlockGame('zz', 'QZ9'), null, 'unknown game');
});

test('codec wrong PIN / key / code resolve null', async () => {
  const opened = await openParty(await encodeParty(party(), PIN));
  eq(await opened.asHost('1234'), null);
  eq(await opened.asHost(''), null);
  eq(await opened.asHost(undefined), null);
  eq(await opened.asGuest('ZZZ'), null);
  eq(await opened.asGuest('QZ9'), null, 'a lock code is not a guest key');
  eq(await opened.asGuest(''), null);
  eq(await opened.unlockGame('t1', 'NOPE'), null);
});

test('codec rejects corrupt and truncated codes', async () => {
  const code = await encodeParty(party(), PIN);
  eq(await rejects(openParty('')), true, 'empty');
  eq(await rejects(openParty('hello world')), true, 'junk');
  eq(await rejects(openParty(code.slice(0, -1))), true, 'no version digit');
  eq(await rejects(openParty(code.slice(0, -4) + '1')), true, 'truncated');
  eq(await rejects(openParty(code.slice(0, 40) + '1')), true, 'very truncated');
  eq(await rejects(openParty('2' + code.slice(1))), true, 'other version byte');
  const bytes = fromBase41(code.slice(0, -1));
  // Damage inside the public section's data: either the code is rejected or the host view no longer opens.
  const flip = code.slice(0, 20) + (code[20] === '0' ? '1' : '0') + code.slice(21);
  let damaged = true;
  try {
    const opened = await openParty(flip);
    damaged = JSON.stringify(opened.party) !== JSON.stringify((await openParty(code)).party);
  } catch {
    // rejected
  }
  eq(damaged, true, 'flipped character');
  eq(bytes[0], 3, 'version byte');
  eq(await rejects(openParty(code.slice(0, -1) + '2')), true, 'version digit and byte disagree');
});

test('codec two encodes differ (new salt) and both open', async () => {
  const a = await encodeParty(party(), PIN);
  const b = await encodeParty(party(), PIN);
  eq(a === b, false);
  eq(await (await openParty(a)).asHost(PIN), party());
  eq(await (await openParty(b)).asHost(PIN), party());
});

test('codec empty party', async () => {
  const empty = { id: '000000', name: '', theme: 0, date: '', caption: '', games: [], guests: [] };
  const opened = await openParty(await encodeParty(empty, '0000'));
  eq(opened.party, empty);
  eq(await opened.asHost('0000'), empty);
  eq(await opened.asGuest('ABC'), null);
});

test('codec encode rejects invalid parties', async () => {
  const dupKey = party();
  dupKey.guests[1].key = 'a1b';
  eq(await rejects(encodeParty(dupKey, PIN)), true, 'duplicate guest key');
  const dupGame = party();
  dupGame.games[1].id = 'w1';
  eq(await rejects(encodeParty(dupGame, PIN)), true, 'duplicate game id');
  const noCode = party();
  noCode.games[1].lock = true;
  eq(await rejects(encodeParty(noCode, PIN)), true, 'locked game without code');
  eq(await rejects(encodeParty(party(), '')), true, 'missing PIN');
  eq(await rejects(encodeParty(party())), true, 'missing PIN');
});

test('codec link holds no readable text (compressed or not)', async () => {
  const tiny = { id: 'abcdef', name: 'Zebra Party', theme: 0, date: '', games: [], guests: [{ name: 'Quentin', key: 'QQQ', secrets: {} }] };
  for (const p of [tiny, party()]) {
    const bytes = fromBase41((await encodeParty(p, 'SECRET')).slice(0, -1));
    const text = String.fromCharCode(...bytes);
    for (const word of ['Zebra', 'Quentin', 'SECRET', 'Ann', 'QZ9', 'spoon']) eq(text.includes(word), false, word);
  }
});

test('codec rejects a version 1 code', async () => {
  const code = await encodeParty(party(), PIN);
  eq(await rejects(openParty(code.slice(0, -1) + '1')), true);
});

test('codec extractCode', async () => {
  const code = await encodeParty(party(), PIN);
  eq(extractCode(code), code, 'bare');
  eq(extractCode(`  ${code.toLowerCase()}\n`), code, 'lowercase + whitespace');
  eq(extractCode(partyUrl(code, 'https://me.github.io/party/')), code, 'url');
  eq(extractCode(`https://me.github.io/party/#/p/${code.toLowerCase()}`), code, 'lowercase url');
  eq(extractCode(`https://x.test/#/p/${encodeURIComponent(code)}`), code, 'percent-encoded');
  eq(extractCode('https://me.github.io/party/'), null, 'url without code');
  eq(extractCode('hello'), null, 'junk');
  eq(extractCode(''), null, 'empty');
  eq(extractCode(null), null, 'null');
  eq(extractCode(code.slice(0, -1) + '9'), null, 'unknown version digit');
  eq(extractCode(code + '!'), null, 'bad character');
  eq(partyUrl('ABC1', 'https://x.test/'), 'https://x.test/#/p/ABC1');
});

test('codec typical and small party sizes', async () => {
  const sizes = [];
  for (const [label, make] of [['typical', typicalParty], ['small', smallParty]]) {
    const input = make();
    const code = await encodeParty(input, '2468');
    const opened = await openParty(code);
    eq(await opened.asHost('2468'), input, label);
    const bytes = fromBase41(code.slice(0, -1)).length;
    sizes.push(`${label}: ${input.guests.length} guests, ${input.games.length} games -> ${bytes} bytes, ${code.length} chars (${Math.round(code.length / QR_LIMIT * 100)}% of ~${QR_LIMIT})`);
    eq(code.length < QR_LIMIT, true, `${label} fits`);
  }
  console.log(`codec sizes\n  ${sizes.join('\n  ')}`);
});

test('codec keeps the party date, and old codes open with none', async () => {
  const dated = { ...party(), date: '2026-12-19' };
  const opened = await openParty(await encodeParty(dated, PIN));
  eq(opened.party.date, '2026-12-19', 'public view');
  eq((await opened.asHost(PIN)).date, '2026-12-19', 'host view');
  eq((await openParty(await encodeParty({ ...party(), date: '' }, PIN))).party.date, '', 'no date');
  let threw = false;
  try {
    await encodeParty({ ...party(), date: '19/12/2026' }, PIN);
  } catch {
    threw = true;
  }
  eq(threw, true, 'bad date rejected');
});

test('codec keeps an open party, and old codes open as not open', async () => {
  const open = { ...party(), open: true, guests: [] };
  const opened = await openParty(await encodeParty(open, PIN));
  eq(opened.party.open, true, 'public view');
  eq((await opened.asHost(PIN)).open, true, 'host view');
  const dated = await openParty(await encodeParty({ ...open, date: '2026-12-19' }, PIN));
  eq([dated.party.date, dated.party.open], ['2026-12-19', true], 'open with a date');
  const closed = await openParty(await encodeParty({ ...party(), date: '2026-12-19' }, PIN));
  eq('open' in closed.party, false, 'a guest-list party has no open flag');
  eq('open' in (await closed.asHost(PIN)), false, 'nor in the host view');
});

test('codec keeps "wait for the party day", only with a date', async () => {
  const waits = await openParty(await encodeParty({ ...party(), date: '2026-12-19', wait: true }, PIN));
  eq(waits.party.wait, true, 'public view');
  eq((await waits.asHost(PIN)).wait, true, 'host view');
  eq(waits.party.date, '2026-12-19', 'the date is unchanged');
  const undated = await openParty(await encodeParty({ ...party(), date: '', wait: true }, PIN));
  eq('wait' in undated.party, false, 'no date, nothing to wait for');
  const plain = await openParty(await encodeParty({ ...party(), date: '2026-12-19' }, PIN));
  eq('wait' in plain.party, false, 'off by default');
});

test('codec invite links: extractCode ignores the /KEY suffix, inviteKey reads it', async () => {
  const code = await encodeParty(party(), PIN);
  const url = inviteUrl(code, 'a1b', 'https://me.github.io/party/');
  eq(url, `https://me.github.io/party/#/p/${code}/A1B`);
  eq(extractCode(url), code, 'code from an invite link');
  eq(extractCode(url.toLowerCase()), code, 'lowercase invite link');
  eq(inviteKey(url), 'A1B');
  eq(inviteKey(`${url}/`), 'A1B', 'trailing slash');
  eq(inviteKey(`${code}/a1b`), 'A1B', 'bare code with key');
  eq(inviteKey(partyUrl(code, 'https://me.github.io/party/')), null, 'no key');
  eq(inviteKey(`${code}/A!`), null, 'bad key');
  eq(inviteKey('hello/AAA'), null, 'not a party code');
});

test('codec keeps a custom style, only for the custom theme', async () => {
  const style = { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 1, emoji: ['🎂', '🥳', '🏖️'], burst: 5, texture: 3, sound: 4 };
  const custom = { ...party(), theme: 14, style };
  const opened = await openParty(await encodeParty(custom, PIN));
  eq([opened.party.theme, opened.party.style], [14, style], 'public view');
  eq((await opened.asHost(PIN)).style, style, 'host view');
  eq([opened.party.date, 'open' in opened.party], ['', false], 'placeholders for date and open read as none');
  const both = await openParty(await encodeParty({ ...custom, date: '2026-12-19', open: true, guests: [] }, PIN));
  eq([both.party.date, both.party.open, both.party.style], ['2026-12-19', true, style], 'with a date and open');
  const other = await openParty(await encodeParty({ ...party(), theme: 3, style }, PIN));
  eq('style' in other.party, false, 'other themes drop the style');
});

test('codec: a custom party with a missing or bad style opens with the default', async () => {
  const missing = await openParty(await encodeParty({ ...party(), theme: 14 }, PIN));
  eq(missing.party.style, defaultStyle(), 'no style given');
  const bad = await openParty(await encodeParty({ ...party(), theme: 14, style: { bg: 'nope' } }, PIN));
  eq(bad.party.style, defaultStyle(), 'bad style given');
  const old = await openParty(await encodeParty({ ...party(), theme: 14, date: '2026-12-19' }, PIN));
  eq(old.party.style.bg, defaultStyle().bg);
});

test('codec: a custom style costs little QR space', async () => {
  const style = { bg: '1d1b2e', main: 'ff5c93', second: 'ffc857', font: 2, emoji: ['🎉', '✨', '🎈'], burst: 14, texture: 0, sound: 0 };
  const plain = typicalParty();
  const custom = { ...plain, theme: 14, style };
  const size = async (p) => fromBase41((await encodeParty(p, '2468')).slice(0, -1)).length;
  const [a, b] = [await size(plain), await size(custom)];
  console.log(`codec custom style: +${b - a} bytes on the typical party (${a} -> ${b})`);
  eq(b - a < 60, true, 'under 60 bytes');
  eq((await (await openParty(await encodeParty(custom, '2468'))).asHost('2468')).style, style);
});

test('codec keeps the Photo Booth caption, costs nothing when empty, and old codes open with none', async () => {
  const captioned = { ...party(), caption: 'Merry Christmas!' };
  const opened = await openParty(await encodeParty(captioned, PIN));
  eq(opened.party.caption, 'Merry Christmas!', 'public view');
  eq(await opened.asHost(PIN), captioned, 'host view round-trips');
  const plain = await openParty(await encodeParty(party(), PIN));
  eq([plain.party.caption, plain.party.date, 'open' in plain.party, 'style' in plain.party], ['', '', false, false], 'no caption, and the placeholders read as none');
  const all = { ...party(), theme: 14, style: { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 1, emoji: ['🎂'], burst: 0, texture: 9, sound: 1 }, date: '2026-12-19', open: true, guests: [], caption: 'Cheers' };
  const full = await (await openParty(await encodeParty(all, PIN))).asHost(PIN);
  eq([full.date, full.open, full.style, full.caption], [all.date, true, all.style, 'Cheers'], 'with a date, open and a style');
  const dated = await openParty(await encodeParty({ ...party(), date: '2026-12-19', caption: 'Hi' }, PIN));
  eq([dated.party.date, dated.party.caption, 'open' in dated.party], ['2026-12-19', 'Hi', false], 'with a date only');
  const size = async (p) => fromBase41((await encodeParty(p, '2468')).slice(0, -1)).length;
  const base = typicalParty();
  eq(await size({ ...base, caption: '' }), await size(base), '0 bytes when empty');
  const [a, b] = [await size(base), await size({ ...base, caption: 'Merry Christmas!' })];
  console.log(`codec caption: +${b - a} bytes for a 16-character caption on the typical party (${a} -> ${b})`);
  eq(b - a < 30, true, 'a caption costs little');
});

// Made by the version 2 codec (before the settings bits); printed QR codes in the wild look like these.
const V2_PLAIN = '0GHR972JYHJH:8+OWP52SREDAU3BNU52$-17.GRFE1.UX7AJ1TEKMNG8CAC.H.DKK3ZVPRQQKG$I+2TWCLL9WN:V9YC.NRA9L5G5059H2TV3NDPVY6899M9T0P2';
const V2_FULL = '0GHR97GIVJL6N$G3480PSHTVGEIZ:+74-M34N:0PP2C4H7J+4A:SL.:97QWDKOU948:CYPLI1IQD+3P+B6KBR4RABTD5IBQ2OQ6JAQ47.6-UX-5UTR-0774+RXUUAP432D:0WY1PS4MKSHFHC0VD4QZGONIT.+1ZPCOXFF.P5F4TTX5P+Q8F5X2E+YAT+2';

test('codec: version 2 codes still open', async () => {
  const plain = await (await openParty(V2_PLAIN)).asHost('OLD1');
  eq([plain.id, plain.name, plain.theme, plain.date, 'open' in plain, 'style' in plain, plain.caption], ['a1b2c3', 'Old Party', 4, '', false, false, ''], 'theme only');
  eq([plain.games[0].def, plain.guests[0].key], [{ i: ['Sock'] }, 'AAA']);
  const full = await (await openParty(V2_FULL)).asHost('OLD1');
  eq([full.theme, full.date, full.open, full.caption], [14, '2026-12-19', true, 'Cheers'], 'date, open, caption');
  eq(full.style, { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 1, emoji: ['🎂'], burst: 0, texture: 0, sound: 0 }, 'style, with the own-emoji explosion');
  eq(extractCode(V2_PLAIN), V2_PLAIN);
});

test('codec: theme, open, font, transition, date, texture and sound ride in one settings number', async () => {
  const style = { bg: 'fff3e0', main: 'e65100', second: '6a1b9a', font: 4, emoji: ['🎂'], burst: 31, texture: 31, sound: 7 };
  for (const date of ['2020-01-01', '2026-02-28', '2028-02-29', `${LAST_YEAR}-12-31`]) {
    const p = { ...party(), theme: 14, open: true, guests: [], date, style };
    const back = await (await openParty(await encodeParty(p, PIN))).asHost(PIN);
    eq([back.theme, back.open, back.date, back.style], [14, true, date, style], date);
  }
  for (const theme of [0, 13]) eq((await openParty(await encodeParty({ ...party(), theme }, PIN))).party.theme, theme, `theme ${theme}`);
  eq([isCodableDate('2019-12-31'), isCodableDate(`${LAST_YEAR + 1}-12-31`), isCodableDate('2026-02-30'), isCodableDate('2026-12-19')], [false, false, false, true], 'codable dates');
  eq(FIRST_YEAR, 2020);
  eq(await rejects(encodeParty({ ...party(), date: '2019-06-01' }, PIN)), true, 'a date before 2020 is refused');
  const size = async (p) => fromBase41((await encodeParty(p, '2468')).slice(0, -1)).length;
  const base = typicalParty();
  const [a, b] = [await size({ ...base, date: '' }), await size({ ...base, date: '2026-12-19' })];
  console.log(`codec settings: a date adds ${b - a} bytes on the typical party (${a} -> ${b})`);
  eq(b - a <= 3, true, 'a date costs at most 3 bytes');
});
