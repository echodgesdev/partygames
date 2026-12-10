export function checkedFrom(state, count) {
  const list = Array.isArray(state?.c) ? state.c : [];
  const valid = list.filter((n) => Number.isInteger(n) && n >= 0 && n < count);
  return [...new Set(valid)].sort((x, y) => x - y);
}

export function toggleChecked(checked, index) {
  const has = checked.includes(index);
  const next = has ? checked.filter((n) => n !== index) : [...checked, index];
  return next.sort((x, y) => x - y);
}

export function progressText(state, count) {
  const found = checkedFrom(state, count).length;
  return found ? `${found}/${count}` : '';
}

export function allChecked(state, count) {
  return count > 0 && checkedFrom(state, count).length === count;
}

// Items ticked out of all items; 1 exactly when allChecked.
export function progress(state, count) {
  return count > 0 ? checkedFrom(state, count).length / count : 0;
}
