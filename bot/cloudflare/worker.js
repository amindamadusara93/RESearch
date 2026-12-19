// Madusara AI Bot v2 — Cloudflare Worker (Workers AI, no API key for users)
// Endpoints: POST /chat {messages, memory?} -> {reply}
//            POST /image {prompt} -> {image: base64 jpeg}
//            POST /vision {image: base64, prompt} -> {reply}
// Required binding: Workers AI binding named "AI".

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const VISION_MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";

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
  "Use simple markdown (bold, lists, code blocks) when it helps. " +
  "Keep answers concise unless detail is asked. Never ask for passwords or API keys. " +
  "If the user asks you to draw/create an image, tell them to tap the image button and describe the picture, or just describe what you would draw.";

function corsHeaders(origin) {
  const allowed = origin || "https://rawanasearch.github.io"; // public bot, no credentials: reflect any origin so GitHub Pages + app panel both work
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}
function aiError(err, origin) {
  const msg = String((err && err.message) || err);
  const limited = /quota|limit|neuron|capacity/i.test(msg);
  return json({ error: limited
    ? "Free daily AI limit eka iwara wela. Heta aye try karanna."
    : "AI service error. Tikak inna aye try karanna." }, limited ? 429 : 502, origin);
}
function base64ToBytes(b64) {
  const clean = String(b64).replace(/^data:[^;]+;base64,/, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (url.pathname === "/" || url.pathname === "/health") {
      return json({ ok: true, service: "madusara-ai-bot", version: 2, model: MODEL, features: ["chat", "image", "vision"] }, 200, origin);
    }
    if (request.method !== "POST") return json({ error: "Use POST /chat, /image or /vision" }, 404, origin);
    if (!env.AI) return json({ error: "Workers AI binding 'AI' is missing." }, 500, origin);

    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400, origin); }

    try {
      if (url.pathname === "/chat") {
        const messages = (Array.isArray(body.messages) ? body.messages : [])
          .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .slice(-16)
          .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
        if (!messages.length || messages[messages.length - 1].role !== "user") {
          return json({ error: "Send messages ending with a user message." }, 400, origin);
        }
        let system = SYSTEM_PROMPT + " Today is " + new Date().toISOString().slice(0, 10) + ".";
        const memory = typeof body.memory === "string" ? body.memory.trim().slice(0, 1000) : "";
        if (memory) system += " Things to remember about the user: " + memory;
        const out = await env.AI.run(MODEL, {
          messages: [{ role: "system", content: system }, ...messages],
          max_tokens: 900,
        });
        const reply = ((out && (out.response || out.result?.response)) || "").trim();
        if (!reply) return json({ error: "Empty reply. Aye try karanna." }, 502, origin);
        return json({ reply }, 200, origin);
      }

      if (url.pathname === "/image") {
        const prompt = String(body.prompt || "").trim().slice(0, 1000);
        if (!prompt) return json({ error: "Picture eka gana wistharayak danna." }, 400, origin);
        const out = await env.AI.run(IMAGE_MODEL, { prompt, steps: 4 });
        if (out && typeof out.image === "string") return json({ image: out.image }, 200, origin);
        if (out instanceof ReadableStream) {
          const buf = new Uint8Array(await new Response(out).arrayBuffer());
          return json({ image: bytesToBase64(buf) }, 200, origin);
        }
        return json({ error: "Image eka hadanna bari una. Aye try karanna." }, 502, origin);
      }

      if (url.pathname === "/vision") {
        const prompt = String(body.prompt || "Describe this image.").trim().slice(0, 1000);
        if (!body.image) return json({ error: "Photo ekak danna." }, 400, origin);
        const bytes = base64ToBytes(body.image);
        if (bytes.length > 4 * 1024 * 1024) return json({ error: "Photo eka loku wadi. Podi photo ekak danna." }, 413, origin);
        const mime = body.image.startsWith("data:") ? body.image.slice(5, body.image.indexOf(";")) : "image/jpeg";
        const out = await env.AI.run(VISION_MODEL, {
          messages: [{ role: "user", content: [
            { type: "text", text: prompt + " Reply in the same language as the question (Singlish if the question is Singlish)." },
            { type: "image_url", image_url: { url: "data:" + mime + ";base64," + bytesToBase64(bytes) } },
          ] }],
          max_tokens: 512,
        });
        const reply = ((out && (out.description || out.response)) || "").trim();
        if (!reply) return json({ error: "Photo eka balanna bari una. Aye try karanna." }, 502, origin);
        return json({ reply }, 200, origin);
      }

      return json({ error: "Not found. Use POST /chat, /image or /vision" }, 404, origin);
    } catch (err) {
      return aiError(err, origin);
    }
  },
};
