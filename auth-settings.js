/* RESearch settings + optional Google account UI. No auth provider is required for core search. */
(()=>{
  "use strict";
  const KEY_MODE="research-theme-mode",KEY_RECENT="research-google-accounts",KEY_AI="research-search-mode";
  const $=(selector,root=document)=>root.querySelector(selector),$$=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch(_){return fallback}};
  const put=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch(_){}};
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const initials=name=>String(name||"").trim().split(/[\s@._-]+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"G";
  const recent=()=>{const value=get(KEY_RECENT,[]);return Array.isArray(value)?value:[]};
  const mode=()=>["device","light","dark"].includes(localStorage.getItem(KEY_MODE))?localStorage.getItem(KEY_MODE):"device";
  let user=null,backend=null,notice="",initialized=false;

  const css=`
  .research-head-tools{display:flex;align-items:center;gap:7px;position:relative;margin-left:auto}
  .research-account-btn{display:flex;align-items:center;gap:8px;min-height:38px;padding:3px 11px 3px 5px;border:1px solid var(--bd);border-radius:999px;background:var(--bg);color:var(--fg);font-size:13px;font-weight:600;white-space:nowrap}
  .research-account-btn:hover,.research-settings-btn:hover{background:var(--card);border-color:var(--ac)}
  .research-gmark{display:grid;place-items:center;width:29px;height:29px;border-radius:50%;background:#fff;font:bold 20px Arial;color:#4285f4;box-shadow:0 1px 3px #0002}
  .research-avatar{position:relative;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#4285f4,#8b5cf6);color:#fff;font-size:12px;font-weight:700;overflow:hidden;flex:none}
  .research-avatar .research-initials{position:absolute;inset:0;display:grid;place-items:center}
  .research-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .research-account-summary .research-avatar{width:44px;height:44px;font-size:15px}
  .research-settings-btn{width:38px;height:38px;border:1px solid transparent;border-radius:50%;display:grid;place-items:center;color:var(--fg);font-size:20px}
  .research-settings-popover{position:absolute;right:0;top:calc(100% + 8px);z-index:95;width:min(365px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;padding:10px 0;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:16px;box-shadow:var(--sh);text-align:left}
  .research-account-popover{position:absolute;right:0;top:calc(100% + 8px);z-index:96;width:min(350px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;padding:16px;background:var(--bg);color:var(--fg);border:1px solid var(--bd);border-radius:18px;box-shadow:var(--sh);text-align:left}
  .research-settings-popover[hidden],.research-account-popover[hidden]{display:none}
  .research-panel-title{margin:0;padding:5px 16px 9px;font-size:15px;font-weight:650}
  .research-section{padding:5px 9px}.research-section-title{padding:5px 8px;color:var(--mu);font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
  .research-divider{height:1px;background:var(--bd);margin:7px 0}
  .research-row,.research-action{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:10px;background:transparent;color:var(--fg);text-align:left;font-size:13px}
  .research-row:hover,.research-action:hover{background:var(--card)}.research-action{cursor:pointer}
  .research-row-label{display:flex;flex-direction:column;gap:2px}.research-row-sub{font-size:11px;color:var(--mu)}
  .research-settings-popover select{max-width:175px;border:1px solid var(--bd);border-radius:8px;padding:6px 8px;background:var(--card);color:var(--fg);font-size:12px}
  .research-theme-choice{justify-content:flex-start;cursor:pointer}.research-theme-choice input,.research-toggle input{accent-color:var(--ac)}
  .research-toggle{cursor:pointer}.research-toggle input{width:17px;height:17px}
  .research-settings-control{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px}.research-settings-control>*{max-width:100%}
  .research-settings-control #th{width:min(190px,100%)}.research-settings-control #ul{width:min(155px,100%)}
  .research-account-summary{display:flex;align-items:center;gap:12px;padding:3px 0 12px;border-bottom:1px solid var(--bd);margin-bottom:10px}
  .research-account-name{font-weight:650;overflow-wrap:anywhere}.research-account-email{font-size:12px;color:var(--mu);overflow-wrap:anywhere}
  .research-menu-action{display:block;width:100%;padding:10px 11px;border:0;border-radius:10px;background:transparent;color:var(--fg);text-align:left;font-size:13px;cursor:pointer}
  .research-menu-action:hover,.research-recent-chip:hover{background:var(--card)}
  .research-recent{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0 4px}.research-recent-chip{max-width:100%;padding:6px 9px;border:1px solid var(--bd);border-radius:999px;background:transparent;color:var(--fg);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
  .research-google-hint{display:inline-block;margin-top:8px;color:var(--ac);font-size:12px;text-decoration:none}.research-notice{margin:10px 0 0;padding:9px 10px;border-radius:10px;background:var(--card);color:var(--mu);font-size:12px;white-space:normal}
  .research-name-editor{display:flex;gap:6px;margin:8px 0}.research-name-editor input{min-width:0;flex:1;padding:7px 9px;border:1px solid var(--bd);border-radius:8px;background:var(--card);color:var(--fg)}.research-name-editor button{padding:6px 10px;border-radius:8px;background:var(--card);border:1px solid var(--bd)}
  .research-settings-tools{display:flex;gap:7px;flex-wrap:wrap;padding:7px 9px}.research-settings-tools>.pill{font-size:12px}
  .research-settings-popover #aiT{padding:7px 10px;border:1px solid var(--bd);border-radius:999px;background:var(--card)}
  .research-settings-popover #shB{cursor:pointer}
  .research-settings-popover #thBtn{width:36px;height:36px}
  .research-top-controls{display:flex;align-items:center;gap:8px}
  .free-resources,.free-resources-section,[data-section="free-resources"],.theme-tag{display:none!important}
  @media(max-width:680px){.research-head-tools{gap:2px}.research-account-btn{padding-right:7px}.research-account-label{display:none}.research-settings-popover,.research-account-popover{right:0}}
  `;
  const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);

  function profileName(account){
    if(!account)return "";
    return get(`research-profile-name:${account.email?.toLowerCase()||"unknown"}`,account.name||account.email?.split("@")[0]||"Google User");
  }
  function resolveBackend(){
    const cfg=window.RESEARCH_AUTH||{};
    const supa=cfg.supabase||window.RESEARCH_SUPABASE_CLIENT||window.supabaseClient||window.SUPABASE_CLIENT;
    if(supa?.auth?.signInWithOAuth)return{kind:"supabase",client:supa};
    try{
      const auth=cfg.firebaseAuth||(window.firebase&&typeof window.firebase.auth==="function"?window.firebase.auth():null);
      if(auth?.signInWithPopup&&auth?.signOut)return{kind:"firebase",client:auth,provider:cfg.googleProvider||null};
    }catch(_){}
    return null;
  }
  function remember(account){
    if(!account?.email)return;
    const entries=recent().filter(item=>String(item.email||"").toLowerCase()!==account.email.toLowerCase());
    entries.unshift({email:account.email,name:account.name||"",picture:account.picture||""});put(KEY_RECENT,entries.slice(0,5));
  }
  function avatar(account){
    const name=profileName(account)||account?.email||"Google account",picture=account?.picture||"";
    return `<span class="research-avatar" aria-label="${esc(name)}"><span class="research-initials">${esc(initials(name))}</span>${picture?`<img src="${esc(picture)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:""}</span>`;
  }
  function accountData(value){
    if(!value)return null;const u=value.user||value,meta=u.user_metadata||{};
    return{email:u.email||"",name:u.displayName||u.name||u.full_name||meta.full_name||meta.name||"",picture:u.photoURL||u.picture||u.avatar_url||meta.avatar_url||"",raw:u};
  }
  function closeMenus(){
    $$(".research-popover,.research-settings-popover,.research-account-popover").forEach(el=>el.hidden=true);
    $$(".research-head-tools [aria-expanded]").forEach(el=>el.setAttribute("aria-expanded","false"));
  }
  function openMenu(which,button){
    const menu=$(which==="account"?"#research-account-popover":"#research-settings-popover");if(!menu)return;
    const opening=menu.hidden;closeMenus();menu.hidden=!opening;button.setAttribute("aria-expanded",String(opening));
  }
  function removeFreeResources(){
    $$(".ql-h").forEach(label=>{
      if(label.textContent.trim().toLowerCase()==="free resources"){
        const links=label.nextElementSibling;label.remove();if(links?.classList.contains("ql-g"))links.remove();
      }
    });
    $$('[data-section="free-resources"],.free-resources,.free-resources-section').forEach(el=>el.remove());
    $$(".ql-g").forEach(group=>{
      const freeDomains=["wikipedia.org","wiktionary.org","wikimedia.org","gutenberg.org","openlibrary.org","arxiv.org","stackoverflow.com","github.com","gov.lk"];
      [...group.querySelectorAll("a")].forEach(link=>{try{if(freeDomains.some(domain=>new URL(link.href).hostname.endsWith(domain)))link.remove()}catch(_){}});
      if(!group.children.length)group.remove();
    });
  }
  function setupModeSelect(){
    const select=$("#research-search-mode");if(!select)return;
    select.value=get(KEY_AI,"auto");
    select.addEventListener("change",()=>{
      const value=select.value;put(KEY_AI,value);
      const toggle=$("#aiT");if(!toggle)return;
      const enabled=value!=="web";if(typeof AIon!=="undefined")AIon=enabled;
      toggle.setAttribute("aria-pressed",String(enabled));toggle.querySelector("i")?.classList.toggle("on",enabled);
    });
  }
  function setShield(enabled){
    try{
      if(typeof SEC!=="undefined"){SEC.on=enabled;put("sec_cfg",SEC);}
      if(typeof updateShieldUI==="function")updateShieldUI();
      const button=$("#shB");if(button){const dot=$("#shD",button),label=$("#shT",button);dot?.classList.toggle("off",!enabled);if(label)label.textContent=enabled?"Safe Shield":"Shield Off";}
    }catch(_){}
  }
  function collectControls(panel){
    const controls=$("#research-settings-controls",panel);if(!controls)return;
    const theme=$("#th"),palette=$("#thBtn"),language=$("#ul"),status=$("#svc"),shield=$("#shB"),ai=$("#aiT");
    if(language){const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.innerHTML="<span class='research-row-label'>Language</span>";wrap.append(language);controls.append(wrap);}
    if(status){const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.innerHTML="<span class='research-row-label'>Search services</span>";wrap.append(status);controls.append(wrap);}
    if(ai){const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.append(ai);controls.append(wrap);}
    if(shield){const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.append(shield);controls.append(wrap);}
    if(theme||palette){const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.innerHTML="<span class='research-row-label'>Theme Studio</span>";if(theme)wrap.append(theme);if(palette)wrap.append(palette);controls.append(wrap);}
    const saved=$$("[data-act='saved']"),history=$$("[data-act='history']");
    [[saved,"saved"],[history,"history"]].forEach(([items,label])=>{
      const button=items.shift();if(!button)return;
      button.classList.add("research-action");button.setAttribute("type","button");controls.append(button);
      items.forEach(extra=>extra.remove());
    });
    const shieldToggle=$("#research-safe-toggle");if(shieldToggle){shieldToggle.checked=typeof SEC==="undefined"?true:!!SEC.on;shieldToggle.onchange=()=>setShield(shieldToggle.checked);}
    const aiToggle=$("#research-ai-toggle");if(aiToggle){aiToggle.checked=typeof AIon==="undefined"?true:!!AIon;aiToggle.onchange=()=>{
      const enabled=aiToggle.checked;put(KEY_AI,enabled?"ai":"web");
      if(typeof AIon!=="undefined")AIon=enabled;
      if(ai){ai.setAttribute("aria-pressed",String(enabled));ai.querySelector("i")?.classList.toggle("on",enabled);}
      const searchMode=$("#research-search-mode");if(searchMode)searchMode.value=enabled?"ai":"web";
    };}
    if(ai){const on=ai.querySelector("i")?.classList.contains("on")??true;if(aiToggle)aiToggle.checked=on;}
  }
  function render(){
    removeFreeResources();
    const topRows=$$(".top>.row");const headerRow=topRows[topRows.length-1];if(!headerRow)return;
    let tools=$(".research-head-tools");if(!tools){tools=document.createElement("div");tools.className="research-head-tools";headerRow.append(tools);}
    const signed=!!user,display=profileName(user),accounts=recent();
    const accountOptions=accounts.map(item=>`<button class="research-recent-chip" type="button" data-research-account="${esc(item.email)}" title="Choose ${esc(item.email)}">${esc(item.email)}</button>`).join("");
    const accountPanel=`<div class="research-account-popover" id="research-account-popover" role="dialog" aria-label="Google account" hidden>
      ${signed?`<div class="research-account-summary">${avatar(user)}<div><div class="research-account-name">${esc(display)}</div><div class="research-account-email">${esc(user.email)}</div></div></div>
        <button class="research-menu-action" type="button" data-research-edit-name>Edit display name</button><div class="research-name-editor" hidden><input id="research-name-input" aria-label="Display name" value="${esc(display)}" maxlength="60"><button type="button" data-research-save-name>Save</button></div>
        <button class="research-menu-action" type="button" data-research-switch>＋&nbsp; Choose another Google/Gmail account</button><button class="research-menu-action" type="button" data-research-signout>↪&nbsp; Sign out</button>`:
        `<h3>Sign in</h3><p class="research-muted">Continue with a Google or Gmail account.</p><div class="research-name-editor"><input id="research-login-hint" type="email" autocomplete="email" aria-label="Optional Gmail address" placeholder="Gmail address (optional)"></div><button class="research-menu-action" type="button" data-research-signin>${googleMark()}&nbsp; Continue with Google</button>`}
      ${accounts.length?`<div class="research-muted">Recent Gmail / Google accounts</div><div class="research-recent">${accountOptions}</div>`:""}
      <a class="research-google-hint" href="https://accounts.google.com/" target="_blank" rel="noopener noreferrer">${signed?"Manage Google Account":"Use a Gmail or Google account"} ↗</a>${notice?`<div class="research-notice" role="status">${esc(notice)}</div>`:""}
    </div>`;
    const settingsPanel=`<div class="research-settings-popover" id="research-settings-popover" role="dialog" aria-label="RESearch Settings" hidden>
      <h3 class="research-panel-title">Settings</h3>
      <section class="research-section"><div class="research-section-title">Appearance</div>
        ${[["device","☼","Device theme"],["light","☀","Light theme"],["dark","☾","Dark theme"]].map(([value,icon,label])=>`<label class="research-row research-theme-choice"><input type="radio" name="research-theme" value="${value}" ${mode()===value?"checked":""}><span>${icon}&nbsp; ${label}</span></label>`).join("")}
      </section><div class="research-divider" role="separator"></div>
      <section class="research-section"><div class="research-section-title">Search &amp; Safety</div>
        <label class="research-row"><span>Search mode</span><select id="research-search-mode"><option value="auto">Auto</option><option value="web">Web</option><option value="ai">Web / AI</option></select></label>
        <label class="research-row research-toggle"><span class="research-row-label">AI Deep Search<span class="research-row-sub">Synthesized answers &amp; deeper context</span></span><input id="research-ai-toggle" type="checkbox" role="switch"></label>
        <label class="research-row research-toggle"><span class="research-row-label">Safe Shield<span class="research-row-sub">Warn on unsafe or suspicious links</span></span><input id="research-safe-toggle" type="checkbox" role="switch" checked></label>
        <div id="research-settings-controls"></div>
      </section><div class="research-divider" role="separator"></div>
      <section class="research-section"><div class="research-section-title">Activity</div></section>
    </div>`;
    tools.innerHTML=`<button class="research-account-btn" id="research-account-button" type="button" aria-haspopup="dialog" aria-expanded="false" aria-label="${signed?`Google account: ${esc(display)}`:"Sign in with Google or Gmail"}">${signed?`${avatar(user)}<span class="research-account-label">${esc(display)}</span>`:`${googleMark()}<span class="research-account-label">Sign in</span>`}</button>
      <button class="research-settings-btn" id="research-settings-button" type="button" title="Settings" aria-label="Settings" aria-haspopup="dialog" aria-expanded="false">⚙</button>${accountPanel}${settingsPanel}`;
    const accountButton=$("#research-account-button",tools),settingsButton=$("#research-settings-button",tools);
    accountButton.onclick=e=>{e.stopPropagation();openMenu("account",accountButton)};
    settingsButton.onclick=e=>{e.stopPropagation();openMenu("settings",settingsButton)};
    const accountPopover=$("#research-account-popover",tools);
    $("[data-research-signin]",tools)?.addEventListener("click",()=>signIn(false,$("#research-login-hint",tools)?.value.trim()||""));
    $("[data-research-switch]",tools)?.addEventListener("click",()=>signIn(true));
    $("[data-research-signout]",tools)?.addEventListener("click",signOut);
    $$('[data-research-account]',tools).forEach(button=>button.onclick=()=>signIn(true,button.dataset.researchAccount));
    $("[data-research-edit-name]",tools)?.addEventListener("click",()=>{$(".research-name-editor",accountPopover).hidden=false;$("#research-name-input",tools)?.focus()});
    $("[data-research-save-name]",tools)?.addEventListener("click",()=>{
      const value=$("#research-name-input",tools)?.value.trim();if(!value||!user?.email)return;
      put(`research-profile-name:${user.email.toLowerCase()}`,value);notice="";render();const next=$("#research-account-button");openMenu("account",next);
    });
    $$('input[name="research-theme"]',tools).forEach(radio=>radio.onchange=()=>{if(radio.checked)setTheme(radio.value)});
    setupModeSelect();collectControls($("#research-settings-popover",tools));
  }
  function setNotice(text){notice=text;render();const button=$("#research-account-button");if(button)openMenu("account",button);}
  function applyThemePreference(){
    const selected=mode(),isDark=selected==="dark"||(selected==="device"&&window.matchMedia?.("(prefers-color-scheme: dark)").matches),id=isDark?"dark":"light";
    put("th",id);const select=$("#th");if(select){select.value=id;select.dispatchEvent(new Event("change",{bubbles:true}));}else document.documentElement.dataset.theme=id;
    const meta=$("#tc-meta");if(meta)meta.content=isDark?"#14161c":"#4f46e5";
    $$('input[name="research-theme"]').forEach(radio=>radio.checked=radio.value===selected);
  }
  function setTheme(value){if(!["device","light","dark"].includes(value))return;try{localStorage.setItem(KEY_MODE,value)}catch(_){}applyThemePreference();closeMenus();}
  function setShield(enabled){try{if(typeof SEC!=="undefined"){SEC.on=enabled;put("sec_cfg",SEC);}if(typeof updateShieldUI==="function")updateShieldUI();}catch(_){} }
  const media=window.matchMedia?.("(prefers-color-scheme: dark)");
  const themeChange=()=>{if(mode()==="device")applyThemePreference()};media?.addEventListener?.("change",themeChange);media?.addListener?.(themeChange);
  function setupModeSelect(){
    const select=$("#research-search-mode");if(!select)return;select.value=get(KEY_AI,"auto");
    select.onchange=()=>{put(KEY_AI,select.value);const enabled=select.value!=="web";try{if(typeof AIon!=="undefined")AIon=enabled}catch(_){}const original=$("#aiT");original?.setAttribute("aria-pressed",String(enabled));original?.querySelector("i")?.classList.toggle("on",enabled);const checkbox=$("#research-ai-toggle");if(checkbox)checkbox.checked=enabled;};
    const ai=$("#research-ai-toggle");if(ai)ai.onchange=()=>{const enabled=ai.checked;put(KEY_AI,enabled?"ai":"web");try{if(typeof AIon!=="undefined")AIon=enabled}catch(_){}const original=$("#aiT");original?.setAttribute("aria-pressed",String(enabled));original?.querySelector("i")?.classList.toggle("on",enabled);select.value=enabled?"ai":"web";};
    const shield=$("#research-safe-toggle");if(shield){shield.checked=typeof SEC==="undefined"?true:!!SEC.on;shield.onchange=()=>setShield(shield.checked);}
  }
  function collectControls(panel){
    const controls=$("#research-settings-controls",panel);if(!controls)return;
    const move=(selector,label)=>{const node=$(selector);if(!node)return;const wrap=document.createElement("div");wrap.className="research-settings-control";wrap.innerHTML=`<span class="research-row-label">${esc(label)}</span>`;wrap.append(node);controls.append(wrap)};
    move("#ul","Language");move("#svc","Search services");move("#aiT","AI toggle");move("#shB","Safe Shield controls");move("#th","Theme presets");move("#thBtn","Theme Studio");
    [["saved","Saved"],["history","History"]].forEach(([action])=>{
      const nodes=$$(`[data-act='${action}']`);if(!nodes.length)return;
      const button=nodes.shift();button.classList.add("research-action");button.type="button";controls.append(button);nodes.forEach(node=>node.remove());
    });
  }
  async function signIn(switchAccount=false,email=""){
    notice="";backend=resolveBackend();if(!backend){setNotice("Google sign-in is not configured. Configure Supabase or Firebase Google auth to enable it.");return;}
    try{
      if(backend.kind==="supabase"){
        const result=await backend.client.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.href,queryParams:{prompt:"select_account",...(email?{login_hint:email}:{})}}});if(result?.error)throw result.error;
      }else{
        let provider=backend.provider;if(!provider&&window.firebase?.auth?.GoogleAuthProvider)provider=new window.firebase.auth.GoogleAuthProvider();
        if(!provider){setNotice("Firebase was found, but GoogleAuthProvider is not configured.");return;}
        provider.setCustomParameters?.({prompt:"select_account",...(email?{login_hint:email}:{})});const result=await backend.client.signInWithPopup(provider);user=accountData(result?.user);if(user)remember(user);render();
      }
    }catch(error){setNotice(error?.message||"Google sign-in could not be completed. Please try again.");}
  }
  async function signOut(){backend=resolveBackend();try{if(backend)await(backend.kind==="supabase"?backend.client.auth.signOut():backend.client.signOut());user=null;notice="";closeMenus();render();}catch(error){setNotice(error?.message||"Sign-out could not be completed. Please try again.");}}
  function connectAuth(){
    backend=resolveBackend();if(!backend)return;
    try{
      if(backend.kind==="supabase"){
        backend.client.auth.getSession?.().then(result=>{user=accountData(result?.data?.session?.user);if(user)remember(user);render()}).catch(()=>{});
        backend.client.auth.onAuthStateChange?.((_event,session)=>{user=accountData(session?.user);if(user)remember(user);render()});
      }else{
        const current=backend.client.currentUser;if(current){user=accountData(current);remember(user);render();}
        backend.client.onAuthStateChanged?.(value=>{user=accountData(value);if(user)remember(user);render()},()=>{});
      }
    }catch(_){}
  }
  function boot(){if(initialized)return;initialized=true;removeFreeResources();render();connectAuth();if(localStorage.getItem(KEY_MODE))applyThemePreference();}
  document.addEventListener("click",event=>{if(!event.target.closest(".research-head-tools"))closeMenus()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenus()});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
