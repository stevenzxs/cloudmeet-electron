const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { buildNativeMsi } = require('./native-msi-build.cjs');

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'native-msi-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const pkg = path.join(root, 'package.json');
  const forge = path.join(root, 'forge.config.js');
  await fs.writeFile(pkg, '{"name":"cloudmeet","version":"0.0.1"}\r\n');
  await fs.writeFile(forge, 'module.exports = { hooks: {}, packagerConfig: {}, makers: [{ name: "@electron-forge/maker-wix", config: { upgradeCode: "CF24C64F-7B2E-43DE-92E9-581984AD2437" } }] };\r\n');
  return { root, pkg, forge };
}

test('injects MSI and PE versions into local native maker configuration and selects only fresh MSI', async t => {
  const f = await fixture(t);
  const result = await buildNativeMsi({ version: '1.0.3', projectRoot: f.root, forgeCli: 'forge.js',
    runForge: async ({ configPath, outputDir }) => {
      const config = require(configPath);
      const maker = config.makers.find(m => m.name === '@electron-forge/maker-wix');
      assert.equal(config.hooks.preMake, undefined);
      assert.equal(config.hooks.postMake, undefined);
      assert.equal(config.packagerConfig.buildVersion, '1.0.3.0');
      assert.equal(typeof config.hooks.resolveForgeConfig, 'function');
      const resolved = await config.hooks.resolveForgeConfig(config, { makers: [{ ...maker, config: { ...maker.config } }] });
      assert.equal(resolved.makers[0].config.arch, 'x64');
      assert.equal(resolved.makers[0].config.version, '1.0.3');
      const parsed = require('electron-wix-msi/lib/utils/version-util').getWindowsCompliantVersion('1.0.3');
      assert.equal(parsed, '1.0.3.0');
      const pkg = JSON.parse(await fs.readFile(path.join(f.root, 'package.json'), 'utf8'));
      assert.equal(pkg.version, '1.0.3');
      assert.equal(pkg.config.forge, 'forge.config.native-msi.cjs');
      await fs.mkdir(outputDir, { recursive: true });
      await fs.writeFile(path.join(outputDir, 'cloudmeet.msi'), 'fresh');
    } });
  assert.equal(path.basename(result.msiPath), 'CloudMeet-1.0.3-x64.msi');
  assert.equal(path.basename(result.nativeMsiPath), 'cloudmeet.msi');
});

test('restores source files byte-for-byte when Forge build rejects', async t => {
  const f = await fixture(t);
  const before = await Promise.all([fs.readFile(f.pkg), fs.readFile(f.forge)]);
  await assert.rejects(buildNativeMsi({ version: '1.0.4', projectRoot: f.root, forgeCli: 'forge.js',
    runForge: async () => { throw new Error('forge failed'); } }), /forge failed/);
  assert.deepEqual(await fs.readFile(f.pkg), before[0]);
  assert.deepEqual(await fs.readFile(f.forge), before[1]);
});

test('ignores stale outputs and rejects ambiguous fresh MSI outputs', async t => {
  const f = await fixture(t);
  const outputDir = path.join(f.root, 'out', 'make', 'wix', 'x64');
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, 'cloudmeet.msi'), 'stale');
  await assert.rejects(buildNativeMsi({ version: '1.0.5', projectRoot: f.root, forgeCli: 'forge.js',
    runForge: async ({ outputDir: dir }) => {
      await fs.writeFile(path.join(dir, 'cloudmeet.msi'), 'one');
      await fs.writeFile(path.join(dir, 'CloudMeet-1.0.5-extra-x64.msi'), 'two');
    } }), /fresh MSI output/i);
});

test('removes the maker fixed-name output before invoking Forge', async t => {
  const f = await fixture(t);
  const outputDir = path.join(f.root, 'out', 'make', 'wix', 'x64');
  await fs.mkdir(outputDir, { recursive: true });
  const stalePath = path.join(outputDir, 'cloudmeet.msi');
  await fs.writeFile(stalePath, 'stale');
  await buildNativeMsi({ version: '1.0.6', projectRoot: f.root, forgeCli: 'forge.js',
    runForge: async ({ outputDir: dir }) => {
      await assert.rejects(fs.access(path.join(dir, 'cloudmeet.msi')));
      await fs.writeFile(path.join(dir, 'cloudmeet.msi'), 'fresh');
    } });
});
