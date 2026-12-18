# Tests and checks

## Sync check (no install needed)
Makes sure the copies of `app.js` and `login.js` inside `index.html` match the files:

    node scripts/check-sync.mjs

If it fails, re-inline the two files into `index.html` (or ask for a fresh build).

## Smoke test (needs jsdom)

    npm init -y
    npm i jsdom
    node tests/smoke.mjs

Runs the page headlessly and checks the main flows: load, settings, preferences, search suggestions, clear button, bottom navigation. Exit code 0 means all checks passed.

Note: these tests do not call live APIs. Test the worker separately with real URLs after deploy.
