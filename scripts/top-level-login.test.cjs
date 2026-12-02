const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'src/preload.js'), 'utf8');
const renderer = fs.readFileSync(path.join(root, 'src/renderer.js'), 'utf8');

test('shell startup loads the configured desktop URL without requesting a top-level login window', () => {
  assert.match(renderer, /pendingDesktopUrl = url \|\| currentServerUrl;[\s\S]*?loadFrameUrl\(pendingDesktopUrl\)/);
  assert.doesNotMatch(renderer, /openTopLevelLogin\(\)/);
  assert.match(renderer, /if \(url\)\s*\{[\s\S]*?loadFrameUrl\(pendingDesktopUrl\)/);
});

test('embedded startup, logout, and session-expiry login routes are left to the web router', () => {
  assert.doesNotMatch(main, /will-frame-navigate/);
  assert.doesNotMatch(main, /did-navigate-in-page'[\s\S]*?isLoginRoute/);
  assert.doesNotMatch(main, /top-level-login-open/);
  assert.doesNotMatch(renderer, /loginRequired|login-required|topLevelLoginPrompt/);
});

test('authentication lifecycle does not create a separate login BrowserWindow', () => {
  assert.doesNotMatch(main, /function openTopLevelLogin\(/);
  assert.doesNotMatch(main, /new BrowserWindow\([\s\S]{0,500}title:\s*'登录云会议'/);
  assert.doesNotMatch(preload, /openTopLevelLogin|onTopLevelLogin/);
  assert.match(main, /mainWindow\.once\('ready-to-show',[\s\S]*?mainWindow\.show\(\)/);
});
