# Sri Lanka website index, connected to RESearch

## 1. Crawl the Sri Lankan sites (on your computer or a server)
Seeds are in `seeds_lk.txt`. Set your real contact in `USER_AGENT` in `search_bot.py` first.

    pip install requests beautifulsoup4 lxml
    python search_bot.py --db lk_index.db crawl \
      --seed https://www.gov.lk/ --seed https://www.srilanka.travel/ --seed https://www.adaderana.lk/ \
      --seed https://www.dailymirror.lk/ --seed https://www.newsfirst.lk/ --seed https://www.hirunews.lk/ \
      --seed https://www.theisland.lk/ --seed https://www.doenets.lk/ --seed https://www.topjobs.lk/ \
      --seed https://www.sltb.gov.lk/ --seed https://www.railway.gov.lk/ --seed https://www.meteo.gov.lk/ \
      --seed https://www.eta.gov.lk/ --seed https://www.immigration.gov.lk/ --seed https://www.mfa.gov.lk/ \
      --allow-domain gov.lk --allow-domain adaderana.lk --allow-domain dailymirror.lk --allow-domain newsfirst.lk \
      --allow-domain hirunews.lk --allow-domain theisland.lk --allow-domain doenets.lk --allow-domain topjobs.lk \
      --allow-domain srilanka.travel \
      --sitemap --max-pages 3000 --max-depth 2 --delay 2

Rules that keep the crawl polite: robots.txt is obeyed, each host is rate limited (`--delay`), and only the listed domains are followed.

## 2. Serve the index on a public address
The worker must reach it over https, so run it on a server (or behind a tunnel):

    python search_bot.py --db lk_index.db serve --host 0.0.0.0 --port 8787

Put it behind https (for example a reverse proxy or a tunnel). Test: `curl "https://YOUR-HOST/search?q=galle"`

## 3. Connect it to the worker
Set a Worker variable (Cloudflare dashboard, or `wrangler.toml` vars):

    SEARCH_INDEX_URL = "https://YOUR-HOST"

Redeploy `worker.js` and `searchEntireWeb.js`. Search results then put Sri Lankan site results first, then Brave results. If the index is down, search still works (its 2-second timeout is ignored).

## Limits
* Crawling many sites takes time, and the index only knows pages it has crawled. Refresh by running the crawl again.
* Some sites block bots or use heavy JavaScript; those pages are skipped.
* Check the terms of each website before crawling it on a large scale.
