// Independent from reservations, bay occupancy and the demo session ledger.
const MINUTE=60000,HOUR=60*MINUTE,DAY=24*HOUR,MAX_AGE=5*MINUTE;
const validTime=(t,now)=>Number.isSafeInteger(t)&&t>0&&t<=now;
export function formatLastUsed(timestamp,now=Date.now()){
 if(!validTime(timestamp,now))return null;
 const age=now-timestamp;
 if(age<MINUTE)return "Last used less than a minute ago";
 const [n,unit]=age< HOUR?[Math.floor(age/MINUTE),"minute"]:age<DAY?[Math.floor(age/HOUR),"hour"]:[Math.floor(age/DAY),"day"];
 return "Last used "+n+" "+unit+(n===1?"":"s")+" ago";
}
export function activityPresentation(record,now=Date.now()){
 const missing={tone:"unknown",text:"Usage data unavailable",source:"No verified recent usage data from the operator."};
 if(!record||!validTime(record.asOf,now)||now-record.asOf>MAX_AGE||!["operator","estimated"].includes(record.source))return missing;
 if(record.state==="no-recent"&&record.source==="operator"&&record.lastUsedAt===null)
  return {tone:"older",text:"No recent charging activity",source:"Operator reports no charging activity in the past 24 hours."};
 if(record.state!=="available"||!validTime(record.lastUsedAt,record.asOf))return missing;
 const age=now-record.lastUsedAt;
 return {tone:age<HOUR?"recent":age<DAY?"older":"old",text:formatLastUsed(record.lastUsedAt,now),
  source:record.source==="estimated"?"Estimated from reported charging activity.":"Reported by the charging operator."};
}
export function createActivityClient({fetcher=(...args)=>fetch(...args),now=()=>Date.now(),pollMs=30000}={}){
 const entries=new Map();
 function entry(id){
  let value=entries.get(id);
  if(!value){if(entries.size>=100)entries.delete(entries.keys().next().value);value={record:null,checkedAt:-Infinity,pending:null};entries.set(id,value);}
  return value;
 }
 function refresh(id){
  const value=entry(id);if(value.pending)return value.pending;
  if(now()-value.checkedAt<pollMs)return Promise.resolve(value.record);
  value.checkedAt=now();
  value.pending=Promise.resolve().then(()=>fetcher("/api/station-activity?"+new URLSearchParams({stationId:id}),{cache:"no-store",signal:AbortSignal.timeout(7000)}))
   .then(res=>res.ok?res.json():null).then(data=>{value.record=data?.stationId===id?data:null;},()=>{value.record=null;})
   .finally(()=>{value.pending=null;}).then(()=>value.record);
  return value.pending;
 }
 return {refresh,peek:id=>entries.get(id)?.record??null,now};
}
const client=createActivityClient();
function show(node,record,clock){
 const v=activityPresentation(record,clock);
 node.dataset.tone=v.tone;
 if(node.children[1].textContent!==v.text)node.children[1].textContent=v.text;
 if(node.children[2].textContent!==v.source)node.children[2].textContent=v.source;
}
function update(node,activityClient){
 const id=node.dataset.stationId;if(!id)return;
 show(node,activityClient.peek(id),activityClient.now());
 activityClient.refresh(id).then(record=>{if(node.dataset.stationId===id)show(node,record,activityClient.now());});
}
export function createStationActivityIndicator(stationId,{activityClient=client}={}){
 const node=document.createElement("section");node.className="station-activity-indicator";node.dataset.stationId=String(stationId||"");
 node.setAttribute("aria-label","Recent station activity, separate from availability");
 for(const [tag,cls,text] of [["span","station-activity-label","◷ Recent charging activity"],["strong","station-activity-value","Usage data unavailable"],["small","station-activity-source","No verified recent usage data from the operator."],["small","station-activity-note","Usage history only · not current availability"]]){
  const child=document.createElement(tag);child.className=cls;child.textContent=text;node.append(child);
 }
 node.children[1].setAttribute("aria-live","polite");
 update(node,activityClient);return node;
}
export function refreshVisibleStationActivity(root=document,activityClient=client){
 if(root.hidden)return;
 for(const node of root.querySelectorAll(".station-activity-indicator")){
  if(node.closest?.("[hidden]")||node.getClientRects?.().length===0)continue;
  update(node,activityClient);
 }
}
