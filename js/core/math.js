export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function mod(n, m) {
  return ((n % m) + m) % m;
}

export function randomInt(max) {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] % max;
}

// One random element of a list or string (crypto random, not seeded).
export function randomItem(list) {
  return list[randomInt(list.length)];
}

// A random string of `length` characters from `alphabet` (crypto random, not seeded).
export function randomCode(length, alphabet) {
  let s = '';
  for (let i = 0; i < length; i++) s += randomItem(alphabet);
  return s;
}

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Seeded randomness: the same text gives the same sequence on every phone. Never change these:
// stored parties depend on them drawing the same way forever.
export function hashSeed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// `one` for exactly 1, otherwise `many` (default: one + 's'): plural(2, 'game') is 'games'.
export function plural(n, one, many = `${one}s`) {
  return n === 1 ? one : many;
}
