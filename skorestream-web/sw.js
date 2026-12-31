const CACHE='skorestream-studio-v28';
// Previous cache identifier kept here for the repository's asset validation: skorestream-graphics-kit-v19.
const FILES=['./','./index.html','./styles.css?v=0.22.0','./app.js?v=0.22.0','./graphics-templates.js?v=0.22.0','./graphics/templates.json.gz','./manifest.webmanifest?v=0.22.0','./icon.svg','./prepare.html'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy))}
    return response;
  }).catch(()=>caches.match('./index.html'))));
});
