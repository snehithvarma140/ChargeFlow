import { CITIES,distanceKm } from "./ev.mjs";
import { CONNECTORS } from "./trip-planner.mjs";

const el=(tag,text,cls)=>{
 const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;
};
const button=(text,fn,cls="btn clear")=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;};
function inputField(form,label,name,{type="number",placeholder="",min,max,step,value="",required=true}={}){
 const row=el("label",null,"trip-field");row.append(el("span",label));
 const input=el("input");input.name=name;input.type=type;input.placeholder=placeholder;input.required=required;
 if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step;input.value=value;
 row.append(input);form.append(row);return input;
}
function selectField(form,label,name,options,value=""){
 const row=el("label",null,"trip-field");row.append(el("span",label));
 const field=el("select");field.name=name;field.required=true;
 for(const [v,t] of options){const o=el("option",t);o.value=v;field.append(o);}
 field.value=value;row.append(field);form.append(row);return field;
}
function duration(mins){const n=Math.round(mins),h=Math.floor(n/60),m=n%60;return h? h+" hr "+m+" min":m+" min";}
function km(n){return Number(n).toLocaleString("en-IN",{maximumFractionDigits:1})+" km";}
function notice(text,kind="note"){return el("p",text,"trip-notice "+kind);}
function stat(title,value){const item=el("div",null,"trip-stat");item.append(el("small",title),el("strong",value));return item;}
function connectorText(s){return (s.connectors??[]).map(c=>c.type+(c.power?" · "+c.power:"")).join(", ")||"Connector not listed";}
let memory=null;
export function clearTrip(){memory=null;}
function sameJourney(origin,profile){
 return memory&&distanceKm(memory.origin,origin)<1&&memory.origin.actual===origin.actual&&memory.vehicle===(profile?.type??"")+":"+(profile?.brand??"");
}

