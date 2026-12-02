# Electron Single-Window Authentication Design

## Intent

Keep authentication and the desktop workspace inside the existing Electron shell window, avoiding the unstable separate login-window flow.

## Goals

- Use the shell's existing iframe for login, desktop, and re-authentication after logout or session expiry.
- Do not create or show a separate top-level login BrowserWindow.
- Preserve the shell title bar, controls, and Electron desktop integrations.
- Let the Web app's router resolve login and authenticated desktop routes in the Electron session.

## Non-goals

- Sharing cookies with Chrome or other browsers.
- Replacing the Electron shell with direct remote navigation.
- Changing Web authentication policy or backend session semantics.

## Approaches

1. **Authenticate in the shell iframe (recommended):** load the configured desktop route in the existing iframe; Web routing sends unauthenticated users to login and returns successful logins to desktop. This keeps one Electron window and one Electron session.
2. **Navigate the shell window directly to the remote site:** avoids an iframe but replaces shell controls and may break Electron integrations, so it conflicts with the requested desktop experience.

## Design

The main Electron window remains visible and is the only application window for authentication and desktop usage. Renderer startup loads the configured desktop URL into the iframe without first opening a top-level login window. The Web router displays its login page when there is no approved session and redirects to the protected route after successful login. Embedded login navigation must not be intercepted into a second window. Explicit logout and session expiry remain in the iframe and are resolved by Web routing. Electron may report iframe navigation for existing offline UI behavior, but must not start an external login-window flow.

## Verification

Add regression tests proving startup does not request a top-level login window, embedded login navigation does not open one, and the configured desktop URL is loaded in the shell iframe. Run Electron regression tests and syntax checks; manually verify login, success, logout, and expiry in `npm run start` when the configured deployment is available.
