import { canvas, cls, div, img, labeledButton, iconButton, p, plainButton, span, video } from '../core/dom.js';
import { evt } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { saveFile, safeFileName } from '../core/files.js';
import { dateStamp } from '../core/time.js';
import { celebrate, feel } from '../data/juice.js';
import { openModal } from '../components/modal.js';
import { textField } from '../components/controls.js';
import { drawPartyLogo } from '../components/party-logo.js';
import { choiceToggle, modalRow } from '../components/rows.js';
import { toast } from '../components/toast.js';
import {
  APPS,
  LAYOUTS,
  MAX_CAPTION,
  MAX_PHOTOS,
  PHOTO_QUALITY,
  addPhoto,
  appLink,
  appsFor,
  captionOf,
  captureSize,
  completesReel,
  confettiBits,
  coverCrop,
  defFromCaption,
  keepsakeLayout,
  photosOf,
  removePhoto,
  summaryText,
  validateDef,
} from './photobooth-logic.js';

const STR = {
  help: 'Guests take up to 4 photos on their own phone to remember the night, then save them as a film strip or collage with the party name, your caption and the date. Photos stay on each guest\'s phone.',
  captionLabel: 'Caption on the strip (optional)',
  captionPlaceholder: 'e.g. Merry Christmas!',
  tooLong: `Keep the caption under ${MAX_CAPTION} characters`,
  preview: 'Camera preview',
  start: 'Start camera',
  startHint: 'Strike a pose! Open the camera to take your photos.',
  starting: 'Starting the camera…',
  insecure: 'The camera only works on a secure (https) page. Open the party link again from the QR code.',
  unsupported: 'This browser cannot use the camera. Try Safari or Chrome.',
  blocked: 'The camera is blocked. Allow camera access for this site in your browser settings, then try again.',
  noCamera: 'No camera was found on this device.',
  busy: 'The camera is busy in another app. Close it and try again.',
  retry: 'Try again',
  shutter: 'Take photo',
  countAnnounce: 'Taking photo in 3 seconds',
  taken: (n) => `Photo ${n} of ${MAX_PHOTOS} taken`,
  reelFull: 'Reel full. Photos are ready to save.',
  photoOpen: (n) => `Photo ${n} of ${MAX_PHOTOS}, open`,
  shareTo: (app) => `Share to ${app}`,
  cameraReady: 'Camera ready',
  flip: 'Switch camera',
  count: (n) => `${n}/${MAX_PHOTOS}`,
  full: 'Taking another replaces the oldest',
  replaced: 'Oldest photo replaced',
  photo: (n) => `Photo ${n}`,
  empty: (n) => `Empty slot ${n}`,
  delete: 'Delete',
  deleted: 'Photo deleted',
  undo: 'Undo',
  save: 'Save strip',
  saveTitle: 'Save your keepsake',
  layoutLabel: 'Layout',
  strip: 'Film strip',
  collage: 'Collage',
  drawing: 'Making your keepsake…',
  saveImage: 'Save or share…',
  saveImageTitle: 'Opens your share sheet to reach any app, or saves the picture to this device',
  shareLabel: 'Share to',
  apps: { [APPS.instagram]: 'Instagram', [APPS.facebook]: 'Facebook', [APPS.whatsapp]: 'WhatsApp', [APPS.messages]: 'Messages' },
  copiedFor: (app) => `Picture copied. Paste it into ${app}.`,
  chooseApp: (app) => `Choose ${app} in the list`,
  print: 'Print',
  keepsakeAlt: 'Your photo keepsake',
  saved: 'Saved',
  failed: 'Could not make the picture. Try again.',
  storageFull: 'This phone is out of space for photos, so the newest may not be kept after you leave. You can still save your strip now.',
  fallbackTitle: 'Party time!',
  brand: 'Party Games',
  fileStrip: 'photo strip',
  fileCollage: 'collage',
};

