/* ============ CONFIG ============ */
const AI_WORKER_URL = "PASTE_WORKER_URL_HERE"; // POST {query,targetLang} -> {answer} (Cloudflare Worker with Gemini/Claude)
const GOOGLE_CX_ID = "74cfd5fe20a2245ec";                       // Optional: Google Programmable Search ID (max 50 sites)
const GOOGLE_SHEET_ID = "";                   // Google Sheet ID (from its URL). Share it: "Anyone with the link → Viewer". Tabs: Market, Gov, News, Notice
const YOUTUBE_API_KEY = "";                   // Optional: Google Cloud YouTube Data API v3 key for in-page YouTube results
const GA_MEASUREMENT_ID = "";                 // Optional: Google Analytics 4 ID (e.g. G-XXXXXXXXXX)
const ADS_ENABLED = false;                    // set true after AdSense approval and paste your ad code in the .ad boxes
const SITE_EMAIL = "hello@your-domain.lk";    // shown in Contact Us
const AFF = { daraz:"https://www.daraz.lk/", ali:"https://www.aliexpress.com/", booking:"https://www.booking.com/country/lk.html" }; // append your affiliate params
const MARKET = { gold22:"—", gold24:"—", petrol92:"Rs 399 / L", petrol95:"Rs 475 / L", diesel:"Rs 382 / L", superdiesel:"Rs 478 / L", kerosene:"Rs 285 / L" }; // fallback values; the Google Sheet (Market tab) overrides them automatically
/* ================================== */
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},SV=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const LANGS=[["auto","Auto"],["si","සිංහල","si-LK"],["ta","தமிழ்","ta-IN"],["en","English","en-US"],["ko","한국어","ko-KR"],["hi","हिन्दी","hi-IN"],["ar","العربية","ar-SA"],["ja","日本語","ja-JP"],["fr","Français","fr-FR"],["de","Deutsch","de-DE"],["es","Español","es-ES"],["zh","中文","zh-CN"]];
const TR={
  en:{ph:"Search the world in any language",s:"RESearch",l:"I'm Feeling Lucky",ai:"AI Deep Search",no:"No instant answer found. Try the web links below.",disc:"↓ Discover News & Live Market"},
  si:{ph:"ඕනෑම භාෂාවකින් සොයන්න",s:"RESearch",l:"වාසනාවන්ත සෙවුම",ai:"AI ගැඹුරු සෙවුම",no:"ක්ෂණික පිළිතුරක් නොමැත.",disc:"↓ ප්‍රවෘත්ති සහ වෙළඳපල බලන්න"},
  ta:{ph:"எந்த மொழியிலும் தேடுங்கள்",s:"RESearch",l:"அதிர்ஷ்டம்",ai:"AI ஆழ்ந்த தேடல்",no:"உடனடி பதில் இல்லை.",disc:"↓ செய்திகள் & சந்தை"},
  ko:{ph:"전 세계를 모든 언어로 검색하세요",s:"RESearch",l:"운 좋은 느낌",ai:"AI 딥 서치",no:"즉각적인 답변이 없습니다.",disc:"↓ 뉴스 & 실시간 정보"},
  hi:{ph:"किसी भी भाषा में खोजें",s:"RESearch",l:"मेरा भाग्य",ai:"AI डीप सर्च",no:"कोई उत्तर नहीं मिला।",disc:"↓ समाचार और बाज़ार"}
};
let UL=LS("ul","auto"),AIon=true,Q="",TAB="all";
const uiLang=()=>UL==="auto"?(TR[(navigator.language||"en").slice(0,2)]?(navigator.language||"en").slice(0,2):"en"):UL;
const t=k=>(TR[uiLang()]||TR.en)[k]||TR.en[k];
const detect=q=>/[\u0D80-\u0DFF]/.test(q)?"si":/[\u0B80-\u0BFF]/.test(q)?"ta":/[\u0900-\u097F]/.test(q)?"hi":/[\u0600-\u06FF]/.test(q)?"ar":/[\u3040-\u30FF]/.test(q)?"ja":/[\uAC00-\uD7AF]/.test(q)?"ko":/[\u4E00-\u9FFF]/.test(q)?"zh":"en";
const vl=c=>(LANGS.find(l=>l[0]==c)||[])[2]||"en-US";
const gj=async u=>(await fetch(u)).json();

/* ---------- 🛡️ Safe Shield (Spam, Phishing, Malware & Tracker Guard) ---------- */
let SEC=LS("sec_cfg",{on:true,strict:false,safeSearch:true,stripTrack:true});
let SEC_STAT=LS("sec_stat",{stripped:0,blocked:0,scanned:0});
const BAD_EXT=/\.(apk|xapk|exe|msi|bat|cmd|scr|vbs|vbe|ps1|dmg|pkg|iso|jar|reg|pif)(\?|#|$)/i;
const BAD_TLD=/\.(tk|ml|ga|cf|gq|zip|mov|buzz|click|loan|work|top|xyz|icu|cam)$/i;
const SHORTENERS=new Set(["bit.ly","tinyurl.com","t.co","cutt.ly","rb.gy","is.gd","goo.gl","ow.ly","shorturl.at","tiny.cc"]);
const PHISH_PATTERNS=/(free[-_]?reload|win[-_]?iphone|prize[-_]?claim|daraz[-_]?(gift|prize)|whatsapp[-_]?gold|boc[-_]?(verify|update)|sampath[-_]?(verify|login)|commercialbank[-_]?update|paypa1|g00gle|faceb00k|micros0ft|verify[-_]?kyc|account[-_]?suspend)/i;
const TRACK_PARAMS=/^(utm_.*|fbclid|gclid|yclid|dclid|mc_cid|mc_eid|igshid|ref_src|_hsenc|_hsmi|spm|si|feature)$/i;

function cleanUrl(raw){
  try{
    const u=new URL(raw);
    let removed=0;
    if(SEC.stripTrack){
      for(const k of [...u.searchParams.keys()]){
        if(TRACK_PARAMS.test(k)){u.searchParams.delete(k);removed++;}
      }
      if(removed>0){SEC_STAT.stripped+=removed;SV("sec_stat",SEC_STAT);}
    }
    return{url:u.toString(),removed};
  }catch(e){return{url:raw,removed:0};}
}

function analyzeUrl(raw){
  const reasons=[];let score=0;let host="",proto="";
  const trimmed=String(raw||"").trim();
  if(!trimmed)return{level:"caution",score:50,reasons:["Empty URL"],cleaned:trimmed};
  let u;
  try{u=new URL(/^https?:\/\//i.test(trimmed)?trimmed:"https://"+trimmed);}
  catch(e){return{level:"danger",score:90,reasons:["Malformed or deceptive URL syntax"],cleaned:trimmed};}

  host=u.hostname.toLowerCase();proto=u.protocol;
  if(u.username||u.password||trimmed.includes("@")){score+=55;reasons.push("Contains '@' credential spoofing trick (may hide real domain)");}
  if(proto==="http:"){score+=30;reasons.push("Unencrypted HTTP connection (not HTTPS)");}
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||host.startsWith("[")){score+=50;reasons.push("Uses raw IP address instead of verified domain name");}
  if(host.includes("xn--")){score+=45;reasons.push("Punycode/homograph domain detected (possible lookalike scam)");}
  if(BAD_EXT.test(u.pathname+u.search)){score+=65;reasons.push("Direct executable/installer file (.apk / .exe / script) — high phone virus risk!");}
  if(BAD_TLD.test(host)){score+=25;reasons.push("High-risk or spam-prone domain extension ("+host.split(".").pop()+")");}
  if(host.split(".").length>=5){score+=20;reasons.push("Excessive subdomains (often used in phishing)");}
  if(PHISH_PATTERNS.test(u.href)){score+=65;reasons.push("Matches common phishing / fake prize / bank scam pattern");}
  if(SHORTENERS.has(host)){score+=25;reasons.push("Shortened link hides real destination domain");}

  const c=cleanUrl(u.toString());
  SEC_STAT.scanned++;SV("sec_stat",SEC_STAT);
  const level=score>=50?"danger":score>=25?"caution":"safe";
  return{level,score,reasons,cleaned:c.url,removed:c.removed,host,proto};
}

function updateShieldUI(){
  const d=$("#shD"),tEl=$("#shT");
  if(d)d.classList.toggle("off",!SEC.on);
  if(tEl)tEl.textContent=SEC.on?"Safe Shield":"Shield Off";
}

function isSpamQuery(q){
  return /\b(crack keygen|free mod apk|hacked apk|whatsapp gold|free reload generator|xx+ porn)\b/i.test(q);
}

// Global Safe Outbound Link Interceptor
document.addEventListener("click",e=>{
  const a=e.target.closest("a[href]");
  if(!a||!SEC.on)return;
  const href=a.getAttribute("href");
  if(!href||href.startsWith("#")||href.startsWith("tel:")||href.startsWith("mailto:")||href.startsWith("javascript:"))return;
  if(a.dataset.bypass==="1"){delete a.dataset.bypass;return;}
  let targetUrl;
  try{targetUrl=new URL(href,location.href);}catch(err){return;}
  if(targetUrl.origin===location.origin)return;

  const rep=analyzeUrl(targetUrl.href);
  if(rep.removed>0)a.href=rep.cleaned;
  if(rep.level==="danger"||(SEC.strict&&rep.level==="caution")){
    e.preventDefault();
    SEC_STAT.blocked++;SV("sec_stat",SEC_STAT);
    openM("🛡️ Safe Shield Blocked Risky Link",`
      <div class="card" style="border-color:var(--bad)">
        <span class="sec-badge ${rep.level==="danger"?"sec-danger":"sec-caution"}">${rep.level==="danger"?"⚠️ HIGH RISK DETECTED":"⚠️ CAUTION"}</span>
        <p style="word-break:break-all;font-size:13px;margin:10px 0"><b>Destination:</b> ${esc(rep.cleaned)}</p>
        <ul style="padding-left:18px;margin:8px 0;font-size:13px">${rep.reasons.map(r=>`<li>${esc(r)}</li>`).join("")}</ul>
      </div>
      <p class="mu">Safe Shield paused this link to protect your phone from spam, phishing, or malicious downloads.</p>
      <div class="row" style="justify-content:flex-end;margin-top:12px">
        <button class="btn pri" onclick="closeM()">Go Back Safely</button>
        <button class="btn" id="sec-go">Open Anyway</button>
      </div>
    `,()=>{
      $("#sec-go").onclick=()=>{closeM();window.open(rep.cleaned,"_blank","noopener,noreferrer");};
    });
  }
});

function shieldApp(prefillUrl=""){
  const badge=SEC.on?'<span class="sec-badge sec-safe">🛡️ ACTIVE</span>':'<span class="sec-badge sec-danger">⚠️ PAUSED</span>';
  openM("🛡️ Safe Shield — Spam & Virus Guard",`
    <div class="row" style="justify-content:space-between;margin-bottom:8px">
      <div>${badge} <span class="mu">Web & Link Protection</span></div>
      <button class="ctl" id="sc-tog">${SEC.on?"Disable":"Enable"}</button>
    </div>
    <div class="sec-stat">
      <div><b id="st-str">${SEC_STAT.stripped}</b><span class="mu">Trackers Stripped</span></div>
      <div><b id="st-blk">${SEC_STAT.blocked}</b><span class="mu">Threats Blocked</span></div>
      <div><b id="st-scn">${SEC_STAT.scanned}</b><span class="mu">Links Scanned</span></div>
    </div>
    <div class="card" style="padding:12px">
      <h3 style="font-size:15px;margin-bottom:6px">🔎 Scan Suspicious Link / SMS URL</h3>
      <div class="row">
        <input class="fi" id="sc-url" style="margin:0" placeholder="Paste any link (e.g. from WhatsApp / SMS)…" value="${esc(prefillUrl)}">
        <button class="btn pri" id="sc-run">Scan</button>
      </div>
      <div id="sc-res" style="margin-top:10px"></div>
    </div>
    <div class="ls"><span><b>Strip Tracking Codes</b> (utm, fbclid, gclid)</span><input type="checkbox" id="ck-tr" ${SEC.stripTrack?"checked":""}></div>
    <div class="ls"><span><b>Strict Guard</b> (warn on URL shorteners & HTTP)</span><input type="checkbox" id="ck-st" ${SEC.strict?"checked":""}></div>
    <div class="ls"><span><b>SafeSearch Filter</b> (block spam/adult flags)</span><input type="checkbox" id="ck-ss" ${SEC.safeSearch?"checked":""}></div>
    <p class="mu" style="font-size:12px;margin-top:10px">Note: Protects links, downloads (.apk/.exe warnings), phishing patterns, and trackers inside RESearch. Always keep your phone OS updated too.</p>
  `,()=>{
    const runScan=()=>{
      const val=$("#sc-url").value.trim();if(!val)return;
      const r=analyzeUrl(val);
      $("#st-scn").textContent=SEC_STAT.scanned;$("#st-str").textContent=SEC_STAT.stripped;
      const cls=r.level==="safe"?"sec-safe":r.level==="caution"?"sec-caution":"sec-danger";
      const lbl=r.level==="safe"?"✅ LOOKS SAFE":r.level==="caution"?"⚠️ PROCEED WITH CAUTION":"🚨 HIGH RISK / DANGEROUS";
      $("#sc-res").innerHTML=`
        <span class="sec-badge ${cls}">${lbl}</span>
        ${r.reasons.length?`<ul style="padding-left:18px;margin:8px 0;font-size:13px">${r.reasons.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:'<p class="mu" style="margin:8px 0">No phishing, malicious file extension, or spam domain signatures found.</p>'}
        <div class="mu" style="font-size:12px;word-break:break-all"><b>Clean URL:</b> ${esc(r.cleaned)}</div>
      `;
    };
    $("#sc-run").onclick=runScan;
    $("#sc-url").onkeydown=e=>{if(e.key==="Enter")runScan()};
    if(prefillUrl)runScan();
    $("#sc-tog").onclick=()=>{SEC.on=!SEC.on;SV("sec_cfg",SEC);updateShieldUI();shieldApp($("#sc-url").value);};
    $("#ck-tr").onchange=e=>{SEC.stripTrack=e.target.checked;SV("sec_cfg",SEC);};
    $("#ck-st").onchange=e=>{SEC.strict=e.target.checked;SV("sec_cfg",SEC);};
    $("#ck-ss").onchange=e=>{SEC.safeSearch=e.target.checked;SV("sec_cfg",SEC);};
  });
}
$("#shB").onclick=()=>shieldApp();
updateShieldUI();

/* ---------- 🎨 Themes (Built-in World Themes + BTS + Custom Theme Studio) ---------- */
const BUILTIN_THEMES=[
  {id:"light",name:"☀ Google Light",bg:"#ffffff",fg:"#1f2430",ac:"#4f46e5",ac2:"#06b6d4"},
  {id:"dark",name:"☾ Midnight Dark",bg:"#14161c",fg:"#e8eaf0",ac:"#8ab4f8",ac2:"#4f46e5"},
  {id:"amoled",name:"🖤 AMOLED Black",bg:"#000000",fg:"#f1f5f9",ac:"#6366f1",ac2:"#22d3ee"},
  {id:"cyber",name:"⚡ Cyber-Glass",bg:"#070614",fg:"#e6f7ff",ac:"#ff2bd6",ac2:"#00f0ff"},
  {id:"bts",name:"💜 BTS Borahae",bg:"#120624",fg:"#f5ecff",ac:"#a855f7",ac2:"#ec4899"},
  {id:"sakura",name:"🌸 Sakura Tokyo",bg:"#fff5f7",fg:"#3b1624",ac:"#e11d48",ac2:"#fb7185"},
  {id:"aurora",name:"🌌 Aurora Borealis",bg:"#05131a",fg:"#e6fff7",ac:"#10b981",ac2:"#06b6d4"},
  {id:"tropical",name:"🌴 Ceylon Gold",bg:"#061b1e",fg:"#f4fbf7",ac:"#f59e0b",ac2:"#14b8a6"},
  {id:"rawana",name:"👑 Rawana Royal",bg:"#130709",fg:"#fef3c7",ac:"#f59e0b",ac2:"#dc2626"},
  {id:"rama",name:"🏹 Sri Rama",bg:"#0b162c",fg:"#fff7ed",ac:"#f97316",ac2:"#facc15"},
  {id:"shiva",name:"🔱 Mahadev Shiva",bg:"#060b18",fg:"#eef6ff",ac:"#38bdf8",ac2:"#a78bfa"},
  {id:"vishnu",name:"🪷 Sri Vishnu",bg:"#0a1128",fg:"#fef9c3",ac:"#eab308",ac2:"#3b82f6"},
  {id:"buddha",name:"☸️ Lord Buddha",bg:"#161004",fg:"#fffbeb",ac:"#fbbf24",ac2:"#f97316",featured:true},
  {id:"jesus",name:"✝️ Jesus Grace",bg:"#0c1930",fg:"#f8fafc",ac:"#fde047",ac2:"#60a5fa"}
];
let CUSTOM_THEMES=LS("cthemes",[]);

function populateThemes(){
  const sel=$("#th");if(!sel)return;
  const cur=LS("th","light");
  sel.innerHTML=BUILTIN_THEMES.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("")
    +(CUSTOM_THEMES.length?`<optgroup label="My Custom Themes">`+CUSTOM_THEMES.map(x=>`<option value="${esc(x.id)}">🎨 ${esc(x.name)}</option>`).join("")+`</optgroup>`:"")
    +`<option value="__add__">➕ Create Your Own Theme…</option>`;
  sel.value=[...BUILTIN_THEMES,...CUSTOM_THEMES].some(x=>x.id===cur)?cur:"light";
}

function applyTheme(id){
  const root=document.documentElement;
  const wall=$("#bg-wall");
  ["--bg","--fg","--mu","--card","--bd","--ac","--ac2","--wdim","--wblur"].forEach(p=>root.style.removeProperty(p));
  wall.style.display="none";wall.style.backgroundImage="";

  const ct=CUSTOM_THEMES.find(x=>x.id===id);
  if(ct){
    root.dataset.theme="custom";
    root.style.setProperty("--bg",ct.bg);
    root.style.setProperty("--fg",ct.fg);
    root.style.setProperty("--mu",ct.mu||ct.fg+"aa");
    root.style.setProperty("--card",ct.card);
    root.style.setProperty("--bd",ct.bd||"rgba(128,128,128,.28)");
    root.style.setProperty("--ac",ct.ac);
    root.style.setProperty("--ac2",ct.ac2||ct.ac);
    if(ct.wall){
      wall.style.backgroundImage=`url("${ct.wall.replace(/"/g,"%22")}")`;
      wall.style.display="block";
      root.style.setProperty("--wdim",ct.dim??0.38);
      root.style.setProperty("--wblur",(ct.blur??0)+"px");
    }
    $("#tc-meta")?.setAttribute("content",ct.ac||ct.bg);
  }else{
    const bt=BUILTIN_THEMES.find(x=>x.id===id)||BUILTIN_THEMES[0];
    root.dataset.theme=bt.id;
    $("#tc-meta")?.setAttribute("content",bt.id==="light"?"#4f46e5":bt.bg);
  }
  SV("th",id);
  populateThemes();
}

function themeApp(){
  const renderSwatches=()=>{
    const cur=LS("th","light");
    const swHTML=BUILTIN_THEMES.map(x=>`
      <div class="swatch ${cur===x.id?"on":""} ${x.featured?"featured":""}" data-tid="${x.id}" style="background:${x.bg};color:${x.fg}">
        <div class="swatch-bar" style="background:${x.id==="buddha"?"linear-gradient(90deg,#2563eb,#eab308,#dc2626,#ffffff,#f97316)":"linear-gradient(90deg,"+x.ac+","+x.ac2+")"}"></div>
        ${esc(x.name)}
      </div>`).join("");
    const custHTML=CUSTOM_THEMES.filter(x=>x.id!=="__preview__").map(x=>`
      <div class="swatch ${cur===x.id?"on":""}" data-tid="${esc(x.id)}" style="background:${esc(x.bg)};color:${esc(x.fg)}">
        <div class="swatch-bar" style="background:linear-gradient(90deg,${esc(x.ac)},${esc(x.ac2||x.ac)})"></div>
        🎨 ${esc(x.name)}
        <button data-tdel="${esc(x.id)}" title="Delete" style="position:absolute;right:4px;top:4px;font-size:11px">🗑</button>
      </div>`).join("");
    const el=$("#th-sw");if(el)el.innerHTML=swHTML+custHTML;
  };

  openM("🎨 Theme Studio — World & Custom Themes",`
    <div class="swatches" id="th-sw"></div>
    <div class="card" style="margin-bottom:0;padding:12px">
      <h3 style="margin:0 0 6px;font-size:15px">➕ Create Your Own Theme</h3>
      <input class="fi" id="ct-name" style="margin:2px 0 6px;padding:8px" placeholder="Theme name (e.g. My Ocean, Army Pink…)" maxlength="28">
      <div class="cpick-grid">
        <div class="cpick-item"><span>Bg</span><input type="color" id="ct-bg" value="#082f49"></div>
        <div class="cpick-item"><span>Text</span><input type="color" id="ct-fg" value="#f0f9ff"></div>
        <div class="cpick-item"><span>Accent 1</span><input type="color" id="ct-ac" value="#0ea5e9"></div>
        <div class="cpick-item"><span>Accent 2</span><input type="color" id="ct-ac2" value="#22d3ee"></div>
      </div>
      <div class="row" style="gap:6px;margin:4px 0">
        <input type="file" id="ct-file" accept="image/*" class="fi" style="flex:1;min-width:160px;padding:6px;margin:0;font-size:12px" title="Upload wallpaper">
        <input class="fi" id="ct-wall" style="flex:1;min-width:160px;padding:7px;margin:0;font-size:12px" placeholder="Wallpaper URL (optional)">
      </div>
      <div class="row" style="justify-content:space-between;margin:6px 0 8px">
        <label class="mu" style="font-size:12px">Dim: <input type="range" id="ct-dim" min="0" max="0.85" step="0.05" value="0.4"></label>
        <label class="mu" style="font-size:12px">Blur: <input type="range" id="ct-blur" min="0" max="14" step="1" value="2"></label>
      </div>
      <div class="row" style="justify-content:flex-end">
        <button class="btn" id="ct-prev" style="padding:8px 14px">👁 Preview</button>
        <button class="btn pri" id="ct-save" style="padding:8px 16px">💾 Save & Apply</button>
      </div>
    </div>
  `,()=>{
    renderSwatches();
    let uploadedWall="";
    $("#th-sw").onclick=e=>{
      const del=e.target.closest("[data-tdel]");
      if(del){
        e.stopPropagation();
        CUSTOM_THEMES=CUSTOM_THEMES.filter(x=>x.id!==del.dataset.tdel);
        SV("cthemes",CUSTOM_THEMES);
        if(LS("th","light")===del.dataset.tdel)applyTheme("light");else populateThemes();
        renderSwatches();return;
      }
      const sw=e.target.closest("[data-tid]");
      if(sw){applyTheme(sw.dataset.tid);renderSwatches();}
    };
    $("#ct-file").onchange=e=>{
      const f=e.target.files[0];if(!f)return;
      const img=new Image(),fr=new FileReader();
      fr.onload=ev=>{
        img.onload=()=>{
          const max=1280,sc=Math.min(1,max/Math.max(img.width,img.height));
          const cv=document.createElement("canvas");cv.width=Math.round(img.width*sc);cv.height=Math.round(img.height*sc);
          cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
          uploadedWall=cv.toDataURL("image/jpeg",0.78);
          $("#ct-wall").value="(Uploaded photo ready ✓)";
        };
        img.src=ev.target.result;
      };
      fr.readAsDataURL(f);
    };
    const buildObj=(id)=>{
      const wVal=$("#ct-wall").value.trim();
      const wall=uploadedWall||(wVal.startsWith("http")||wVal.startsWith("data:")?wVal:"");
      return{
        id,name:$("#ct-name").value.trim()||"Custom Theme",
        bg:$("#ct-bg").value,fg:$("#ct-fg").value,
        card:wall?"rgba(15,20,30,0.68)":$("#ct-bg").value+"e6",
        bd:"rgba(168,85,247,0.3)",
        ac:$("#ct-ac").value,ac2:$("#ct-ac2").value,
        wall,dim:+$("#ct-dim").value,blur:+$("#ct-blur").value
      };
    };
    $("#ct-prev").onclick=()=>{
      const tmp=buildObj("__preview__");
      CUSTOM_THEMES=[...CUSTOM_THEMES.filter(x=>x.id!=="__preview__"),tmp];
      applyTheme("__preview__");
    };
    $("#ct-save").onclick=()=>{
      CUSTOM_THEMES=CUSTOM_THEMES.filter(x=>x.id!=="__preview__");
      const obj=buildObj("custom_"+Date.now());
      CUSTOM_THEMES.push(obj);
      SV("cthemes",CUSTOM_THEMES);
      applyTheme(obj.id);
      closeM();
    };
  });
}

/* ---------- UI init ---------- */
if(typeof GA_MEASUREMENT_ID==="string"&&GA_MEASUREMENT_ID.trim()){
  const gas=document.createElement("script");gas.async=true;gas.src="https://www.googletagmanager.com/gtag/js?id="+GA_MEASUREMENT_ID.trim();document.head.appendChild(gas);
  window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config",GA_MEASUREMENT_ID.trim());
}
if(!ADS_ENABLED){document.querySelectorAll(".ad").forEach(e=>e.style.display="none");$("#stk")?.remove()}
$("#yr").textContent=new Date().getFullYear();
$("#dots").innerHTML=[3,12,21].flatMap(y=>[3,12,21].map(x=>`<circle cx="${x}" cy="${y}" r="2.2"/>`)).join("");
$("#ul").innerHTML=LANGS.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join("");$("#ul").value=UL;
function applyL(){$("#q").placeholder=t("ph");$("#go").textContent=t("s");$("#lucky").textContent=t("l");$("#aiL").textContent=t("ai");if($("#discBtn"))$("#discBtn").textContent=t("disc");document.documentElement.dir=UL=="ar"?"rtl":"ltr"}
$("#ul").onchange=e=>{UL=e.target.value;SV("ul",UL);applyL();if(Q){drawTabs();render();}};applyL();
applyTheme(LS("th","light"));
$("#th").onchange=e=>{if(e.target.value==="__add__"){populateThemes();themeApp();}else applyTheme(e.target.value);};
$("#thBtn").onclick=themeApp;
$("#aiT").onclick=function(){AIon=!AIon;this.setAttribute("aria-pressed",AIon);this.querySelector("i").classList.toggle("on",AIon)};
function openM(title,html,init){$("#mt").textContent=title;$("#mbd").innerHTML=html;$("#ov").style.display="grid";init&&init()}
function closeM(){$("#ov").style.display="none";$("#mbd").innerHTML="";speechSynthesis.cancel()}
$("#ov").onclick=e=>{if(e.target.id=="ov")closeM()};document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeM();closeVidModal();$("#apps").style.display="none"}});

