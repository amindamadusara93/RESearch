/* ===== RESearch accounts (Supabase + Google login) =====
   Fill these two values from your Supabase project (Settings -> API).
   Use the anon public key only. Never put the service_role key here. */
const SUPA_URL = ((window.RS_CONFIG||{}).supabaseUrl)||"https://YOUR-PROJECT-REF.supabase.co";
const SUPA_KEY = ((window.RS_CONFIG||{}).supabaseAnonKey)||"YOUR-ANON-PUBLIC-KEY";
const SYNC_KEYS = ["rs_bm", "rs_recent", "rs_prefs"];
/* Google Sign-In (Gmail) without a backend. Create a "Web application" OAuth Client ID in
   Google Cloud and add your site URL under "Authorized JavaScript origins". */
const GOOGLE_CLIENT_ID = ((window.RS_CONFIG||{}).googleClientId)||"YOUR-CLIENT-ID.apps.googleusercontent.com";
const GIS_SRC = "https://accounts.google.com/gsi/client";
const USER_KEY = "rs_user";

let sb = null, me = null, syncTimer = null;

function gisConfigured() { return !!GOOGLE_CLIENT_ID && !GOOGLE_CLIENT_ID.includes("YOUR-CLIENT-ID"); }
function decodeJwt(token) {
  const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(decodeURIComponent(atob(p).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
}
function setLocalUser(u) {
  me = u;
  if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
  else localStorage.removeItem(USER_KEY);
}
function loadGis(cb) {
  if (window.google?.accounts?.id) return cb();
  const s = document.createElement("script");
  s.src = GIS_SRC; s.async = true; s.onload = cb;
  s.onerror = () => alert("Google login script load කරන්න බැරි වුණා. Internet connection එක බලන්න.");
  document.head.appendChild(s);
}
function onGisCredential(resp) {
  try {
    const p = decodeJwt(resp.credential);
    setLocalUser({ id: p.sub, email: p.email, idToken: resp.credential, user_metadata: { full_name: p.name, avatar_url: p.picture } });
    if (typeof closeM === "function") closeM();
    refreshAccountUI();
  } catch (e) { alert((typeof tx==="function"?tx("login_fail"):"Login failed")+": " + e.message); }
}
function loginGis() {
  if (!gisConfigured()) return (window.RS_DEBUG ? showGoogleSetupGuide() : (typeof openM==="function" ? openM("👤 Login","<p class=\"mu\">Login දැනට ලබාගත නොහැකියි. පසුව නැවත උත්සාහ කරන්න.</p>") : alert("Login is not available right now.")));
  openM("👤 Login", `<p class="mu">Gmail account එකෙන් login වෙන්න:</p><div id="gisBtn" style="display:flex;justify-content:center;margin-top:12px"></div>`);
  loadGis(() => {
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onGisCredential });
    const holder = document.getElementById("gisBtn");
    google.accounts.id.renderButton(holder, { theme: "outline", size: "large", text: "continue_with", width: 260 });
    // If Google did not draw its button, explain why instead of showing an empty box.
    setTimeout(() => {
      if (holder && holder.childElementCount === 0) {
        holder.innerHTML = '<p class="mu" role="alert" style="font-size:13px;line-height:1.6;text-align:center">Google login button එක load වුණේ නැහැ.<br>1) Google Cloud එකේ Authorized JavaScript origins වලට <b>https://rawanasearch.github.io</b> එකතු කරලා තියෙනවාද බලන්න.<br>2) Ad blocker එක disable කරලා නැවත උත්සාහ කරන්න.<br>3) Ctrl+Shift+R දාන්න.</p>';
      }
    }, 3000);
  });
}

function sbClient() {
  if (sb) return sb;
  if (!window.supabase || SUPA_URL.includes("YOUR-PROJECT-REF")) return null;
  sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  return sb;
}

