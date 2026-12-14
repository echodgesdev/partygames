// Opens the phone camera. Resolves { stream, stop() } or { error }, never throws. stop() is safe to call twice.
const NOT_FOUND = new Set(['NotFoundError', 'OverconstrainedError', 'DevicesNotFoundError']);
const BLOCKED = new Set(['NotAllowedError', 'SecurityError', 'PermissionDeniedError']);

// Maps a getUserMedia error name to one of 'notFound' | 'blocked' | 'busy'.
export function cameraError(name) {
  return NOT_FOUND.has(name) ? 'notFound' : BLOCKED.has(name) ? 'blocked' : 'busy';
}

export async function openCamera({ facing = 'environment', width = 1280, height = 960 } = {}) {
  if (globalThis.isSecureContext === false) return { error: 'insecure' };
  if (!globalThis.navigator?.mediaDevices?.getUserMedia) return { error: 'unsupported' };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: width }, height: { ideal: height } },
      audio: false,
    });
  } catch (err) {
    return { error: cameraError(err?.name ?? '') };
  }
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    stream.getTracks().forEach((track) => track.stop());
  };
  return { stream, stop };
}
