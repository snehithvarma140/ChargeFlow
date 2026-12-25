import {normalizeStation} from "./ev.mjs";
const cache=new Map();
const ttl=10*60*1000;
export async function getStations(lat,lon,radius=15000) {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||radius<1000||radius>25000) throw Error("Invalid location or search radius.");
  const key=[lat.toFixed(3),lon.toFixed(3),radius].join(",");
  const cached=cache.get(key);
  if(cached&&Date.now()-cached.time<ttl) return {...cached.result,cached:true};
  const query=`[out:json][timeout:18];nwr["amenity"="charging_station"](around:${Math.round(radius)},${lat.toFixed(5)},${lon.toFixed(5)});out center meta;`;
  const endpoints=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"];
  for (const endpoint of endpoints) {
    try {
      const resp=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","User-Agent":"ChargeFlow-StudentPrototype/0.1"},body:new URLSearchParams({data:query}),signal:AbortSignal.timeout(23000)});
      if(!resp.ok) throw Error("Source unavailable");
      const payload=await resp.json();
      if(!Array.isArray(payload.elements)||payload.remark) throw Error("Incomplete response");
      const stations=payload.elements.map(normalizeStation).filter(Boolean);
      const result={stations,source:"OpenStreetMap contributors via Overpass",fetchedAt:new Date().toISOString(),occupancy:"Not provided by this source",cached:false};
      if(cache.size>=100) cache.delete(cache.keys().next().value);
      cache.set(key,{time:Date.now(),result});
      return result;
    } catch (err) { console.warn("Charging source unavailable:",err.message); }
  }
  if(cached) return {...cached.result,cached:true,stale:true};
  throw Error("Charging-station data provider is temporarily unavailable. Try another city or again later.");
}