async function initAuth() {
  const c = sbClient();
  if (!c) {
    try { me = JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch (e) { me = null; }
    refreshAccountUI();
    return;
  }
  const { data } = await c.auth.getSession();
  me = data.session?.user || null;
  c.auth.onAuthStateChange((_event, session) => {
    me = session?.user || null;
    if (me) pullAndMerge();
    refreshAccountUI();
  });
  if (me) pullAndMerge();
  refreshAccountUI();
}

async function loginGoogle() {
  const c = sbClient();
  if (!c) return loginGis();
  const { error } = await c.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } }
  });
  if (error) alert((typeof tx==="function"?tx("login_err"):"Login error")+": " + error.message);
}

async function logout() {
  await sbClient()?.auth.signOut();
  setLocalUser(null);
  refreshAccountUI();
}

function mergeBy(local, remote, key) {
  const m = new Map();
  [...remote, ...local].forEach(x => m.set(x[key], x));
  return [...m.values()];
}

async function pullAndMerge() {
  const c = sbClient();
  if (!c || !me) return;
  const { data, error } = await c.from("user_data").select("key,value").eq("user_id", me.id);
  if (error) { rsLog("Sync pull failed", error); return; }
  const remote = Object.fromEntries((data || []).map(r => [r.key, r.value]));

  const lb = JSON.parse(localStorage.getItem("rs_bm") || "[]");
  localStorage.setItem("rs_bm", JSON.stringify(mergeBy(lb, remote.rs_bm || [], "u").slice(0, 200)));

  const lr = JSON.parse(localStorage.getItem("rs_recent") || "[]");
  const merged = mergeBy(lr, remote.rs_recent || [], "q").sort((a, b) => b.t - a.t).slice(0, 30);
  localStorage.setItem("rs_recent", JSON.stringify(merged));

  if (remote.rs_prefs) {
    const lp = JSON.parse(localStorage.getItem("rs_prefs") || "{}");
    localStorage.setItem("rs_prefs", JSON.stringify({ ...lp, ...remote.rs_prefs }));
  }
  await pushAll();
  if (typeof renderRecent === "function") renderRecent();
  if (typeof applyPrefs === "function") applyPrefs();
}

async function pushAll() {
  const c = sbClient();
  if (!c || !me) return;
  const rows = SYNC_KEYS.map(k => ({
    user_id: me.id,
    key: k,
    value: JSON.parse(localStorage.getItem(k) || "null"),
    updated_at: new Date().toISOString()
  }));
  const { error } = await c.from("user_data").upsert(rows, { onConflict: "user_id,key" });
  if (error) rsLog("Sync push failed", error);
}

/* Called by RS.set() whenever a synced key changes */
function scheduleSync(k) {
  if (!me || !SYNC_KEYS.includes(k)) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushAll, 800);
}

/* Settings → Account section */
function accountSection() {
  const configured = !!sbClient() || gisConfigured();
  let body;
  if (!configured) body = `<p class="mu">Login config තවම දාලා නැහැ (login.js).</p>`;
  else if (me) body = `<div class="set-row"><span>${esc(me.email || "Signed in")}</span><button class="btn" id="aOut">Log out</button></div>
     <button class="btn" id="aSync" style="margin-top:8px">Sync now</button>`;
  else body = `<button class="btn pri" id="aGoogle">🔵 Continue with Google</button>`;
  return `<div class="set-sec"><div class="set-h">👤 Account</div>${body}</div>`;
}

function attachAccount() {
  const g = document.getElementById("aGoogle"), o = document.getElementById("aOut"), s = document.getElementById("aSync");
  if (g) g.onclick = loginGoogle;
  if (o) o.onclick = logout;
  if (s) s.onclick = async () => { await pullAndMerge(); alert("Sync කරා ✓"); };
}

function refreshAccountUI() {
  const b = document.getElementById("authB");
  if (b) {
    if (me) {
      const who = (me.user_metadata?.full_name || me.email || "Account").split(" ")[0];
      b.textContent = "👤 " + who;
      b.title = me.email || "Signed in";
    } else {
      b.textContent = "👤 " + (typeof tx === "function" ? tx("login") : "Login");
      b.title = "Login with Google";
    }
  }
  const t = document.getElementById("mt");
  if (t && t.textContent.includes("Settings") && typeof openSettings === "function") openSettings();
}

