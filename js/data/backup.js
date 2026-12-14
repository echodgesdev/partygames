import { extractCode, openParty, partyUrl } from './codec.js';
import { getHostPin, getPartyCode, listParties, putParty, setHostPin } from './party-store.js';
import { partyGlyph } from './theme.js';
import { plural } from '../core/math.js';

const STR = {
  heading: (count, date) => `Party Games backup: ${count} ${plural(count, 'party', 'parties')}, ${date}.`,
  keep: 'Keep this somewhere safe. To restore, open Party Games, tap Join A Party and paste all of this in.',
  pin: (pin) => `Host PIN: ${pin}`,
};

const PIN_LINE = /^\s*host pin:\s*([a-z0-9]{4,6})\s*$/i;
const LINK = /#\/p\/\S+/i;

// Plain text holding every party on this phone: name, host PIN (if this phone is the host) and link.
// entries: [{ name, url, pin }]
export function backupText(entries, date) {
  const blocks = entries.map(({ name, url, pin }) => [name, ...(pin ? [STR.pin(pin)] : []), url].join('\n'));
  return [STR.heading(entries.length, date), STR.keep, ...blocks].join('\n\n');
}

// Every party link in the text, each with the host PIN written on a line before it (since the previous link).
export function readBackup(text) {
  const found = [];
  let pin = '';
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const pinMatch = line.match(PIN_LINE);
    if (pinMatch) {
      pin = pinMatch[1].toUpperCase();
      continue;
    }
    const link = line.match(LINK);
    const code = link ? extractCode(link[0]) : null;
    if (!code) continue;
    if (!found.some((f) => f.code === code)) found.push({ code, pin });
    pin = '';
  }
  return found;
}

export function looksLikeBackup(text) {
  const found = readBackup(text);
  return found.length > 1 || found.some((f) => f.pin);
}

// The backup for this phone, or '' when no party is saved here.
export function makeBackup(base, date = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })) {
  const entries = [];
  for (const party of listParties()) {
    const code = getPartyCode(party.id);
    if (!code) continue;
    entries.push({ name: party.name || party.id, url: partyUrl(code, base), pin: getHostPin(party.id) ?? '' });
  }
  return entries.length ? backupText(entries, date) : '';
}

// Saves every party in the text on this phone and restores host mode where the PIN still opens it.
// Resolves the names of the parties restored (a link that no longer opens is skipped).
export async function restoreBackup(text) {
  const names = [];
  for (const { code, pin } of readBackup(text)) {
    try {
      const opened = await openParty(code);
      putParty(opened.party.id, code, opened.party.name, opened.party.date, partyGlyph(opened.party));
      if (pin && await opened.asHost(pin)) setHostPin(opened.party.id, pin);
      names.push(opened.party.name);
    } catch {
      // A damaged link: skip it and keep the rest.
    }
  }
  return names;
}
