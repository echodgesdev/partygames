import { test, eq } from './harness.js';
import { routes, parseRoute, quickPlayLink, views, wizardMode } from '../js/routes.js';

test('route builders', () => {
  eq(routes.home, '#/');
  eq(routes.newParty, '#/new');
  eq(routes.editParty, '#/edit');
  eq(routes.parties, '#/parties');
  eq(routes.passports, '#/passports');
  eq(routes.quickPlay, '#/play');
  eq(routes.quickPlaySeed('K7QM'), '#/play/K7QM');
  eq(routes.prints, '#/prints');
  eq(routes.printsOf('a1b2c3'), '#/prints/a1b2c3');
  eq(routes.importCode('AB-.:+$9'), '#/p/AB-.:+$9');
  eq(routes.invite('AB9', 'MN4'), '#/p/AB9/MN4');
  eq(routes.party('a1b2c3'), '#/party/a1b2c3');
  eq(routes.game('a1b2c3', 'g1'), '#/party/a1b2c3/game/g1');
  eq(routes.photos('a1b2c3'), '#/party/a1b2c3/photos');
  eq(routes.host('a1b2c3'), '#/party/a1b2c3/host');
  eq(routes.hostGuests('a1b2c3'), '#/party/a1b2c3/host/guests');
  eq(routes.hostKeys('a1b2c3'), '#/party/a1b2c3/host/keys');
  eq(routes.hostQr('a1b2c3'), '#/party/a1b2c3/host/qr');
  eq(routes.tv('a1b2c3'), '#/party/a1b2c3/tv');
});

test('parseRoute round-trips the builders', () => {
  eq(parseRoute(routes.home), { view: views.home, params: {} });
  eq(parseRoute(routes.newParty), { view: views.wizard, params: { mode: wizardMode.new } });
  eq(parseRoute(routes.editParty), { view: views.wizard, params: { mode: wizardMode.edit } });
  eq(parseRoute(routes.quickPlay), { view: views.quickPlay, params: {} });
  eq(parseRoute(routes.quickPlaySeed('K7QM')), { view: views.quickPlay, params: { seed: 'K7QM' } });
  eq(parseRoute('#/play/k7qm'), { view: views.quickPlay, params: { seed: 'K7QM' } });
  eq(parseRoute('#/demo'), { view: views.quickPlay, params: {} }, 'old demo links still open Quick Play');
  eq(parseRoute('#/demo/k7qm'), { view: views.quickPlay, params: { seed: 'K7QM' } });
  eq(parseRoute(routes.prints), { view: views.prints, params: {} });
  eq(parseRoute(routes.printsOf('a1b2c3')), { view: views.prints, params: { id: 'a1b2c3' } });
  eq([parseRoute('#/prints/a1b2c3/x'), parseRoute('#/prints/A-B'), parseRoute('#/prints/')].map((r) => r.view), [null, null, null]);
  eq([parseRoute('#/play/k7-q'), parseRoute('#/play/K7QM/x'), parseRoute('#/play/')].map((r) => r.view), [null, null, null]);
  eq(parseRoute('#/demo/x/'), { view: null, params: {} });
  eq(parseRoute(routes.join), { view: views.join, params: {} });
  eq(parseRoute('#/join/x'), { view: null, params: {} });
  eq(parseRoute(routes.parties), { view: views.parties, params: {} });
  eq(parseRoute('#/parties/x'), { view: null, params: {} });
  eq(parseRoute(routes.passports), { view: views.passports, params: {} });
  eq(parseRoute('#/passports/x'), { view: null, params: {} });
  eq(parseRoute(routes.party('a1')), { view: views.party, params: { id: 'a1' } });
  eq(parseRoute(routes.game('a1', 'g2')), { view: views.game, params: { id: 'a1', gameId: 'g2' } });
  eq(parseRoute(routes.photos('a1')), { view: views.photos, params: { id: 'a1' } });
  eq(parseRoute(routes.host('a1')), { view: views.host, params: { id: 'a1' } });
  eq(parseRoute(routes.hostGuests('a1')), { view: views.hostGuests, params: { id: 'a1' } });
  eq(parseRoute(routes.hostKeys('a1')), { view: views.hostKeys, params: { id: 'a1' } });
  eq(parseRoute(routes.hostQr('a1')), { view: views.hostQr, params: { id: 'a1' } });
  eq(parseRoute(routes.tv('a1')), { view: views.tv, params: { id: 'a1' } });
  eq(parseRoute('#/party/a1/tv/x'), { view: null, params: {} });
});

test('the import code is everything after #/p/, base-41 symbols included', () => {
  const code = '0Z9-A.B:C+D$E/F?G';
  eq(parseRoute(routes.importCode(code)), { view: views.import, params: { code } });
  eq(parseRoute('#/p/'), { view: null, params: {} });
  eq(parseRoute(routes.invite('AB9', 'MN4')), { view: views.import, params: { code: 'AB9/MN4' } });
});

test('an empty hash is home', () => {
  eq(parseRoute(''), { view: views.home, params: {} });
  eq(parseRoute('#'), { view: views.home, params: {} });
  eq(parseRoute('#/'), { view: views.home, params: {} });
});

test('unknown routes are not found', () => {
  const hashes = ['#/nope', '#/new/x', '#/edit/x', '#/party', '#/party/', '#/party/a1/game', '#/party/a1/game/g1/x',
    '#/party/a1/host/nope', '#/party/a1/host/qr/x', '#/party/a1/other', '#/party/a1/photos/', '#/party/a1/photos/x', '#//'];
  for (const hash of hashes) eq(parseRoute(hash), { view: null, params: {} }, hash);
});

test('quickPlayLink finds a Quick Play link', () => {
  eq(quickPlayLink('https://example.com/partygames/#/play/ab12'), '#/play/AB12');
  eq(quickPlayLink('  #/play  '), '#/play');
  eq(quickPlayLink('https://x.test/#/demo/Q7'), '#/play/Q7');
  eq(quickPlayLink('https://x.test/#/p/ABC'), null);
  eq(quickPlayLink('https://x.test/#/play/TOOLONGSEED'), null);
  eq(quickPlayLink('hello'), null);
  eq(quickPlayLink(null), null);
});
