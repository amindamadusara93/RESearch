# RESearch – Setup (simple steps)

Everything you need to change is in the **CONFIG** section of `index.html` (search for `/* ============ CONFIG`).
The top bar shows a status pill: `Google ✅/⚪ · Web/AI ✅/⚪`. Click it to see what is connected.

## Step 1 – Google results (easiest, free to start)
1. Go to https://programmablesearchengine.google.com and sign in.
2. Create a search engine, turn on **Search the entire web**.
3. Copy the **Search engine ID** and paste it:
   `const GOOGLE_CX_ID = "your-id-here";`
   The status pill should show `Google ✅`.

## Step 2 – Live web results + AI answers (optional)
1. Get a Brave Search API key (https://brave.com/search/api) and, optionally, a Gemini key (https://aistudio.google.com/apikey).
2. Deploy `worker.js` to Cloudflare Workers.
3. In the Worker: Settings → Variables and Secrets → add `BRAVE_API_KEY` (and `GEMINI_API_KEY`) as **Secret**.
4. Paste the Worker URL into `const AI_WORKER_URL = "...";`
   The status pill should show `Web/AI ✅`.

## Step 3 – Deploy
Upload the whole folder to Netlify Drop (https://app.netlify.com/drop), Cloudflare Pages, or GitHub Pages.

## Keys
Never paste API keys into `index.html`, this zip, or chat. Keep them only as Cloudflare Secrets.
Cx and Worker URL are public and safe to put in `index.html`.
