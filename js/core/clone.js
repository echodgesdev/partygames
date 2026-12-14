// A deep copy of plain data (JSON-safe objects, arrays, strings, numbers).
// Uses structuredClone; falls back to a JSON round trip if that is missing or refuses the value.
export function clone(value) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // fall through to the JSON copy
    }
  }
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}
