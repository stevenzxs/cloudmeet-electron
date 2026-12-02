const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadConfig() {
  const source = fs.readFileSync('forge.config.js', 'utf8');
  const module = { exports: {} };
  vm.runInNewContext(source, {
    __dirname: process.cwd(), module, process: { env: { CLOUDMEET_BUILD_MODE: 'release' } },
    require: id => id === '@electron-forge/plugin-fuses' ? { FusesPlugin: class {} }
      : id === '@electron/fuses' ? { FuseV1Options: {}, FuseVersion: {} }
        : id === './scripts/uninstall-launcher.cjs' ? require('./uninstall-launcher.cjs') : require(id),
  });
  return module.exports;
}

test('native Windows MSI path bypasses unified assembly and VPN prerequisite', async () => {
  const config = loadConfig();
  assert.equal(config.hooks.preMake, undefined);
  assert.equal(config.hooks.postMake, undefined);
  assert.doesNotMatch(fs.readFileSync('forge.config.js', 'utf8'), /build-openvpn-bundle|unified-msi/);
  assert.equal(config.makers.some(m => m.name === '@electron-forge/maker-wix'), true);
});

test('native MSI uninstall launcher promises to preserve user configuration and recordings', async () => {
  const config = loadConfig();
  const maker = config.makers.find(m => m.name === '@electron-forge/maker-wix');
  const launcherSource = require('./uninstall-launcher.cjs').launcherSource('12345678-1234-1234-1234-123456789ABC');
  assert.match(launcherSource, /用户配置和录制文件将保留/);
  const { MSICreator } = require('electron-wix-msi');
  const creator = new MSICreator({ ...maker.config, appDirectory: process.cwd(), outputDirectory: process.cwd(), version: '1.0.3', arch: 'x64' });
  await maker.config.beforeCreate(creator);
  assert.match(creator.wixTemplate, /CloudMeetUninstaller/);
});
