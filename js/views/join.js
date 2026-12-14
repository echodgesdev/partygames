import { fieldError, screenHeader } from '../ui/parts.js';
import { openCamera } from '../core/camera.js';
import { canvas, classes, div, labeledButton, p, textarea, video } from '../core/dom.js';
import { evt, keys } from '../core/events.js';
import { iconId } from '../core/icons.js';
import { looksLikeBackup, restoreBackup } from '../data/backup.js';
import { extractCode } from '../data/codec.js';
import { toast } from '../ui/toast.js';
import { applyTheme } from '../data/theme.js';
import { quickPlayLink, routes } from '../routes.js';
import { plural } from '../core/math.js';

const STR = {
  title: 'Join A Party',
  scanLabel: 'Scan the party QR code',
  scan: 'Scan QR Code',
  stop: 'Stop Scanning',
  starting: 'Starting the camera…',
  aim: 'Point the camera at the party QR code.',
  notParty: 'That QR code is not a party code. Try the one the host showed you.',
  noScanner: 'This browser cannot use the camera here. Open your phone\'s camera app, point it at the code and tap the link it shows, or paste the link below.',
  blocked: 'The camera is blocked. Allow camera access for this site in your browser settings, or paste the link below.',
  noCamera: 'No camera was found. Paste the link below instead.',
  pasteLabel: 'Or Paste The Party Link (Or A Backup)',
  restoring: 'Restoring…',
  restored: (n) => `Restored ${n} ${plural(n, 'party', 'parties')}`,
  restoreNone: 'None of the parties in that backup could be opened.',
  pastePlaceholder: 'https://.../#/p/...',
  join: 'Join',
  notLink: 'That is not a party link. Copy the whole link the host sent and paste it again.',
};

const SCAN_EVERY_MS = 250;
const FRAME_MAX = 960; // px on the long side handed to jsQR: enough for a dense party code, quick on a phone

async function nativeDetector() {
  const Detector = globalThis.BarcodeDetector;
  if (!Detector) return null;
  try {
    const formats = await Detector.getSupportedFormats();
    if (!formats.includes('qr_code')) return null;
    const detector = new Detector({ formats: ['qr_code'] });
    return { detect: async (source) => (await detector.detect(source)).map((hit) => hit.rawValue) };
  } catch {
    return null;
  }
}

// Fallback for browsers without BarcodeDetector (iPhone Safari, Firefox): decode video frames with jsQR.
async function jsQrDetector() {
  const { default: jsQR } = await import('../vendor/jsQR.js');
  const board = canvas();
  const pen = board.getContext('2d', { willReadFrequently: true });
  return {
    detect: async (source) => {
      const w = source.videoWidth;
      const h = source.videoHeight;
      if (!w || !h) return [];
      const scale = Math.min(1, FRAME_MAX / Math.max(w, h));
      board.width = Math.round(w * scale);
      board.height = Math.round(h * scale);
      pen.drawImage(source, 0, 0, board.width, board.height);
      const frame = pen.getImageData(0, 0, board.width, board.height);
      const hit = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'attemptBoth' });
      return hit ? [hit.data] : [];
    },
  };
}

async function makeDetector() {
  return (await nativeDetector()) ?? jsQrDetector();
}

