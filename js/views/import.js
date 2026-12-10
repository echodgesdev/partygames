import { a, div, p } from '../core/dom.js';
import { extractCode, openParty } from '../data/codec.js';
import { putParty, setLastPartyId } from '../data/party-store.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  opening: 'Opening the party…',
  damaged: 'This party code is damaged. Scan the QR code again.',
};

export function mount(root, params) {
  let disposed = false;
  root.replaceChildren(div('status', STR.opening));

  async function open() {
    try {
      const code = extractCode(params.code);
      if (!code) throw new Error('bad code');
      const { party } = await openParty(code);
      if (disposed) return;
      putParty(party.id, code, party.name, party.date);
      setLastPartyId(party.id);
      location.replace(routes.party(party.id));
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
