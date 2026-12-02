# Electron Existing Session Startup Design

## Intent

When Electron starts with an already-valid CloudMeet session, open the desktop workspace directly instead of leaving a separate login window on the public home page. Users without a valid session still get the existing top-level login flow.

## Goals

- Validate the configured deployment's existing authenticated session before opening the top-level login window.
- On success, mark top-level login complete and let the main window load the desktop workspace.
- On failure, retain the existing login window and authentication flow.
- Keep Web routing behavior and explicit logout behavior unchanged.

## Non-goals

- Forcing users with a valid session to re-enter credentials.
- Changing session expiry handling, deployment origin rules, or login navigation security.
- Changing the public Web `/login` redirect behavior.

## Approaches

1. **Electron pre-validates the existing session (recommended):** check the configured `/mapi/auth/me` endpoint in the main window before opening the top-level login window. If authenticated, complete login and show the desktop; otherwise open the login window. This fixes Electron startup without changing shared Web routing.
2. **Change Web login routing for Electron:** add an Electron-specific query flag that prevents the existing-session redirect. This still presents a credential page to an already-authenticated user and changes shared Web behavior, so it does not meet the requested direct-entry experience.

## Design

At startup, the Electron main process loads the hidden shell and asks its WebContents to validate the session against the configured origin using the existing `/mapi/auth/me` validation contract. A successful response with an approved user completes the top-level login state, causing the renderer to load the configured desktop URL and the main window to show. A failed request, unauthenticated response, or invalid profile opens the existing top-level login window. Validation remains restricted to the configured origin and does not alter explicit logout or session-expiry handling.

## Verification

Add regression coverage for the startup decision: valid session skips the login window and completes login; invalid/unavailable session opens the login window. Run the Electron regression suite and syntax checks.
