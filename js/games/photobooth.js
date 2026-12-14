import { openCamera } from '../core/camera.js';
import { canvas, cls, div, img, labeledButton, iconButton, p, plainButton, span, video, replayClass } from '../core/dom.js';
import { evt } from '../core/events.js';
import { TIMING } from '../core/feel.js';
import { urlKeeper } from '../core/files.js';
import { iconId } from '../core/icons.js';
import { celebrate, feel } from '../data/juice.js';
import { THEMES, activeStyle } from '../data/theme.js';
import { liveRegion } from '../ui/game-kit.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { partyLogo } from '../ui/party-logo.js';
import { textField } from '../ui/controls.js';
import { modalRow } from '../ui/rows.js';
import { toast } from '../ui/toast.js';
import { renderKeepsake, saveKeepsake } from './photobooth-share.js';
import {
  MAX_CAPTION,
  MAX_PHOTOS,
  PHOTO_QUALITY,
  boothState,
  captionOf,
  captureSize,
  defFromCaption,
  photosOf,
  reelDone,
  reelFull,
  removePhoto,
  summaryText,
  validateDef,
  progress,
} from './photobooth-logic.js';

const STR = {
  captionLabel: 'Caption On The Print (Optional)',
  captionPlaceholder: 'e.g. Merry Christmas!',
  tooLong: `Keep the caption to ${MAX_CAPTION} characters or fewer`,
  preview: 'Camera preview',
  start: 'Start Camera',
  startHint: 'Strike a pose! One tap takes 3 photos in a row.',
  starting: 'Starting the camera…',
  insecure: 'The camera only works on a secure page. Open the party link again from the QR code.',
  unsupported: 'This browser cannot use the camera. Try Safari or Chrome.',
  blocked: 'The camera is blocked. Allow camera access for this site in your browser settings, then try again.',
  noCamera: 'No camera was found on this device.',
  busy: 'The camera is busy in another app. Close it and try again.',
  retry: 'Try Again',
  shutter: 'Take Photos',
  countAnnounce: 'Taking a photo in 3 seconds',
  taken: (n) => `Photo ${n} of ${MAX_PHOTOS} taken`,
  nextPose: 'Next pose!',
  addedToAlbum: 'Your print was added to your Party Album.',
  viewAlbum: 'View Album',
  developing: 'Developing your strip…',
  stripReady: 'Your photo strip is ready',
  stripAlt: 'Your photo strip',
  failed: 'Could not make the picture. Try again.',
  startOver: 'Start Over',
  startOverTitle: 'Start Over?',
  startOverMessage: 'This clears your 3 photos so you can take new ones. Save your strip first if you want to keep it.',
  saved: 'Saved',
  photoOpen: (n) => `Photo ${n} of ${MAX_PHOTOS}, open`,
  cameraReady: 'Camera ready',
  flip: 'Switch Camera',
  count: (n) => `${n}/${MAX_PHOTOS}`,
  photo: (n) => `Photo ${n}`,
  empty: (n) => `Empty slot ${n}`,
  delete: 'Delete',
  deleted: 'Photo deleted',
  undo: 'Undo',
  save: 'Save Image',
  fallbackTitle: 'Party Time!',
};

