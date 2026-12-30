import {normalizeStation,distanceKm} from "./ev.mjs";
import {mergeExtra} from "./extra-stations.mjs";
import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
const snapshot=JSON.parse(gunzipSync(await readFile(new URL("../data/bee-stations.json.gz",import.meta.url))).toString("utf8"));
const cache=new Map(),ttl=10*60*1000;
export function snapshotStations(lat,lon,radius=15000){
 const origin={lat,lon};return snapshot.stations.filter(s=>distanceKm(origin,s)<=radius/1000);
}
export async function getStations(lat,lon,radius=15000) {
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||!Number.isFinite(radius)||Math.abs(lat)>90||Math.abs(lon)>180||radius<1000||radius>25000) throw Error("Invalid location or search radius.");
 const recorded=mergeExtra(snapshotStations(lat,lon,radius),{lat,lon},radius/1000);
 if(recorded.length) return {stations:recorded,source:snapshot.source+" + public operator listings",sourceUrl:snapshot.sourceUrl,fetchedAt:snapshot.retrievedAt,dataAsOf:snapshot.dataAsOf,coverage:snapshot.snapshotLabel,occupancy:"Unknown — no operator connection",snapshot:true,cached:false};
 const key=[lat.toFixed(3),lon.toFixed(3),radius].join(",");
 const cached=cache.get(key);if(cached&&Date.now()-cached.time<ttl)return {...cached.result,cached:true};
 const query=`[out:json][timeout:18];nwr["amenity"="charging_station"](around:${Math.round(radius)},${lat.toFixed(5)},${lon.toFixed(5)});out center meta;`;
 for(const endpoint of ["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]){
  try{
   const resp=await fetch(endpoint+"?"+new URLSearchParams({data:query}),{headers:{"User-Agent":"ChargeFlow-StudentPrototype/0.1 (https://github.com/snehithvarma140/ChargeFlow)"},signal:AbortSignal.timeout(18000)});
   if(!resp.ok)throw Error("Source unavailable");
   const payload=await resp.json();if(!Array.isArray(payload.elements)||payload.remark)throw Error("Incomplete response");
   const result={stations:mergeExtra(payload.elements.map(normalizeStation).filter(Boolean),{lat,lon},radius/1000),source:"OpenStreetMap contributors via Overpass",fetchedAt:new Date().toISOString(),occupancy:"Unknown — no operator connection",cached:false};
   if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{time:Date.now(),result});return result;
  }catch(err){console.warn("Charging source unavailable:",err.message);}
 }
 if(cached)return {...cached.result,cached:true,stale:true};
 throw Error("Public map service temporarily unavailable for this location. Try a supported Andhra Pradesh city.");
}