/* ---------- PWA (Google App-Like Install) ---------- */
(()=>{
  if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(()=>{});
  let dp=null;
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();dp=e;$("#inst").textContent="⬇ Install App";});
  $("#inst").onclick=async()=>{
    if(dp){dp.prompt();const res=await dp.userChoice.catch(()=>({}));if(res?.outcome==="accepted")$("#inst").style.display="none";dp=null;}
    else openM("📲 Install RESearch as an App",`
      <div class="card">
        <h3 style="margin-bottom:6px">Use RESearch just like the Google App!</h3>
        <p class="mu">Install on your phone or PC for instant fullscreen launch, offline access, and home-screen shortcuts:</p>
        <div class="ls"><span>📱 <b>Android (Chrome / Edge)</b></span><span class="mu">Menu (⋮) → <b>Install App / Add to Home Screen</b></span></div>
        <div class="ls"><span>🍎 <b>iPhone / iPad (Safari)</b></span><span class="mu">Tap <b>Share (⬆️)</b> → <b>Add to Home Screen</b></span></div>
        <div class="ls"><span>💻 <b>Windows / Mac (Chrome / Edge)</b></span><span class="mu">Click the <b>Install (⊕)</b> icon in the address bar</span></div>
      </div>
      <p class="mu" style="font-size:12px">Note: Requires opening over HTTPS (e.g., Netlify, Cloudflare Pages, or GitHub Pages) for 1-click browser install.</p>
    `);
  };
})();

/* ---------- Weather & FX (Auto-Updating) ---------- */
let RATES={USD:1,EUR:.92,GBP:.79,AED:3.67,SAR:3.75,JPY:150,INR:83,LKR:300};
async function loadWx(){try{const d=await gj("https://api.open-meteo.com/v1/forecast?latitude=6.93&longitude=79.85&current_weather=true");$("#wx").textContent=`⛅ Colombo ${Math.round(d.current_weather.temperature)}°C`}catch(e){$("#wx").textContent="⛅ Colombo"}}
async function loadFx(){try{const d=await gj("https://open.er-api.com/v6/latest/USD");if(d.rates)RATES=d.rates}catch(e){}$("#fx").textContent=`USD/LKR ${RATES.LKR.toFixed(1)}`;mkt()}
loadWx();loadFx();
setInterval(loadWx,6e5); // Every 10 min
setInterval(loadFx,3e5); // Every 5 min

/* ---------- Shortcuts ---------- */
const DEF=[["YouTube","https://www.youtube.com","▶️"],["Daraz","https://www.daraz.lk","🛍️"],["Ikman","https://ikman.lk","🏷️"],["News","https://www.adaderana.lk","📰"],["Exam Results","https://www.doenets.lk","🎓"]];
let SCUT=LS("sc",DEF);
function drawSC(){$("#sc").innerHTML=SCUT.map(s=>`<a href="${esc(s[1])}" target="_blank" rel="noopener"><i>${esc(s[2]||s[0][0])}</i>${esc(s[0])}</a>`).join("")+`<button id="scAdd"><i>＋</i>Add</button>`;$("#scAdd").onclick=editSC}
function editSC(){const ls=()=>SCUT.map((s,i)=>`<div class="ls"><span>${esc(s[2])} ${esc(s[0])} <span class="mu">${esc(s[1])}</span></span><span><button data-e="${i}">✎</button><button data-d="${i}">🗑</button></span></div>`).join("");
openM("Shortcuts",`<div id="sl">${ls()}</div><input class="fi" id="sn" placeholder="Name"><input class="fi" id="su" placeholder="https://example.com"><input class="fi" id="se" placeholder="Emoji (optional)" maxlength="4"><button class="btn pri" id="ss">Save shortcut</button> <button class="btn" id="sr">Reset defaults</button>`,()=>{let ed=-1;
const rf=()=>{$("#sl").innerHTML=ls();SV("sc",SCUT);drawSC()};
$("#sl").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.d){SCUT.splice(+b.dataset.d,1);rf()}if(b.dataset.e){ed=+b.dataset.e;const s=SCUT[ed];$("#sn").value=s[0];$("#su").value=s[1];$("#se").value=s[2]||""}};
$("#ss").onclick=()=>{let n=$("#sn").value.trim(),u=$("#su").value.trim();if(!n||!u)return;if(!/^https?:\/\//i.test(u))u="https://"+u;const s=[n,u,$("#se").value.trim()||"🔗"];ed>=0?SCUT[ed]=s:SCUT.push(s);ed=-1;["#sn","#su","#se"].forEach(i=>$(i).value="");rf()};
$("#sr").onclick=()=>{SCUT=DEF.map(x=>x.slice());rf()}})}
drawSC();

/* ---------- Apps launcher ---------- */
const APPS=[
  ["💬","AI Chat",chatApp],
  ["🛡️","Safe Shield",()=>shieldApp()],
  ["🎨","Theme Studio",themeApp],
  ["🕘","Search History",histApp],
  ["🌐","Translator",transApp],
  ["🧮","Calculator",calcApp],
  ["💱","Currency",curApp],
  ["📏","Units",unitApp],
  ["🔐","Password",passApp],
  ["📱","QR Code",qrApp],
  ["📝","Notes",noteApp],
  ["🚨","SL Directory",dirApp],
  ["🏛️","Gov & World",govApp]
];
$("#apps").innerHTML=APPS.map((a,i)=>`<button data-i="${i}"><span>${a[0]}</span>${a[1]}</button>`).join("");
$("#ab").onclick=e=>{e.stopPropagation();const a=$("#apps");a.style.display=a.style.display=="grid"?"none":"grid"};
$("#apps").onclick=e=>{const b=e.target.closest("button");if(b){$("#apps").style.display="none";APPS[b.dataset.i][2]()}};
document.addEventListener("click",e=>{if(!e.target.closest("#apps"))$("#apps").style.display="none";if(!e.target.closest(".sw"))hideAC()});

const aiOpt=()=>`<option value="auto">Auto-Detect Query Language</option>`+LANGS.slice(1).map(l=>`<option value="${l[0]}">${l[1]}</option>`).join("");

/* AI core */
async function wiki(q,l){let hits=[];try{const s=await gj(`https://${l}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=6&format=json&origin=*`);hits=s.query.search;if(hits[0]){const d=await gj(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hits[0].title)}`);if(d.extract)return{text:d.extract,src:"Wikipedia",url:d.content_urls?.desktop?.page,hits,img:d.thumbnail?.source}}}catch(e){}
try{const d=await gj(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`);if(d.AbstractText)return{text:d.AbstractText,src:"DuckDuckGo",url:d.AbstractURL,hits}}catch(e){}
return{text:t("no"),src:"",hits}}
async function ask(q,lang){const l=lang=="auto"?detect(q):lang;
if(AI_WORKER_URL&&!AI_WORKER_URL.includes("PASTE_")){try{const r=await fetch(AI_WORKER_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,targetLang:l})});const d=await r.json();const x=d.answer||d.response||d.text||d.result;if(x||d.results?.length)return{text:x||"Top web results:",src:x?"AI":"",hits:[],results:d.results||[]}}catch(e){}}
return wiki(q,l)}
function speak(txt,lang){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(txt);u.lang=vl(lang);speechSynthesis.speak(u)}

