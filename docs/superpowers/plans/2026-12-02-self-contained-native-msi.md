# Self-contained Native MSI and VPN Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace unified MSI packaging with a repository-local native Electron Forge WiX MSI and remove all integrated OpenVPN and Windows system VPN UI/behavior from the desktop application.

**Architecture:** Use Electron Forge's existing `maker-wix` directly, with a local build wrapper that temporarily injects the allocated version into package metadata and restores original bytes. Remove VPN UI, IPC, runtime controllers and installer assembly while retaining unrelated network/meeting behavior. Verify MSI metadata and payload before the existing release workflow can upload it; migration validation remains an explicit release gate.

**Tech Stack:** Node.js, Electron Forge 7, `@electron-forge/maker-wix`, WiX v3, GitHub Actions, PowerShell Windows Installer COM inspection, Electron renderer/main-process IPC.

**Spec:** `docs/superpowers/specs/2026-12-02-self-contained-native-msi-design.md`

## Global Constraints

- Do not reuse or copy-at-build-time any script, configuration, or data file from `D:/code/jitsi/deploy/skills/msi-build-deploy/tools/clients`.
- Build the final MSI directly with the repository's `@electron-forge/maker-wix` configuration; do not reassemble a custom MSI.
- Do not include OpenVPN, VPN service/runtime, or unified bundle custom actions in the new MSI.
- Remove both integrated OpenVPN and Windows system VPN UI/actions from the app, including exposed IPC and app-owned runtime behavior.
- Keep version allocation, release publication, and build execution owned by this repository's GitHub Actions workflow.
- Temporary package/Forge version injection must restore/remove temporary source changes even when packaging fails.
- Preserve user configuration and recording data; do not clean up user-machine services/registry/configuration outside Windows Installer ownership.
- Package inspection is not a claim of universal Windows installation acceptance; do not publish until disposable-VM migration validation passes.

## Review Focus

- Deep links or iframe messages requesting VPN settings must not open a missing settings panel; test both known VPN message types and unrelated preferences messages (Task 2).
- Removing VPN controls must leave offline/retry/meeting UI usable and remove VPN-only auto-reload coupling; test offline entry interactions (Task 2).
- Windows and non-Windows main-process startup must not register VPN IPC or instantiate VPN controllers; test source/config IPC contract (Task 3).
- Native maker's actual MSI layout/version/shortcut tables must satisfy verifier expectations; validate a locally built MSI, not only a fake inspector result (Task 5).
- Upgrade from unified v1.0.2 must remove the MSI-owned VPN service/runtime while preserving user config/recordings; test in disposable Windows VM and block publication if unavailable (Task 6).

---

## File Map

- `src/index.html`, `src/styles.css`, `src/renderer.js`, `src/offline-entry.js`: remove VPN navigation, panels, controls, event handling, and VPN-only styling while preserving profile/recording/video settings and offline recovery.
- `src/main.js`, `src/preload.js`: remove Windows system VPN and integrated OpenVPN IPC handlers, imports, objects, and shutdown behavior.
- `src/windows-vpn.js`, `src/windows-vpn-list.ps1`, `src/openvpn*.js`, `src/openvpn-service.ps1`, `src/vpn-panel.js`, `src/openvpn-panel.js`, `src/vpn-settings-entry.js`: remove app-owned VPN runtime/UI modules once references are gone.
- `forge.config.js`: remove OpenVPN payload preflight and unified MSI `postMake`; retain native WiX maker and desktop identity/localization.
- `scripts/native-msi-build.cjs`, `scripts/native-msi-build.test.cjs`: inject release version and PE `buildVersion` through a temporary in-repo Forge adapter, invoke native maker, preserve original bytes of all temporarily moved/rewritten files, return copied release-named MSI.
- `scripts/verify-native-msi.cjs`, `scripts/verify-native-msi.test.cjs`: inspect actual Windows Installer metadata and extracted payload; reject missing desktop payload or VPN runtime/service/action.
- `scripts/native-msi-config.test.cjs`: assert native-only maker path and preservation of user data during uninstall.
- `scripts/unified-msi.cjs`, `scripts/private-openvpn.cjs`, `scripts/build-openvpn-bundle.cjs`, `scripts/installer/InstallRoot.cs`, `vendor/openvpn/**`: remove only after reference audit confirms no remaining non-VPN use; keep unrelated code-signing/package functionality if separately referenced.
- `scripts/*vpn*.test.cjs`, `scripts/no-system-vpn.test.cjs`, `scripts/unified-msi.test.cjs`, `scripts/settings-panel.test.cjs`, `scripts/settings-autosave.test.cjs`, `scripts/offline-entry.test.cjs`, `scripts/build-mode.test.cjs`: remove or rewrite tests to cover the remaining app behavior and new installer contract.
- `.github/workflows/build-msi.yml`, `deploy/workflow.test.cjs`: run native build and verifier before checksum/artifact upload; preserve version allocation and release publication contract.
- `deploy/release-assets.cjs`, `deploy/release-assets.test.cjs`: retain current versioned filename/checksum interface.
- `docs/superpowers/specs/2026-12-02-self-contained-native-msi-design.md`, release/user documentation: record VPN removal, native MSI, data-preservation behavior, and migration acceptance status.

