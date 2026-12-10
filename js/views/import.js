import { a, div, p } from '../core/dom.js';
import { enterLine } from '../components/passport.js';
import { showSplash } from '../components/splash.js';
import { extractCode, inviteKey, openParty } from '../data/codec.js';
import { putParty, setLastPartyId } from '../data/party-store.js';
import { partyGlyph } from '../data/theme.js';
import { enterAsGuest, loadSession } from '../data/session.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  opening: 'Opening the party…',
  damaged: 'This party code is damaged. Scan the QR code again.',
};

// A personal invite (#/p/<code>/<KEY>) enters the party as that guest straight away.
export function mount(root, params) {
  let disposed = false;
  root.replaceChildren(div('status', STR.opening));

  async function enterInvite(id, key) {
    const session = await loadSession(id);
    return session && (await enterAsGuest(session, key)) ? session : null;
  }

  async function open() {
    try {
      const code = extractCode(params.code);
      if (!code) throw new Error('bad code');
      const { party } = await openParty(code);
      if (disposed) return;
      putParty(party.id, code, party.name, party.date, partyGlyph(party));
      setLastPartyId(party.id);
      const key = inviteKey(params.code);
      const invited = key ? await enterInvite(party.id, key) : null;
      if (disposed) return;
      const line = invited ? enterLine(invited) : '';
      location.replace(routes.party(party.id));
      if (invited) showSplash(invited.party, { line });
    } catch {
      if (disposed) return;
      const box = div('status');
      box.append(p(null, STR.damaged), a({ class: 'btn', href: routes.home }, strings.backHome));
      root.replaceChildren(box);
    }
  }

  open();
  return () => {
    disposed = true;
  };
}
