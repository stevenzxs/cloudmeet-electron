const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyNativeMsi } = require('./verify-native-msi.cjs');

function inspector(overrides = {}) {
  return {
    version: '1.0.3',
    architecture: 'x64',
    files: ['cloudmeet.exe', 'resources/app.asar', 'resources/app.ico'],
    shortcuts: [
      { name: 'CloudMeet', directory: 'DesktopFolder', target: '[APPLICATIONROOTDIRECTORY]cloudmeet.exe' },
      { name: 'CloudMeet', directory: 'ProgramMenuFolder', target: '[APPLICATIONROOTDIRECTORY]cloudmeet.exe' },
    ],
    services: [],
    customActions: [],
    iconResource: true,
    icons: [],
    payload: ['Program Files/CloudMeet/cloudmeet.exe', 'Program Files/CloudMeet/resources/app.asar'],
    ...overrides,
  };
}

test('accepts native desktop MSI with required app resources and shortcuts', async () => {
  const result = await verifyNativeMsi('candidate.msi', '1.0.3', { inspect: async () => inspector() });
  assert.equal(result.version, '1.0.3');
  assert.equal(result.architecture, 'x64');
  assert.equal(result.vpnPayloadAbsent, true);
});

test('rejects missing client resource', async () => {
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ files: ['cloudmeet.exe'] }),
  }), /required.*resource/i);
});

test('rejects VPN runtime or service entries', async () => {
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ files: [...inspector().files, 'vpn/openvpn.exe'] }),
  }), /VPN/i);
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ services: ['CloudMeetVPN'] }),
  }), /VPN/i);
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ payload: [...inspector().payload, 'Program Files/CloudMeet/resources/renamed-wintun.dll'] }),
  }), /VPN/i);
});

test('rejects wrong MSI version, architecture, or shortcut target', async () => {
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.4', { inspect: async () => inspector() }), /version/i);
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ architecture: 'x86' }),
  }), /architecture/i);
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ shortcuts: inspector().shortcuts.map(item => ({ ...item, target: 'wrong.exe' })) }),
  }), /shortcut/i);
});

test('rejects MSI when application executable does not carry icon resources', async () => {
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ iconResource: false }),
  }), /icon/i);
});

test('rejects payload absent from extracted MSI even when the File table names it', async () => {
  await assert.rejects(verifyNativeMsi('candidate.msi', '1.0.3', {
    inspect: async () => inspector({ payload: ['Program Files/CloudMeet/cloudmeet.exe'] }),
  }), /extracted client payload/i);
});
