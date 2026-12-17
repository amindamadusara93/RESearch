# Deploy checklist (Milestone 1)

## A. Files
1. Upload every file from the ZIP to the same folder (index.html, app.js, login.js, style.css, sw.js, worker.js, privacy.html, terms.html, API.md, icons, manifest.json, robots.txt, sitemap.xml, ads.txt, data.json, .well-known/assetlinks.json).
2. Check: `node scripts/check-sync.mjs` must print both lines in sync.

## B. Cloudflare Worker
Settings → Variables and Secrets:
- `BRAVE_API_KEY` (Secret) – optional
- `GOOGLE_API_KEY` (Secret) and `GOOGLE_CX` – optional
- `SEARXNG_URL` – optional
- `API_KEYS` (Secret) – for /v1/search customers
- `ALLOWED_ORIGINS` (Text) – e.g. `https://research.lk`
- `RATE_PER_MIN` (Text) – optional. Set it (e.g. 30) to turn on the per-IP rate limit. Needs `RS_KV`.
- `DAILY_LIMIT` (Text) – optional. Set it (e.g. 1000) to turn on the API quota. Needs `RS_KV`.
- KV binding `RS_KV` – optional. Each rate-limit check and quota count costs a KV write (free tier ≈ 1,000 writes/day), so only turn them on when needed.
Then deploy worker.js.

## C. Test URLs (replace YOUR-WORKER)
- https://YOUR-WORKER/?type=web&q=bts
- https://YOUR-WORKER/?type=images&q=bts
- https://YOUR-WORKER/?type=news&q=bts
- https://YOUR-WORKER/v1/search?q=bts  (header x-api-key)
Each should return JSON with results.

## D. Site
1. Hard refresh (Ctrl+Shift+R) or unregister the service worker.
2. Settings → Setup: Google and Web & AI should show Connected.
3. Search "bts": All tab shows images, videos, web results.
4. Test on a phone and send a screenshot.

## E. Still open (needs you)
- Google login: GOOGLE_CLIENT_ID in login.js.
- Privacy email and domain in privacy.html, terms.html.
- Supabase sync: URL and anon key in login.js.
