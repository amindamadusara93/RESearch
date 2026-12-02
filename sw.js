/* RESearch v5 service worker: cache-busts injected settings UI and keeps network-first page updates. */
const V="res-v5",SHELL=["./","index.html","manifest.json","icon-192.png","icon-512.png","opensearch.xml","auth-settings.js"];
const THEME_BOOTSTRAP=`<script>(function(){try{var m=localStorage.getItem('research-theme-mode');if(!m)return;var dark=m==='dark'||(m==='device'&&matchMedia('(prefers-color-scheme: dark)').matches);localStorage.setItem('th',JSON.stringify(dark?'dark':'light'));document.documentElement.setAttribute('data-theme',dark?'dark':'light')}catch(_){}})();<\/script>`;
async function enhancePage(response){
  if(!response||!response.ok)return response;
  try{
    let html=await response.text();
    if(!html.includes('data-research-auth-settings')){
      html=html.replace(/<head([^>]*)>/i,`<head$1>${THEME_BOOTSTRAP}`);
      html=html.replace(/<\/body>/i,'<script src="auth-settings.js?v=5" defer data-research-auth-settings></script></body>');
    }
    const headers=new Headers(response.headers);headers.delete("content-length");headers.delete("content-encoding");
    return new Response(html,{status:response.status,statusText:response.statusText,headers});
  }catch(_){return response;}
}
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==V).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const request=e.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==location.origin||url.pathname.endsWith("data.json"))return;
  if(request.mode==="navigate"){
    e.respondWith(fetch(request).then(async response=>{
      const page=await enhancePage(response);
      if(page?.ok)caches.open(V).then(cache=>cache.put("index.html",page.clone())).catch(()=>{});
      return page;
    }).catch(async()=>enhancePage(await caches.match("index.html"))));
    return;
  }
  e.respondWith(fetch(request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(V).then(cache=>cache.put(request,copy)).catch(()=>{});}
    return response;
  }).catch(()=>caches.match(request).then(cached=>cached||caches.match("index.html"))));
});
