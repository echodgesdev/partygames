// Photo Booth prints: the film strip a party's booth photos make, drawn in that party's theme (Party Album), and the
// parties this phone joined (My Passport and Party Album).
import { a, div } from '../core/dom.js';
import { imageFile, saveFile, urlKeeper } from '../core/files.js';
import { icon, iconId } from '../core/icons.js';
import { getGuestKey, getHostPin, isPlusOne, listParties } from '../data/party-store.js';
import { gameState, readSession } from '../data/session.js';
import { boothCaption, boothGame } from '../games/index.js';
import { photosOf } from '../games/photobooth-logic.js';
import { renderKeepsake } from '../games/photobooth-share.js';
import { formatPartyDate } from '../core/time.js';
import { emptyState } from '../ui/parts.js';
import { strings } from '../strings.js';
import { passportParties } from './passport-logic.js';

const STR = {
  fileName: (name) => `${name} print`,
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
// { blob, file, name }: the blob (show it with a urlKeeper), the JPEG file for Save Image and the party's name; null when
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
  return { blob, file: imageFile(blob, STR.fileName(name)), name };
}

export function savePrint(print) {
  return saveFile(print.file, print.name);
}

// The shared shell of My Passport and Party Album: puts the loading line in `page` and returns `urls` (a urlKeeper:
// revokeAll() on cleanup) and renderEmpty(text, joinLabel) for the empty state with its Join A Party button.
export function albumShell(page, joinHref) {
  page.replaceChildren(div('status', strings.loading));
  return {
    urls: urlKeeper(),
    renderEmpty(text, joinLabel) {
      const join = a({ class: 'btn primary', href: joinHref });
      join.append(icon(iconId.qrcode), joinLabel);
      page.replaceChildren(emptyState(text, join));
    },
  };
}
