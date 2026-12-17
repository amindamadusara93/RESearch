/**
 * RESearch (Rawana AI) & Video Backend - Cloudflare Worker
 * 
 * Supports:
 *  1. Google Gemini API (GEMINI_API_KEY) - recommended & free tier available
 *  2. YouTube Data API v3 (YOUTUBE_API_KEY) - for server-side video search
 *  3. Brave Search API (BRAVE_API_KEY) - for live web and video context
 *  4. Cloudflare Workers AI (env.AI) - 100% free fallback model
 * 
 * Environment Variables (Set in Cloudflare Dashboard -> Worker -> Settings -> Variables):
 *  - GEMINI_API_KEY   (Get free from https://aistudio.google.com/)
 *  - GEMINI_MODEL     (Optional: defaults to gemini-2.0-flash)
 *  - YOUTUBE_API_KEY  (Optional: Google Cloud Console)
 *  - BRAVE_API_KEY    (Optional: https://brave.com/search/api/)
 */


/* ---- Free fallbacks (no API key needed) ---- */
const UA = "RESearch/1.0 (https://research.lk; contact@research.lk)";

// Upstream fetch with a timeout, so one slow provider cannot hold up the whole search.
async function fetchT(url, opts = {}, ms = 4000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal }); }
  finally { clearTimeout(t); }
}
async function ddgWeb(q) {
  try {
    const r = await fetchT(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    const out = [];
    if (d.AbstractURL && d.AbstractText) {
      out.push({ title: d.Heading || q, url: d.AbstractURL, snippet: d.AbstractText, source: d.AbstractSource || "" });
    }
    const walk = (arr) => {
      for (const t of arr || []) {
        if (t.Topics) walk(t.Topics);
        else if (t.FirstURL && t.Text) {
          let host = ""; try { host = new URL(t.FirstURL).hostname.replace(/^www\./, ""); } catch (e) {}
          out.push({ title: t.Text.split(" - ")[0], url: t.FirstURL, snippet: t.Text, source: host });
        }
      }
    };
    walk(d.RelatedTopics);
    return out.slice(0, 10);
  } catch (e) { return []; }
}


async function wikiSearch(q, lang) {
  try {
    const r = await fetchT(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=6&format=json&origin=*`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.query?.search || []).map((s) => ({
      title: s.title,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, "_"))}`,
      snippet: (s.snippet || "").replace(/<[^>]*>/g, ""),
      source: `${lang}.wikipedia.org`,
    }));
  } catch (e) { return []; }
}


/* Google Programmable Search JSON API (needs GOOGLE_API_KEY + GOOGLE_CX secrets) */
async function googleCse(q, env) {
  if (!env.GOOGLE_API_KEY || !env.GOOGLE_CX) return [];
  try {
    const r = await fetchT(`https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(env.GOOGLE_API_KEY)}&cx=${encodeURIComponent(env.GOOGLE_CX)}&q=${encodeURIComponent(q)}&num=10&gl=${encodeURIComponent(env.SEARCH_COUNTRY || "lk")}`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.items || []).map((i) => ({ title: i.title || "", url: i.link || "", snippet: i.snippet || "", source: i.displayLink || "" })).filter((x) => x.url);
  } catch (e) { return []; }
}

/* Self-hosted SearXNG (needs SEARXNG_URL secret, JSON format enabled) */
async function searxng(q, env) {
  if (!env.SEARXNG_URL) return [];
  try {
    const r = await fetchT(`${env.SEARXNG_URL.replace(/\/$/, "")}/search?q=${encodeURIComponent(q)}&format=json&language=en`, { headers: { "User-Agent": UA, "Accept": "application/json" } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.results || []).map((x) => {
      let host = ""; try { host = new URL(x.url).hostname.replace(/^www\./, ""); } catch (e) {}
      return { title: x.title || "", url: x.url || "", snippet: (x.content || "").replace(/<[^>]*>/g, ""), source: host };
    }).filter((x) => x.url).slice(0, 15);
  } catch (e) { return []; }
}


/* Keyless research + Q&A sources */
function decodeEnt(s) {
  return (s || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, "&").replace(/<[^>]*>/g, "").trim();
}
async function arxivPapers(q) {
  try {
    const r = await fetchT(`https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(q)}&start=0&max_results=8&sortBy=relevance`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const xml = await r.text();
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
      const b = m[1];
      const pick = (t) => { const x = b.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">")); return x ? decodeEnt(x[1]) : ""; };
      const authors = [...b.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].slice(0, 3).map((x) => decodeEnt(x[1])).join(", ");
      return { title: pick("title"), url: pick("id"), snippet: pick("summary").slice(0, 300), source: "arXiv" + (authors ? " · " + authors : "") };
    }).filter((x) => x.url);
  } catch (e) { return []; }
}
async function stackQa(q) {
  try {
    const r = await fetchT(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(q)}&site=stackoverflow&pagesize=8`, { headers: { "User-Agent": UA, "Accept-Encoding": "identity" } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.items || []).map((i) => ({
      title: decodeEnt(i.title),
      url: i.link || "",
      snippet: `${i.is_answered ? "✅ answered" : "unanswered"} · score ${i.score ?? 0}`,
      source: "stackoverflow.com",
    })).filter((x) => x.url);
  } catch (e) { return []; }
}


/* More keyless sources: OpenAlex + Crossref (papers), Open-Meteo (weather), Nominatim (places) */
const CONTACT = "contact@research.lk";
async function openAlex(q) {
  try {
    const r = await fetchT(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per_page=8&mailto=${encodeURIComponent(CONTACT)}`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.results || []).map((x) => ({
      title: x.display_name || "",
      url: x.doi || x.id || "",
      snippet: `${x.publication_year || ""} · ${x.primary_location?.source?.display_name || ""}`.trim(),
      source: "OpenAlex" + (x.authorships?.[0]?.author?.display_name ? " · " + x.authorships[0].author.display_name : ""),
    })).filter((x) => x.url && x.title);
  } catch (e) { return []; }
}
async function crossref(q) {
  try {
    const r = await fetchT(`https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=6&mailto=${encodeURIComponent(CONTACT)}`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.message?.items || []).map((x) => ({
      title: decodeEnt((x.title || [])[0] || ""),
      url: x.URL || (x.DOI ? "https://doi.org/" + x.DOI : ""),
      snippet: `${x.issued?.["date-parts"]?.[0]?.[0] || ""} · ${(x["container-title"] || [])[0] || ""}`.trim(),
      source: "Crossref",
    })).filter((x) => x.url && x.title);
  } catch (e) { return []; }
}
async function allPapers(q) {
  const [ax, oa, cr] = (await Promise.allSettled([arxivPapers(q), openAlex(q), crossref(q)])).map((r) => (r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []));
  const seen = new Set(), out = [];
  for (const x of [...ax, ...oa, ...cr]) {
    const key = x.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
    if (!key || seen.has(key)) continue;
    seen.add(key); out.push(x);
  }
  return out.slice(0, 12);
}
async function weatherFor(lat, lon) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
  try { const r = await fetchT(u, { headers: { "User-Agent": UA } }); return r.ok ? await r.json() : null; } catch (e) { return null; }
}
async function placesSearch(q) {
  try {
    const r = await fetchT(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=8`, { headers: { "User-Agent": UA, "Accept-Language": "en" } });
    if (!r.ok) return [];
    const d = await r.json();
    return d.map((p) => ({ title: (p.display_name || "").split(",")[0], url: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=15/${p.lat}/${p.lon}`, snippet: p.display_name || "", source: p.type || "place", lat: +p.lat, lon: +p.lon }));
  } catch (e) { return []; }
}


