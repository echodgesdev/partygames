import { test, eq } from './harness.js';
import { tvDateLine, tvTiles } from '../js/components/tv-logic.js';

const TODAY = '2026-12-09';

test('tv: the date line', () => {
  eq(tvDateLine('2026-12-09', TODAY), 'Tonight!');
  eq(tvDateLine('2026-12-10', TODAY), 'Tomorrow');
  eq(tvDateLine('2026-12-19', TODAY), 'Sat, Dec 19, 2026');
  eq(tvDateLine('2026-12-01', TODAY), 'Tue, Dec 1, 2026');
  eq(tvDateLine('', TODAY), '');
});

test('tv: tiles are the listed games then the Photo Booth, locks marked', () => {
  const party = {
    caption: '',
    games: [
      { id: 'g1', type: 'wordle', name: 'Word Up', lock: null, def: { w: ['CAKE'] } },
      { id: 'g2', type: 'trivia', name: 'Quiz', lock: true, def: null },
      { id: 'g3', type: 'photobooth', name: 'Old booth', lock: null, def: {} },
    ],
  };
  const tiles = tvTiles(party);
  eq(tiles.map((t) => t.name), ['Word Up', 'Quiz', 'Photo Booth']);
  eq(tiles.map((t) => t.locked), [false, true, false]);
  eq(tiles[2].glyph, '📸');
  eq(tvTiles({ games: [] }).length, 1);
});
