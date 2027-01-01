import {activityPresentation} from "./station-activity.mjs";
export const EMPTY_STATION_FILTER=Object.freeze({network:"",connector:"",activity:""});
const key=v=>String(v??"").trim().toLowerCase();
export function stationFilterOptions(stations,field){
 const values=new Map();
 for(const station of stations){
  const candidates=field==="network"?[station.operator||"Unknown"]:(station.connectors||[]).map(c=>c.type).filter(Boolean);
  for(const value of candidates){const k=key(value);if(k&&!values.has(k))values.set(k,String(value));}
 }
 return [...values].sort((a,b)=>a[1].localeCompare(b[1]));
}
export function stationMatchesFilters(station,filters=EMPTY_STATION_FILTER,records=new Map(),now=Date.now()){
 if(filters.network&&key(station.operator||"Unknown")!==filters.network)return false;
 if(filters.connector&&!(station.connectors||[]).some(c=>key(c.type)===filters.connector))return false;
 if(!filters.activity)return true;
 if(!records.has(station.id))return false; // pending is not confirmed unavailable
 const p=activityPresentation(records.get(station.id),now);
 if(filters.activity==="recent")return p.tone==="recent";
 if(filters.activity==="older")return p.tone==="old"||(p.tone==="older"&&p.text.startsWith("Last used"));
 if(filters.activity==="none")return p.text==="No recent charging activity";
 if(filters.activity==="unknown")return p.tone==="unknown";
 return false;
}
export async function loadStationActivityBatch(ids,{fetcher=fetch}={}){
 const unique=[...new Set(ids.filter(Boolean))],records=new Map();
 // A bounded request includes only public station IDs, never location or owner records.
 for(let i=0;i<unique.length;i+=25){
  const chunk=unique.slice(i,i+25);
  let list=[];
  try{const res=await fetcher("/api/station-activity?"+new URLSearchParams({stationIds:chunk.join(",")}),{cache:"no-store",signal:AbortSignal.timeout(8000)});if(res.ok){const data=await res.json();if(Array.isArray(data.stations))list=data.stations;}}catch{}
  const byId=new Map(list.map(item=>[item?.stationId,item]));
  for(const id of chunk)records.set(id,byId.get(id)||null);
 }
 return records;
}
