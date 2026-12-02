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

export default {
  async fetch(request, env) {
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
        query = url.searchParams.get("q") || "";
        targetLang = url.searchParams.get("lang") || "auto";
        type = url.searchParams.get("type") || "ai";
        const rawC = (url.searchParams.get("country") || "all").toLowerCase();
        country = /^[a-z]{2}$/.test(rawC) ? rawC : "all";
        const rawS = (url.searchParams.get("safe") || "moderate").toLowerCase();
        safe = ["off", "moderate", "strict"].includes(rawS) ? rawS : "moderate";
      }

      if (!query || typeof query !== "string") {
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
            const ytRes = await fetch(ytUrl);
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
      if (type === "web") {
        let results = [];
        if (env.BRAVE_API_KEY) {
          try {
            const br = await fetch(
              `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=10&safesearch=${safe}&country=${country}`,
              { headers: { "Accept": "application/json", "X-Subscription-Token": env.BRAVE_API_KEY } }
            );
            if (br.ok) {
              const bd = await br.json();
              const strip = (t) => (t || "").replace(/<[^>]*>/g, "");
              results = (bd.web?.results || []).map((r) => ({
                title: strip(r.title),
                url: r.url,
                snippet: strip(r.description),
                age: r.age || "",
              }));
            }
          } catch (e) {
            console.error("Brave web error:", e);
          }
        }
        return new Response(JSON.stringify({ results }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" },
        });
      }

      // Step 1: Optional Web Grounding via Brave Search
      let webResults = [];
      let webContext = "";
      if (env.BRAVE_API_KEY) {
        try {
          const braveRes = await fetch(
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

        const gRes = await fetch(geminiUrl, {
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
        // Cloudflare Workers AI free fallback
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

      return new Response(
        JSON.stringify({
          answer: answer || "Top web search results found below:",
          results: webResults,
        }),
        {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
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
