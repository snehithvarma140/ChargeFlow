const CACHE="chargeflow-offline-v1";
const OFFLINE="/offline.html";
self.addEventListener("install",event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll([OFFLINE,"/manifest.webmanifest","/icon-192.png","/icon-512.png"]);await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith("chargeflow-offline-")&&key!==CACHE)await caches.delete(key);}await self.clients.claim();})()));
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET"||new URL(req.url).origin!==self.location.origin)return;
 // Do not cache API responses, user location, booking state, map tiles or stale map content.
 if(req.mode==="navigate"){event.respondWith(fetch(req).catch(()=>caches.match(OFFLINE)));return;}
 if(["/icon-192.png","/icon-512.png"].includes(new URL(req.url).pathname)){event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));}
});
