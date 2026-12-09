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

export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
