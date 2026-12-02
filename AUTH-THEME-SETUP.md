# RESearch settings & account UI

The updated service worker injects the settings/account module into the existing single-file application; no existing search or Safe Shield source is replaced. The `res-v5` cache revision ensures the new service worker shell is fetched after deployment.

## Settings

The Settings gear now groups the existing language, service status, AI toggle, Safe Shield control, theme preset selector/Theme Studio, Saved, and History controls. Appearance offers Device (live `prefers-color-scheme`), Light, and Dark. The Free resources group and theme-specific tagline beneath the logo are removed from the rendered UI. Popular sites and bottom navigation remain in place.

## Google account support

The profile popover offers optional Gmail login hint, recent Google/Gmail accounts, Choose another account (`prompt=select_account`), profile avatar with initials fallback, locally editable display name, email, and sign-out. Authentication delegates to a configured Supabase or Firebase client. If none is available, the UI explains setup and leaves search operational. Recent account details and the display-name override are stored in localStorage on this browser.

Supported client exposure:

- Supabase: `window.RESEARCH_AUTH = { supabase: supabaseClient }` (or `RESEARCH_SUPABASE_CLIENT`, `supabaseClient`, `SUPABASE_CLIENT`). Configure the Google provider and redirect URL in Supabase.
- Firebase compat: initialize Firebase and Google provider; `firebase.auth()` and `firebase.auth.GoogleAuthProvider` are detected.
- Firebase modular/custom: `window.RESEARCH_AUTH = { firebaseAuth: auth, googleProvider }`.

No provider configuration or credential is stored in this repository. Core search, AI search/toggle, Popular sites, mobile quick icons, and Safe Shield are kept intact.
