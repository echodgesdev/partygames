import { test, eq } from './harness.js';
import { formatSize, spaceRows } from '../js/components/free-space-logic.js';

test('free space: rows leave out the current party and empty reels, Quick Play then oldest first', () => {
  const rows = spaceRows([
    { id: 'now', name: 'Tonight', date: '2026-12-19', photos: 3, size: 1 },
    { id: 'new', name: 'New', date: '2026-11-02', photos: 2, size: 1 },
    { id: 'old', name: 'Old', date: '2025-07-04', photos: 3, size: 1 },
    { id: 'none', name: 'None', date: '2024-01-01', photos: 0, size: 1 },
    { id: 'undated', name: 'Undated', date: '', photos: 1, size: 1 },
    { id: 'de0de0', name: 'Quick Play', date: '2026-12-14', photos: 3, size: 1, demo: true },
  ], 'now');
  eq(rows.map((r) => r.id), ['de0de0', 'old', 'new', 'undated']);
  eq(spaceRows(null, 'x'), []);
});

test('free space: sizes read as KB or MB', () => {
  eq(formatSize(0), '1 KB');
  eq(formatSize(184320), '180 KB');
  eq(formatSize(1468006), '1.4 MB');
  eq(formatSize('junk'), '1 KB');
});
