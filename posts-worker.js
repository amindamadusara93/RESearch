/* ===== RESearch Posts + Moderation (server side) =====
   Put these routes in the same Worker. Needs a KV namespace bound as POSTS_KV.
   Secrets / variables:
   - ADMIN_TOKEN   (Secret)  long random text, used only by you for admin actions
   - BANNED_WORDS  (Text)    comma list, lowercase, e.g. "word1,word2"
   - HIDE_AFTER    (Text)    reports before a post is hidden (default 2)
   - REVIEW_FIRST  (Text)    a new author's first N posts need approval (default 3)
   NOTE: author identity is taken from the x-user-id header. Add Google token
   verification before launch (see MODERATION.md). */

const PJSON = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, x-user-id, x-admin-token" };
const pj = (status, body) => new Response(JSON.stringify(body), { status, headers: PJSON });
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function getJson(kv, key, fallback) {
  const v = await kv.get(key);
  if (!v) return fallback;
  try { return JSON.parse(v); } catch (e) { return fallback; }
}

export async function handlePosts(request, env) {
  const url = new URL(request.url);
  const kv = env.POSTS_KV;
  if (!kv) return pj(503, { error: "Posts storage not connected" });
  const method = request.method;

  // Public: list published posts that are not hidden
  if (url.pathname === "/posts" && method === "GET") {
    const list = await getJson(kv, "posts", []);
    const visible = list.filter((p) => p.status === "published" && !p.hidden).slice(-50).reverse();
    return pj(200, { posts: visible.map(({ id, text, time, author, reports }) => ({ id, text, time, author: author ? author.slice(0, 4) + "…" : "", reports: reports || 0 })) });
  }

  // Public: create a post (checked and held for review when needed)
  if (url.pathname === "/posts" && method === "POST") {
    const author = (request.headers.get("x-user-id") || "").trim();
    if (!author) return pj(401, { error: "Login required" });
    const body = await request.json().catch(() => null);
    const text = (body?.text || "").trim();
    if (!text || text.length > 500) return pj(400, { error: "Text is required (max 500 characters)" });
    const banned = (env.BANNED_WORDS || "").split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
    if (banned.some((w) => text.toLowerCase().includes(w))) return pj(422, { error: "Post contains a banned word" });

    const reviewFirst = parseInt(env.REVIEW_FIRST || "3", 10) || 3;
    const counts = await getJson(kv, "authors", {});
    const n = counts[author] || 0;
    counts[author] = n + 1;
    await kv.put("authors", JSON.stringify(counts));
    const status = n < reviewFirst ? "pending" : "published";

    const list = await getJson(kv, "posts", []);
    const post = { id: newId(), text, author, time: new Date().toISOString(), status, hidden: false, reports: 0 };
    list.push(post);
    await kv.put("posts", JSON.stringify(list.slice(-2000)));
    if (status === "pending") await queueAdd(kv, post.id, "new author: first posts review");
    return pj(201, { ok: true, id: post.id, status });
  }

  // Public: report a post. Hidden automatically at the threshold.
  if (url.pathname === "/report" && method === "POST") {
    const body = await request.json().catch(() => null);
    const id = body?.id;
    if (!id) return pj(400, { error: "id is required" });
    const hideAfter = parseInt(env.HIDE_AFTER || "2", 10) || 2;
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
    if (!env.ADMIN_TOKEN || request.headers.get("x-admin-token") !== env.ADMIN_TOKEN) return pj(401, { error: "Unauthorized" });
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
      else return pj(400, { error: "action must be approve, restore or remove" });
      await kv.put("posts", JSON.stringify(list));
      await queueRemove(kv, id);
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
