import { test, eq } from './harness.js';
import { installKind, isIos } from '../js/ui/install-logic.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';

test('install: isIos spots iPhone, iPadOS (Mac with touch), not a Mac or Android', () => {
  eq(isIos(IPHONE, 5, 'iPhone'), true);
  eq(isIos(MAC, 5, 'MacIntel'), true, 'iPadOS');
  eq(isIos(MAC, 0, 'MacIntel'), false, 'real Mac');
  eq(isIos(ANDROID, 5, 'Linux armv8l'), false);
  eq(isIos(), false);
});

test('install: installKind picks prompt, ios or nothing', () => {
  eq(installKind({ hasPrompt: true }), 'prompt');
  eq(installKind({ ios: true }), 'ios');
  eq(installKind({ hasPrompt: true, ios: true }), 'prompt');
  eq(installKind({}), null, 'no way to install');
  eq(installKind({ standalone: true, hasPrompt: true }), null);
  eq(installKind({ dismissed: true, ios: true }), null);
});
