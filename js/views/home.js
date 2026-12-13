import { card, infoTip } from '../ui/parts.js';
import { formatPartyDate, splitParties, todayKey } from '../components/parties-logic.js';
import { reviveDraft } from '../components/wizard-logic.js';
import { a, classes, div, h1, iconLink, newId, p, span } from '../core/dom.js';
import { icon, iconId } from '../core/icons.js';
import { getDraft, listParties } from '../data/party-store.js';
import { fillPartyGlyphs } from '../data/session.js';
import { applyTheme } from '../data/theme.js';
import { routes } from '../routes.js';
import { strings } from '../strings.js';

const STR = {
  title: 'Party Games',
  tagline: 'Games for your party, on every phone.',
  storageMore: 'Your parties, keys and game progress are saved in this browser, on this phone only. Nothing is uploaded anywhere. Clearing your browser data, using a private window, or switching to another browser or phone starts you fresh. Tap "Back Up My Parties" on My Parties and keep the text somewhere safe (Notes, email); paste it into Join A Party to get them all back.',
  start: 'Start A Party',
  join: 'Join A Party',
  demo: 'Quick Play',
  resume: 'Pick Up Where You Left Off',
  continueTitle: (name) => `Continue Setting Up ${name}`,
  continueEdit: (name) => `Continue Editing ${name}`,
  continueSub: 'Not finished yet',
  untitled: 'your party',
  coming: 'Coming Up',
  noDate: 'No Date',
  more: 'More Parties',
};

const COMING_MAX = 3;
const DEFAULT_GLYPH = '🎉'; // until a party saved before glyphs were kept is filled in
const SPARKLES = 4;

function titleBlock() {
  const wrap = div('home-title-wrap');
  wrap.append(h1('home-title', STR.title));
  for (let i = 0; i < SPARKLES; i++) wrap.append(span({ class: 'home-sparkle', 'aria-hidden': 'true' }, '✦'));
  return wrap;
}

export function mount(root) {
  applyTheme(0);

  const page = div(classes('page', 'stack', 'home'));
  const top = div('home-top');
  top.append(iconLink(iconId.film, strings.myPrints, routes.prints), iconLink(iconId.stamp, strings.myPassport, routes.passports), iconLink(iconId.calendar, strings.myParties, routes.parties));
  const intro = div('stack tight home-intro');
  const note = div('tip-label home-note');
  note.append(p('muted', STR.tagline), infoTip(STR.storageMore));
  intro.append(titleBlock(), note);
  const startBtn = a({ class: 'btn primary home-action home-start', href: routes.newParty });
  startBtn.append(icon(iconId.wandMagicSparkles), STR.start);
  const joinBtn = a({ class: 'btn home-action', href: routes.join });
  joinBtn.append(icon(iconId.qrcode), STR.join);
  const demoBtn = a({ class: 'btn home-demo', href: routes.demo });
  demoBtn.append(icon(iconId.play), STR.demo);
  const actions = div('stack tight home-actions');
  actions.append(startBtn, joinBtn);
  const draftBox = div('stack tight home-section');
  const comingBox = div('stack tight home-section home-coming');
  page.append(top, intro, actions, demoBtn, draftBox, comingBox);

  function renderDraft() {
    const draft = reviveDraft(getDraft());
    const started = draft && (draft.editing || draft.party.name.trim() || draft.party.date || draft.party.guests.length || draft.party.games.length);
    draftBox.replaceChildren();
    draftBox.hidden = !started;
    if (!started) return;
    const name = draft.party.name.trim() || STR.untitled;
    draftBox.append(div('section-label', STR.resume), card({
      glyph: '📝',
      title: draft.editing ? STR.continueEdit(name) : STR.continueTitle(name),
      sub: STR.continueSub,
      href: draft.editing ? routes.editParty : routes.newParty,
    }));
  }

  function renderComing() {
    const { upcoming, past } = splitParties(listParties(), todayKey());
    const shown = upcoming.slice(0, COMING_MAX);
    const more = upcoming.length > shown.length || past.length > 0;
    comingBox.replaceChildren();
    comingBox.hidden = !shown.length && !more;
    if (shown.length) {
      const labelId = newId('coming');
      const rows = div({ class: 'stack tight', role: 'list', 'aria-labelledby': labelId });
      for (const party of shown) {
        const item = div({ role: 'listitem' });
        item.append(card({
          glyph: party.glyph || DEFAULT_GLYPH,
          title: party.name || party.id,
          sub: formatPartyDate(party.date) || STR.noDate,
          href: routes.party(party.id),
        }));
        rows.append(item);
      }
      comingBox.append(div({ class: 'section-label', id: labelId }, STR.coming), rows);
    }
    if (more) {
      const link = a({ class: 'btn home-more', href: routes.parties }, STR.more);
      link.append(icon(iconId.chevronRight));
      comingBox.append(link);
    }
  }

  renderDraft();
  renderComing();
  root.replaceChildren(page);
  let disposed = false;
  fillPartyGlyphs(listParties()).then((changed) => {
    if (changed && !disposed) renderComing();
  });
  return () => {
    disposed = true;
  };
}