## Tasks

### Task 1: Correct native MSI verifier and build wrapper contracts

**Files:**
- Modify: `scripts/native-msi-build.cjs`
- Modify: `scripts/native-msi-build.test.cjs`
- Modify: `scripts/verify-native-msi.cjs`
- Modify: `scripts/verify-native-msi.test.cjs`

**Interfaces:**
- `buildNativeMsi({ version, projectRoot, forgeCli, runForge? }) -> Promise<{ msiPath, nativeMsiPath, version }>`
- `verifyNativeMsi(msiPath, expectedVersion, tools?) -> Promise<{ version, architecture, files, shortcuts, vpnPayloadAbsent }>`

- [ ] **Step 1: Add failing tests for real Forge version/output behavior**

Assert package version drives MSI `ProductVersion` as `major.minor.patch.0`, `buildVersion` is injected, `maker-wix` writes `cloudmeet.msi` in `out/make/wix/x64`, the wrapper copies it to `CloudMeet-<version>-x64.msi`, and original `package.json` bytes are restored on success and failure.

- [ ] **Step 2: Run focused tests and confirm failures**

Run: `node --test scripts/native-msi-build.test.cjs`
Expected: FAIL against the current fake Forge adapter/output assumptions.

- [ ] **Step 3: Implement package-level Forge config selection and version restoration**

Electron Forge prefers an existing `forge.config.js` over a string package-level config path. In a `try/finally`, move the original config to a unique temporary `.cjs` sibling, write `forge.config.js` as a local adapter that loads that original, update package `version`, and set adapter `packagerConfig.buildVersion=<version>.0` while clearing unified-only `preMake`/`postMake`. Invoke Forge CLI without unsupported `--config`; restore package/config bytes and remove temporary files in `finally`. Remove preexisting fixed output `cloudmeet.msi` before build and reject missing or unexpected fresh MSI output; copy the resulting native MSI to the release-assets versioned filename.

- [ ] **Step 4: Add failing MSI verifier tests for template-realistic layout**

Use SummaryInformation platform template (`x64;...`), MSI File/Directory/Component/Shortcut tables, embedded Icon table behavior from the native template, service/custom-action entries, and extracted payload. Assert a normal desktop-only MSI passes, wrong version/platform fails, missing executable or `app.asar` fails, and VPN service/runtime/custom action fails.

- [ ] **Step 5: Implement verifier based on actual MSI tables and administrative extraction**

The native template does not necessarily emit an MSI Icon table row; verify executable/icon payload instead. Fail closed if database tables cannot be read or administrative extraction fails.

- [ ] **Step 6: Run focused tests**

Run: `node --test scripts/native-msi-build.test.cjs scripts/verify-native-msi.test.cjs`
Expected: PASS.

### Task 2: Remove VPN renderer UI and message/event behavior

**Files:**
- Modify: `src/index.html`
- Modify: `src/styles.css`
- Modify: `src/renderer.js`
- Modify: `src/offline-entry.js`
- Delete: `src/vpn-panel.js`
- Delete: `src/openvpn-panel.js`
- Delete: `src/vpn-settings-entry.js`
- Modify: `scripts/settings-panel.test.cjs`
- Modify: `scripts/settings-autosave.test.cjs`
- Modify: `scripts/offline-entry.test.cjs`
- Modify or delete: `scripts/unified-settings.test.cjs`

