// Free Up Space: when this phone runs out of storage, lists the Photo Booth photos of other parties (the big saved
// state) so the guest can save each print and then clear its photos. Passport stamps stay (the reel-done flag is kept).
import { div, labeledButton } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { formatPartyDate } from '../core/time.js';
import { DEMO_ID, getPartyCode, listParties, progressSize } from '../data/party-store.js';
import { BOOTH_ID, gameCtx, gameState, readSession } from '../data/session.js';
import { paintTheme } from '../data/theme.js';
import { boothGame } from '../games/index.js';
import { boothState, photosOf } from '../games/photobooth-logic.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { emptyState } from '../ui/parts.js';
import { modalRow } from '../ui/rows.js';
import { toast } from '../ui/toast.js';
import { formatSize, spaceRows } from './free-space-logic.js';
import { drawPrint, savePrint } from './prints.js';

const STR = {
  title: 'Free Up Space',
  intro: 'This phone is out of space. Photo Booth photos take the most room. Save a print to keep it, then clear its photos. Passport stamps stay.',
  quickPlay: 'Quick Play',
  photos: (n) => `${n} photo${n === 1 ? '' : 's'}`,
  save: 'Save Image',
  clear: 'Clear Photos',
  clearTitle: 'Clear These Photos?',
  clearMessage: (name, n) => `The ${n === 1 ? 'photo' : `${n} photos`} from ${name} will be deleted from this phone. Save the print first if you want to keep it.`,
  freed: (size) => `Freed ${size}.`,
  failed: 'Could not make the print. Try again.',
  empty: 'No photos from other parties to clear. Save your print now, or remove old parties in My Parties.',
};

// Every stored party (Quick Play too) as a Free Up Space entry with its session.
async function entries() {
  const ids = [...listParties().map((p) => p.id), ...(getPartyCode(DEMO_ID) ? [DEMO_ID] : [])];
  const out = [];
  for (const id of ids) {
    const session = await readSession(id);
    if (!session) continue;
    const state = gameState(session, boothGame(session.party));
    out.push({
      id,
      session,
      state,
      demo: id === DEMO_ID,
      name: id === DEMO_ID ? STR.quickPlay : session.party.name || id,
      date: session.party.date || '',
      photos: photosOf(state).length,
      size: progressSize(id, BOOTH_ID),
    });
  }
  return out;
}

// Opens the sheet. currentId: the party being played (left out). onFreed() runs after each clear, so the screen that
// ran out of space can save again; when it returns true it has shown its own message.
export async function openFreeSpace({ currentId = null, onFreed = () => {} } = {}) {
  const rows = spaceRows(await entries(), currentId);
  const list = div('list free-space-list');
  const body = rows.length ? list : emptyState(STR.empty);
  const modal = openModal(STR.title, modalRow(null, div('muted', STR.intro)), modalRow(null, body));

  for (const entry of rows) {
    const sub = div('row-sub');
    const size = formatSize(entry.size);
    sub.textContent = [entry.demo ? '' : formatPartyDate(entry.date), STR.photos(entry.photos), size].filter(Boolean).join(' · ');
    const main = div('row-main');
    main.append(div('row-title', entry.name), sub);
    const actions = div('free-space-actions');
    const clear = labeledButton(iconId.trashCan, STR.clear, 'danger');
    if (!entry.demo) {
      const save = labeledButton(iconId.download, STR.save);
      save.addEventListener(evt.click, async () => {
        save.disabled = true;
        // The print takes its colours from an element painted in that party's theme.
        const ink = div({ hidden: '' });
        paintTheme(ink, entry.session.party.theme, entry.session.party.style);
        modal.append(ink);
        const print = await drawPrint(entry.session, ink);
        ink.remove();
        save.disabled = false;
        if (print) await savePrint(print);
        else toast(STR.failed);
      });
      actions.append(save);
    }
    actions.append(clear);
    const row = div('row free-space-row');
    row.append(main, actions);
    list.append(row);

    clear.addEventListener(evt.click, async () => {
      const ok = await confirmDialog({ title: STR.clearTitle, message: STR.clearMessage(entry.name, entry.photos), confirmLabel: STR.clear, danger: true });
      if (!ok) return;
      const empty = boothState([], { saved: Boolean(entry.state?.d), reel: true });
      gameCtx(entry.session, boothGame(entry.session.party)).save(empty);
      row.remove();
      if (!list.children.length) list.replaceWith(emptyState(STR.empty));
      if (onFreed() !== true) toast(STR.freed(size));
    });
  }
  return modal;
}
