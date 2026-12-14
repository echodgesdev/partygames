import { card, infoTip } from '../ui/parts.js';
import { splitParties } from '../components/parties-logic.js';
import { partyCard } from '../components/party-card.js';
import { homeNews } from '../components/home-news.js';
import { todayKey } from '../core/time.js';
import { confirmReplaceDraft, hasUnfinishedDraft, reviveDraft } from '../components/wizard-logic.js';
import { a, classes, cls, div, h1, iconLink, newId, p, span } from '../core/dom.js';
import { evt } from '../core/events.js';
import { clamp } from '../core/math.js';
import { icon, iconId } from '../core/icons.js';
import { clearDraft, getDraft, listParties } from '../data/party-store.js';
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
  quickPlay: 'Quick Play',
  resume: 'Pick Up Where You Left Off',
  continueTitle: 'Finish Your Party',
  continueEdit: (name) => `Continue Editing ${name}`,
  continueSub: 'Not finished yet',
  untitled: 'your party',
  replaceMessage: (name) => `"${name}" is not finished. Starting a new party deletes it. To keep it, tap Finish Your Party instead.`,
  coming: 'Coming Up',
  noDate: 'No Date',
  more: 'More Parties',
  news: 'Something new',
};
const GLINTS = 2;

const COMING_MAX = 3;

// Squeezes Home's spacing (CSS --home-fit, 1 = roomy, 0 = tightest) just enough that everything, More Parties included,
// fits the screen with no scrolling; a tall phone keeps the roomy spacing. Returns the px still over at the tightest.
function fitHome(page) {
  const app = page.parentElement;
  if (!page.isConnected || !app) return 0;
  const box = getComputedStyle(app);
  const room = innerHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom);
  page.style.setProperty('--home-fit', '1');
  const roomy = page.offsetHeight;
  if (roomy <= room) return 0;
  page.style.setProperty('--home-fit', '0');
  const tight = page.offsetHeight;
  const fit = roomy > tight ? clamp((room - tight) / (roomy - tight), 0, 1) : 0;
  page.style.setProperty('--home-fit', fit.toFixed(3));
  return Math.max(0, tight - room);
}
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
  const links = {
    prints: iconLink(iconId.film, strings.myPrints, routes.prints),
    passports: iconLink(iconId.stamp, strings.myPassport, routes.passports),
    parties: iconLink(iconId.calendar, strings.myParties, routes.parties),
  };
  top.append(links.prints, links.passports, links.parties);
  const intro = div('stack tight home-intro');
  const note = div('tip-label home-note');
  note.append(p('muted', STR.tagline), infoTip(STR.storageMore));
  intro.append(titleBlock(), note);
  const startBtn = a({ class: 'btn primary home-action home-start', href: routes.newParty });
  startBtn.append(icon(iconId.wandMagicSparkles), STR.start);
  // Start A Party always begins on Party Setup; an unfinished draft is resumed only from Finish Your Party.
  const onStart = async (e) => {
    const draft = reviveDraft(getDraft());
    if (!draft || draft.editing) return; // no draft: the wizard starts fresh; an edit: the wizard asks itself
    e.preventDefault();
    const name = draft.party.name.trim() || STR.untitled;
    if (!(await confirmReplaceDraft(draft, { message: STR.replaceMessage(name) }))) return;
    clearDraft();
    location.hash = routes.newParty;
  };
  startBtn.addEventListener(evt.click, onStart);
  const joinBtn = a({ class: 'btn home-action', href: routes.join });
  joinBtn.append(icon(iconId.qrcode), STR.join);
  const quickPlayBtn = a({ class: 'btn home-quickplay', href: routes.quickPlay });
  quickPlayBtn.append(icon(iconId.play), STR.quickPlay);
  const actions = div('stack tight home-actions');
  actions.append(startBtn, joinBtn);
  const draftBox = div('stack tight home-section');
  const comingBox = div('stack tight home-section home-coming');
  page.append(top, intro, actions, quickPlayBtn, draftBox, comingBox);

  function renderDraft() {
    const draft = reviveDraft(getDraft());
    const started = hasUnfinishedDraft(draft);
    draftBox.replaceChildren();
    draftBox.hidden = !started;
    if (!started) return;
    const name = draft.party.name.trim() || STR.untitled;
    draftBox.append(div('section-label', STR.resume), card({
      glyph: '📝',
      title: draft.editing ? STR.continueEdit(name) : STR.continueTitle,
      sub: STR.continueSub,
      href: draft.editing ? routes.editParty : routes.newParty,
    }));
  }

  // limit: how many Coming Up cards fit (fewer on a short phone; More Parties then lists the rest).
  function renderComing(limit = COMING_MAX) {
    const { upcoming, past } = splitParties(listParties(), todayKey());
    const shown = upcoming.slice(0, limit);
    const more = upcoming.length > shown.length || past.length > 0;
    comingBox.replaceChildren();
    comingBox.hidden = !shown.length && !more;
    if (shown.length) {
      const labelId = newId('coming');
      const rows = div({ class: 'stack tight', role: 'list', 'aria-labelledby': labelId });
      for (const party of shown) {
        const item = div({ role: 'listitem' });
        item.append(partyCard(party, STR.noDate));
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
  root.replaceChildren(page);
  let disposed = false;
  const watch = new AbortController();
  // Roomy spacing first, then tighter, then fewer Coming Up cards (never fewer than one).
  const fit = () => {
    let limit = COMING_MAX;
    renderComing(limit);
    while (fitHome(page) > 0 && limit > 1) renderComing(--limit);
  };
  fit();
  document.fonts?.ready.then(() => !disposed && fit());
  window.addEventListener(evt.resize, fit, { signal: watch.signal });
  fillPartyGlyphs(listParties()).then((changed) => {
    if (changed && !disposed) fit();
  });
  // A top link sparkles while its screen has something this phone has not seen yet.
  homeNews(() => disposed).then((news) => {
    if (!news || disposed) return;
    for (const [kind, link] of Object.entries(links)) {
      if (!news[kind]) continue;
      link.classList.add(cls.sparkle);
      link.setAttribute('aria-description', STR.news);
      for (let i = 0; i < GLINTS; i++) link.append(span({ class: 'hdr-glint', 'aria-hidden': 'true' }, '✦'));
    }
  });
  return () => {
    disposed = true;
    watch.abort();
  };
}