/* Chat app */
function chatApp(){openM("AI Assistant",`<select id="cl" class="ctl" style="width:100%">${aiOpt()}</select><div class="chat" id="ch"><div class="m b">Hello! Ask me anything in any language. 👋</div></div><div class="fu"><input id="ci" placeholder="Type a message…"><button class="btn pri" id="cs">Send</button></div>`,()=>{
const send=async()=>{const v=$("#ci").value.trim();if(!v)return;$("#ci").value="";const c=$("#ch");c.insertAdjacentHTML("beforeend",`<div class="m u">${esc(v)}</div><div class="m b" id="pd">…</div>`);c.scrollTop=1e9;const r=await ask(v,$("#cl").value);$("#pd").textContent=r.text+(r.src&&r.src!="AI"?`\n— ${r.src}`:"");$("#pd").removeAttribute("id");c.scrollTop=1e9};
$("#cs").onclick=send;$("#ci").onkeydown=e=>{if(e.key=="Enter")send()}})}
/* Translator */
function transApp(){const o=LANGS.slice(1).concat([["bn","বাংলা"],["ru","Русский"],["pt","Português"],["it","Italiano"],["tr","Türkçe"],["id","Indonesia"],["th","ไทย"],["vi","Tiếng Việt"],["ur","اردو"],["ne","नेपाली"],["ml","മലയാളം"],["nl","Nederlands"],["pl","Polski"],["fa","فارسی"]]).map(l=>`<option value="${l[0]}">${l[1]}</option>`).join("");
openM("Universal Translator",`<div class="row"><select id="tf" class="ctl">${o}</select>⇄<select id="tt" class="ctl">${o}</select></div><textarea id="ti" rows="4" placeholder="Enter text…"></textarea><button class="btn pri" id="tb">Translate</button><textarea id="to" rows="4" readonly></textarea><button class="btn" id="tc">Copy</button> <button class="btn" id="tsp">🔊</button>`,()=>{$("#tf").value="en";$("#tt").value="si";
$("#tb").onclick=async()=>{const v=$("#ti").value.trim();if(!v)return;$("#to").value="…";try{const d=await gj(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(v)}&langpair=${$("#tf").value}|${$("#tt").value}`);$("#to").value=d.responseData.translatedText}catch(e){$("#to").value="Translation service unreachable. Check your connection."}};
$("#tc").onclick=()=>navigator.clipboard?.writeText($("#to").value);$("#tsp").onclick=()=>speak($("#to").value,$("#tt").value)})}
/* Calculator */
function calc(x){let e=String(x).replace(/π/g,"Math.PI").replace(/\^/g,"**").replace(/√/g,"sqrt").replace(/\b(sin|cos|tan|sqrt|log|ln)\b/g,m=>m=="ln"?"Math.log":m=="log"?"Math.log10":"Math."+m);
if(!/^[\d\s+\-*/().,%]*$/.test(e.replace(/Math\.(PI|sin|cos|tan|sqrt|log10|log)/g,"")))return null;try{const r=new Function("return "+e)();return typeof r=="number"&&isFinite(r)?+r.toPrecision(12):null}catch(er){return null}}
function calcApp(){const K=["sin(","cos(","tan(","log(","ln(","(",")","π","^","√(","7","8","9","/","C","4","5","6","*","⌫","1","2","3","-","=","0",".","%","+","Ans"];
openM("Scientific Calculator",`<input class="fi" id="cd" style="font-size:22px;text-align:right" placeholder="0"><div class="mu" id="cr" style="text-align:right;min-height:20px">Trig in radians</div><div class="kp">${K.map(k=>`<button class="${/[+\-*\/=^]/.test(k)||k=="C"?"o":""}">${k}</button>`).join("")}</div>`,()=>{let ans=0;const d=$("#cd");
const ev=()=>{const r=calc(d.value);if(r!==null){ans=r;$("#cr").textContent="= "+r}else $("#cr").textContent="Invalid expression"};
document.querySelector(".kp").onclick=e=>{const k=e.target.textContent;if(e.target.tagName!="BUTTON")return;if(k=="C")d.value="",$("#cr").textContent="";else if(k=="⌫")d.value=d.value.slice(0,-1);else if(k=="=")ev();else d.value+=k=="Ans"?ans:k};d.onkeydown=e=>{if(e.key=="Enter")ev()}})}
/* Currency */
function curApp(){const cs=["USD","EUR","GBP","AED","SAR","JPY","INR"];
openM("Currency → LKR",`<input class="fi" id="ca" type="number" value="1" min="0"><select id="cc" class="ctl" style="width:100%">${cs.map(c=>`<option>${c}</option>`).join("")}</select><h2 id="co" style="color:var(--ac)"></h2><div class="mu" id="cn"></div>`,()=>{const u=()=>{const f=$("#cc").value,a=+$("#ca").value||0,r=RATES.LKR/RATES[f];$("#co").textContent=`Rs ${(a*r).toLocaleString(undefined,{maximumFractionDigits:2})}`;$("#cn").textContent=`1 ${f} = ${r.toFixed(2)} LKR · source: open.er-api.com`};$("#ca").oninput=$("#cc").onchange=u;u()})}
/* Unit Converter */
const UNITS={
  length:{m:1,km:1000,cm:0.01,mm:0.001,mile:1609.344,mi:1609.344,ft:0.3048,inch:0.0254,in:0.0254,yd:0.9144},
  weight:{kg:1,g:0.001,mg:1e-6,lb:0.45359237,oz:0.02834952,ton:1000},
  data:{b:1,kb:1024,mb:1048576,gb:1073741824,tb:1099511627776},
  time:{sec:1,s:1,min:60,m:60,hr:3600,h:3600,hour:3600,hours:3600,day:86400,days:86400}
};
function convertUnit(val,from,to){
  const f=from.toLowerCase().replace(/s$/,""),t2=to.toLowerCase().replace(/s$/,"");
  if((f==="c"||f==="celsius")&&(t2==="f"||t2==="fahrenheit"))return(val*9/5+32).toFixed(2)+" °F";
  if((f==="f"||f==="fahrenheit")&&(t2==="c"||t2==="celsius"))return((val-32)*5/9).toFixed(2)+" °C";
  if((f==="c"||f==="celsius")&&(t2==="k"||t2==="kelvin"))return(val+273.15).toFixed(2)+" K";
  for(const grp of Object.values(UNITS)){
    const kf=grp[from.toLowerCase()]||grp[f],kt=grp[to.toLowerCase()]||grp[t2];
    if(kf&&kt)return +(val*kf/kt).toPrecision(6)+" "+to;
  }
  return null;
}
function unitApp(){openM("📏 Unit Converter",`<input class="fi" id="uv" type="number" value="1"><div class="row"><input class="fi" id="uf" value="km" placeholder="From (km, kg, c, gb)"><input class="fi" id="ut" value="mile" placeholder="To (mile, lb, f, mb)"></div><h2 id="uo" style="color:var(--ac)"></h2><p class="mu">Try: km↔mile, kg↔lb, c↔f, gb↔mb, hours↔min</p>`,()=>{const u=()=>{const res=convertUnit(+$("#uv").value||0,$("#uf").value.trim(),$("#ut").value.trim());$("#uo").textContent=res||"Incompatible units"};$("#uv").oninput=$("#uf").oninput=$("#ut").oninput=u;u()})}
/* Password Generator */
function genPass(len=16){const cs="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-";const a=new Uint32Array(len);crypto.getRandomValues(a);return[...a].map(x=>cs[x%cs.length]).join("")}
function passApp(){openM("🔐 Strong Password Generator",`<p class="mu">100% generated locally on your device — never sent online.</p><input class="fi" id="pw-o" readonly style="font-size:18px;font-weight:700;text-align:center"><div class="row"><button class="btn pri" id="pw-n">🔄 Generate New</button><button class="btn" id="pw-c">📋 Copy</button></div>`,()=>{$("#pw-o").value=genPass(16);$("#pw-n").onclick=()=>$("#pw-o").value=genPass(16);$("#pw-c").onclick=()=>navigator.clipboard?.writeText($("#pw-o").value)})}
/* QR Generator */
function qrApp(txt="https://research.lk"){openM("📱 QR Code Generator",`<input class="fi" id="qri" value="${esc(txt)}" placeholder="Enter URL or text…"><div style="text-align:center;margin:14px 0"><img id="qrim" style="width:200px;height:200px;border-radius:12px;background:#fff;padding:8px" alt="QR"></div>`,()=>{const u=()=>{const v=$("#qri").value.trim()||"RESearch";$("#qrim").src=`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(v)}`};$("#qri").oninput=u;u()})}
/* Search History Manager */
function histApp(){
  const draw=()=>{
    const list=H.length?H.map((h,i)=>`<div class="ls"><a href="#" data-hs="${i}" style="flex:1;color:var(--fg);text-decoration:none">🕘 ${esc(h)}</a><button data-hd="${i}" title="Delete" style="color:var(--bad);padding:4px 8px">🗑</button></div>`).join(""):'<p class="mu">No search history yet.</p>';
    $("#hist-list").innerHTML=list;
  };
  openM("🕘 Search History",`
    <div class="row" style="justify-content:space-between;margin-bottom:10px">
      <span class="mu">Manage or delete your searched items</span>
      <button class="btn" id="hist-clr" style="color:var(--bad);border-color:rgba(239,68,68,.35);padding:6px 12px">🗑 Clear All</button>
    </div>
    <div id="hist-list"></div>
  `,()=>{
    draw();
    $("#hist-clr").onclick=()=>{H=[];SV("hist",H);draw();hideAC();};
    $("#hist-list").onclick=e=>{
      const d=e.target.closest("[data-hd]");
      if(d){H.splice(+d.dataset.hd,1);SV("hist",H);draw();return;}
      const s=e.target.closest("[data-hs]");
      if(s){e.preventDefault();const q=H[+s.dataset.hs];closeM();$("#q").value=q;doSearch(q);}
    };
  });
}
/* Notes */
function noteApp(){let N=LS("notes",[]);openM("Quick Notes",`<textarea id="nt" rows="3" placeholder="Write a note…"></textarea><button class="btn pri" id="na">Save note</button><div id="nl"></div>`,()=>{const r=()=>{SV("notes",N);$("#nl").innerHTML=N.length?N.map((n,i)=>`<div class="ls"><span style="white-space:pre-wrap">${esc(n)}</span><button data-d="${i}">🗑</button></div>`).join(""):'<p class="mu">No notes yet. Write one above.</p>'};
$("#na").onclick=()=>{const v=$("#nt").value.trim();if(v){N.unshift(v);$("#nt").value="";r()}};$("#nl").onclick=e=>{const b=e.target.closest("button");if(b){N.splice(+b.dataset.d,1);r()}};r()})}
/* Directory */
function dirApp(){const D=[["🚓","Police Emergency","119"],["🚑","Suwa Seriya Ambulance","1990"],["🚒","Fire & Rescue","110"],["⚡","CEB Breakdowns","1987"],["💧","Water Board","1939"],["🚆","Railway Enquiries","1971"],["🆘","Disaster Management","117"],["🧳","Tourist Police","1912"],["🏛️","Government Info Centre","1919"]];
openM("Sri Lanka Directory",D.map(d=>`<div class="ls"><span>${d[0]} ${d[1]}</span><a class="btn pri" href="tel:${d[2]}">${d[2]}</a></div>`).join("")+`<div class="ls"><span>🎓 Doenets Exam Results</span><a href="https://www.doenets.lk" target="_blank" rel="noopener">doenets.lk</a></div><div class="ls"><span>🚆 Train Schedule</span><a href="https://www.railway.gov.lk" target="_blank" rel="noopener">railway.gov.lk</a></div><div class="ls"><span>⚡ CEB</span><a href="https://www.ceb.lk" target="_blank" rel="noopener">ceb.lk</a></div><div class="ls"><span>💧 Water Board</span><a href="https://www.waterboard.lk" target="_blank" rel="noopener">waterboard.lk</a></div>`)}

/* ---------- Government & country directory ---------- */
const CN={lk:["Sri Lanka","🇱🇰","sri lanka|lanka|srilanka|ලංකා|ශ්‍රී ලංකා"],in:["India","🇮🇳","india|indian|bharat|ඉන්දියා"],us:["United States","🇺🇸","usa|united states|america|american|ඇමරිකා"],ru:["Russia","🇷🇺","russia|russian|රුසියා"],ir:["Iran","🇮🇷","iran|iranian|ඉරාන"],ua:["Ukraine","🇺🇦","ukraine|ukrainian|යුක්රේන"],gb:["United Kingdom","🇬🇧","uk|britain|british|england|united kingdom"],cn:["China","🇨🇳","china|chinese|චීන"],jp:["Japan","🇯🇵","japan|japanese|ජපාන"],pk:["Pakistan","🇵🇰","pakistan|පාකිස්තාන"],au:["Australia","🇦🇺","australia|ඕස්ට්‍රේලියා"],ca:["Canada","🇨🇦","canada"],ae:["UAE","🇦🇪","uae|dubai|emirates"]};
const G=[
["lk","Government of Sri Lanka (Official Portal)","https://www.gov.lk","government portal services ආණ්ඩුව"],
["lk","Presidential Secretariat","https://www.presidentsoffice.gov.lk","president ජනාධිපති"],
["lk","Prime Minister's Office","https://www.pmoffice.gov.lk","prime minister අගමැති"],
["lk","Parliament of Sri Lanka","https://www.parliament.lk","parliament mp bills පාර්ලිමේන්තුව"],
["lk","Sri Lanka Police","https://www.police.lk","police complaint crime clearance පොලිසිය"],
["lk","Dept. of Immigration & Emigration","https://www.immigration.gov.lk","passport visa immigration emigration විදේශ ගමන් බලපත්‍ර"],
["lk","Dept. of Motor Traffic","https://www.dmt.gov.lk","driving licence vehicle registration revenue licence traffic"],
["lk","Dept. of Registration of Persons","https://www.drp.gov.lk","national identity card nic id"],
["lk","Registrar General's Dept.","https://www.rgd.gov.lk","birth marriage death certificate registrar"],
["lk","Dept. of Inland Revenue","https://www.ird.gov.lk","tax vat paye tin revenue"],
["lk","Sri Lanka Customs","https://www.customs.gov.lk","customs import export duty"],
["lk","Election Commission","https://elections.gov.lk","election vote voter register මැතිවරණ"],
["lk","Dept. of Examinations (Doenets)","https://www.doenets.lk","exam results o/l a/l scholarship doenets විභාග"],
["lk","Ministry of Education","https://www.moe.gov.lk","education school teacher ministry අධ්‍යාපන"],
["lk","Ministry of Health","https://www.health.gov.lk","health hospital medical ministry සෞඛ්‍ය"],
["lk","Central Bank of Sri Lanka","https://www.cbsl.gov.lk","bank rates exchange inflation central bank"],
["lk","Employees' Trust Fund Board","https://www.etfb.lk","etf epf provident fund"],
["lk","Dept. of Census & Statistics","https://www.statistics.gov.lk","census statistics population data"],
["lk","Dept. of Meteorology","https://www.meteo.gov.lk","weather rain forecast climate"],
["lk","Survey Department","https://www.survey.gov.lk","survey land map plan"],
["lk","Sri Lanka Railways","https://www.railway.gov.lk","train railway ticket schedule"],
["lk","Ceylon Electricity Board","https://www.ceb.lk","electricity power bill ceb"],
["lk","National Water Supply & Drainage Board","https://www.waterboard.lk","water bill supply"],
["lk","Board of Investment","https://investsrilanka.com","investment boi business"],
["lk","Sri Lanka Tourism","https://www.srilanka.travel","tourism travel visit hotels"],
["lk","Ministry of Foreign Affairs","https://www.mfa.gov.lk","foreign affairs embassy consular"],
["in","Government of India Portal","https://www.india.gov.in","government portal services"],
["in","Ministry of External Affairs","https://www.mea.gov.in","foreign affairs embassy visa"],
["in","Parliament of India","https://sansad.in","parliament lok sabha rajya sabha"],
["in","Reserve Bank of India","https://www.rbi.org.in","bank rbi rupee central bank"],
["in","Income Tax Department","https://www.incometax.gov.in","tax income itr pan"],
["in","UIDAI (Aadhaar)","https://uidai.gov.in","aadhaar id identity"],
["in","Passport Seva","https://www.passportindia.gov.in","passport visa"],
["in","Election Commission of India","https://eci.gov.in","election vote voter"],
["in","ISRO","https://www.isro.gov.in","space isro satellite rocket"],
["in","Indian Railways (IRCTC)","https://www.irctc.co.in","train railway ticket"],
["in","Prime Minister of India","https://www.pmindia.gov.in","prime minister modi"],
["us","USA.gov","https://www.usa.gov","government portal services"],
["us","The White House","https://www.whitehouse.gov","president white house"],
["us","U.S. Congress","https://www.congress.gov","congress senate house bills"],
["us","Dept. of State","https://www.state.gov","foreign affairs diplomacy embassy"],
["us","Travel.State.Gov","https://travel.state.gov","passport visa travel"],
["us","USCIS","https://www.uscis.gov","immigration green card citizenship visa"],
["us","IRS","https://www.irs.gov","tax irs refund"],
["us","Dept. of the Treasury","https://home.treasury.gov","treasury sanctions finance"],
["us","CDC","https://www.cdc.gov","health disease cdc vaccine"],
["us","NIH","https://www.nih.gov","health research medical nih"],
["us","NASA","https://www.nasa.gov","space nasa rocket science"],
["us","FBI","https://www.fbi.gov","police crime fbi"],
["us","U.S. Census Bureau","https://www.census.gov","census statistics population data"],
["ru","President of Russia","https://kremlin.ru","president kremlin putin"],
["ru","Government of Russia","https://government.ru","government cabinet prime minister"],
["ru","Ministry of Foreign Affairs","https://mid.ru","foreign affairs embassy visa"],
["ru","State Duma","https://duma.gov.ru","parliament duma bills"],
["ru","Bank of Russia","https://www.cbr.ru","bank ruble central bank"],
["ru","Gosuslugi (Public Services)","https://www.gosuslugi.ru","services portal documents"],
["ru","Roscosmos","https://www.roscosmos.ru","space rocket roscosmos"],
["ir","President of Iran","https://www.president.ir","president government"],
["ir","Ministry of Foreign Affairs","https://en.mfa.ir","foreign affairs embassy visa"],
["ir","Central Bank of Iran","https://www.cbi.ir","bank rial central bank"],
["ir","IRNA News Agency","https://en.irna.ir","news agency"],
["ir","Office of the Supreme Leader","https://english.khamenei.ir","supreme leader"],
["ua","President of Ukraine","https://www.president.gov.ua","president zelensky government"],
["ua","Cabinet of Ministers","https://www.kmu.gov.ua","cabinet government prime minister"],
["ua","Ministry of Foreign Affairs","https://mfa.gov.ua","foreign affairs embassy visa"],
["ua","Verkhovna Rada","https://www.rada.gov.ua","parliament rada bills"],
["ua","National Bank of Ukraine","https://bank.gov.ua","bank hryvnia central bank"],
["ua","Diia (Public Services)","https://diia.gov.ua","services portal documents"],
["ua","Ministry of Defence","https://www.mod.gov.ua","defence military war"],
["gb","GOV.UK","https://www.gov.uk","government portal services visa passport tax"],
["cn","Government of China","https://english.www.gov.cn","government portal services"],
["jp","Government of Japan","https://www.japan.go.jp","government portal services"],
["pk","Government of Pakistan","https://www.pakistan.gov.pk","government portal services"],
["au","Australian Government","https://www.australia.gov.au","government portal services visa"],
["ca","Government of Canada","https://www.canada.ca","government portal services visa immigration"],
["ae","UAE Government Portal","https://u.ae","government portal services visa"]];
const STOP=new Set("gov government govt website websites site sites official web the of in for and to rajaye adawiya".split(" "));
const NA=s=>/[^\x00-\x7f]/.test(s);
function cmatch(q){const L=q.toLowerCase(),T=L.split(/\s+/);return Object.keys(CN).filter(c=>CN[c][2].split("|").some(a=>a.includes(" ")?L.includes(a):T.some(x=>x==a||(NA(a)&&x.startsWith(a)))))}
function gsearch(q){const L=q.toLowerCase(),cs=cmatch(q),parts=cs.flatMap(c=>CN[c][2].split("|")).flatMap(a=>a.split(" "));
const T=L.split(/\s+/).filter(x=>x.length>2&&!STOP.has(x)&&!parts.some(p=>x==p||(NA(p)&&x.startsWith(p))));
const pool=G.filter(g=>!cs.length||cs.includes(g[0]));if(!T.length)return{cs,list:cs.length?pool:[]};
const sc=pool.map(g=>{const h=(g[1]+" "+g[3]).toLowerCase();return[g,T.filter(x=>h.includes(x)).length]}).filter(a=>a[1]).sort((a,b)=>b[1]-a[1]);
return{cs,list:sc.slice(0,8).map(a=>a[0])}}
async function cinfo(c,box){try{let d=await gj(`https://restcountries.com/v3.1/alpha/${c}?fields=name,capital,population,region,languages,currencies,flags,area`);d=Array.isArray(d)?d[0]:d;box.innerHTML=`<div class="row" style="margin-bottom:10px"><img src="${esc(d.flags.svg)}" alt="" style="height:34px;border-radius:4px"><div><b style="font-size:17px">${esc(d.name.common)}</b><div class="mu">Capital: ${esc((d.capital||[]).join(", "))} · Region: ${esc(d.region)} · Population: ${(d.population||0).toLocaleString()} · Area: ${(d.area||0).toLocaleString()} km²<br>Languages: ${esc(Object.values(d.languages||{}).join(", "))} · Currency: ${esc(Object.values(d.currencies||{}).map(x=>x.name).join(", "))}</div></div></div>`}catch(e){box.innerHTML=`<div class="mu">${CN[c][1]} ${CN[c][0]}</div>`}}
function govCard(q){const r=gsearch(q);if(!r.list.length&&!r.cs.length)return null;const el=document.createElement("div");el.className="card";
el.innerHTML=`<div class="aih"><b>🏛️ Official websites &amp; country info</b></div><div class="ci"></div>${r.list.length?`<div class="grid">${r.list.slice(0,14).map(g=>`<a class="btn" style="text-decoration:none;display:block" target="_blank" rel="noopener" href="${esc(g[2])}">${CN[g[0]][1]} ${esc(g[1])}<div class="mu" style="font-size:11px">${esc(g[2].replace(/^https?:\/\/(www\.)?/,""))}</div></a>`).join("")}</div>`:""}`;
if(r.cs.length)cinfo(r.cs[0],el.querySelector(".ci"));return el}
function govApp(){openM("Gov & Countries",`<select id="gc" class="ctl" style="width:100%">${Object.keys(CN).map(c=>`<option value="${c}">${CN[c][1]} ${CN[c][0]}</option>`).join("")}</select><div class="ci" style="margin-top:10px"></div><div id="gl"></div>`,()=>{const u=()=>{const c=$("#gc").value;cinfo(c,$(".ci"));$("#gl").innerHTML=G.filter(g=>g[0]==c).map(g=>`<div class="ls"><span>${esc(g[1])}</span><a target="_blank" rel="noopener" href="${esc(g[2])}">${esc(g[2].replace(/^https?:\/\/(www\.)?/,""))}</a></div>`).join("")};$("#gc").onchange=u;u()})}

/* ---------- Singlish ---------- */
const CS={kh:"ඛ",gh:"ඝ",ng:"ඟ",ch:"ච",nj:"ඤ",th:"ත",dh:"ද",sh:"ෂ",k:"ක",g:"ග",j:"ජ",t:"ට",d:"ඩ",n:"න",N:"ණ",p:"ප",b:"බ",m:"ම",y:"ය",r:"ර",l:"ල",L:"ළ",v:"ව",w:"ව",s:"ස",h:"හ",f:"ෆ",c:"ච"},
VS={"":"",a:"",aa:"ා",ae:"ැ",aae:"ෑ",i:"ි",ii:"ී",u:"ු",uu:"ූ",e:"ෙ",ee:"ේ",o:"ො",oo:"ෝ",ai:"ෛ",au:"ෞ"},
VI={aae:"ඈ",aa:"ආ",ae:"ඇ",ai:"ඓ",au:"ඖ",ii:"ඊ",uu:"ඌ",ee:"ඒ",oo:"ඕ",a:"අ",i:"ඉ",u:"උ",e:"එ",o:"ඔ"};
function sing(s){let o="",i=0;const m=(M,len)=>{for(let l=len;l>0;l--){const k=s.substr(i,l);if(M[k]!==undefined&&(k!==""))return k}return null};
while(i<s.length){const c=m(CS,2);if(c){i+=c.length;let v=null;for(let l=3;l>0;l--){const k=s.substr(i,l);if(VS[k]!==undefined&&k){v=k;break}}if(v){o+=CS[c]+VS[v];i+=v.length}else o+=CS[c]+"්"}else{const v=m(VI,3);if(v){o+=VI[v];i+=v.length}else o+=s[i++]}}return o}
$("#sg").onclick=()=>openM("Singlish → සිංහල",`<textarea id="si" rows="3" placeholder="e.g. suba udesanak"></textarea><textarea id="so" rows="3" readonly placeholder="සිංහල"></textarea><button class="btn pri" id="su2">Use in search</button> <button class="btn" id="sc2">Copy</button>`,()=>{$("#si").oninput=()=>$("#so").value=sing($("#si").value);$("#su2").onclick=()=>{$("#q").value=$("#so").value;closeM();$("#q").focus()};$("#sc2").onclick=()=>navigator.clipboard?.writeText($("#so").value);$("#si").focus()});

/* ---------- Voice ---------- */
function voice(inp,btn){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return openM("Voice search","<p>Your browser does not support voice search. Try Chrome, Edge or Safari.</p>");
const r=new SR();r.lang=UL=="auto"?(navigator.language||"en-US"):vl(UL);r.interimResults=true;btn.textContent="🔴";
r.onresult=e=>{inp.value=[...e.results].map(x=>x[0].transcript).join("");if(e.results[0].isFinal)doSearch(inp.value)};r.onend=r.onerror=()=>btn.textContent="🎤";r.start()}
$("#mic").onclick=()=>voice($("#q"),$("#mic"));$("#mic2").onclick=()=>voice($("#q2"),$("#mic2"));

/* ---------- Lens ---------- */
$("#lens").onclick=()=>openM("Visual Search",`<input type="file" id="lf" accept="image/*" class="fi"><p class="mu">or paste an image URL</p><input class="fi" id="lu" placeholder="https://…/photo.jpg"><img id="lp" style="max-width:100%;border-radius:12px;display:none"><div class="row" id="lb"></div>`,()=>{
const links=u=>{$("#lb").innerHTML=u?`<a class="btn pri" target="_blank" rel="noopener" href="https://lens.google.com/uploadbyurl?url=${encodeURIComponent(u)}">Google Lens</a><a class="btn" target="_blank" rel="noopener" href="https://tineye.com/search?url=${encodeURIComponent(u)}">TinEye</a><a class="btn" target="_blank" rel="noopener" href="https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${encodeURIComponent(u)}">Bing</a>`:`<a class="btn pri" target="_blank" rel="noopener" href="https://lens.google.com/">Open Google Lens to upload this image</a>`};
$("#lf").onchange=e=>{const f=e.target.files[0];if(!f)return;$("#lp").src=URL.createObjectURL(f);$("#lp").style.display="block";links("")};
$("#lu").onchange=e=>{const u=e.target.value.trim();if(u){$("#lp").src=u;$("#lp").style.display="block";links(u)}}});

/* ---------- Autocomplete & Search History Delete (Google-style) ---------- */
let H=LS("hist",[]),ti,acSel=-1;
function syncClearBtns(){
  $("#qClr")?.classList.toggle("show",!!$("#q").value);
  $("#q2Clr")?.classList.toggle("show",!!$("#q2").value);
}
$("#qClr").onclick=()=>{ $("#q").value="";$("#q").style.height="34px";syncClearBtns();$("#q").focus();buildAC(""); };
$("#q2Clr").onclick=()=>{ $("#q2").value="";syncClearBtns();$("#q2").focus(); };
$("#q2").addEventListener("input",syncClearBtns);

function acHL(t,v){if(!v)return`<b>${esc(t)}</b>`;const li=t.toLowerCase(),lv=v.toLowerCase();if(li.startsWith(lv))return`<b>${esc(t.slice(0,v.length))}</b><span>${esc(t.slice(v.length))}</span>`;return esc(t);}
function buildACHTML(items,val){
  const hasHist=items.some(x=>x[1]);
  const l=uiLang();
  const clrLbl=l==="si"?"සියල්ල මකන්න":l==="ta"?"அனைத்தையும் அழி":"Clear history";
  const recLbl=l==="si"?"මෑත සෙවුම්":l==="ta"?"சமீபத்தியவை":"Recent searches";
  const rows=items.map(x=>`<div class="ac-row" data-v="${esc(x[0])}"><span class="ac-icon">${x[1]?"🕘":"🔍"}</span><span class="ac-text">${acHL(x[0],val)}</span>${x[1]?`<span class="ac-del" data-del="${esc(x[0])}" title="Delete from history">✕</span>`:""}<span class="ac-fill" data-fill="${esc(x[0])}" title="Fill">&#8599;</span></div>`).join("");
  const foot=hasHist?`<div id="ac-foot"><span>${recLbl}</span><button type="button" id="ac-clear-all">🗑 ${clrLbl}</button></div>`:"";
  return'<div id="ac-sep"></div>'+rows+foot;
}
function showAC(items,val){
  const b=$("#ac");if(!items||!items.length){hideAC();return;}
  b.innerHTML=buildACHTML(items,val||"");b.style.display="block";$(".sbox").classList.add("ac-open");acSel=-1;
  b.querySelectorAll(".ac-fill").forEach(el=>{
    el.addEventListener("click",e=>{e.stopPropagation();$("#q").value=el.dataset.fill;syncClearBtns();$("#q").focus();buildAC(el.dataset.fill);});
  });
  b.querySelectorAll(".ac-del").forEach(el=>{
    el.addEventListener("click",e=>{
      e.stopPropagation();
      const target=el.dataset.del;
      H=H.filter(h=>h!==target);SV("hist",H);
      buildAC($("#q").value.trim());
    });
  });
  const clrBtn=$("#ac-clear-all");
  if(clrBtn){clrBtn.addEventListener("click",e=>{e.stopPropagation();H=[];SV("hist",H);buildAC($("#q").value.trim());});}
}
function hideAC(){$("#ac").style.display="none";$(".sbox").classList.remove("ac-open");acSel=-1;}
function buildAC(val){if(!val.trim()){showAC(H.slice(0,8).map(h=>[h,1]),val);return;}const hs=H.filter(h=>h.toLowerCase().includes(val.toLowerCase())).slice(0,3).map(h=>[h,1]);showAC(hs,val);clearTimeout(ti);ti=setTimeout(async()=>{try{const d=await gj(`https://${detect(val)}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(val)}&limit=7&format=json&origin=*`);const wiki=d[1].filter(x=>!hs.some(h=>h[0].toLowerCase()==x.toLowerCase())).map(x=>[x,0]);showAC([...hs,...wiki],val);}catch(e){}},200);}
$("#q").oninput=function(){this.style.height="34px";this.style.height=Math.min(this.scrollHeight,120)+"px";syncClearBtns();buildAC(this.value.trim());};
$("#q").onfocus=function(){syncClearBtns();buildAC(this.value.trim());};
$("#q").addEventListener("keydown",e=>{if(e.key=="Enter"&&!e.shiftKey){e.preventDefault();hideAC();doSearch($("#q").value);return;}const rows=$("#ac").querySelectorAll(".ac-row");if(!rows.length)return;if(e.key=="ArrowDown"){e.preventDefault();acSel=Math.min(acSel+1,rows.length-1);rows.forEach((r,i)=>r.classList.toggle("sel",i==acSel));if(acSel>=0){$("#q").value=rows[acSel].dataset.v;syncClearBtns();}}if(e.key=="ArrowUp"){e.preventDefault();acSel=Math.max(acSel-1,0);rows.forEach((r,i)=>r.classList.toggle("sel",i==acSel));if(acSel>=0){$("#q").value=rows[acSel].dataset.v;syncClearBtns();}}if(e.key=="Escape"){hideAC();}});
$("#ac").addEventListener("click",e=>{const d=e.target.closest(".ac-row");if(d&&!e.target.closest(".ac-fill")&&!e.target.closest(".ac-del")){$("#q").value=d.dataset.v;syncClearBtns();hideAC();doSearch(d.dataset.v);}});
$("#q2").onkeydown=e=>{if(e.key=="Enter")doSearch($("#q2").value)};$("#go").onclick=()=>doSearch($("#q").value);$("#go2").onclick=()=>doSearch($("#q2").value);
const LUCKY=[["Fact: Sri Lanka has the oldest documented planted tree, the Sri Maha Bodhi (288 BC).","https://en.wikipedia.org/wiki/Sri_Maha_Bodhi"],["Explore the Sigiriya rock fortress","https://en.wikipedia.org/wiki/Sigiriya"],["Random Wikipedia article","https://en.wikipedia.org/wiki/Special:Random"],["Tool: Excalidraw whiteboard","https://excalidraw.com"],["Tool: Squoosh image compressor","https://squoosh.app"],["Top site: Khan Academy","https://www.khanacademy.org"],["Fact: Ceylon tea is named after Sri Lanka's old name.","https://en.wikipedia.org/wiki/Ceylon_tea"],["Watch the Earth live from space","https://www.nasa.gov/live"]];
$("#lucky").onclick=()=>{const r=LUCKY[Math.random()*LUCKY.length|0];openM("I'm Feeling Lucky 🍀",`<p style="font-size:17px">${esc(r[0])}</p><a class="btn pri" href="${r[1]}" target="_blank" rel="noopener">Take me there</a>`)};

/* ---------- Search Navigation & Tabs ---------- */
const TAB_NAMES={
  si:[["ai","✨ AI මාදිලිය"],["all","🔍 සියල්ල"],["vid","▶️ වීඩියෝ"],["shorts","📱 කෙටි වීඩියෝ"],["img","🖼️ රූප"],["news","📰 ප්‍රවෘත්ති"],["books","📚 පොත්"],["web","🌐 වෙබය"],["map","🗺️ සිතියම්"]],
  ta:[["ai","✨ AI பயன்முறை"],["all","🔍 அனைத்தும்"],["vid","▶️ வீடியோக்கள்"],["shorts","📱 குறும்படங்கள்"],["img","🖼️ படங்கள்"],["news","📰 செய்திகள்"],["books","📚 புத்தகங்கள்"],["web","🌐 வலை"],["map","🗺️ வரைபடங்கள்"]],
  ko:[["ai","✨ AI 모드"],["all","🔍 전체"],["vid","▶️ 동영상"],["shorts","📱 쇼츠"],["img","🖼️ 이미지"],["news","📰 뉴스"],["books","📚 도서"],["web","🌐 웹"],["map","🗺️ 지도"]],
  en:[["ai","✨ AI Mode"],["all","🔍 All"],["vid","▶️ Videos"],["shorts","📱 Shorts"],["img","🖼️ Images"],["news","📰 News"],["books","📚 Books"],["web","🌐 Web"],["map","🗺️ Maps"]]
};
function getTabs(){return TAB_NAMES[uiLang()]||TAB_NAMES.en;}

let FILTER_TIME="all",FILTER_DUR="all",LAST_VIDS=[];
function setFilter(type,val){if(type==="time")FILTER_TIME=val;if(type==="dur")FILTER_DUR=val;render();}

function fmtDur(sec){
  const s=Math.max(0,Math.round(+sec||0)),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;
  return h?`${h}:${String(m).padStart(2,"0")}:${String(r).padStart(2,"0")}`:`${m}:${String(r).padStart(2,"0")}`;
}

function relTime(d,lang){
  const l=lang||uiLang();
  const ms=typeof d==="number"?d:(d?new Date(d).getTime():Date.now()-36e5);
  const diffMin=Math.max(0,Math.floor((Date.now()-ms)/6e4));
  const diffHour=Math.floor(diffMin/60),diffDay=Math.floor(diffHour/24),diffMonth=Math.floor(diffDay/30),diffYear=Math.floor(diffDay/365);
  if(l==="si"){
    if(diffMin<1)return"සුළු මොහොතකට පෙර";if(diffMin<60)return`මිනිත්තු ${diffMin}කට පෙර`;
    if(diffHour<24)return`පැය ${diffHour}කට පෙර`;if(diffDay===1)return"දින 1කට පෙර";
    if(diffDay<30)return`දින ${diffDay}කට පෙර`;if(diffMonth===1)return"මාස 1කට පෙර";
    if(diffMonth<12)return`මාස ${diffMonth}කට පෙර`;return`වසර ${diffYear}කට පෙර`;
  }
  if(l==="ta"){
    if(diffMin<60)return`${diffMin} நிமிடங்களுக்கு முன்`;if(diffHour<24)return`${diffHour} மணி நேரத்திற்கு முன்`;
    if(diffDay<30)return`${diffDay} நாட்களுக்கு முன்`;if(diffMonth<12)return`${diffMonth} மாதங்களுக்கு முன்`;return`${diffYear} ஆண்டுகளுக்கு முன்`;
  }
  if(diffMin<1)return"just now";if(diffMin<60)return`${diffMin} min ago`;
  if(diffHour===1)return"1 hour ago";if(diffHour<24)return`${diffHour} hours ago`;
  if(diffDay===1)return"1 day ago";if(diffDay<30)return`${diffDay} days ago`;
  if(diffMonth===1)return"1 month ago";if(diffMonth<12)return`${diffMonth} months ago`;
  return`${diffYear} years ago`;
}

function makeThumbFallback(title){
  const t2=String(title||"Video").slice(0,32).replace(/[<>&"]/g,"");
  return"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset="1" stop-color="#0e7490"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><text x="160" y="96" text-anchor="middle" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="14" font-weight="600">${t2}</text></svg>`);
}

/* Video cards open the video on its own site in a new tab (embedded players are blocked on some videos) */
function openVidOut(v){
  let url=v&&v.url;
  if(v&&v.provider==="yt"&&!url&&v.id) url="https://www.youtube.com/watch?v="+encodeURIComponent(v.id);
  if(v&&v.provider==="dm"&&!url&&v.id) url="https://www.dailymotion.com/video/"+encodeURIComponent(v.id);
  if(url&&(v.provider==="yt"||v.provider==="dm")){window.open(url,"_blank","noopener");return;}
  playVidObj(v);
}
function playVidObj(v){
  const m=$("#vpm"),box=$("#vpm-box");if(!m||!box)return;
  $("#vpm-title").textContent=v.title||"Video Player";
  $("#vpm-ch").textContent=v.channel?`Channel: ${v.channel}`:"";
  $("#vpm-link").href=v.url||"#";
  if(v.provider==="yt"){
    box.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?autoplay=1" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
  }else if(v.provider==="dm"){
    box.innerHTML=`<iframe src="https://www.dailymotion.com/embed/video/${encodeURIComponent(v.id)}?autoplay=1" allowfullscreen allow="autoplay"></iframe>`;
  }else if(v.provider==="mp4"){
    box.innerHTML=`<video src="${esc(v.streamUrl||v.url)}" controls autoplay playsinline></video>`;
  }else{
    box.innerHTML=`<div style="display:grid;place-items:center;height:100%;color:#fff;padding:20px;text-align:center"><div><p>External video preview</p><a class="btn pri" target="_blank" rel="noopener" href="${esc(v.url)}">Watch Video ↗</a></div></div>`;
  }
  m.style.display="grid";
}
function closeVidModal(){const m=$("#vpm");if(!m)return;m.style.display="none";$("#vpm-box").innerHTML="";}

const TYPOS={"chat gpt":"chatgpt","chat-gpt":"chatgpt","chagpt":"chatgpt","catgpt":"chatgpt","you tube":"youtube","face book":"facebook","what s app":"whatsapp","tik tok":"tiktok","gemini ai":"gemini","re search":"research","srilanka":"sri lanka"};
function checkDidYouMean(q){
  const dym=$("#dym"),dymLink=$("#dym-link");if(!dym||!dymLink)return;
  const lq=q.trim().toLowerCase();
  let sug=TYPOS[lq];
  if(!sug&&lq.length>4&&lq.includes(" ")){const c=lq.replace(/\s+/g,"");if(TYPOS[c])sug=TYPOS[c];}
  if(sug&&sug.toLowerCase()!==lq){
    dymLink.innerHTML=`<em>${esc(sug)}</em>`;
    dymLink.onclick=e=>{e.preventDefault();$("#q").value=sug;$("#q2").value=sug;doSearch(sug);};
    const l=uiLang();
    $(".dym-label").textContent=l==="si"?"ඔබ අදහස් කළේ:":l==="ta"?"நீங்கள் குறிப்பிட்டது:":l==="ko"?"이것을 찾으셨나요:":"Did you mean:";
    dym.style.display="block";
  }else dym.style.display="none";
}

async function fetchLiveVideos(q){
  let items=[];
  // 1. YouTube Data API v3 (if user configured key)
  if(typeof YOUTUBE_API_KEY==="string"&&YOUTUBE_API_KEY.trim()){
    try{
      const yd=await gj(`https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(q)}&type=video&maxResults=12&safeSearch=${SEC.safeSearch?"strict":"none"}&key=${YOUTUBE_API_KEY.trim()}`);
      if(yd.items?.length){
        items=yd.items.map(i=>({
          provider:"yt",id:i.id?.videoId||i.id,title:i.snippet.title,
          url:`https://www.youtube.com/watch?v=${i.id?.videoId||i.id}`,
          snippet:i.snippet.description||i.snippet.title,
          channel:i.snippet.channelTitle,date:new Date(i.snippet.publishedAt).getTime(),
          duration:"HD",durationSec:240,
          thumb:i.snippet.thumbnails?.medium?.url||i.snippet.thumbnails?.high?.url||""
        }));
        return items;
      }
    }catch(e){}
  }
  // 2. Cloudflare Worker video endpoint (if configured)
  if(AI_WORKER_URL&&!AI_WORKER_URL.includes("PASTE_")){
    try{
      const wr=await gj(`${AI_WORKER_URL}?type=video&q=${encodeURIComponent(q)}`);
      if(wr.videos?.length)return wr.videos.map(v=>({...v,provider:"yt",date:new Date(v.date||Date.now()).getTime()}));
    }catch(e){}
  }
  // 3. Free CORS-enabled live video search: Dailymotion API + Wikimedia Commons videos
  const [dmRes,wmRes]=await Promise.allSettled([
    gj(`https://api.dailymotion.com/videos?search=${encodeURIComponent(q)}&fields=id,title,thumbnail_480_url,duration,owner.screenname,created_time,url,description&limit=10`),
    gj(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q+" filetype:video")}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=400&format=json&origin=*`)
  ]);
  if(dmRes.status==="fulfilled"&&dmRes.value?.list?.length){
    items.push(...dmRes.value.list.map(v=>({
      provider:"dm",id:v.id,title:v.title,url:v.url||`https://www.dailymotion.com/video/${v.id}`,
      snippet:(v.description||v.title).replace(/<[^>]+>/g,""),
      channel:v["owner.screenname"]||"Dailymotion",
      date:(v.created_time||Math.floor(Date.now()/1000))*1000,
      duration:fmtDur(v.duration),durationSec:v.duration||0,
      thumb:v.thumbnail_480_url||""
    })));
  }
  if(wmRes.status==="fulfilled"&&wmRes.value?.query?.pages){
    const pages=Object.values(wmRes.value.query.pages);
    pages.forEach(p=>{
      const info=p.imageinfo?.[0];
      if(info&&/video/i.test(info.mime||"")){
        items.push({
          provider:"mp4",id:p.title,title:p.title.replace(/^File:|\.[^.]+$/g,""),
          url:info.descriptionurl||info.url,streamUrl:info.url,
          snippet:"Wikimedia Commons open educational video media",
          channel:"Wikimedia Commons",date:Date.now()-864e5,
          duration:"Video",durationSec:180,
          thumb:info.thumburl||""
        });
      }
    });
  }
  return items;
}

let NAV=[{view:"home",q:"",tab:"all"}],NAV_I=0;
function syncNavBtns(){
  const canB=NAV_I>0,canF=NAV_I<NAV.length-1;
  ["#navBack","#navBack2"].forEach(s=>{const b=$(s);if(b)b.disabled=!canB;});
  ["#navFwd","#navFwd2"].forEach(s=>{const b=$(s);if(b)b.disabled=!canF;});
}
function navPush(state){
  const cur=NAV[NAV_I];
  if(cur&&cur.view===state.view&&cur.q===state.q&&cur.tab===state.tab)return;
  NAV=NAV.slice(0,NAV_I+1);NAV.push(state);NAV_I=NAV.length-1;
  try{history.pushState({navIdx:NAV_I},"",state.view==="res"?`?q=${encodeURIComponent(state.q)}&tab=${encodeURIComponent(state.tab)}`:location.pathname);}catch(e){}
  syncNavBtns();
}
function navApply(idx){
  if(idx<0||idx>=NAV.length)return;
  NAV_I=idx;const st=NAV[NAV_I];
  if(st.view==="home"){
    $("#res").style.display="none";$("#home").style.display="flex";$("#feed").style.display="";$("#q").value="";syncClearBtns();
  }else{
    Q=st.q;TAB=st.tab||"all";$("#q2").value=Q;syncClearBtns();$("#home").style.display="none";$("#feed").style.display="none";$("#res").style.display="block";scrollTo(0,0);drawTabs();render();
  }
  syncNavBtns();
}
function navBack(){if(NAV_I>0)navApply(NAV_I-1);else if(history.length>1)history.back();}
function navFwd(){if(NAV_I<NAV.length-1)navApply(NAV_I+1);else history.forward();}
function navRel(){if($("#res").style.display==="block"&&Q)render();else{loadWx();loadFx();loadNews();}}
["#navBack","#navBack2"].forEach(s=>$(s)?.addEventListener("click",navBack));
["#navFwd","#navFwd2"].forEach(s=>$(s)?.addEventListener("click",navFwd));
$("#navRel")?.addEventListener("click",navRel);
addEventListener("popstate",e=>{if(e.state&&typeof e.state.navIdx==="number")navApply(e.state.navIdx);});

/* ===== Setup status pill: shows which services are connected ===== */
(()=>{const el=document.getElementById("svc");if(!el)return;
  const g=typeof GOOGLE_CX_ID==="string"&&GOOGLE_CX_ID.trim().length>0;
  const w=typeof AI_WORKER_URL==="string"&&AI_WORKER_URL.trim().length>0&&!AI_WORKER_URL.includes("PASTE_");
  el.textContent=`Google ${g?"✅":"⚪"} · Web/AI ${w?"✅":"⚪"}`;
  el.title=(g&&w)?"Google + Web/AI connected":"Setup guide: SETUP.md (edit the CONFIG section in index.html)";
  el.onclick=()=>alert(`Google Search: ${g?"connected":"not set (add GOOGLE_CX_ID)"}\nWeb + AI Worker: ${w?"connected":"not set (add AI_WORKER_URL)"}\n\nSee SETUP.md for steps.`);
})();
/* ===== Local features: recent searches, bookmarks, history, new tab, install banner ===== */
const RS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}if(typeof scheduleSync==="function")scheduleSync(k)}};
const PD={fs:"m",newtab:true,hist:true,motion:true,cnt:10,region:"all",safe:"moderate",info:true};
function PF(){
  const raw=Object.assign({},PD,RS.get("rs_prefs",{}));
  const allowed={fs:["s","m","l"],region:["all","lk","in","us","gb","ae"],safe:["moderate","strict","off"],cnt:[5,10,20]};
  for(const k in allowed){ if(!allowed[k].includes(raw[k])) raw[k]=PD[k]; }
  ["newtab","hist","motion","info"].forEach(k=>{raw[k]=!!raw[k];});
  return raw;
}
function setPref(k,v){const p=RS.get("rs_prefs",{});p[k]=v;RS.set("rs_prefs",p);applyPrefs()}
function applyPrefs(){const p=PF(),h=document.documentElement;h.style.fontSize={s:"15px",m:"",l:"18px"}[p.fs]||"";h.classList.toggle("no-motion",!p.motion);document.body.classList.toggle("no-info",!p.info)}
function saveRecent(q){if(!PF().hist)return;let a=RS.get("rs_recent",[]).filter(x=>x.q!==q);a.unshift({q,t:Date.now()});RS.set("rs_recent",a.slice(0,30));renderRecent();}
function renderRecent(){const box=document.getElementById("recent");if(!box)return;const a=RS.get("rs_recent",[]).slice(0,8);
  box.innerHTML=a.length?`<div class="rec-h">Recent searches <button class="lnk" id="recClr">Clear</button></div><div class="rec-chips">${a.map(x=>`<button class="rec-chip" data-q="${esc(x.q)}">${esc(x.q)}</button>`).join("")}</div>`:"";}
