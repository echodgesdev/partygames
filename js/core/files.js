import { a } from './dom.js';

const ILLEGAL = /[\\/:*?"<>|\u0000-\u001f\u007f]+/g;
const SPACES = /\s+/g;
const TRAILING = /[.\s]+$/;
const REVOKE_MS = 1000;

export function safeFileName(text) {
  return String(text ?? '').replace(ILLEGAL, ' ').replace(SPACES, ' ').trim().replace(TRAILING, '');
}

// A JPEG (or the blob's own type) File named `${safeFileName(baseName) || 'photos'}.jpg`.
export function imageFile(blob, baseName) {
  return new File([blob], `${safeFileName(baseName) || 'photos'}.jpg`, { type: blob.type || 'image/jpeg' });
}

// Object URLs to hand out and revoke together: make(blob) -> url; revokeAll() revokes every one made so far.
export function urlKeeper() {
  const urls = [];
  return {
    make(blob) {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    },
    revokeAll() {
      urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
    },
  };
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = a({ href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
}

// Shares the file when the phone can, else downloads it. Resolves 'shared', 'saved' or 'cancelled'. The share sheet
// opens at most once: if it fails (not cancelled), the file downloads instead.
export async function saveFile(file, title) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  download(file);
  return 'saved';
}
