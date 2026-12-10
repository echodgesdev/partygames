import { canvas, cls, div, img, labeledButton, iconButton, p, plainButton, span, video } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { celebrate, feel } from '../data/juice.js';
import { THEMES, activeStyle } from '../data/theme.js';
import { liveRegion } from '../components/game-kit.js';
import { openModal } from '../components/modal.js';
import { partyLogo } from '../components/party-logo.js';
import { textField } from '../components/controls.js';
import { modalRow } from '../components/rows.js';
import { toast } from '../components/toast.js';
import { createSharer } from './photobooth-share.js';
import {
  LAYOUTS,
  MAX_CAPTION,
  MAX_PHOTOS,
  PHOTO_QUALITY,
  addPhoto,
  captionOf,
  captureSize,
  completesReel,
  defFromCaption,
  photosOf,
  removePhoto,
  summaryText,
  validateDef,
} from './photobooth-logic.js';

const STR = {
  help: `Guests take up to ${MAX_PHOTOS} photos on their own phone to remember the night, then save them as a film strip or collage with the party name, your caption and the date. Photos stay on each guest's phone.`,
  captionLabel: 'Caption On The Strip (Optional)',
  captionPlaceholder: 'e.g. Merry Christmas!',
  tooLong: `Keep the caption under ${MAX_CAPTION} characters`,
  preview: 'Camera preview',
  start: 'Start Camera',
  startHint: 'Strike a pose! Open the camera to take your photos.',
  starting: 'Starting the camera…',
  insecure: 'The camera only works on a secure (https) page. Open the party link again from the QR code.',
  unsupported: 'This browser cannot use the camera. Try Safari or Chrome.',
  blocked: 'The camera is blocked. Allow camera access for this site in your browser settings, then try again.',
  noCamera: 'No camera was found on this device.',
  busy: 'The camera is busy in another app. Close it and try again.',
  retry: 'Try Again',
  shutter: 'Take Photo',
  countAnnounce: 'Taking photo in 3 seconds',
  taken: (n) => `Photo ${n} of ${MAX_PHOTOS} taken`,
  reelFull: 'Reel full. Photos are ready to save.',
  photoOpen: (n) => `Photo ${n} of ${MAX_PHOTOS}, open`,
  cameraReady: 'Camera ready',
  flip: 'Switch Camera',
  count: (n) => `${n}/${MAX_PHOTOS}`,
  full: 'Taking another replaces the oldest',
  replaced: 'Oldest photo replaced',
  photo: (n) => `Photo ${n}`,
  empty: (n) => `Empty slot ${n}`,
  delete: 'Delete',
  deleted: 'Photo deleted',
  undo: 'Undo',
  save: 'Save Strip',
  storageFull: 'This phone is out of space for photos, so the newest may not be kept after you leave. You can still save your strip now.',
  fallbackTitle: 'Party Time!',
};

const FACING = Object.freeze({ user: 'user', environment: 'environment' });
const COUNTDOWN = [3, 2, 1];
const TICK_MS = 900;
const FLASH_MS = 450;
const SLIDE_MS = 420;
const DROP_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const ERR_NOT_FOUND = new Set(['NotFoundError', 'OverconstrainedError', 'DevicesNotFoundError']);
const ERR_BLOCKED = new Set(['NotAllowedError', 'SecurityError', 'PermissionDeniedError']);

function blank() {
  return {};
}

function validate(def) {
  return validateDef(def).long ? [STR.tooLong] : [];
}

function summary(def, state) {
  return summaryText(state);
}

function editor(def, onChange) {
  const box = div('stack tight photobooth-editor');
  const field = textField(STR.captionPlaceholder, 'photobooth-caption', { maxlength: MAX_CAPTION, autocomplete: 'off', 'aria-label': STR.captionLabel });
  field.value = captionOf(def);
  field.addEventListener(evt.input, () => onChange(defFromCaption(field.value)));
  box.append(span('section-label', STR.captionLabel), field);
  return box;
}