function isBm(u){return RS.get("rs_bm",[]).some(x=>x.u===u)}
function toggleBm(u,t){let a=RS.get("rs_bm",[]);const i=a.findIndex(x=>x.u===u);if(i>=0)a.splice(i,1);else a.unshift({u,t,ts:Date.now()});RS.set("rs_bm",a.slice(0,200));
  document.querySelectorAll(".rc-bm").forEach(b=>{if(b.dataset.u===u)b.textContent=i>=0?"☆":"★"});}
function openSaved(){const a=RS.get("rs_bm",[]);
  openM("⭐ Saved",a.length?a.map(x=>`<div class="rc"><a class="rc-t" target="_blank" rel="noopener" href="${esc(x.u)}">${esc(x.t||x.u)}</a><div class="mu">${esc(x.u)}</div></div>`).join(""):`<p class="mu">Nothing saved yet. Tap ☆ on any web result.</p>`);}
function openHistory(){const a=RS.get("rs_recent",[]);
  openM("🕘 History",a.length?a.map(x=>`<div class="hist-row"><button class="lnk" data-q="${esc(x.q)}">${esc(x.q)}</button><span class="mu">${new Date(x.t).toLocaleString()}</span></div>`).join("")+`<div style="margin-top:12px"><button class="btn" data-act="clear-history">Clear history</button></div>`:`<p class="mu">No history yet.</p>`);}
