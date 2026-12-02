/* RESearch account + quick theme settings. Optional auth clients are detected at runtime. */
(()=>{
  "use strict";
  const KEY_MODE="research-theme-mode",KEY_RECENT="research-google-accounts";
  const safeGet=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(_){return fallback}};
  const safeSet=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const initials=name=>String(name||"").trim().split(/[\s@._-]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"G";
  const recent=()=>Array.isArray(safeGet(KEY_RECENT,[]))?safeGet(KEY_RECENT,[]):[];
  let user=null,backend=null,notice="",openMenu="";
  const mode=()=>["device","light","dark"].includes(localStorage.getItem(KEY_MODE))?localStorage.getItem(KEY_MODE):"device";

  const css=`
  .research-head-tools{display:flex;align-items:center;gap:6px;position:relative}
  .research-account-btn{display:flex;align-items:center;gap:9px;min-height:40px;padding:4px 12px 4px 6px;border:1px solid var(--bd);border-radius:999px;background:var(--bg);color:var(--fg);font-size:13px;font-weight:600;white-space:nowrap}
  .research-account-btn:hover,.research-settings-btn:hover{background:var(--card);border-color:var(--ac)}
  .research-gmark{display:grid;place-items:center;width:29px;height:29px;border-radius:50%;background:#fff;font:bold 20px Arial;color:#4285f4;box-shadow:0 1px 3px #0002}
  .research-avatar{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#4285f4,#8b5cf6);color:#fff;font-size:12px;font-weight:700;overflow:hidden;flex:none}
  .research-avatar img{width:100%;height:100%;object-fit:cover}
  .research-settings-btn{width:40px;height:40px;border:1px solid transparent;border-radius:50%;display:grid;place-items:center;color:var(--fg);font-size:20px}
  .research-popover{position:absolute;right:0;top:calc(100% + 9px);z-index:90;width:min(350px,calc(100vw - 24px));padding:16px;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sh);text-align:left}
  .research-popover[hidden]{display:none}
  .research-popover h3{margin:0 0 12px;font-size:16px}
  .research-popover .research-muted{font-size:12px;color:var(--mu);margin:8px 0}
  .research-account-summary{display:flex;gap:12px;align-items:center;padding:4px 0 12px;border-bottom:1px solid var(--bd);margin-bottom:10px}
  .research-account-summary .research-avatar{width:42px;height:42px;font-size:15px}
  .research-account-name{font-weight:650;overflow-wrap:anywhere}.research-account-email{font-size:12px;color:var(--mu);overflow-wrap:anywhere}
  .research-menu-action{display:block;width:100%;text-align:left;padding:10px 11px;border-radius:10px;color:var(--fg);font-size:13px}
  .research-menu-action:hover,.research-recent-chip:hover{background:var(--card)}
  .research-recent{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0 4px}
  .research-recent-chip{border:1px solid var(--bd);border-radius:999px;padding:6px 9px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--fg);font-size:11px}
  .research-google-hint{display:inline-block;color:var(--ac);font-size:12px;text-decoration:none;margin-top:8px}
  .research-notice{margin:10px 0 0;padding:9px 10px;border-radius:10px;background:var(--card);color:var(--mu);font-size:12px;white-space:normal}
  .research-theme-option{display:flex;align-items:center;gap:11px;padding:10px 8px;border-radius:10px;cursor:pointer;font-size:14px}
  .research-theme-option:hover{background:var(--card)}.research-theme-option input{accent-color:var(--ac)}
  .research-theme-icon{width:22px;text-align:center;font-size:17px}
  @media(max-width:680px){.research-account-btn{padding-right:9px}.research-account-label{display:none}.research-head-tools{gap:2px}.research-popover{right:0}}
  `;
  const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);

  function resolveBackend(){
    const cfg=window.RESEARCH_AUTH||{};
    const supa=cfg.supabase||window.RESEARCH_SUPABASE_CLIENT||window.supabaseClient||window.SUPABASE_CLIENT;
    if(supa?.auth?.signInWithOAuth)return{kind:"supabase",client:supa};
    const auth=cfg.firebaseAuth||(window.firebase&&typeof window.firebase.auth==="function"?window.firebase.auth():null);
    if(auth?.signInWithPopup&&auth?.signOut)return{kind:"firebase",client:auth,provider:cfg.googleProvider||null};
    return null;
  }
  function remember(account){
    const email=account?.email;if(!email)return;
    const entries=recent().filter(x=>x.email.toLowerCase()!==email.toLowerCase());
    entries.unshift({email,name:account.name||account.full_name||account.user_metadata?.full_name||"",picture:account.picture||account.avatar_url||account.user_metadata?.avatar_url||""});
    safeSet(KEY_RECENT,entries.slice(0,5));
  }
  function googleMark(){return '<span class="research-gmark" aria-hidden="true">G</span>';}
  function avatar(account,sizeClass="research-avatar"){
    const name=account?.name||account?.full_name||account?.displayName||account?.email||"Google account";
    const photo=account?.picture||account?.photoURL||account?.avatar_url||account?.user_metadata?.avatar_url||"";
    return `<span class="${sizeClass}" aria-label="${esc(name)}">${photo?`<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:esc(initials(name))}</span>`;
  }
  function accountData(value){
    if(!value)return null;
    const u=value.user||value;
    const meta=u.user_metadata||{};
    return{email:u.email||"",name:u.displayName||u.name||u.full_name||meta.full_name||meta.name||"",picture:u.photoURL||u.picture||u.avatar_url||meta.avatar_url||"",raw:u};
  }
  function closeMenus(){document.querySelectorAll(".research-popover").forEach(el=>el.hidden=true);document.querySelectorAll(".research-head-tools [aria-expanded]").forEach(el=>el.setAttribute("aria-expanded","false"));openMenu="";}
  function toggleMenu(name,button){
    const menu=document.getElementById(`research-${name}-popover`);if(!menu)return;
    const shouldOpen=menu.hidden;closeMenus();menu.hidden=!shouldOpen;button.setAttribute("aria-expanded",String(shouldOpen));openMenu=shouldOpen?name:"";
  }
  function render(){
    const account=user;
    const signed=!!account;
    const display=account?.name||account?.email||"Google account";
    const old=recent();
    const chips=old.map(a=>`<button class="research-recent-chip" type="button" data-research-account="${esc(a.email)}" title="Switch to ${esc(a.email)}">${esc(a.email)}</button>`).join("");
    const authPopover=`<div class="research-popover" id="research-account-popover" role="dialog" aria-label="Google account" hidden>
      ${signed?`<div class="research-account-summary">${avatar(account)}<div><div class="research-account-name">${esc(display)}</div><div class="research-account-email">${esc(account.email)}</div></div></div>`:`<h3>Sign in</h3><p class="research-muted">Use a Google account for RESearch.</p>`}
      ${signed?`<button class="research-menu-action" type="button" data-research-switch>＋&nbsp; Switch Google account</button><button class="research-menu-action" type="button" data-research-signout>↪&nbsp; Sign out</button>`:`<button class="research-menu-action" type="button" data-research-signin>${googleMark()}&nbsp; Continue with Google</button>`}
      ${old.length?`<div class="research-muted">Recent Gmail / Google accounts</div><div class="research-recent">${chips}</div>`:""}
      <a class="research-google-hint" href="https://accounts.google.com/" target="_blank" rel="noopener noreferrer">${signed?"Manage Google Account":"Use a Gmail or Google account"} ↗</a>
      ${notice?`<div class="research-notice" role="status">${esc(notice)}</div>`:""}
    </div>`;
    const themePopover=`<div class="research-popover" id="research-theme-popover" role="dialog" aria-label="Theme settings" hidden>
      <h3>Theme</h3>
      ${[["device","☼","Device theme"],["light","☀","Light theme"],["dark","☾","Dark theme"]].map(([value,icon,label])=>`<label class="research-theme-option"><input type="radio" name="research-theme" value="${value}" ${mode()===value?"checked":""}><span class="research-theme-icon">${icon}</span><span>${label}</span></label>`).join("")}
    </div>`;
    let tools=document.querySelector(".research-head-tools");
    if(!tools){
      const rows=document.querySelectorAll(".top>.row");const headerRow=rows[rows.length-1];if(!headerRow)return;
      tools=document.createElement("div");tools.className="research-head-tools";headerRow.appendChild(tools);
    }
    tools.innerHTML=`<button class="research-account-btn" id="research-account-button" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="${signed?`Google account: ${esc(display)}`:"Sign in with Google or Gmail"}">${signed?`${avatar(account)}<span class="research-account-label">${esc(account.name||account.email)}</span>`:`${googleMark()}<span class="research-account-label">Sign in</span>`}</button>
      <button class="research-settings-btn" id="research-theme-button" type="button" title="Settings" aria-label="Settings" aria-haspopup="dialog" aria-expanded="false">⚙</button>${authPopover}${themePopover}`;
    document.getElementById("research-account-button").addEventListener("click",e=>{e.stopPropagation();toggleMenu("account",e.currentTarget)});
    document.getElementById("research-theme-button").addEventListener("click",e=>{e.stopPropagation();toggleMenu("theme",e.currentTarget)});
    tools.querySelectorAll("[data-research-signin]").forEach(b=>b.onclick=()=>signIn(false));
    tools.querySelectorAll("[data-research-switch]").forEach(b=>b.onclick=()=>signIn(true));
    tools.querySelectorAll("[data-research-signout]").forEach(b=>b.onclick=signOut);
    tools.querySelectorAll("[data-research-account]").forEach(b=>b.onclick=()=>signIn(true,b.dataset.researchAccount));
    tools.querySelectorAll('input[name="research-theme"]').forEach(r=>r.onchange=()=>{if(r.checked)setTheme(r.value)});
  }
  function setNotice(text){notice=text;render();const btn=document.getElementById("research-account-button");if(btn)btn.setAttribute("aria-expanded","true");const pop=document.getElementById("research-account-popover");if(pop)pop.hidden=false;}
  function applyThemePreference(){
    let selected=mode();const isDark=selected==="dark"||(selected==="device"&&window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    const id=isDark?"dark":"light";
    try{localStorage.setItem("th",JSON.stringify(id));}catch(_){}
    const select=document.getElementById("th");
    if(select){select.value=id;select.dispatchEvent(new Event("change",{bubbles:true}));}
    else document.documentElement.dataset.theme=id;
    const meta=document.getElementById("tc-meta");if(meta)meta.content=isDark?"#14161c":"#4f46e5";
    document.querySelectorAll('input[name="research-theme"]').forEach(r=>r.checked=r.value===selected);
  }
  function setTheme(value){
    if(!["device","light","dark"].includes(value))return;
    try{localStorage.setItem(KEY_MODE,value)}catch(_){}
    applyThemePreference();closeMenus();
  }
  const media=window.matchMedia?.("(prefers-color-scheme: dark)");
  media?.addEventListener?.("change",()=>{if(mode()==="device")applyThemePreference()});
  media?.addListener?.(()=>{if(mode()==="device")applyThemePreference()});

  async function signIn(switchAccount=false,email=""){
    notice="";backend=resolveBackend();
    if(!backend){setNotice("Google sign-in is not configured yet. Add a Supabase or Firebase auth client to enable sign-in.");return;}
    try{
      if(backend.kind==="supabase"){
        const result=await backend.client.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.href,queryParams:{prompt:switchAccount?"select_account":"select_account",...(email?{login_hint:email}:{})}}});
        if(result?.error)throw result.error;
      }else{
        let provider=backend.provider;
        if(!provider&&window.firebase?.auth?.GoogleAuthProvider)provider=new window.firebase.auth.GoogleAuthProvider();
        if(!provider){setNotice("Firebase is present, but its GoogleAuthProvider is not configured.");return;}
        provider.setCustomParameters?.({prompt:"select_account",...(email?{login_hint:email}:{})});
        const result=await backend.client.signInWithPopup(provider);
        user=accountData(result?.user);if(user)remember(user);render();
      }
    }catch(error){setNotice(error?.message||"Google sign-in could not be completed. Please try again.");}
  }
  async function signOut(){
    backend=resolveBackend();
    try{if(backend)await (backend.kind==="supabase"?backend.client.auth.signOut():backend.client.signOut());user=null;notice="";closeMenus();render();}
    catch(error){setNotice(error?.message||"Sign-out could not be completed. Please try again.");}
  }
  function connectAuth(){
    backend=resolveBackend();if(!backend)return;
    try{
      if(backend.kind==="supabase"){
        backend.client.auth.getSession?.().then(r=>{user=accountData(r?.data?.session?.user);if(user)remember(user);render()}).catch(()=>{});
        backend.client.auth.onAuthStateChange?.((_event,session)=>{user=accountData(session?.user);if(user)remember(user);render()});
      }else if(window.firebase?.auth?.().onAuthStateChanged){
        backend.client.onAuthStateChanged(value=>{user=accountData(value);if(user)remember(user);render()},()=>{});
      }else if(backend.client.currentUser){user=accountData(backend.client.currentUser);if(user)remember(user);render();}
    }catch(_){/* Optional auth setup must never break search or page startup. */}
  }
  document.addEventListener("click",e=>{if(!e.target.closest(".research-head-tools"))closeMenus()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenus()});
  document.addEventListener("DOMContentLoaded",()=>{render();connectAuth();if(localStorage.getItem(KEY_MODE))applyThemePreference()},{once:true});
  if(document.readyState!=="loading"){render();connectAuth();if(localStorage.getItem(KEY_MODE))applyThemePreference();}
})();
