# Self-contained Native MSI Design

## Intent

Make the Windows MSI build self-contained in `jitsi-meet-electron` and use Electron Forge's native WiX maker flow, matching the successful `tools/clients` packaging approach without importing or referencing files from `D:/code/jitsi/deploy`. Remove the custom unified-MSI assembly, bundled OpenVPN/VPN Runtime, and all VPN UI and behavior from the CloudMeet desktop application so the MSI installs only the desktop client.

## Goals

- Build the final MSI directly with the repository's `@electron-forge/maker-wix` configuration.
- Keep version allocation, release publication, and build execution owned by this repository's GitHub Actions workflow.
- Keep any required Forge adaptation and package verification code in this repository.
- Remove both integrated OpenVPN and Windows system VPN UI/actions from the app, including exposed IPC and app-owned runtime behavior.
- Verify the produced MSI's version, expected client payload, icon/resource presence, and installer metadata before publishing.
- Preserve a stable product/upgrade identity where compatible with existing installations.

## Non-goals

- Do not reuse or copy-at-build-time any script, configuration, or data file from `D:/code/jitsi/deploy/skills/msi-build-deploy/tools/clients`.
- Do not include OpenVPN, VPN service/runtime, or unified bundle custom actions in the new MSI.
- Do not retain any app UI or behavior for integrated OpenVPN or Windows system VPN dialing.
- Do not change server deployment behavior or automatically install/deploy the MSI on a machine.
- Do not claim that package inspection alone proves installation success on every Windows machine.

## Approaches considered

1. **Self-contained native Forge flow (selected):** implement the necessary version adaptation and MSI checks locally, invoke the existing native WiX maker, and publish that MSI directly. This best matches the known-good packaging path while making the repository independently buildable.
2. **Replace only the MSI packager but retain VPN UI/runtime behavior in the app:** rejected because the desktop-only MSI would leave the VPN UI nonfunctional or require an unrequested second installer.
3. **Reference `tools/clients` directly from the build:** rejected because it makes this repository dependent on a sibling checkout and is not independent.

## Design decisions

- The workflow remains the source of release version allocation and GitHub Release publication.
- A repository-local adapter may temporarily provide the allocated version to Forge, but must restore/remove temporary source changes even when packaging fails.
- Forge's native maker output becomes the artifact passed to checksum, verification, upload, and release steps; there is no custom MSI `postMake` reassembly.
- Remove all in-app VPN UI and behavior: integrated OpenVPN and Windows system VPN dialing, their IPC endpoints, panels, settings, app-owned scripts, and tests. Do not remove unrelated generic network/meeting behavior.
- Retain the existing MSI product/upgrade identity only if the native maker can express it correctly and upgrade behavior is verified. The transition from unified MSI to desktop-only MSI must not silently remove user data or leave a registered VPN service behind; migration behavior must be explicit in the implementation plan.
- All new scripts, tests, and workflow changes live inside this repository.

## Constraints and open implementation details

- Existing `v1.0.2` is a unified MSI and may already be installed. With the accepted scope, upgrading may remove the old VPN service/runtime and the app will no longer offer VPN functions. Preserve user configuration and recording data; do not clean up user machine services/registry/configuration outside Windows Installer's ownership.
- Existing `.github/workflows/build-msi.yml` allocates a version, builds, and publishes. Its release contract should remain intact unless implementation proves a minimal adjustment is necessary.
- This design authorizes planning only; no production code, workflow, or installer behavior has been changed yet.

## Scope update (2026-12-02)

The user selected the desktop-only MSI and explicitly expanded scope to remove all VPN UI/behavior from the application. This includes both integrated OpenVPN and Windows system VPN dialing. The app will no longer promise VPN support. An upgrade from the unified MSI may remove the VPN service through normal Windows Installer MajorUpgrade behavior; user config and recordings must remain untouched. No separate VPN installer is in scope.
