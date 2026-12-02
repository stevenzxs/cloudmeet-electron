# Electron Single-Window Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep authentication, desktop use, logout, and session-expiry reauthentication inside one Electron shell window.

**Architecture:** The renderer always loads the configured desktop URL in the shell iframe. The Web router handles login and protected-route redirects in that iframe; Electron stops intercepting embedded login navigation into a separate BrowserWindow and removes the top-level login startup/completion flow.

**Tech Stack:** Electron, Node.js, existing `node:test` regression suite.

**Spec:** `docs/superpowers/specs/2026-12-02-single-window-auth-design.md`

## Global Constraints

- Do not share cookies with Chrome or other browsers.
- Do not replace the Electron shell with direct remote navigation.
- Preserve shell title bar, controls, and Electron desktop integrations.
- Login, logout, and session-expiry reauthentication remain in the same iframe/window.
- Do not commit or push.

## Review Focus

- Cold startup without Electron cookies: iframe must display login, not blank shell or a second window; cover in startup tests.
- Successful login: Web router should stay in the iframe and reach desktop; preserve URL/loading contract.
- Explicit logout marker: logout login route must not trigger Electron top-level login; retain current coverage.
- Session expiry: embedded login navigation must remain in iframe and not show a separate window; assert no interceptor path.
- Electron integrations and shell remain active; retain existing renderer shell and iframe tests.

---

### Task 1: Make iframe the only authentication surface

**Files:**
- Modify: `src/renderer.js` startup and login IPC listeners
- Modify: `src/main.js` top-level login window functions and embedded-login navigation handlers
- Test: `scripts/top-level-login.test.cjs`

**Interfaces:**
- Renderer continues to use `loadFrameUrl(url)` and configured `deploymentConfig.desktopUrl`.
- Remove the top-level login flow (`openTopLevelLogin`, `completeTopLevelLogin`, login-window navigation handlers) when no other callers remain.
- Main process must not intercept iframe `/cm/login` navigation into a new window.

- [x] **Step 1: Add failing regression assertions**

Assert the renderer startup loads the configured desktop URL into the iframe without calling `openTopLevelLogin()`. Assert Electron does not call `preventDefault()` / `openTopLevelLogin()` for an embedded `/cm/login` navigation and does not construct a top-level login BrowserWindow. Keep explicit logout and shell-presence assertions.

- [x] **Step 2: Run focused tests and verify expected failure**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: FAIL because current startup requests a separate login window and embedded login interception opens it.

- [x] **Step 3: Implement single-window iframe authentication**

Change renderer startup to set the configured desktop URL as pending and load it immediately in the shell iframe. Remove login-required blanking/prompt/retry handling that blocks the iframe. Remove Electron's embedded-login interception and top-level login BrowserWindow lifecycle. Keep the main shell visible and retain the configured-origin navigation reporting needed by existing offline handling.

- [x] **Step 4: Run focused tests**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: PASS, proving the shell iframe is the sole login surface and logout-related behavior remains covered.

- [x] **Step 5: Run full verification**

Run: `npm run verify`
Expected: all regression tests pass (allowing existing documented skips) and main/renderer syntax checks pass.

- [x] **Step 6: Review diff and workspace**

Run: `git diff --check` and inspect `git status --short` / `git diff`.
Expected: only relevant planned changes plus pre-existing user changes; do not remove unrelated untracked artifacts; no commit or push.
