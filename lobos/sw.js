self.addEventListener('install',e=>{e.waitUntil(caches.open('lobos-v1').then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./seed.json'])).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('lobos-')&&x!=='lobos-v1').map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.includes('/lobos/'))return;
  e.respondWith(Promise.race([
    fetch(e.request).then(r=>{const c=r.clone();caches.open('lobos-v1').then(x=>x.put(e.request,c));return r}),
    new Promise((_,rej)=>setTimeout(rej,2500))
  ]).catch(()=>caches.match(e.request).then(r=>r||fetch(e.request))));
});
