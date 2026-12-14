export const views = Object.freeze({
  home: 'home',
  wizard: 'wizard',
  import: 'import',
  join: 'join',
  parties: 'parties',
  passports: 'passports',
  prints: 'prints',
  quickPlay: 'demo',
  party: 'party',
  game: 'game',
  photos: 'photos',
  host: 'host',
  hostGuests: 'host-guests',
  hostKeys: 'host-keys',
  hostQr: 'host-qr',
  tv: 'tv',
});

export const wizardMode = Object.freeze({
  new: 'new',
  edit: 'edit',
});

const HOST_PAGES = Object.freeze({
  guests: views.hostGuests,
  keys: views.hostKeys,
  qr: views.hostQr,
});

const IMPORT_PREFIX = '#/p/';

export const routes = Object.freeze({
  home: '#/',
  newParty: '#/new',
  editParty: '#/edit',
  join: '#/join',
  parties: '#/parties',
  passports: '#/passports',
  prints: '#/prints',
  printsOf: (id) => `#/prints/${id}`,
  quickPlay: '#/play',
  quickPlaySeed: (seed) => `#/play/${seed}`,
  importCode: (code) => `${IMPORT_PREFIX}${code}`,
  invite: (code, key) => `${IMPORT_PREFIX}${code}/${key}`,
  party: (id) => `#/party/${id}`,
  game: (id, gameId) => `#/party/${id}/game/${gameId}`,
  photos: (id) => `#/party/${id}/photos`,
  host: (id) => `#/party/${id}/host`,
  hostGuests: (id) => `#/party/${id}/host/guests`,
  hostKeys: (id) => `#/party/${id}/host/keys`,
  hostQr: (id) => `#/party/${id}/host/qr`,
  tv: (id) => `#/party/${id}/tv`,
});

const HOME = Object.freeze({ view: views.home, params: {} });
const NOT_FOUND = Object.freeze({ view: null, params: {} });

const QUICK_PLAY = 'play';

export function parseRoute(hash) {
  const text = hash || '#/';
  if (text.startsWith(IMPORT_PREFIX)) {
    const code = text.slice(IMPORT_PREFIX.length);
    return code ? { view: views.import, params: { code } } : NOT_FOUND;
  }
  const parts = text.replace(/^#\/?/, '').split('/');
  const [first = '', id = '', section = '', sub = '', ...rest] = parts;
  if (!first) return parts.length === 1 ? HOME : NOT_FOUND;
  if (first === views.join) return id ? NOT_FOUND : { view: views.join, params: {} };
  if (first === views.parties) return id ? NOT_FOUND : { view: views.parties, params: {} };
  if (first === views.passports) return id ? NOT_FOUND : { view: views.passports, params: {} };
  if (first === views.prints) {
    if (!id) return parts.length === 1 ? { view: views.prints, params: {} } : NOT_FOUND;
    return parts.length === 2 && /^[a-z0-9]{1,12}$/.test(id) ? { view: views.prints, params: { id } } : NOT_FOUND;
  }
  // Quick Play lives at #/play; #/demo links from before still open it.
  if (first === QUICK_PLAY || first === views.quickPlay) {
    if (!id) return parts.length === 1 ? { view: views.quickPlay, params: {} } : NOT_FOUND;
    return parts.length === 2 && /^[A-Za-z0-9]{1,8}$/.test(id) ? { view: views.quickPlay, params: { seed: id.toUpperCase() } } : NOT_FOUND;
  }
  if (first === wizardMode.new || first === wizardMode.edit) {
    return id ? NOT_FOUND : { view: views.wizard, params: { mode: first } };
  }
  if (first !== 'party' || !id || rest.length) return NOT_FOUND;
  if (!section) return { view: views.party, params: { id } };
  if (section === 'game') return sub && parts.length === 4 ? { view: views.game, params: { id, gameId: sub } } : NOT_FOUND;
  if (section === views.photos) return parts.length === 3 ? { view: views.photos, params: { id } } : NOT_FOUND;
  if (section === views.tv) return parts.length === 3 ? { view: views.tv, params: { id } } : NOT_FOUND;
  if (section !== 'host') return NOT_FOUND;
  if (!sub) return parts.length === 3 ? { view: views.host, params: { id } } : NOT_FOUND;
  return HOST_PAGES[sub] ? { view: HOST_PAGES[sub], params: { id } } : NOT_FOUND;
}

// The Quick Play hash in a scanned or pasted link ('https://…/#/play/AB12' -> '#/play/AB12'), or null when it is not one.
export function quickPlayLink(text) {
  const value = String(text ?? '').trim();
  const at = value.indexOf('#/');
  if (at < 0) return null;
  const route = parseRoute(value.slice(at));
  if (route.view !== views.quickPlay) return null;
  return route.params.seed ? routes.quickPlaySeed(route.params.seed) : routes.quickPlay;
}
