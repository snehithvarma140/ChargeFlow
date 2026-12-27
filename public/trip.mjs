import { CITIES,distanceKm } from "./ev.mjs";
import { CONNECTORS, demoTripAssumptions, routeCandidates, routeSchematic } from "./trip-planner.mjs";
import { careMatches } from "./care.mjs";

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
function vehicleKey(profile,model=""){return (profile?.type??"")+":"+(profile?.brand??"")+":"+String(model??"");}
function sameJourney(origin,profile,model){
 return memory&&distanceKm(memory.origin,origin)<1&&memory.origin.actual===origin.actual&&memory.vehicle===vehicleKey(profile,model);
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
function svg(tag,attrs={}){
 const x=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));
 return x;
}
function routeVisual(plan,origin,destination){
 const card=el("figure",null,"trip-visual");
 const head=el("div",null,"trip-visual-head");
 head.append(el("span","ROUTE OVERVIEW","trip-overline"),el("span",plan.status==="gap"?"Coverage incomplete":"Planning estimate","trip-visual-chip"));
 card.append(head);
 const diagram=routeSchematic(plan.route,plan.stops,plan.status==="gap"?plan.gap.lastReachableKm:null);
 const graphic=svg("svg",{viewBox:"0 0 680 240",role:"img","aria-label":"Schematic from "+(origin.name||"starting location")+" through "+plan.stops.length+" estimated charging stops to "+destination.name});
 graphic.classList.add("trip-route-graphic");
 const pattern=svg("defs"),grid=svg("pattern",{id:"trip-grid",width:32,height:32,patternUnits:"userSpaceOnUse"});grid.append(svg("circle",{cx:2,cy:2,r:1,fill:"currentColor",opacity:".19"}));pattern.append(grid);graphic.append(pattern,svg("rect",{width:680,height:240,fill:"url(#trip-grid)"}));
 graphic.append(svg("path",{d:diagram.path,class:"trip-route-shadow"}),svg("path",{d:diagram.path,class:"trip-route-base"}));
 if(diagram.plannedPath)graphic.append(svg("path",{d:diagram.plannedPath,pathLength:100,class:"trip-route-active"}));
 function marker(point,kind,i){
  const g=svg("g",{transform:"translate("+point.x+" "+point.y+")",class:"trip-route-point "+kind});
  const inner=svg("g",{class:"trip-route-dot"});
  inner.style.setProperty("--point-delay",(i*.17+.35)+"s");
  inner.append(svg("circle",{r:kind==="stop"?20:18,class:"trip-marker-halo"}),svg("circle",{r:kind==="stop"?13:10,class:"trip-marker-core"}));
  if(kind==="stop"){const n=svg("text",{x:0,y:4,"text-anchor":"middle",class:"trip-marker-number"});n.textContent=String(point.number);inner.append(n);}
  if(kind==="destination")inner.append(svg("path",{d:"M-4 4V-6H6L2-2H-4",class:"trip-marker-flag"}));
  g.append(inner);graphic.append(g);
 }
 marker(diagram.start,"start",0);diagram.stops.forEach((s,i)=>marker(s,"stop",i+1));marker(diagram.end,"destination",diagram.stops.length+1);
 card.append(graphic);
 const caption=el("figcaption",null,"trip-visual-caption");
 const from=el("div",null,"trip-visual-endpoint"),to=el("div",null,"trip-visual-endpoint trip-visual-finish");
 from.append(el("small","START"),el("strong",origin.name||"Your current location"));
 const centre=el("span",plan.stops.length+" charging stop"+(plan.stops.length===1?"":"s"),"trip-visual-legend");
 to.append(el("small","DESTINATION"),el("strong",destination.name));
 caption.append(from,centre,to);card.append(caption,el("p","Route-derived schematic. Numbered points correspond to the suggested charging stops; use the map for actual navigation.","trip-visual-note"));
 return card;
}
async function appendCare(box,plan,ctx,origin,profile){
 if(!profile)return;
 try{
  const response=await fetch("/care-data.json",{cache:"default",credentials:"same-origin"});
  if(!response.ok)return;const data=await response.json();
  if(!box.isConnected)return;
  const relevant=(data.places??[]).filter(p=>careMatches(p,profile));
  const locations=routeCandidates(plan.route,relevant,"Other / unknown",origin).filter(x=>x.kind==="service"||x.kind==="repair").sort((a,b)=>a.offRouteKm-b.offRouteKm).slice(0,4);
  if(!locations.length)return;
  const section=el("details",null,"trip-other trip-care");section.append(el("summary","Optional care along your route ("+locations.length+")"),notice("No service requirement inferred. These are relevant listed workshops near the route, should you need assistance. Verify vehicle model, work, opening hours and capacity before a visit."));
  for(const p of locations){const item=el("article",null,"trip-stop"),content=el("div",null,"trip-stop-content");content.append(el("span",p.kind==="service"?"Brand service centre":"General repair · basic work","trip-badge"),el("h3",p.name),el("p",p.address||"Address not listed","muted"),el("p",km(p.alongKm)+" along route · "+km(p.offRouteKm)+" straight-line from route","trip-meta"));const actions=el("div",null,"trip-actions");if(ctx.openCare)actions.append(button("Open on map",()=>ctx.openCare(p)));if(/^https:\/\//.test(p.sourceUrl||"")){const a=el("a","Listing ↗","trip-source");a.href=p.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";actions.append(a);}content.append(actions);item.append(content);section.append(item);}
  if(box.isConnected)box.append(section);
 }catch{}
}
function renderResult(box,plan,ctx,origin,destination,profile,assumptions){
 box.replaceChildren();
 const title=el("div",null,"trip-result-title");
 title.append(el("div",null,"trip-route-line"));
 title.firstChild.append(el("strong",origin.name||"Starting location"),el("span"," → "),el("strong",destination.name));
 title.append(button("View route on map",()=>ctx.showRoute?.(plan.route),"btn clear"));box.append(title);
 const stats=el("div",null,"trip-stats");
 stats.append(stat("Driving distance",km(plan.route.distanceKm)),stat("Drivetime estimate",duration(plan.route.durationMinutes)),stat("Suggested charge stops",String(plan.stops.length)));
 box.append(routeVisual(plan,origin,destination),stats);
 box.append(notice("Planning inputs: "+km(assumptions.currentRange)+" remaining range · "+km(assumptions.chargedRange)+" range after a charge · "+assumptions.connector+". Demo or manually changed assumptions, not vehicle telemetry."));
 box.append(notice("Range planning uses 80% of the assumed driving ranges, with an extra approximate detour allowance. Real driving distance to a charger, charging time, traffic, weather and battery state can differ. Keep your own safety reserve and verify before travel."));
 if(plan.status==="gap")box.append(notice(plan.gap.message+(plan.stops.length?" Last reachable listed stop is about "+km(plan.gap.lastReachableKm)+" along the route; "+km(plan.gap.estimatedRemainingKm)+" remains.":" No listed compatible or unverified stop is within your conservative starting range.")+" Find confirmed chargers or choose another route.","warn"));
 else if(plan.status==="conditional")box.append(notice("Conditional plan only: one or more stops need connector confirmation. Check with each operator before departure.","warn"));
 else if(plan.status==="direct")box.append(notice("No charge stop needed by the planning estimate. Confirm your actual usable range and keep a backup charger.","good"));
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
 const careSlot=el("div");box.append(careSlot);void appendCare(careSlot,plan,ctx,origin,profile);
}

export function renderTrip(container,ctx) {
 let controller=null,disposed=false;
 const origin=ctx.getOrigin?.(),profile=ctx.getProfile?.();
 const wrap=el("div",null,"trip-page");
 const heading=el("header",null,"trip-heading");
 heading.append(el("span","PLAN AHEAD","eyebrow"),el("h1","Your next journey."),el("p","Choose where you want to go. EVFlow estimates your route and charging stops.","muted"));
 wrap.append(heading);
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)){
  wrap.append(notice("Return to the map and choose a starting location first.","warn"));container.replaceChildren(wrap);return ()=>{};
 }
 const owner=ctx.read?.("cf-owner-v1",{})??{};
 const model=owner.vehicleKey===(profile?.type||"")+":"+(profile?.brand||"")?owner.model:"";
 if(!sameJourney(origin,profile,model))memory=null;
 const values=memory?.values??{};
 const defaults=demoTripAssumptions(profile,model);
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
 const demo=el("div",null,"trip-battery");
 const demoTop=el("div",null,"trip-battery-top");const demoName=el("div");demoName.append(el("small","DEMO VEHICLE · NO LIVE TELEMETRY"),el("strong",defaults.name));demoTop.append(demoName,el("b",defaults.chargePercent+"%","trip-battery-percent"));demo.append(demoTop);
 const battery=el("div",null,"trip-battery-track");const fill=el("span");fill.style.width=defaults.chargePercent+"%";battery.append(fill);demo.append(battery);
 const demoStats=el("div",null,"trip-battery-stats");const demoRange=el("strong","");const demoAfter=el("strong","");demoStats.append(demoRange,demoAfter);demo.append(demoStats);
 demo.append(el("p","Illustrative 64% state of charge and an 80% charge target. Ranges are fictional planning inputs, not manufacturer specifications or live battery readings.","trip-small"));
 form.append(demo);
 const advanced=el("details",null,"trip-assumptions");advanced.append(el("summary","Adjust planning assumptions (optional)"));
 const energy=el("div",null,"trip-fields");advanced.append(energy);form.append(advanced);
 const range=inputField(energy,"Remaining driving range (km)","currentRange",{min:5,max:1000,step:1,value:values.currentRange??defaults.currentRange});
 const charged=inputField(energy,"Range after charging (km)","chargedRange",{min:5,max:1000,step:1,value:values.chargedRange??defaults.chargedRange});
 const connector=selectField(energy,"Vehicle connector","connector",CONNECTORS.map(c=>[c,c]),values.connector??defaults.connector);
 function updateDemo(){demoRange.textContent=range.value+" km estimated remaining";demoAfter.textContent=charged.value+" km after charging";}
 range.oninput=charged.oninput=updateDemo;updateDemo();
 advanced.append(el("p","Use a verified vehicle range and connector if you know them. Confirm the exact vehicle and connector before relying on any listed charger.","trip-small"));
 form.append(el("p","Route calculation sends your selected start and destination coordinates to the OSRM routing service. This plan is held in this tab, not saved to an EVFlow account.","trip-small"));
 const submit=el("button","Plan charging stops →","btn primary wide");submit.type="submit";form.append(submit);
 const result=el("div",null,"trip-results");result.setAttribute("aria-live","polite");
 wrap.append(form,result);container.replaceChildren(wrap);
 if(memory?.plan)renderResult(result,memory.plan,ctx,memory.origin,memory.destination,profile,memory.assumptions);
 form.noValidate=true;
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!form.checkValidity()){if(!range.validity.valid||!charged.validity.valid||!connector.validity.valid)advanced.open=true;form.reportValidity();return;}
  const actualOrigin=ctx.getOrigin?.()??origin;
  const dest=destination.value==="custom"?{name:"Selected coordinates",lat:Number(latitude.value),lon:Number(longitude.value)}:CITIES[destination.value];
  if(!dest||!Number.isFinite(dest.lat)||!Number.isFinite(dest.lon)||distanceKm(actualOrigin,dest)<.2){result.replaceChildren(notice("Choose a destination different from the start.","warn"));return;}
  if(controller)controller.abort();controller=new AbortController();const active=controller;
  submit.disabled=true;submit.textContent="Checking route and chargers…";const loader=el("div",null,"trip-plan-loader");loader.append(el("span",null,"trip-plan-spinner"),el("p","Finding the driving route and matching listed charge stops."));result.replaceChildren(loader);
  const assumptions={currentRange:Number(range.value),chargedRange:Number(charged.value),connector:connector.value};
  const q=new URLSearchParams({aLat:actualOrigin.lat,aLon:actualOrigin.lon,bLat:dest.lat,bLon:dest.lon,currentRange:range.value,chargedRange:charged.value,connector:connector.value});
  try{
   const res=await fetch("/api/trip?"+q,{signal:active.signal,cache:"no-store",credentials:"same-origin"});
   const plan=await res.json();if(!res.ok)throw Error(plan.error||"Trip planning unavailable.");
   if(disposed||active!==controller)return;
   if(!plan.route||!Array.isArray(plan.stops)||!Array.isArray(plan.candidates))throw Error("Trip planning returned an incomplete result.");
   memory={plan,assumptions,origin:actualOrigin,destination:dest,vehicle:vehicleKey(profile,model),values:{destination:destination.value,lat:latitude.value,lon:longitude.value,currentRange:range.value,chargedRange:charged.value,connector:connector.value}};
   renderResult(result,plan,ctx,actualOrigin,dest,profile,assumptions);
   result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
  }catch(e){if(!disposed&&active===controller&&e.name!=="AbortError")result.replaceChildren(notice(e.message||"Trip planning unavailable. Try again.","warn"));}
  finally{if(!disposed&&active===controller){submit.disabled=false;submit.textContent="Plan charging stops →";}}
 };
 return ()=>{disposed=true;controller?.abort();};
}
