// searchEntireWeb.js - cached, coalesced and circuit-broken web search for the RESearch worker.
// Layers: edge cache (caches.default) -> KV (env.SEARCH_CACHE || env.RS_KV) -> upstream.
// Brave first (country=lk), then SearXNG mirrors. Per-isolate state is best effort, not global.

const BRAVE_TIMEOUT_MS = 4000;
const SEARX_TIMEOUT_MS = 4000;
const GOOD_TTL_S = 3600;        // edge + KV lifetime for non-empty results
const STALE_AFTER_S = 2700;     // after 45 min: serve stale, refresh in the background
const NEG_TTL_S = 15;           // edge-cache transient failures only (KV needs TTL >= 60s)
const BRAVE_BREAKER_MS = 30000; // after a Brave 429, skip Brave for this isolate

const inflight = new Map();     // normalized query -> Promise (singleflight, per isolate)
const breaker = { braveOpenUntil: 0 };

export function normalizeQuery(raw) {
  return String(raw || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, " ")  // keeps Sinhala and Tamil letters and marks
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

function normalizeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const u = new URL(rawUrl.trim());
    if (!["http:", "https:"].includes(u.protocol)) return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

function dedupeAndRank(items) {
  const seen = new Set();
  const clean = [];
  for (const item of items) {
    const cleanUrl = normalizeUrl(item?.url);
    if (!cleanUrl || seen.has(cleanUrl)) continue;
    seen.add(cleanUrl);
    clean.push({
      title: (item.title || cleanUrl).trim(),
      url: cleanUrl,
      snippet: (item.snippet || "").trim(),
      source: item.source || "web",
    });
  }
  return clean.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function timeoutSignal(ms) {
  return AbortSignal.timeout(ms);
}

async function fetchBrave(query, env) {
  if (!env.BRAVE_API_KEY) return { items: [], error: "brave missing api key", transient: false };
  if (Date.now() < breaker.braveOpenUntil) return { items: [], error: "brave circuit open", transient: true };

  const endpoint = new URL("https://api.search.brave.com/res/v1/web/search");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("country", "lk");
  endpoint.searchParams.set("count", "10");

  try {
    const res = await fetch(endpoint.toString(), {
      headers: { Accept: "application/json", "X-Subscription-Token": env.BRAVE_API_KEY },
      signal: timeoutSignal(BRAVE_TIMEOUT_MS),
    });
    if (res.status === 429) {
      breaker.braveOpenUntil = Date.now() + BRAVE_BREAKER_MS; // stop wasting 4s per request
      return { items: [], error: "brave HTTP 429", transient: true };
    }
    if (!res.ok) return { items: [], error: `brave HTTP ${res.status}`, transient: res.status >= 500 };
    const data = await res.json();
    const items = (data?.web?.results || []).map((r) => ({
      title: r.title, url: r.url, snippet: r.description, source: "brave",
    }));
    return { items, error: null, transient: false };
  } catch (err) {
    return { items: [], error: `brave ${err?.name || "Error"}`, transient: true };
  }
}

function searxBases(env) {
  const list = (env.SEARXNG_URLS || env.SEARXNG_URL || "")
    .split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  return list;
}

async function fetchSearxng(query, env) {
  const bases = searxBases(env);
  if (!bases.length) return { items: [], error: "searxng missing url", transient: false };
  const errors = [];
  for (const base of bases) {
    const endpoint = new URL(`${base}/search`);
    endpoint.searchParams.set("q", query);
    endpoint.searchParams.set("format", "json");
    try {
      const res = await fetch(endpoint.toString(), {
        headers: { Accept: "application/json" },
        signal: timeoutSignal(SEARX_TIMEOUT_MS),
      });
      if (!res.ok) { errors.push(`searxng HTTP ${res.status}`); continue; }
      const data = await res.json();
      const items = (data?.results || []).map((r) => ({
        title: r.title, url: r.url, snippet: r.content, source: "searxng",
      }));
      return { items, error: null, transient: false };
    } catch (err) {
      errors.push(`searxng ${err?.name || "Error"}`);
    }
  }
  return { items: [], error: errors.join(" | "), transient: true };
}

// Sri Lanka site index (search_bot.py serve). Optional: set SEARCH_INDEX_URL. Failures are ignored.
async function fetchLocalIndex(query, env) {
  const base = (env.SEARCH_INDEX_URL || "").replace(/\/+$/, "");
  if (!base) return { items: [] };
  try {
    const endpoint = new URL(`${base}/search`);
    endpoint.searchParams.set("q", query);
    endpoint.searchParams.set("limit", "10");
    const res = await fetch(endpoint.toString(), { headers: { Accept: "application/json" }, signal: timeoutSignal(2000) });
    if (!res.ok) return { items: [] };
    const data = await res.json();
    const items = (data?.results || []).map((r) => ({
      title: r.title, url: r.url, snippet: r.snippet, source: "lk-index",
    }));
    return { items };
  } catch {
    return { items: [] };
  }
}

async function runUpstream(query, env) {
  const errors = [];
  let transient = true;
  // Sri Lanka index and Brave run in parallel. Local Sri Lankan results go first.
  const [local, brave] = await Promise.all([fetchLocalIndex(query, env), fetchBrave(query, env)]);
  if (brave.error) errors.push(brave.error);
  transient = transient && brave.transient;
  let items = [...local.items, ...brave.items];
  if (items.length === 0) {
    const sx = await fetchSearxng(query, env);
    if (sx.error) errors.push(sx.error);
    transient = transient && sx.transient;
    items = sx.items;
  }
  const results = dedupeAndRank(items);
  return { results, errors, transient: results.length === 0 && transient };
}

function edgeKeyFor(query) {
  return new Request(`https://search.internal/v1/${encodeURIComponent(query)}`);
}

async function edgeGet(query) {
  const edge = globalThis.caches?.default;
  if (!edge) return null;
  try {
    const hit = await edge.match(edgeKeyFor(query));
    return hit ? await hit.json() : null;   // { payload, storedAt }
  } catch { return null; }
}

async function edgePut(query, entry, maxAgeS, ctx) {
  const edge = globalThis.caches?.default;
  if (!edge) return;
  const resp = new Response(JSON.stringify(entry), {
    headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${maxAgeS}` },
  });
  const job = edge.put(edgeKeyFor(query), resp).catch(() => {});
  if (ctx?.waitUntil) ctx.waitUntil(job); else await job;
}

function kvKey(query) {
  return `web_search:v2:lk:${query}`;
}

async function fetchFresh(query, env, ctx) {
  const up = await runUpstream(query, env);
  const payload = {
    query,
    results: up.results,
    cached: false,
    error: up.results.length === 0 ? (up.errors.join(" | ") || "no results") : null,
  };
  const entry = { payload, storedAt: Date.now() };

  if (up.results.length > 0) {
    // Edge is the main store. KV (one write per key per hour, costly on the free tier) is used only
    // for queries that repeat within this isolate, so one-off queries do not burn KV writes.
    const cache = env.SEARCH_CACHE || env.RS_KV || null;
    if (cache && isTrending(query)) {
      const kvJob = cache.put(kvKey(query), JSON.stringify(entry), { expirationTtl: GOOD_TTL_S }).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(kvJob); else await kvJob;
    }
    await edgePut(query, entry, GOOD_TTL_S, ctx);
  } else if (up.transient) {
    // Short negative cache: an upstream outage does not turn into a retry storm.
    await edgePut(query, entry, NEG_TTL_S, ctx);
  }
  return payload;
}

// Per-isolate hit counter (bounded). A query that is asked again becomes "trending".
const seenCount = new Map();
function isTrending(query) {
  const n = (seenCount.get(query) || 0) + 1;
  if (seenCount.size > 5000 && !seenCount.has(query)) seenCount.clear();
  seenCount.set(query, n);
  return n >= 2;
}

function startFresh(query, env, ctx) {
  const job = fetchFresh(query, env, ctx).finally(() => inflight.delete(query));
  inflight.set(query, job);
  return job;
}

export async function searchEntireWeb(rawQuery, env = {}, ctx = null) {
  const query = normalizeQuery(rawQuery);
  if (!query) return { query: "", results: [], cached: false, error: "empty query" };

  // 1) Edge cache: no KV read cost, nearest data center.
  const edgeHit = await edgeGet(query);
  if (edgeHit?.payload) {
    const ageS = (Date.now() - edgeHit.storedAt) / 1000;
    if (ageS > STALE_AFTER_S && edgeHit.payload.results.length > 0 && !inflight.has(query)) {
      // Stale-while-revalidate: answer now, refresh in the background.
      const refresh = startFresh(query, env, ctx);
      if (ctx?.waitUntil) ctx.waitUntil(refresh);
      return { ...edgeHit.payload, cached: true, cacheTier: "edge", stale: true };
    }
    return { ...edgeHit.payload, cached: true, cacheTier: "edge" };
  }

  // 2) KV (SEARCH_CACHE or RS_KV).
  const cache = env.SEARCH_CACHE || env.RS_KV || null;
  if (cache) {
    try {
      const raw = await cache.get(kvKey(query));
      if (raw) {
        const entry = JSON.parse(raw);
        if (entry?.payload) {
          await edgePut(query, entry, GOOD_TTL_S, ctx); // warm the edge for the next visitor
          return { ...entry.payload, cached: true, cacheTier: "kv" };
        }
      }
    } catch { /* unreadable KV entry: fall through to upstream */ }
  }

  // 3) Upstream, coalesced: one request per query per isolate.
  if (inflight.has(query)) {
    const shared = await inflight.get(query);
    return { ...shared, cached: false, coalesced: true };
  }
  return startFresh(query, env, ctx);
}
