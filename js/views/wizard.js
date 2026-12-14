// Party wizard for #/new and #/edit (params.mode is wizardMode.new or wizardMode.edit).
import { gamesStep } from '../components/add-game.js';
import { confirmDialog } from '../ui/modal.js';
import { card, codeField, screenHeader, tipLabel } from '../ui/parts.js';
import {
  SIZE_MAX,
  editWarning,
  finishStep,
  guestsStep,
  pageField,
  setupStep,
  themeStep,
  problemList,
  sizeMeter,
  stepIndicator,
} from '../components/wizard.js';
import {
  STEPS,
  cleanParty,
  confirmReplaceDraft,
  hasUnfinishedDraft,
  draftFromParty,
  firstInvalidStep,
  newDraft,
  normalizeCode,
  reviveDraft,
  validateDraft,
  validateStep,
} from '../components/wizard-logic.js';
import { createAutosave } from '../core/autosave.js';
import { classes, cls, div, footer, iconButton, labeledButton, newId, p, textarea } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { icon, iconId } from '../core/icons.js';
import { encodeParty, extractCode, newPartyId, openParty, partyUrl } from '../data/codec.js';
import {
  clearDraft,
  getDraft,
  getHostPin,
  getPartyCode,
  listParties,
  putParty,
  setDraft,
  setHostPin,
  setLastPartyId,
} from '../data/party-store.js';
import { celebrate } from '../data/juice.js';
import { writePref } from '../data/prefs.js';
import { applyTheme, partyGlyph } from '../data/theme.js';
import { usage } from '../ui/qr.js';
import { routes, wizardMode } from '../routes.js';
import { strings } from '../strings.js';
import { clone } from '../core/clone.js';

const STR = {
  newTitle: 'Start A Party',
  editTitle: 'Edit A Party',
  back: 'Back',
  next: 'Next',
  finish: 'Finish',
  finishing: 'Saving…',
  startOver: 'Start Over',
  startOverTitle: 'Start Over?',
  startOverMessage: 'This party is not finished. Everything you entered will be deleted.',
  startOverGo: 'Start Over',
  discard: 'Discard Changes',
  discardTitle: 'Discard Your Changes?',
  discardMessage: 'The party stays as it was. Nothing you changed here is kept.',
  discardGo: 'Discard',
  editingTitle: 'You Are Editing A Party',
  editingMessage: (name) => `Your changes to "${name}" are not finished. Start a new party and throw those changes away?`,
  editingGo: 'Start A New Party',
  replaceTitle: 'Replace Your Unfinished Party?',
  replaceMessage: (name) => `"${name}" is not finished. Opening this party for editing deletes it.`,
  replaceGo: 'Open For Editing',
  untitled: 'your unfinished party',
  pasteIntro: 'Paste the party link (or just the code) and type your host PIN.',
  pasteLabel: 'Party Link Or Code',
  pastePlaceholder: 'https://.../#/p/...',
  pin: 'Host PIN',
  pinPlaceholder: 'Host PIN',
  open: 'Open Party',
  opening: 'Opening…',
  saved: 'Parties On This Phone',
  savedHint: 'Tap one to fill in its link.',
  errEmpty: 'Paste the party link first.',
  errNotLink: 'That is not a party link. Copy the whole link and paste it again.',
  errDamaged: 'That party code is damaged or cut short. Copy the whole link again.',
  errPin: 'Wrong PIN for this party.',
  errNoPin: 'Type your host PIN.',
  tooBig: 'This party is too big for one QR code. Make it smaller on the games step (see the meter there).',
  finishFailed: 'Could not save the party. Check every step and try again.',
};

const SAVE_DELAY_MS = 300;

