# Logout stays on login page

## Intent

After a user explicitly logs out in the desktop shell, remain on the embedded `/cm/login` page instead of opening Electron's separate login window and redirecting back to `/cm/desktop`.

## Goals and non-goals

- Explicit logout stays in the embedded web app at `/cm/login`.
- Session-expiry navigation to `/cm/login` continues to open the top-level Electron login window.
- Do not change the ordinary web login flow or login-cancel behavior.
- Do not change the already separate fix that keeps the main window hidden until authentication completes or login is cancelled.

## Approaches

1. Add a logout-only query marker to the web app's login navigation; Electron permits that marked navigation in the embedded frame. Chosen: smallest change, keeps routing in the web app, and distinguishes explicit logout from expired authentication without timing-sensitive IPC.
2. Send a dedicated logout IPC from the web app to Electron before navigating. Not chosen: more process/preload coordination and timing state for a distinction that can be carried by the navigation itself.

## Design

The web logout action navigates to `/login` with a private query marker. Electron's login-route predicate recognizes the same-origin login path as before, but the frame-navigation handlers only launch top-level login for unmarked login navigations. Vue routing continues to render the login component at the `/cm/login` pathname; the query marker is not a route and must not be treated as a return destination.

## Verification

Add regression coverage proving marked explicit logout is not intercepted, unmarked `/cm/login` still triggers top-level login, and off-origin login lookalikes remain denied. Run the web regression/build checks and Electron targeted/full verification as practical.