document.addEventListener("click",e=>{
  const bm=e.target.closest(".rc-bm");if(bm){e.preventDefault();toggleBm(bm.dataset.u,bm.dataset.t);return;}
  const act=e.target.closest("[data-act]");if(act){const k=act.dataset.act;
    if(k==="settings")return openSettings();
    if(k==="saved")return openSaved();
    if(k==="history")return openHistory();
    if(k==="clear-history"){RS.set("rs_recent",[]);renderRecent();closeM();return;}
    if(k==="newtab"){const qq=(typeof Q==="string"&&Q)?Q:"";window.open(location.origin+location.pathname+(qq?"?q="+encodeURIComponent(qq):""),"_blank","noopener");return;}}
  if(e.target.closest("#recClr")){RS.set("rs_recent",[]);renderRecent();return;}
  const dq=e.target.closest("[data-q]");
  if(dq&&!dq.matches("a[data-q]")&&(dq.closest("#recent")||dq.closest("#mbd"))){e.preventDefault();closeM();const v=dq.dataset.q;$("#q").value=v;$("#q2").value=v;doSearch(v);}
});
renderRecent();applyPrefs();
window.addEventListener("beforeinstallprompt",e=>{
  window.__pwaEvt=e;
  if(RS.get("rs_pwa_no",false)||document.getElementById("pwab"))return;
  const b=document.createElement("div");b.id="pwab";b.className="pwab";
  b.innerHTML=`<span>📲 RESearch app එක install කරන්න</span><button class="btn pri" id="pwaY">Install</button><button class="lnk" id="pwaN" aria-label="Dismiss">✕</button>`;
  document.body.appendChild(b);
  b.querySelector("#pwaY").onclick=async()=>{const ev=window.__pwaEvt;if(ev){ev.prompt();await ev.userChoice.catch(()=>{})}b.remove();};
  b.querySelector("#pwaN").onclick=()=>{RS.set("rs_pwa_no",true);b.remove();};
});
/* ===== Settings panel (gear icon): language, theme, shield, AI, app, data ===== */
let SET_PANE="search";
function openSettings(){
  if(typeof populateThemes==="function")populateThemes();
  const P=PF();
  const cur=$("#th").value;
  const swatches=[...$("#th").options].map(o=>`<button class="th-sw${o.value===cur?" on":""}" data-th="${esc(o.value)}" type="button">${esc(o.textContent.trim())}</button>`).join("");
  const nav=[["search","🔎 Search"],["appearance","🎨 Appearance"],["account","👤 Account"],["privacy","🔒 Privacy & data"],["setup","🔧 Setup"]];
  const pane=(id,html)=>`<div class="set-pane" data-pane="${id}"${SET_PANE===id?"":" hidden"}>${html}</div>`;
  openM("⚙️ Settings",`
   <div class="set-wrap">
     <nav class="set-nav">${nav.map(([k,l])=>`<button type="button" class="set-tab${SET_PANE===k?" on":""}" data-pane-btn="${k}">${l}</button>`).join("")}</nav>
     <div class="set-body">
       ${pane("search",`
         <div class="set-sec"><div class="set-h">Quick sites</div><div class="set-row"><span>Main page shortcuts add, edit or remove</span><button class="btn" id="sQs">✏️ Manage</button></div></div>
         <div class="set-sec"><div class="set-h">Results per page</div><select class="ctl" id="pCnt"><option value="5">5</option><option value="10">10</option><option value="20">20</option></select></div>
         <div class="set-sec"><div class="set-h">Region</div><select class="ctl" id="pRg"><option value="all">All regions</option><option value="lk">Sri Lanka</option><option value="in">India</option><option value="us">United States</option><option value="gb">United Kingdom</option><option value="ae">UAE</option></select></div>
         <div class="set-sec"><div class="set-h">SafeSearch</div><select class="ctl" id="pSf"><option value="moderate">Moderate</option><option value="strict">Strict</option><option value="off">Off</option></select></div>
         <div class="set-sec"><div class="set-row"><span>Open results in new tab</span><input type="checkbox" id="pNew"></div></div>
         <div class="set-sec"><div class="set-h">AI Overview</div><div class="set-row"><span>${AIon?"On":"Off"}</span><button class="btn" id="sAi">${AIon?"Turn off":"Turn on"}</button></div></div>`)}
       ${pane("appearance",`
         <div class="set-sec"><div class="set-h">Language</div><select class="ctl" id="sLang" style="width:100%">${$("#ul").innerHTML}</select></div>
         <div class="set-sec"><div class="set-h">Theme</div><div class="th-grid" id="thGrid">${swatches}</div>
           <button class="btn" id="sStudio" style="margin-top:10px">Open Theme Studio</button></div>
         <div class="set-sec"><div class="set-row"><span>Show weather &amp; currency on top bar</span><input type="checkbox" id="pInfo"></div></div>
   <div class="set-sec"><div class="set-h">Font size</div><select class="ctl" id="pFs"><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option></select></div>
         <div class="set-sec"><div class="set-row"><span>Animations</span><input type="checkbox" id="pMo"></div></div>`)}
       ${pane("account",`${typeof accountSection==="function"?accountSection():""}`)}
       ${pane("privacy",`
         <div class="set-sec"><div class="set-h">Safe Shield</div><div class="set-row"><span>${esc($("#shT")?.textContent||"Safe Shield")}</span><button class="btn" id="sShB">Open</button></div></div>
         <div class="set-sec"><div class="set-row"><span>Save search history</span><input type="checkbox" id="pHist"></div></div>
         <div class="set-sec"><div class="set-h">Saved &amp; history</div><div class="set-row"><button class="btn" data-act="saved">⭐ Saved</button><button class="btn" data-act="history">🕘 History</button></div></div>
         <div class="set-sec"><div class="set-h">Backup</div><div class="set-row"><button class="btn" id="sExp">⬇️ Export</button><label class="btn sbtn-file">⬆️ Import<input type="file" id="sImp" accept="application/json" hidden></label><button class="btn" id="sRst">↺ Reset search settings</button></div></div>
         <div class="set-sec"><div class="set-h">Clear data</div><div class="set-row"><button class="btn" id="sClrRec">Clear recent searches</button><button class="btn" id="sClrBm">Clear saved</button></div></div>
         <div class="set-sec"><div class="set-h">App</div><button class="btn" id="sInst">Install / Create App</button></div>`)}
       ${pane("setup",`
         <div class="set-sec"><div class="set-row"><span>Google Search</span><span>${(typeof GOOGLE_CX_ID==="string"&&GOOGLE_CX_ID.trim())?"✅ Connected":"⚪ Not set"}</span></div>
         <div class="set-row"><span>Web &amp; AI Worker</span><span>${(typeof AI_WORKER_URL==="string"&&AI_WORKER_URL.trim()&&!AI_WORKER_URL.includes("PASTE_"))?"✅ Connected":"⚪ Not set"}</span></div></div>`)}
     </div>
   </div>`,
  ()=>{
    if(typeof attachAccount==="function")attachAccount();
    document.querySelectorAll("[data-pane-btn]").forEach(b=>b.onclick=()=>{SET_PANE=b.dataset.paneBtn;openSettings()});
    document.querySelectorAll("[data-th]").forEach(b=>b.onclick=()=>{
      $("#th").value=b.dataset.th;$("#th").dispatchEvent(new Event("change"));
      document.querySelectorAll(".th-sw").forEach(x=>x.classList.toggle("on",x.dataset.th===b.dataset.th));
    });
    $("#sLang").value=$("#ul").value;
    $("#sLang").onchange=e=>{$("#ul").value=e.target.value;$("#ul").dispatchEvent(new Event("change"))};
    $("#sStudio").onclick=()=>{closeM();$("#thBtn").click()};
    $("#sShB")&&($("#sShB").onclick=()=>{closeM();$("#shB").click()});
    $("#sAi")&&($("#sAi").onclick=()=>{$("#aiT")?.click();openSettings()});
    $("#sInst")&&($("#sInst").onclick=()=>{closeM();$("#inst").click()});
    $("#pCnt").value=String(P.cnt);$("#pCnt").onchange=e=>setPref("cnt",+e.target.value);
    $("#pRg").value=P.region;$("#pRg").onchange=e=>setPref("region",e.target.value);
    $("#pSf").value=P.safe;$("#pSf").onchange=e=>setPref("safe",e.target.value);
    $("#pNew").checked=!!P.newtab;$("#pNew").onchange=e=>setPref("newtab",e.target.checked);
    $("#pHist").checked=!!P.hist;$("#pHist").onchange=e=>setPref("hist",e.target.checked);
    $("#pFs").value=P.fs;$("#pFs").onchange=e=>setPref("fs",e.target.value);
    $("#pInfo").checked=!!P.info;$("#pInfo").onchange=e=>setPref("info",e.target.checked);
    $("#pMo").checked=!!P.motion;$("#pMo").onchange=e=>setPref("motion",e.target.checked);
    $("#sQs").onclick=()=>{closeM();editSC()};
    $("#sExp").onclick=exportSettings;
    $("#sImp").onchange=e=>{if(e.target.files[0])importSettings(e.target.files[0]);e.target.value="";};
    $("#sRst").onclick=resetSettings;
    $("#sClrRec").onclick=()=>{RS.set("rs_recent",[]);renderRecent();$("#sClrRec").textContent="Cleared ✓"};
    $("#sClrBm").onclick=()=>{RS.set("rs_bm",[]);document.querySelectorAll(".rc-bm").forEach(b=>b.textContent="☆");$("#sClrBm").textContent="Cleared ✓"};
  });
}

