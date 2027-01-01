// Only an authorized operator feed may supply actual session times. Public
// location listings, demo bookings, payments, reservations and bay simulations
// never enter this data path.
const DAY=86400000,MAX_FEED_AGE=5*60000;
export const validStationId=id=>typeof id==="string"&&/^[A-Za-z0-9][A-Za-z0-9_./:-]{0,127}$/.test(id);
const validTime=(value,upper)=>Number.isSafeInteger(value)&&value>0&&value<=upper;
export const unavailableActivity=stationId=>({stationId,state:"unavailable",lastUsedAt:null,source:null,asOf:null});
export function summarizeStationActivity(stationId,feed,now=Date.now()){
 if(!validStationId(stationId)||!feed||feed.stationId!==stationId||
    !["operator","estimated"].includes(feed.source)||feed.simulated!==false||
    !validTime(feed.asOf,now)||now-feed.asOf>MAX_FEED_AGE||!Array.isArray(feed.sessions))
  return unavailableActivity(stationId);
 let lastUsedAt=null,invalid=false;
 for(const s of feed.sessions){
  if(!s||s.stationId!==stationId||s.simulated!==false||!validTime(s.startedAt,feed.asOf)){
   invalid=true;continue;
  }
  let time;
  if(s.status==="completed"&&validTime(s.endedAt,feed.asOf)&&s.endedAt>=s.startedAt)time=s.endedAt;
  else if(s.status==="active"){
   // A measured charging event, never a planned finish time or current clock.
   if(s.lastActivityAt!=null&&(!validTime(s.lastActivityAt,feed.asOf)||s.lastActivityAt<s.startedAt)){invalid=true;continue;}
   time=s.lastActivityAt??s.startedAt;
  }else{invalid=true;continue;}
  lastUsedAt=Math.max(lastUsedAt??0,time);
 }
 // An invalid row could have been the latest activity. Do not incorrectly
 // describe a partial or malformed feed as the last-known station use.
 if(invalid)return unavailableActivity(stationId);
 if(lastUsedAt!==null)return {stationId,state:"available",lastUsedAt,source:feed.source,asOf:feed.asOf};
 // Absence is only meaningful when the operator explicitly confirms coverage.
 if(feed.source==="operator"&&feed.completeCoverage===true&&validTime(feed.coverageStart,feed.asOf)&&
    feed.coverageStart<=now-DAY)return {stationId,state:"no-recent",lastUsedAt:null,source:feed.source,asOf:feed.asOf};
 return unavailableActivity(stationId);
}
export async function getStationActivity(stationId,{env=process.env,fetcher=fetch,now=Date.now}={}){
 if(!validStationId(stationId))throw Error("Invalid station ID");
 // Optional, server-only endpoint for a future authorized roaming integration.
 // The prototype intentionally has no telemetry credentials or fabricated data.
 if(!env.EVFLOW_STATION_ACTIVITY_API_URL||!env.EVFLOW_STATION_ACTIVITY_API_TOKEN)return unavailableActivity(stationId);
 try{
  const endpoint=new URL(env.EVFLOW_STATION_ACTIVITY_API_URL);
  if(endpoint.protocol!=="https:"||endpoint.username||endpoint.password)return unavailableActivity(stationId);
  endpoint.searchParams.set("stationId",stationId);
  const res=await fetcher(endpoint,{headers:{Accept:"application/json",Authorization:"Bearer "+env.EVFLOW_STATION_ACTIVITY_API_TOKEN},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)});
  if(!res.ok)return unavailableActivity(stationId);
  return summarizeStationActivity(stationId,await res.json(),now());
 }catch{return unavailableActivity(stationId);}
}
