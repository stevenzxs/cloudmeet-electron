const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { nextVersion, allocate } = require('./version-ledger.cjs');

test('increments a valid numeric MSI version', () => {
  assert.equal(nextVersion('1.0.0'), '1.0.1');
  assert.equal(nextVersion('1.0.9'), '1.0.10');
});

test('rejects invalid or overflowing MSI versions', () => {
  for (const version of ['1.0', 'v1.0.0', '1.0.0-rc1', '01.0.0', '1.0.2147483647']) {
    assert.throws(() => nextVersion(version), { name: 'RangeError' });
  }
  assert.throws(() => nextVersion('255.255.255'), { name: 'RangeError' });
});

test('allocation persists the increment and run metadata', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cloudmeet-ledger-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const ledgerPath = path.join(dir, 'version-ledger.json');
  await fs.writeFile(ledgerPath, JSON.stringify({ schemaVersion: 1, lastVersion: '1.0.0' }));

  const result = await allocate({ ledgerPath, runId: '12345', now: '2026-12-02T00:00:00.000Z' });

  assert.equal(result.version, '1.0.1');
  assert.deepEqual(JSON.parse(await fs.readFile(ledgerPath, 'utf8')), {
    schemaVersion: 1,
    lastVersion: '1.0.1',
    lastAllocation: { runId: '12345', allocatedAt: '2026-12-02T00:00:00.000Z' },
  });
});

test('does not initialize a missing ledger or overwrite a corrupt ledger', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cloudmeet-ledger-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const missing = path.join(dir, 'missing.json');
  await assert.rejects(allocate({ ledgerPath: missing, runId: '1', now: '2026-12-02T00:00:00.000Z' }));
  await assert.rejects(fs.access(missing));

  const corrupt = path.join(dir, 'corrupt.json');
  await fs.writeFile(corrupt, '{bad');
  await assert.rejects(allocate({ ledgerPath: corrupt, runId: '1', now: '2026-12-02T00:00:00.000Z' }));
  assert.equal(await fs.readFile(corrupt, 'utf8'), '{bad');
});