function stationCard(s,index,ctx,planned=true){
 const item=el("article",null,"trip-stop");
 const number=el("div",planned?String(index+1):"↗","trip-stop-dot");number.setAttribute("aria-hidden","true");
 const content=el("div",null,"trip-stop-content");
 const heading=el("div",null,"trip-stop-head");
 heading.append(el("span",s.compatibility==="matches"?"Listed connector match":"Connector unverified","trip-badge "+(s.compatibility==="matches"?"match":"unknown")));
 if(planned)heading.append(el("span","Est. "+duration(s.etaMinutes)+" after departure","trip-small"));
 content.append(heading,el("h3",s.name),el("p",s.address||"Address not listed","muted"));
 content.append(el("p",km(s.alongKm)+" along route · "+km(s.offRouteKm)+" straight-line from route","trip-meta"));
 if(planned)content.append(el("p","Estimated leg: "+km(s.estimatedLegKm)+". Check actual energy use, access and availability.","trip-small"));
 content.append(el("p",connectorText(s),"trip-connector"));
 const actions=el("div",null,"trip-actions");
 actions.append(button("View demo slots",()=>ctx.openStation?.(s),"btn primary"));
 if(ctx.showFeature)actions.append(button("Facilities",()=>ctx.showFeature("facilities",s)));
 if(/^https:\/\//.test(s.sourceUrl||"")){
  const a=el("a","Source ↗","trip-source");a.href=s.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";actions.append(a);
 }
 content.append(actions);item.append(number,content);return item;
}
function renderResult(box,plan,ctx,origin,destination){
 box.replaceChildren();
 const title=el("div",null,"trip-result-title");
 title.append(el("div",null,"trip-route-line"));
 title.firstChild.append(el("strong",origin.name||"Starting location"),el("span"," → "),el("strong",destination.name));
 title.append(button("View route on map",()=>ctx.showRoute?.(plan.route),"btn clear"));box.append(title);
 const stats=el("div",null,"trip-stats");
 stats.append(stat("Driving distance",km(plan.route.distanceKm)),stat("Drivetime estimate",duration(plan.route.durationMinutes)),stat("Suggested charge stops",String(plan.stops.length)));
 box.append(stats);
 box.append(notice("Range planning uses 80% of the distances you entered, with an extra approximate detour allowance. Real driving distance to a charger, charging time, traffic, weather and battery state can differ. Keep your own safety reserve and verify before travel."));
 if(plan.status==="gap")box.append(notice(plan.gap.message+(plan.stops.length?" Last reachable listed stop is about "+km(plan.gap.lastReachableKm)+" along the route; "+km(plan.gap.estimatedRemainingKm)+" remains.":" No listed compatible or unverified stop is within your conservative starting range.")+" Find confirmed chargers or choose another route.","warn"));
 else if(plan.status==="conditional")box.append(notice("Conditional plan only: one or more stops need connector confirmation. Check with each operator before departure.","warn"));
 else if(plan.status==="direct")box.append(notice("No charge stop needed by your entered estimate. Confirm your actual usable range and keep a backup charger.","good"));
 else box.append(notice("Estimated route with listed connector matches. Availability, road access and slot bookings are not verified.","good"));
 if(plan.stops.length){
  box.append(el("h2",plan.status==="gap"?"Partial charging suggestions":"Suggested charging stops","trip-section-title"));
  const list=el("div",null,"trip-stops");plan.stops.forEach((s,i)=>list.append(stationCard(s,i,ctx,true)));box.append(list);
  box.append(notice("Arrival estimates include 30 minutes for each earlier charge stop as an illustration only. Slot availability and charge duration are not live. The station screen shows local demo reservations, not bookings accepted by an operator."));
 }
 if(plan.candidates.length){
  const details=el("details",null,"trip-other");
  details.append(el("summary","Other listed route-side chargers ("+plan.candidates.length+")"));
  details.append(notice("Alternatives are directory listings, not an established reachable path. Use your actual range and route navigation to confirm."));
  plan.candidates.forEach((s,i)=>details.append(stationCard(s,i,ctx,false)));box.append(details);
 }
 else if(!plan.stops.length)box.append(notice("No matching charging point was found in this selected route corridor. This is not proof that no charger exists."));
 box.append(el("p",plan.coverage+" Route: OSRM / OpenStreetMap; no live traffic. Booking, payment and operator occupancy are not connected.","trip-footer"));
}

