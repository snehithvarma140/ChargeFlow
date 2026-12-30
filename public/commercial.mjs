import {planTypes} from "./charging-plan.mjs";
import {commercialSuggestions} from "./flow-tools.mjs";
import {priorityTileLayer,distanceKm} from "./ev.mjs";
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const decimal=n=>n.toLocaleString("en-IN",{maximumFractionDigits:1});
function field(label,value,min,max,step=1){const w=node("label",label,"evflow-field"),i=node("input");i.type="number";i.required=true;i.min=min;i.max=max;i.step=step;i.value=value;w.append(i);return [w,i];}
function metric(label,value,note){const c=node("div",null,"evop-metric");c.append(node("small",label),node("strong",value));if(note)c.append(node("span",note));return c;}
function section(title,desc){const c=node("section",null,"evflow-card evop-panel");c.append(node("h3",title),node("p",desc));return c;}
function button(label,fn,secondary=false){const b=node("button",label,secondary?"evflow-secondary":"evflow-primary");b.type="button";b.onclick=fn;return b;}
const valid=(x,lo,hi)=>typeof x==="number"&&Number.isFinite(x)&&x>=lo&&x<=hi;
export function calculateDriverShift(p){
 if(!p||!valid(p.earnings,0,1e6)||!valid(p.km,1,1000)||!valid(p.efficiency,.5,100)||!valid(p.tariff,0,500)
 ||!valid(p.otherExpenses,0,1e6)||!valid(p.waitMinutes,0,720)||!valid(p.chargeMinutes,0,720)||!valid(p.travelMinutes,0,720)
 ||!valid(p.shiftHours,1,24)||p.waitMinutes>p.shiftHours*60||p.travelMinutes+p.chargeMinutes>p.shiftHours*60)
 throw Error("Check the shift length, time estimates and cost inputs.");
 const energy=p.km/p.efficiency, electricity=energy*p.tariff;
 const totalCost=electricity+p.otherExpenses;
 const chargeTripTime=p.chargeMinutes+p.travelMinutes;
 const downtimeBefore=chargeTripTime;
 const downtimeAfter=Math.max(0,chargeTripTime-p.waitMinutes);
 const timeSaved=downtimeBefore-downtimeAfter;
 const productiveHours=Math.max(0,p.shiftHours-downtimeAfter/60);
 return {energy,electricity,totalCost,net:p.earnings-totalCost,costPerKm:totalCost/p.km,downtimeBefore,downtimeAfter,timeSaved,productiveHours};
}
// A static listing is not a live status feed. Only time-stamped, authenticated
// operator integration records can make a current availability claim.
export function driverStationAvailability(station,now=Date.now()){
 const a=station?.availability;
 if(!a||a.verified!==true||a.source!=="operator-integration"||!Number.isFinite(a.checkedAt)||a.checkedAt>now||now-a.checkedAt>5*60*1000)return {state:"unknown",label:"Availability unknown",color:"#596d71"};
 if(a.status==="available")return {state:"available",label:"Reported available",color:"#168d55"};
 if(a.status==="busy")return {state:"busy",label:"Reported busy",color:"#d28118"};
 if(a.status==="offline")return {state:"offline",label:"Reported offline",color:"#b23a36"};
 return {state:"unknown",label:"Availability unknown",color:"#596d71"};
}
export function illustrativePickupZones(origin){
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)||Math.abs(origin.lat)>85||Math.abs(origin.lon)>179.9)return [];
 // Relative sample areas, deliberately not named real transit locations.
 const scale=1/Math.max(.2,Math.cos(origin.lat*Math.PI/180));
 return [[.012,-.013,"Example zone A","Higher illustrative interest",720],[-.012,.009,"Example zone B","Moderate illustrative interest",490],[.005,.018,"Example zone C","Moderate illustrative interest",490]].map(([dy,dx,name,label,radius])=>({lat:origin.lat+dy,lon:origin.lon+dx*scale,name,label,radius,demo:true}));
}
// Four publicly mapped transit locations, not observed passenger demand.
// Coordinates and feature type from OpenStreetMap nodes.
const TRANSIT_PICKUP_POINTS=[
 {name:"Rajahmundry railway station",lat:16.98404,lon:81.78396,kind:"Railway station",source:"https://www.openstreetmap.org/node/1128723515"},
 {name:"APSRTC Rajamahendravaram bus station",lat:17.00124,lon:81.78975,kind:"Bus station",source:"https://www.openstreetmap.org/node/10833934147"},
 {name:"Kakinada Town Junction",lat:16.96730,lon:82.23348,kind:"Railway station",source:"https://www.openstreetmap.org/node/3665399426"},
 {name:"APSRTC Kakinada bus station",lat:16.96573,lon:82.23940,kind:"Bus station",source:"https://www.openstreetmap.org/node/10833934148"}
];
export function nearbyTransitPickupPoints(origin){
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon))return [];
 return TRANSIT_PICKUP_POINTS.map(p=>({...p,distanceKm:distanceKm(origin,p)})).filter(p=>p.distanceKm<=20).sort((a,b)=>a.distanceKm-b.distanceKm);
}
function renderDriverMap(container,ctx,stations,onPickup){
 const block=section("Pickup & charging map","See actual listed charging stations and a clearly simulated pickup-demand overlay. Actual demand from taxi, auto and delivery apps is not connected; the purple zones are demonstration scenarios, not real passenger activity.");
 const origin=ctx.getOrigin?.(),L=globalThis.L,transit=nearbyTransitPickupPoints(origin);
 const available=stations.filter(s=>driverStationAvailability(s).state==="available").length;
 const unknown=stations.filter(s=>driverStationAvailability(s).state==="unknown").length;
 const metrics=node("div",null,"evop-map-metrics");
 metrics.append(metric("Listed charging stations",String(stations.length)),metric("Reported available",String(available),"Verified operator data only"),metric("Availability unknown",String(unknown),"Contact station before travel"));
 const legend=node("div",null,"evop-map-legend");
 for(const [label,color] of [["Example pickup zone","#874fc0"],["Listed transit anchor","#176ca4"],["Availability unknown","#596d71"],["Reported available","#168d55"],["Busy / offline","#d28118"]]){const item=node("span"),dot=node("i");dot.style.background=color;item.append(dot,node("span",label));legend.append(item);}
 const status=node("p","Select a listed transit anchor, purple example or familiar map location as a pickup vicinity. No routing will claim real demand.","evop-note");
 const surface=node("div",null,"evop-driver-map");surface.setAttribute("aria-label","Interactive commercial driver map with example pickup zones and listed charging stations");
 block.append(metrics,legend,surface,status);container.append(block);
 if(!L||!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)){
  surface.classList.add("evop-map-unavailable");surface.textContent="Map unavailable. Return to the main map to choose an area.";return ()=>{};
 }
 let map,frame,point;
 try{
  map=L.map(surface,{zoomControl:true,scrollWheelZoom:false,maxZoom:19,fadeAnimation:false});
  const near=stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&distanceKm(origin,s)<=8).sort((a,b)=>distanceKm(origin,a)-distanceKm(origin,b)).slice(0,8);
  const bounds=L.latLngBounds([[origin.lat,origin.lon],...near.map(s=>[s.lat,s.lon]),...transit.filter(p=>p.distanceKm<=8).map(p=>[p.lat,p.lon]),...illustrativePickupZones(origin).map(p=>[p.lat,p.lon])]);
  if(bounds.isValid())map.fitBounds(bounds,{maxZoom:13,padding:[35,35],animate:false});
  else map.setView([origin.lat,origin.lon],13);
  priorityTileLayer(L,"https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
  const markers=L.layerGroup().addTo(map),examples=L.layerGroup().addTo(map);
  const d=L.circleMarker([origin.lat,origin.lon],{radius:7,color:"#185ea5",weight:2,fillColor:"#75b4ef",fillOpacity:1}).addTo(markers);
  d.bindTooltip("Current map area");
  const setPickup=(p,name)=>{
   if(point)map.removeLayer(point);
   point=L.circleMarker([p.lat,p.lon],{radius:9,color:"#67369a",weight:3,fillColor:"#fff",fillOpacity:1}).addTo(map);
   point.bindTooltip(node("span",name),{permanent:true,direction:"top"});onPickup(p);
   status.textContent="Selected "+name+". Compare nearby charging below; actual pickup demand is unknown.";
  };
  if(transit.length){
   const anchors=node("div",null,"evop-transit-anchors");
   anchors.append(node("h4","Nearby transit locations to consider"),node("p","Publicly mapped transport locations, not measured ride demand. Confirm local stopping/parking rules and choose a safe pickup area nearby.","evop-note"));
   for(const p of transit){
    const pin=L.circleMarker([p.lat,p.lon],{radius:9,bubblingMouseEvents:false,color:"#fff",weight:2,fillColor:"#176ca4",fillOpacity:1}).addTo(markers);
    pin.bindTooltip(node("span",p.name+" · listed location"),{direction:"top"});
    pin.on("click",()=>setPickup(p,p.name));
    const row=node("div",null,"evop-transit-row"),copy=node("div");
    copy.append(node("strong",p.name),node("small",p.kind+" · "+decimal(p.distanceKm)+" km straight-line from map area"));
    const link=node("a","OSM location source");link.href=p.source;link.target="_blank";link.rel="noopener noreferrer";copy.append(link);
    const use=node("button","Use vicinity","evop-map-button");use.type="button";use.onclick=()=>{setPickup(p,p.name);map.panTo([p.lat,p.lon]);};row.append(copy,use);anchors.append(row);
   }
   block.append(anchors);
  }else block.append(node("p","No curated local transit anchor in this map area yet. Tap a familiar pickup point on the map instead.","evop-note"));
  for(const zone of illustrativePickupZones(origin)){
   const circle=L.circle([zone.lat,zone.lon],{radius:zone.radius,bubblingMouseEvents:false,color:"#7346a6",weight:2,dashArray:"5 6",fillColor:"#ae7fe2",fillOpacity:zone.name.endsWith("A")?.4:.24}).addTo(examples);
   circle.bindTooltip(zone.name+" · "+zone.label+" (demo)",{direction:"top"});
   circle.on("click",()=>setPickup(zone,zone.name+" (demo)"));
  }
  for(const station of stations){
   if(!Number.isFinite(station.lat)||!Number.isFinite(station.lon))continue;
   const info=driverStationAvailability(station);
   const marker=L.circleMarker([station.lat,station.lon],{radius:8,bubblingMouseEvents:false,color:"#fff",weight:2,fillColor:info.color,fillOpacity:1}).addTo(markers);
   const popup=node("div",null,"evop-map-popup"),name=node("strong",station.name||"Charging station"),label=node("p",info.label),details=node("small",(station.connectors??[]).map(c=>c.type).join(", ")||"Connector not listed");
   const open=node("button","Open charging station","evop-map-button");open.type="button";open.onclick=()=>ctx.openStation?.(station);
   const use=node("button","Use this vicinity","evop-map-button");use.type="button";use.onclick=()=>{map.closePopup();setPickup(station,station.name||"Station vicinity");};
   popup.append(name,label,details,open,use);
   marker.bindPopup(popup);
  }
  map.on("click",ev=>setPickup({lat:ev.latlng.lat,lon:ev.latlng.lng},"Your selected pickup point"));
  const toggle=node("button","Hide example demand zones","evop-map-toggle");toggle.type="button";toggle.setAttribute("aria-pressed","true");
  toggle.onclick=()=>{const active=map.hasLayer(examples);if(active)map.removeLayer(examples);else map.addLayer(examples);toggle.setAttribute("aria-pressed",String(!active));toggle.textContent=active?"Show example demand zones":"Hide example demand zones";};
  legend.append(toggle);
  frame=requestAnimationFrame(()=>map?.invalidateSize({pan:false}));
  return ()=>{cancelAnimationFrame(frame);map?.remove();};
 }catch(error){if(map)map.remove();surface.classList.add("evop-map-unavailable");surface.textContent="Map unavailable. Use the station comparison below.";return ()=>{};}
}
export function renderCommercialDrivers(container,ctx){
 const type=ctx.getProfile?.()?.type;
 container.append(node("p","EVFLOW · COMMERCIAL","evflow-kicker"),node("h1","Commercial Drivers","evflow-title"),node("p","Plan charging around your taxi, auto or delivery shifts. Earn when ready.","evflow-intro"));
 if(!planTypes.includes(type)){container.append(section("Driver workspace unavailable","The commercial driver demo is currently for cars, bikes and autos."));return;}
 const stations=ctx.getStations?.()??[];let pickedLocation=null,notifySelection=()=>{};
 const cleanMap=renderDriverMap(container,ctx,stations,p=>{pickedLocation=p;notifySelection();});
 const box=section("Plan your working day","Example numbers only. Enter your own earnings, trip distance, energy tariff and downtime to compare the cost of charging during a waiting break.");
 const defaults={earnings:type==="bike"?900:type==="auto"?1300:2300,km:type==="bike"?90:120,efficiency:type==="bike"?35:type==="auto"?12:6,tariff:16,otherExpenses:80,waitMinutes:45,chargeMinutes:30,travelMinutes:15,shiftHours:10};
 const grid=node("div",null,"evop-fields"),fields={};
 for(const [key,label,min,max,step] of [
  ["earnings","Estimated gross shift earnings (₹)",0,1e6,1],["km","Shift distance (km)",1,1000,1],
  ["efficiency","Efficiency (km/kWh)",.5,100,.1],["tariff","Energy tariff (₹/kWh)",0,500,.1],
  ["otherExpenses","Other shift expenses (₹)",0,1e6,1],["shiftHours","Shift length (hours)",1,24,.5],
  ["waitMinutes","Expected waiting break (minutes)",0,720,1],["chargeMinutes","Charging time needed (minutes)",0,720,1],["travelMinutes","Total extra travel / queue (minutes)",0,720,1]
 ]){const [w,i]=field(label,defaults[key],min,max,step);fields[key]=i;grid.append(w);}
 const output=node("div",null,"evop-results");output.setAttribute("aria-live","polite");
 function update(){
  try{
   const v=calculateDriverShift(Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value.trim()===""?NaN:Number(i.value)])));
   const metrics=node("div",null,"evop-metrics");
   metrics.append(metric("Estimated energy",decimal(v.energy)+" kWh"),metric("Electricity",money(v.electricity)),metric("Shift running cost",money(v.totalCost),money(v.costPerKm)+"/km"),metric("Net shift estimate",money(v.net),"After entered expenses"));
   const time=node("div",null,"evop-recommendation");time.append(node("small","WAITING BREAK COMPARISON"),node("strong",decimal(v.timeSaved)+" minutes of charging time overlap"),node("p","Charging and travel outside your planned wait: "+decimal(v.downtimeAfter)+" minutes, compared with "+decimal(v.downtimeBefore)+" minutes if done separately."));
   output.replaceChildren(metrics,time,node("p",decimal(v.productiveHours)+" hours left in the shift after non-overlapping charging time. No guarantee of passengers, earnings or charger availability.","evop-note"));
  }catch(error){output.replaceChildren(node("p",error.message,"evop-status"));}
 }
 grid.addEventListener("input",update);box.append(grid,output);container.append(box);update();
 const match=section("Find charging during your break","Compare listed nearby stations using your expected wait, usable range and connector. Select a pickup vicinity or keep the current map area. Availability and compatibility must be confirmed with the operator.");
 const matchFields=node("div",null,"evop-fields");
 const [rangeWrap,range]=field("Usable range after reserve (km)",30,1,300,1);
 const connectorWrap=node("label","Vehicle connector","evflow-field"),connector=node("select");
 for(const [value,label] of [["any","Not sure (verify before travel)"],["CCS2","CCS2"],["Type 2","Type 2"],["LEV DC","LEV DC"],["Bharat AC001","Bharat AC001"],["Bharat DC001","Bharat DC001"],["CHAdeMO","CHAdeMO"]]){
  const opt=node("option",label);opt.value=value;connector.append(opt);
 }
 connectorWrap.append(connector);
 const hotspotWrap=node("label","Pickup vicinity (listed location proxy)","evflow-field"),hotspot=node("select");
 const current=node("option","Current map area");current.value="current";hotspot.append(current);
 const picked=node("option","Pickup point selected on map");picked.value="picked";picked.disabled=true;hotspot.append(picked);
 notifySelection=()=>{picked.disabled=false;hotspot.value="picked";};
 for(const [i,s] of stations.slice(0,12).entries()){const opt=node("option",s.name||"Listed station");opt.value=String(i);hotspot.append(opt);}
 hotspotWrap.append(hotspot);matchFields.append(rangeWrap,connectorWrap,hotspotWrap);
 const candidates=node("div",null,"evop-candidates");candidates.setAttribute("aria-live","polite");
 const matchActions=node("div",null,"evflow-actions");
 matchActions.append(button("Compare charging stops",()=>{
  candidates.replaceChildren();
  const origin=ctx.getOrigin?.();
  if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)||!range.checkValidity()){candidates.append(node("p","Choose a map location and usable range first.","evop-status"));return;}
  const wait=Number(fields.waitMinutes.value), chargeTime=Number(fields.chargeMinutes.value);
  const h=hotspot.value==="picked"&&pickedLocation?pickedLocation:hotspot.value==="current"?origin:stations[Number(hotspot.value)]||origin;
  if(!Number.isFinite(wait)||wait<5||!Number.isFinite(chargeTime)||chargeTime<0){candidates.append(node("p","Enter a valid waiting and charging time.","evop-status"));return;}
  const matches=commercialSuggestions(stations,{connector:connector.value,range:Number(range.value),minutes:wait,hotspot:h,origin,vehicleType:type});
  candidates.append(node("h4","Nearby listed options"));
  if(!matches.length)candidates.append(node("p","No matching station in the current map area within this range and wait. Try another area or verify options with station operators.","evop-note"));
  for(const s of matches){
   const item=node("div",null,"evop-zone");
   item.append(node("span",s.matches===true?"Listed connector match · verify":"Connector not confirmed"),node("strong",s.name||"Listed station"),
     node("small",Math.ceil(s.travelMinutes)+" min estimated drive · "+Math.max(0,Math.floor(s.remainingMinutes))+" min of waiting time left · "+decimal(s.hotspotKm)+" km straight-line from pickup vicinity"),
     node("small",s.remainingMinutes>=chargeTime?"May fit charging duration before any onward travel or queue.":"Not enough time for your entered charging duration."),node("small",driverStationAvailability(s).label+" · confirm tariff."));
   const row=node("div",null,"evflow-actions");row.append(button("Open on map",()=>ctx.openStation?.(s),true));item.append(row);candidates.append(item);
  }
  candidates.append(node("p","Drive time is a rough estimate, not traffic or route data. Allow additional time for queue, onward journey and actual charger power.","evop-note"));
 }));
 match.append(matchFields,matchActions,candidates);container.append(match);
 const pickup=section("Where could you wait?","Choose a familiar pickup area, then look for a compatible station nearby. Pickup-demand examples below demonstrate the feature only; EVFlow is not connected to rideshare demand data.");
 const zones=node("div",null,"evop-zone-grid");const examples=[["Railway station / transit hub","Morning and evening","Example shift demand"],["Market / business district","Midday and evening","Example pickup area"],["Office / commercial area","Office commute hours","Example pickup area"]];
 const status=node("p","No area selected.","evop-note");
 for(const [name,time,label] of examples){const z=node("button",null,"evop-zone");z.type="button";z.setAttribute("aria-pressed","false");z.append(node("span",label),node("strong",name),node("small",time));z.onclick=()=>{zones.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===z)));status.textContent="Selected example: "+name+". Search a real area on the map and confirm demand and charger compatibility yourself.";};zones.append(z);}
 const actions=node("div",null,"evflow-actions");actions.append(button("Find stations on map",()=>ctx.closeView?.()),button("Open monthly charging plan",()=>ctx.showFeature?.("charging-plan"),true));pickup.append(zones,status,actions);container.append(pickup);
 const fleet=section("Fleet / terminal charging","Illustrative schedule planning: fleet managers could compare shift starts, charger occupancy and available depot windows to avoid vehicles queuing together.");
 const timeline=node("div",null,"evop-timeline");
 for(const [time,name,desc] of [["06:00","Departure check","Confirm vehicle range for the first shift"],["13:00","Layover window","Allocate one compatible charger during planned wait"],["21:00","Depot window","Review energy usage and stagger the next charge"]]){
  const row=node("div",null,"evop-schedule-row");row.append(node("strong",time),node("div",null));row.lastChild.append(node("b",name),node("small",desc));timeline.append(row);
 }
 fleet.append(timeline,node("p","Example timing only. No live bus/terminal schedule, fleet telemetry, actual depot reservation or ride-platform integration is connected.","evop-note"));container.append(fleet);
 return cleanMap;
}
