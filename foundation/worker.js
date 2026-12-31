// Only the public shell. Never cache account, Firestore or OAuth requests.
const name='coachiq-hq-CACHE_VERSION';
const files=['/','/app.js','/style.css','/court-lines.svg','/CoachIQ-Football.xlsx','/CoachIQ-Roster.xlsx','/ipad-check.html'];
self.addEventListener('install',event=>event.waitUntil(
 caches.open(name).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'}))))
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('coachiq-hq-')&&key!==name)await caches.delete(key);
 await clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==location.origin||url.search)return;
 const path=url.pathname==='/index.html'?'/':url.pathname;
 if(files.includes(path))event.respondWith(caches.open(name).then(async cache=>(await cache.match(path))||fetch(event.request)));
});
self.addEventListener('message',event=>{
 if(event.data!=='check-shell'||!event.ports[0])return;
 event.waitUntil((async()=>{
  const cache=await caches.open(name);
  const responses=await Promise.all(files.map(path=>cache.match(path)));
  event.ports[0].postMessage({ready:responses.every(r=>r?.ok)});
 })());
});
