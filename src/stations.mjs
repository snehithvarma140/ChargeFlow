import {normalizeStation,distanceKm} from "./ev.mjs";
import {mergeExtra,addedStations} from "./extra-stations.mjs";
import {companyIdentity,companyMatches} from "../public/operator-company.mjs";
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

// Public directory only. Never returns account, operator billing, bookings or live telemetry.
export function operatorDirectory(companyName){
 const company=companyIdentity(companyName);if(!company)throw Error("Enter a company name.");
 const stations=[...snapshot.stations.filter(s=>s.state==="Andhra Pradesh"),...addedStations].filter(s=>companyMatches(s,company)).map(s=>({
  id:s.id,name:s.name,operator:s.operator||"Unknown",lat:s.lat,lon:s.lon,address:s.address,
  district:s.district||"",city:s.city||"",connectors:s.connectors||[],source:s.source,sourceUrl:s.sourceUrl,
  sourceDataAsOf:s.sourceDataAsOf||null,deploymentStatus:s.deploymentStatus||"listed_not_live_verified",status:"unknown"
 }));
 return {stations,company:stations[0]?.operator||company.name,source:snapshot.source+" + public operator listings",sourceUrl:snapshot.sourceUrl,dataAsOf:snapshot.dataAsOf,coverage:"Company-filtered Andhra Pradesh directory locations, not verified live",occupancy:"Unknown — no operator connection"};
}