**Interfaces:**
- Preserve settings tabs `profile`, `recording`, `video` and username save behavior.
- Remove VPN settings tab, VPN offline shortcut, `openvpn-state` and `vpn-panel-visibility` events, VPN save-before-close coupling, and VPN iframe/deep-link message handling.

- [ ] **Step 1: Write failing renderer contract tests**

Assert settings contains no VPN tab/panel/buttons or VPN script includes; settings close still saves profile edits and recording/video panels remain; offline recovery has retry without VPN shortcut; VPN-related remote messages are ignored and unrelated preference messages still work.

- [ ] **Step 2: Run renderer tests to verify they fail**

Run: `node --test scripts/settings-panel.test.cjs scripts/settings-autosave.test.cjs scripts/offline-entry.test.cjs scripts/unified-settings.test.cjs`
Expected: FAIL because current UI and event behavior still expose VPN.

- [ ] **Step 3: Remove VPN markup, renderer event hooks, styles and modules**

Delete only VPN-specific blocks and selectors; preserve general network status, offline retry, user profile, recording and video settings.

- [ ] **Step 4: Run renderer tests**

Run the same focused command.
Expected: PASS; no app renderer entry point or markup references removed VPN modules/controls.

### Task 3: Remove main-process VPN IPC and runtime code

**Files:**
- Modify: `src/main.js`
- Modify: `src/preload.js`
- Delete: `src/windows-vpn.js`
- Delete: `src/windows-vpn-list.ps1`
- Delete: `src/openvpn.js`
- Delete: `src/openvpn-native.js`
- Delete: `src/openvpn-management.js`
- Delete: `src/openvpn-probe.js`
- Delete: `src/openvpn-config.js`
- Delete: `src/openvpn-service.ps1`
- Modify: regression discovery/package scripts only where explicit VPN suites are listed
- Delete or rewrite: `scripts/windows-vpn.test.cjs`, `scripts/openvpn*.test.cjs`, VPN live verifier scripts

**Interfaces:**
- Preserve non-VPN preload bridge APIs and main-process lifecycle.
- No `openvpn-*`, Windows system VPN IPC handlers, `createOpenVpn`, `createWindowsVpn`, or VPN shutdown/dispose handlers remain.

- [ ] **Step 1: Write failing IPC/source contract tests**

Assert preload exposes no VPN methods; main process does not import/register integrated or system VPN handlers; generic application startup/quit handlers remain.

- [ ] **Step 2: Run tests and confirm failures**

Run: `node --test scripts/no-system-vpn.test.cjs scripts/openvpn-installer.test.cjs`
Expected: FAIL because existing tests and source still assert VPN behavior.

- [ ] **Step 3: Remove VPN IPC, managers and app-owned runtime modules**

Delete obsolete VPN-specific test/live entrypoints after checking each is referenced only by VPN code. Do not remove reusable generic utilities.

- [ ] **Step 4: Run IPC tests and static reference audit**

Run: `node --test scripts/no-system-vpn.test.cjs`; search `src` for `openvpn`, `OpenVPN`, `Windows VPN`, `openVpn`, `VpnSettingsEntry`, `createWindowsVpn`.
Expected: PASS; no VPN app source references remain except generic documentation/comment explicitly unrelated, if any, which must be reviewed.

### Task 4: Switch packaging configuration to native desktop MSI and retire VPN installer assembly

**Files:**
- Modify: `forge.config.js`
- Modify: `scripts/native-msi-config.test.cjs`
- Modify: `scripts/build-mode.test.cjs`
- Delete after reference audit: `scripts/unified-msi.cjs`, `scripts/private-openvpn.cjs`, `scripts/build-openvpn-bundle.cjs`, `scripts/build-install-root.cjs`, `scripts/installer/InstallRoot.cs`, `scripts/installer/InstallRoot.csproj`, `vendor/openvpn/**`, VPN-only installer assets/tests

**Interfaces:**
- Native maker keeps upgrade code `CF24C64F-7B2E-43DE-92E9-581984AD2437`, product name/short name, x64, Chinese language/codepage and shortcut configuration.
- Preserve existing user configuration/recordings when uninstall cleanup runs; the app-specific purge must exclude these data directories.

- [ ] **Step 1: Add failing maker configuration and uninstall-data tests**

