const CACHE="chargeflow-offline-v24";
const OFFLINE="/offline.html";
const OFFLINE_ICONS=["/icons/v2/icon-192.png","/icons/v2/icon-80.webp","/icons/v2/icon-160.webp","/icons/v2/icon-240.webp"];
const ICONS=new Set([...OFFLINE_ICONS,"/icons/v2/icon-512.png","/icons/v2/icon-192.webp","/icons/v2/icon-512.webp"]);
self.addEventListener("install",event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll([OFFLINE,"/manifest.webmanifest",...OFFLINE_ICONS]);await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys()){if(key.startsWith("chargeflow-offline-")&&key!==CACHE)await caches.delete(key);}await self.clients.claim();})()));
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET"||new URL(req.url).origin!==self.location.origin)return;
 // Do not cache API responses, user location, booking state, map tiles or stale map content.
 if(req.mode==="navigate"){event.respondWith(fetch(req).catch(()=>caches.match(OFFLINE)));return;}
 // The manifest's larger installation icons are only downloaded if the browser needs them.
 if(ICONS.has(new URL(req.url).pathname)){event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));}
});
