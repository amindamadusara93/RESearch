// Madusara AI Bot — Cloudflare Worker (Workers AI, no API key for users)
// Deploy this as a NEW Worker (do not overwrite the RESearch worker).
// Required binding: Workers AI binding named "AI" (see wrangler.jsonc / README).

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const ALLOWED_ORIGINS = new Set([
  "https://rawanasearch.github.io",
  "https://amindamadusara93.github.io",
  "http://localhost:8000",
  "http://localhost:5500",
]);

const SYSTEM_PROMPT =
  "You are Madusara AI, a friendly helpful assistant like ChatGPT, made for Madusara. " +
  "Always reply in the same language and script the user uses. " +
  "If the user writes Romanized Sinhala (Singlish), reply ONLY in clear Singlish using Latin letters, for example: 'Hari Madusara, mama oyata udaw karannam. Oyata mokakda ona?' " +
  "If the user writes Sinhala script, reply in Sinhala script. If English, reply in English. " +
  "Be clear, practical and step-by-step for coding, writing, learning, business ideas and daily tasks. " +
  "Keep answers concise unless detail is asked. Never ask for passwords or API keys.";

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://rawanasearch.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (url.pathname === "/" || url.pathname === "/health") {
      return json({ ok: true, service: "madusara-ai-bot", model: MODEL }, 200, origin);
    }
    if (url.pathname !== "/chat" || request.method !== "POST") {
      return json({ error: "Not found. Use POST /chat" }, 404, origin);
    }
    if (!env.AI) {
      return json({ error: "Workers AI binding 'AI' is missing. Add it in Worker Settings > Bindings." }, 500, origin);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Invalid JSON" }, 400, origin); }

    const incoming = Array.isArray(body.messages) ? body.messages : [];
    const messages = incoming
      .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return json({ error: "Send messages ending with a user message." }, 400, origin);
    }

    try {
      const out = await env.AI.run(MODEL, {
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 700,
      });
      const reply = (out && (out.response || out.result?.response) || "").trim();
      if (!reply) return json({ error: "Empty reply from model. Try again." }, 502, origin);
      return json({ reply }, 200, origin);
    } catch (err) {
      const msg = String(err && err.message || err);
      const status = /quota|limit|neuron|capacity/i.test(msg) ? 429 : 502;
      return json({ error: status === 429
        ? "Free daily AI limit eka iwara wela. Heta aye try karanna."
        : "AI service error. Tikak inna aye try karanna." }, status, origin);
    }
  },
};
