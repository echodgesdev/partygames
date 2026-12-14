import { listParties } from '../data/party-store.js';
import { readPref, writePref } from '../data/prefs.js';
import { NEWS, newsOf, partiesMark, passportsMark, printsMark, withBaseline } from './home-news-logic.js';
import { passportGames } from './passport.js';
import { boothPhotos, joinedSessions } from './prints.js';

const PREF = 'homeSeen';

function seenMarks() {
  return readPref(PREF, {});
}

async function currentMarks(isDisposed) {
  const marks = { [NEWS.parties]: partiesMark(listParties()) };
  const sessions = await joinedSessions(isDisposed);
  if (!sessions) return null;
  marks[NEWS.passports] = passportsMark(sessions.map((s) => ({ id: s.id, stamped: passportGames(s).filter((g) => g.stamped).map((g) => g.id) })));
  marks[NEWS.prints] = printsMark(sessions.map((s) => ({ id: s.id, photos: boothPhotos(s) })));
  return marks;
}

// Resolves { prints, passports, parties }: true for each Home link whose screen changed since it was last seen;
// null when the caller went away first. The first call only records what is there now.
export async function homeNews(isDisposed = () => false) {
  const current = await currentMarks(isDisposed);
  if (!current) return null;
  const seen = seenMarks();
  writePref(PREF, withBaseline(seen, current));
  return newsOf(seen, current);
}

// Called by My Parties, My Passport and Party Album: what they show now has been seen. My Parties' mark is written
// before the first await, so it is saved even when Home mounts at once.
export async function markSeen(kind) {
  if (kind === NEWS.parties) {
    writePref(PREF, { ...seenMarks(), [kind]: partiesMark(listParties()) });
    return;
  }
  const current = await currentMarks(() => false);
  if (current) writePref(PREF, { ...seenMarks(), [kind]: current[kind] });
}
