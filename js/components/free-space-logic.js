// DOM-free rules for Free Up Space: which parties' booth photos to offer, in what order, and how big they are.

// entries: [{ id, name, date ('YYYY-MM-DD' or ''), photos (count), size (characters), demo? }]. Leaves out the party
// being played (currentId) and parties with no photos. Quick Play first (its photos are throwaway), then parties by
// date, oldest first, then undated ones.
export function spaceRows(entries, currentId) {
  const rows = (entries ?? []).filter((e) => e && e.id !== currentId && e.photos > 0);
  const rank = (e) => (e.demo ? 0 : e.date ? 1 : 2);
  return rows.sort((a, b) => rank(a) - rank(b) || String(a.date).localeCompare(String(b.date)) || String(a.name).localeCompare(String(b.name)));
}

// '180 KB' (at least 1 KB), '1.4 MB' from 1 MB up.
export function formatSize(chars) {
  const kb = Math.max(1, Math.round((Number(chars) || 0) / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}