document.getElementById("moreSites")?.addEventListener("click",()=>{const n=document.querySelector(".qlinks");if(!n)return;const open=n.classList.toggle("open");document.getElementById("moreSites").textContent=open?"Less sites ▴":"More sites ▾"});
/* Backup: export, import and reset settings */
function exportSettings(){
  const data={v:1,prefs:RS.get("rs_prefs",{}),bookmarks:RS.get("rs_bm",[]),recent:RS.get("rs_recent",[])};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="research-settings.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function importSettings(file){
  const r=new FileReader();
  r.onload=()=>{
    try{
      const d=JSON.parse(r.result);
      if(d.v!==1) throw new Error("version");
      RS.set("rs_prefs",(d.prefs&&typeof d.prefs==="object")?d.prefs:{});
      if(Array.isArray(d.bookmarks)) RS.set("rs_bm",d.bookmarks.slice(0,200));
      if(Array.isArray(d.recent)) RS.set("rs_recent",d.recent.slice(0,30));
      applyPrefs();renderRecent();
      alert("Settings import වුණා ✓");openSettings();
    }catch(e){alert("File එක වලංගු නැහැ. RESearch හි export කළ JSON file එකක් තෝරන්න.");}
  };
  r.readAsText(file);
}
function resetSettings(){
  if(!confirm("Search settings සියල්ල default වලට නැවත සකසන්නද? (Theme, bookmarks, history වෙනස් වෙන්නේ නැහැ)")) return;
  RS.set("rs_prefs",{});applyPrefs();openSettings();
}
/* Google-style suggestions: recent searches open under the search box when it is clicked */
(function(){
  const box=document.createElement("div");box.id="sugBox";box.className="sug-box";box.hidden=true;
  function items(term){const t=(term||"").trim().toLowerCase();return RS.get("rs_recent",[]).filter(x=>!t||x.q.toLowerCase().includes(t)).slice(0,8);}
  function render(term){const list=items(term);
    if(!list.length){box.hidden=true;return;}
    box.innerHTML=list.map(x=>`<div class="sug-row" data-sq="${esc(x.q)}"><span class="sug-ic">🕘</span><span class="sug-t">${esc(x.q)}</span></div>`).join("");
    box.hidden=false;}
  function place(inp){const r=inp.getBoundingClientRect();box.style.left=r.left+"px";box.style.top=(r.bottom+6)+"px";box.style.width=r.width+"px";}
  ["q","q2"].forEach(id=>{const inp=document.getElementById(id);if(!inp)return;
    inp.addEventListener("focus",()=>{place(inp);render(inp.value);});
    inp.addEventListener("input",()=>{place(inp);render(inp.value);});
    inp.addEventListener("blur",()=>setTimeout(()=>{box.hidden=true;},150));
    inp.addEventListener("keydown",e=>{if(e.key==="Escape")box.hidden=true;});
  });
  box.addEventListener("mousedown",e=>{const r=e.target.closest("[data-sq]");if(!r)return;e.preventDefault();
    const v=r.dataset.sq;$("#q").value=v;const q2=document.getElementById("q2");if(q2)q2.value=v;box.hidden=true;doSearch(v);});
  document.body.appendChild(box);
})();
/* ===== RESearch v4 shortcuts ===== */
document.addEventListener("keydown",e=>{if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey)return;const t=document.activeElement?.tagName;if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return;e.preventDefault();const r=$("#res");const f=r&&r.style.display!=="none"?$("#q2"):$("#q");f?.focus();});
function goHome(){$("#res").style.display="none";$("#home").style.display="flex";$("#feed").style.display="";$("#q").value="";syncClearBtns();navPush({view:"home",q:"",tab:"all"});}
function doSearch(q,startTab){
  q=q.trim();if(!q)return;saveRecent(q);
  if(SEC.on&&SEC.safeSearch&&isSpamQuery(q)){
    openM("🛡️ Safe Shield — Blocked Spam Query",`<p>SafeSearch blocked a potentially unsafe or spammy query to keep your device safe. You can adjust SafeSearch in <b>Safe Shield</b> settings.</p><button class="btn pri" onclick="closeM()">OK</button>`);
    return;
  }
  Q=q;H=[q,...H.filter(h=>h!=q)].slice(0,15);SV("hist",H);hideAC();
  $("#q2").value=q;syncClearBtns();$("#home").style.display="none";$("#feed").style.display="none";$("#res").style.display="block";scrollTo(0,0);
  if(startTab)TAB=startTab;else if(!TAB)TAB="all";
  navPush({view:"res",q:Q,tab:TAB});
  drawTabs();render();
}
function drawTabs(){const tabs=getTabs();$("#tabs").innerHTML=tabs.map(x=>`<button class="${TAB==x[0]?"on":""}" data-t="${x[0]}">${x[1]}</button>`).join("");}
$("#tabs").onclick=e=>{const b=e.target.closest("button");if(b){TAB=b.dataset.t;navPush({view:"res",q:Q,tab:TAB});drawTabs();render();}};

