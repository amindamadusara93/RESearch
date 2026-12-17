# RESearch Posts: Moderation policy (strict)

Status: draft for the owner to confirm. Enforced by the server once posts go live.

## Rules for users
1. Real identity: post only with a verified Google account.
2. No hate, threats, harassment, violence, sexual content involving minors, scams, or illegal content.
3. Post only media you own or have rights to.
4. No spam, repeated posts, or links to malware or phishing (Safe Shield checks apply to links).

## How it is enforced
- Text check before posting: banned words listed in config.js `moderation.blockedWords`.
- Review first: a new account's first N posts (default 3) wait for admin approval.
- Report: any user can report a post. At 2 reports (default) the post is hidden for everyone and sent to the admin queue.
- Admin review: hidden posts are either restored or removed within 24 hours. The author is told the reason.
- Repeat offences: warning, then temporary posting ban, then permanent ban. Subscription fees are not refunded for bans caused by rule breaks.

## How to set it up (free tier)
1. Cloudflare → Workers & Pages → KV → create a namespace, e.g. `research-posts`.
2. Worker → Settings → Bindings → KV namespace binding: name `POSTS_KV`.
3. Worker → Variables and Secrets:
   - `ADMIN_TOKEN` (Secret): a long random text only you know (e.g. 40+ random characters).
   - `BANNED_WORDS` (Text): comma list of banned words, lowercase.
   - `HIDE_AFTER` (Text): `2`
   - `REVIEW_FIRST` (Text): `3`
4. Deploy worker.js.
5. In config.js set `postsApi` to your worker URL.

## Admin actions (you do these)
- See the queue:
  `curl -H "x-admin-token: YOUR_ADMIN_TOKEN" https://YOUR-WORKER/admin/queue`
- Approve a pending post:
  `curl -X POST -H "x-admin-token: YOUR_ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"id":"POST_ID","action":"approve"}' https://YOUR-WORKER/admin/action`
- Restore a hidden post: use `"action":"restore"`.
- Remove a post: use `"action":"remove"`.
Never put the admin token in the app, config.js, or a zip.

## Still needed before launch
- Google login token check on the server (the `x-user-id` header is not verified yet).
- Subscription check (only paying users can post).
- An admin page instead of curl, if you prefer.

## Server work (done in worker code)
- POST /posts: banned words, review-first for new authors, pending or published.
- POST /report: counts reports, hides at the threshold, adds to the queue.
- GET /admin/queue and POST /admin/action: protected by the admin token.
- POST /posts: check text, check account review status, store as pending or published.
- POST /report: count reports per post, auto-hide at the threshold, add to admin queue.
- Admin page (owner only): approve, remove, ban.
- Logs: keep moderation actions for at least 90 days.

## Legal note
Confirm the final rules with a Sri Lankan lawyer (online content, data protection, and payment terms) before launch.
