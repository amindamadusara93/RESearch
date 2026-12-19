# Madusara AI Bot — Cloudflare Version

Me version eke API key ekak ona na. GitHub Pages website eka -> oyage Cloudflare Worker eka -> Workers AI model eka.
Worker eka athule AI binding eka thiyena nisa, key ekak code eke danna ona na.

**Wadagath:** RESearch worker eka overwrite karanna epa. Meeka aluth Worker ekak widihata hadanna.

## Lesima widiya (Cloudflare website eken)

1. Cloudflare dashboard ekata login wenna.
2. **Workers & Pages -> Create -> Create Worker** yanna.
3. Nama `madusara-ai-bot` kiyala dala **Deploy** karanna.
4. **Edit code** obala, thiyena code eka okkoma makala, `worker.js` file eke code eka paste karanna. **Deploy** karanna.
5. Worker eke **Settings -> Bindings -> Add binding -> Workers AI** thoranna.
   - Variable name: `AI`
   - Save / Deploy karanna.
6. Worker URL eka copy karanna. Eka me wage: `https://madusara-ai-bot.<oyage-subdomain>.workers.dev`
7. Bot website eke Settings walata gihin, **Cloudflare Worker URL** thanata e URL eka dala Save karanna.
8. Chat karala balanna. Worker URL eka his nam, bot eka free no-key backup widiyata wada karanawa.

## Computer eken deploy karanawa nam (Wrangler)

```bash
npx wrangler login
npx wrangler deploy
```

`wrangler.jsonc` eke AI binding eka (`AI`) danatamath dala thiyenawa.

## Test karanna

Browser eke Worker URL eka open karoth me wage penna ona:

```json
{"ok":true,"service":"madusara-ai-bot","model":"@cf/meta/llama-3.1-8b-instruct-fp8-fast"}
```

## Limits

- Workers AI free allocation eka dawasata Neurons 10,000k wage. Model eka anuwa uththara gana wenas wenawa.
- Free limit eka iwara unoth, bot eka error ekak pennanawa. Ilaga dawase reset wenawa.
- Model eka wenas karanna ona nam `worker.js` eke `MODEL` line eka wenas karanna. Podi model ekak dammoth free limit eka wadi kalayak thiyenawa, loku model ekak dammoth uththara hodai eth limit eka ikmanata iwara wenawa.

## Security

- API key / password code ekata danna epa. Me version ekata ewa ona na.
- CORS walin allow karala thiyenne `rawanasearch.github.io`, `amindamadusara93.github.io` saha localhost witharai.
- Oyage GitHub Pages domain eka wenas unoth, `worker.js` eke `ALLOWED_ORIGINS` ekata aluth domain eka danna.