/* Top-bar login button: Google login when signed out, Settings → Account when signed in */
/* Profile card: opens under the top-bar button when signed in */
function profileHTML() {
  const md = me.user_metadata || {};
  const name = md.full_name || md.name || "Google account";
  const av = md.avatar_url || md.picture;
  const pic = av ? `<img src="${esc(av)}" alt="" referrerpolicy="no-referrer">` : `<span class="pf-init">${esc((name || "?")[0].toUpperCase())}</span>`;
  return `<div class="pf-top">${pic}<div class="pf-who"><b>${esc(name)}</b><span>${esc(me.email || "")}</span></div></div>
    <button class="pf-btn" id="pfSync">↻ Sync now</button>
    <button class="pf-btn" id="pfSet">⚙️ Settings</button>
    <button class="pf-btn pf-out" id="pfOut">Log out</button>`;
}
function toggleProfile(force) {
  let card = document.getElementById("profile");
  if (!me) return;
  const open = force !== undefined ? force : !card;
  if (!open) { card?.remove(); return; }
  if (!card) {
    card = document.createElement("div");
    card.id = "profile";
    card.className = "profile";
    document.body.appendChild(card);
  }
  card.innerHTML = profileHTML();
  const b = document.getElementById("authB").getBoundingClientRect();
  card.style.top = (b.bottom + 8) + "px";
  card.style.right = Math.max(8, window.innerWidth - b.right) + "px";
  document.getElementById("pfSync").onclick = async () => { await pullAndMerge(); alert("Sync කරා ✓"); };
  document.getElementById("pfSet").onclick = () => { toggleProfile(false); if (typeof openSettings === "function") openSettings(); };
  document.getElementById("pfOut").onclick = () => { toggleProfile(false); logout(); };
}
document.getElementById("authB")?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (me) toggleProfile();
  else loginGoogle();
});
document.addEventListener("click", (e) => {
  const card = document.getElementById("profile");
  if (card && !card.contains(e.target) && e.target.id !== "authB") toggleProfile(false);
});

initAuth();

/* In-app guide for the app owner: how to create the Google OAuth Client ID */
function showGoogleSetupGuide() {
  const steps = [
    "console.cloud.google.com වලට යන්න, Google account එකෙන් login වෙන්න.",
    "New project එකක් හදන්න (නම: RESearch).",
    "APIs & Services → OAuth consent screen: User type = External, App name = RESearch, support email දාන්න, Authorized domain = research.lk, Privacy = https://research.lk/privacy.html, Terms = https://research.lk/terms.html.",
    "APIs & Services → Credentials → Create credentials → OAuth client ID, Application type = Web application.",
    "Authorized JavaScript origins: https://research.lk (test කරන්න localhost ඕන නම් ඒකත් දාන්න).",
    "Create ගහලා Client ID එක copy කරන්න (xxxxx.apps.googleusercontent.com).",
    "config.js එකේ googleClientId එකට දාන්න, ඊට පස්සේ deploy කරන්න.",
    "Cloudflare Worker එකට Variable එකක් විදියට GOOGLE_CLIENT_ID දාලා redeploy කරන්න (posts සහ subscription verify වෙන්න)."
  ];
  const body = `<p class="mu" style="font-size:13px">මේක app එකේ owner (ඔයා) කරන්න. Users ට දැනට login button එක active වෙන්නේ Client ID දැම්මාට පස්සේ.</p>
    <ol style="margin:8px 0 0 18px;font-size:14px;line-height:1.5">${steps.map(s=>`<li style="margin:6px 0">${s}</li>`).join("")}</ol>
    <p class="mu" style="font-size:12px;margin-top:10px">Client ID එක public දෙයක්, config.js එකට දාන්න safe. Keys/secrets කවදාවත් config.js එකට දාන්න එපා.</p>
    <a class="btn pri" style="display:inline-block;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="https://console.cloud.google.com/">Google Cloud Console ↗</a>`;
  if (typeof openM === "function") openM("🔐 Google login setup", body);
  else alert("Google login: config.js → googleClientId");
}