export function renderTrip(container,ctx) {
 let controller=null,disposed=false;
 const origin=ctx.getOrigin?.(),profile=ctx.getProfile?.();
 const wrap=el("div",null,"trip-page");
 const heading=el("header",null,"trip-heading");
 heading.append(el("span","PLAN AHEAD","eyebrow"),el("h1","Your next journey."),el("p","Build a charging plan using actual road routes and published charger locations.","muted"));
 wrap.append(heading);
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)){
  wrap.append(notice("Return to the map and choose a starting location first.","warn"));container.replaceChildren(wrap);return ()=>{};
 }
 if(!sameJourney(origin,profile))memory=null;
 const values=memory?.values??{};
 const form=el("form",null,"trip-form");
 const current=el("div",null,"trip-origin");current.append(el("span","●","trip-origin-dot"));
 const text=el("div");text.append(el("small",origin.actual?"YOUR CURRENT LOCATION":"CITY REFERENCE · LIVE GPS UNAVAILABLE"),el("strong",origin.name||"Current location"),el("span",origin.lat.toFixed(4)+", "+origin.lon.toFixed(4),"muted"));current.append(text);form.append(current);
 if(!origin.actual)form.append(notice("The starting point is a city reference, not your confirmed position. Return to the map to refresh GPS if needed.","warn"));
 const fields=el("div",null,"trip-fields");form.append(fields);
 const destination=selectField(fields,"Destination","destination",[["","Select a destination"],...Object.entries(CITIES).map(([k,c])=>[k,c.name]),["custom","Enter destination coordinates"]],values.destination||"");
 const coords=el("div",null,"trip-fields trip-coords");coords.hidden=destination.value!=="custom";form.append(coords);
 const latitude=inputField(coords,"Destination latitude","lat",{placeholder:"17.6868",step:"any",min:6,max:38,value:values.lat??"",required:destination.value==="custom"});
 const longitude=inputField(coords,"Destination longitude","lon",{placeholder:"83.2185",step:"any",min:67,max:98,value:values.lon??"",required:destination.value==="custom"});
 destination.onchange=()=>{const custom=destination.value==="custom";coords.hidden=!custom;latitude.required=longitude.required=custom;latitude.disabled=longitude.disabled=!custom;};
 destination.onchange();
 const energy=el("div",null,"trip-fields");form.append(energy);
 const range=inputField(energy,"Remaining driving range (km)","currentRange",{placeholder:"e.g. 120",min:5,max:1000,step:1,value:values.currentRange??""});
 const charged=inputField(energy,"Range after charging (km)","chargedRange",{placeholder:"e.g. 220",min:5,max:1000,step:1,value:values.chargedRange??""});
 const connector=selectField(energy,"Vehicle connector","connector",[["","Select your connector"],...CONNECTORS.map(c=>[c,c])],values.connector??"");
 form.append(el("p","Enter the range shown by your vehicle, or a conservative estimate based on its manual. Do not assume any charger fits your EV. "+(profile?.brand?"Vehicle: "+profile.brand+".":""),"trip-small"),el("p","Route calculation sends your selected start and destination coordinates to the OSRM routing service. This plan is held in this tab, not saved to an EVFlow account.","trip-small"));
 const submit=el("button","Plan charging stops →","btn primary wide");submit.type="submit";form.append(submit);
 const result=el("div",null,"trip-results");result.setAttribute("aria-live","polite");
 wrap.append(form,result);container.replaceChildren(wrap);
 if(memory?.plan)renderResult(result,memory.plan,ctx,memory.origin,memory.destination);
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!form.reportValidity())return;
  const actualOrigin=ctx.getOrigin?.()??origin;
  const dest=destination.value==="custom"?{name:"Selected coordinates",lat:Number(latitude.value),lon:Number(longitude.value)}:CITIES[destination.value];
  if(!dest||!Number.isFinite(dest.lat)||!Number.isFinite(dest.lon)||distanceKm(actualOrigin,dest)<.2){result.replaceChildren(notice("Choose a destination different from the start.","warn"));return;}
  if(controller)controller.abort();controller=new AbortController();const active=controller;
  submit.disabled=true;submit.textContent="Checking route and chargers…";result.replaceChildren(notice("Getting the driving route and comparing listed stops with your entered range."));
  const q=new URLSearchParams({aLat:actualOrigin.lat,aLon:actualOrigin.lon,bLat:dest.lat,bLon:dest.lon,currentRange:range.value,chargedRange:charged.value,connector:connector.value});
  try{
   const res=await fetch("/api/trip?"+q,{signal:active.signal,cache:"no-store",credentials:"same-origin"});
   const plan=await res.json();if(!res.ok)throw Error(plan.error||"Trip planning unavailable.");
   if(disposed||active!==controller)return;
   if(!plan.route||!Array.isArray(plan.stops)||!Array.isArray(plan.candidates))throw Error("Trip planning returned an incomplete result.");
   memory={plan,origin:actualOrigin,destination:dest,vehicle:(profile?.type??"")+":"+(profile?.brand??""),values:{destination:destination.value,lat:latitude.value,lon:longitude.value,currentRange:range.value,chargedRange:charged.value,connector:connector.value}};
   renderResult(result,plan,ctx,actualOrigin,dest);
   result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
  }catch(e){if(!disposed&&active===controller&&e.name!=="AbortError")result.replaceChildren(notice(e.message||"Trip planning unavailable. Try again.","warn"));}
  finally{if(!disposed&&active===controller){submit.disabled=false;submit.textContent="Plan charging stops →";}}
 };
 return ()=>{disposed=true;controller?.abort();};
}
