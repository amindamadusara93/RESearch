# SearXNG (self-hosted search) setup

SearXNG is a free, open-source meta-search engine. It queries many engines (Google, Bing, DuckDuckGo, Wikipedia, ...) and returns one list. No API key is needed, but you must host it yourself on a server (a VPS or free VM).

## 1. Server
- Any Linux VM with Docker (e.g. Oracle Cloud Always Free, or a small VPS). Check the current free-tier terms of the provider yourself.
- Point a domain or subdomain (e.g. `search.yourdomain.lk`) to the server's IP.

## 2. Docker Compose
Create `docker-compose.yml`:

```yaml
services:
  searxng:
    image: searxng/searxng:latest
    restart: unless-stopped
    ports:
      - "127.0.0.1:8080:8080"
    volumes:
      - ./searxng:/etc/searxng
    environment:
      - SEARXNG_BASE_URL=https://search.yourdomain.lk/

  caddy:
    image: caddy:latest
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data

volumes:
  caddy_data:
```

Create `Caddyfile` (Caddy gives free HTTPS automatically):

```
search.yourdomain.lk {
  reverse_proxy searxng:8080
}
```

## 3. Enable JSON output (required)
Start once with `docker compose up -d`. SearXNG creates `./searxng/settings.yml`. Edit it:

```yaml
use_default_settings: true

server:
  secret_key: "CHANGE-THIS-TO-A-LONG-RANDOM-STRING"
  limiter: true

search:
  formats:
    - html
    - json
```

Then run `docker compose restart searxng`.

## 4. Test
Open in a browser:
`https://search.yourdomain.lk/search?q=bts&format=json`
You should see JSON with a `results` list. If you get 403 or an HTML page, check that `json` is in `search.formats`.

## 5. Connect to the Cloudflare Worker
In Cloudflare: Workers & Pages → your worker → Settings → Variables and Secrets → add:
- Name: `SEARXNG_URL`, Type: **Secret** (or Text), Value: `https://search.yourdomain.lk`

Deploy the worker. The worker merges SearXNG results with the other free sources.

## Notes
- Some engines (especially Google scraping) may be rate-limited or blocked from server IPs. Results can vary.
- Keep the server updated: `docker compose pull && docker compose up -d`.
- Do not make the instance public without `limiter: true`, otherwise it can be abused.
