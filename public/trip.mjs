import {PLUG_LABELS} from "./vehicle-plugs.mjs";
import { CITIES,distanceKm } from "./ev.mjs";
import { demoTripAssumptions, routeSchematic, DEFAULT_DETOUR_KM } from "./trip-planner.mjs";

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
 // A schematic preview only, following no farther than the estimated covered route.
 if(diagram.plannedPath&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const moving=svg("g",{class:"trip-route-traveller","aria-hidden":"true"});
  moving.append(svg("circle",{r:13,class:"trip-travel-halo"}),svg("rect",{x:-10,y:-6,width:20,height:12,rx:4,class:"trip-travel-car"}),svg("rect",{x:-3,y:-4,width:7,height:8,rx:2,class:"trip-travel-window"}),svg("path",{d:"M-6 -6v-2M6 -6v-2M-6 6v2M6 6v2",class:"trip-travel-wheels"}));
  moving.append(svg("animateMotion",{path:diagram.plannedPath,dur:"5s",begin:"1.3s",repeatCount:"3",rotate:"auto",fill:"freeze"}));graphic.append(moving);
 }
 card.append(graphic);
 const caption=el("figcaption",null,"trip-visual-caption");
 const from=el("div",null,"trip-visual-endpoint"),to=el("div",null,"trip-visual-endpoint trip-visual-finish");
 from.append(el("small","START"),el("strong",origin.name||"Your current location"));
 const centre=el("span",plan.stops.length+" charging stop"+(plan.stops.length===1?"":"s"),"trip-visual-legend");
 to.append(el("small","DESTINATION"),el("strong",destination.name));
 caption.append(from,centre,to);card.append(caption,el("p","Animated route preview, not live tracking. Numbered points show suggested charging stops.","trip-visual-note"));
 return card;
}
function renderResult(box,plan,ctx,origin,destination){
 box.replaceChildren();
 const title=el("div",null,"trip-result-title");
 title.append(el("div",null,"trip-route-line"));
 title.firstChild.append(el("strong",origin.name||"Starting location"),el("span"," → "),el("strong",destination.name));
 title.append(button("View route on map",()=>ctx.showRoute?.(plan.route),"btn clear"));box.append(title);
 const stats=el("div",null,"trip-stats");
 stats.append(stat("Driving distance",km(plan.route.distanceKm)),stat("Drivetime estimate",duration(plan.route.durationMinutes)),stat("Suggested charge stops",String(plan.stops.length)));
 box.append(routeVisual(plan,origin,destination),stats);
 if(Number.isFinite(plan.detourRangeKm))box.append(notice("Detour range: "+km(plan.detourRangeKm)+" · "+plan.totalCandidates+" listed charging point"+(plan.totalCandidates===1?"":"s")+" within this distance of the route. Actual road detours may be longer."));
 const safety="Estimated range with 20% reserve. Verify actual range, connectors and access.";
 if(plan.status==="gap")box.append(notice("Route coverage incomplete. "+(plan.stops.length?"Estimated reachable stop: "+km(plan.gap.lastReachableKm)+" along the route; "+km(plan.gap.estimatedRemainingKm)+" remains. ":"No listed stop fits the starting planning range. ")+"Find confirmed chargers or another route. "+(plan.detourRangeKm<20?"You can also try a wider detour range. ":"")+safety,"warn"));
 else if(plan.status==="conditional")box.append(notice("One or more connectors are unverified. "+safety,"warn"));
 else if(plan.status==="direct")box.append(notice("No charge stop needed by this estimate. "+safety,"good"));
 else box.append(notice(safety,"good"));
 if(plan.stops.length){
  box.append(el("h2",plan.status==="gap"?"Partial charging suggestions":"Suggested charging stops","trip-section-title"));
  const list=el("div",null,"trip-stops");plan.stops.forEach((s,i)=>list.append(stationCard(s,i,ctx,true)));box.append(list);
  box.append(el("p","Estimated arrivals include 30 min per earlier charging stop. Slots are simulated.","trip-footer"));
 }
 box.append(el("p","OSRM / OpenStreetMap roads; BEE listed chargers. No live traffic or operator availability.","trip-footer"));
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
 const defaults=demoTripAssumptions(profile,model),chargeSpec=ctx.getChargeProfile?.();
 if(chargeSpec){defaults.connector=chargeSpec.plugs[0]||"Other / unknown";if(memory?.assumptions&&!chargeSpec.plugs.includes(memory.assumptions.connector))memory=null;}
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
 const demoTop=el("div",null,"trip-battery-top");const demoName=el("div");demoName.append(el("small","TRIP PLANNING SCENARIO"),el("strong",defaults.name));demoTop.append(demoName,el("b",defaults.chargePercent+"%","trip-battery-percent"));demo.append(demoTop);
 const battery=el("div",null,"trip-battery-track");const fill=el("span");fill.style.width=defaults.chargePercent+"%";battery.append(fill);demo.append(battery);
 const demoStats=el("div",null,"trip-battery-stats");
 demoStats.append(stat("Remaining range",km(defaults.currentRange)),stat("Range after charge",km(defaults.chargedRange)),stat("Connector",PLUG_LABELS[defaults.connector]||defaults.connector));demo.append(demoStats);
 demo.append(el("p","Separate trip example at "+defaults.chargePercent+"% charge. These planning ranges are not the profile battery reading, live diagnostics or OEM specifications.","trip-small"));
 form.append(demo);
 const plugChoice=chargeSpec?.plugs.length?selectField(form,"Charging plug for this trip","connector",chargeSpec.plugs.map(p=>[p,PLUG_LABELS[p]]),chargeSpec.plugs.includes(values.connector)?values.connector:defaults.connector):null;
 if(chargeSpec&&!chargeSpec.plugs.length)form.append(notice("Confirm your vehicle’s connector in the map filter before planning charging stops.","warn"));
 const detour=selectField(form,"Detour range (optional)","detourRangeKm",[1,3,5,8,10,15,20].map(n=>[String(n),n+" km"+(n===DEFAULT_DETOUR_KM?" (default)":"")]),String(values.detourRangeKm??DEFAULT_DETOUR_KM));
 form.append(el("p","Maximum straight-line distance from your route to a charging station. Actual driving distance may be longer.","trip-small"));
 form.append(el("p","Route calculation sends your selected start and destination coordinates to the OSRM routing service. This plan is held in this tab, not saved to an EVFlow account.","trip-small"));
 const submit=el("button","Plan charging stops →","btn primary wide");submit.type="submit";if(chargeSpec&&!chargeSpec.plugs.length)submit.disabled=true;form.append(submit);
 const result=el("div",null,"trip-results");result.setAttribute("aria-live","polite");
 wrap.append(form,result);container.replaceChildren(wrap);
 if(memory?.plan)renderResult(result,memory.plan,ctx,memory.origin,memory.destination);
 form.noValidate=true;
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!form.reportValidity())return;
  const actualOrigin=ctx.getOrigin?.()??origin;
  const dest=destination.value==="custom"?{name:"Selected coordinates",lat:Number(latitude.value),lon:Number(longitude.value)}:CITIES[destination.value];
  if(!dest||!Number.isFinite(dest.lat)||!Number.isFinite(dest.lon)||distanceKm(actualOrigin,dest)<.2){result.replaceChildren(notice("Choose a destination different from the start.","warn"));return;}
  if(controller)controller.abort();controller=new AbortController();const active=controller;
  submit.disabled=true;submit.textContent="Checking route and chargers…";const loader=el("div",null,"trip-plan-loader");loader.append(el("span",null,"trip-plan-spinner"),el("p","Finding the driving route and matching listed charge stops."));result.replaceChildren(loader);
  const assumptions={currentRange:defaults.currentRange,chargedRange:defaults.chargedRange,connector:plugChoice?.value||defaults.connector};
  const q=new URLSearchParams({aLat:actualOrigin.lat,aLon:actualOrigin.lon,bLat:dest.lat,bLon:dest.lon,...assumptions,detourRangeKm:detour.value});
  try{
   const res=await fetch("/api/trip?"+q,{signal:active.signal,cache:"no-store",credentials:"same-origin"});
   const plan=await res.json();if(!res.ok)throw Error(plan.error||"Trip planning unavailable.");
   if(disposed||active!==controller)return;
   if(!plan.route||!Array.isArray(plan.stops))throw Error("Trip planning returned an incomplete result.");
   memory={plan,assumptions,origin:actualOrigin,destination:dest,vehicle:vehicleKey(profile,model),values:{destination:destination.value,lat:latitude.value,lon:longitude.value,...assumptions,detourRangeKm:detour.value}};
   renderResult(result,plan,ctx,actualOrigin,dest);
   result.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
  }catch(e){if(!disposed&&active===controller&&e.name!=="AbortError")result.replaceChildren(notice(e.message||"Trip planning unavailable. Try again.","warn"));}
  finally{if(!disposed&&active===controller){submit.disabled=false;submit.textContent="Plan charging stops →";}}
 };
 return ()=>{disposed=true;controller?.abort();};
}
