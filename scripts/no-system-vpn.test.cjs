const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = file => fs.readFileSync(require.resolve(`../src/${file}`), 'utf8');
test('renderer, preload, and main expose no VPN UI or behavior', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /VPN|OpenVPN|vpnProfile|ovpn/i);
  assert.doesNotMatch(read('preload.js'), /openVpn|connectVpn|disconnectVpn|vpn/i);
  assert.doesNotMatch(read('main.js'), /openvpn|OpenVPN|windows-vpn|WindowsVpn|windowsVpn|openVpn|Vpn/i);
});
test('renderer does not load or call VPN modules', () => {
  const html = read('index.html');
  assert.doesNotMatch(read('renderer.js'), /VpnSettingsEntry|cloudmeetVpnPanel|openVpn|vpn-panel-visibility|openvpn-state/i);
  assert.doesNotMatch(html, /vpn-panel\.js|openvpn-panel\.js|vpn-settings-entry\.js/i);
});
