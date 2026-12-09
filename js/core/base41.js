// Base-41 text form: every character is in the QR alphanumeric set and legal in a URL fragment.
// Each 2 bytes (big-endian) -> 3 chars, most significant first; a trailing single byte -> 2 chars.

export const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.:+$';

const BASE = 41;
const VALUES = new Map([...ALPHABET].map((c, i) => [c, i]));

export function toBase41(bytes) {
  let out = '';
  let i = 0;
  for (; i + 1 < bytes.length; i += 2) {
    const v = (bytes[i] << 8) | bytes[i + 1];
    out += ALPHABET[Math.floor(v / (BASE * BASE))] + ALPHABET[Math.floor(v / BASE) % BASE] + ALPHABET[v % BASE];
  }
  if (i < bytes.length) out += ALPHABET[Math.floor(bytes[i] / BASE)] + ALPHABET[bytes[i] % BASE];
  return out;
}

// Returns null for characters outside the alphabet, impossible values or an impossible length.
export function fromBase41(text) {
  const s = String(text).toUpperCase();
  if (s.length % 3 === 1) return null;
  const digits = [];
  for (const c of s) {
    const d = VALUES.get(c);
    if (d === undefined) return null;
    digits.push(d);
  }
  const out = new Uint8Array(Math.floor(s.length / 3) * 2 + (s.length % 3 ? 1 : 0));
  let o = 0;
  let i = 0;
  for (; i + 2 < digits.length; i += 3) {
    const v = digits[i] * BASE * BASE + digits[i + 1] * BASE + digits[i + 2];
    if (v > 0xffff) return null;
    out[o++] = v >> 8;
    out[o++] = v & 0xff;
  }
  if (i < digits.length) {
    const v = digits[i] * BASE + digits[i + 1];
    if (v > 0xff) return null;
    out[o] = v;
  }
  return out;
}
