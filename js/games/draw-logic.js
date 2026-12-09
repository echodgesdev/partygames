export const MAX_PRIZE = 60;
export const MAX_NAME = 40;

export function cleanList(list) {
  return (Array.isArray(list) ? list : []).map((t) => String(t).trim()).filter(Boolean);
}

// Returns problem codes; the module turns them into text.
export function problems(def) {
  const prizes = cleanList(def?.p).length;
  const people = cleanList(def?.n).length;
  const out = [];
  if (!prizes) out.push('prizes');
  if (!people) out.push('names');
  if (prizes && people && prizes > people) out.push('tooMany');
  return out;
}

export function winnersFrom(state, nameCount, prizeCount) {
  const out = [];
  const list = Array.isArray(state?.w) ? state.w : [];
  for (const n of list) {
    if (out.length >= prizeCount) break;
    if (Number.isInteger(n) && n >= 0 && n < nameCount && !out.includes(n)) out.push(n);
  }
  return out;
}

export function eligible(nameCount, winners) {
  const out = [];
  for (let i = 0; i < nameCount; i++) if (!winners.includes(i)) out.push(i);
  return out;
}

// rand(n) returns an integer in [0, n). Returns -1 when nobody is left.
export function drawWinner(nameCount, winners, rand) {
  const left = eligible(nameCount, winners);
  return left.length ? left[rand(left.length)] : -1;
}

export function undoLast(winners) {
  return winners.slice(0, -1);
}

export function drawnText(drawn, prizeCount) {
  return drawn ? `${drawn}/${prizeCount}` : '';
}
