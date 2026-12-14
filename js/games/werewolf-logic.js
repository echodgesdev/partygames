import { randomInt } from '../core/math.js';

export const WOLF = 'W';
export const VILLAGER = 'V';
export const EXTRAS = 'SDHM';
export const LETTERS = 'WVSDHM';
export const MAX_GAMES = 10;
export const MAX_WOLVES = 3;
export const MIN_PLAYERS = 4;
export const GOOD_PLAYERS = 5;

// team: 'W' werewolves, 'V' village. night: what the role does when the narrator calls it ('' = sleeps all night).
export const ROLES = Object.freeze({
  W: { name: 'Werewolf', emoji: '🐺', team: WOLF, power: 'Each night, catch one villager with your pack.', night: 'Wake with the other werewolves and silently point at someone to catch.' },
  V: { name: 'Villager', emoji: '🧑‍🌾', team: VILLAGER, power: 'No special power, just sharp eyes and a loud vote.', night: 'Keep your eyes closed and sleep tight.' },
  S: { name: 'Seer', emoji: '🔮', team: VILLAGER, power: 'Each night, find out if one person is a werewolf.', night: 'When called, point at someone. The narrator shows thumbs up for a werewolf.' },
  D: { name: 'Doctor', emoji: '🩺', team: VILLAGER, power: 'Each night, protect one person (even yourself).', night: 'When called, point at someone to keep safe tonight.' },
  H: { name: 'Hunter', emoji: '🏹', team: VILLAGER, power: 'When you are out, take one person out with you.', night: 'Sleep tight. If you are ever out, point at someone to take with you.' },
  M: { name: 'Mayor', emoji: '🎩', team: VILLAGER, power: 'Your vote counts twice in the daytime vote.', night: 'Sleep tight. In the day, your vote counts twice.' },
});

// Werewolves for a game of `players` when the host picked Auto: 1 per 4-5 players, at least 1.
export function autoWolves(players) {
  return Math.max(1, Math.round(players / 4.5));
}

export function wolvesFor(def, players) {
  return def?.n || autoWolves(players);
}

// Extra role letters, deduplicated and in EXTRAS order, ignoring anything unknown.
export function cleanExtras(text) {
  return [...EXTRAS].filter((c) => String(text ?? '').includes(c)).join('');
}

// Why roles cannot be dealt: 'few' (under MIN_PLAYERS), 'wolves' (werewolves would start level or ahead), 'roles' (more roles than players); null = OK.
export function dealProblem(players, wolves, extras) {
  if (players < MIN_PLAYERS) return 'few';
  if (wolves * 2 >= players) return 'wolves';
  if (wolves + extras.length > players) return 'roles';
  return null;
}

// { W, V, S?, D?, ... } role counts in one game.
export function roleCounts(players, wolves, extras) {
  const counts = { W: wolves };
  for (const c of extras) counts[c] = 1;
  counts.V = Math.max(0, players - wolves - extras.length);
  return counts;
}

function pickIndex(rng) {
  return rng ? (max) => Math.floor(rng() * max) : randomInt;
}