const FACING = Object.freeze({ user: 'user', environment: 'environment' });
const COUNTDOWN = [3, 2, 1];
const TICK_MS = 900;
const FLASH_MS = 450;
const SLIDE_MS = 420;
const DROP_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const OUTPUT_QUALITY = 0.92;
const FONT_SPEC = '700 48px Fredoka';
const EVENT_AFTERPRINT = 'afterprint';
const APP_WAIT_MS = 1500;
const MIME = Object.freeze({ jpeg: 'image/jpeg', png: 'image/png' });
const MIN_TEXT = 0.45;
const CONFETTI = Object.freeze({ strip: 90, collage: 150 });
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

function animate(node, frames, ms, easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)') {
  if (reducedMotion() || !node.animate) return null;
  return node.animate(frames, { duration: ms, easing });
}

// --- Keepsake drawing ---------------------------------------------------------

function readTokens() {
  const style = getComputedStyle(document.documentElement);
  const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
  return {
    accent: read('--accent', '#29a9dc'),
    accent2: read('--accent-2', '#c6d74c'),
    onAccent: read('--on-accent', '#0a1219'),
    bg: read('--bg', '#0f1923'),
    ink: read('--nav-bg', '#0a1219'),
    paper: read('--nav-fg', '#ffffff'),
    spark: read('--warn', '#ffc43d'),
    font: read('--display', 'Fredoka, sans-serif'),
  };
}

function withAlpha(color, alpha) {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return color;
  const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = reject;
    picture.src = src;
  });
}

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}

function fitText(pen, text, { maxW, size }, weight, font) {
  let px = size;
  pen.font = `${weight} ${px}px ${font}`;
  while (pen.measureText(text).width > maxW && px > size * MIN_TEXT) {
    px -= 2;
    pen.font = `${weight} ${px}px ${font}`;
  }
  let out = text;
  while (pen.measureText(out).width > maxW && out.length > 1) out = `${out.slice(0, -2)}…`;
  return out;
}

function drawPhoto(pen, picture, box, radius) {
  const crop = coverCrop(picture.naturalWidth || picture.width, picture.naturalHeight || picture.height, box.w / box.h);
  pen.save();
  roundRect(pen, box.x, box.y, box.w, box.h, radius);
  pen.clip();
  pen.drawImage(picture, crop.sx, crop.sy, crop.sw, crop.sh, box.x, box.y, box.w, box.h);
  pen.restore();
}

