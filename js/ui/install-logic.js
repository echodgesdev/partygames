// DOM-free rules for the install nudge (js/ui/install.js), tested in test/install.test.js.

// iPadOS 13+ reports itself as a Mac, but a Mac has no touch screen.
export function isIos(userAgent = '', maxTouchPoints = 0, platform = '') {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

// 'prompt' = the browser handed us an install prompt, 'ios' = show the manual steps, null = say nothing.
export function installKind({ standalone = false, dismissed = false, hasPrompt = false, ios = false } = {}) {
  if (standalone || dismissed) return null;
  if (hasPrompt) return 'prompt';
  return ios ? 'ios' : null;
}
