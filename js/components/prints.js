// Photo Booth prints: the film strip a party's booth photos make, drawn in that party's theme (Party Album), and the
// parties this phone joined (My Passport and Party Album).
import { saveFile, safeFileName } from '../core/files.js';
import { getGuestKey, getHostPin, isPlusOne, listParties } from '../data/party-store.js';
import { gameState, readSession } from '../data/session.js';
import { boothCaption, boothGame } from '../games/index.js';
import { photosOf } from '../games/photobooth-logic.js';
import { renderKeepsake } from '../games/photobooth-share.js';
import { formatPartyDate } from './parties-logic.js';
import { passportParties } from './passport-logic.js';

const STR = {
  fileName: (name) => `${name} photo strip`,
};

// This phone has a role in the party (host PIN, guest key or plus-one).
function joinedHere(id) {
  return Boolean(getHostPin(id) || getGuestKey(id) || isPlusOne(id));
}

// The sessions of every party this phone joined, in My Passport order. isDisposed() stops early (null) when the
// screen went away meanwhile.
export async function joinedSessions(isDisposed = () => false) {
  const sessions = [];
  for (const entry of passportParties(listParties(), joinedHere)) {
    const session = await readSession(entry.id);
    if (isDisposed()) return null;
    if (session?.role) sessions.push(session);
  }
  return sessions;
}

export function boothPhotos(session) {
  return photosOf(gameState(session, boothGame(session.party)));
}

// Draws a party's film strip with the colours of tokensFrom (an element painted in the party's theme). Resolves
// { url, file, name }: a blob URL (revoke it on cleanup), the JPEG file for Save Image and the party's name; null when
// there are no photos or the strip could not be drawn.
export async function drawPrint(session, tokensFrom) {
  const photos = boothPhotos(session);
  if (!photos.length) return null;
  const { party } = session;
  const name = party.name || party.id;
  let blob;
  try {
    blob = await renderKeepsake({
      photos,
      title: name,
      caption: boothCaption(party),
      date: formatPartyDate(party.date),
      tokensFrom,
      theme: party.theme,
      style: party.style,
    });
  } catch {
    return null;
  }
  const url = URL.createObjectURL(blob);
  const file = new File([blob], `${safeFileName(STR.fileName(name)) || 'photos'}.jpg`, { type: blob.type || 'image/jpeg' });
  return { url, file, name };
}

export function savePrint(print) {
  saveFile(print.file, print.name);
}
