const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'src/preload.js'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');

test('top-level login URL targets the configured origin and desktop redirect', () => {
  assert.match(main, /\/cm\/login\?redirect=\/desktop/);
  assert.match(main, /deploymentConfig\.origin/);
});

test('login navigation is restricted to exact configured origin and denies popups', () => {
  assert.match(main, /destination\.origin\s*!==\s*deploymentConfig\.origin/);
  assert.match(main, /setWindowOpenHandler/);
});

test('login completes only after a successful authenticated user check', () => {
  assert.match(main, /\/mapi\/auth\/me/);
  assert.match(main, /response\.ok/);
  assert.match(main, /validateTopLevelLogin/);
});

test('renderer delays desktop iframe load until main-process login completion', () => {
  assert.match(preload, /onTopLevelLoginComplete/);
  assert.match(renderer, /onTopLevelLoginComplete/);
  assert.match(renderer, /loadFrameUrl\(url \|\| currentServerUrl\)/);
  assert.match(renderer, /loginRequired/);
});

test('same-origin logout redirect requests top-level login, not off-origin lookalikes', () => {
  assert.match(main, /destination\.origin\s*===\s*deploymentConfig\.origin/);
  assert.match(main, /destination\.pathname\s*===\s*'\/cm\/login'/);
  assert.match(main, /openTopLevelLogin/);
});

test('only the top-level deployment frame can trigger logout reauthentication', () => {
  assert.match(main, /frame\.parent\s*!==\s*mainWindow\.webContents\.mainFrame/);
  assert.match(main, /isLoginRoute\(url\)/);
});

test('closing top-level login does not mark authentication complete', () => {
  assert.match(main, /top-level-login-cancelled/);
  assert.match(renderer, /onTopLevelLoginCancelled/);
  assert.match(renderer, /topLevelLoginRetry/);
  assert.match(renderer, /openTopLevelLogin\(\)/);
});

test('logout login route is intercepted before embedded frame renders it', () => {
  assert.match(main, /will-frame-navigate/);
  assert.match(main, /event\.preventDefault\(\)/);
  assert.match(renderer, /onTopLevelLoginRequired/);
  assert.match(renderer, /frame\.src\s*=\s*'about:blank'/);
});
