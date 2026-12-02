const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { prepareAssets } = require('./release-assets.cjs');

test('validates versioned MSI and writes a SHA-256 manifest', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cloudmeet-release-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const msiPath = path.join(dir, 'CloudMeet-1.0.1-x64.msi');
  const content = Buffer.from('test installer bytes');
  await fs.writeFile(msiPath, content);

  const result = await prepareAssets({ msiPath, version: '1.0.1' });

  const expected = `${crypto.createHash('sha256').update(content).digest('hex')}  CloudMeet-1.0.1-x64.msi\n`;
  assert.equal(result.manifestPath, path.join(dir, 'SHA256SUMS'));
  assert.equal(await fs.readFile(result.manifestPath, 'utf8'), expected);
});

test('rejects missing MSI and version-mismatched file names without creating a manifest', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cloudmeet-release-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const missing = path.join(dir, 'CloudMeet-1.0.1-x64.msi');
  await assert.rejects(prepareAssets({ msiPath: missing, version: '1.0.1' }));

  const wrongVersion = path.join(dir, 'CloudMeet-1.0.0-x64.msi');
  await fs.writeFile(wrongVersion, 'installer');
  await assert.rejects(prepareAssets({ msiPath: wrongVersion, version: '1.0.1' }), /does not match/);
  await assert.rejects(fs.access(path.join(dir, 'SHA256SUMS')));
});