function shuffled(list, next) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = next(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One role string per player (one letter per game). Players who were werewolves (or had a special role)
// least often so far go first, so roles are spread fairly across the games.
export function dealRoles(playerCount, games, wolves, extras, rng) {
  const next = pickIndex(rng);
  const roles = Array.from({ length: playerCount }, () => '');
  const wolfTimes = new Array(playerCount).fill(0);
  const specialTimes = new Array(playerCount).fill(0);
  const players = [...Array(playerCount).keys()];
  for (let g = 0; g < games; g++) {
    const column = new Array(playerCount).fill(VILLAGER);
    const byWolf = shuffled(players, next).sort((a, b) => wolfTimes[a] - wolfTimes[b]);
    for (const i of byWolf.slice(0, wolves)) {
      column[i] = WOLF;
      wolfTimes[i]++;
    }
    const rest = shuffled(byWolf.slice(wolves), next).sort((a, b) => specialTimes[a] - specialTimes[b]);
    [...extras].forEach((c, n) => {
      const i = rest[n];
      if (i === undefined) return;
      column[i] = c;
      specialTimes[i]++;
    });
    column.forEach((c, i) => {
      roles[i] += c;
    });
  }
  return roles;
}

// Checks dealt role strings against the def: { bad: [player index with a missing or broken string], games: [game index with wrong counts] }.
export function checkDeal(games, wolves, extras, secrets) {
  const valid = new RegExp(`^[${LETTERS}]{${games}}$`);
  const bad = [];
  secrets.forEach((s, i) => {
    if (!valid.test(String(s ?? ''))) bad.push(i);
  });
  const wrong = [];
  if (!bad.length) {
    for (let g = 0; g < games; g++) {
      const column = secrets.map((s) => s[g]);
      const count = (c) => column.filter((x) => x === c).length;
      const ok = count(WOLF) === wolves && [...EXTRAS].every((c) => count(c) === (extras.includes(c) ? 1 : 0));
      if (!ok) wrong.push(g);
    }
  }
  return { bad, games: wrong };
}

// The roles of one game, one letter per player ('' for a player with no role in it).
export function gameRoles(secrets, game) {
  return secrets.map((s) => String(s ?? '')[game] ?? '');
}

// Who has won one game: 'V' when no werewolf is left, 'W' when werewolves equal or outnumber the rest, '' while it goes on.
export function checkWin(roles, out) {
  const gone = new Set(out);
  let wolves = 0;
  let others = 0;
  roles.forEach((r, i) => {
    if (!r || gone.has(i)) return;
    if (ROLES[r]?.team === WOLF) wolves++;
    else others++;
  });
  if (!roles.some((r) => r === WOLF)) return '';
  if (!wolves) return VILLAGER;
  if (wolves >= others) return WOLF;
  return '';
}

// The narrator's script for one round, as step ids; only roles in play get a turn.
export function narratorSteps(extras) {
  const has = (c) => extras.includes(c);
  return [
    'sleep',
    'wolves', 'wolvesSleep',
    ...(has('S') ? ['seer', 'seerSleep'] : []),
    ...(has('D') ? ['doctor', 'doctorSleep'] : []),
    'wake', 'news',
    ...(has('H') ? ['hunter'] : []),
    'talk',
    has('M') ? 'voteMayor' : 'vote',
    'reveal',
  ];
}

export function isNight(step) {
  return !['wake', 'news', 'hunter', 'talk', 'vote', 'voteMayor', 'reveal'].includes(step);
}

function inRange(n, max) {
  return Number.isInteger(n) ? Math.min(Math.max(n, 0), Math.max(0, max)) : 0;
}

// Reads a guest's saved state { o?: game shown, r?: 1 once a role was seen } for a deal of `games` games.
// Any input is safe: only valid fields come back, an out-of-range game is pulled into range.
export function readGuestState(state, games) {
  const read = {};
  if (Number.isInteger(state?.o)) read.o = inRange(state.o, games - 1);
  if (state?.r) read.r = 1;
  return read;
}

// Reads the host's saved state { o: game, e: [[game, [out guest keys]]], s: narrator step, n?: rounds finished }
// for a deal of `games` games and `steps` narrator steps. Any input is safe and always gives o, e and s.
export function readHostState(state, games, steps) {
  const read = { o: inRange(state?.o, games - 1), e: [], s: inRange(state?.s, steps - 1) };
  if (Array.isArray(state?.e)) {
    for (const entry of state.e) {
      if (!Array.isArray(entry)) continue;
      const [game, keys] = entry;
      if (!Number.isInteger(game) || game < 0 || game >= games || !Array.isArray(keys)) continue;
      const out = keys.filter((k) => typeof k === 'string');
      if (out.length && !read.e.some(([g]) => g === game)) read.e.push([game, out]);
    }
  }
  if (Number.isInteger(state?.n) && state.n >= 0) read.n = state.n;
  return read;
}
