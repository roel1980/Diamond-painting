const version='lumina-diamonds-v20';
const list=['./','./index.html','./account.html','./style.css','./pattern.js','./gems.js','./studio.js','./gpu.js','./firebase-config.js','./account.js','./firebase.js','./show.js','./app.js','./gallery.webp','./gem.svg','./400.woff','./700.woff','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 await cache.addAll(list.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('lumina-diamonds-')&&key!==version)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&event.request.url.startsWith(self.registration.scope))
  event.respondWith(caches.open(version).then(async c=>await c.match(event.request,{ignoreSearch:true})||fetch(event.request)));
});