async function renderVideos(q){
  const b=$("#rb"),my=Q+TAB;
  b.innerHTML='<div class="sk"></div><div class="sk" style="width:80%"></div><div class="sk" style="width:60%"></div>';
  checkDidYouMean(q);
  const items=await fetchLiveVideos(q);
  if(my!==Q+TAB)return;

  const now=Date.now();
  let filtered=items.filter(v=>{
    if(FILTER_TIME==="24h"&&now-v.date>864e5)return false;
    if(FILTER_TIME==="week"&&now-v.date>7*864e5)return false;
    if(FILTER_TIME==="month"&&now-v.date>30*864e5)return false;
    if(FILTER_DUR==="short"&&v.durationSec>=240)return false;
    if(FILTER_DUR==="med"&&(v.durationSec<240||v.durationSec>1200))return false;
    if(FILTER_DUR==="long"&&v.durationSec<=1200)return false;
    return true;
  });
  LAST_VIDS=filtered;
  const l=uiLang();
  const bar=`
    <div class="tools-bar">
      <div class="tool-group">
        <span class="mu">${l==='si'?'කාලය:':l==='ta'?'நேரம்:':'Time:'}</span>
        <button class="t-btn ${FILTER_TIME==='all'?'on':''}" onclick="setFilter('time','all')">${l==='si'?'සියල්ල':'Any time'}</button>
        <button class="t-btn ${FILTER_TIME==='24h'?'on':''}" onclick="setFilter('time','24h')">${l==='si'?'පැය 24':'24h'}</button>
        <button class="t-btn ${FILTER_TIME==='week'?'on':''}" onclick="setFilter('time','week')">${l==='si'?'සතිය':'Week'}</button>
        <button class="t-btn ${FILTER_TIME==='month'?'on':''}" onclick="setFilter('time','month')">${l==='si'?'මාසය':'Month'}</button>
      </div>
      <div class="tool-group">
        <span class="mu">${l==='si'?'කාල සීමාව:':l==='ta'?'அளவு:':'Duration:'}</span>
        <button class="t-btn ${FILTER_DUR==='all'?'on':''}" onclick="setFilter('dur','all')">${l==='si'?'සියල්ල':'Any'}</button>
        <button class="t-btn ${FILTER_DUR==='short'?'on':''}" onclick="setFilter('dur','short')">${l==='si'?'කෙටි (<4m)':'Short (<4m)'}</button>
        <button class="t-btn ${FILTER_DUR==='med'?'on':''}" onclick="setFilter('dur','med')">${l==='si'?'මධ්‍යම (4-20m)':'Medium'}</button>
        <button class="t-btn ${FILTER_DUR==='long'?'on':''}" onclick="setFilter('dur','long')">${l==='si'?'දිග (>20m)':'Long (>20m)'}</button>
      </div>
    </div>`;

  if(!filtered.length){
    b.innerHTML=bar+`
      <div class="card">
        <h3>Videos for “${esc(q)}”</h3>
        <p class="mu">${items.length?"No videos matched the selected filters. Try resetting filters or search directly:":"Open live video results directly on your favourite platform:"}</p>
        <div class="row">
          <a class="btn pri" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}">▶ YouTube</a>
          <a class="btn" target="_blank" rel="noopener" href="https://www.dailymotion.com/search/${encodeURIComponent(q)}">Dailymotion</a>
          <a class="btn" target="_blank" rel="noopener" href="https://vimeo.com/search?q=${encodeURIComponent(q)}">Vimeo</a>
          ${items.length?`<button class="btn" onclick="FILTER_TIME='all';FILTER_DUR='all';render()">Reset Filters</button>`:""}
        </div>
      </div>`;
    return;
  }

  let html=bar+`<div class="vid-list">`+filtered.map((v,idx)=>{
    const crumb=v.url.replace(/^https?:\/\//i,"").slice(0,52);
    const fb=makeThumbFallback(v.title);
    return`
      <div class="vid-item" data-time="${v.date}">
        <div class="vid-crumb"><span class="vid-crumb-icon">▶</span><span class="vid-crumb-url">${esc(crumb)}</span><span class="vid-crumb-dots">⋮</span></div>
        <h3 class="vid-title"><a href="${esc(v.url)}" data-vidx="${idx}">${esc(v.title)}</a></h3>
        <div class="vid-body">
          <div class="vid-thumb-wrap" data-vidx="${idx}">
            <img loading="lazy" class="vid-thumb-img" src="${esc(v.thumb||fb)}" alt="${esc(v.title)}" onerror="this.onerror=null;this.src='${fb}'">
            <div class="vid-play-btn"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></div>
            <span class="vid-duration">${esc(v.duration||"Video")}</span>
          </div>
          <div class="vid-info">
            <div class="vid-snippet">${esc(v.snippet)}</div>
            <div class="vid-meta"><span class="vid-ch">${esc(v.channel)}</span><span>·</span><span class="vid-date">${relTime(v.date,l)}</span></div>
          </div>
        </div>
      </div>`;
  }).join("")+`</div>
  <div class="card" style="text-align:center;margin-top:16px">
    <a class="btn pri" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}">▶ Search more on YouTube ↗</a>
  </div>`;

  b.innerHTML=html;
  b.querySelectorAll("[data-vidx]").forEach(el=>{
    el.onclick=e=>{e.preventDefault();const v=LAST_VIDS[+el.dataset.vidx];if(v)openVidOut(v);};
  });
}

async function renderShorts(q){
  const b=$("#rb"),my=Q+TAB;
  b.innerHTML='<div class="sk"></div>';
  checkDidYouMean(q);
  const items=await fetchLiveVideos(q+" shorts");
  if(my!==Q+TAB)return;
  const vids=items.length?items.slice(0,8):[];
  LAST_VIDS=vids;
  if(!vids.length){
    b.innerHTML=`<div class="card"><h3>📱 Shorts for “${esc(q)}”</h3><div class="row"><a class="btn pri" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q+" #shorts")}">▶ YouTube Shorts</a></div></div>`;
    return;
  }
  b.innerHTML=`<h3 style="margin-top:4px">📱 Shorts</h3><div class="shorts-grid">${vids.map((v,idx)=>{
    const fb=makeThumbFallback(v.title);
    return`<div class="short-card" data-vidx="${idx}"><img loading="lazy" class="short-img" src="${esc(v.thumb||fb)}" alt="${esc(v.title)}" onerror="this.onerror=null;this.src='${fb}'"><div class="short-overlay"><div class="short-title">${esc(v.title)}</div><div class="short-meta"><span>▶ ${esc(v.channel)}</span><span>·</span><span>${esc(v.duration||"Short")}</span></div></div></div>`;
  }).join("")}</div>`;
  b.querySelectorAll("[data-vidx]").forEach(el=>{
    el.onclick=()=>{const v=LAST_VIDS[+el.dataset.vidx];if(v)openVidOut(v);};
  });
}

async function renderAIMode(q){
  const b=$("#rb"),my=Q+TAB,l=uiLang();
  checkDidYouMean(q);
  b.innerHTML=`
    <div class="aim-wrap">
      <div class="aim-steps">
        <div class="aim-step done">✓ <span>${l==='si'?'සෙවුම් පද විශ්ලේෂණය කළා':l==='ta'?'வினவல் பகுப்பாய்வு':'Query analyzed'}</span></div>
        <div class="aim-step done">✓ <span>${l==='si'?'විශ්වාසනීය මූලාශ්‍ර පරීක්ෂා කළා':l==='ta'?'ஆதாரங்கள் சரிபார்க்கப்பட்டன':'Sources retrieved'}</span></div>
        <div class="aim-step done" id="aim-synth-step">✨ <span>${l==='si'?'පිළිතුර සම්පාදනය කරයි...':l==='ta'?'பதில் உருவாக்கப்படுகிறது...':'Synthesizing answer...'}</span></div>
      </div>
      <div class="card" style="padding:20px">
        <div class="aim-sources-box">
          <div class="aim-sources-label">📚 ${l==='si'?'ප්‍රධාන මූලාශ්‍ර':l==='ta'?'மூலங்கள்':'Key Sources'}</div>
          <div class="aim-pills">
            <a class="aim-pill" href="https://en.wikipedia.org/wiki/${encodeURIComponent(q)}" target="_blank" rel="noopener">🌐 Wikipedia · ${esc(q)}</a>
            <a class="aim-pill" href="https://www.google.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">🔍 Web Search</a>
            <a class="aim-pill" href="https://news.google.com/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">📰 Live News</a>
          </div>
        </div>
        <div class="aim-ans" id="aim-ans-box"><div class="sk"></div><div class="sk" style="width:85%"></div><div class="sk" style="width:65%"></div></div>
        <div class="aim-actions">
          <button class="btn" id="aim-cp">📋 ${l==='si'?'පිටපත් කරන්න':l==='ta'?'நகலெடு':'Copy'}</button>
          <button class="btn" id="aim-sp">🔊 ${l==='si'?'හඬින් අසන්න':l==='ta'?'கேளுங்கள்':'Listen'}</button>
          <button class="btn pri" id="aim-rf">↻ ${l==='si'?'නැවත සොයන්න':l==='ta'?'மீண்டும் தேடு':'Refresh'}</button>
        </div>
      </div>
      <div class="card aim-follow">
        <h3>💡 ${l==='si'?'ආශ්‍රිත ප්‍රශ්න හා වැඩිදුර සෙවුම්':l==='ta'?'தொடர்புடைய வினவல்கள்':'Related Follow-up Queries'}</h3>
        <div class="aim-chips">
          <span class="aim-chip" data-fq="tutorial">▶ ${esc(q)} tutorial</span>
          <span class="aim-chip" data-fq="features and benefits">✨ ${esc(q)} features</span>
          <span class="aim-chip" data-fq="latest news">📰 ${esc(q)} news</span>
          <span class="aim-chip" data-fq="how to use">❓ How to use ${esc(q)}</span>
        </div>
      </div>
    </div>`;
  $("#aim-rf").onclick=()=>doSearch(q,"ai");
  b.querySelectorAll(".aim-chip").forEach(ch=>{
    ch.onclick=()=>doSearch(ch.dataset.fq==="how to use"?`how to use ${q}`:`${q} ${ch.dataset.fq}`,"ai");
  });
  const ans=await ask(q,UL==="auto"?detect(q):UL);
  if(my!==Q+TAB)return;
  const box=$("#aim-ans-box");
  if(box){
    const cleanText=ans.text||"No direct answer available.";
    let formatted=cleanText.split('\n').filter(p=>p.trim()).map(p=>p.startsWith('- ')||p.startsWith('* ')?`<li>${esc(p.slice(2))}</li>`:`<p>${esc(p)}</p>`).join('');
    if(formatted.includes('<li>'))formatted=formatted.replace(/(<li>.*?<\/li>)+/g,'<ul>$&</ul>');
    box.innerHTML=formatted;
  }
  const st=$("#aim-synth-step");
  if(st){st.classList.add("done");st.innerHTML=`✓ <span>${l==='si'?'පිළිතුර සූදානම්':l==='ta'?'பதில் தயார்':'Answer ready'}</span>`;}
  $("#aim-cp").onclick=()=>navigator.clipboard?.writeText($("#aim-ans-box").innerText);
  $("#aim-sp").onclick=()=>speak($("#aim-ans-box").innerText,UL==="auto"?detect(q):UL);
}

async function render(){
  const b=$("#rb"),q=Q,my=Q+TAB;b.innerHTML="";
  const c=/[\d)]\s*[+\-*/^%]\s*[\d(]|^[\d.]+\s*[*/^]\s*[\d.]+/.test(q)?calc(q):null;
  if(c!==null)b.insertAdjacentHTML("beforeend",`<div class="card"><div class="mu">Calculator</div><div style="font-size:30px;font-weight:700">${esc(q)} = ${c}</div></div>`);

  if(TAB==="ai"){renderAIMode(q);return;}
  if(TAB==="vid"){renderVideos(q);return;}
  if(TAB==="shorts"){renderShorts(q);return;}
  checkDidYouMean(q);

  if(TAB==="all"){
    const x=document.createElement("div");b.appendChild(x);
    intent(q).then(h=>{if(h&&q===Q)x.innerHTML=h});
    const g=govCard(q);if(g)b.appendChild(g);
    if(AIon)b.appendChild(aiCard(q));
    const w=document.createElement("div");b.appendChild(w);webRes(w,q);
  }
  if(TAB==="img"){
    b.innerHTML='<div class="sk"></div>';
    try{
      const d=await gj(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q)}&gsrlimit=24&prop=imageinfo&iiprop=url&iiurlwidth=320&format=json&origin=*`);
      if(my!==Q+TAB)return;
      const p=Object.values(d.query?.pages||{}).map(p=>p.imageinfo?.[0]).filter(Boolean);
      b.innerHTML=p.length?`<div class="imgs">${p.map(i=>`<a href="${esc(i.descriptionurl)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(i.thumburl)}" alt="${esc(q)}"></a>`).join("")}</div>`:`<div class="card">No images found. <a target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}">Search images on Google ↗</a></div>`;
    }catch(e){b.innerHTML=`<div class="card">No images loaded. <a target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}">Search images on Google</a></div>`;}
  }
  if(TAB==="news"){
    b.innerHTML='<div class="sk"></div>';
    const n=await news(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}`);
    if(my!==Q+TAB)return;
    b.innerHTML=n||`<div class="card"><a target="_blank" rel="noopener" href="https://news.google.com/search?q=${encodeURIComponent(q)}">Open news results for “${esc(q)}”</a></div>`;
  }
  if(TAB==="books"){
    b.innerHTML='<div class="sk"></div>';
    try{
      const bd=await gj(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=12`);
      if(my!==Q+TAB)return;
      const docs=bd.docs||[];
      b.innerHTML=docs.length?`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${docs.map(k=>{
        const cv=k.cover_i?`https://covers.openlibrary.org/b/id/${k.cover_i}-M.jpg`:"";
        const url=`https://openlibrary.org${k.key}`;
        return`<div class="card book-card">${cv?`<img loading="lazy" class="book-cover" src="${cv}" alt="">`:""}<div><h3 style="font-size:15px"><a target="_blank" rel="noopener" href="${esc(url)}">${esc(k.title)}</a></h3><div class="mu">${esc((k.author_name||[]).slice(0,2).join(", "))}</div><div class="mu" style="font-size:12px">${k.first_publish_year||""}</div></div></div>`;
      }).join("")}</div>`:`<div class="card">No books found. <a target="_blank" rel="noopener" href="https://books.google.com/books?q=${encodeURIComponent(q)}">Search Google Books ↗</a></div>`;
    }catch(e){b.innerHTML=`<div class="card"><a target="_blank" rel="noopener" href="https://books.google.com/books?q=${encodeURIComponent(q)}">Search Google Books for “${esc(q)}” ↗</a></div>`;}
  }
  if(TAB==="web"){const w=document.createElement("div");b.appendChild(w);webRes(w,q);}
  if(TAB==="map"){b.innerHTML=`<iframe title="Map" style="width:100%;height:480px;border:0;border-radius:16px" loading="lazy" src="https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed"></iframe><p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}">Open in OpenStreetMap</a></p>`;}
}

function trustOf(u){try{const x=new URL(u);if(x.protocol!=="https:")return["check","🟡 Check"];if(/\.(apk|exe|bat|msi|scr)$/i.test(x.pathname))return["risk","🔴 Risky"];if(/(wikipedia|wikimedia|gov\.lk|stackoverflow|openlibrary|github)\.(org|lk|com)$/i.test(x.hostname))return["safe","🟢 Safe"];return["check","🟡 Check"]}catch(e){return["risk","🔴 Risky"]}}
function rcard(title,url,snip,site){const[c,l]=trustOf(url);let host=site;try{host=site||new URL(url).hostname.replace(/^www\./,"")}catch(e){}return `<article class="rc"><div class="rc-src"><img loading="lazy" alt="" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32"><span class="rc-site">${esc(host)}</span><span class="tb tb-${c}" title="Safe Shield">${l}</span><button class="rc-bm" data-u="${esc(url)}" data-t="${esc(title)}" title="Save" aria-label="Save">${isBm(url)?"★":"☆"}</button></div><a class="rc-t" ${PF().newtab?'target="_blank" rel="noopener"':''} href="${esc(url)}">${esc(title)}</a><p class="rc-s">${snip}</p></article>`}
function hostOf(u){try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return ""}}
function aiCard(q){
  const el=document.createElement("div");el.className="card aio";
  el.innerHTML=`<div class="aih"><b>✨ AI Overview</b><span style="flex:1"></span><select class="ctl rl" aria-label="Response language">${aiOpt()}</select><button class="ib cp" title="Copy">📋</button><button class="ib sp" title="Read aloud">🔊</button></div><div class="thread"><div class="sk"></div><div class="sk" style="width:80%"></div><div class="sk" style="width:60%"></div></div><button class="more-btn" hidden>පෙන්වන්න / Show more ↓</button><div class="chips" aria-label="Sources"></div><div class="fu"><input placeholder="Ask a follow-up…" aria-label="Follow-up"><button class="btn pri">Ask</button></div>`;
  const th=el.querySelector(".thread"),rl=el.querySelector(".rl"),chips=el.querySelector(".chips"),more=el.querySelector(".more-btn");
  let last="",ll=UL==="auto"?"auto":UL;rl.value=ll;
  const fit=()=>{if(th.scrollHeight>260){th.classList.add("clip");more.hidden=false;more.textContent="පෙන්වන්න / Show more ↓"}else{th.classList.remove("clip");more.hidden=true}};
  more.onclick=()=>{const c=th.classList.toggle("clip");more.textContent=c?"පෙන්වන්න / Show more ↓":"අඩු කරන්න / Show less ↑"};
  const run=async(question,first)=>{
    const lang=rl.value;if(!first)th.insertAdjacentHTML("beforeend",`<p class="q">${esc(question)}</p>`);
    const p=document.createElement("p");p.innerHTML='<span class="sk" style="display:block"></span>';th.appendChild(p);
    const r=await ask(question,lang);if(first){th.querySelectorAll(".sk").forEach(s=>s.remove());chips.innerHTML=""}
    last=r.text;
    p.innerHTML=(r.img?`<img src="${esc(r.img)}" alt="" style="float:right;max-width:120px;border-radius:10px;margin:0 0 6px 10px">`:"")+esc(r.text)+(r.src?` <span class="mu">— ${esc(r.src)}${r.url?` · <a target="_blank" rel="noopener" href="${esc(r.url)}">source</a>`:""}</span>`:"");
    const list=(r.results||[]).slice(0,8);
    if(list.length){
      const seen=new Set(),src=list.filter(x=>{const h=hostOf(x.url||x.link);if(!h||seen.has(h))return false;seen.add(h);return true}).slice(0,4);
      chips.innerHTML=src.map(x=>{const h=hostOf(x.url||x.link);return `<a class="chip" target="_blank" rel="noopener" href="${esc(x.url||x.link)}"><img loading="lazy" alt="" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=32">${esc(h)}</a>`}).join("");
      th.insertAdjacentHTML("beforeend",`<div class="rlist">${list.map(x=>rcard(x.title||"",x.url||x.link,esc(x.snippet||""),null)).join("")}</div>`);
    }
    fit();
  };
  run(q,true);rl.onchange=()=>{th.innerHTML="";chips.innerHTML="";run(q,true)};
  el.querySelector(".cp").onclick=()=>navigator.clipboard?.writeText(th.innerText);
  el.querySelector(".sp").onclick=()=>speak(last,rl.value==="auto"?detect(q):rl.value);
  const fi=el.querySelector(".fu input"),go=()=>{const v=fi.value.trim();if(v){fi.value="";run(v,false)}};
  el.querySelector(".fu button").onclick=go;fi.onkeydown=e=>{if(e.key==="Enter")go()};return el;
}

