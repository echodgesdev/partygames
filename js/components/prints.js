// Photo Booth prints: the film strip a party's booth photos make, drawn in that party's theme, shown as a thumbnail
// that opens a viewer with Save Image. Shared by My Passport and My Prints.
import { img, labeledButton, plainButton } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { saveFile, safeFileName } from '../core/files.js';
import { getGuestKey, getHostPin, isPlusOne, listParties } from '../data/party-store.js';
import { gameState, readSession } from '../data/session.js';
import { boothCaption, boothGame } from '../games/index.js';
import { photosOf } from '../games/photobooth-logic.js';
import { renderKeepsake } from '../games/photobooth-share.js';
import { openModal } from '../ui/modal.js';
import { modalRow } from '../ui/rows.js';
import { formatPartyDate } from './parties-logic.js';
import { passportParties } from './passport-logic.js';

const STR = {
  title: 'Prints',
  view: (name) => `View prints from ${name}`,
  alt: (name) => `Photo strip from ${name}`,
  save: 'Save Image',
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

function openViewer(name, file, url) {
  const picture = img({ class: 'passport-print-full', src: url, alt: STR.alt(name) });
  const save = labeledButton(iconId.download, STR.save, 'primary passport-print-save');
  save.addEventListener(evt.click, () => saveFile(file, name));
  const viewer = openModal(STR.title, modalRow(null, picture), modalRow(null, save));
  viewer.classList.add('passport-print-modal');
  return viewer;
}

// Draws a party's film strip with the colours of tokensFrom (an element painted in the party's theme) and resolves
// { thumb, url, close }: the thumbnail button that opens the viewer, the blob URL (revoke it on cleanup) and close()
// for an open viewer. null when there are no photos or the strip could not be drawn.
export async function printThumb(session, tokensFrom) {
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
  const thumb = plainButton(img({ src: url, alt: '' }), 'passport-print');
  thumb.setAttribute('aria-label', STR.view(name));
  thumb.setAttribute('aria-haspopup', 'dialog');
  let viewer = null;
  thumb.addEventListener(evt.click, () => {
    viewer = openViewer(name, file, url);
  });
  return { thumb, url, close: () => viewer?.close() };
}