function drawBackground(pen, plan, t, layout) {
  const grad = pen.createLinearGradient(0, 0, plan.width, plan.height);
  grad.addColorStop(0, t.accent2);
  grad.addColorStop(1, t.accent);
  pen.fillStyle = grad;
  pen.fillRect(0, 0, plan.width, plan.height);
  const glow = pen.createRadialGradient(plan.width / 2, 0, 0, plan.width / 2, 0, plan.width);
  glow.addColorStop(0, withAlpha(t.paper, 0.35));
  glow.addColorStop(1, withAlpha(t.paper, 0));
  pen.fillStyle = glow;
  pen.fillRect(0, 0, plan.width, plan.height);
  const colours = [withAlpha(t.paper, 0.7), withAlpha(t.spark, 0.85), withAlpha(t.onAccent, 0.25)];
  for (const [x, y, size, colour, shape] of confettiBits(plan.width, plan.height, CONFETTI[layout])) {
    pen.fillStyle = colours[colour];
    if (shape) {
      roundRect(pen, x, y, size * 1.4, size * 0.8, size * 0.3);
      pen.fill();
    } else {
      pen.beginPath();
      pen.arc(x, y, size / 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
  const inset = plan.width / 40;
  pen.strokeStyle = withAlpha(t.paper, 0.75);
  pen.lineWidth = plan.width / 200;
  roundRect(pen, inset, inset, plan.width - 2 * inset, plan.height - 2 * inset, inset * 1.5);
  pen.stroke();
}

// The party logo for the theme on a plate in the page colour, then the caption under it.
async function drawHeader(pen, plan, t, title, caption) {
  const box = caption ? plan.logo : plan.logoSolo;
  const pad = box.h * 0.08;
  pen.save();
  pen.shadowColor = withAlpha(t.ink, 0.3);
  pen.shadowBlur = box.h / 6;
  pen.shadowOffsetY = box.h / 30;
  pen.fillStyle = withAlpha(t.bg, 0.94);
  roundRect(pen, box.x, box.y, box.w, box.h, box.h / 5);
  pen.fill();
  pen.restore();
  await drawPartyLogo(pen, { name: title }, { x: box.x + pad, y: box.y + pad * 0.7, width: box.w - 2 * pad, height: box.h - 1.4 * pad });
  if (caption) {
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = t.onAccent;
    const line = fitText(pen, caption, plan.caption, 500, t.font);
    pen.fillText(line, plan.caption.x, plan.caption.y);
  }
}

function drawFooter(pen, plan, t, logo, date) {
  const f = plan.foot;
  pen.textBaseline = 'middle';
  pen.fillStyle = t.onAccent;
  let x = f.x;
  if (logo) {
    pen.save();
    pen.shadowColor = withAlpha(t.ink, 0.35);
    pen.shadowBlur = f.logo / 6;
    pen.drawImage(logo, x, f.y - f.logo / 2, f.logo, f.logo);
    pen.restore();
    x += f.logo + f.size * 0.4;
  }
  pen.textAlign = 'left';
  pen.font = `700 ${f.size}px ${t.font}`;
  pen.fillText(STR.brand, x, f.y);
  pen.textAlign = 'right';
  pen.font = `500 ${f.size}px ${t.font}`;
  pen.fillText(date, f.x + f.w, f.y);
}

function drawStrip(pen, plan, t, pictures) {
  const { band } = plan;
  pen.save();
  pen.shadowColor = withAlpha(t.ink, 0.45);
  pen.shadowBlur = 24;
  pen.shadowOffsetY = 8;
  pen.fillStyle = t.ink;
  roundRect(pen, band.x, band.y, band.w, band.h, 18);
  pen.fill();
  pen.restore();
  pen.fillStyle = withAlpha(t.paper, 0.92);
  for (const hole of plan.holes) {
    roundRect(pen, hole.x, hole.y, hole.w, hole.h, 4);
    pen.fill();
  }
  plan.photos.forEach((box, i) => drawPhoto(pen, pictures[i], box, 10));
}

function drawCollage(pen, plan, t, pictures) {
  const pad = 16;
  plan.photos.forEach((box, i) => {
    pen.save();
    pen.shadowColor = withAlpha(t.ink, 0.4);
    pen.shadowBlur = 30;
    pen.shadowOffsetY = 10;
    pen.fillStyle = t.paper;
    roundRect(pen, box.x, box.y, box.w, box.h, 20);
    pen.fill();
    pen.restore();
    drawPhoto(pen, pictures[i], { x: box.x + pad, y: box.y + pad, w: box.w - 2 * pad, h: box.h - 2 * pad }, 12);
  });
}

function readDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function renderKeepsake({ photos, layout, title, caption, type = MIME.jpeg }) {
  const t = readTokens();
  try {
    await document.fonts?.load(FONT_SPEC);
  } catch {
    // Falls back to the next font in --display.
  }
  const logoUrl = new URL('../../icons/icon-512.png', import.meta.url).href;
  const [pictures, logo] = await Promise.all([
    Promise.all(photos.map(loadImage)),
    loadImage(logoUrl).catch(() => null),
  ]);
  const plan = keepsakeLayout(layout, pictures.length);
  const board = canvas();
  board.width = plan.width;
  board.height = plan.height;
  const pen = board.getContext('2d');
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  drawBackground(pen, plan, t, layout);
  await drawHeader(pen, plan, t, title, caption);
  if (layout === LAYOUTS.collage) drawCollage(pen, plan, t, pictures);
  else drawStrip(pen, plan, t, pictures);
  drawFooter(pen, plan, t, logo, date);
  const blob = await new Promise((resolve, reject) => {
    board.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, OUTPUT_QUALITY);
  });
  return blob;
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
  let printBox = null;
  let appTimer = 0;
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
  const live = div({ class: 'photobooth-sr', role: 'status', 'aria-live': 'polite' });
  const flash = div('photobooth-flash');
  stage.append(view, panel, countNode, flash, live);

  const badge = span('badge photobooth-badge');
  const shutter = plainButton(span('photobooth-shutter-dot'), 'photobooth-shutter');
  shutter.setAttribute('aria-label', STR.shutter);
  shutter.title = STR.shutter;
  const flipBtn = iconButton(iconId.rotateLeft, STR.flip, 'photobooth-flip');
  const controls = div('photobooth-controls');
  const left = div('photobooth-side');
  const right = div('photobooth-side');
  left.append(badge);
  right.append(flipBtn);
  controls.append(left, shutter, right);

  const thumbs = div('photobooth-thumbs');
  const note = p('photobooth-note');
  const saveBtn = labeledButton(iconId.download, STR.save, 'primary photobooth-save');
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
    const live = Boolean(stream);
    shutter.disabled = !live || busy;
    flipBtn.hidden = !live || !flipBtn.dataset.many;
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
    const b = labeledButton(iconId.play, label, 'primary photobooth-start');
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
    live.textContent = STR.cameraReady;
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
    const b = plainButton(img({ src: url, alt: '' }), 'photobooth-thumb');
    b.setAttribute('aria-label', STR.photoOpen(i + 1));
    b.title = STR.photoOpen(i + 1);
    b.addEventListener(evt.click, () => openPhoto(i));
    return b;
  }

  function renderThumbs(motion = null, gone = null) {
    const nodes = Array.from({ length: MAX_PHOTOS }, (_, i) => (photos[i]
      ? thumbNode(photos[i], i)
      : div({ class: 'photobooth-thumb photobooth-slot', role: 'img', 'aria-label': STR.empty(i + 1) }, String(i + 1))));
    thumbs.replaceChildren(...nodes);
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
    live.textContent = STR.countAnnounce;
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
    live.textContent = completesReel(before, photos.length) ? `${STR.taken(photos.length)}. ${STR.reelFull}` : result.dropped ? `${STR.taken(photos.length)}. ${STR.replaced}` : STR.taken(photos.length);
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
    let file = null;
    let url = '';
    let job = 0;
    const picture = img({ class: 'photobooth-keepsake', alt: STR.keepsakeAlt });
    const frame = div('photobooth-preview');
    const status = p('photobooth-msg muted', STR.drawing);
    frame.append(picture, status);
    const go = labeledButton(iconId.download, STR.saveImage, 'primary photobooth-save');
    go.title = STR.saveImageTitle;
    const printBtn = labeledButton(iconId.print, STR.print, 'photobooth-save');
    const coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
    const appButtons = appsFor(coarse).map((id) => {
      const b = labeledButton(iconId.arrowUpFromBracket, STR.apps[id], 'photobooth-app');
      b.setAttribute('aria-label', STR.shareTo(STR.apps[id]));
      b.addEventListener(evt.click, () => onApp(id));
      return b;
    });
    const share = div('photobooth-share');
    share.append(...appButtons);
    const actions = div('photobooth-actions');
    actions.append(go, printBtn);
    const pngs = new Map();
    const toggle = choiceToggle([
      { id: LAYOUTS.strip, label: STR.strip },
      { id: LAYOUTS.collage, label: STR.collage },
    ], layout, (id) => {
      layout = id;
      draw();
    });
    const modal = openModal(STR.saveTitle, modalRow(STR.layoutLabel, toggle), modalRow(null, frame), modalRow(STR.shareLabel, share), modalRow(null, actions));
    openDialog = modal;

    function setReady(ready) {
      for (const b of [go, printBtn, ...appButtons]) b.disabled = !ready;
    }

    function pngFor(kind) {
      if (!pngs.has(kind)) {
        const made = renderKeepsake({ photos, layout: kind, title, caption, type: MIME.png });
        made.catch(() => pngs.delete(kind));
        pngs.set(kind, made);
      }
      return pngs.get(kind);
    }

    async function draw() {
      const mine = ++job;
      file = null;
      setReady(false);
      status.hidden = false;
      status.textContent = STR.drawing;
      frame.classList.add(cls.loading);
      try {
        const blob = await renderKeepsake({ photos, layout, title, caption });
        if (mine !== job || disposed) return;
        const kind = layout === LAYOUTS.collage ? STR.fileCollage : STR.fileStrip;
        const name = `${safeFileName(`${title} ${kind} ${dateStamp(new Date())}`) || 'photos'}.jpg`;
        file = new File([blob], name, { type: blob.type || 'image/jpeg' });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        picture.src = url;
        status.hidden = true;
        setReady(true);
      } catch {
        if (mine === job) status.textContent = STR.failed;
      }
      frame.classList.remove(cls.loading);
    }

    async function shareOrSave(hint) {
      if (!file) return;
      if (navigator.canShare?.({ files: [file] })) {
        if (hint) toast(hint);
        try {
          await navigator.share({ files: [file], title });
          markSaved();
          celebrate();
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      await saveFile(file, title);
      markSaved();
      celebrate();
      toast(STR.saved);
    }

    function openApp(link) {
      try {
        if (link.web) {
          if (!window.open(link.url, '_blank', 'noopener')) window.location.href = link.url;
        } else {
          window.location.href = link.url;
        }
      } catch {
        // The toast already tells the guest what to do.
      }
      if (!link.fallback) return;
      clearTimeout(appTimer);
      appTimer = setTimeout(() => {
        if (disposed || document.hidden) return;
        try {
          window.open(link.fallback, '_blank', 'noopener');
        } catch {
          // Pop-up blocked; the picture is still on the clipboard.
        }
      }, APP_WAIT_MS);
    }

    // The clipboard write must start inside the tap, with a promise for the picture (Safari).
    async function onApp(id) {
      if (!file) return;
      const link = appLink(id, title);
      const name = STR.apps[id];
      let copied = false;
      try {
        if (navigator.clipboard?.write && globalThis.ClipboardItem) {
          const pending = navigator.clipboard.write([new ClipboardItem({ [MIME.png]: pngFor(layout) })]);
          await pending;
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (disposed) return;
      if (!copied) {
        await shareOrSave(STR.chooseApp(name));
        return;
      }
      toast(STR.copiedFor(name));
      openApp(link);
    }

    function clearPrint() {
      printBox?.remove();
      printBox = null;
    }

    const onPrint = async () => {
      if (!file) return;
      let src;
      try {
        src = await readDataUrl(file);
      } catch {
        toast(STR.failed);
        return;
      }
      if (disposed) return;
      modal.close();
      clearPrint();
      const pic = img({ src, alt: STR.keepsakeAlt });
      printBox = div('photobooth-print');
      printBox.append(pic);
      root.append(printBox);
      try {
        await pic.decode();
      } catch {
        // Printing still works once the picture has loaded.
      }
      if (disposed) return;
      window.addEventListener(EVENT_AFTERPRINT, clearPrint, { signal, once: true });
      try {
        window.print();
      } catch {
        clearPrint();
      }
    };

    go.addEventListener(evt.click, () => shareOrSave(''));
    printBtn.addEventListener(evt.click, onPrint);
    modal.addEventListener(evt.close, () => {
      job++;
      if (url) URL.revokeObjectURL(url);
      if (openDialog === modal) openDialog = null;
    });
    draw();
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
    clearTimeout(appTimer);
    printBox?.remove();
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
