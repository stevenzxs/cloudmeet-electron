const fs = require('node:fs/promises');
const path = require('node:path');

const MAX_MSI_VERSION_PART = 255;

function parseVersion(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new RangeError(`Invalid numeric MSI version: ${version}`);
  }
  const parts = version.split('.').map(Number);
  if (parts.some(part => !Number.isSafeInteger(part) || part > MAX_MSI_VERSION_PART)) {
    throw new RangeError(`MSI version components must be between 0 and ${MAX_MSI_VERSION_PART}`);
  }
  return parts;
}

function nextVersion(version) {
  const [major, minor, patch] = parseVersion(version);
  if (patch < MAX_MSI_VERSION_PART) return `${major}.${minor}.${patch + 1}`;
  if (minor < MAX_MSI_VERSION_PART) return `${major}.${minor + 1}.0`;
  if (major < MAX_MSI_VERSION_PART) return `${major + 1}.0.0`;
  throw new RangeError('MSI version has reached the maximum supported value');
}

function validateLedger(ledger) {
  if (!ledger || ledger.schemaVersion !== 1) throw new Error('Unsupported or missing version ledger schemaVersion');
  parseVersion(ledger.lastVersion);
  if (ledger.lastAllocation !== null && ledger.lastAllocation !== undefined) {
    if (typeof ledger.lastAllocation !== 'object'
      || typeof ledger.lastAllocation.runId !== 'string'
      || typeof ledger.lastAllocation.allocatedAt !== 'string') {
      throw new Error('Invalid lastAllocation metadata in version ledger');
    }
  }
}

async function allocate({ ledgerPath, runId, now }) {
  if (!ledgerPath || typeof runId !== 'string' || !runId || typeof now !== 'string' || !Number.isFinite(Date.parse(now))) {
    throw new TypeError('ledgerPath, runId, and a valid ISO timestamp are required');
  }
  const source = await fs.readFile(ledgerPath, 'utf8');
  const ledger = JSON.parse(source);
  validateLedger(ledger);
  const version = nextVersion(ledger.lastVersion);
  const updated = {
    ...ledger,
    lastVersion: version,
    lastAllocation: { runId, allocatedAt: now },
  };
  const temporary = `${ledgerPath}.${process.pid}.tmp`;
  try {
    await fs.writeFile(temporary, `${JSON.stringify(updated, null, 2)}\n`, { flag: 'wx' });
    await fs.rename(temporary, ledgerPath);
  } catch (error) {
    await fs.rm(temporary, { force: true });
    throw error;
  }
  return { version, ledger: updated };
}

async function main(args) {
  const options = Object.fromEntries(args.map(arg => {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (!match) throw new Error(`Expected --name=value argument: ${arg}`);
    return [match[1], match[2]];
  }));
  if (!options.ledger || !options['run-id'] || !options.output) {
    throw new Error('Usage: node deploy/version-ledger.cjs --ledger=PATH --run-id=ID --output=PATH');
  }
  const result = await allocate({ ledgerPath: options.ledger, runId: options['run-id'], now: new Date().toISOString() });
  await fs.mkdir(path.dirname(path.resolve(options.output)), { recursive: true });
  await fs.writeFile(options.output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result));
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { nextVersion, allocate };
