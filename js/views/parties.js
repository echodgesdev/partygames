// My parties: every party on this phone, upcoming and past, with remove and backup.
import { markSeen } from '../components/home-news.js';
import { NEWS } from '../components/home-news-logic.js';
import { confirmDialog } from '../ui/modal.js';
import { emptyState, infoTip, screenHeader } from '../ui/parts.js';
import { splitParties } from '../components/parties-logic.js';
import { partyCard } from '../components/party-card.js';
import { todayKey } from '../core/time.js';
import { shareText } from '../ui/share.js';
import { a, classes, div, iconButton, labeledButton, newId } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { makeBackup } from '../data/backup.js';
import { listParties, removeParty } from '../data/party-store.js';
import { fillPartyGlyphs } from '../data/session.js';
import { applyTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  upcoming: 'Upcoming',
  past: 'Past',
  noDate: 'No Date',
  empty: 'No parties on this phone yet.',
  start: 'Start A Party',
  backup: 'Back Up My Parties',
  backupTitle: 'Party Games Backup',
  backupCopied: 'Backup copied. Paste it somewhere safe.',
  backupTip: 'Makes one text with every party link on this phone, plus your host PINs. Save it in Notes or email it to yourself. To restore, paste it into Join A Party. Keep it private: the PINs open host mode.',
  remove: (name) => `Remove ${name} from this phone`,
  removeTitle: (name) => `Remove ${name}?`,
  removeMessage: 'It is removed from this phone only, with your PIN and game progress. Scan the QR code again to get it back.',
  removeGo: 'Remove',
};

export function mount(root) {
  let disposed = false;
  applyTheme(0);

  const page = div(classes('page', 'stack', 'parties'));

  async function remove(party) {
    const name = party.name || party.id;
    const ok = await confirmDialog({ title: STR.removeTitle(name), message: STR.removeMessage, confirmLabel: STR.removeGo, danger: true });
    if (!ok || disposed) return;
    removeParty(party.id);
    render();
  }

  function group(title, parties) {
    const labelId = newId('parties');
    const box = div('stack tight parties-group');
    const rows = div({ class: 'stack tight', role: 'list', 'aria-labelledby': labelId });
    for (const party of parties) {
      const name = party.name || party.id;
      const row = div({ class: 'parties-row', role: 'listitem' });
      const del = iconButton(iconId.trashCan, STR.remove(name));
      del.addEventListener(evt.click, () => remove(party));
      row.append(partyCard(party, STR.noDate), del);
      rows.append(row);
    }
    box.append(div({ class: 'section-label', id: labelId }, title), rows);
    return box;
  }

  function render() {
    const list = listParties();
    page.replaceChildren();
    if (!list.length) {
      const start = a({ class: 'btn primary', href: routes.newParty });
      start.append(icon(iconId.wandMagicSparkles), STR.start);
      page.append(emptyState(STR.empty, start));
      return;
    }
    const { upcoming, past } = splitParties(list, todayKey());
    if (upcoming.length) page.append(group(STR.upcoming, upcoming));
    if (past.length) page.append(group(STR.past, past));
    const backup = labeledButton(iconId.arrowUpFromBracket, STR.backup, 'parties-backup');
    backup.addEventListener(evt.click, () => shareText(STR.backupTitle, makeBackup(), STR.backupCopied));
    const backupRow = div('tip-label parties-backup-row');
    backupRow.append(backup, infoTip(STR.backupTip));
    page.append(backupRow);
  }

  render();
  fillPartyGlyphs(listParties()).then((changed) => {
    if (changed && !disposed) render();
  });
  root.replaceChildren(screenHeader(strings.myParties, routes.home), page);
  return () => {
    disposed = true;
    markSeen(NEWS.parties);
  };
}