function sleep(ms, hold) {
  return new Promise((resolve) => {
    hold(setTimeout(resolve, ms));
  });
}

function reducedMotion() {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// The party as the page shows it (theme and custom style), for the logo tile at the end of the reel.
function pageParty(name) {
  const index = THEMES.findIndex((t) => t.id === document.documentElement.dataset.theme);
  return { name, theme: Math.max(0, index), style: activeStyle() ?? undefined };
}

function animate(node, frames, ms, easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)') {
  if (reducedMotion() || !node.animate) return null;
  return node.animate(frames, { duration: ms, easing });
}

// --- Play ---------------------------------------------------------------------

function play(root, ctx) {
  let photos = photosOf(ctx.state);
  let stream = null;
  let facing = FACING.user;
  let mirrored = true;
  let resume = false;
  let busy = false;
  let warned = false;
  let saved = Boolean(ctx.state?.d);
  let disposed = false;
  let timer = 0;
  let layout = LAYOUTS.strip;
  let openDialog = null;
  const controller = new AbortController();
  const { signal } = controller;
  const title = ctx.partyName?.trim() || STR.fallbackTitle;
  const caption = captionOf(ctx.def);
  const hold = (id) => { timer = id; };
  const sharer = createSharer({ root, signal, isDisposed: () => disposed });

  const box = div('photobooth');
  const stage = div('photobooth-stage');
  const view = video({ class: 'photobooth-video', playsinline: '', muted: '', autoplay: '', 'aria-label': STR.preview });
  view.muted = true;
  view.playsInline = true;
  const panel = div({ class: 'photobooth-panel', role: 'status' });
  const countNode = div({ class: 'photobooth-count', 'aria-hidden': 'true' });
  const live = liveRegion();
  const flash = div('photobooth-flash');
  stage.append(view, panel, countNode, flash, live.el);

  const badge = span('badge photobooth-badge');
  const shutter = plainButton(span('photobooth-shutter-dot'), 'photobooth-shutter game-focus');
  shutter.setAttribute('aria-label', STR.shutter);
  shutter.title = STR.shutter;
  const flipBtn = iconButton(iconId.rotateLeft, STR.flip, 'photobooth-flip game-focus');
  const controls = div('photobooth-controls');
  const left = div('photobooth-side');
  const right = div('photobooth-side');
  left.append(badge);
  right.append(flipBtn);
  controls.append(left, shutter, right);

  const thumbs = div('photobooth-thumbs');
  const logoTile = div({ class: 'photobooth-thumb photobooth-card', 'aria-hidden': 'true' });
  logoTile.append(partyLogo(pageParty(title), { size: 'sm' }));
  const note = p('photobooth-note');
  const saveBtn = labeledButton(iconId.download, STR.save, 'primary photobooth-save game-focus');
  box.append(stage, controls, thumbs, note, saveBtn);
  root.replaceChildren(box);

  function persist() {
    let ok = true;
    try {
      ok = ctx.save(saved ? { p: photos, d: 1 } : { p: photos }) !== false;
    } catch {
      ok = false;
    }
    if (!ok && !warned) {
      warned = true;
      toast(STR.storageFull);
    }
  }

  function markSaved() {
    if (saved) return;
    saved = true;
    persist();
  }

  function updateControls() {
    const on = Boolean(stream);
    shutter.disabled = !on || busy;
    flipBtn.hidden = !on || !flipBtn.dataset.many;
    flipBtn.disabled = busy;
    badge.textContent = STR.count(photos.length);
    note.textContent = photos.length >= MAX_PHOTOS ? STR.full : '';
    saveBtn.disabled = !photos.length || busy;
  }

  function renderPanel(message, { action = null, danger = false } = {}) {
    panel.hidden = !message && !action;
    const text = p(danger ? 'photobooth-msg text-danger' : 'photobooth-msg', message ?? '');
    panel.replaceChildren(...(message ? [text] : []), ...(action ? [action] : []));
  }

  function startButton(label) {
    const b = labeledButton(iconId.play, label, 'primary photobooth-start game-focus');
    b.addEventListener(evt.click, () => startCamera());
    return b;
  }

  function stopCamera() {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    view.srcObject = null;
    stage.classList.remove(cls.active);
  }

  async function countCameras() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const many = devices.filter((d) => d.kind === 'videoinput').length > 1;
      if (many) flipBtn.dataset.many = '1';
      else delete flipBtn.dataset.many;
    } catch {
      delete flipBtn.dataset.many;
    }
    if (!disposed) updateControls();
  }

  async function startCamera() {
    if (stream || disposed) return;
    if (globalThis.isSecureContext === false) {
      renderPanel(STR.insecure, { danger: true });
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      renderPanel(STR.unsupported, { danger: true });
      return;
    }
    renderPanel(STR.starting);
    let next;
    try {
      next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
    } catch (err) {
      if (disposed) return;
      const name = err?.name ?? '';
      const message = ERR_NOT_FOUND.has(name) ? STR.noCamera : ERR_BLOCKED.has(name) ? STR.blocked : STR.busy;
      renderPanel(message, { action: startButton(STR.retry), danger: true });
      updateControls();
      return;
    }
    if (disposed || document.hidden) {
      next.getTracks().forEach((track) => track.stop());
      resume = !disposed;
      return;
    }
    stream = next;
    const actual = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
    mirrored = actual ? actual !== FACING.environment : facing === FACING.user;
    view.classList.toggle('photobooth-mirror', mirrored);
    view.srcObject = stream;
    view.play().catch(() => {});
    stage.classList.add(cls.active);
    renderPanel(null);
    updateControls();
    live.say(STR.cameraReady);
    countCameras();
  }

  function grab() {
    const w = view.videoWidth;
    const h = view.videoHeight;
    if (!stream || !w || !h) return null;
    const { crop, width, height } = captureSize(w, h);
    const board = canvas();
    board.width = width;
    board.height = height;
    const pen = board.getContext('2d');
    if (mirrored) {
      pen.translate(width, 0);
      pen.scale(-1, 1);
    }
    pen.drawImage(view, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);
    return board.toDataURL('image/jpeg', PHOTO_QUALITY);
  }

  function thumbNode(url, i) {
    const b = plainButton(img({ src: url, alt: '' }), 'photobooth-thumb game-focus');
    b.setAttribute('aria-label', STR.photoOpen(i + 1));
    b.title = STR.photoOpen(i + 1);
    b.addEventListener(evt.click, () => openPhoto(i));
    return b;
  }

  function renderThumbs(motion = null, gone = null) {
    const nodes = Array.from({ length: MAX_PHOTOS }, (_, i) => (photos[i]
      ? thumbNode(photos[i], i)
      : div({ class: 'photobooth-thumb photobooth-slot', role: 'img', 'aria-label': STR.empty(i + 1) }, String(i + 1))));
    thumbs.replaceChildren(...nodes, logoTile);
    updateControls();
    if (!motion) return;
    const last = nodes[photos.length - 1];
    animate(last, [
      { transform: 'translateY(-120%) scale(0.4)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], SLIDE_MS, DROP_EASING);
    if (motion !== 'shift') return;
    const step = nodes[1].offsetLeft - nodes[0].offsetLeft;
    nodes.slice(0, -1).forEach((node) => animate(node, [
      { transform: `translateX(${step}px)` },
      { transform: 'none' },
    ], SLIDE_MS));
    if (!gone || reducedMotion()) return;
    const ghost = div('photobooth-thumb photobooth-ghost');
    ghost.append(img({ src: gone, alt: '' }));
    thumbs.append(ghost);
    const run = animate(ghost, [
      { transform: 'none', opacity: 1 },
      { transform: `translateX(${-step}px) scale(0.6)`, opacity: 0 },
    ], SLIDE_MS);
    if (run) run.onfinish = () => ghost.remove();
    else ghost.remove();
  }

  function flashNow() {
    flash.classList.remove(cls.active);
    void flash.offsetWidth;
    flash.classList.add(cls.active);
  }

  const onShutter = async () => {
    if (busy || !stream) return;
    busy = true;
    feel('tap');
    updateControls();
    live.say(STR.countAnnounce);
    for (const n of COUNTDOWN) {
      countNode.replaceChildren(span('photobooth-count-num', String(n)));
      feel('tick');
      await sleep(TICK_MS, hold);
      if (disposed) return;
    }
    countNode.replaceChildren();
    const url = grab();
    busy = false;
    if (!url) {
      updateControls();
      return;
    }
    flashNow();
    feel('stamp');
    const gone = photos.length >= MAX_PHOTOS ? photos[0] : null;
    const before = photos.length;
    const result = addPhoto(photos, url);
    photos = result.photos;
    persist();
    renderThumbs(result.dropped ? 'shift' : 'add', gone);
    if (completesReel(before, photos.length)) celebrate();
    if (result.dropped) note.textContent = STR.replaced;
    live.say(completesReel(before, photos.length) ? `${STR.taken(photos.length)}. ${STR.reelFull}` : result.dropped ? `${STR.taken(photos.length)}. ${STR.replaced}` : STR.taken(photos.length));
    await sleep(FLASH_MS, hold);
    if (!disposed) flash.classList.remove(cls.active);
  };

  const onFlip = () => {
    if (busy) return;
    facing = facing === FACING.user ? FACING.environment : FACING.user;
    stopCamera();
    startCamera();
  };

  function deletePhoto(index) {
    const removed = photos[index];
    photos = removePhoto(photos, index);
    persist();
    renderThumbs();
    toast(STR.deleted, {
      label: STR.undo,
      run: () => {
        if (disposed) return;
        const next = [...photos];
        next.splice(index, 0, removed);
        photos = next.slice(-MAX_PHOTOS);
        persist();
        renderThumbs();
      },
    });
  }

  function openPhoto(index) {
    const big = div('photobooth-big');
    big.append(img({ src: photos[index], alt: STR.photo(index + 1) }));
    const del = labeledButton(iconId.trashCan, STR.delete, 'danger');
    const modal = openModal(STR.photo(index + 1), modalRow(null, big), modalRow(null, del));
    openDialog = modal;
    del.addEventListener(evt.click, () => {
      modal.close();
      deletePhoto(index);
    });
    modal.addEventListener(evt.close, () => {
      if (openDialog === modal) openDialog = null;
    });
  }

  function openSave() {
    const modal = sharer.openSave({ photos, layout, title, caption, onLayout: (id) => { layout = id; }, onSaved: markSaved });
    openDialog = modal;
    modal.addEventListener(evt.close, () => {
      if (openDialog === modal) openDialog = null;
    });
  }

  const onVisibility = () => {
    if (document.hidden) {
      if (stream) {
        resume = true;
        stopCamera();
        updateControls();
      }
    } else if (resume) {
      resume = false;
      startCamera();
    }
  };

  shutter.addEventListener(evt.click, onShutter);
  flipBtn.addEventListener(evt.click, onFlip);
  saveBtn.addEventListener(evt.click, () => openSave());
  document.addEventListener(evt.visibilitychange, onVisibility, { signal });
  window.addEventListener(evt.pagehide, () => stopCamera(), { signal });

  renderPanel(STR.startHint, { action: startButton(STR.start) });
  renderThumbs();

  (async () => {
    try {
      const status = await navigator.permissions?.query({ name: 'camera' });
      if (status?.state === 'granted' && !disposed) startCamera();
    } catch {
      // Permission query is best effort; the Start button still works.
    }
  })();

  return () => {
    disposed = true;
    clearTimeout(timer);
    sharer.dispose();
    controller.abort();
    stopCamera();
    openDialog?.close();
  };
}

export function done(def, state) {
  return Boolean(state?.d) || photosOf(state).length >= MAX_PHOTOS;
}

export default {
  type: 'photobooth',
  done,
  label: 'Photo Booth',
  icon: '📸',
  help: STR.help,
  blank,
  validate,
  editor,
  play,
  answerKey: () => null,
  summary,
};