/* Short vertical videos */
async function youtubeShorts(q, env) {
  if (!env.YOUTUBE_API_KEY) return [];
  try {
    const r = await fetchT(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoDuration=short&order=relevance&maxResults=12&q=${encodeURIComponent(q)}&key=${encodeURIComponent(env.YOUTUBE_API_KEY)}`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.items || []).map((i) => {
      const id = i.id?.videoId;
      const sn = i.snippet || {};
      return { id, title: decodeEnt(sn.title || ""), channel: sn.channelTitle || "", thumb: sn.thumbnails?.high?.url || sn.thumbnails?.medium?.url || "", url: id ? `https://www.youtube.com/shorts/${id}` : "", published: sn.publishedAt || "" };
    }).filter((x) => x.url);
  } catch (e) { return []; }
}
/* TikTok: public oEmbed (no key). Works for a given video link only, TikTok has no open search/feed API. */
async function tiktokOembed(videoUrl) {
  let host = ""; try { host = new URL(videoUrl).hostname; } catch (e) { return null; }
  if (!/(^|\.)tiktok\.com$/.test(host)) return null;
  try {
    const r = await fetchT(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`, { headers: { "User-Agent": UA } });
    if (!r.ok) return null;
    const d = await r.json();
    return { title: d.title || "", author: d.author_name || "", thumb: d.thumbnail_url || "", url: videoUrl };
  } catch (e) { return null; }
}


/* Google Safe Browsing (free API key, Secret GOOGLE_SAFE_BROWSING_KEY) */
async function safeBrowsing(urls, env) {
  if (!env.GOOGLE_SAFE_BROWSING_KEY || !urls.length) return [];
  const flagged = [];
  const cacheKey = (u) => "sb:" + u.slice(0, 480);
  // 1) answers already cached in KV (24 hours)
  let unknown = urls;
  if (env.RS_KV) {
    unknown = [];
    for (const u of urls) {
      const v = await env.RS_KV.get(cacheKey(u));
      if (v === "1") flagged.push(u); else if (v !== "0") unknown.push(u);
    }
  }
  if (!unknown.length) return flagged;
  // 2) ask Google only for the unknown ones
  try {
    const r = await fetchT(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(env.GOOGLE_SAFE_BROWSING_KEY)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": UA },
      body: JSON.stringify({
        client: { clientId: "researchapp", clientVersion: "1.0" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: unknown.map((u) => ({ url: u })),
        },
      }),
    });
    if (!r.ok) return flagged;
    const d = await r.json();
    const bad = new Set((d.matches || []).map((m) => m.threat?.url).filter(Boolean));
    for (const u of unknown) {
      const isBad = bad.has(u);
      if (isBad) flagged.push(u);
      if (env.RS_KV) await env.RS_KV.put(cacheKey(u), isBad ? "1" : "0", { expirationTtl: 86400 });
    }
  } catch (e) { /* network issue: return what we already know */ }
  return flagged;
}

/* Runs all free web sources in parallel, merges and removes duplicate URLs */
async function freeWeb(q, env) {
  // SearXNG is queried once by searchEntireWeb(); it is not repeated here.
  const settled = await Promise.allSettled([googleCse(q, env), Promise.resolve([]), wikiSearch(q, "en"), wikiSearch(q, "si"), ddgWeb(q)]);
  const [gcse, sx, wEn, wSi, ddg] = settled.map((r) => (r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []));
  const seen = new Set(), out = [];
  for (const x of [...gcse, ...sx, ...wEn, ...ddg, ...wSi]) {
    const key = (x.url || "").replace(/\/$/, "");
    if (!key || seen.has(key)) continue;
    seen.add(key); out.push(x);
  }
  return out.slice(0, 12);
}

async function commonsImages(q) {
  try {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url&iiurlwidth=400&format=json&origin=*`;
    const r = await fetchT(u, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const d = await r.json();
    return Object.values(d.query?.pages || {}).map((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii) return null;
      return { title: p.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""), url: ii.descriptionurl, thumb: ii.thumburl || ii.url };
    }).filter(Boolean);
  } catch (e) { return []; }
}

async function googleNewsRss(q) {
  try {
    const r = await fetchT(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en&gl=LK&ceid=LK:en`, { headers: { "User-Agent": UA } });
    if (!r.ok) return [];
    const xml = await r.text();
    const pick = (b, tag) => {
      const m = b.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">"));
      return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/<[^>]*>/g, "").trim() : "";
    };
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map((m) => {
      const b = m[1];
      const src = b.match(/<source[^>]*>([\s\S]*?)<\/source>/);
      return { title: pick(b, "title"), url: pick(b, "link"), snippet: pick(b, "description"), source: src ? src[1].trim() : "", age: pick(b, "pubDate") };
    }).filter((x) => x.url);
  } catch (e) { return []; }
}


/* ---------- Public API (v1) ---------- */
const QUOTA_PENDING = new Map(); // per-isolate, unflushed quota hits
const JSON_HEADERS = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
const jsonErr = (status, message) => new Response(JSON.stringify({ error: message }), { status, headers: JSON_HEADERS });

async function apiSearch(request, env, url, ctx) {
  if (request.method !== "GET") return jsonErr(405, "Use GET /v1/search?q=...");

  // 1) API key check. API_KEYS is a Secret: comma-separated list of keys you issued.
  const key = (request.headers.get("x-api-key") || new URL(request.url).searchParams.get("key") || "").trim();
  const allowed = (env.API_KEYS || "").split(",").map((k) => k.trim()).filter(Boolean);
  if (!key || !allowed.includes(key)) return jsonErr(401, "Missing or invalid API key");

  // 2) Input checks
  const q = (new URL(request.url).searchParams.get("q") || "").trim();
  if (!q) return jsonErr(400, "Parameter q is required");
  if (q.length > 200) return jsonErr(400, "Query too long (max 200 characters)");
  const count = Math.min(Math.max(parseInt(new URL(request.url).searchParams.get("count") || "10", 10) || 10, 1), 20);

  // 3) Daily quota per key (needs the RS_KV binding; skipped if not bound)
  const dailyLimit = parseInt(env.DAILY_LIMIT || "1000", 10) || 1000;
  let used = 0;
  const day = new Date().toISOString().slice(0, 10);
  const quotaKey = `quota:${key}:${day}`;
  if (env.RS_KV && env.DAILY_LIMIT) {
    // Reads are cheap; writes are batched (one KV put per 20 requests per isolate) to save KV write quota.
    const pending = (QUOTA_PENDING.get(quotaKey) || 0) + 1;
    QUOTA_PENDING.set(quotaKey, pending);
    used = parseInt((await env.RS_KV.get(quotaKey)) || "0", 10) || 0;
    if (used + pending > dailyLimit) return jsonErr(429, "Daily limit reached");
    if (pending >= 20) {
      QUOTA_PENDING.set(quotaKey, 0);
      const job = env.RS_KV.put(quotaKey, String(used + pending), { expirationTtl: 172800 }).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(job); else await job;
    }
  }

  // 4) One web search per request: Brave, then SearXNG inside searchEntireWeb.
  //    Free sources (Google CSE, Wikipedia, DuckDuckGo) only when that returns nothing.
  const web = await searchEntireWeb(q, env, ctx);
  let results = web.results.map((r) => ({ title: r.title, url: r.url, snippet: r.snippet, source: r.source }));
  if (!results.length) results = await freeWeb(q, env);

  return new Response(JSON.stringify({
    version: "v1",
    query: q,
    count: Math.min(results.length, count),
    results: results.slice(0, count),
    quota: (env.RS_KV && env.DAILY_LIMIT) ? { used: used + 1, limit: dailyLimit, resets: "daily 00:00 UTC" } : undefined,
  }), { headers: JSON_HEADERS });
}


/* Google Translate (public gtx endpoint + MyMemory fallback) */
async function googleTranslate(q, tl = "si", sl = "auto") {
  const text = String(q || "").trim().slice(0, 2000);
  if (!text) return null;
  try {
    const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
    const r = await fetchT(u, { headers: { "User-Agent": UA } }, 4000);
    if (r.ok) {
      const d = await r.json();
      const translated = Array.isArray(d?.[0]) ? d[0].map((x) => x?.[0] || "").join("") : "";
      if (translated) return { translated, detected: d?.[2] || sl, source: "Google Translate" };
    }
  } catch (e) {}
  try {
    const from = sl === "auto" ? "en" : sl;
    const r = await fetchT(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(from)}|${encodeURIComponent(tl)}`, {}, 4000);
    if (r.ok) {
      const d = await r.json();
      if (d?.responseData?.translatedText) return { translated: d.responseData.translatedText, detected: from, source: "MyMemory" };
    }
  } catch (e) {}
  return null;
}

