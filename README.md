# RESearch – Rawana AI Search 🇱🇰

RESearch is an ultra-fast, Google-simple multilingual AI search engine and PWA app with the **Rawana** AI badge, Safe Shield link protection, custom themes (including **👑 Rawana Royal**, **🏹 Sri Rama**, **🔱 Mahadev Shiva**, **🪷 Sri Vishnu**, **💜 BTS Borahae**, Sakura, Aurora, AMOLED, and custom wallpaper themes), live videos, books, news, and instant tools.

## 🌟 Key Features
- **Clean Google-like Home & PWA App**: Opens cleanly like Google; installable on Android, iOS, and Desktop (`manifest.json`, `sw.js`, `opensearch.xml`).
- **🛡️ Safe Shield**: Automatic tracking-code removal (`utm_*`, `fbclid`, `gclid`), dangerous download warnings (`.apk`, `.exe`, `.bat`), phishing/scam URL detection, SafeSearch filter, and an interactive Link Scanner.
- **🎨 Theme Studio**: 12 built-in presets including **👑 Rawana Royal**, **🏹 Sri Rama**, **🔱 Mahadev Shiva**, **🪷 Sri Vishnu**, **💜 BTS Borahae**, 🌸 Sakura Tokyo, 🌌 Aurora Borealis, 🌴 Ceylon Gold, ⚡ Cyber-Glass, Google Light, Midnight Dark, AMOLED Black — plus **Create Your Own Theme** (custom colors + upload your own wallpaper!).
- **🔍 Rich Search**: AI Mode, All, Live Videos (YouTube API / Dailymotion / Wikimedia Commons + Theater Player Modal), Shorts, Images, News, Books (OpenLibrary), Web, and Maps.
- **⚡ Instant Answers & Tools**: Scientific Calculator, Currency Converter, Unit Converter, Strong Password Generator, QR Code Generator, Dictionary, Live Weather, World Time, Translator, Notes, SL Emergency Directory, Gov & Countries.

> 📘 **New here?** Follow `SETUP.md` for step-by-step setup.

## 🚀 Free Hosting / Upload Guide
1. Unzip `RESearch-updated.zip`.
2. Drag & drop the folder onto **https://app.netlify.com/drop** (or upload to **Cloudflare Pages** / **GitHub Pages**).
3. Open the live HTTPS URL and tap **📲 App** (or browser **Install App**) to add it like the Google App!

## ⚙️ Optional API Keys (`index.html` CONFIG)
- `AI_WORKER_URL`: Cloudflare Worker URL (`worker.js`). Serves AI answers (`GEMINI_API_KEY`) and live web results via `?type=web&q=...` (`BRAVE_API_KEY`). Set `GEMINI_MODEL` to override the default model.
- `YOUTUBE_API_KEY`: YouTube Data API v3 key (optional; Dailymotion & Wikimedia live videos work out-of-the-box without a key).
- `GOOGLE_CX_ID`: Google Programmable Search Engine ID. Enable "Search the entire web" in the Programmable Search dashboard to get general web results.
- `GOOGLE_SHEET_ID`: Google Sheet ID for daily Market/Gov/News/Notice updates (`apps-script.gs`).
- `GA_MEASUREMENT_ID`: Google Analytics 4 ID.
- `ADS_ENABLED`: Set `true` after AdSense approval and update `ads.txt`.
