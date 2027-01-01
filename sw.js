// Network first, so updates show up as soon as the phone is online; the cache is the offline fallback.
const C='manaduit-v78';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','travel.js','plans.js','manifest.webmanifest','icon-192.png','apple-touch-icon.png'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(/version\.json$/.test(u.pathname))return; // always straight from the network, never stored
  // the app's own pages are always asked for fresh, past any server-side caching
  const own=/\/$|index\.html$|travel\.js$|plans\.js$/.test(u.pathname),key=u.origin+u.pathname;let req=e.request;
  if(own){const f=new URL(u);f.searchParams.set('_sw',Date.now());req=new Request(f,{cache:'no-store'})}
  e.respondWith(fetch(req,own?undefined:{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(key,k))}return r})
    .catch(()=>caches.match(key).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))))});
