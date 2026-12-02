const path = require('node:path');
const config = require(path.join("D:\\code\\jitsi\\jitsi-meet-electron", 'forge.config.js'));
config.hooks.preMake = undefined;
config.hooks.postMake = undefined;
config.packagerConfig.buildVersion = "1.0.9.0";
for (const maker of config.makers.filter(item => item.name === '@electron-forge/maker-wix')) {
  const baseConfig = maker.config;
  maker.config = targetArch => ({
    ...baseConfig,
    version: "1.0.9",
    arch: targetArch === 'x64' ? 'x64' : 'x86',
  });
}
module.exports = config;
