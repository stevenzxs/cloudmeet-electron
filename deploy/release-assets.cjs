const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

async function prepareAssets({ msiPath, version }) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new TypeError(`Invalid MSI release version: ${version}`);
  }
  const resolvedPath = path.resolve(msiPath || '');
  const filename = path.basename(resolvedPath);
  if (filename !== `CloudMeet-${version}-x64.msi`) {
    throw new Error(`MSI filename ${filename} does not match release version ${version}`);
  }
  const content = await fs.readFile(resolvedPath);
  const digest = crypto.createHash('sha256').update(content).digest('hex');
  const manifestPath = path.join(path.dirname(resolvedPath), 'SHA256SUMS');
  await fs.writeFile(manifestPath, `${digest}  ${filename}\n`);
  return { msiPath: resolvedPath, manifestPath, sha256: digest };
}

async function main(args) {
  const options = Object.fromEntries(args.map(arg => {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (!match) throw new Error(`Expected --name=value argument: ${arg}`);
    return [match[1], match[2]];
  }));
  if (!options.msi || !options.version) {
    throw new Error('Usage: node deploy/release-assets.cjs --msi=PATH --version=VERSION');
  }
  console.log(JSON.stringify(await prepareAssets({ msiPath: options.msi, version: options.version })));
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { prepareAssets };