const FACING = Object.freeze({ user: 'user', environment: 'environment' });
const COUNTDOWN = [3, 2, 1];
const TICK_MS = 900;
const NEXT_MS = 1100; // the pause between shots, to change pose
const SLIDE_MS = 420;
const STRIP_MS = 700;
const DROP_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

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
  let camera = null; // { stream, stop() } while the camera is on
  let starting = false; // a camera is being opened
  let facing = FACING.user;
  let mirrored = true;
  let resume = false;
  let busy = false;
  let saved = Boolean(ctx.state?.d);
  let stored = true; // the last save fit in storage
  let reel = reelDone(ctx.state);
  let disposed = false;
  let timer = 0;
  let openDialog = null;
  let showing = false; // the finished strip is on screen in place of the camera
  let saving = false;
  let strip = null; // the drawn strip Blob
  let job = 0;
  const urls = urlKeeper();
  const controller = new AbortController();
  const { signal } = controller;
  const title = ctx.partyName?.trim() || STR.fallbackTitle;
  const caption = captionOf(ctx.def);
  const hold = (id) => { timer = id; };

  const box = div('photobooth');
  const stage = div('photobooth-stage');
  const view = video({ class: 'photobooth-video', playsinline: '', muted: '', autoplay: '', 'aria-label': STR.preview });
  view.muted = true;
  view.playsInline = true;
  const panel = div({ class: 'photobooth-panel', role: 'status' });
  const countNode = div({ class: 'photobooth-count', 'aria-hidden': 'true' });
  const live = liveRegion();
  const flash = div('photobooth-flash');
  const screenFlash = div({ class: 'photobooth-screen-flash', 'aria-hidden': 'true' });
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
  // Start Camera and Try Again sit where the shutter goes, under the preview, until the camera is on.
  const center = div('photobooth-center');
  const actionSlot = div('photobooth-action');
  center.append(shutter, actionSlot);
  controls.append(left, center, right);

  const thumbs = div('photobooth-thumbs');
  const logoTile = div({ class: 'photobooth-thumb photobooth-card', 'aria-hidden': 'true' });
  logoTile.append(partyLogo(pageParty(title), { size: 'sm' }));
  const saveBtn = labeledButton(iconId.download, STR.save, 'primary photobooth-save game-focus');
  const againBtn = labeledButton(iconId.rotateLeft, STR.startOver, 'photobooth-save game-focus');
  const stripImg = img({ class: 'photobooth-strip', alt: STR.stripAlt });
  const stripNote = p('photobooth-msg muted', STR.developing);
  const stripFrame = div('photobooth-strip-frame');
  stripFrame.append(stripImg);
  const actions = div('photobooth-actions');
  actions.append(saveBtn, againBtn);
  const result = div('photobooth-result');
  result.hidden = true;
  result.append(stripFrame, stripNote, actions);
  box.append(stage, controls, thumbs, result);
  root.replaceChildren(box);

  // A failed save (storage full) is reported by the game screen, which offers Free Up Space.
  function persist() {
    reel = reel || photos.length >= MAX_PHOTOS;
    try {
      stored = ctx.save(boothState(photos, { saved, reel })) !== false;
    } catch {
      stored = false;
    }
  }

  function markSaved() {
    if (saved) return;
    saved = true;
    persist();
  }

  function updateControls() {
    const on = Boolean(camera);
    shutter.disabled = !on || busy;
    flipBtn.hidden = !on || !flipBtn.dataset.many;
    flipBtn.disabled = busy;
    badge.textContent = STR.count(photos.length);
  }

  function updateResult() {
    saveBtn.disabled = !strip || saving;
    againBtn.disabled = saving;
  }

  // The finished strip replaces the camera: draws it (once per reel) and shows it with Save Image and Start Over.
  // Resolves true once the strip is on screen.
  async function showStrip(entrance) {
    showing = true;
    stage.hidden = true;
    controls.hidden = true;
    thumbs.hidden = true;
    result.hidden = false;
    strip = null;
    stripImg.removeAttribute('src');
    stripNote.hidden = false;
    stripNote.className = 'photobooth-msg muted';
    stripNote.textContent = STR.developing;
    updateResult();
    const mine = ++job;
    try {
      const blob = await renderKeepsake({ photos, title, caption });
      if (mine !== job || disposed) return false;
      strip = blob;
      stripImg.src = urls.make(blob);
      stripNote.hidden = true;
      if (entrance) {
        animate(stripFrame, [
          { transform: 'translateY(-60%)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ], STRIP_MS, DROP_EASING);
      }
      live.say(STR.stripReady);
    } catch {
      if (mine !== job || disposed) return false;
      stripNote.className = 'photobooth-msg text-danger';
      stripNote.textContent = STR.failed;
      updateResult();
      return false;
    }
    updateResult();
    return true;
  }

  function showCamera() {
    showing = false;
    job++;
    strip = null;
    urls.revokeAll();
    stripImg.removeAttribute('src');
    result.hidden = true;
    stage.hidden = false;
    controls.hidden = false;
    thumbs.hidden = false;
    renderThumbs();
  }

  function renderPanel(message, { action = null, danger = false } = {}) {
    panel.hidden = !message;
    panel.replaceChildren(...(message ? [p(danger ? 'photobooth-msg text-danger' : 'photobooth-msg', message)] : []));
    actionSlot.replaceChildren(...(action ? [action] : []));
    shutter.hidden = Boolean(action);
  }

  function startButton(label) {
    const b = labeledButton(iconId.play, label, 'primary photobooth-start game-focus');
    b.addEventListener(evt.click, () => startCamera());
    return b;
  }

  function stopCamera() {
    camera?.stop();
    camera = null;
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
    if (camera || starting || disposed || showing) return;
    renderPanel(STR.starting);
    starting = true;
    let opened;
    try {
      opened = await openCamera({ facing, width: 1280, height: 960 });
    } finally {
      starting = false;
    }
    if (opened.error) {
      if (disposed) return;
      if (opened.error === 'insecure' || opened.error === 'unsupported') {
        renderPanel(STR[opened.error], { danger: true });
        return;
      }
      const message = opened.error === 'notFound' ? STR.noCamera : opened.error === 'blocked' ? STR.blocked : STR.busy;
      renderPanel(message, { action: startButton(STR.retry), danger: true });
      updateControls();
      return;
    }
    if (disposed || document.hidden) {
      opened.stop();
      resume = !disposed;
      return;
    }
    camera = opened;
    const actual = camera.stream.getVideoTracks()[0]?.getSettings?.().facingMode;
    mirrored = actual ? actual !== FACING.environment : facing === FACING.user;
    view.classList.toggle('photobooth-mirror', mirrored);
    view.srcObject = camera.stream;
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
    if (!camera || !w || !h) return null;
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

  function renderThumbs(motion = false) {
    const nodes = Array.from({ length: MAX_PHOTOS }, (_, i) => (photos[i]
      ? thumbNode(photos[i], i)
      : div({ class: 'photobooth-thumb photobooth-slot', role: 'img', 'aria-label': STR.empty(i + 1) }, String(i + 1))));
    thumbs.replaceChildren(...nodes, logoTile);
    updateControls();
    if (!motion || !photos.length) return;
    const last = nodes[photos.length - 1];
    animate(last, [
      { transform: 'translateY(-120%) scale(0.4)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], SLIDE_MS, DROP_EASING);
  }

  function flashNow() {
    replayClass(flash, cls.active);
  }

  // One countdown and one photo. False when the camera went away (phone locked, screen left) before the shot.
  async function takeShot() {
    live.say(STR.countAnnounce);
    for (const n of COUNTDOWN) {
      if (disposed || !camera) break;
      countNode.replaceChildren(span('photobooth-count-num', String(n)));
      feel('tick');
      await sleep(TICK_MS, hold);
    }
    countNode.replaceChildren();
    const url = !disposed && grab();
    if (!url) return false;
    photos = [...photos, url].slice(-MAX_PHOTOS);
    persist();
    if (reelFull(photos)) return true;
    flashNow();
    feel('stamp');
    renderThumbs(true);
    live.say(`${STR.taken(photos.length)}. ${STR.nextPose}`);
    await sleep(TIMING.flash, hold);
    if (!disposed) flash.classList.remove(cls.active);
    return true;
  }

  // The reel is full: the whole screen flashes, the jingle plays and the strip replaces the camera.
  async function finishReel() {
    replayClass(screenFlash, cls.active);
    feel('complete');
    stopCamera();
    showStrip(true).then((ready) => {
      if (ready && stored && ctx.albumHref && !disposed) toast(STR.addedToAlbum, { label: STR.viewAlbum, run: () => { location.hash = ctx.albumHref; } });
    });
    await sleep(TIMING.flash, hold);
    if (!disposed) screenFlash.classList.remove(cls.active);
  }

  // One tap fills the rest of the reel: countdown, photo, a short pause to change pose, and again.
  const onShutter = async () => {
    if (busy || !camera) return;
    busy = true;
    feel('tap');
    updateControls();
    while (!disposed && camera && !reelFull(photos)) {
      if (!(await takeShot()) || reelFull(photos)) break;
      countNode.replaceChildren(span('photobooth-count-word', STR.nextPose));
      await sleep(NEXT_MS, hold);
      countNode.replaceChildren();
    }
    busy = false;
    if (disposed) return;
    if (reelFull(photos)) finishReel();
    else updateControls();
  };

  const onFlip = () => {
    if (busy) return;
    feel('tap');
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
    if (busy) return;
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

  const onSave = async () => {
    if (!strip || saving) return;
    saving = true;
    updateResult();
    let outcome = 'cancelled';
    try {
      outcome = await saveKeepsake(strip, title);
    } catch {
      outcome = 'cancelled';
    }
    saving = false;
    if (disposed) return;
    updateResult();
    if (outcome === 'cancelled') return;
    markSaved();
    celebrate();
    if (outcome === 'saved') toast(STR.saved);
  };

  const onStartOver = async () => {
    if (saving) return;
    const ok = await confirmDialog({ title: STR.startOverTitle, message: STR.startOverMessage, confirmLabel: STR.startOver, danger: true });
    if (!ok || disposed || !showing) return;
    photos = [];
    persist();
    showCamera();
    startCamera();
  };

  const onVisibility = () => {
    if (document.hidden) {
      if (camera) {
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
  saveBtn.addEventListener(evt.click, onSave);
  againBtn.addEventListener(evt.click, onStartOver);
  document.addEventListener(evt.visibilitychange, onVisibility, { signal });
  window.addEventListener(evt.pagehide, () => stopCamera(), { signal });

  document.body.append(screenFlash);
  renderPanel(STR.startHint, { action: startButton(STR.start) });
  renderThumbs();
  if (reelFull(photos)) showStrip(false);

  (async () => {
    try {
      if (showing) return;
      const status = await navigator.permissions?.query({ name: 'camera' });
      if (status?.state === 'granted' && !disposed) startCamera();
    } catch {
      // Permission query is best effort; the Start button still works.
    }
  })();

  return () => {
    disposed = true;
    clearTimeout(timer);
    job++;
    urls.revokeAll();
    screenFlash.remove();
    controller.abort();
    stopCamera();
    openDialog?.close();
  };
}

export function done(def, state) {
  return Boolean(state?.d) || reelDone(state);
}

function progressOf(def, state) {
  return progress(state);
}

export default {
  type: 'photobooth',
  done,
  progress: progressOf,
  label: 'Photo Booth',
  icon: '📸',
  blank,
  validate,
  editor,
  play,
  answerKey: () => null,
  summary,
};
