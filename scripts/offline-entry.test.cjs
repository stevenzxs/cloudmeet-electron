const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function fixture() {
  const nodes = Object.fromEntries(['offlineEntry', 'offlineSpinner', 'offlineFailure', 'offlineMessage', 'offlineRetry'].map(id => [id, {
    hidden: true, textContent: '', addEventListener(type, fn) { this[type] = fn; },
  }]));
  const events = {}; let timeout; let loads = 0; let tab;
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/offline-entry.js'), 'utf8'), {
    window, URL, document: { getElementById: id => nodes[id], addEventListener: (name, fn) => events[name] = fn },
    setTimeout(fn) { timeout = fn; return 1; }, clearTimeout() {},
  });
  const source = {};
  const entry = window.createOfflineEntry({ frame: { contentWindow: source }, reload: () => loads++ });
  return { nodes, events, entry, source, expire: () => timeout(), loads: () => loads, tab: () => tab };
}
test('offline shell offers retry without VPN entry points', () => {
  const f = fixture(); f.entry.start('https://example.com/cm/desktop');
  assert.equal(f.nodes.offlineEntry.hidden, false);
  f.expire(); assert.match(f.nodes.offlineMessage.textContent, /暂不可达/);
  f.nodes.offlineRetry.click(); assert.equal(f.loads(), 1);
  assert.doesNotMatch(fs.readFileSync(require.resolve('../src/index.html'), 'utf8'), /offlineVpn|VPN 设置/);
});
test('connecting shows only spinner; timeout shows recovery; retry restores spinner', () => {
  const f = fixture(); f.entry.start('https://example.com/cm/desktop');
  assert.equal(f.nodes.offlineSpinner.hidden, false);
  assert.equal(f.nodes.offlineFailure.hidden, true);
  f.expire();
  assert.equal(f.nodes.offlineSpinner.hidden, true);
  assert.equal(f.nodes.offlineFailure.hidden, false);
  f.entry.start('https://example.com/cm/desktop');
  assert.equal(f.nodes.offlineSpinner.hidden, false);
  assert.equal(f.nodes.offlineFailure.hidden, true);
});
test('same-origin login navigation keeps the embedded login page visible after timeout', () => {
  const f = fixture(); f.entry.start('https://example.com/cm/desktop');
  f.entry.navigation('https://example.com/cm/login?redirect=/desktop');
  f.expire();
  assert.equal(f.nodes.offlineFailure.hidden, true);
  assert.equal(f.nodes.offlineEntry.hidden, true);
});
test('off-origin login navigation does not suppress offline recovery', () => {
  const f = fixture(); f.entry.start('https://example.com/cm/desktop');
  f.entry.navigation('https://evil.example/cm/login');
  f.expire();
  assert.equal(f.nodes.offlineFailure.hidden, false);
});
test('main forwards only configured-origin frame navigation to the offline shell', () => {
  const main = fs.readFileSync(require.resolve('../src/main.js'), 'utf8');
  assert.match(main, /did-frame-navigate', \(_event, url, code, status, isMainFrame\) =>\s*reportDeploymentFrameNavigation\(_event, url, code, status, isMainFrame\)\)/);
  assert.match(main, /did-navigate-in-page', \(_event, url, isMainFrame, frameProcessId, frameRoutingId\)[\s\S]*?reportDeploymentFrameNavigation\(_event, url, 0, '', false\)/);
  assert.doesNotMatch(main, /did-navigate-in-page'[\s\S]{0,300}preventDefault|openTopLevelLogin/);
  assert.match(main, /destination\.origin !== deploymentConfig\.origin/);
  assert.match(main, /send\('deployment-frame-navigation', url\)/);
  const preload = fs.readFileSync(require.resolve('../src/preload.js'), 'utf8');
  assert.match(preload, /onDeploymentFrameNavigation\(handler\)/);
  const renderer = fs.readFileSync(require.resolve('../src/renderer.js'), 'utf8');
  assert.match(renderer, /onDeploymentFrameNavigation\?\.\(url => offlineEntry\.navigation\(url\)\)/);
});
test('only trusted boot handshake hides fallback without reloading the frame', () => {
  const f = fixture(); f.entry.start('https://example.com/cm/desktop');
  const event = { source: f.source, origin: 'https://example.com', data: { type: 'cloudmeet-user-get' } };
  f.entry.message({ ...event, origin: 'https://evil.example' });
  assert.equal(f.nodes.offlineEntry.hidden, false);
  assert.equal(f.loads(), 0);
  f.entry.message(event); assert.equal(f.nodes.offlineEntry.hidden, true);
  assert.equal(f.loads(), 0);
});
test('settings button is not hidden outside meetings', () => {
  const css = fs.readFileSync(require.resolve('../src/styles.css'), 'utf8');
  assert.doesNotMatch(css, /#settingsBtn\s*\{\s*display:\s*none/);
});
