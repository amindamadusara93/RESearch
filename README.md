# Custom domain for RESearch (GitHub Pages + Cloudflare Worker)

Domain used below: **research.lk**. If your domain is different, change the CNAME file and the DNS names.

## 1. Repo: add the CNAME file
Put the `CNAME` file (contains only `research.lk`) in the **root** of the repo, next to index.html, then commit it.
(GitHub also writes this file when you save the custom domain in Settings.)

## 2. GitHub Pages settings
Repo → **Settings → Pages**
1. Under **Custom domain**, type `research.lk` and press **Save**.
2. Wait for the DNS check to pass (green tick).
3. When **Enforce HTTPS** becomes available, tick it. It can take from a few minutes up to a day after the certificate is issued.

## 3. DNS records (where your domain is managed)
| Type  | Name | Value |
|-------|------|-------|
| A     | @    | 185.199.108.153 |
| A     | @    | 185.199.109.153 |
| A     | @    | 185.199.110.153 |
| A     | @    | 185.199.111.153 |
| CNAME | www  | amindamadusara93.github.io |

## 4. Cloudflare Worker on its own subdomain (recommended)
Do not use the same name as the Pages site for the Worker. Use `api.research.lk`:
1. Cloudflare dashboard → Workers & Pages → your worker → **Settings → Domains & Routes → Add → Custom domain**.
2. Enter `api.research.lk` (the zone must be in the same Cloudflare account).
3. In `config.js` set `workerUrl: "https://api.research.lk"` and redeploy the site.
4. In the Worker variables, add `https://research.lk` and `https://www.research.lk` to the allowed origins, so the origin check accepts the site.

## 5. Check
* `https://research.lk` opens the app, with the padlock.
* `https://api.research.lk/?q=galle&type=web` returns JSON (use the Worker key rules you already set).
* After changing the site, press Ctrl+Shift+R (the service worker may keep the old version).
