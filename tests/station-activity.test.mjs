import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {summarizeStationActivity,getStationActivity} from "../src/station-activity.mjs";
import handler from "../api/station-activity.js";
import {formatLastUsed,activityPresentation,createActivityClient,createStationActivityIndicator,refreshVisibleStationActivity} from "../public/station-activity.mjs";
const now=Date.UTC(2027,0,1,16),stationId="operator-voltran-rajanagaram",hour=3600000,min=60000,day=24*hour;
const feed=(sessions=[],overrides={})=>({stationId,source:"operator",simulated:false,asOf:now,completeCoverage:true,coverageStart:now-2*day,sessions,...overrides});
const session=(status,startedAt,other={})=>({stationId,simulated:false,status,startedAt,...other});
const active=session("active",now-20*min,{lastActivityAt:now-7*min});
const completed=session("completed",now-2*hour,{endedAt:now-hour});
test("actual completed and active sessions choose latest measured timestamp, not reservations or estimated end",()=>{
 const result=summarizeStationActivity(stationId,feed([completed,active]),now);
 assert.equal(result.state,"available");assert.equal(result.lastUsedAt,now-7*min);
 assert.equal(summarizeStationActivity(stationId,feed([session("active",now-3*hour,{plannedEnd:now+hour})]),now).lastUsedAt,now-3*hour);
 assert.equal(summarizeStationActivity(stationId,feed([completed]),now).lastUsedAt,now-hour);
 assert.deepEqual(Object.keys(result).sort(),["asOf","lastUsedAt","source","state","stationId"]);
});
test("missing, demo, wrong-station, malformed, future, stale and reservation data do not create real history",()=>{
 for(const input of [null,feed([],{simulated:true}),feed([],{stationId:"another-station"}),feed([session("reserved",now-1)]), feed([{...active,simulated:true}]),feed([{...active,simulated:undefined}]),feed([{...active,stationId:"different-network"}]),feed([{...active,lastActivityAt:now+1}]),feed([{...completed,endedAt:now-3*hour}]),feed([completed],{asOf:now-6*min}),feed([active,{status:"completed"}])]){
  const r=summarizeStationActivity(stationId,input,now);assert.equal(r.state,"unavailable");assert.equal(r.lastUsedAt,null);
 }
});
test("absence of activity requires genuine operator coverage, not empty or estimated results",()=>{
 assert.equal(summarizeStationActivity(stationId,feed([]),now).state,"no-recent");
 for(const overrides of [{completeCoverage:false},{coverageStart:now-23*hour},{source:"estimated"}])assert.equal(summarizeStationActivity(stationId,feed([],overrides),now).state,"unavailable");
 assert.equal(summarizeStationActivity(stationId,feed([active],{source:"estimated"}),now).source,"estimated");
});
test("human readable time and distinct neutral activity palette, including estimate and unavailable text",()=>{
 assert.equal(formatLastUsed(now-7*min,now),"Last used 7 minutes ago");
 assert.equal(formatLastUsed(now-hour,now),"Last used 1 hour ago");
 assert.equal(formatLastUsed(now-3*hour,now),"Last used 3 hours ago");
 assert.equal(formatLastUsed(now-2*day,now),"Last used 2 days ago");
 assert.equal(formatLastUsed(now,now),"Last used less than a minute ago");assert.equal(formatLastUsed(now+1,now),null);
 const present=(timestamp,source="operator")=>activityPresentation({state:"available",source,asOf:now,lastUsedAt:timestamp},now);
 assert.equal(present(now-7*min).tone,"recent");assert.equal(present(now-3*hour).tone,"older");assert.equal(present(now-2*day).tone,"old");
 assert.match(present(now-7*min,"estimated").source,/Estimated/);
 assert.equal(activityPresentation(null,now).text,"Usage data unavailable");
 assert.equal(activityPresentation(summarizeStationActivity(stationId,feed(),now),now).text,"No recent charging activity");
 assert.equal(activityPresentation({state:"available",source:"operator",asOf:now-6*min,lastUsedAt:now-7*min},now).text,"Usage data unavailable");
});
test("operator adapter is opt-in, does not call an external endpoint without credentials, and returns station-only metadata",async()=>{
 let calls=0;
 const fetcher=async(url,options)=>{calls++;assert.equal(url.protocol,"https:");assert.equal(url.searchParams.get("stationId"),stationId);assert.equal(options.headers.Authorization,"Bearer test-token");assert.equal(options.redirect,"error");return {ok:true,json:async()=>feed([active])};};
 const no=await getStationActivity(stationId,{env:{},fetcher,now:()=>now});assert.equal(no.state,"unavailable");assert.equal(calls,0);
 const yes=await getStationActivity(stationId,{env:{EVFLOW_STATION_ACTIVITY_API_URL:"https://example.invalid/authorized-activity",EVFLOW_STATION_ACTIVITY_API_TOKEN:"test-token"},fetcher,now:()=>now});assert.equal(calls,1);assert.equal(yes.lastUsedAt,now-7*min);
 assert.equal((await getStationActivity(stationId,{env:{EVFLOW_STATION_ACTIVITY_API_URL:"http://example.invalid/",EVFLOW_STATION_ACTIVITY_API_TOKEN:"test-token"},fetcher,now:()=>now})).state,"unavailable");assert.equal(calls,1);
});
test("API method and station ID validation; no data by default",async()=>{
 const state={headers:{}};const res={setHeader:(k,v)=>state.headers[k]=v,status:v=>{state.code=v;return res},json:v=>{state.data=v;return res}};
 await handler({method:"POST",query:{stationId}},res);assert.equal(state.code,405);
 await handler({method:"GET",query:{stationId:["first","second"]}},res);assert.equal(state.code,400);
 await handler({method:"GET",query:{stationId:"node/123"}},res);assert.equal(state.code,200);assert.equal(state.data.stationId,"node/123");assert.equal(state.headers["Cache-Control"],"private, no-store");
});
test("UI shares requests across detail and slot views, rerenders relative age and refreshes when new operator activity arrives",async()=>{
 let clock=now,calls=0,record={stationId,state:"available",source:"operator",lastUsedAt:now-7*min,asOf:now};
 const c=createActivityClient({now:()=>clock,fetcher:async()=>{calls++;return {ok:true,json:async()=>record};}});
 const old=globalThis.document;
 class Node {constructor(){this.children=[];this.dataset={};this.textContent="";}append(n){this.children.push(n);}setAttribute(){}}
 globalThis.document={createElement:()=>new Node()};
 try{
  const detail=createStationActivityIndicator(stationId,{activityClient:c}),slot=createStationActivityIndicator(stationId,{activityClient:c});
  await c.refresh(stationId);await new Promise(r=>setImmediate(r));
  assert.equal(calls,1);for(const n of [detail,slot]){assert.equal(n.children[1].textContent,"Last used 7 minutes ago");assert.equal(n.dataset.tone,"recent");assert.match(n.children[3].textContent,/not current availability/);}
  clock+=min;record={...record,lastUsedAt:now+min,asOf:clock};
  refreshVisibleStationActivity({querySelectorAll:()=>[detail,slot]},c);await c.refresh(stationId);await new Promise(r=>setImmediate(r));
  assert.equal(calls,2);assert.equal(detail.children[1].textContent,"Last used less than a minute ago");
  clock+=min;record=null;refreshVisibleStationActivity({querySelectorAll:()=>[detail,slot]},c);await c.refresh(stationId);await new Promise(r=>setImmediate(r));
  assert.equal(slot.children[1].textContent,"Usage data unavailable");
 }finally{globalThis.document=old;}
});
test("detail and reservation actions mount the indicator without changing availability calculation",()=>{
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 const journey=readFileSync(new URL("../public/journey.mjs",import.meta.url),"utf8");
 assert.match(app,/box\.append\(location,createStationActivityIndicator\(s\.id\)\)/);
 assert.match(app,/30-minute sample slots · IST","muted"\),createStationActivityIndicator\(s\.id\)/);
 assert.match(app,/free\+" of "\+ports\.length\+" bays free"/);
 assert.match(journey,/state==="reserved"\|\|state==="charging"\)c\.append\(createStationActivityIndicator\(b\.stationId\)\)/);
});
