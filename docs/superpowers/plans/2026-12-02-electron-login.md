# Electron Existing-Site Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Electron users see and complete the existing CloudMeet login page without the shell incorrectly covering it with the offline message.

**Architecture:** Keep authentication in the remote site. Extend the local offline-entry controller to recognize only the site's existing `/cm/login` route as an authentication page; the real desktop page still needs the existing trusted handshake before the overlay is dismissed. Keep the timeout fallback for other non-responsive states.

**Implementation ruling:** Electron's renderer cannot read the cross-origin iframe URL. The main process therefore filters `did-frame-navigate` events to the configured deployment origin and forwards navigation to the renderer over a narrow preload IPC method; the renderer route-checks `/cm/login` before suppressing the overlay. This preserves the spec's origin restriction without weakening web security.

**Tech Stack:** Electron renderer JavaScript, Node.js built-in test runner, VM-based unit tests.

**Spec:** `docs/superpowers/specs/2026-12-02-electron-login-design.md`

## Global Constraints

- Reuse website login and session; do not add native login, auth API, token storage, or server changes.
- Do not dismiss desktop startup state until the existing trusted handshake is received.
- Preserve offline retry behavior when the remote service is actually unreachable.
- Make the minimal change in offline-entry state handling and its regression test.

## Review Focus

- Login route must be constrained to the configured origin; test that an unrelated origin cannot release the offline overlay.
- A login page must remain visible after the 10-second timeout; test its login-route navigation handling.
- A desktop page must remain covered until a valid same-origin trusted handshake; retain and run the existing test.
- A page that never navigates to login and never handshakes must still show the offline retry message; retain and run timeout test.

---

### Task 1: Keep the existing login route visible

**Files:**
- Modify: `src/main.js`, `src/preload.js`, `src/renderer.js`, `src/offline-entry.js`
- Test: `scripts/offline-entry.test.cjs`

**Interfaces:**
- Consumes `frame` and `reload` in `window.createOfflineEntry({ frame, reload })`.
- Keep the existing `start(url)`, `message(event)` interface; add `navigation(url)` for navigation URLs delivered from the main process through preload IPC.

- [ ] **Step 1: Write failing tests**

In `scripts/offline-entry.test.cjs`, add tests asserting:
- Same-origin `https://example.com/cm/login?redirect=/desktop` navigation prevents the offline timeout from showing the failure card.
- An off-origin `/cm/login` URL does not suppress timeout failure.
- Existing trusted-handshake test still hides the overlay; untrusted source/origin still does not.

- [ ] **Step 2: Run targeted tests and verify failure**

Run: `node --test scripts/offline-entry.test.cjs`
Expected: new login-route test fails because no navigation handler exists yet.

- [ ] **Step 3: Implement route-aware timeout in `src/offline-entry.js`**

Add a method to record iframe navigation. Suppress the timeout failure only when parsed navigation origin equals the configured origin and its pathname is `/cm/login` (allow a trailing slash). Do not treat the login route as a desktop handshake; keep the spinner/overlay state non-blocking so the iframe login form is visible, and keep current trusted message checks for desktop readiness.

- [ ] **Step 4: Wire iframe navigation from the main process**

Listen for `did-frame-navigate` on the main window's `webContents`. Forward navigation URLs only when their origin matches `deploymentConfig.origin`; expose a narrow `onDeploymentFrameNavigation(handler)` method in `src/preload.js` and connect it to `offlineEntry.navigation` in `src/renderer.js`. The renderer must still verify the exact `/cm/login` route. This avoids attempting cross-origin iframe reads in the renderer.

- [ ] **Step 5: Run regression tests**

Run: `node --test scripts/offline-entry.test.cjs`
Expected: all tests pass, including login, wrong-origin, handshake, and offline-timeout cases.

Run: `npm run verify`
Expected: regression suite and syntax checks pass.

- [ ] **Step 6: Review diff**

Run: `git diff --check` and inspect `src/main.js`, `src/preload.js`, `src/renderer.js`, `src/offline-entry.js`, and `scripts/offline-entry.test.cjs` for scope and correctness. Do not commit unless separately requested.
