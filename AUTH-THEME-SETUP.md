# Optional Google sign-in and quick theme settings

The account and settings controls are added by the service worker to `index.html`; existing search, AI, Safe Shield, and Theme Studio code remains untouched. The controls appear after the updated service worker takes control of a page (normally on the next visit/reload after deployment).

## Google sign-in

This UI delegates authentication to an already initialized Supabase or Firebase client. It does not collect Google passwords or create an authentication service by itself. Configure Google as an OAuth provider in your auth project, initialize the client before `auth-settings.js` runs, and expose it using one of these supported forms:

- Supabase: `window.RESEARCH_AUTH = { supabase: supabaseClient }` (or set `window.RESEARCH_SUPABASE_CLIENT`, `window.supabaseClient`, or `window.SUPABASE_CLIENT`). The client must support `auth.signInWithOAuth`, `auth.getSession`, `auth.onAuthStateChange`, and `auth.signOut`.
- Firebase compat: initialize Firebase and enable Google sign-in; the global `firebase.auth()` client and `firebase.auth.GoogleAuthProvider` are detected.
- Firebase modular/custom: `window.RESEARCH_AUTH = { firebaseAuth: auth, googleProvider }`, where `auth` provides `signInWithPopup`, `signOut`, and optionally `onAuthStateChanged`, and `googleProvider` is a configured Google provider.

For Supabase, allow the deployed site URL in the provider's redirect URL settings. If no client is configured, the sign-in menu displays a setup hint and the search app continues normally. Recent account chips contain only the account email/name/photo returned by the configured provider and are stored locally in the browser. Account switching asks Google to show its account chooser.

## Theme settings

The gear offers Device, Light, and Dark theme modes. The selection is stored in `localStorage` (`research-theme-mode`); Device follows `prefers-color-scheme` changes live. A tiny synchronous bootstrap updates the existing theme key before page styles render to avoid a reload flash. The existing Theme Studio remains available.
