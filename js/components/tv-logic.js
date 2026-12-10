// DOM-free choices for TV Mode: which game tiles the screen shows and the date line under the logo.
import { boothGame, gameType, isListed } from '../games/index.js';
import { daysToGo } from './passport-logic.js';
import { formatPartyDate } from './parties-logic.js';

const STR = {
  today: 'Tonight!',
  tomorrow: 'Tomorrow',
};

const BOOTH_FALLBACK = '📸';

// Every listed game in lobby order, then the built-in Photo Booth: [{ id, glyph, name, locked }].
export function tvTiles(party) {
  const games = [...(party?.games ?? []).filter(isListed), boothGame(party)];
  return games.map((game) => ({
    id: game.id,
    glyph: gameType(game.type)?.icon ?? BOOTH_FALLBACK,
    name: game.name,
    locked: Boolean(game.lock),
  }));
}

// "Tonight!" on the party day, "Tomorrow" the day before, else the full date; '' for none.
export function tvDateLine(date, today) {
  const days = daysToGo(date, today);
  if (days === 0) return STR.today;
  if (days === 1) return STR.tomorrow;
  return formatPartyDate(date);
}
