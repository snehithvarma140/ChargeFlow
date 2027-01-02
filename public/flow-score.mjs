import {matchingStationConnectors} from "./vehicle-plugs.mjs";

// A transparent directory-based fit score, not a customer rating or operator
// reliability measurement. Never read simulated ports, tariffs or sessions.
export function stationFlowScore(station,spec,requested=""){
 const matching=matchingStationConnectors(station,spec,requested);
 const distance=station?.distanceKm;
 if(!matching.length||typeof distance!=="number"||!Number.isFinite(distance)||distance<0)return null;
 const listedCount=matching.reduce((sum,c)=>sum+(Number.isSafeInteger(c.count)&&c.count>0?c.count:0),0);
 const amenities=station.facilitySource&&Array.isArray(station.amenities)?
  new Set(station.amenities.filter(a=>typeof a==="string"&&a.trim()).map(a=>a.trim().toLowerCase())).size:0;
 const components={
  compatibility:3,
  proximity:4*Math.max(0,1-distance/25),
  capacity:Math.min(2,listedCount*.5),
  amenities:Math.min(1,amenities*.25)
 };
 const score=Math.round(Object.values(components).reduce((sum,value)=>sum+value,0)*10)/10;
 return {score,components,listedCount,amenities};
}
export function createFlowScoreCard(station,spec,requested="",origin={}){
 const result=stationFlowScore(station,spec,requested);
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
 const card=el("section",null,"flow-score-card");
 card.setAttribute("aria-label","FlowScore, estimated station fit");
 const top=el("div",null,"flow-score-top");
 const title=el("div");title.append(el("strong","FlowScore","flow-score-name"),el("small","Estimated fit for your EV","flow-score-subtitle"));
 const value=el("strong",result?result.score.toFixed(1)+" / 10":"Not rated","flow-score-value");
 top.append(title,value);card.append(top);
 if(result){
  const bar=el("div",null,"flow-score-meter");bar.setAttribute("role","meter");bar.setAttribute("aria-label","Estimated station fit");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","10");bar.setAttribute("aria-valuenow",String(result.score));
  const fill=el("span");fill.style.width=(result.score*10)+"%";bar.append(fill);card.append(bar);
  const details=el("details",null,"flow-score-details");details.append(el("summary","How this score is calculated"));
  const location=origin.actual?(origin.stale?"last known GPS":"GPS location"):(origin.name||"selected area")+" reference";
  const items=el("ul");
  for(const [label,points,max] of [
   ["Matching vehicle plugs",result.components.compatibility,3],
   ["Distance from "+location,result.components.proximity,4],
   ["Published matching connector count",result.components.capacity,2],
   ["Source-listed amenities",result.components.amenities,1]
  ])items.append(el("li",label+": "+points.toFixed(1)+" / "+max));
  details.append(items,el("p","Unknown counts or amenities contribute no points. They may still be present."));card.append(details);
 }else card.append(el("small","Confirm a matching plug and location to calculate a score.","flow-score-subtitle"));
 card.append(el("small","Higher = better listed fit. Not a live availability, safety or reliability rating.","flow-score-note"));
 return card;
}
