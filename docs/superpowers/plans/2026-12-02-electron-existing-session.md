# Electron Existing Session Startup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Have Electron enter the desktop workspace directly when its configured deployment already has a valid approved session.

**Architecture:** Electron's top-level auth window loads the protected desktop route. The Web router validates the session in its same-origin context: an approved session remains on desktop and Electron completes login; otherwise the router sends the window to the login form, preserving the existing flow.

**Tech Stack:** Electron, Node.js, existing `node:test` regression tests.

**Spec:** `docs/superpowers/specs/2026-12-02-electron-existing-session-design.md`

## Global Constraints

- Keep session validation restricted to `deploymentConfig.origin`.
- Do not change Web routing, explicit logout behavior, or session-expiry handling.
- Preserve the existing top-level login flow for missing, invalid, or unavailable sessions.
- Do not commit or push.

## Review Focus

- Approved session: startup must remain on the protected desktop route and complete Electron login; test this decision.
- Missing/invalid session or unavailable endpoint: the protected route must resolve to the existing login form; retain tests for the existing flow.
- A stale or non-approved profile must not count as authenticated; test the accepted profile contract.
- Existing logout and embedded-login interception must remain unchanged; retain and run their regression tests.
- Auth routing must remain on the configured deployment origin; test/assert that the login URL is built from `deploymentConfig.origin`.

---

### Task 1: Gate startup on existing session validation

**Files:**
- Modify: `src/main.js` startup flow around `createMainWindow()` / `openTopLevelLogin()`
- Test: `scripts/top-level-login.test.cjs`

**Interfaces:**
- Reuse `handleTopLevelLoginNavigation(loginWindow, url)` and `validateTopLevelLogin(contents)`.
- The top-level window begins at the protected desktop route and completes only after the existing approved-user validation succeeds.

- [x] **Step 1: Add regression assertions**

Add tests asserting the top-level auth window begins at `/cm/desktop`, and that navigation handling validates an approved session before calling `completeTopLevelLogin()`. Ensure the login URL is derived from `deploymentConfig.desktopUrl` and the existing validation contract requires approved status.

- [x] **Step 2: Run the focused test and confirm failure**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: FAIL because the top-level login window currently starts at `/cm/login` rather than the protected desktop route.

- [x] **Step 3: Implement the startup decision in `src/main.js`**

Load `deploymentConfig.desktopUrl` in the top-level auth window. Its Web router already redirects unauthenticated users to `/cm/login?redirect=/desktop`; approved sessions remain on `/cm/desktop`, where `handleTopLevelLoginNavigation()` validates the session and calls `completeTopLevelLogin()`. Strengthen `validateTopLevelLogin()` to require `user.status === 'APPROVED'`, matching the Web auth store. Keep the main window hidden until existing completion/cancellation handlers show it.

- [x] **Step 4: Run focused and full verification**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: PASS, including protected desktop startup and approved-session validation cases.

Run: `npm run verify`
Expected: all regression tests and JavaScript syntax checks pass.

- [x] **Step 5: Review final diff and whitespace**

Run: `git diff --check` and inspect `git status --short` / `git diff`.
Expected: only the planned Electron source/test changes plus already-existing user changes remain; no generated build artifacts. Do not commit or push.