export function mount(root, params) {
  const editMode = params.mode === wizardMode.edit;
  const title = editMode ? STR.editTitle : STR.newTitle;
  const abort = new AbortController();
  const dialogs = new Set();
  const retired = [];
  let disposed = false;
  let finished = false;
  let draft = null;
  let tried = false;
  let stepCleanup = null;
  let barWatch = null;
  let stepsEl = null;
  let stepsFrame = 0;
  let problemsBox = null;

  // The step ribbon is frosted only while it is stuck under the header (its top at the header's bottom).
  function paintSteps() {
    if (!stepsEl?.isConnected) return;
    const header = document.querySelector('.hdr')?.getBoundingClientRect().bottom ?? 0;
    stepsEl.classList.toggle(cls.covering, stepsEl.getBoundingClientRect().top <= header + 0.5 && scrollY > 0);
  }
  window.addEventListener(evt.scroll, () => {
    cancelAnimationFrame(stepsFrame);
    stepsFrame = requestAnimationFrame(paintSteps);
  }, { passive: true, signal: abort.signal });

  const autosave = createAutosave({
    snapshot: () => (draft ? clone(draft) : null),
    persist: (data) => {
      if (data && !finished) setDraft(data);
    },
    delayMs: SAVE_DELAY_MS,
    onError: () => {},
    signal: abort.signal,
  });

  function track(handle, open) {
    if (open) dialogs.add(handle);
    else dialogs.delete(handle);
  }

  function currentProblems() {
    if (draft.step !== 'finish') return validateStep(draft, draft.step);
    return Object.values(validateDraft(draft)).flat();
  }

  function refreshProblems() {
    if (!problemsBox) return;
    problemsBox.replaceChildren(tried ? problemList(currentProblems()) : '');
  }

  function change() {
    autosave.schedule();
    refreshProblems();
  }

  function start(next) {
    draft = next;
    setDraft(clone(draft));
    applyTheme(draft.party.theme, draft.party.style);
    renderStep();
  }

  function reachable(step) {
    const at = STEPS.indexOf(step);
    if (at <= STEPS.indexOf(draft.step)) return true;
    return STEPS.slice(0, at).every((s) => !validateStep(draft, s).length);
  }

  function go(step) {
    draft.step = step;
    tried = false;
    autosave.schedule();
    autosave.flush();
    renderStep();
    window.scrollTo(0, 0);
  }

  function showProblems() {
    tried = true;
    refreshProblems();
    problemsBox?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  const onNext = () => {
    if (validateStep(draft, draft.step).length) {
      showProblems();
      return;
    }
    go(STEPS[STEPS.indexOf(draft.step) + 1]);
  };

  const onBack = () => {
    const at = STEPS.indexOf(draft.step);
    if (at > 0) go(STEPS[at - 1]);
    else if (draft.editing) location.hash = routes.party(draft.party.id);
  };

  async function finish(btn) {
    const bad = firstInvalidStep(draft);
    if (bad) {
      if (bad !== draft.step) go(bad);
      showProblems();
      return;
    }
    btn.disabled = true;
    btn.lastChild.textContent = STR.finishing;
    const restore = () => {
      btn.disabled = false;
      btn.lastChild.textContent = STR.finish;
    };
    try {
      const party = cleanParty(draft.party);
      const pin = normalizeCode(draft.pin);
      const code = await encodeParty(party, pin);
      if (disposed) return;
      if (usage(partyUrl(code)) > SIZE_MAX) {
        problemsBox.replaceChildren(problemList([STR.tooBig]));
        restore();
        return;
      }
      putParty(party.id, code, party.name, party.date, partyGlyph(party));
      setHostPin(party.id, pin);
      setLastPartyId(party.id);
      finished = true;
      autosave.cancel();
      clearDraft();
      celebrate();
      if (draft.editing) writePref('justEdited', party.id, { session: true });
      location.hash = routes.hostQr(party.id);
    } catch {
      if (disposed) return;
      problemsBox.replaceChildren(problemList([STR.finishFailed]));
      restore();
    }
  }

  async function resetDraft() {
    const ok = draft.editing
      ? await confirmDialog({ title: STR.discardTitle, message: STR.discardMessage, confirmLabel: STR.discardGo, danger: true })
      : await confirmDialog({ title: STR.startOverTitle, message: STR.startOverMessage, confirmLabel: STR.startOverGo, danger: true });
    if (!ok || disposed) return;
    finished = true;
    autosave.cancel();
    clearDraft();
    if (draft.editing) {
      location.hash = routes.party(draft.party.id);
      return;
    }
    finished = false;
    retired.length = 0;
    start(newDraft(newPartyId()));
  }

  function renderStep() {
    stepCleanup?.();
    stepCleanup = null;
    barWatch?.disconnect();
    barWatch = null;
    const step = draft.step;
    const reset = iconButton(draft.editing ? iconId.xmark : iconId.rotateLeft, draft.editing ? STR.discard : STR.startOver);
    reset.addEventListener(evt.click, resetDraft);
    const page = div(classes('page', 'stack', 'with-bar', 'wizard'));
    const steps = stepIndicator(step, reachable, go);
    page.append(steps);
    if (draft.editing) page.append(editWarning());

    let focus = null;
    if (step === 'setup') page.append(setupStep(draft, change));
    else if (step === 'theme') page.append(themeStep(draft, change));
    else if (step === 'guests') page.append(guestsStep(draft, change, { retired }));
    else if (step === 'games') {
      const games = gamesStep(draft, { change, retired, track });
      stepCleanup = games.dispose;
      page.append(games.el);
    } else {
      const fin = finishStep(draft, change);
      page.append(fin.el);
      const size = sizeMeter(() => draft);
      stepCleanup = size.dispose;
      page.append(size.el);
      focus = fin.focus;
    }
    problemsBox = div({ class: 'wizard-problem-box', 'aria-live': 'polite' });
    page.append(problemsBox);
    refreshProblems();

    const end = div({ class: 'wizard-end', 'aria-hidden': 'true' });
    page.append(end);

    const bar = footer('bar wizard-bar');
    const back = labeledButton(iconId.chevronLeft, STR.back, 'wizard-back');
    back.disabled = step === STEPS[0] && !draft.editing;
    back.addEventListener(evt.click, onBack);
    const last = step === STEPS[STEPS.length - 1];
    const next = last ? labeledButton(iconId.check, STR.finish) : labeledButton(null, STR.next);
    if (!last) next.append(icon(iconId.chevronRight)); // the arrow points the way: after the word
    next.classList.add(cls.active);
    next.addEventListener(evt.click, () => (last ? finish(next) : onNext()));
    bar.append(back, next);

    root.replaceChildren(screenHeader(title, draft.editing ? routes.party(draft.party.id) : routes.home, reset), page, bar);
    watchBar(bar, end);
    stepsEl = steps;
    paintSteps();
    focus?.();
  }

  // The bar's frosted backdrop shows only while page content runs underneath it: the end marker
  // (after the last content) is hidden behind or below the buttons.
  function watchBar(bar, end) {
    if (!globalThis.IntersectionObserver) return;
    const top = bar.querySelector('.btn')?.getBoundingClientRect().top ?? innerHeight;
    const cover = Math.max(0, Math.round(innerHeight - top));
    barWatch = new IntersectionObserver(([entry]) => {
      bar.classList.toggle(cls.covering, !entry.isIntersecting);
    }, { rootMargin: `0px 0px -${cover}px 0px` });
    barWatch.observe(end);
  }

  function showPaste(stored) {
    applyTheme(0);
    const page = div(classes('page', 'stack', 'wizard'));
    const text = textarea({ class: 'field wizard-paste', rows: 4, placeholder: STR.pastePlaceholder, 'aria-label': STR.pasteLabel, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const pin = codeField(STR.pinPlaceholder, 6);
    const errorId = newId('err');
    const error = p({ class: 'text-danger', id: errorId, role: 'alert' });
    error.hidden = true;
    text.setAttribute('aria-describedby', errorId);
    pin.setAttribute('aria-describedby', errorId);
    const openBtn = labeledButton(iconId.fileImport, STR.open, 'primary');

    function fail(message, field) {
      error.textContent = message;
      error.hidden = false;
      for (const node of [text, pin]) {
        node.classList.toggle(cls.over, field === node);
        if (field === node) node.setAttribute('aria-invalid', 'true');
        else node.removeAttribute('aria-invalid');
      }
      openBtn.disabled = false;
      openBtn.lastChild.textContent = STR.open;
    }

    const onOpen = async () => {
      if (!text.value.trim()) return fail(STR.errEmpty, text);
      const code = extractCode(text.value);
      if (!code) return fail(STR.errNotLink, text);
      if (!normalizeCode(pin.value)) return fail(STR.errNoPin, pin);
      openBtn.disabled = true;
      openBtn.lastChild.textContent = STR.opening;
      let opened;
      try {
        opened = await openParty(code);
      } catch {
        if (!disposed) fail(STR.errDamaged, text);
        return undefined;
      }
      const host = await opened.asHost(pin.value);
      if (disposed) return undefined;
      if (!host) {
        pin.value = '';
        pin.focus();
        return fail(STR.errPin, pin);
      }
      if (stored && !stored.editing) {
        const ok = await confirmReplaceDraft(stored, {
          title: STR.replaceTitle,
          message: STR.replaceMessage(stored.party.name.trim() || STR.untitled),
          confirmLabel: STR.replaceGo,
        });
        if (disposed) return undefined;
        if (!ok) return fail('', null);
      }
      start(draftFromParty(host, pin.value));
      return undefined;
    };

    openBtn.addEventListener(evt.click, onOpen);
    pin.addEventListener(evt.keydown, (e) => {
      if (e.key !== keys.enter) return;
      e.preventDefault();
      onOpen();
    });

    page.append(
      pageField(STR.pasteLabel, text, STR.pasteIntro),
      pageField(STR.pin, pin),
      error,
      openBtn,
    );

    const saved = listParties().filter((x) => getPartyCode(x.id));
    if (saved.length) {
      const list = div('stack tight');
      for (const party of saved) {
        list.append(card({
          glyph: '🎉',
          title: party.name || party.id,
          onClick: () => {
            text.value = partyUrl(getPartyCode(party.id));
            pin.value = getHostPin(party.id) ?? '';
            error.hidden = true;
            (pin.value ? openBtn : pin).focus();
          },
        }));
      }
      page.append(tipLabel(STR.saved, STR.savedHint), list);
    }

    root.replaceChildren(screenHeader(title, routes.home), page);
    text.focus();
  }

  async function enter() {
    const stored = reviveDraft(getDraft());
    if (editMode) {
      if (stored?.editing) start(stored);
      else showPaste(stored);
      return;
    }
    if (!stored) {
      start(newDraft(newPartyId()));
      return;
    }
    if (!stored.editing) {
      // A draft with nothing in it yet starts over on Party Setup, whatever step it was left on.
      start(hasUnfinishedDraft(stored) ? stored : newDraft(newPartyId()));
      return;
    }
    applyTheme(0);
    root.replaceChildren(screenHeader(title, routes.home), div('page status', strings.loading));
    const ok = await confirmDialog({
      title: STR.editingTitle,
      message: STR.editingMessage(stored.party.name.trim() || STR.untitled),
      confirmLabel: STR.editingGo,
      danger: true,
    });
    if (disposed) return;
    if (!ok) {
      location.hash = routes.editParty;
      return;
    }
    clearDraft();
    start(newDraft(newPartyId()));
  }

  enter();

  return () => {
    disposed = true;
    for (const handle of [...dialogs]) handle.close(true);
    dialogs.clear();
    stepCleanup?.();
    barWatch?.disconnect();
    if (draft && !finished) autosave.flush();
    cancelAnimationFrame(stepsFrame);
    abort.abort();
  };
}
