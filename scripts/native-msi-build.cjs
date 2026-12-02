const fs = require('node:fs/promises');
const path = require('node:path');

function validateVersion(version) {
  if (typeof version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
      || version.split('.').some(part => Number(part) > 255)) {
    throw new TypeError('MSI version must be a numeric major.minor.patch version with parts <= 255');
  }
}

function adapterSource(version, projectRoot) {
  return `const path = require('node:path');
const config = require(path.join(${JSON.stringify(projectRoot)}, 'forge.config.js'));
config.hooks.preMake = undefined;
config.hooks.postMake = undefined;
config.packagerConfig.buildVersion = ${JSON.stringify(`${version}.0`)};
config.hooks.resolveForgeConfig = async (_forgeConfig, resolved) => {
  const wixMaker = resolved.makers.find(item => item.name === '@electron-forge/maker-wix');
  if (!wixMaker) throw new Error('Native WiX maker is not configured');
  wixMaker.config = { ...wixMaker.config, version: ${JSON.stringify(version)}, arch: 'x64' };
  return resolved;
};
module.exports = config;
`;
}

async function buildNativeMsi({ version, projectRoot, forgeCli, runForge }) {
  validateVersion(version);
  if (!projectRoot || !forgeCli) throw new TypeError('projectRoot and forgeCli are required');
  const root = path.resolve(projectRoot);
  const packageFile = path.join(root, 'package.json');
  const outputDir = path.join(root, 'out', 'make', 'wix', 'x64');
  const nativeMsiPath = path.join(outputDir, 'cloudmeet.msi');
  const originals = [];
  const adapter = path.join(root, 'forge.config.native-msi.cjs');
  for (const file of [packageFile, adapter]) {
    let bytes = null;
    try { bytes = await fs.readFile(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    originals.push([file, bytes]);
  }
  const startedAt = Date.now();
  try {
    await fs.rm(nativeMsiPath, { force: true });
    const pkg = JSON.parse(originals[0][1].toString('utf8'));
    pkg.version = version;
    pkg.config = { ...pkg.config, forge: path.basename(adapter) };
    await fs.writeFile(packageFile, `${JSON.stringify(pkg, null, 2)}\n`);
    await fs.writeFile(adapter, adapterSource(version, root));
    const execute = runForge || (async () => {
      const { execFile } = require('node:child_process');
      const { promisify } = require('node:util');
      await promisify(execFile)(process.execPath, [forgeCli, 'make', '--platform=win32', '--arch=x64'], {
        cwd: root, windowsHide: true, maxBuffer: 16 * 1024 * 1024,
      });
    });
    await execute({ configPath: adapter, outputDir, version, projectRoot: root });
    const entries = await fs.readdir(outputDir, { withFileTypes: true });
    const candidates = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.msi')) continue;
      const file = path.join(outputDir, entry.name);
      if ((await fs.stat(file)).mtimeMs < startedAt) continue;
      if (entry.name.toLowerCase() !== 'cloudmeet.msi') {
        throw new Error(`Unexpected fresh MSI output from native maker: ${entry.name}`);
      }
      candidates.push(file);
    }
    if (candidates.length !== 1) throw new Error(`Expected exactly one fresh native MSI for ${version}; found ${candidates.length}`);
    const versionedPath = path.join(outputDir, `CloudMeet-${version}-x64.msi`);
    await fs.copyFile(candidates[0], versionedPath);
    return { msiPath: versionedPath, nativeMsiPath: candidates[0], version };
  } finally {
    for (const [file, bytes] of originals.reverse()) {
      if (bytes === null) await fs.rm(file, { force: true });
      else await fs.writeFile(file, bytes);
    }
  }
}

module.exports = { buildNativeMsi, validateVersion, adapterSource };

if (require.main === module) {
  const [version, projectRoot = process.cwd()] = process.argv.slice(2);
  buildNativeMsi({ version, projectRoot,
    forgeCli: path.join(projectRoot, 'node_modules', '@electron-forge', 'cli', 'dist', 'electron-forge.js') })
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