async function webRes(w,q){
  const k=Q,l=detect(q);
  const safeParam=SEC.safeSearch?"&safe=active":"";
  w.innerHTML=`<div class="card"><h3>Web</h3><div class="mu">Also search on: <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(q)}${safeParam}">Google</a> · <a target="_blank" rel="noopener" href="https://duckduckgo.com/?q=${encodeURIComponent(q)}">DuckDuckGo</a> · <a target="_blank" rel="noopener" href="https://www.bing.com/search?q=${encodeURIComponent(q)}">Bing</a></div></div>`;
  const webBox=document.createElement("div");w.appendChild(webBox);
  if(AI_WORKER_URL&&!AI_WORKER_URL.includes("PASTE_")){
    gj(`${AI_WORKER_URL}?type=web&q=${encodeURIComponent(q)}&country=${encodeURIComponent(PF().region)}&safe=${encodeURIComponent(PF().safe)}`).then(d=>{
      if(k!==Q)return;const rs=(d.results||[]).slice(0,PF().cnt);
      if(rs.length)webBox.innerHTML=rs.map(x=>rcard(x.title||x.url,x.url,esc(x.snippet||""),null)).join("");
    }).catch(()=>{});
  }
  w.onclick=e=>{const a=e.target.closest("a[data-q]");if(a){e.preventDefault();$("#q2").value=a.dataset.q;doSearch(a.dataset.q);}};
  if(GOOGLE_CX_ID){w.insertAdjacentHTML("beforeend",'<div class="gcse-searchresults-only" data-gname="lsr"></div>');const go=()=>window.google?.search?.cse?.element?.getElement("lsr")?.execute(q);if(window.__cse)go();else{const s=document.createElement("script");s.src="https://cse.google.com/cse.js?cx="+GOOGLE_CX_ID;s.async=true;s.onload=()=>{window.__cse=1;setTimeout(go,600)};document.head.appendChild(s)}}
  if(GOOGLE_CX_ID)setTimeout(()=>{if(k===Q&&!w.querySelector(".gsc-control-cse, .gsc-result")){const n=document.createElement("div");n.className="card mu";n.textContent="Google results දැනට load වුණේ නැහැ. cx ID සහ 'Search the entire web' settings පරීක්ෂා කරන්න.";w.appendChild(n)}},5000);
  const ls=[...new Set([l,UL==="auto"?"":UL,"en"].filter(Boolean))].slice(0,3);
  const rs=await Promise.all(ls.map(async lg=>{const sq=(lg==="si"&&l==="en")?sing(q):q;try{const d=await gj(`https://${lg}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(sq)}&srlimit=6&srinfo=suggestion&format=json&origin=*`);return{lg,h:d.query.search||[],sg:d.query.searchinfo?.suggestion}}catch(e){return{lg,h:[]}}}));
  if(k!==Q)return;
  const noHits=rs.every(r=>!r.h.length);const sg=noHits?rs.map(r=>r.sg).find(Boolean):null;
  if(sg)w.insertAdjacentHTML("beforeend",`<div class="card">Did you mean: <a href="#" data-q="${esc(sg)}"><b>${esc(sg)}</b></a>?</div>`);
  const seen=new Set(),out=[];for(let n=0;n<6;n++)rs.forEach(r=>{const h=r.h[n];if(h&&!seen.has(h.title.toLowerCase())){seen.add(h.title.toLowerCase());out.push([r.lg,h])}});
  w.insertAdjacentHTML("beforeend",out.slice(0,PF().cnt).map(([lg,h])=>rcard(h.title,`https://${lg}.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g,"_"))}`,h.snippet.replace(/<(?!\/?span)[^>]*>/g,"")+"…",`${lg}.wikipedia.org`)).join("")||`<div class="card mu">No instant web cards found. Try the Google link above.</div>`);
  {const rb=document.createElement("div");rb.className="related";w.appendChild(rb);
   gj(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`).then(d=>{
     if(k!==Q)return;const t=(d[1]||[]).filter(x=>x.toLowerCase()!==q.toLowerCase()).slice(0,8);
     if(t.length)rb.innerHTML=`<div class="rel-h">Related searches</div><div class="rel-g">${t.map(x=>`<a href="#" data-q="${esc(x)}">${esc(x)}</a>`).join("")}</div>`;
   }).catch(()=>{})}
  if(/\b(how|error|code|python|javascript|java|css|html|sql|react|node|linux|git|api|bug|install|exception)\b/i.test(q)){try{const d=await gj(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(q)}&site=stackoverflow&pagesize=4`);if(k!==Q||!d.items?.length)return;const dc=x=>new DOMParser().parseFromString(x,"text/html").body.textContent;w.insertAdjacentHTML("beforeend",`<div class="card"><h3>💻 Q&amp;A</h3>${d.items.map(i=>`<div style="margin:8px 0"><a target="_blank" rel="noopener" href="${esc(i.link)}">${esc(dc(i.title))}</a> <span class="mu">· ${i.answer_count} answers${i.is_answered?" ✓":""}</span></div>`).join("")}</div>`)}catch(e){}}
}

const bigC=(t,s)=>`<div class="card"><div class="mu">${esc(s)}</div><div style="font-size:28px;font-weight:700">${t}</div></div>`;
async function geo(n){const d=await gj(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(n)}&count=1`);return d.results?.[0]}
async function intent(q){
  const s=q.trim();let m;
  try{
    if(m=s.match(/^([\d.,]*)\s*([a-z]{3})\s*(?:to|in|->|=)\s*([a-z]{3})$/i)){
      const a=parseFloat((m[1]||"1").replace(/,/g,""))||1,f=m[2].toUpperCase(),t2=m[3].toUpperCase();
      if(RATES[f]&&RATES[t2])return bigC(`${a.toLocaleString()} ${f} = ${(a*RATES[t2]/RATES[f]).toLocaleString(undefined,{maximumFractionDigits:2})} ${t2}`,"Currency converter");
    }
    if(m=s.match(/^([\d.]+)\s*([a-z]+)\s+(?:to|in)\s+([a-z]+)$/i)){
      const r=convertUnit(parseFloat(m[1]),m[2],m[3]);
      if(r)return bigC(`${m[1]} ${esc(m[2])} = ${esc(r)}`,"Unit converter");
    }
    if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)||/^color\s*picker$/i.test(s)){
      const hex=/^#/.test(s)?s:"#4f46e5";
      return`<div class="card"><div class="mu">Color Picker</div><div class="row"><input type="color" value="${esc(hex)}" oninput="this.nextElementSibling.textContent=this.value" style="width:52px;height:40px;border:0;background:none"><b>${esc(hex)}</b></div></div>`;
    }
    if(/^(generate\s+)?(strong\s+)?password$/i.test(s)){
      return bigC(`<span style="font-family:monospace">${esc(genPass(16))}</span> <button class="btn" style="font-size:13px" onclick="navigator.clipboard?.writeText(this.previousElementSibling.textContent)">📋 Copy</button>`,"Strong Password (Local)");
    }
    if(m=s.match(/^qr\s+(.+)$/i)){
      const u=`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(m[1].trim())}`;
      return`<div class="card"><div class="mu">QR Code for ${esc(m[1].trim())}</div><img src="${u}" alt="QR" style="width:160px;height:160px;border-radius:10px;background:#fff;padding:6px;margin-top:8px"></div>`;
    }
    if(m=s.match(/^(?:define|meaning of|what is the meaning of)\s+([a-z' -]+)$/i)||s.match(/^([a-z'-]+)\s+meaning$/i)){
      const d=(await gj("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(m[1].trim())))[0];
      return`<div class="card"><div class="mu">Dictionary</div><h3>${esc(d.word)} <span class="mu">${esc(d.phonetic||"")}</span></h3>${d.meanings.slice(0,3).map(x=>`<p><i>${esc(x.partOfSpeech)}</i> — ${esc(x.definitions[0].definition)}</p>`).join("")}</div>`;
    }
    if(m=s.match(/^weather(?:\s+in)?\s*(.*)$/i)||s.match(/^(.+?)\s+weather$/i)){
      const g=await geo((m[1]||"").trim()||"Colombo");
      if(g){const d=await gj(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current_weather=true&daily=temperature_2m_max,temperature_2m_min&timezone=auto`);return bigC(`⛅ ${Math.round(d.current_weather.temperature)}°C <span class="mu" style="font-size:14px">wind ${d.current_weather.windspeed} km/h · today ${Math.round(d.daily.temperature_2m_min[0])}–${Math.round(d.daily.temperature_2m_max[0])}°C</span>`,"Weather · "+esc(g.name+", "+(g.country||"")));}
    }
    if(m=s.match(/^(?:current\s+)?time(?:\s+in)?\s+(.+)$/i)||s.match(/^(.+?)\s+time$/i)){
      const g=await geo(m[1].trim());
      if(g)return bigC(new Intl.DateTimeFormat([],{timeZone:g.timezone,dateStyle:"full",timeStyle:"short"}).format(new Date()),"Time in "+esc(g.name));
    }
  }catch(e){}
  return"";
}

setInterval(()=>{document.querySelectorAll(".vid-item").forEach(el=>{const t2=el.dataset.time,d=el.querySelector(".vid-date");if(t2&&d)d.textContent=relTime(+t2,uiLang());});},6e4);

/* ---------- Feed ---------- */
async function news(rss){try{const d=await gj("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(rss));if(!d.items?.length)return"";return d.items.slice(0,9).map(i=>`<div class="card"><h3 style="font-size:15px"><a target="_blank" rel="noopener" href="${esc(i.link)}">${esc(i.title)}</a></h3><div class="mu">${esc(new Date(i.pubDate).toLocaleDateString())}</div></div>`).join("")}catch(e){return""}}
const FB=(a)=>a.map(x=>`<div class="card"><h3 style="font-size:15px"><a target="_blank" rel="noopener" href="${x[1]}">${x[0]}</a></h3><div class="mu">Live headlines unavailable — open site</div></div>`).join("");
const NS=[["Ada Derana","https://www.adaderana.lk/rss.php","adaderana.lk"],["අද දෙරණ","https://sinhala.adaderana.lk/rss.php","sinhala.adaderana.lk"],["Hiru News","https://www.hirunews.lk/rss/english.xml","hirunews.lk"],["Newsfirst","https://english.newsfirst.lk/feed","newsfirst.lk"],["Daily Mirror","https://www.dailymirror.lk/RSS_Feeds/breaking-news/108","dailymirror.lk"],["All Sri Lanka","https://news.google.com/rss/search?q=Sri+Lanka&hl=en-LK&gl=LK&ceid=LK:en",""]];
let NI=0;
const gn=h=>"https://news.google.com/rss/search?q="+encodeURIComponent("site:"+h+" when:2d")+"&hl=en-LK&gl=LK&ceid=LK:en";
const ago=d=>{const m=(Date.now()-new Date(String(d).replace(" ","T")+"Z"))/6e4;return isNaN(m)||m<0?"":m<60?Math.max(1,m|0)+" min ago":m<1440?(m/60|0)+" h ago":(m/1440|0)+" d ago"};
const nf=async u=>{try{return(await gj("https://api.rss2json.com/v1/api.json?rss_url="+encodeURIComponent(u))).items||[]}catch(e){return[]}};
function nchips(){$("#nc").innerHTML=NS.map((x,i)=>`<button class="ctl" data-i="${i}" style="${i==NI?"border-color:var(--ac);color:var(--ac);font-weight:600":""}">${esc(x[0])}</button>`).join("")}
async function loadNews(){const x=NS[NI];nchips();$("#nSL").innerHTML='<div class="sk"></div>';let it=await nf(x[1]);if(!it.length&&x[2])it=await nf(gn(x[2]));
$("#nSL").innerHTML=it.length?it.slice(0,12).map(i=>{const im=i.thumbnail||i.enclosure?.link||"";return`<div class="card">${/^https?:/.test(im)?`<img loading="lazy" src="${esc(im)}" alt="" style="width:100%;height:110px;object-fit:cover;border-radius:10px;margin-bottom:8px" onerror="this.remove()">`:""}<h3 style="font-size:15px"><a target="_blank" rel="noopener" href="${esc(i.link)}">${esc(i.title)}</a></h3><div class="mu">${esc(x[0])} · ${ago(i.pubDate)}</div></div>`}).join(""):FB([[x[0],"https://"+(x[2]||"news.google.com")]]);
$("#nt").textContent="· updated "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}
$("#nc").onclick=e=>{const b=e.target.closest("button");if(b){NI=+b.dataset.i;loadNews()}};$("#nr").onclick=loadNews;
setInterval(loadNews,3e5);document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadNews()});
if(/^https?:$/.test(location.protocol))fetch("data.json?"+Date.now()).then(r=>r.ok?r.json():Promise.reject()).then(d=>{Object.assign(MARKET,d.market||{});if(d.updated)$("#mu").textContent="(updated "+d.updated+")";mkt()}).catch(()=>{});
function csv(t){const r=[];let w=[],c="",q=false;for(let i=0;i<t.length;i++){const h=t[i];if(q){if(h=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=h}else if(h=='"')q=true;else if(h==","){w.push(c);c=""}else if(h=="\n"||h=="\r"){if(h=="\r"&&t[i+1]=="\n")i++;w.push(c);r.push(w);w=[];c=""}else c+=h}if(c||w.length){w.push(c);r.push(w)}return r}
const sheet=async n=>{if(!GOOGLE_SHEET_ID)return null;try{const r=await fetch(`https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(n)}`);if(!r.ok)return null;return csv(await r.text()).slice(1).filter(x=>x.some(v=>v.trim()))}catch(e){return null}};
const G0=G.length,NS0=NS.length;
async function syncSheet(){if(!GOOGLE_SHEET_ID)return;
const m=await sheet("Market");if(m){m.forEach(([k,v])=>{k=(k||"").trim();if(k=="updated")$("#mu").textContent="(updated "+v+")";else if(k)MARKET[k]=v});mkt()}
const g=await sheet("Gov");if(g){G.length=G0;g.forEach(r=>{const c=(r[0]||"").trim().toLowerCase();if(!c||!r[2])return;if(!CN[c])CN[c]=[c.toUpperCase(),"🌐",c];G.push([c,r[1]||r[2],r[2].trim(),r[3]||""])})}
const n=await sheet("News");if(n){NS.length=NS0;n.forEach(r=>{if(r[0]&&(r[1]||r[2]))NS.push([r[0],r[1]||gn(r[2]),r[2]||""])});nchips()}
const o=await sheet("Notice");const b=$("#nb");if(o&&o[0]&&o[0][0].trim()){b.textContent=o[0][0];b.style.display="block"}else b.style.display="none"}
syncSheet();setInterval(syncSheet,18e5);
(async()=>{loadNews();
$("#nW").innerHTML=await news("https://feeds.bbci.co.uk/news/world/rss.xml")||FB([["BBC World","https://www.bbc.com/news/world"],["Reuters","https://www.reuters.com/world/"],["Al Jazeera","https://www.aljazeera.com"]])})();
function mkt(){const L=[["💵 USD/LKR",RATES.LKR.toFixed(2)],["🥇 Gold 22K",MARKET.gold22],["🥇 Gold 24K",MARKET.gold24],["⛽ Petrol 92",MARKET.petrol92],["⛽ Petrol 95",MARKET.petrol95],["🛢 Auto Diesel",MARKET.diesel],["🛢 Super Diesel",MARKET.superdiesel],["🛢 Kerosene",MARKET.kerosene]].filter(x=>x[1]);$("#mk").innerHTML=L.map(m=>`<div class="card"><div class="mu">${m[0]}</div><div style="font-size:19px;font-weight:700">${esc(m[1])}</div></div>`).join("")}mkt();
$("#dl").innerHTML=[["🛍️","Daraz Mega Deals","Electronics, fashion, home",AFF.daraz],["📦","AliExpress Picks","Global gadgets, direct shipping",AFF.ali],["🏨","Booking.com Sri Lanka","Hotels, villas, beach stays",AFF.booking]].map(d=>`<div class="card"><div style="font-size:34px">${d[0]}</div><h3>${d[1]}</h3><p class="mu">${d[2]}</p><a class="btn pri" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener sponsored" href="${d[3]}">View deals</a><div class="mu" style="font-size:11px;margin-top:6px">Affiliate link</div></div>`).join("");

/* ---------- Legal ---------- */
const LG={about:["About Us","<p>RESearch (Rawana) is a multilingual AI search experience built for Sri Lanka and the world. It combines instant answers, Safe Shield link protection, custom &amp; heritage themes, web results, videos, books, news, images, maps and everyday tools in one fast, uncluttered app.</p>"],
privacy:["Privacy Policy","<p><b>What we store:</b> your search history, shortcuts, notes, themes, Safe Shield stats and language are saved only in your browser (localStorage). We do not send them to our servers.</p><p><b>Third parties:</b> queries are sent to services you use through the page (Wikipedia, DuckDuckGo, Dailymotion, OpenLibrary, Google Programmable Search, our AI worker, weather and currency APIs). Tracking codes are automatically stripped from outbound links when Safe Shield is enabled.</p><p><b>Your choices:</b> clear your browser data to remove all local information.</p>"],
terms:["Terms of Service","<p>RESearch is provided “as is”. AI and instant answers may be inaccurate; verify important information, especially medical, legal and financial. Safe Shield provides web-level link analysis and does not replace your device's operating system security. Market data is indicative.</p>"],
contact:["Contact Us",`<p>Questions, takedown requests or partnerships? Email <b>${SITE_EMAIL}</b>.</p>`]};
document.querySelector("footer").onclick=e=>{const b=e.target.closest("button");if(b)openM(LG[b.dataset.l][0],LG[b.dataset.l][1])};

/* ---------- Handle URL Params / PWA Shortcuts / Android Share Target ---------- */
(()=>{
  const sp=new URLSearchParams(location.search);
  const qP=sp.get("q"),tabP=sp.get("tab"),toolP=sp.get("tool"),urlP=sp.get("url")||sp.get("text");
  if(toolP==="shield")shieldApp();
  else if(toolP==="themes")themeApp();
  else if(urlP&&/https?:\/\//i.test(urlP)){const m=urlP.match(/https?:\/\/\S+/i);if(m)shieldApp(m[0]);}
  else if(qP){$("#q").value=qP;doSearch(qP,tabP||"all");}
  else if(tabP==="ai"){$("#q").focus();}
})();