/* Google Books API */
async function googleBooks(q) {
  try {
    const r = await fetchT(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12`, { headers: { "User-Agent": UA } }, 4000);
    if (!r.ok) return [];
    const d = await r.json();
    return (d.items || []).map((v) => {
      const info = v.volumeInfo || {};
      return {
        title: info.title || "",
        authors: (info.authors || []).join(", "),
        url: info.infoLink || info.previewLink || "",
        thumb: (info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || "").replace(/^http:/, "https:"),
        snippet: (info.description || "").slice(0, 220),
        published: info.publishedDate || "",
      };
    }).filter((x) => x.title && x.url);
  } catch (e) { return []; }
}

/* Dictionary lookup */
async function googleDict(q) {
  const word = String(q || "").trim().split(/\s+/)[0].replace(/[^a-zA-Z-]/g, "");
  if (!word) return null;
  try {
    const r = await fetchT(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, { headers: { "User-Agent": UA } }, 3500);
    if (!r.ok) return null;
    const d = await r.json();
    const entry = d?.[0];
    if (!entry) return null;
    const phonetic = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || "";
    const audio = entry.phonetics?.find((p) => p.audio)?.audio || "";
    const meanings = (entry.meanings || []).slice(0, 3).map((m) => ({
      pos: m.partOfSpeech || "",
      defs: (m.definitions || []).slice(0, 2).map((x) => x.definition),
    }));
    return { word: entry.word || word, phonetic, audio, meanings };
  } catch (e) { return null; }
}

/* Live Cricket Matches (ESPNcricinfo official public RSS + Google News RSS) */
async function liveCricketMatches() {
  const matches = [];
  try {
    const r = await fetchT("https://static.cricinfo.com/rss/livescores.xml", { headers: { "User-Agent": UA } }, 4500);
    if (r.ok) {
      const xml = await r.text();
      const pick = (b, tag) => {
        const m = b.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">"));
        return m ? decodeEnt(m[1]) : "";
      };
      for (const m of [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15)) {
        const b = m[1];
        const title = pick(b, "title");
        const url = pick(b, "link") || pick(b, "guid");
        const desc = pick(b, "description");
        if (title) matches.push({ title, desc: desc && desc !== title ? desc : "", url });
      }
    }
  } catch (e) {}
  const news = await googleNewsRss("cricket live score Sri Lanka").catch(() => []);
  return { matches, news: news.slice(0, 6), updatedAt: new Date().toISOString() };
}

/* Keyless Live Cricket AI Engine: parses real scores, calculates CRR/RRR/targets, filters teams & news */
function parseCricketScoreText(title) {
  const s = String(title || "");
  const teams = s.split(/\s+v\s+|\s+vs\s+/i).map((x) => x.trim());
  const parseSide = (part) => {
    if (!part) return null;
    const sc = part.match(/(\d+)(?:\/(\d+))?/);
    const ov = part.match(/\((\d+(?:\.\d+)?)\s*ov/i);
    const name = part.replace(/\(.*?\)/g, "").replace(/\d+(?:\/\d+)?\*?/g, "").replace(/\s+/g, " ").trim();
    const runs = sc ? parseInt(sc[1], 10) : null;
    const wkts = sc && sc[2] != null ? parseInt(sc[2], 10) : null;
    let overs = null;
    if (ov) {
      const [whole, balls] = ov[1].split(".");
      overs = parseInt(whole, 10) + (balls ? parseInt(balls, 10) / 6 : 0);
    }
    return { name, runs, wkts, overs, rawOv: ov ? ov[1] : null, batting: part.includes("*") };
  };
  const a = parseSide(teams[0]);
  const b = parseSide(teams[1]);
  const done = /\b(won by|match drawn|match tied|no result|abandoned)\b/i.test(s);
  return { a, b, done, raw: s };
}

function analyzeCricketMatch(m) {
  const p = parseCricketScoreText(m.title);
  const notes = [];
  if (p.done) notes.push("🏁 Match අවසන් / Result ප්‍රකාශිතයි.");
  const active = p.a?.batting ? p.a : (p.b?.batting ? p.b : (p.b?.overs ? p.b : p.a));
  const other = active === p.a ? p.b : p.a;
  if (active && active.runs != null && active.overs && active.overs > 0) {
    const crr = (active.runs / active.overs).toFixed(2);
    notes.push(`📈 ${active.name || "Batting"}: ${active.runs}${active.wkts != null ? "/" + active.wkts : ""} (${active.rawOv} ov) · CRR: ${crr}`);
    if (other && other.runs != null && !p.done && active.overs < 50) {
      const target = other.runs + 1;
      const need = target - active.runs;
      if (need > 0) {
        const formatOv = active.overs > 20 || other.runs > 240 ? 50 : 20;
        const remOv = Math.max(0.1, formatOv - active.overs);
        const rrr = (need / remOv).toFixed(2);
        notes.push(`🎯 Target: ${target} | තව ලකුණු ${need} ක් අවශ්‍යයි (RRR: ${rrr})`);
        if (+rrr <= 5.5) notes.push("💡 Batting කණ්ඩායමට ඉතා හොඳ අවස්ථාවක් (control එකේ ඉන්නවා).");
        else if (+rrr >= 9.5 || (active.wkts != null && active.wkts >= 7)) notes.push("🔥 Bowling කණ්ඩායමට වැඩි වාසියක් / පීඩනය වැඩියි.");
        else notes.push("⚖️ තරගය තවමත් සමබර මට්ටමක පවතිනවා.");
      }
    } else if (!p.done && active.overs <= 20) {
      notes.push(`🔮 T20 Projected (~20 ov): ~${Math.round((active.runs / active.overs) * 20)} ලකුණු`);
    }
  }
  return notes;
}

async function smartCricketReply(query, targetLang, live) {
  const q = String(query || "").trim();
  const ql = q.toLowerCase();
  const teamAliases = [
    ["sri lanka", ["sri lanka", "sl", "lanka", "ලංකා", "ශ්‍රී ලංකා"]],
    ["india", ["india", "ind", "ඉන්දියා"]],
    ["australia", ["australia", "aus", "ඕස්ට්‍රේලියා"]],
    ["england", ["england", "eng", "එංගලන්ත"]],
    ["pakistan", ["pakistan", "pak", "පාකිස්තාන"]],
    ["south africa", ["south africa", "sa", "proteas"]],
    ["new zealand", ["new zealand", "nz", "kiwis"]],
    ["bangladesh", ["bangladesh", "ban"]],
    ["west indies", ["west indies", "wi", "windies"]],
    ["afghanistan", ["afghanistan", "afg"]],
  ];
  const matchedTeam = teamAliases.find(([, keys]) => keys.some((k) => new RegExp(`(^|\\b|\\s)${k}($|\\b|\\s)`, "i").test(ql)));
  let pool = live.matches || [];
  if (matchedTeam) {
    const [tName, keys] = matchedTeam;
    const filtered = pool.filter((m) => keys.some((k) => m.title.toLowerCase().includes(k)) || m.title.toLowerCase().includes(tName));
    if (filtered.length) pool = filtered;
    else {
      const tNews = (live.news || []).filter((n) => n.title.toLowerCase().includes(tName));
      const lines = [`🏏 දැනට **${tName.toUpperCase()}** සඳහා Live match එකක් feed එකේ හමු වුණේ නැහැ.`];
      if (tNews.length) {
        lines.push("\n📰 **අලුත් පුවත්:**");
        tNews.slice(0, 4).forEach((n) => lines.push(`• ${n.title}`));
      }
      if (live.matches.length) {
        lines.push("\n🔴 **දැනට පවතින වෙනත් Live Matches:**");
        live.matches.slice(0, 4).forEach((m) => lines.push(`• ${m.title}`));
      }
      return lines.join("\n");
    }
  }

  const wantsAnalysis = /win|chance|predict|rate|target|crr|rrr|analysis|විස්තර|කොහොමද|දිනයි|ලකුණු|summary|highlight/i.test(ql);
  const wantsNews = /news|headline|update|පුවත්|අලුත්/i.test(ql);

  if (pool.length && (!wantsNews || matchedTeam || wantsAnalysis)) {
    const top = pool.slice(0, matchedTeam || wantsAnalysis ? 4 : 6);
    const lines = [`🏏 **Live Cricket Status (${top.length} matches):**`];
    for (const m of top) {
      lines.push(`\n• **${m.title}**`);
      const notes = analyzeCricketMatch(m);
      notes.forEach((n) => lines.push(`  ${n}`));
    }
    if (live.news?.length && (wantsNews || wantsAnalysis)) {
      lines.push("\n📰 **Latest Cricket Headlines:**");
      live.news.slice(0, 3).forEach((n) => lines.push(`• ${n.title}`));
    }
    return lines.join("\n");
  }

  if (wantsNews && live.news?.length) {
    return "📰 **අලුත්ම Cricket පුවත්:**\n" + live.news.slice(0, 6).map((n) => `• ${n.title}`).join("\n");
  }

  // Fallback for general cricket knowledge questions via Wikipedia (keyless)
  const wHits = await wikiSearch("cricket " + q, targetLang === "si" ? "si" : "en").catch(() => []);
  if (wHits.length) {
    return `📚 **${wHits[0].title}**\n${wHits[0].snippet}\n🔗 ${wHits[0].url}`;
  }
  return live.matches.length
    ? "🏏 **Live Matches:**\n" + live.matches.slice(0, 6).map((m) => `• ${m.title}`).join("\n")
    : "දැනට live match feed එකේ active matches නැහැ. '📰 News' හෝ ඕනෑම කණ්ඩායමක නම (උදා: Sri Lanka) type කරලා අහන්න!";
}

/* Cricket AI Bot: 100% keyless intelligent engine first, with optional AI enhancement if configured */
async function cricketAiBot(query, targetLang, env) {
  const live = await liveCricketMatches();
  const keylessAnswer = await smartCricketReply(query, targetLang, live);

  // If optional Gemini or Workers AI key is configured, enhance only when helpful; otherwise keylessAnswer is already complete!
  if (env.GEMINI_API_KEY) {
    try {
      const matchCtx = live.matches.map((m, i) => `${i + 1}. ${m.title}`).join("\n") || "None";
      const lp = targetLang === "si" ? "Respond in natural Sinhala." : targetLang === "ta" ? "Respond in Tamil." : "Respond in the user's language.";
      const prompt = `You are RESearch Live Cricket AI Bot. Use ONLY these live matches:\n${matchCtx}\n\nAnalysis:\n${keylessAnswer}\n\n${lp}\nQuestion: ${query || "Summary"}`;
      const model = env.GEMINI_MODEL || "gemini-2.0-flash";
      const gRes = await fetchT(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 700 } }),
      }, 5000);
      if (gRes.ok) {
        const gData = await gRes.json();
        const ans = gData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (ans) return { answer: ans, matches: live.matches, news: live.news, updatedAt: live.updatedAt };
      }
    } catch (e) {}
  }

  return { answer: keylessAnswer, matches: live.matches, news: live.news, updatedAt: live.updatedAt };
}

/* Singleflight + KV cache helper for 1M+ concurrent users */
const WORKER_INFLIGHT = new Map();
async function edgeCoalesce(key, ttlSec, env, ctx, fn) {
  if (WORKER_INFLIGHT.has(key)) return WORKER_INFLIGHT.get(key);
  const p = (async () => {
    const kv = env.SEARCH_CACHE || env.RS_KV;
    if (kv) {
      try {
        const hit = await kv.get(key, "json");
        if (hit && hit.data !== undefined) {
          if (hit.exp && Date.now() > hit.exp && ctx?.waitUntil) {
            ctx.waitUntil(fn().then((fresh) => fresh != null && kv.put(key, JSON.stringify({ data: fresh, exp: Date.now() + ttlSec * 1000 }), { expirationTtl: Math.max(60, ttlSec * 2) })).catch(() => {}));
          }
          return hit.data;
        }
      } catch (e) {}
    }
    const fresh = await fn();
    if (kv && fresh != null) {
      const job = kv.put(key, JSON.stringify({ data: fresh, exp: Date.now() + ttlSec * 1000 }), { expirationTtl: Math.max(60, ttlSec * 2) }).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(job);
    }
    return fresh;
  })().finally(() => WORKER_INFLIGHT.delete(key));
  WORKER_INFLIGHT.set(key, p);
  return p;
}

/* Per-IP search limiter, per isolate (no KV writes). Edge WAF rate limiting is the hard limit. */
const SEARCH_WINDOWS = new Map();
function searchRateLimited(request, env) {
  const limit = parseInt(env.SEARCH_RATE_PER_MIN || "300", 10) || 300;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  let w = SEARCH_WINDOWS.get(ip);
  if (!w || now >= w.resetAt) { w = { n: 0, resetAt: now + 60000 }; SEARCH_WINDOWS.set(ip, w); }
  w.n++;
  if (SEARCH_WINDOWS.size > 5000) { for (const [k, v] of SEARCH_WINDOWS) if (now >= v.resetAt) SEARCH_WINDOWS.delete(k); }
  return w.n > limit ? Math.max(1, Math.ceil((w.resetAt - now) / 1000)) : 0;
}

/* Abuse protection (optional):
   RS_KV binding -> per-IP limit of RATE_PER_MIN requests per minute (default 30).
   ALLOWED_ORIGINS secret -> comma list of your site origins; AI and POST calls from other sites get 403. */
const RATE_WINDOWS = new Map();
function rateLimited(request, env) {
  // Opt-in (RATE_PER_MIN). Per isolate, no KV writes. Use WAF rate limiting for a hard global limit.
  if (!env.RATE_PER_MIN) return false;
  const limit = parseInt(env.RATE_PER_MIN || "30", 10) || 30;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  let w = RATE_WINDOWS.get(ip);
  if (!w || now >= w.resetAt) { w = { n: 0, resetAt: now + 60000 }; RATE_WINDOWS.set(ip, w); }
  w.n++;
  if (RATE_WINDOWS.size > 5000) { for (const [k, v] of RATE_WINDOWS) if (now >= v.resetAt) RATE_WINDOWS.delete(k); }
  return w.n > limit;
}
function originBlocked(request, url, env) {
  const list = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.length) return false;
  const origin = request.headers.get("Origin");
  if (!origin) return false; // server-to-server or same-origin tools without Origin header
  const sensitive = request.method === "POST" || new URL(request.url).searchParams.get("type") === "ai";
  return sensitive && !list.includes(origin);
}

/* ===== RESearch Posts + Moderation (server side) =====
   Put these routes in the same Worker. Needs a KV namespace bound as POSTS_KV.
   Secrets / variables:
   - ADMIN_TOKEN   (Secret)  long random text, used only by you for admin actions
   - BANNED_WORDS  (Text)    comma list, lowercase, e.g. "word1,word2"
   - HIDE_AFTER    (Text)    reports before a post is hidden (default 2)
   - REVIEW_FIRST  (Text)    a new author's first N posts need approval (default 3)
   NOTE: author identity is taken from the x-user-id header. Add Google token
   verification before launch (see MODERATION.md). */

const PJSON = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, x-user-id, x-id-token, x-admin-token" };
const pj = (status, body) => new Response(JSON.stringify(body), { status, headers: PJSON });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);


/* Admin token: stored as a salted SHA-256 hash in KV once changed from the panel.
   Until then the ADMIN_TOKEN Secret is used. */
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function adminOk(request, env, kv) {
  const given = (request.headers.get("x-admin-token") || "").toString();
  if (!given) return false;
  const saved = kv ? await getJson(kv, "admin:hash", null) : null;
  if (saved && saved.salt && saved.hash) {
    return (await sha256Hex(saved.salt + ":" + given)) === saved.hash;
  }
  return !!env.ADMIN_TOKEN && given === env.ADMIN_TOKEN;
}

/* Audit log: who did what in the admin panel (last 500 entries) */
async function audit(kv, action, detail) {
  if (!kv) return;
  const log = await getJson(kv, "audit", []);
  log.push({ at: new Date().toISOString(), action, detail: String(detail || "").slice(0, 200) });
  await kv.put("audit", JSON.stringify(log.slice(-500)));
}

async function getJson(kv, key, fallback) {
  const v = await kv.get(key);
  if (!v) return fallback;
  try { return JSON.parse(v); } catch (e) { return fallback; }
}

/* Verify the Google ID token sent by the app. Returns the verified Google user id (sub), or null. Needs the GOOGLE_CLIENT_ID variable. */
async function verifiedUid(request, env) {
  const tok = (request.headers.get("x-id-token") || "").trim();
  if (!tok || !env.GOOGLE_CLIENT_ID) return null;
  try {
    const r = await fetchT(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tok)}`, {}, 5000);
    if (!r.ok) return null;
    const d = await r.json();
    if (d.aud !== env.GOOGLE_CLIENT_ID) return null;
    if (!d.exp || Number(d.exp) * 1000 < Date.now()) return null;
    return d.sub || null;
  } catch (e) { return null; }
}

