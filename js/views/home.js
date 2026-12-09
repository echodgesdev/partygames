import { confirmDialog } from '../components/modal.js';
import { card, infoTip } from '../components/parts.js';
import { shareText } from '../components/share.js';
import { makeBackup } from '../data/backup.js';
import { reviveDraft } from '../components/wizard-logic.js';
import { a, classes, div, h2, iconButton, labeledButton, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { getDraft, listParties, removeParty } from '../data/party-store.js';
import { applyTheme } from '../data/theme.js';
import { routes } from '../routes.js';

const STR = {
  title: 'Party Games',
  pitch: 'Build a party of games on your phone, print one QR code, and your guests play on theirs.',
  storage: 'Saved in this browser',
  storageMore: 'Your parties, keys and game progress are saved in this browser, on this phone only. Nothing is uploaded anywhere. Clearing your browser data, using a private window, or switching to another browser or phone starts you fresh. Tap "Back up my parties" and keep the text somewhere safe (Notes, email); paste it into Join a party to get them all back.',
  backup: 'Back up my parties',
  backupTitle: 'Party Games backup',
  backupCopied: 'Backup copied. Paste it somewhere safe.',
  backupTip: 'Makes one text with every party link on this phone, plus your host PINs. Save it in Notes or email it to yourself. To restore, paste it into Join a party. Keep it private: the PINs open host mode.',
  start: 'Start a party',
  join: 'Join a party',
  edit: 'Edit a party',
  continueTitle: (name) => `Continue setting up ${name}`,
  continueEdit: (name) => `Continue editing ${name}`,
  continueSub: 'Not finished yet',
  untitled: 'your party',
  yours: 'Your parties',
  saved: (date) => `Saved ${date}`,
  remove: (name) => `Remove ${name} from this phone`,
  removeTitle: (name) => `Remove ${name}?`,
  removeMessage: 'It is removed from this phone only, with your PIN and game progress. Scan the QR code again to get it back.',
  removeGo: 'Remove',
};

function savedDate(ms) {
  try {
    return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

export function mount(root) {
  let disposed = false;
  applyTheme(0);

  const page = div(classes('page', 'stack', 'home'));
  const intro = div('stack tight home-intro');
  const note = div('tip-label home-note');
  note.append(span('muted', STR.storage), infoTip(STR.storageMore));
  intro.append(h2('home-title', STR.title), p('muted', STR.pitch), note);
  const startBtn = a({ class: 'btn primary home-action', href: routes.newParty });
  startBtn.append(icon(iconId.wandMagicSparkles), STR.start);
  const joinBtn = a({ class: 'btn home-action', href: routes.join });
  joinBtn.append(icon(iconId.qrcode), STR.join);
  const editBtn = a({ class: 'btn home-action', href: routes.editParty });
  editBtn.append(icon(iconId.penToSquare), STR.edit);
  const actions = div('stack tight home-actions');
  actions.append(startBtn, joinBtn, editBtn);
  const draftBox = div('stack tight');
  const listBox = div('stack tight');
  page.append(intro, actions, draftBox, listBox);

  function renderDraft() {
    const draft = reviveDraft(getDraft());
    draftBox.replaceChildren();
    if (!draft) return;
    const name = draft.party.name.trim() || STR.untitled;
    draftBox.append(card({
      glyph: '📝',
      title: draft.editing ? STR.continueEdit(name) : STR.continueTitle(name),
      sub: STR.continueSub,
      href: draft.editing ? routes.editParty : routes.newParty,
    }));
  }

  async function remove(party) {
    const name = party.name || party.id;
    const ok = await confirmDialog({ title: STR.removeTitle(name), message: STR.removeMessage, confirmLabel: STR.removeGo, danger: true });
    if (!ok || disposed) return;
    removeParty(party.id);
    renderList();
  }

  function renderList() {
    const parties = listParties();
    listBox.replaceChildren();
    if (!parties.length) return;
    listBox.append(div('section-label', STR.yours));
    for (const party of parties) {
      const name = party.name || party.id;
      const row = div('home-party');
      const del = iconButton(iconId.trashCan, STR.remove(name));
      del.addEventListener(evt.click, () => remove(party));
      row.append(card({ glyph: '🎉', title: name, sub: STR.saved(savedDate(party.savedAt)), href: routes.party(party.id) }), del);
      listBox.append(row);
    }
    const backup = labeledButton(iconId.arrowUpFromBracket, STR.backup, 'home-backup');
    backup.addEventListener(evt.click, () => shareText(STR.backupTitle, makeBackup(), STR.backupCopied));
    const backupRow = div('tip-label home-backup-row');
    backupRow.append(backup, infoTip(STR.backupTip));
    listBox.append(backupRow);
  }

  renderDraft();
  renderList();
  root.replaceChildren(page);
  return () => {
    disposed = true;
  };
}
