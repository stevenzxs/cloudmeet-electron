# Logout Stays on Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep explicit Electron-shell logout on `/cm/login`, while preserving top-level login for session-expiry redirects.

**Architecture:** The Vue app marks its explicit logout navigation with a query parameter. Electron treats the marked same-origin login navigation as an ordinary embedded route, but continues intercepting unmarked `/cm/login` navigations. Regression tests pin both branches.

**Tech Stack:** Vue 3, Vue Router, Electron, Node.js `node:test` source-regression tests.

**Spec:** `docs/superpowers/specs/2026-12-02-logout-stays-on-login-design.md`

## Global Constraints

- Explicit logout remains on the login page at pathname `/cm/login`.
- Unmarked same-origin `/cm/login` continues to trigger top-level Electron authentication.
- Do not alter off-origin navigation protections or login cancellation behavior.
- Do not change the separate main-window visibility fix.

## Review Focus

- Marker is only attached after successful explicit logout; failed logout remains on the current page and reports its error.
- Vue route matching still resolves `/login` with its query marker to the login component.
- Marker detection is limited to the exact configured origin and login pathname; off-origin lookalikes remain denied.
- Unmarked session-expiry login navigation still opens the top-level login window.
- The query marker is not reused as the top-level login return target (`/desktop`).

---

### Task 1: Mark explicit web logout

**Files:**
- Modify: `D:\code\jitsi\jitsi-meet-web\src\views\DesktopHomeView.vue`
- Test: `D:\code\jitsi\jitsi-meet-web\tests\auth-flow.test.mjs`

**Interfaces:**
- Consumes: existing `confirmLogout()` and Vue Router.
- Produces: on successful logout, navigation to `/login?logout=1`; failed logout behavior remains unchanged.

- [ ] **Step 1: Add a failing regression test** named `explicit logout navigates to login with an Electron logout marker`; assert that the `confirmLogout` success branch calls `router.replace('/login?logout=1')` after `await auth.logout()`.
- [ ] **Step 2: Run `node --test tests/auth-flow.test.mjs` from `D:\code\jitsi\jitsi-meet-web`; verify the new assertion fails against the current `/login` navigation.**
- [ ] **Step 3: Change only the successful logout route in `DesktopHomeView.vue` to `/login?logout=1`.**
- [ ] **Step 4: Run `node --test tests/auth-flow.test.mjs`; verify all tests pass.**

### Task 2: Let marked logout navigation stay embedded

**Files:**
- Modify: `D:\code\jitsi\jitsi-meet-electron\src\main.js`
- Test: `D:\code\jitsi\jitsi-meet-electron\scripts\top-level-login.test.cjs`

**Interfaces:**
- Consumes: query marker `logout=1` and existing `isLoginRoute(rawUrl)`.
- Produces: a marker check that bypasses top-level login only for same-origin `/cm/login?logout=1`; unmarked login remains intercepted.

- [ ] **Step 1: Add regression assertions** proving explicit marked logout is allowed to remain embedded, unmarked same-origin `/cm/login` still invokes `openTopLevelLogin`, and an off-origin URL containing `/cm/login?logout=1` does not qualify.
- [ ] **Step 2: Run `node --test scripts/top-level-login.test.cjs` from `D:\code\jitsi\jitsi-meet-electron`; verify the marked-logout assertion fails before implementation.**
- [ ] **Step 3: Update both top-level-frame navigation handlers (`will-navigate` and `will-frame-navigate`) to skip the login interception only when the URL has exact configured origin, pathname `/cm/login`, and query parameter `logout=1`. Keep the current off-origin guards unchanged.**
- [ ] **Step 4: Run `node --test scripts/top-level-login.test.cjs`; verify all assertions pass.**

### Task 3: Cross-repository verification

**Files:** No additional source changes expected.

- [ ] **Step 1: Run `npm run verify` from `D:\code\jitsi\jitsi-meet-web`; verify regression tests, type-check/build, and webview syntax checks pass.**
- [ ] **Step 2: Run `npm run verify` from `D:\code\jitsi\jitsi-meet-electron`; verify regression tests and JavaScript syntax checks pass.**
- [ ] **Step 3: Run `git diff --check` in both repositories and inspect status/diffs; preserve unrelated user files and do not commit or push without authorization.**
