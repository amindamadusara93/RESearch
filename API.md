# RESearch API (v1)

Base URL: `https://YOUR-WORKER-URL/v1/search`

## Authentication
Send your key in the `x-api-key` header (or `?key=` for quick tests).

```bash
curl -H "x-api-key: YOUR_KEY" "https://YOUR-WORKER-URL/v1/search?q=sri+lanka+exam+results&count=10"
```

## Parameters
| Name | Required | Description |
|---|---|---|
| `q` | yes | Search query (max 200 characters) |
| `count` | no | Number of results, 1 to 20 (default 10) |

## Response
```json
{
  "version": "v1",
  "query": "sri lanka exam results",
  "count": 10,
  "results": [
    { "title": "...", "url": "https://...", "snippet": "...", "source": "example.lk" }
  ],
  "quota": { "used": 1, "limit": 1000, "resets": "daily 00:00 UTC" }
}
```

## Errors
| Status | Meaning |
|---|---|
| 400 | Missing or too long `q` |
| 401 | Missing or invalid key |
| 405 | Only GET is allowed |
| 429 | Daily limit reached |

## Setup (owner)
1. Cloudflare → worker → Settings → Variables and Secrets:
   - `API_KEYS` (Secret): comma-separated keys you issue, e.g. `key-one,key-two`.
   - `DAILY_LIMIT` (Text): default 1000 if not set.
2. Optional quotas: create a KV namespace, bind it as `RS_KV`, and set `DAILY_LIMIT`. Without `DAILY_LIMIT` no quota is counted (this saves KV writes; the free tier allows about 1,000 writes a day).
3. Optional sources: `BRAVE_API_KEY`, `GOOGLE_API_KEY` + `GOOGLE_CX`, `SEARXNG_URL`.

## Important
- Check each provider's terms before reselling results. Brave, Google CSE, and others have rules about caching and redistribution. Confirm your plan allows API use for your customers.
- Free sources (Wikipedia, DuckDuckGo, Commons, Google News) have usage limits too; heavy traffic will need a paid plan.