export function mount(root) {
  let disposed = false;
  let camera = null; // { stream, stop() } while the camera is on
  let opening = false; // a camera is being opened: a second tap must not start another
  let timer = 0;
  applyTheme(0);

  const go = (code) => {
    stopCamera();
    location.hash = routes.importCode(code);
  };

  // A Quick Play QR or link opens Quick Play with its seed.
  const goQuickPlay = (text) => {
    const hash = quickPlayLink(text);
    if (!hash) return false;
    stopCamera();
    location.hash = hash;
    return true;
  };

  const page = div(classes('page', 'stack', 'join'));

  const view = video({ class: 'join-video', playsinline: '', muted: '', autoplay: '', 'aria-label': STR.scanLabel });
  view.muted = true;
  view.playsInline = true;
  const frame = div('join-frame');
  frame.append(view);
  frame.hidden = true;
  const scanStatus = p({ class: 'join-status muted', role: 'status' });
  const scanBtn = labeledButton(iconId.qrcode, STR.scan, 'primary join-scan');

  const text = textarea({ class: 'field join-paste', rows: 3, placeholder: STR.pastePlaceholder, 'aria-label': STR.pasteLabel, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const pasteError = fieldError(text, 'join-status text-danger');
  const joinBtn = labeledButton(iconId.chevronRight, STR.join);

  function say(message, danger = false) {
    scanStatus.textContent = message;
    scanStatus.classList.toggle('text-danger', danger);
    scanStatus.classList.toggle('muted', !danger);
  }

  function stopCamera() {
    clearTimeout(timer);
    timer = 0;
    camera?.stop();
    camera = null;
    view.srcObject = null;
    frame.hidden = true;
    scanBtn.lastChild.textContent = STR.scan;
  }

  async function scanLoop(detector) {
    if (disposed || !camera) return;
    try {
      const found = await detector.detect(view);
      for (const text of found) {
        if (goQuickPlay(text)) return;
        const code = extractCode(text);
        if (code) {
          go(code);
          return;
        }
        say(STR.notParty, true);
      }
    } catch {
      // The video may not have a frame yet; try again on the next tick.
    }
    if (!disposed && camera) timer = setTimeout(() => scanLoop(detector), SCAN_EVERY_MS);
  }

  async function startCamera() {
    if (opening || camera || disposed) return;
    opening = true;
    try {
      say(STR.starting);
      let detector;
      try {
        detector = await makeDetector();
      } catch {
        say(STR.noScanner, true);
        return;
      }
      if (disposed) return;
      const opened = await openCamera({ facing: 'environment', width: 1920, height: 1080 });
      if (opened.error) {
        say(opened.error === 'notFound' ? STR.noCamera : opened.error === 'blocked' || opened.error === 'busy' ? STR.blocked : STR.noScanner, true);
        return;
      }
      if (disposed) {
        opened.stop();
        return;
      }
      camera = opened;
      view.srcObject = camera.stream;
      frame.hidden = false;
      scanBtn.lastChild.textContent = STR.stop;
      view.play().catch(() => {}); // muted inline video may autoplay; scanning retries until frames arrive
      say(STR.aim);
      scanLoop(detector);
    } finally {
      opening = false;
    }
  }

  const onScan = () => {
    if (camera) {
      stopCamera();
      say('');
    } else {
      startCamera();
    }
  };

  async function restore() {
    joinBtn.disabled = true;
    pasteError.set('');
    say(STR.restoring);
    const names = await restoreBackup(text.value);
    if (disposed) return;
    joinBtn.disabled = false;
    say('');
    if (!names.length) {
      pasteError.set(STR.restoreNone);
      return;
    }
    toast(STR.restored(names.length));
    location.hash = routes.home;
  }

  const submit = () => {
    if (looksLikeBackup(text.value)) {
      restore();
      return;
    }
    if (goQuickPlay(text.value)) return;
    const code = extractCode(text.value);
    if (!code) {
      pasteError.set(STR.notLink);
      return;
    }
    go(code);
  };

  const onKey = (e) => {
    if (e.key !== keys.enter) return;
    e.preventDefault();
    submit();
  };

  scanBtn.addEventListener(evt.click, onScan);
  joinBtn.addEventListener(evt.click, submit);
  text.addEventListener(evt.keydown, onKey);
  text.addEventListener(evt.input, () => pasteError.set(''));

  page.append(
    scanBtn,
    frame,
    scanStatus,
    div('section-label', STR.pasteLabel),
    text,
    pasteError.el,
    joinBtn,
  );
  root.replaceChildren(screenHeader(STR.title, routes.home), page);

  return () => {
    disposed = true;
    stopCamera();
  };
}
