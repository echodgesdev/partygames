export const PREFIX = 'party.';

function storage(session) {
  try {
    return session ? globalThis.sessionStorage : globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readPref(name, fallback = null, { session = false } = {}) {
  try {
    const raw = storage(session)?.getItem(PREFIX + name);
    return raw === null || raw === undefined ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

// How many characters a pref takes in storage (0 when it is not there): the browser's quota counts characters.
export function prefSize(name, { session = false } = {}) {
  try {
    return storage(session)?.getItem(PREFIX + name)?.length ?? 0;
  } catch {
    return 0;
  }
}

export function writePref(name, value, { session = false } = {}) {
  try {
    storage(session)?.setItem(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removePref(name, { session = false } = {}) {
  try {
    storage(session)?.removeItem(PREFIX + name);
  } catch {
    // not persisted in private mode
  }
}

export function listPrefs(start = '', { session = false } = {}) {
  const names = [];
  try {
    const store = storage(session);
    for (let i = 0; i < (store?.length ?? 0); i++) {
      const key = store.key(i);
      if (key?.startsWith(PREFIX + start)) names.push(key.slice(PREFIX.length));
    }
  } catch {
    // storage unavailable
  }
  return names;
}