Assert no OpenVPN preflight/unified postMake hooks, native maker remains configured, and generated WiX uninstall cleanup preserves `config` and `log` data while removing ordinary application files.

- [ ] **Step 2: Run focused tests and confirm failures**

Run: `node --test scripts/native-msi-config.test.cjs scripts/build-mode.test.cjs`
Expected: FAIL against current hooks and full-root RemoveFolderEx behavior.

- [ ] **Step 3: Configure native maker and narrow uninstall cleanup**

Remove OpenVPN preMake and unified MSI postMake. Modify the generated WiX template with a local beforeCreate hook so uninstall purge excludes user VPN configuration/log data (or preserves equivalent migrated data outside install root); do not run service/registry cleanup outside MSI ownership.

- [ ] **Step 4: Audit references and remove obsolete installer-only VPN code/assets/tests**

Delete vendor OpenVPN packages/licenses only if no in-app/non-installer references remain after Task 3. Retain unrelated code-sign, generic build, and app resources.

- [ ] **Step 5: Run focused packaging tests**

Run: `node --test scripts/native-msi-config.test.cjs scripts/build-mode.test.cjs scripts/uninstall-launcher.test.cjs`
Expected: PASS; tests no longer depend on unified MSI source as upgrade identity authority.

### Task 5: Wire native build and MSI verification into existing release workflow

**Files:**
- Modify: `.github/workflows/build-msi.yml`
- Modify: `deploy/workflow.test.cjs`
- Keep unchanged unless native naming requires a tested adaptation: `deploy/release-assets.cjs`, `deploy/release-assets.test.cjs`

**Interfaces:**
- Workflow consumes allocated version from existing allocation job.
- Local wrapper returns versioned `CloudMeet-<version>-x64.msi`; verifier must pass on that exact file before checksum/artifact upload.

- [ ] **Step 1: Write failing workflow order/contract tests**

Assert local wrapper is invoked with allocated version; MSI verification runs after build and before release-assets/checksum/upload; no external sibling tools/clients path is referenced; upload uses only the verified MSI and `SHA256SUMS`.

- [ ] **Step 2: Run workflow tests and confirm failure**

Run: `node --test deploy/workflow.test.cjs deploy/release-assets.test.cjs`
Expected: FAIL because workflow currently invokes `npm run make` and selects unified output.

- [ ] **Step 3: Update build job to build, verify, then checksum native MSI**

Keep version allocation, ledger commit, artifact name, checksum format, draft release behavior and no-deploy guarantee unchanged. Verification failure must fail the build job before artifact upload.

- [ ] **Step 4: Run workflow and release asset tests**

Run: `node --test deploy/workflow.test.cjs deploy/release-assets.test.cjs`
Expected: PASS.

### Task 6: Full verification and migration acceptance gate

**Files:**
- Modify: release/user documentation identified during implementation
- Modify: design doc only for implementation facts that refine existing decisions

- [ ] **Step 1: Run the complete repository test suite**

Run: `npm test`
Expected: PASS; no obsolete VPN tests/modules remain in regression discovery.

- [ ] **Step 2: Build native MSI locally on Windows using a non-release version**

Run local wrapper, inspect MSI tables and extracted payload, confirm exact version, x64 architecture, icon/executable/app.asar, shortcuts, no VPN files/service/actions, and byte-identical restoration of `package.json` after success and forced failure.

- [ ] **Step 3: Validate migration in a disposable Windows VM**

Test clean install, same-version/downgrade policy, upgrade from prior native desktop MSI and upgrade from unified v1.0.2 MSI. Confirm VPN UI is absent, MSI-owned VPN service/runtime is removed on major upgrade/uninstall, user config and recordings are preserved, app launches, shortcuts work and uninstall succeeds. Never use the developer's primary Windows installation.

- [ ] **Step 4: Gate release on VM evidence**

If no disposable VM or v1.0.2 migration fixture is available, document the blocker and do not publish/release. Package-level tests do not substitute for migration acceptance.

- [ ] **Step 5: Run final static checks**

Run: `git diff --check`; repository search for external `D:/code/jitsi/deploy` build references and app VPN symbols.
Expected: clean diff and no external dependency or VPN UI/runtime references in shipped app/installer paths.

- [ ] **Step 6: Review final diff and commit only after all local gates pass**

Do not push, publish, deploy, or create a public release as part of this plan.
