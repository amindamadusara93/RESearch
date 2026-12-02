/* RESearch Service Worker v4: preserves network-first behavior and adds the optional account/settings UI. */
const V="res-v4",SHELL=["./","index.html","manifest.json","icon-192.png","icon-512.png","opensearch.xml","auth-settings.js"];

// Add the head bootstrap before the page's styles run, preventing a saved theme flash.
const THEME_BOOTSTRAP=`<script>(function(){try{var m=localStorage.getItem('research-theme-mode');if(!m)return;var dark=m==='dark'||(m==='device'&&matchMedia('(prefers-color-scheme: dark)').matches);var id=dark?'dark':'light';localStorage.setItem('th',JSON.stringify(id));document.documentElement.setAttribute('data-theme',id)}catch(_){}})();<\/script>`;

async function enhancePage(response){
  if(!response||!response.ok)return response;
  try{
    let html=await response.text();
    if(!html.includes('data-research-auth-settings')){
      html=html.replace(/<head([^>]*)>/i,`<head$1>${THEME_BOOTSTRAP}`);
      html=html.replace(/<\/body>/i,'<script src="auth-settings.js" defer data-research-auth-settings></script></body>');
    }
    const headers=new Headers(response.headers);
    headers.delete("content-length");headers.delete("content-encoding");
    return new Response(html,{status:response.status,statusText:response.statusText,headers});
  }catch(_){return response;}
}

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||u.pathname.endsWith("data.json"))return;
  if(r.mode==="navigate"){
    e.respondWith(fetch(r).then(async res=>{
      const page=await enhancePage(res);
      if(page&&page.ok)caches.open(V).then(c=>c.put("index.html",page.clone())).catch(()=>{});
      return page;
    }).catch(async()=>{
      const cached=await caches.match("index.html");
      return enhancePage(cached);
    }));
    return;
  }
  e.respondWith(fetch(r).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp)).catch(()=>{});}
    return res;
  }).catch(()=>caches.match(r).then(m=>m||caches.match("index.html"))));
});