/* ---------- Shared shorts (uses POSTS_KV, key prefix "shorts:") ---------- */
const SHORTS_APPROVED = "shorts:approved";
const SHORTS_PENDING = "shorts:pending";
const SHORTS_RATE = new Map();
const SHORTS_UP_RATE = new Map();
const SHORTS_MEDIA_TYPES = { "video/mp4": "mp4", "video/webm": "webm", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function shortsParse(raw) {
  const u = String(raw || "").trim().slice(0, 300);
  let m = u.match(/(?:youtube\.com\/shorts\/|youtu\.be\/|youtube\.com\/watch\?(?:[^#]*&)?v=)([A-Za-z0-9_-]{6,20})/);
  if (m) return { p: "yt", id: m[1], key: `yt:${m[1]}` };
  m = u.match(/tiktok\.com\/(?:@[^/\s]+\/video\/|embed\/v2\/|share\/video\/)(\d{8,25})/);
  if (m) return { p: "tt", id: m[1], key: `tt:${m[1]}` };
  return null;
}

async function shortsRead(kv, key) {
  try {
    const v = await kv.get(key, "json");
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

async function handleShorts(request, env, url) {
  const kv = env.POSTS_KV;
  if (!kv) return pj(503, { error: "Shared shorts storage is not connected" });
  const path = url.pathname;

  // Public: approved shorts only
  if (request.method === "GET" && path === "/shorts") {
    const items = await shortsRead(kv, SHORTS_APPROVED);
    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { ...PJSON, "Cache-Control": "public, max-age=60" },
    });
  }

  // Public submit: validated, rate limited per IP, stored as pending (or approved if SHORTS_AUTO_APPROVE=1)
  if (request.method === "POST" && path === "/shorts/submit") {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const now = Date.now();
    let win = SHORTS_RATE.get(ip);
    if (!win || now >= win.resetAt) { win = { n: 0, resetAt: now + 60000 }; SHORTS_RATE.set(ip, win); }
    win.n++;
    if (win.n > 5) return pj(429, { error: "Too many submissions. Try again in a minute." });

    let body = null;
    try { body = await request.json(); } catch { return pj(400, { error: "Send JSON: {url}" }); }
    const it = shortsParse(body && body.url);
    if (!it) return pj(400, { error: "Use a YouTube Shorts or tiktok.com/@user/video/... link" });

    const approved = await shortsRead(kv, SHORTS_APPROVED);
    if (approved.some((x) => x.key === it.key)) return pj(200, { status: "exists" });
    const pending = await shortsRead(kv, SHORTS_PENDING);
    if (pending.some((x) => x.key === it.key)) return pj(200, { status: "pending" });

    const item = { ...it, at: now };
    if (env.SHORTS_AUTO_APPROVE === "1") {
      await kv.put(SHORTS_APPROVED, JSON.stringify([item, ...approved].slice(0, 500)));
      return pj(201, { status: "approved" });
    }
    await kv.put(SHORTS_PENDING, JSON.stringify([item, ...pending].slice(0, 300)));
    return pj(201, { status: "pending" });
  }

  // Public media (approved uploads only, served from R2 with Range support)
  if (request.method === "GET" && path.startsWith("/shorts/media/")) {
    const bucket = env.SHORTS_BUCKET;
    const key = decodeURIComponent(path.slice("/shorts/media/".length));
    if (!bucket || !key.startsWith("up/") || key.includes("..")) return new Response("Not found", { status: 404 });
    const approved = await shortsRead(kv, SHORTS_APPROVED);
    if (!approved.some((x) => x.key === key)) return new Response("Not found", { status: 404 });
    const obj = await bucket.get(key, { range: request.headers });
    if (!obj) return new Response("Not found", { status: 404 });
    const headers = new Headers();
    obj.writeHttpMetadata(headers);
    headers.set("etag", obj.httpEtag);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=86400");
    headers.set("Access-Control-Allow-Origin", "*");
    return new Response(obj.body, { status: obj.range ? 206 : 200, headers });
  }

  // Public upload: video or photo, stored in R2, pending until admin approves
  if (request.method === "POST" && path === "/shorts/upload") {
    const bucket = env.SHORTS_BUCKET;
    if (!bucket) return pj(503, { error: "Uploads are not connected yet" });
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const now = Date.now();
    let win = SHORTS_UP_RATE.get(ip);
    if (!win || now >= win.resetAt) { win = { n: 0, resetAt: now + 60000 }; SHORTS_UP_RATE.set(ip, win); }
    win.n++;
    if (win.n > 3) return pj(429, { error: "Too many uploads. Try again in a minute." });

    const ctype = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const ext = SHORTS_MEDIA_TYPES[ctype];
    if (!ext) return pj(415, { error: "Only mp4, webm, jpg, png or webp files" });
    const maxBytes = (parseInt(env.SHORTS_MAX_MB || "50", 10) || 50) * 1024 * 1024;
    const declared = parseInt(request.headers.get("content-length") || "0", 10);
    if (declared > maxBytes) return pj(413, { error: "File is too large" });
    const body = await request.arrayBuffer();
    if (body.byteLength === 0) return pj(400, { error: "Empty file" });
    if (body.byteLength > maxBytes) return pj(413, { error: "File is too large" });

    const rand = Math.random().toString(36).slice(2, 10);
    const key = `up/${now.toString(36)}${rand}.${ext}`;
    await bucket.put(key, body, { httpMetadata: { contentType: ctype } });
    const item = {
      p: "up", id: key, key, src: `/shorts/media/${key}`,
      kind: ctype.startsWith("video/") ? "video" : "image", type: ctype, at: now,
    };
    const pending = await shortsRead(kv, SHORTS_PENDING);
    await kv.put(SHORTS_PENDING, JSON.stringify([item, ...pending].slice(0, 300)));
    return pj(201, { status: "pending" });
  }

  // Admin only
  if (!(await adminOk(request, env, kv))) return pj(401, { error: "Admin token required" });

  if (request.method === "GET" && path === "/shorts/pending") {
    return pj(200, { items: await shortsRead(kv, SHORTS_PENDING) });
  }

  if (request.method === "POST" && (path === "/shorts/approve" || path === "/shorts/reject")) {
    let body = null;
    try { body = await request.json(); } catch { return pj(400, { error: "Send JSON: {key}" }); }
    const key = String(body && body.key || "");
    const pending = await shortsRead(kv, SHORTS_PENDING);
    const hit = pending.find((x) => x.key === key);
    if (!hit) return pj(404, { error: "Not in pending list" });
    await kv.put(SHORTS_PENDING, JSON.stringify(pending.filter((x) => x.key !== key)));
    if (path === "/shorts/approve") {
      const approved = await shortsRead(kv, SHORTS_APPROVED);
      if (!approved.some((x) => x.key === key)) {
        await kv.put(SHORTS_APPROVED, JSON.stringify([hit, ...approved].slice(0, 500)));
      }
      return pj(200, { status: "approved" });
    }
    return pj(200, { status: "rejected" });
  }

  return pj(404, { error: "Not found" });
}

async function handlePosts(request, env) {
  const url = new URL(request.url);
  const kv = env.POSTS_KV;
  if (!kv) return pj(503, { error: "Posts storage not connected" });
  const method = request.method;

  // Public: list published posts that are not hidden
  if (url.pathname === "/posts" && method === "GET") {
    const list = await getJson(kv, "posts", []);
    const visible = list
      .filter((p) => p.status === "published" && !p.hidden)
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.time < b.time ? 1 : -1))
      .slice(0, 50);
    return pj(200, { posts: visible.map(({ id, text, time, author, reports, pinned, mediaUrl, mediaType }) => ({
      id, text, time, pinned: !!pinned, author: author ? author.slice(0, 4) + "…" : "", reports: reports || 0,
      mediaUrl: mediaUrl || "", mediaType: mediaType || "",
    })) });
  }

  // Public: where to pay (admin can change it from the control panel; env values are the default)
  if (url.pathname === "/payment-info" && method === "GET") {
    const saved = await getJson(kv, "payinfo", null);
    const info = saved || { bankName: env.PAY_BANK || "", accountName: env.PAY_ACCOUNT_NAME || "", accountNo: env.PAY_ACCOUNT_NO || "", ezcash: env.PAY_EZCASH || "" };
    return pj(200, { ...info, price: env.SUB_PRICE_LKR || "800" });
  }

  // Public: a user says "I have paid" (manual bank / mobile wallet payment). Admin verifies and grants.
  if (url.pathname === "/subscribe/request" && method === "POST") {
    const uid = (await verifiedUid(request, env)) || "";
    if (!uid) return pj(401, { error: "Login required" });
    const body = await request.json().catch(() => null);
    const ref = (body?.ref || "").toString().trim().slice(0, 120);
    if (!ref) return pj(400, { error: "Payment reference is required" });
    const receipt = (body?.receipt || "").toString();
    if (!receipt) return pj(400, { error: "Upload the payment receipt (image)" });
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(receipt)) return pj(400, { error: "Receipt must be a JPG, PNG or WEBP image" });
    if (receipt.length > 2000000) return pj(413, { error: "Receipt image is too large (max about 1.5 MB)" });
    const reqs = await getJson(kv, "subreq", []);
    if (reqs.some((r) => r.userId === uid && r.status === "pending")) return pj(409, { error: "A request is already pending" });
    const rid = newId();
    await kv.put("receipt:" + rid, receipt, { expirationTtl: 60 * 60 * 24 * 60 });
    reqs.push({ id: rid, userId: uid, ref, at: new Date().toISOString(), status: "pending", hasReceipt: true });
    await kv.put("subreq", JSON.stringify(reqs.slice(-500)));
    return pj(201, { ok: true });
  }

  // Public: subscription status of a user
  if (url.pathname === "/me/subscription" && method === "GET") {
    const uid = (await verifiedUid(request, env)) || "";
    const sub = uid ? await getJson(kv, "sub:" + uid, null) : null;
    return pj(200, { active: !!(sub && sub.expiresAt > Date.now()), expiresAt: sub?.expiresAt || null, price: env.SUB_PRICE_LKR || "800" });
  }

  // Public: create a post (checked and held for review when needed)
  if (url.pathname === "/posts" && method === "POST") {
    const author = (await verifiedUid(request, env)) || "";
    if (!author) return pj(401, { error: "Login required" });
    if ((env.REQUIRE_SUB || "true") !== "false") {
      const sub = await getJson(kv, "sub:" + author, null);
      if (!sub || !(sub.expiresAt > Date.now())) return pj(402, { error: "Subscription required", price: env.SUB_PRICE_LKR || "800" });
    }
    const body = await request.json().catch(() => null);
    const text = (body?.text || "").trim();
    if (!text || text.length > 500) return pj(400, { error: "Text is required (max 500 characters)" });
    const banned = (env.BANNED_WORDS || "").split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
    if (banned.some((w) => text.toLowerCase().includes(w))) return pj(422, { error: "Post contains a banned word" });

    const rf = parseInt(env.REVIEW_FIRST ?? "3", 10);
    const reviewFirst = Number.isFinite(rf) ? rf : 3;
    const counts = await getJson(kv, "authors", {});
    const n = counts[author] || 0;
    counts[author] = n + 1;
    await kv.put("authors", JSON.stringify(counts));
    const status = (n < reviewFirst || env.REVIEW_ALL === "true") ? "pending" : "published";

    const list = await getJson(kv, "posts", []);
    let mediaUrl = "", mediaType = "";
    if (body?.mediaUrl) {
      let mu; try { mu = new URL(String(body.mediaUrl)); } catch (e) { return pj(400, { error: "mediaUrl is not a valid link" }); }
      const hosts = (env.MEDIA_HOSTS || "").split(",").map((h) => h.trim()).filter(Boolean);
      if (mu.protocol !== "https:" || (hosts.length && !hosts.includes(mu.hostname))) return pj(400, { error: "mediaUrl must be an https link from an allowed host" });
      mediaUrl = mu.toString();
      mediaType = body?.mediaType === "video" ? "video" : "image";
    }
    const post = { id: newId(), text, author, time: new Date().toISOString(), status, hidden: false, reports: 0, pinned: false, mediaUrl, mediaType };
    list.push(post);
    await kv.put("posts", JSON.stringify(list.slice(-2000)));
    if (status === "pending") await queueAdd(kv, post.id, "new author: first posts review");
    return pj(201, { ok: true, id: post.id, status });
  }

  // Public: report a post. Hidden automatically at the threshold.
  // Link reports from result cards (stored for admin review, deduped by URL)
  if (url.pathname === "/report/link" && method === "POST") {
    const body = await request.json().catch(() => null);
    const link = typeof body?.u === "string" ? body.u.trim() : "";
    if (!/^https?:\/\//i.test(link) || link.length > 2000) return pj(400, { error: "valid u (http/https URL) is required" });
    const list = await getJson(kv, "link_reports", []);
    const hit = list.find((x) => x.u === link);
    if (hit) hit.count = (hit.count || 1) + 1;
    else list.unshift({ u: link, t: String(body?.t || "").slice(0, 200), count: 1, at: Date.now() });
    await kv.put("link_reports", JSON.stringify(list.slice(0, 500)));
    return pj(200, { ok: true });
  }

  if (url.pathname === "/report" && method === "POST") {
    const body = await request.json().catch(() => null);
    const id = body?.id;
    if (!id) return pj(400, { error: "id is required" });
    const ha = parseInt(env.HIDE_AFTER ?? "2", 10);
    const hideAfter = Number.isFinite(ha) && ha > 0 ? ha : 2;
    const list = await getJson(kv, "posts", []);
    const p = list.find((x) => x.id === id);
    if (!p) return pj(404, { error: "Not found" });
    p.reports = (p.reports || 0) + 1;
    if (p.reports >= hideAfter && !p.hidden) {
      p.hidden = true;
      await queueAdd(kv, p.id, `hidden after ${p.reports} reports`);
    }
    await kv.put("posts", JSON.stringify(list));
    return pj(200, { ok: true, reports: p.reports, hidden: p.hidden });
  }

  // Admin (token required): review queue and actions
  if (url.pathname.startsWith("/admin")) {
    if (!(await adminOk(request, env, kv))) return pj(401, { error: "Unauthorized" });

    /* Change the admin token from the control panel (needs the current token) */
    if (url.pathname === "/admin/change-token" && method === "POST") {
      const body = await request.json().catch(() => null);
      const next = (body?.newToken || "").toString();
      if (next.length < 12) return pj(400, { error: "New token must be at least 12 characters" });
      if (next.length > 200) return pj(400, { error: "New token is too long" });
      if (!kv) return pj(503, { error: "POSTS_KV binding is needed to store the new token" });
      const salt = newId() + newId();
      await kv.put("admin:hash", JSON.stringify({ salt, hash: await sha256Hex(salt + ":" + next), changedAt: new Date().toISOString() }));
      await audit(kv, "change-admin-token", "token changed");
      return pj(200, { ok: true });
    }
    if (url.pathname === "/admin/receipt" && method === "GET") {
      const id = url.searchParams.get("id") || "";
      const img = id ? await kv.get("receipt:" + id) : null;
      if (!img) return pj(404, { error: "Receipt not found" });
      return pj(200, { image: img });
    }
    if (url.pathname === "/admin/payment-info" && method === "POST") {
      const body = await request.json().catch(() => null);
      const clean = (v) => (v || "").toString().trim().slice(0, 120);
      const info = { bankName: clean(body?.bankName), accountName: clean(body?.accountName), accountNo: clean(body?.accountNo), ezcash: clean(body?.ezcash) };
      await kv.put("payinfo", JSON.stringify(info));
      return pj(200, { ok: true });
    }
    if (url.pathname === "/admin/audit" && method === "GET") {
      return pj(200, { audit: (await getJson(kv, "audit", [])).slice(-200).reverse() });
    }
    if (url.pathname === "/admin/posts" && method === "GET") {
      const list = (await getJson(kv, "posts", [])).slice(-300).reverse();
      return pj(200, { posts: list });
    }
    if (url.pathname === "/admin/subscription-requests/reject" && method === "POST") {
      const body = await request.json().catch(() => null);
      const reqs = (await getJson(kv, "subreq", [])).map((r) => (r.id === body?.id && r.status === "pending" ? { ...r, status: "rejected" } : r));
      await kv.put("subreq", JSON.stringify(reqs));
      return pj(200, { ok: true });
    }
    if (url.pathname === "/admin/subscription-requests" && method === "GET") {
      return pj(200, { requests: (await getJson(kv, "subreq", [])).filter((r) => r.status === "pending") });
    }
    if (url.pathname === "/admin/subscription" && method === "POST") {
      const body = await request.json().catch(() => null);
      const uid = (body?.userId || "").trim();
      const days = Math.min(Math.max(parseInt(body?.days || "30", 10) || 30, 1), 400);
      if (!uid) return pj(400, { error: "userId is required" });
      const base = Math.max(Date.now(), (await getJson(kv, "sub:" + uid, { expiresAt: 0 })).expiresAt || 0);
      const expiresAt = base + days * 86400000;
      await kv.put("sub:" + uid, JSON.stringify({ expiresAt }));
      await audit(kv, "grant-subscription", uid + " +" + days + "d");
      const reqs = (await getJson(kv, "subreq", [])).map((r) => (r.userId === uid && r.status === "pending" ? { ...r, status: "approved" } : r));
      await kv.put("subreq", JSON.stringify(reqs));
      return pj(200, { ok: true, expiresAt });
    }
    if (url.pathname === "/admin/queue" && method === "GET") {
      return pj(200, { queue: await getJson(kv, "queue", []) });
    }
    if (url.pathname === "/admin/action" && method === "POST") {
      const body = await request.json().catch(() => null);
      const { id, action } = body || {};
      const list = await getJson(kv, "posts", []);
      const p = list.find((x) => x.id === id);
      if (!p) return pj(404, { error: "Not found" });
      if (action === "approve") { p.status = "published"; p.hidden = false; }
      else if (action === "restore") { p.hidden = false; }
      else if (action === "remove") { p.status = "removed"; p.hidden = true; }
      else if (action === "pin") { p.pinned = true; }
      else if (action === "unpin") { p.pinned = false; }
      else return pj(400, { error: "action must be approve, restore, remove, pin or unpin" });
      await kv.put("posts", JSON.stringify(list));
      await queueRemove(kv, id);
      await audit(kv, action, id);
      return pj(200, { ok: true, status: p.status, hidden: p.hidden });
    }
  }
  return pj(404, { error: "Not found" });
}

async function queueAdd(kv, id, reason) {
  const q = await getJson(kv, "queue", []);
  if (!q.some((x) => x.id === id)) q.push({ id, reason, at: new Date().toISOString() });
  await kv.put("queue", JSON.stringify(q.slice(-500)));
}
async function queueRemove(kv, id) {
  const q = (await getJson(kv, "queue", [])).filter((x) => x.id !== id);
  await kv.put("queue", JSON.stringify(q));
}

import { searchEntireWeb } from "./searchEntireWeb.js";

function canonicalCacheRequest(request, url, bodyData) {
  const q = (bodyData ? bodyData.query : url.searchParams.get("q") || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 200);
  const type = (bodyData ? bodyData.type : url.searchParams.get("type") || "ai").toLowerCase();
  const lang = (bodyData ? bodyData.targetLang : url.searchParams.get("lang") || "auto").toLowerCase();
  const country = (url.searchParams.get("country") || "all").toLowerCase();
  const safe = (url.searchParams.get("safe") || "moderate").toLowerCase();
  const tl = (url.searchParams.get("tl") || "").toLowerCase();
  const sl = (url.searchParams.get("sl") || "").toLowerCase();
  const lat = url.searchParams.get("lat") ? Number(url.searchParams.get("lat")).toFixed(2) : "";
  const lon = url.searchParams.get("lon") ? Number(url.searchParams.get("lon")).toFixed(2) : "";
  const cu = new URL("https://edge-cache.research.internal/");
  cu.searchParams.set("p", url.pathname);
  cu.searchParams.set("t", type);
  cu.searchParams.set("q", q);
  cu.searchParams.set("l", lang);
  if (country !== "all") cu.searchParams.set("c", country);
  if (safe !== "moderate") cu.searchParams.set("s", safe);
  if (tl) cu.searchParams.set("tl", tl);
  if (sl) cu.searchParams.set("sl", sl);
  if (lat && lon) { cu.searchParams.set("lat", lat); cu.searchParams.set("lon", lon); }
  return new Request(cu.toString(), { method: "GET" });
}

export default {
  /* Edge Cache + Singleflight for 1,000,000+ concurrent users (caches GET & POST search/AI queries). */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const hasAuth =
      request.headers.get("x-user-id") ||
      request.headers.get("x-id-token") ||
      request.headers.get("x-admin-token") ||
      request.headers.get("authorization");

    let reqToHandle = request;
    let bodyData = null;
    const isGetSearch = request.method === "GET" && (url.pathname === "/" || url.pathname === "/search" || url.pathname === "/api/search") && (url.searchParams.get("q") || ["weather", "cricket", "cricket_ai"].includes(url.searchParams.get("type")));
    const isPostSearch = request.method === "POST" && url.pathname === "/";

    if (isPostSearch && !hasAuth) {
      try {
        const raw = await request.text();
        bodyData = JSON.parse(raw || "{}");
        reqToHandle = new Request(request.url, { method: "POST", headers: request.headers, body: raw });
      } catch (e) { bodyData = null; }
    }

    const cacheable = !hasAuth && caches && caches.default && (isGetSearch || (isPostSearch && bodyData && bodyData.query));
    if (!cacheable) return this.handle(reqToHandle, env, ctx);

    const cache = caches.default;
    const key = canonicalCacheRequest(request, url, bodyData);
    const hit = await cache.match(key);
    if (hit) {
      const h = new Headers(hit.headers);
      h.set("X-Edge-Cache", "HIT");
      return new Response(hit.body, { status: hit.status, headers: h });
    }

    const res = await this.handle(reqToHandle, env, ctx);
    if (res.status !== 200) return res;
    const body = await res.arrayBuffer();
    const headers = new Headers(res.headers);
    headers.set("Cache-Control", "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600");
    headers.set("X-Edge-Cache", "MISS");
    const out = new Response(body, { status: 200, headers });
    const put = cache.put(key, out.clone());
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
    return out;
  },

  async handle(request, env, ctx) {
    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    const reqUrl = new URL(request.url);
    if (rateLimited(request, env)) {
      return new Response(JSON.stringify({ error: "Too many requests. Please wait a minute and try again." }), {
        status: 429, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Retry-After": "60" },
      });
    }
    const isSearchRoute = reqUrl.pathname === "/v1/search" || reqUrl.pathname === "/search" || reqUrl.pathname === "/api/search"
      || (request.method === "GET" && reqUrl.searchParams.get("type") === "web");
    const searchRetry = isSearchRoute ? searchRateLimited(request, env) : 0;
    if (searchRetry) {
      return new Response(JSON.stringify({ error: "Too many search requests. Try again shortly.", retryAfter: searchRetry }), {
        status: 429, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Retry-After": String(searchRetry) },
      });
    }
    if (originBlocked(request, reqUrl, env)) {
      return new Response(JSON.stringify({ error: "This origin is not allowed." }), {
        status: 403, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    /* Shared shorts: anyone can submit, admin approves before others see it */
    if (reqUrl.pathname.startsWith("/shorts")) {
      return handleShorts(request, env, reqUrl);
    }

    /* Posts + moderation routes (need the POSTS_KV binding) */
    if (reqUrl.pathname.startsWith("/posts") || reqUrl.pathname.startsWith("/report") || reqUrl.pathname.startsWith("/admin") || reqUrl.pathname.startsWith("/me/") || reqUrl.pathname.startsWith("/subscribe/") || reqUrl.pathname === "/payment-info") {
      return handlePosts(request, env);
    }

    /* Public API: GET /v1/search?q=...  (header: x-api-key) */
    if (reqUrl.pathname === "/v1/search") {
      return apiSearch(request, env, reqUrl, ctx);
    }

    if (request.method !== "POST" && request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Only GET or POST requests accepted" }), {
        status: 405,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    try {
      let query = "";
      let targetLang = "auto";
      let type = "ai";
      let country = "all";
      let safe = "moderate";

      if (request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        query = body.query || "";
        targetLang = body.targetLang || "auto";
        type = body.type || "ai";
      } else {
        const url = new URL(request.url);
        query = new URL(request.url).searchParams.get("q") || "";
        targetLang = new URL(request.url).searchParams.get("lang") || "auto";
        type = new URL(request.url).searchParams.get("type") || "ai";
        const rawC = (new URL(request.url).searchParams.get("country") || "all").toLowerCase();
        country = /^[a-z]{2}$/.test(rawC) ? rawC : "all";
        const rawS = (new URL(request.url).searchParams.get("safe") || "moderate").toLowerCase();
        safe = ["off", "moderate", "strict"].includes(rawS) ? rawS : "moderate";
      }

      if ((!query || typeof query !== "string") && !["safety", "weather", "tiktok", "cricket", "cricket_ai"].includes(type)) {
        return new Response(JSON.stringify({ error: "Query is required" }), {
          status: 400,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        });
      }

      // Handler for Video Search
      if (type === "video") {
        let videos = [];
        if (env.YOUTUBE_API_KEY) {
          try {
            const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=15&key=${env.YOUTUBE_API_KEY}`;
            const ytRes = await fetchT(ytUrl);
            if (ytRes.ok) {
              const ytData = await ytRes.json();
              videos = (ytData.items || []).map((i) => ({
                id: i.id?.videoId || i.id,
                title: i.snippet?.title,
                url: `https://www.youtube.com/watch?v=${i.id?.videoId || i.id}`,
                snippet: i.snippet?.description,
                channel: i.snippet?.channelTitle,
                date: i.snippet?.publishedAt,
                duration: "3:45",
                thumb: i.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${i.id?.videoId}/hqdefault.jpg`,
              }));
            }
          } catch (e) {
            console.error("YouTube API error:", e);
          }
        }
        return new Response(JSON.stringify({ videos }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        });
      }

      // Handler for plain web results (fast, no AI call): ?type=web&q=...
      if (type === "images") {
        let results = [];
        if (env.BRAVE_API_KEY) {
          try {
            const br = await fetchT(
              `https://api.search.brave.com/res/v1/images/search?q=${encodeURIComponent(query)}&count=12&safesearch=${safe === "off" ? "off" : "strict"}`,
              { headers: { "Accept": "application/json", "X-Subscription-Token": env.BRAVE_API_KEY } }
            );
            if (br.ok) {
              const bd = await br.json();
              results = (bd.results || []).map((r) => ({
                title: (r.title || "").replace(/<[^>]*>/g, ""),
                url: r.url || r.source || "",
                thumb: r.thumbnail?.src || r.properties?.url || "",
                w: r.properties?.width || 0,
                h: r.properties?.height || 0,
              })).filter((x) => x.thumb && x.url);
            }
          } catch (e) {
            console.error("Brave images error:", e);
          }
        }
                if (!env.BRAVE_API_KEY && !results.length) results = await commonsImages(query);
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
        });
      }

      if (type === "news") {
        let results = [];
        if (env.BRAVE_API_KEY) {
          try {
            const br = await fetchT(
              `https://api.search.brave.com/res/v1/news/search?q=${encodeURIComponent(query)}&count=15&safesearch=${safe === "off" ? "off" : "strict"}`,
              { headers: { "Accept": "application/json", "X-Subscription-Token": env.BRAVE_API_KEY } }
            );
            if (br.ok) {
              const bd = await br.json();
              results = (bd.results || []).map((r) => ({
                title: (r.title || "").replace(/<[^>]*>/g, ""),
                url: r.url || "",
                snippet: (r.description || "").replace(/<[^>]*>/g, ""),
                source: r.meta_url?.hostname || "",
                age: r.age || "",
                thumb: r.thumbnail?.src || "",
              })).filter((x) => x.url);
            }
          } catch (e) {
            console.error("Brave news error:", e);
          }
        }
                if (!env.BRAVE_API_KEY && !results.length) results = await googleNewsRss(query);
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
        });
      }

      if (type === "weather") {
        const lat = parseFloat(new URL(request.url).searchParams.get("lat")), lon = parseFloat(new URL(request.url).searchParams.get("lon"));
        const data = (Number.isFinite(lat) && Number.isFinite(lon)) ? await weatherFor(lat, lon) : null;
        return new Response(JSON.stringify({ weather: data }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=900" },
        });
      }
      if (type === "cricket") {
        const data = await edgeCoalesce("cricket:live", 45, env, ctx, () => liveCricketMatches());
        return new Response(JSON.stringify(data), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=45" },
        });
      }
      if (type === "cricket_ai") {
        const data = await edgeCoalesce(`cricket_ai:${targetLang}:${query.toLowerCase().slice(0, 120)}`, 60, env, ctx, () => cricketAiBot(query, targetLang, env));
        return new Response(JSON.stringify(data), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" },
        });
      }
      if (type === "translate") {
        const tl = new URL(request.url).searchParams.get("tl") || targetLang || "si";
        const sl = new URL(request.url).searchParams.get("sl") || "auto";
        const data = await edgeCoalesce(`tr:${sl}:${tl}:${query.toLowerCase().slice(0, 120)}`, 3600, env, ctx, () => googleTranslate(query, tl, sl));
        return new Response(JSON.stringify({ translation: data }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
        });
      }
      if (type === "books") {
        const results = await edgeCoalesce(`books:${query.toLowerCase().slice(0, 120)}`, 1800, env, ctx, () => googleBooks(query));
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=1800" },
        });
      }
      if (type === "define") {
        const entry = await edgeCoalesce(`dict:${query.toLowerCase().slice(0, 60)}`, 86400, env, ctx, () => googleDict(query));
        return new Response(JSON.stringify({ entry }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=86400" },
        });
      }
      if (type === "places") {
        const results = await edgeCoalesce(`places:${query.toLowerCase().slice(0, 120)}`, 3600, env, ctx, () => placesSearch(query));
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
        });
      }
      if (type === "shorts") {
        const results = await edgeCoalesce(`shorts:${query.toLowerCase().slice(0, 120)}`, 600, env, ctx, () => youtubeShorts(query, env));
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600" },
        });
      }
      if (type === "tiktok") {
        const item = await tiktokOembed(new URL(request.url).searchParams.get("url") || "");
        return new Response(JSON.stringify({ item }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
        });
      }
      if (type === "safety") {
        const urls = (new URL(request.url).searchParams.get("urls") || "").split(",").map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)).slice(0, 10);
        const flagged = await safeBrowsing(urls, env);
        return new Response(JSON.stringify({ flagged }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=900" },
        });
      }
      if (type === "papers" || type === "qa") {
        const results = type === "papers" ? await allPapers(query) : await stackQa(query);
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=600" },
        });
      }

      if (type === "web") {
        const t0 = Date.now();
        if (query.startsWith("!")) {
          const m = query.match(/^!([a-z]+)\s*(.*)$/i);
          const cmd = (m ? m[1] : "").toLowerCase();
          const rest = (m ? m[2] : "").trim();
          const bangs = {
            g: `https://www.google.com/search?q=${encodeURIComponent(rest)}`,
            w: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(rest)}`,
            yt: `https://www.youtube.com/results?search_query=${encodeURIComponent(rest)}`,
            gh: `https://github.com/search?q=${encodeURIComponent(rest)}`,
            so: `https://stackoverflow.com/search?q=${encodeURIComponent(rest)}`,
            map: `https://maps.google.com/maps?q=${encodeURIComponent(rest)}`,
            tr: `https://translate.google.com/?sl=auto&tl=si&text=${encodeURIComponent(rest)}`,
            news: `https://news.google.com/search?q=${encodeURIComponent(rest)}`,
          };
          if (bangs[cmd]) {
            return new Response(JSON.stringify({ bang: { cmd, query: rest, url: bangs[cmd] }, results: [], meta: { ms: Date.now() - t0, sources: ["bang"] } }), {
              headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
            });
          }
        }
        const web = await searchEntireWeb(query, env, ctx);
        let results = web.results.map((r) => ({ title: r.title, url: r.url, snippet: r.snippet, source: r.source || "web" }));
        if (!results.length) results = await freeWeb(query, env);
        const sources = [...new Set(results.map((r) => r.source).filter(Boolean))];
        return new Response(JSON.stringify({
          results,
          meta: { ms: Date.now() - t0, sources, count: results.length, cached: !!web.cached },
        }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
        });
      }

      const t0Ai = Date.now();
      const aiPayload = await edgeCoalesce(
        `ai:${targetLang}:${query.toLowerCase().replace(/\s+/g, " ").slice(0, 160)}`,
        1800,
        env,
        ctx,
        async () => {
          // Step 1: Optional Web Grounding via Brave Search
          let webResults = [];
          let webContext = "";
          if (env.BRAVE_API_KEY) {
            try {
              const braveRes = await fetchT(
                `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
                {
                  headers: {
                    "Accept": "application/json",
                    "X-Subscription-Token": env.BRAVE_API_KEY,
                  },
                }
              );
              if (braveRes.ok) {
                const data = await braveRes.json();
                webResults = (data.web?.results || []).map((r) => ({
                  title: r.title,
                  url: r.url,
                  snippet: r.description,
                }));
                webContext = webResults.map((r, i) => `[${i + 1}] ${r.title}\n${r.snippet}\nLink: ${r.url}`).join("\n\n");
              }
            } catch (e) {
              console.error("Brave search error:", e);
            }
          }

          // Step 2: Generate Answer via Google Gemini API
          let answer = "";
          const langPrompt = targetLang === "si"
            ? "Respond in fluent, clear, natural Sinhala (සිංහල). Use bullet points and clear sections."
            : targetLang === "ta"
            ? "Respond in fluent Tamil."
            : targetLang === "en"
            ? "Respond in English."
            : "Respond in the same language as the user query.";

          const systemPrompt = `You are RESearch Rawana AI, an ultra-fast, intelligent, comprehensive search engine assistant. Provide accurate, clear, well-structured answers with bullet points and key takeaways. ${langPrompt}`;

          if (env.GEMINI_API_KEY) {
            const model = env.GEMINI_MODEL || "gemini-2.0-flash";
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
            const promptText = webContext
              ? `${systemPrompt}\n\nWeb context:\n${webContext}\n\nUser Question: ${query}`
              : `${systemPrompt}\n\nUser Question: ${query}`;

            const gRes = await fetchT(geminiUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
              body: JSON.stringify({
                contents: [{ parts: [{ text: promptText }] }],
                generationConfig: {
                  temperature: 0.4,
                  maxOutputTokens: 800,
                },
              }),
            });

            if (gRes.ok) {
              const gData = await gRes.json();
              answer = gData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
            }
          } else if (env.AI) {
            try {
              const aiRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
                messages: [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: webContext ? `${webContext}\n\nQuestion: ${query}` : query },
                ],
              });
              answer = aiRes?.response?.trim() || "";
            } catch (e) {}
          }

          return {
            answer: answer || "Top web search results found below:",
            results: webResults,
            meta: { ms: Date.now() - t0Ai, sources: webResults.length ? ["Brave", "Gemini"] : ["AI"] },
          };
        }
      );

      return new Response(
        JSON.stringify(aiPayload),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
          },
        }
      );
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }
  },
};
