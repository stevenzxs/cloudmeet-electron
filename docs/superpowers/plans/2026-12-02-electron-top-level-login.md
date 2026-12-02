# Electron Top-Level Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Authenticate in a trusted top-level CloudMeet window so the server session cookie is established, return to the existing Electron desktop shell, and reopen top-level login after logout/session expiry.

**Architecture:** Main process owns a dedicated, restricted login `BrowserWindow` loading the configured site's `/cm/login?redirect=/desktop`. On same-origin navigation to the desktop route, it verifies the session by running a credentialed `/mapi/auth/me` fetch in that top-level window; only a successful authenticated response closes the login window and notifies the shell to load its desktop iframe. The main process also observes the configured-origin desktop iframe navigation; when it reaches `/cm/login` after logout/session expiry, it returns to the same top-level login flow. The existing shell remains responsible for desktop readiness handshake and offline fallback.

**Tech Stack:** Electron BrowserWindow/webContents, controlled preload IPC, Node.js built-in regression tests.

**Spec:** `docs/superpowers/specs/2026-12-02-electron-top-level-login-design.md`

## Global Constraints

- Never read, copy, synthesize, or inject session cookies or CSRF tokens in Electron code.
- Only the configured deployment origin may load in the login window; external navigation must not be embedded.
- Require a successful authenticated `/mapi/auth/me` check before closing login and loading the desktop iframe.
- Preserve existing desktop handshake, offline retry behavior, and main shell UI.
- Login window has no Node integration and exposes no privileged IPC to the remote page.

## Review Focus

- Cold start without a session opens top-level login rather than the local-origin iframe; test configured login URL construction.
- Login route alone must not be mistaken for success; test auth check gates completion.
- Failed/unauthorized `/auth/me` keeps login open; test 401/non-OK outcome.
- Off-origin redirects/popups cannot load inside the privileged login window; test navigation policy.
- Closing login without authenticating must not mark shell ready or load the desktop; test cancel/close behavior.
- Desktop iframe redirect to same-origin `/cm/login` after logout returns to top-level login; test this transition and reject off-origin lookalikes.

---

## File Map

- `src/main.js`: own login window lifecycle, restricted navigation, session validation, shell coordination, and logout/session-expiry redirect detection.
- `src/preload.js`: expose only a completion notification for the local shell (no cookie API).
- `src/renderer.js`: defer desktop iframe startup until main process signals authenticated completion; preserve configured URL and respond to re-login requests.
- `scripts/top-level-login.test.cjs`: regression checks for login URL, origin restrictions, auth verification gate, logout redirect detection, and IPC wiring.

### Task 1: Add explicit login state and a restricted top-level login window

**Files:**
- Modify: `src/main.js`
- Modify: `src/preload.js`
- Modify: `src/renderer.js`
- Test: `scripts/top-level-login.test.cjs`

**Interfaces:**
- Main process helper `openTopLevelLogin(): void` creates/shows the login BrowserWindow.
- `validateTopLevelLogin(contents): Promise<boolean>` runs a credentialed `/mapi/auth/me` check in the site's top-level document context.
- Preload exposes `onTopLevelLoginComplete(handler)` to the local shell only.
- Renderer does not call `loadFrameUrl` until it receives the completion event; it then loads the configured desktop URL. Main process can request a fresh top-level login when the desktop iframe navigates to same-origin `/cm/login`.

- [ ] **Step 1: Write failing tests**

Add tests verifying: the login URL is composed from `deploymentConfig.origin` with `/cm/login?redirect=/desktop`; navigation allowlist compares exact origin; login success requires `/mapi/auth/me` success; the iframe load is gated on the IPC completion event; and same-origin desktop navigation to `/cm/login` requests top-level login while off-origin URLs do not.

- [ ] **Step 2: Run tests and verify expected failures**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: tests fail because the top-level login window and startup gate do not exist.

- [ ] **Step 3: Implement login window lifecycle**

Create a dedicated BrowserWindow with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and no app preload. Load only the configured deployment login URL. Deny popups and prevent navigation to any URL whose origin differs from `deploymentConfig.origin`; close/deny external requests rather than embedding them. On same-origin navigation to `/desktop`, verify login by calling `fetch('/mapi/auth/me', { credentials: 'include' })` through `webContents.executeJavaScript`; treat only HTTP success plus a valid user response as authenticated. On success, close login and send a completion event to the main shell.

- [ ] **Step 4: Gate initial iframe loading**

On cold start, request auth state in the main process's default session using an authenticated session check. If authenticated, load the configured desktop iframe normally; otherwise open the top-level login window and keep the offline overlay from showing over the login flow. On login completion, tell renderer to call `loadFrameUrl(config.desktopUrl)`. When the iframe navigates to exact same-origin `/cm/login` (logout or expired session), notify the shell and open/reuse the top-level login window instead of allowing embedded login. If login closes before completion, retain the login-required state and allow retry/reopen without falsely starting the desktop.

- [ ] **Step 5: Verify targeted and full suites**

Run: `node --test scripts/top-level-login.test.cjs`
Expected: all top-level login cases pass.

Run: `npm run verify`
Expected: all regression tests and syntax checks pass.

- [ ] **Step 6: Review diff and scope**

Run: `git diff --check` and inspect only the planned files. Confirm no cookie/token access or logging was added and no existing user changes were overwritten.
