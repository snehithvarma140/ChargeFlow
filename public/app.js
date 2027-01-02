import {beginOnboarding} from "./onboarding.mjs";
import {loadClientModule} from "./module-loader.mjs";
import {companyIdentity} from "./operator-company.mjs";
import { CITIES, distanceKm, nextAlternative, priorityTileLayer, nearestChargingStations, CHARGER_PIN_SVG, SERVICE_PIN_SVG } from "./ev.mjs";
import { VEHICLES, validProfile, nearbyCare, mergeCare, WRENCH_SVG } from "./care.mjs";
import { DAY_NAMES, istDateKey, addDays, dailyHours, timeLabel, openingState, appointmentSlots, saveAppointment, completeDemoAppointment, cancelDemoAppointment, isCancelledAppointment, classifyVisit } from "./appointments.mjs";
import { nextSlots, reserveSlot, SLOT_MS } from "./booking.mjs";
import {priceForPort,bookingState} from "./flow-tools.mjs";
import {createStationActivityIndicator,refreshVisibleStationActivity} from "./station-activity.mjs";
import {createFlowScoreCard} from "./flow-score.mjs";
import {EMPTY_STATION_FILTER,stationFilterOptions,stationMatchesFilters} from "./station-filters.mjs";
import {VEHICLE_PLUG_KEY,PLUG_LABELS,vehiclePlugProfile,storeVehiclePlug,stationPlugCode,matchesVehicleStation,examplePower} from "./vehicle-plugs.mjs";
const $=id=>document.getElementById(id);
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}};
const fmt=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"});
const day=t=>new Date(t).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",timeZone:"Asia/Kolkata"});
let origin={...CITIES.rajahmundry,actual:false},positions=[],selected=null,selectedPort=null,selectedSlot=null,seq=0,map,markerLayer,routeLayer,originLayer,toastTimer;
let stationFilters={...EMPTY_STATION_FILTER};
// Route destination and request are independent of the open details sheet.
let pointRoute=null;
let initialMapStarted=false,initialMapTimer=null,areaKey="",areaGeneration=0;
let careLayer,selectedCare=null,profile=read("cf-vehicle-v1",null),careSnapshot=[],communityCare=[],careNearby=[];
let careSnapshotPromise=null,careLoadSeq=0,communityKey="",communityAt=0,communityPending=false;
if(!validProfile(profile))profile=null;
const chargeProfile=()=>vehiclePlugProfile(profile,read(VEHICLE_PLUG_KEY,{}));
const plugText=spec=>spec.plugs.map(p=>PLUG_LABELS[p]).join(" · ");
function resetPlugFilters(){stationFilters={...EMPTY_STATION_FILTER};selectedPort=null;selectedSlot=null;}
let reviews=read("cf-reviews-v1",{});if(!reviews||typeof reviews!=="object"||Array.isArray(reviews))reviews={};
const layerVisibility={charge:true,service:true,repair:true};
let watchId=null,watchGeneration=0,trackingWanted=false,lastSearchOrigin=null,lastSearchAt=0,following=true;
let appointments=read("cf-care-appointments-v1",[]);
if(!Array.isArray(appointments))appointments=[];
let bookings=read("cf-demo-bookings-v1",[]), demoStart=read("cf-demo-start-v1",null);
if(!Number.isFinite(demoStart)||Date.now()-demoStart>24*60*60*1000){demoStart=Date.now();save("cf-demo-start-v1",demoStart);}
if(!Array.isArray(bookings))bookings=[];
const hash=s=>Array.from(String(s)).reduce((v,c)=>((v*31+c.charCodeAt(0))>>>0),0);
function demoPorts(station){
 const n=hash(station.id),types=Array.isArray(station.connectors)?station.connectors:[],spec=chargeProfile();
 if(!types.length)return [];
 const count=Math.max(types.length,3+n%3);
 return Array.from({length:count},(_,i)=>{const connector=types[i%types.length],plug=stationPlugCode(station,connector);return {id:station.id+"-demo-"+(i+1),name:"Port "+(i+1),type:PLUG_LABELS[plug]||connector.type,plug,busyUntil:(n+i)%3===0?demoStart-((n+i)%2?75:135)*60000:demoStart+(10+((n+i*13)%4)*10)*60000,basePrice:14+((n+i*7)%12),power:examplePower(plug,(n+i))};})
 .filter(p=>p.plug&&spec.plugs.includes(p.plug)&&(!stationFilters.connector||p.plug===stationFilters.connector))
 .map(p=>({...p,...priceForPort(p.basePrice,p.busyUntil,Date.now(),bookings.some(b=>b.connector===p.id&&b.from<=Date.now()&&b.to>Date.now()))}));
}
function demoFree(station){const now=Date.now();return demoPorts(station).filter(p=>p.busyUntil<=now&&!bookings.some(b=>b.connector===p.id&&b.from<=now&&b.to>now)).length;}
function toast(text){$("toast").textContent=text;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4500);}
for(const [key,c] of Object.entries(CITIES)){const opt=e("option",c.name);opt.value=key;$("city").append(opt);}
$("city").value="__live";
function updateArea(){
 const live=$("city").querySelector('option[value="__live"]');if(!origin.actual)return;
 const nearest=Object.values(CITIES).map(c=>({...c,d:distanceKm(origin,c)})).sort((a,b)=>a.d-b.d)[0];
 if(!origin.area)live.textContent=nearest.d<25?"Near "+nearest.name:"Current location";
 $("city").value="__live";const key=origin.lat.toFixed(2)+","+origin.lon.toFixed(2);if(key===areaKey)return;areaKey=key;const run=++areaGeneration;
 fetch("/api/area?"+new URLSearchParams({lat:origin.lat.toFixed(3),lon:origin.lon.toFixed(3)}),{signal:AbortSignal.timeout(5000)}).then(r=>r.json()).then(d=>{if(run!==areaGeneration||!origin.actual||!d.area)return;origin.area=d.area.name;origin.name="Near "+d.area.name;live.textContent=origin.name;live.title="Approximate nearest named place from GeoNames, not an exact street address";$("area-credit").hidden=false;}).catch(()=>{});
}
function markerIcon(station,active=false){
 return L.divIcon({className:"",html:`<div class="station-marker station-pictogram${active?" selected":""}">${CHARGER_PIN_SVG}</div>`,iconSize:[36,36],iconAnchor:[18,18]});
}
function initMap(){
 if(!window.L){$("map-wait").hidden=true;$("map").hidden=true;$("map-fallback").hidden=false;return;}
 map=L.map("map",{zoomControl:false,minZoom:3,fadeAnimation:false}).setView([origin.lat,origin.lon],origin.actual?14:13);
 priorityTileLayer(L,"https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
 L.control.scale({imperial:false,position:"bottomright"}).addTo(map);
 markerLayer=L.layerGroup().addTo(map);careLayer=L.layerGroup().addTo(map);routeLayer=L.layerGroup().addTo(map);originLayer=L.layerGroup().addTo(map);map.on("dragstart",()=>{following=false;});$("map-wait").hidden=true;
}
function renderOrigin(){
 if(!map)return;originLayer.clearLayers();
 const car='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11l2-5h10l2 5 2 2v5h-3v-2H6v2H3v-5zM7 7.5 5.8 11h12.4L17 7.5zM6 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm12 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>';
 const icon=L.divIcon({className:"",html:origin.actual?'<div class="car-marker">'+car+'</div>':'<div class="origin-marker"></div>',iconSize:origin.actual?[45,45]:[20,20],iconAnchor:origin.actual?[22,22]:[10,10]});
 if(origin.actual&&Number.isFinite(origin.accuracy)&&origin.accuracy>0){
  L.circle([origin.lat,origin.lon],{radius:origin.accuracy,color:"#a6f7dc",weight:1,dashArray:"5 6",fillColor:"#67e6bb",fillOpacity:.09,interactive:false}).addTo(originLayer);
 }
 const accurate=origin.actual&&origin.accuracy<=100;
 const label=origin.actual?(origin.stale?"LAST LOCATION":accurate?"YOU":"APPROX. YOU")+" · ±"+Math.round(origin.accuracy||0)+" m":origin.name+" · CITY REFERENCE";
 const marker=L.marker([origin.lat,origin.lon],{icon,zIndexOffset:1000,interactive:false,keyboard:false,title:label}).addTo(originLayer).bindTooltip(label,{permanent:true,direction:"bottom",className:"location-map-label",offset:[0,origin.actual?25:12]});
 const markerEl=marker.getElement();if(markerEl){markerEl.setAttribute("role","img");markerEl.setAttribute("aria-label",label);}
}
function renderMap(list){
 if(!map)return;markerLayer.clearLayers();
 const visible=layerVisibility.charge?(selected&&matchesVehicleStation(selected,chargeProfile(),stationFilters.connector)&&!list.some(x=>x.id===selected.id)&&!$("station-search").value.trim()&&!Object.values(stationFilters).some(Boolean)?[...list,selected]:[...list]):[];
 // Keep the routed destination selectable even after closing details or filtering the map.
 const target=pointRoute?.kind==="charge"?pointRoute.destination:null;
 if(target&&!visible.some(x=>x.id===target.id))visible.push(target);
 for(const s of visible){const m=L.marker([s.lat,s.lon],{icon:markerIcon(s,selected?.id===s.id||target?.id===s.id),title:s.name,zIndexOffset:target?.id===s.id?600:0}).addTo(markerLayer);m.getElement()?.setAttribute("aria-label",s.name);const t=e("span",s.name);m.bindTooltip(t,{direction:"top",offset:[0,-20]});m.on("click",()=>openStation(s));}
}
function filteredStations(q=$("station-search").value.trim().toLowerCase(),includeActivity=true){
 const filters=includeActivity?stationFilters:{...stationFilters,activity:""};
 const spec=chargeProfile();
 return positions.filter(s=>matchesVehicleStation(s,spec,filters.connector)&&(!q||[s.name,s.address,s.operator,...(s.connectors??[]).map(c=>c.type)].some(x=>String(x??"").toLowerCase().includes(q)))&&stationMatchesFilters(s,{...filters,connector:""}));
}
function renderStationResults(q=$("station-search").value.trim().toLowerCase()){
 const visible=filteredStations(q);renderMap(visible);
 const spec=chargeProfile(),count=Object.values(stationFilters).filter(Boolean).length;
 const button=$("station-filter-open");button.dataset.active=String(count>0||!spec.plugs.length);button.title=spec.plugs.length?"Filter charging stations · "+plugText(spec):"Confirm your vehicle plug";button.setAttribute("aria-label","Filter charging stations"+(count?" ("+count+" active)":"")+(!spec.plugs.length?" · Confirm vehicle plug":""));$("station-filter-count").textContent=!spec.plugs.length?"?":count?String(count):"";
 $("vehicle-plug-status").textContent=spec.plugs.length?plugText(spec):"Set vehicle plug";$("vehicle-plug-status").title=spec.plugs.length?spec.basis:"Confirm your actual vehicle connector before finding chargers";
 $("map-status").textContent=count?visible.length+" of "+positions.length+" listed charging stations match filters":visible.length+" plug-matching listed stations within 25 km";
 renderNearMe(visible);
}
function populateStationFilter(select,entries,current,allLabel){
 select.replaceChildren();const any=e("option",allLabel);any.value="";select.append(any);
 for(const [value,label] of entries){const option=e("option",label);option.value=value;select.append(option);}
 if(current&&!entries.some(([value])=>value===current)){const option=e("option",current+" (not listed here)");option.value=current;select.append(option);}
 select.value=current;
}
const stationFilterDialog=$("station-filter-dialog");
function openStationFilter(){
 const spec=chargeProfile(),compatible=positions.filter(s=>matchesVehicleStation(s,spec));
 populateStationFilter($("station-filter-network"),stationFilterOptions(compatible,"network"),stationFilters.network,"All matching networks");
 populateStationFilter($("station-filter-connector"),spec.plugs.map(p=>[p,PLUG_LABELS[p]]),stationFilters.connector,"All plugs for my EV");
 $("station-filter-summary").textContent=compatible.length+" connector-matching listed stations near your selected area.";
 $("vehicle-plug-selected").textContent=(profile?.brand||"")+" "+(profile?.model||"EV")+" · "+(plugText(spec)||"Plug not confirmed");
 $("vehicle-plug-basis").textContent=spec.basis+(spec.note?" · "+spec.note:"")+" · Check your exact model and OEM-approved equipment.";
 const source=$("vehicle-plug-source");source.hidden=!spec.source;if(spec.source)source.href=spec.source;
 $("vehicle-plug-manual-wrap").hidden=!spec.canConfirm;
 populateStationFilter($("vehicle-plug-manual"),spec.choices.map(p=>[p,PLUG_LABELS[p]]),spec.manual,spec.plugs.length?"No additional plug confirmed":"Choose verified plug from vehicle manual");
 stationFilterDialog.showModal();
}
$("station-filter-open").onclick=openStationFilter;
$("vehicle-plug-status").onclick=openStationFilter;
$("station-filter-close").onclick=()=>stationFilterDialog.close();
$("station-filter-reset").onclick=()=>{$("station-filter-network").value="";$("station-filter-connector").value="";};
$("station-filter-form").onsubmit=event=>{
 event.preventDefault();
 const spec=chargeProfile();if(spec.canConfirm){
  try{const next=storeVehiclePlug(read(VEHICLE_PLUG_KEY,{}),profile,$("vehicle-plug-manual").value);if(!save(VEHICLE_PLUG_KEY,next))throw Error("Could not save vehicle plug.");}catch(err){toast(err.message);return;}
 }
 const updated=chargeProfile(),chosenConnector=$("station-filter-connector").value;
 stationFilters={network:$("station-filter-network").value,connector:updated.plugs.includes(chosenConnector)?chosenConnector:"",activity:""};
 if(!layerVisibility.charge){layerVisibility.charge=true;$("show-charging").setAttribute("aria-pressed","true");}
 stationFilterDialog.close();selectedPort=null;selectedSlot=null;renderStationResults();renderAlternative();if(selected)renderDetails();
 if(!updated.plugs.length)toast("Confirm your exact vehicle plug to show compatible charging stations.");
 else toast(filteredStations().length+" matching charging stations");
};
function renderNearMe(visible=filteredStations()){
 const content=$("near-me-station"),s=nearestChargingStations(visible,origin)[0];
 const locationLabel=origin.actual?(origin.stale?"Last known GPS":origin.accuracy>100?"Approximate GPS":"Current GPS"):origin.name+" reference";
 const heading=$("near-me-location");
 heading.textContent=origin.actual&&!origin.stale&&!(origin.accuracy>100)?"":locationLabel;
 heading.hidden=!heading.textContent;
 content.replaceChildren();
 if(s){
  const row=e("button",null,"near-me-row");row.type="button";
  const shortName=String(s.name||"Listed charging station").split(",")[0].trim();
  row.append(e("strong",shortName||"Listed charging station"),e("span",s.distanceKm.toFixed(1)+" km","near-me-distance"));
  row.title=locationLabel+" · Straight-line distance";
  row.onclick=()=>{if(!layerVisibility.charge){layerVisibility.charge=true;$("show-charging").setAttribute("aria-pressed","true");}openStation(s);};content.append(row);
 }else content.append(e("p",chargeProfile().plugs.length?"No matching chargers within 25 km.":"Confirm your vehicle plug in Filters.","near-me-empty"));
 $("near-me-count").textContent=s?"Nearest matching listed station: "+s.name+", "+s.distanceKm.toFixed(1)+" km straight-line from "+locationLabel:"No matching listed charging station";
}
function renderResults(){
 const q=$("station-search").value.trim().toLowerCase();renderStationResults(q);renderCareMarkers(q);
}
function populateTypes(){
 for(const [key,v] of Object.entries(VEHICLES)){let opt=e("option",v.label);opt.value=key;$("vehicle-type").append(opt);}
}
function populateBrands(type,chosen=""){
 const b=$("vehicle-brand");b.replaceChildren();let opt=e("option",type?"Select brand":"Choose a vehicle type first");opt.value="";b.append(opt);b.disabled=!VEHICLES[type];
 if(VEHICLES[type]){
  for(const name of VEHICLES[type].brands){opt=e("option",name);opt.value=name;b.append(opt);}
  opt=e("option","Other brand");opt.value="__other";b.append(opt);
  if(chosen)b.value=VEHICLES[type].brands.includes(chosen)?chosen:"__other";
 }
 setOtherBrand(chosen);
}
function setOtherBrand(value=""){
 const isOther=$("vehicle-brand").value==="__other";$("other-brand-wrap").hidden=!isOther;$("other-brand").required=isOther;
 $("other-brand").value=isOther?value:"";
}
function openVehicleDialog(){
 const dlg=$("vehicle-dialog");$("vehicle-title").textContent=profile?"Update your EV":"Tell us about your EV";
 $("vehicle-cancel").hidden=!profile;$("vehicle-type").value=profile?.type||"";populateBrands($("vehicle-type").value,profile?.brand||"");
 if(!dlg.open)dlg.showModal();
}
function updateVehicleLabel(){
 $("vehicle-label").textContent=profile?(profile.brand+(profile.model?" "+profile.model:"")):"My EV";
 $("vehicle-edit").title=profile?VEHICLES[profile.type].label+" · "+profile.brand+" (change vehicle)":"Set vehicle profile";
}
populateTypes();populateBrands("");updateVehicleLabel();$("repair-legend-icon").innerHTML=WRENCH_SVG;$("charge-legend-icon").innerHTML=CHARGER_PIN_SVG;$("service-legend-icon").innerHTML=SERVICE_PIN_SVG;
$("vehicle-edit").onclick=()=>launchOnboarding(true);
$("vehicle-type").onchange=()=>populateBrands($("vehicle-type").value);
$("vehicle-brand").onchange=()=>setOtherBrand();
$("vehicle-cancel").onclick=()=>$("vehicle-dialog").close();
$("vehicle-dialog").addEventListener("cancel",ev=>{if(!profile)ev.preventDefault();});
$("vehicle-form").onsubmit=ev=>{
 ev.preventDefault();const candidate={type:$("vehicle-type").value,brand:($("vehicle-brand").value==="__other"?$("other-brand").value:$("vehicle-brand").value).trim()};
 if(!validProfile(candidate))return;
 profile=candidate;save("cf-vehicle-v1",profile);resetPlugFilters();updateVehicleLabel();renderStationResults();$("vehicle-dialog").close();
 if(selectedCare)closePanel();
 recomputeCare();if(initialMapStarted)refreshCare();
};
for(const [kind,id] of [["charge","show-charging"],["service","show-service"],["repair","show-repair"]]){
 $(id).onclick=()=>{layerVisibility[kind]=!layerVisibility[kind];$(id).setAttribute("aria-pressed",String(layerVisibility[kind]));
  if((kind==="charge"&&selected)||(selectedCare?.kind===kind&&!layerVisibility[kind])){if(!layerVisibility[kind])closePanel();}
  renderResults();
 };
}
function setCareLayers(kind){
 layerVisibility.charge=false;layerVisibility.service=true;layerVisibility.repair=kind!=='electrical';
 for(const [key,id] of [["charge","show-charging"],["service","show-service"],["repair","show-repair"]])$(id).setAttribute("aria-pressed",String(layerVisibility[key]));
 $("station-search").value="";renderResults();
}
function recomputeCare(){
 careNearby=profile?nearbyCare(mergeCare(careSnapshot,communityCare),origin,profile):[];
 if(selectedCare){const fresh=careNearby.find(p=>p.id===selectedCare.id);if(fresh){selectedCare=fresh;const d=document.querySelector(".detail-distance");if(d)d.textContent=careDistance(fresh);}else closePanel();}
 renderCareMarkers($("station-search").value.trim().toLowerCase());
}
function renderCareMarkers(q=""){
 if(!careLayer)return;careLayer.clearLayers();
 const target=pointRoute&&pointRoute.kind!=="charge"?pointRoute.destination:null;
 const points=target&&!careNearby.some(p=>p.id===target.id)?[...careNearby,target]:careNearby;
 for(const p of points){
  if(target?.id!==p.id&&(!layerVisibility[p.kind]||(q&&![p.name,p.address,p.brand,...p.jobs].some(x=>String(x||"").toLowerCase().includes(q)))))continue;
  const active=selectedCare?.id===p.id||target?.id===p.id;
  const cls=p.kind==="service"?"care-map-dot service-pictogram":"care-wrench";
  const html='<div class="'+cls+(active?" selected":"")+'">'+(p.kind==="repair"?WRENCH_SVG:SERVICE_PIN_SVG)+'</div>';
  const label=(p.kind==="service"?"Service centre: ":"Basic repair: ")+p.name;
  const marker=L.marker([p.lat,p.lon],{icon:L.divIcon({className:"care-pin",html,iconSize:[34,34],iconAnchor:[17,17]}),title:label,zIndexOffset:active?600:50}).addTo(careLayer);
  marker.getElement()?.setAttribute("aria-label",label);
  marker.bindTooltip(e("span",label),{direction:"top",offset:[0,-18]});marker.on("click",()=>openCare(p));
 }
}
async function refreshCare(){
 if(!profile)return;
 const lookup={lat:origin.lat,lon:origin.lon};const key=lookup.lat.toFixed(2)+","+lookup.lon.toFixed(2);
 if(key!==communityKey){communityCare=[];communityPending=false;communityKey=key;communityAt=0;careLoadSeq++;recomputeCare();}
 const run=careLoadSeq;
 // Directory downloads once only after the owner chooses a vehicle.
 if(!careSnapshotPromise)careSnapshotPromise=fetch("/care-data.json").then(r=>{if(!r.ok)throw Error("Directory unavailable");return r.json();}).then(d=>{careSnapshot=Array.isArray(d.places)?d.places:[];}).catch(()=>{careSnapshotPromise=null;});
 await careSnapshotPromise;if(run!==careLoadSeq)return;recomputeCare();
 // A second non-blocking public map source; no exact GPS or vehicle brand is sent.
 if(communityPending||Date.now()-communityAt<15*60*1000)return;
 communityAt=Date.now();communityPending=true;
 try{
  const r=await fetch("/api/care?"+new URLSearchParams({lat:lookup.lat.toFixed(2),lon:lookup.lon.toFixed(2)}),{signal:AbortSignal.timeout(16000)});
  const d=await r.json();if(run!==careLoadSeq)return;if(!r.ok)throw Error("Source unavailable");communityCare=Array.isArray(d.places)?d.places:[];
 }catch{if(run!==careLoadSeq)return;}
 if(run===careLoadSeq){communityPending=false;recomputeCare();}
}
function careDistance(p){return p.distanceKm.toFixed(1)+" km from your location (straight-line)";}
function openCare(p){
 closePanel();following=false;selectedCare=p;$("detail-panel").hidden=false;$("detail-panel").scrollTop=0;
 if(map&&!isPointRoute(p)){map.setView([p.lat,p.lon],Math.max(13,map.getZoom()));if(innerWidth>700)map.panBy([135,0],{animate:false});}
 renderCareDetails();renderResults();
}
function showMyAppointments(){
 showFeature("care",{tab:"repair",focusHistory:true});
}
$("appointments-close").onclick=()=>$("appointments-dialog").close();
function cancelAppointment(id){
 const old=read("cf-care-appointments-v1",[]);
 try{const next=cancelDemoAppointment(old,id);
  if(!save("cf-care-appointments-v1",next))throw Error("Could not save cancellation.");
  appointments=next;toast("Demo appointment cancelled.");return true;
 }catch(err){toast(err.message);return false;}
}
function appointmentCard(a,onCancel){
 const row=e("div",null,"appointment-card");
 row.append(e("strong",a.placeName),e("span",day(a.from)+" · "+fmt(a.from)+" IST · "+a.brand,"muted"),e("span","Requested service: "+a.job,"muted"),e("span","Local request · "+(a.hoursConfirmed?"within listed hours":"time preference, hours unconfirmed"),"appt-demo"));
 if(a.reason)row.append(e("span","Reason for visit: "+a.reason,"muted"));
 if(a.completionNote)row.append(e("span","Visit note: "+a.completionNote,"muted"));
 const visitStatus=classifyVisit(a);row.append(e("span",({completed:"Demo service recorded as completed",scheduled:"Requested locally; not confirmed",unconfirmed:"Past · unconfirmed",cancelled:"Cancelled locally"})[visitStatus],"appt-demo"));
 if(visitStatus==="scheduled"){const c=e("button","Cancel appointment","btn clear");c.type="button";c.onclick=()=>{if(cancelAppointment(a.id))onCancel();};row.append(c);}
 return row;
}
function renderAppointmentsList(){
 const box=$("appointments-list");box.replaceChildren();
 appointments=read("cf-care-appointments-v1",[]);if(!Array.isArray(appointments))appointments=[];
 const list=appointments.filter(a=>Number.isFinite(a.from)&&Number.isFinite(a.to)).sort((a,b)=>a.from-b.from);
 if(!list.length)box.append(e("p","No appointments saved yet. Choose a service centre or repair shop on the map to make one.","muted"));
 for(const a of list)box.append(appointmentCard(a,()=>{renderAppointmentsList();if(selectedCare)renderCareDetails();}));
}
function renderHours(place){
 const card=e("section",null,"care-hours");card.setAttribute("aria-label","Opening and closing hours");
 const current=openingState(place);
 const top=e("div",null,"hours-head");top.append(e("strong","Opening hours"),e("span",current.label,"hours-state "+current.state));card.append(top);
 if(current.periods===null){
  card.append(e("p",place.hoursNote?"Listed: "+place.hoursNote:"Opening and closing times are not published in our directory. Contact the workshop.","muted"));
 }else if(current.periods.length){
  const line=e("div",null,"hours-today");line.append(e("span","Today · "+DAY_NAMES[new Date(istDateKey()+"T00:00:00Z").getUTCDay()]),e("strong",current.periods.map(([a,b])=>timeLabel(a)+" – "+timeLabel(b)).join(", ")));card.append(line);
 }else card.append(e("p","No listed opening hours today.","muted"));
 if(place.hours){
  const week=e("details",null,"hours-week");week.append(e("summary","View weekly timings (IST)"));
  for(const n of [1,2,3,4,5,6,0]){
   const row=e("div",null,"hours-row");const periods=Object.hasOwn(place.hours,String(n))?place.hours[n]:null;
   row.append(e("span",DAY_NAMES[n]),e("span",periods===null?"Not listed":periods.length?periods.map(([a,b])=>timeLabel(a)+" – "+timeLabel(b)).join(", "):"Closed"));week.append(row);
  }
  card.append(week);
 }
 card.append(e("small","Published schedule, not real-time status. Holidays and service hours may differ.","muted"));
 return card;
}
function renderAppointmentForm(place){
 const box=e("section",null,"appointment-section");box.id="appointment-section";
 box.append(heading("Service appointment"),e("p","Choose your service and time. Requests stay on this device.","muted"));
 const form=e("form",null,"appointment-form");form.setAttribute("aria-label","Schedule demo service appointment");
 const jobs=place.kind==="service"?["Routine servicing","Battery diagnostics","Motor diagnosis","Inverter / charging diagnosis","Warning or fault inspection","Other service"]:["Tyre / puncture repair","Wheel / basic mechanical check","Other basic repair"];
 const jobLabel=e("label","Service needed");jobLabel.htmlFor="appointment-job";
 const job=e("select");job.id="appointment-job";job.required=true;
 let opt=e("option","Select service");opt.value="";job.append(opt);for(const value of jobs){opt=e("option",value);opt.value=value;job.append(opt);}
 const reasonLabel=e("label","Reason for visit (optional)");reasonLabel.htmlFor="appointment-reason";
 const reason=e("input");reason.id="appointment-reason";reason.type="text";reason.maxLength=300;reason.placeholder="e.g. Unusual battery warning";
 const dateLabel=e("label","Preferred date");dateLabel.htmlFor="appointment-date";
 const date=e("input");date.id="appointment-date";date.type="date";date.required=true;date.min=istDateKey();date.max=addDays(date.min,14);date.value=date.min;
 // Begin with the next listed day that contains a future 30-minute window.
 if(place.hours)for(let i=0;i<=14;i++){const key=addDays(date.min,i),slots=appointmentSlots(place,key,appointments);if(slots?.some(s=>s.free)){date.value=key;break;}}
 const slotLabel=e("label","Preferred time (IST)");slotLabel.htmlFor="appointment-time";
 const timeArea=e("div",null,"appointment-times"),message=e("p","","muted appointment-message");
 const submit=e("button","Save appointment","btn primary wide");submit.type="submit";
 let timeControl=null;
 function renderTimes(){
  const slots=appointmentSlots(place,date.value,appointments);timeArea.replaceChildren();submit.disabled=false;
  if(slots===null){
   const t=e("input");t.type="time";t.step="1800";t.required=true;t.id="appointment-time";timeArea.append(t);timeControl=t;
   message.textContent="Hours for this date are unconfirmed. Enter your preferred time, not an available slot.";
  }else{
   const select=e("select");select.required=true;select.id="appointment-time";const empty=e("option",slots.length?"Select appointment time":"No times listed");empty.value="";select.append(empty);
   for(const slot of slots){const t=new Date(slot.from+330*60000).toISOString().slice(11,16),o=e("option",fmt(slot.from)+" – "+fmt(slot.to)+(slot.free?"":" · already saved"));o.value=t;o.disabled=!slot.free;select.append(o);}
   timeArea.append(select);timeControl=select;submit.disabled=!slots.some(s=>s.free);
   message.textContent=submit.disabled?"No future 30-minute windows on this date. Choose a different date.":"30-minute windows within listed hours; availability unconfirmed.";
  }
 }
 date.addEventListener("change",renderTimes);
 form.append(jobLabel,job,reasonLabel,reason,dateLabel,date,slotLabel,timeArea,message,e("p","Local-only appointment request. Service price and availability are unverified; the workshop is not contacted.","tiny-demo"),submit);
 form.onsubmit=ev=>{
  ev.preventDefault();try{
   const fresh=read("cf-care-appointments-v1",[]);appointments=Array.isArray(fresh)?fresh:[];
   const saved=saveAppointment(appointments,place,profile,{date:date.value,time:timeControl?.value,job:job.value,reason:reason.value});
   const next=[...appointments,saved];if(!save("cf-care-appointments-v1",next))throw Error("Browser storage is unavailable. Appointment not saved.");
   appointments=next;renderCareDetails();$("saved-appointments")?.scrollIntoView({block:"nearest"});toast("Demo appointment saved. Contact the workshop to confirm a real visit.");
  }catch(err){toast(err.message);renderTimes();}
 };
 renderTimes();box.append(form);
 const saved=e("div",null,"saved-appointments");saved.id="saved-appointments";
 const atPlace=appointments.filter(a=>a.placeId===place.id&&!isCancelledAppointment(a)&&a.to>Date.now()).sort((a,b)=>a.from-b.from);
 if(atPlace.length){saved.append(heading("Your appointments here"));for(const a of atPlace)saved.append(appointmentCard(a,renderCareDetails));}
 const all=e("button","My appointments ("+appointments.filter(a=>!isCancelledAppointment(a)&&a.to>Date.now()).length+")","btn clear wide");all.type="button";all.onclick=showMyAppointments;saved.append(all);box.append(saved);
 return box;
}
function renderCareDetails(){
 const p=selectedCare;if(!p)return;const box=$("detail-content");box.replaceChildren();
 $("detail-label").textContent=p.kind==="service"?"EV CARE · BRAND SERVICE CENTRE":"EV CARE · GENERAL REPAIR";
 box.append(e("h1",p.name,"detail-title"),e("p",p.address||"Address not listed","detail-desc"),e("p",careDistance(p),"detail-distance"),
 e("span",p.kind==="service"?p.brand+" · Manufacturer listing":"Multi-brand / basic jobs only","care-detail-badge"));
 box.append(renderHours(p));
 box.append(heading("Services to ask about"));
 const ul=e("ul",null,"care-jobs");for(const job of p.jobs||[])ul.append(e("li",job));box.append(ul);
 box.append(e("p",p.kind==="service"?"This is a published service location. Confirm your exact EV model, warranty, appointment and high-voltage repair capability before visiting.":"For basic tyre, wheel or other suitable mechanical work only. Call first to confirm your EV and the job. Do not use an unqualified shop for battery, motor, inverter or high-voltage repairs.","care-detail-note"));
 if(p.phone&&/^\+?[0-9 ()-]{7,24}$/.test(p.phone)){const a=e("a","Call "+p.phone,"btn clear wide care-link");a.href="tel:"+p.phone.replace(/[^+0-9]/g,"");box.append(a);}
 box.append(pointRouteControls(p,"Route to "+(p.kind==="service"?"service centre":"repair shop")+" ↗"));
 if(/^https:\/\//.test(p.sourceUrl||"")){const a=e("a","View original listing ↗","btn clear wide care-link");a.href=p.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";box.append(a);}
 box.append(renderAppointmentForm(p),reviewWidget(p));
 box.append(e("p","Source: "+p.source+". Published hours are not live. Availability, EV job acceptance and prices are not guaranteed.","muted"));
}
async function fetchStations({recenter=true,preserve=false}={}){ const lookup={lat:origin.lat,lon:origin.lon};lastSearchOrigin=lookup;lastSearchAt=Date.now();
 const run=++seq;$("map-status").textContent="Finding mapped chargers…";$("location-status").textContent=origin.actual?"Using your current location":origin.name+" · city reference point";
 if(!preserve){closePanel();positions=[];markerLayer?.clearLayers();if(!pointRoute)routeLayer?.clearLayers();renderNearMe([]);renderMap([]);}if(recenter)map?.setView([origin.lat,origin.lon],Math.max(13,map.getZoom()));renderOrigin();
 try{
 const request=fetch(`/api/stations?lat=${lookup.lat}&lon=${lookup.lon}&radius=25000`);void refreshCare();
 const r=await request;const d=await r.json();if(!r.ok)throw Error(d.error||"Stations unavailable");if(run!==seq)return;
 positions=d.stations.map(s=>({...s,distanceKm:distanceKm(origin,s)})).sort((a,b)=>a.distanceKm-b.distanceKm);if(selected){const fresh=positions.find(s=>s.id===selected.id);if(fresh){selected=fresh;renderAlternative();} }
 $("map-status").textContent=positions.length+" listed stations within 25 km";
 $("location-status").textContent=(origin.actual?"Current location":"City reference: "+origin.name)+" · "+(d.snapshot?"BEE published list":"OpenStreetMap data");
 if(!positions.length)toast("No listed stations within 25 km. Try another city.");
 renderStationResults();window.chargeflowTrack?.("station_search");
 }catch(err){if(run!==seq)return;$("map-status").textContent="Station source unavailable";toast(err.message);}
}
function stopWatch(){if(watchId!==null&&navigator.geolocation){navigator.geolocation.clearWatch(watchId);watchId=null;}watchGeneration++;}
function updateLocation(p,{force=false}={}){
 const next={name:"Your location",lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,actual:true,fixedAt:p.timestamp};
 if(![next.lat,next.lon,next.accuracy].every(Number.isFinite))return;
 const first=!origin.actual;
 if(origin.actual&&distanceKm(origin,next)<.5&&origin.area){next.area=origin.area;next.name="Near "+origin.area;}
 // Reject a suddenly much less precise reading if a better fix was acquired very recently.
 if(!force&&origin.actual&&origin.accuracy<=200&&next.accuracy>Math.max(1000,origin.accuracy*5)&&Date.now()-(origin.fixedAt||0)<90000){
  $("location-status").textContent="Waiting for a more accurate location fix";return;
 }
 origin=next;
 if(!initialMapStarted){startInitialMap();updateArea();return;}
 updateArea();
 renderOrigin();
 $("location-status").textContent=(origin.accuracy<=100?"Location":"Approximate location")+" · accuracy ±"+Math.round(origin.accuracy)+" m";
 if(first&&origin.accuracy>1000)toast("Your browser returned an approximate location. Try phone GPS or tap recenter on the map.");
 if(following&&map)map.setView([origin.lat,origin.lon],Math.max(map.getZoom(),first?14:13),{animate:false});
 const moved=lastSearchOrigin?distanceKm(lastSearchOrigin,origin):Infinity;
 if(first||force||!lastSearchOrigin||moved>=1&&Date.now()-lastSearchAt>=30000){fetchStations({recenter:following,preserve:!first&&!force});}
 else{
  positions=positions.map(s=>({...s,distanceKm:distanceKm(origin,s)})).sort((a,b)=>a.distanceKm-b.distanceKm);
  if(selected){const fresh=positions.find(s=>s.id===selected.id);if(fresh){selected=fresh;renderAlternative();const d=document.querySelector(".detail-distance");if(d)d.textContent=selected.distanceKm.toFixed(1)+" km from your location (straight-line)";}}
  recomputeCare();renderStationResults();
 }
}
function requestLocation({reuseRecentFix=false,preserveFollow=false}={}){
 if(!navigator.geolocation){toast("Location unsupported. Select a city.");return;}
 stopWatch();trackingWanted=true;if(!preserveFollow)following=true;
 if(!reuseRecentFix){$("location-status").textContent="Waiting for location permission…";}
 const generation=watchGeneration;let fresh=true;
 watchId=navigator.geolocation.watchPosition(p=>{
  if(generation!==watchGeneration)return;
  const movedFromFirst=distanceKm(origin,{lat:p.coords.latitude,lon:p.coords.longitude});
  // On resume retain the last location and map view until an acceptable fix arrives.
  if(preserveFollow&&fresh&&origin.actual&&origin.accuracy<=250&&p.coords.accuracy>Math.max(1000,origin.accuracy*5)&&movedFromFirst>.5){fresh=false;$("location-status").textContent="Refreshing location · last fix shown";return;}
  const force=fresh&&(!origin.actual||!preserveFollow&&(!reuseRecentFix||movedFromFirst>=1));fresh=false;updateLocation(p,{force});
 },err=>{
  if(generation!==watchGeneration)return;
  if(err.code===1){trackingWanted=false;stopWatch();}
  $("location-status").textContent=origin.actual?"Location temporarily unavailable; last fix shown":"Location not shared · showing city reference";
  if(origin.actual){origin={...origin,stale:true};renderOrigin();}
  else{if(!initialMapStarted)startInitialMap();toast("Current location unavailable. Select a city or allow GPS and tap recenter.");}
 },{timeout:12000,maximumAge:reuseRecentFix?10000:0,enableHighAccuracy:true});
}
$("city").addEventListener("change",()=>{if($("city").value==="__live"){requestLocation();return;}if(CITIES[$("city").value]){trackingWanted=false;stopWatch();areaGeneration++;areaKey="";$("area-credit").hidden=true;origin={...CITIES[$("city").value],actual:false};if(!initialMapStarted)startInitialMap();else fetchStations();}});
$("station-search").addEventListener("input",()=>{renderResults();if($("station-search").value.trim())window.chargeflowTrack?.("station_search");});
$("zoom-in").onclick=()=>map?.zoomIn();$("zoom-out").onclick=()=>map?.zoomOut();$("recenter").onclick=()=>{following=true;if(origin.actual&&!origin.stale){map?.setView([origin.lat,origin.lon],Math.max(14,map.getZoom()));if(!trackingWanted||watchId===null)requestLocation({reuseRecentFix:true});}else requestLocation();};
document.addEventListener("visibilitychange",()=>{if(document.hidden){stopWatch();}else if(trackingWanted){requestLocation({reuseRecentFix:true,preserveFollow:true});}});
window.addEventListener("pagehide",stopWatch);
window.addEventListener("pageshow",event=>{if(event.persisted&&trackingWanted&&watchId===null&&!document.hidden)requestLocation({reuseRecentFix:true,preserveFollow:true});});
function closePanel(){$("alternative-island").hidden=true;document.querySelector(".map-app").classList.remove("has-alternative");selected=null;selectedCare=null;selectedPort=null;selectedSlot=null;$("detail-panel").hidden=true;if(!pointRoute)routeLayer?.clearLayers();}
function dismissPanel(){const fit=isPointRoute(selectedCare||selected);closePanel();renderResults();if(fit&&pointRoute?.layer)fitPointRoute();}
$("close-panel").onclick=dismissPanel;document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&$("evflow-view").hidden&&!$("vehicle-dialog").open&&!$("appointments-dialog").open&&!$("station-filter-dialog").open&&!$("detail-panel").hidden)dismissPanel();});
function heading(text){return e("h3",text,"section-label");}

function renderAlternative(){
 const alt=nextAlternative(filteredStations(),selected);
 const island=$("alternative-island");island.hidden=!alt;document.querySelector(".map-app").classList.toggle("has-alternative",!!alt);
 if(!alt)return;
 $("alternative-name").textContent=alt.name;
 const extra=alt.distanceKm-selected.distanceKm;
 $("alternative-distance").textContent=alt.distanceKm.toFixed(1)+" km from you · "+(extra>=0?"+"+extra.toFixed(1)+" km farther":Math.abs(extra).toFixed(1)+" km closer")+" (straight-line)";
 island.onclick=()=>openStation(alt);
}
function openStation(station){selectedCare=null;following=false;selected=station;selectedPort=null;selectedSlot=null;$("detail-panel").hidden=false;$("detail-panel").scrollTop=0;if(!pointRoute)routeLayer?.clearLayers();if(map&&!isPointRoute(station)){const width=innerWidth>700?400:0;map.setView([station.lat,station.lon],Math.max(13,map.getZoom()));if(width)map.panBy([width/3,0],{animate:false});}renderDetails();renderResults();renderAlternative();}
function renderDetails(){
 const s=selected;if(!s)return;
 const box=$("detail-content");box.replaceChildren();
 $("detail-label").textContent="LISTED LOCATION · LIVE STATUS UNKNOWN";
 box.append(e("h1",s.name,"detail-title"),e("p",s.address||"Address not listed","detail-desc"));
 const source=e("a","View original station listing ↗","muted");source.target="_blank";source.rel="noopener noreferrer";source.href=s.sourceUrl||"https://www.openstreetmap.org/"+s.id;box.append(source);
 const ports=demoPorts(s),free=demoFree(s),spec=chargeProfile();
 if(selectedPort){const replacement=ports.find(p=>p.id===selectedPort.id);if(!replacement){selectedPort=null;selectedSlot=null;}else selectedPort=replacement;}
 if(s.sourceDataAsOf)box.append(e("span","Government-listed location · source as of "+s.sourceDataAsOf,"care-detail-badge"));
 else if(s.source)box.append(e("p",s.source,"muted"));
 if(s.independent)box.append(e("span","Independent operator listing · confirm access and status","care-detail-badge"));
 if(s.phone&&/^\+?[0-9]{7,15}$/.test(s.phone)){const call=e("a","Call station","btn clear wide care-link");call.href="tel:"+s.phone;box.append(call);}
 const location=e("p",s.distanceKm.toFixed(1)+" km from your location (straight-line)","detail-distance");box.append(createFlowScoreCard(s,spec,stationFilters.connector,origin));box.append(location,createStationActivityIndicator(s.id));box.append(pointRouteControls(s,"Route to station ↗"));
 const match=e("section",null,"care-detail-note");
 match.append(e("strong","Your EV charging plugs"),e("p",plugText(spec)||"Vehicle charging plug not confirmed","muted"),e("p",spec.basis+" · "+(spec.note?spec.note+" ":"")+"Only matching listed plugs shown. Confirm actual connector, voltage, access and equipment with the operator.","muted"));
 if(spec.source){const link=e("a","Vehicle connector reference ↗","muted");link.href=spec.source;link.target="_blank";link.rel="noopener noreferrer";match.append(link);}
 if(!ports.length){const choose=e("button",spec.plugs.length?"Change connector filter":"Confirm vehicle plug","btn clear wide");choose.onclick=openStationFilter;match.append(e("p",spec.plugs.length?"No compatible listed plug at this location for the current selection.":"Select your actual plug from the vehicle manual before booking.","muted"),choose);}
 box.append(match);
 const top=e("div",null,"bay-title");top.append(heading("Matching charging points"),e("span",free+" of "+ports.length+" bays free","bay-count"));box.append(top);
 box.append(e("p","Listed location; verify access and status before travel. Bays, prices and bookings are simulated.","tiny-demo"));
 const overview=e("div",null,"bay-grid");
 for(const p of ports){
  const now=Date.now(),active=bookings.find(b=>b.connector===p.id&&b.from<=now&&b.to>now),busy=Math.max(p.busyUntil,active?.to||0),isBusy=busy>now;
  const mins=Math.max(1,Math.ceil((busy-now)/60000));
  const bay=e("button",null,"bay "+(isBusy?"occupied":"available")+(selectedPort?.id===p.id?" active":""));bay.type="button";bay.setAttribute("aria-label",p.name+", "+p.type+", "+(isBusy?"demo occupied, about "+mins+" minutes remaining":"demo available"));
  const picture=e("div",null,"bay-art");
  picture.innerHTML='<svg viewBox="0 0 86 112" role="img" aria-label="'+(isBusy?'Car connected to charger':'Empty charging bay')+'"><path class="bay-floor" d="M4 102H82M12 86L4 102M74 86L82 102"/><rect x="17" y="8" width="28" height="54" rx="7" class="charger-body"/><rect x="22" y="15" width="18" height="16" rx="3" class="charger-screen"/><path d="M32 34l-6 8h5l-1 6 8-10h-6z" class="charger-bolt"/><rect x="22" y="55" width="18" height="5" rx="2" class="charger-foot"/>'+(isBusy?'<path d="M45 30C71 28 73 48 57 63" class="charge-cable"/><path d="M18 89L24 71Q27 65 33 65H56Q61 65 64 72L70 89V99H18z" class="car-body"/><path d="M29 73H58L62 84H25z" class="car-window"/><rect x="20" y="91" width="10" height="5" rx="2" class="car-light"/><rect x="58" y="91" width="10" height="5" rx="2" class="car-light"/><circle cx="58" cy="63" r="3" class="charge-pulse"/>':'<rect x="25" y="75" width="37" height="17" rx="3" class="empty-bay"/><path d="M43 79v9m-4-4h8" class="empty-plus"/>')+'</svg>';
  bay.append(picture,e("b",p.name),e("small",p.type,"bay-connector"),e("span",isBusy?mins+" min":"Free","bay-state"));bay.onclick=()=>{selectedPort=p;selectedSlot=null;renderDetails();$("slot-heading")?.scrollIntoView({block:"nearest",behavior:"smooth"});};overview.append(bay);
 }
 box.append(overview);
 if(ports.length)box.append(heading("Reserve a charging slot"),e("p","Select a matching bay to book a 30-minute slot.","muted"));
 if(!selectedPort){
  const p=ports.find(p=>p.busyUntil<=Date.now())||ports[0];if(p){const c=e("button","View "+p.name+" slots","btn clear wide");c.onclick=()=>{selectedPort=p;selectedSlot=null;renderDetails();$("slot-heading")?.scrollIntoView({block:"nearest"});};box.append(c);}
 }
 if(selectedPort){const p=selectedPort;const h=heading("Book a slot · "+p.name);h.id="slot-heading";box.append(h,e("p",p.type+" · Sample "+p.power+" kW · Sample tariff ₹"+p.price+"/kWh (unverified)"+(p.discount?" · "+Math.round(p.discount*100)+"% idle discount":""),"slot-tariff"),e("p","30-minute sample slots · IST","muted"),createStationActivityIndicator(s.id));
 const grid=e("div",null,"slot-grid");const slots=nextSlots(Date.now(),bookings,p.id,p.busyUntil,10);for(const slot of slots){const b=e("button",day(slot.from)+" · "+fmt(slot.from),"slot"+(selectedSlot?.from===slot.from?" selected":""));b.disabled=!slot.free;b.onclick=()=>{selectedSlot=slot;renderDetails();$("slot-heading")?.scrollIntoView({block:"nearest"});};grid.append(b);}box.append(grid);
 if(selectedSlot){box.append(e("p",fmt(selectedSlot.from)+" – "+fmt(selectedSlot.to)+" · Sample tariff ₹"+p.price+"/kWh (unverified)","slot-tariff"),e("p","Saved only on this device. No real charger is reserved and no payment is taken.","tiny-demo"));const confirm=e("button","Confirm demo reservation","btn primary wide");confirm.onclick=()=>{
 try{if(!demoPorts(s).some(port=>port.id===p.id))throw Error("This plug does not match your selected EV.");bookings=read("cf-demo-bookings-v1",[]);const b=reserveSlot(bookings,selectedSlot,Date.now(),p.busyUntil);b.stationId=s.id;b.stationName=s.name;b.operator=s.operator||null;b.portName=p.name;b.plugType=p.type;b.tariff=p.price;b.baseTariff=p.basePrice;b.vehicleType=profile?.type??null;b.vehicleBrand=profile?.brand??null;bookings.push(b);if(!save("cf-demo-bookings-v1",bookings)){bookings.pop();throw Error("Browser storage is unavailable; reservation not saved.");}selectedSlot=null;renderDetails();renderResults();window.chargeflowTrack?.("demo_booking");toast("Demo reservation saved. No real charger has been booked.");showFeature("bookings",{reservationId:b.id});}
 catch(err){toast(err.message);renderDetails();}
 };box.append(confirm);}}
 const reservations=bookings.filter(b=>b.stationId===s.id&&bookingState(b)==="reserved");
 if(reservations.length){box.append(heading("Your reservations"));for(const b of reservations){const row=e("div",null,"booking-row");row.append(e("span",b.portName+" · "+day(b.from)+" "+fmt(b.from)));const c=e("button","Cancel","btn clear");c.onclick=()=>{bookings=read("cf-demo-bookings-v1",[]).filter(x=>x.id!==b.id);if(!save("cf-demo-bookings-v1",bookings)){toast("Could not save cancellation.");return;}renderDetails();renderResults();toast("Demo reservation cancelled.");};row.append(c);box.append(row);}}
 const ledger=e("button","View bookings & payments","btn clear wide");ledger.onclick=()=>showFeature("bookings");const facilities=e("button","Station facilities","btn clear wide");facilities.onclick=()=>showFeature("facilities",s);const report=e("button","Report charger / company issue","btn clear wide");report.onclick=()=>showFeature("bookings",{ownerPanel:"report",stationName:s.name,portName:selectedPort?.name||"",company:s.operator==="Unknown"?"":s.operator||""});box.append(ledger,facilities,report,reviewWidget(s),e("p","No real-time charger connection, booking or payment.","muted"));
}
function isPointRoute(s){return !!s&&pointRoute?.destination.id===s.id&&pointRoute.kind===(s.kind||"charge");}
function clearPointRoute(){
 pointRoute?.controller.abort();pointRoute=null;routeLayer?.clearLayers();
}
function fitPointRoute(){
 if(!map||!pointRoute?.layer)return;
 const open=!$("detail-panel").hidden,desktop=innerWidth>700;
 map.fitBounds(pointRoute.layer.getBounds(),{paddingTopLeft:[55,desktop?100:Math.min(250,Math.floor(innerHeight*.35))],paddingBottomRight:desktop&&open?[410,50]:[30,50]});
}
function pointRouteControls(s,label){
 const box=e("div");box.id="point-route-actions";
 if(isPointRoute(s)){
  const status=e("p",pointRoute.pending?"Calculating route…":pointRoute.summary,"detail-distance");status.setAttribute("role","status");
  const cancel=e("button","Cancel Route","btn clear wide");cancel.type="button";cancel.onclick=()=>{
   if(!isPointRoute(s))return;clearPointRoute();refreshPointRouteControls();renderResults();toast("Route cancelled.");
  };box.append(status,cancel);
 }else{
  const button=e("button",label,"btn primary wide");button.type="button";button.onclick=()=>drawRoute(s);box.append(button);
 }
 return box;
}
function refreshPointRouteControls(){
 const s=selectedCare||selected,box=$("point-route-actions");if(!s||!box)return;
 const label=selectedCare?"Route to "+(s.kind==="service"?"service centre":"repair shop")+" ↗":"Route to station ↗";
 box.replaceWith(pointRouteControls(s,label));
}
async function drawRoute(s){
 window.chargeflowTrack?.("route");clearPointRoute();following=false;
 const request={destination:{...s},kind:s.kind||"charge",controller:new AbortController(),pending:true,layer:null,summary:""};
 pointRoute=request;refreshPointRouteControls();renderResults();
 const q=new URLSearchParams({aLat:origin.lat,aLon:origin.lon,bLat:s.lat,bLon:s.lon});try{
  const r=await fetch("/api/route?"+q,{signal:request.controller.signal});const d=await r.json();if(!r.ok)throw Error(d.error);
  if(pointRoute!==request)return;
  if(!map||!d.geometry||!Number.isFinite(d.distanceKm)||!Number.isFinite(d.durationMinutes))throw Error("Route unavailable");
  request.layer=L.geoJSON(d.geometry,{style:{color:"#69cfff",weight:5,opacity:.95}}).addTo(routeLayer);
  request.pending=false;request.summary=d.distanceKm.toFixed(1)+" km driving · "+Math.round(d.durationMinutes)+" min (estimate)";
  fitPointRoute();refreshPointRouteControls();toast("Route displayed · no real-time traffic data.");
 }catch(err){if(pointRoute!==request)return;clearPointRoute();refreshPointRouteControls();renderResults();toast("Route service unavailable; use another navigation app.");}
}
document.addEventListener("storage",ev=>{if(ev.key==="cf-care-appointments-v1"){appointments=read("cf-care-appointments-v1",[]);if(!Array.isArray(appointments))appointments=[];if(selectedCare)renderCareDetails();if($("appointments-dialog").open)renderAppointmentsList();}if(ev.key==="cf-demo-bookings-v1"){bookings=read("cf-demo-bookings-v1",[]);renderResults();if(selected)renderDetails();}});
function startInitialMap(){
 if(initialMapStarted)return;
 initialMapStarted=true;clearTimeout(initialMapTimer);
 if(!origin.actual)$("city").value=Object.entries(CITIES).find(([,v])=>v.name===origin.name)?.[0]||"rajahmundry";
 initMap();fetchStations();
}
// Wait for the early GPS result before displaying a city fallback. A recent quick fix
// allows a responsive first map; precise tracking continues without extra tile preloads.
function startInitialLocation(){
 // The initial document selects the first viewport and preloads its center tile.
 // Consume the same fix, preventing fallback tiles and duplicate station requests.
 const early=window.chargeflowInitialPosition;
 if(early){
  early.then(fix=>{
   window.chargeflowInitialPosition=null;
   if(initialMapStarted)return;
   if(fix){updateLocation(fix,{force:true});requestLocation({reuseRecentFix:true});}
   else{startInitialMap();requestLocation();}
  }).catch(()=>{startInitialMap();requestLocation();});
  return;
 }
 const start=()=>{startInitialMap();requestLocation();};
 if(!navigator.geolocation||!navigator.permissions?.query){start();return;}
 let settled=false;
 const fallback=setTimeout(()=>{if(!settled){settled=true;start();}},100);
 navigator.permissions.query({name:"geolocation"}).then(permission=>{
  if(settled)return;settled=true;clearTimeout(fallback);
  if(permission.state==="granted"){initialMapTimer=setTimeout(startInitialMap,10000);requestLocation();}
  else if(permission.state==="prompt"){initialMapTimer=setTimeout(startInitialMap,10000);requestLocation();}else start();
 }).catch(()=>{if(!settled){settled=true;clearTimeout(fallback);start();}});
}
function applyVehicle(candidate,mode){
 if(!validProfile(candidate))return;
 save("cf-operator-session-v1",null);
 profile=candidate;save("cf-vehicle-v1",profile);resetPlugFilters();
 const existing=read("cf-owner-v1",{})||{};
 save("cf-owner-v1",{...existing,model:profile.model,vehicleKey:profile.type+":"+profile.brand});
 updateVehicleLabel();if(selectedCare||selected)closePanel();recomputeCare();renderStationResults();
 if(!chargeProfile().plugs.length)toast("Confirm your vehicle plug using the filter before choosing a charger.");
 if(initialMapStarted){map?.invalidateSize({pan:false});refreshCare();if(resumeOwnerTracking){resumeOwnerTracking=false;requestLocation();}}
 else{if(!window.chargeflowInitialPosition)window.chargeflowStartPosition?.();startInitialLocation();}
}
const OPERATOR_SESSION="cf-operator-session-v1";
let operatorCleanup=null,resumeOwnerTracking=false,operatorActive=false;
async function launchOperator(companyName){
 const company=companyIdentity(companyName);if(!company){save(OPERATOR_SESSION,null);launchOnboarding();return;}
 operatorActive=true;const mapRoot=document.querySelector(".map-app");
 resumeOwnerTracking=trackingWanted;trackingWanted=false;stopWatch();clearTimeout(initialMapTimer);
 mapRoot.hidden=true;mapRoot.inert=true;
 const shell=document.getElementById("operator-workspace");shell.hidden=false;shell.inert=false;
 shell.textContent="Loading operator demo workspace…";
 save(OPERATOR_SESSION,{mode:"demo",role:"operator",company:company.name});
 try{
  const mod=await loadClientModule("operator.mjs",{baseUrl:import.meta.url});
  operatorCleanup=mod.openOperatorWorkspace(shell,{read,save,companyName:company.name,exit:()=>{
   operatorCleanup?.();operatorCleanup=null;shell.hidden=true;shell.inert=true;shell.replaceChildren();
   save(OPERATOR_SESSION,null);operatorActive=false;mapRoot.hidden=false;mapRoot.inert=false;launchOnboarding();
  }});
 }catch(err){shell.replaceChildren(e("p","The operator workspace could not load. Please try again."));const back=e("button","Return to login");back.onclick=()=>{save(OPERATOR_SESSION,null);operatorActive=false;shell.hidden=true;shell.inert=true;mapRoot.hidden=false;mapRoot.inert=false;launchOnboarding();};shell.append(back);}
}
function launchOnboarding(edit=false){
 beginOnboarding({initial:profile,read,save,finish:applyVehicle,toast,edit,onOperator:launchOperator});
}
const onboarding=read("cf-onboarding-v2",null);
const operatorSession=read(OPERATOR_SESSION,null);
if(operatorSession?.role==="operator"&&operatorSession?.mode==="demo"&&companyIdentity(operatorSession.company))launchOperator(operatorSession.company);
else if(!profile||!onboarding?.completed)launchOnboarding();
else startInitialLocation();
setInterval(()=>{if(positions.length){renderResults();if(selected&&!selectedSlot)renderDetails();}
 if(selectedCare){const previous=document.querySelector(".care-hours");if(previous){const next=renderHours(selectedCare);const week=next.querySelector("details");if(week)week.open=!!previous.querySelector("details")?.open;previous.replaceWith(next);}}
},60000);

// Update history labels and poll the authorized station feed while visible.
setInterval(()=>refreshVisibleStationActivity(),15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshVisibleStationActivity();});

// EVFlow fullscreen navigation, lazy feature modules and device-local records.
let activeView=null,lastTrigger=null;
const ownerNavId=globalThis.crypto?.randomUUID?.()||String(Date.now());
const viewFrames=[];
let navigationReturning=false;
const ownerState=()=>({...(history.state||{}),evflowOwner:{id:ownerNavId,depth:viewFrames.length,local:viewFrames.at(-1)?.localDepth||0}});
function syncOwnerBase(){if(history.state?.evflowOwner?.id!==ownerNavId||history.state?.evflowOwner?.depth!==0)history.replaceState({...history.state,evflowOwner:{id:ownerNavId,depth:0}},'');}

const featureNames={profile:"Profile",features:"Features",trip:"Planning trip",bookings:"Bookings",facilities:"Facilities",assistance:"Assistance",care:"EV Care",commercial:"Commercial Drivers",explore:"Explore EVs","market-management":"Rent & sale management","charging-plan":"Charging plan",experience:"Experience rankings",news:"EV News"};
const view=$("evflow-view"),viewContent=$("evflow-content"),mapApp=document.querySelector(".map-app");
function disposeFrame(frame){if(!frame)return;frame.disposed=true;try{frame.cleanup?.();}catch{}frame.node.remove();}
// Retain each previous feature's actual DOM, inputs and scroll offset until it
// is popped. Detached pages cannot be interacted with and have unique IDs
// when mounted. Their cleanup runs when discarded or returning to the map.
function captureFrame(){const frame=viewFrames.at(-1);if(frame){frame.scroll=view.scrollTop;frame.focus=document.activeElement;}}
function presentFrame(frame,{animate=false,restore=false}={}){
 activeView=frame?.name??null;
 if(!frame){viewContent.replaceChildren();view.hidden=true;mapApp.inert=false;lastTrigger?.focus({preventScroll:true});map?.invalidateSize({pan:false});return;}
 const parent=viewFrames.at(-2),back=$("evflow-back");back.textContent=parent||frame.localDepth?"← Back":"← Map";back.setAttribute("aria-label",frame.localDepth?"Go back within "+featureNames[frame.name]:parent?"Go back to "+featureNames[parent.name]:"Return to map");
 view.setAttribute("aria-label",featureNames[frame.name]);mapApp.inert=true;view.hidden=false;
 viewContent.replaceChildren(frame.node);view.classList.remove("opening");
 if(animate){void view.offsetWidth;view.classList.add("opening");}
 view.scrollTop=restore?frame.scroll:0;
 if(restore&&frame.focus?.isConnected)frame.focus.focus?.({preventScroll:true});else viewContent.focus({preventScroll:true});
 if(restore){const y=frame.scroll;requestAnimationFrame(()=>{if(viewFrames.at(-1)===frame){view.scrollTop=y;}});}
}
function restoreDepth(depth){
 const n=Math.max(0,Math.min(viewFrames.length,depth));
 while(viewFrames.length>n)disposeFrame(viewFrames.pop());
 presentFrame(viewFrames.at(-1),{restore:true});
}
function closeView(){
 const depth=viewFrames.length;if(!depth)return;
 const count=viewFrames.reduce((n,f)=>n+1+(f.localDepth||0),0);
 restoreDepth(0);if(history.state?.evflowOwner?.id===ownerNavId&&history.state.evflowOwner.depth===depth){navigationReturning=true;history.go(-count);}
}
function backView(){
 const frame=viewFrames.at(-1);if(!frame)return;
 const depth=viewFrames.length;
 if(history.state?.evflowOwner?.id===ownerNavId&&history.state.evflowOwner.depth===depth)history.back();
 else restoreDepth(depth-1);
}
window.addEventListener("popstate",event=>{
 if(operatorActive)return;
 if(navigationReturning){navigationReturning=false;return;}
 const state=event.state?.evflowOwner;
 if(viewFrames.length){
  const frame=viewFrames.at(-1);
  if(state?.id===ownerNavId&&state.depth===viewFrames.length&&(state.local||0)<frame.localDepth){
   const next=state.local||0;while(frame.localDepth>next){frame.localDepth--;frame.onLocalBack?.();}const parent=viewFrames.at(-2),back=$("evflow-back");back.textContent=parent||frame.localDepth?"← Back":"← Map";back.setAttribute("aria-label",frame.localDepth?"Go back within "+featureNames[frame.name]:parent?"Go back to "+featureNames[parent.name]:"Return to map");return;
  }
  restoreDepth(state?.id===ownerNavId?state.depth:0);
 }

});
function showRoute(route){closeView();if(!map||!route?.geometry)return;clearPointRoute();closePanel();following=false;renderResults();L.geoJSON(route.geometry,{style:{color:"#69cfff",weight:5,opacity:.95}}).addTo(routeLayer);if(routeLayer.getLayers().length)map.fitBounds(routeLayer.getLayers()[0].getBounds(),{paddingTopLeft:[55,180],paddingBottomRight:[40,60]});}
function openStationFromView(station){closeView();if(!station||!Number.isFinite(station.lat)||!Number.isFinite(station.lon))return;openStation({...station,distanceKm:distanceKm(origin,station)});}
function changeBooking(old,next){
 const records=read("cf-demo-bookings-v1",[]);if(!Array.isArray(records)||!records.some(b=>b.id===old.id)){toast("This reservation is no longer saved.");return false;}
 const revised=next?records.map(b=>b.id===old.id?next:b):records.filter(b=>b.id!==old.id);
 if(!save("cf-demo-bookings-v1",revised)){toast("Could not save booking change.");return false;}
 bookings=revised;if(selected)renderDetails();renderResults();return true;
}
function reviewWidget(p){
 const card=e("section",null,"care-detail-note");card.append(heading("Rate your experience"),e("p","Save your own rating on this device. No public score or rating is invented.","muted"));
 const row=e("div",null,"evflow-rating");
 for(let n=1;n<=5;n++){const b=e("button","★");b.type="button";b.setAttribute("aria-label",n+" star"+(n===1?"":"s"));b.setAttribute("aria-pressed",String((reviews[p.id]?.sum||0)>=n));b.onclick=()=>{
  const next={...reviews,[p.id]:{sum:n,count:1}};if(!save("cf-reviews-v1",next)){toast("Could not save rating.");return;}reviews=next;for(const [i,button] of Array.from(row.children).entries())button.setAttribute("aria-pressed",String(i<n));toast("Your local experience rating is saved.");};row.append(b);}
 card.append(row);return card;
}
function checkSessions(){
 const old=read("cf-demo-bookings-v1",[]);if(!Array.isArray(old))return;let changed=false;
 for(const b of old){if(b.session?.demo&&b.session.endAt<=Date.now()&&!b.session.notified){b.session.notified=true;changed=true;const enabled=read("cf-completion-alert-v1",("Notification" in window&&Notification.permission==="granted"))===true;if(!enabled)continue;toast("Demo charge completed at "+(b.stationName||"your station")+". Open Bookings to record a demo payment.");
  try{if("Notification" in window&&Notification.permission==="granted"&&document.hidden)navigator.serviceWorker?.ready.then(reg=>reg.showNotification("EVFlow · Demo charging complete",{body:"Your simulated session has finished. Open EVFlow to view the sample receipt.",tag:"evflow-demo-completion"})).catch(()=>{});}catch{}
 }}
 if(changed&&save("cf-demo-bookings-v1",old))bookings=old;
}
setInterval(checkSessions,1000);document.addEventListener("visibilitychange",checkSessions);
function completeAppointment(a,note){
 const records=read("cf-care-appointments-v1",[]);
 try{
  const next=completeDemoAppointment(records,a.id,Date.now(),note);
  if(!save("cf-care-appointments-v1",next))throw Error("Could not save demo service completion.");
  appointments=next;toast(Number.isFinite(a.completedAt)?"Local visit note saved.":"Demo visit recorded as completed. No workshop confirmation is implied.");return true;
 }catch(err){toast(err.message);return false;}
}
const ctx={getAppointments:()=>{const records=read("cf-care-appointments-v1",[]);return Array.isArray(records)?records:[];},completeAppointment,cancelAppointment,getProfile:()=>profile,getChargeProfile:chargeProfile,getCompatibleStations:()=>positions.filter(s=>matchesVehicleStation(s,chargeProfile())),getOrigin:()=>({...origin}),getStations:()=>positions.slice(),getCare:()=>careNearby.slice(),refreshCare:async()=>{await refreshCare();return careNearby.slice();},getBookings:()=>bookings.slice(),getReviews:()=>({...reviews}),read,save,toast,closeView,showFeature,openStation:openStationFromView,openCare:p=>{closeView();setCareLayers(p?.kind==='service'?'electrical':'basic');openCare(p);},openCareMap:kind=>{closeView();closePanel();setCareLayers(kind);},showRoute,changeBooking,openAppointments:showMyAppointments,
 editVehicle:()=>{closeView();launchOnboarding(true);},signOut:async()=>{
  if(!window.confirm("Sign out on this device? Your saved local demo records will be cleared."))return;
  for(const key of ["cf-owner-v1","cf-vehicle-v1","cf-demo-bookings-v1","cf-care-appointments-v1","cf-reviews-v1","cf-facility-visits-v1","cf-completion-alert-v1","cf-onboarding-v2","cf-onboarding-pending-v2","cf-owner-care-v1","cf-parking-v1","cf-marketplace-v1","cf-demo-wallet-topups-v1","cf-demo-swaps-v1","cf-charging-plan-v1","cf-partnership-drafts-v1","cf-battery-level-v1","cf-private-charger-drafts-v1","cf-charge-issue-drafts-v1",VEHICLE_PLUG_KEY]){try{localStorage.removeItem(key);}catch{toast("Storage unavailable; clear browser data manually.");return;}}
  clearPointRoute();profile=null;bookings=[];appointments=[];reviews={};import("./trip.mjs").then(m=>m.clearTrip()).catch(()=>{});updateVehicleLabel();closeView();closePanel();recomputeCare();launchOnboarding();
 }};
function featureBlock(name,title,desc,icon){const b=e("button",null,"evflow-feature");b.type="button";const i=e("i",icon);i.setAttribute("aria-hidden","true");b.append(i,e("strong",title),e("small",desc),e("b","↗"));b.onclick=()=>showFeature(name);return b;}
async function renderMenu(frame){
 const viewContent=frame.node;
 viewContent.append(e("p","EV NETWORK","evflow-kicker"),e("h1","Your EV, beyond the map.","evflow-title"),e("p","One place to plan, charge, maintain and get help for your electric vehicle.","evflow-intro"));
 const grid=e("div",null,"evflow-feature-grid");grid.append(featureBlock("trip","Planning trip","Plan a journey with listed charging stops.","↗"),featureBlock("bookings","Bookings","Slots, UPI, refunds and charger support.","▤"),featureBlock("facilities","Facilities","Explore listed hub amenities and booking options.","▧"),featureBlock("care","EV Care","Service, battery care, parts and parking.","✚"),featureBlock("explore","Explore EVs","Buy, second-hand, rent, sell and explore parts.","◇"));if(profile&&["car","bike","auto"].includes(profile.type))grid.append(featureBlock("commercial","Commercial Drivers","Pickup areas and nearby charging stops.","◷"));viewContent.append(grid);
 const visual=e("section");viewContent.append(visual);
 const module=await loadClientModule("vehicle-visual.mjs",{baseUrl:import.meta.url});if(frame.disposed)return;
 const cleanVehicle=module.renderVehicleVisual(visual,profile,{mode:"features"});
 const newsPreview=e("section");viewContent.append(newsPreview);
 const story=e("section");viewContent.append(story);
 const cleanStory=module.renderFeatureStory?.(story,profile,{openFeature:showFeature});
 frame.cleanup=()=>{cleanVehicle?.();if(typeof cleanStory==="function")cleanStory();};
 try{const news=await loadClientModule("news.mjs",{baseUrl:import.meta.url});if(frame.disposed)return;news.renderNewsPreview(newsPreview,{showFeature});}catch{if(frame.disposed)return;const open=e("button","Explore EV News →","ev-news-action");open.type="button";open.onclick=()=>showFeature("news");newsPreview.append(open);}
 viewContent.append(e("p","Networkwide live availability, real reservations, vehicle connections and payments require operator and OEM integrations.","evflow-secondary-note"));
}
async function showFeature(name,meta={}){
 if(!featureNames[name]||operatorActive)return;
 if(navigationReturning)return;
 const first=!viewFrames.length;const trigger=document.activeElement;
 if(first){syncOwnerBase();lastTrigger=trigger;const r=trigger?.getBoundingClientRect();view.style.setProperty("--reveal-x",((r?.left??20)+(r?.width??40)/2)+"px");view.style.setProperty("--reveal-y",((r?.top??20)+(r?.height??40)/2)+"px");}
 captureFrame();
 const current=viewFrames.at(-1),same=current?.name===name;
 const frame={name,meta,node:e("div",null,"evflow-page"),scroll:same?current.scroll:0,localDepth:same?current.localDepth:0,cleanup:null,disposed:false};
 if(same)disposeFrame(viewFrames.pop());
 viewFrames.push(frame);
 if(same)history.replaceState(ownerState(),'');else history.pushState(ownerState(),'');
 presentFrame(frame,{animate:first,restore:same});
 const viewContent=frame.node;
 try{
  if(name==="features"){await renderMenu(frame);return;}
  viewContent.append(e("p","Loading "+featureNames[name]+"…","evflow-loading"));
  let module,renderer;
  if(name==="profile"){module=await loadClientModule("profile.mjs",{baseUrl:import.meta.url});renderer=module.renderProfile;}
  else if(name==="trip"){module=await loadClientModule("trip.mjs",{baseUrl:import.meta.url});renderer=module.renderTrip;}
  else if(name==="assistance"){module=await loadClientModule("assistance.mjs",{baseUrl:import.meta.url});renderer=module.renderAssistance;}
  else if(name==="news"){module=await loadClientModule("news.mjs",{baseUrl:import.meta.url});renderer=module.renderNews;}
  else if(name==="care"){module=await loadClientModule("owner-care.mjs",{baseUrl:import.meta.url});renderer=module.renderOwnerCare;}
  else if(name==="explore"||name==="market-management"){module=await loadClientModule("explore.mjs",{baseUrl:import.meta.url});renderer=name==="explore"?module.renderExplore:module.renderMarketManagement;}
  else if(name==="charging-plan"){module=await loadClientModule("charging-plan.mjs",{baseUrl:import.meta.url});renderer=module.renderChargingPlan;}
  else if(name==="commercial"){module=await loadClientModule("commercial.mjs",{baseUrl:import.meta.url});renderer=module.renderCommercialDrivers;}
  else{module=await loadClientModule("journey.mjs",{baseUrl:import.meta.url});renderer={bookings:module.renderBookings,facilities:module.renderFacilities,commercial:module.renderCommercial,experience:module.renderExperience}[name];}
  if(frame.disposed)return;viewContent.replaceChildren();frame.cleanup=renderer?.(viewContent,{...ctx,registerBack:fn=>{frame.onLocalBack=fn;},pushLocalNavigation:()=>{
   if(frame.disposed||viewFrames.at(-1)!==frame)return;
   frame.localDepth++;history.pushState(ownerState(),'');$("evflow-back").textContent="← Back";$("evflow-back").setAttribute("aria-label","Go back within "+featureNames[frame.name]);
  }},meta);
  if(same&&viewFrames.at(-1)===frame)view.scrollTop=frame.scroll;
 }catch(err){if(!frame.disposed){viewContent.replaceChildren(e("p","This feature could not load. Retry or reload EVFlow to pick up its latest version. Your saved profile and bookings stay on this device.","evflow-empty"));const retry=e("button","Retry feature","btn primary wide");retry.onclick=()=>showFeature(name,meta);const refresh=e("button","Reload EVFlow","btn clear wide");refresh.onclick=()=>window.location.reload();viewContent.append(retry,refresh);console.warn("Feature unavailable",err.message);}}
}
$("assist-open").onclick=()=>showFeature("assistance");$("profile-open").onclick=()=>showFeature("profile");$("features-open").onclick=()=>showFeature("features");
$("evflow-close").onclick=closeView;$("evflow-back").onclick=backView;
view.addEventListener("keydown",ev=>{if(ev.key==="Escape"){ev.preventDefault();ev.stopPropagation();backView();}if(ev.key==="Tab"){const all=[...view.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']")].filter(x=>x.offsetWidth||x.offsetHeight);if(!all.length)return;if(ev.shiftKey&&document.activeElement===all[0]){ev.preventDefault();all.at(-1).focus();}else if(!ev.shiftKey&&document.activeElement===all.at(-1)){ev.preventDefault();all[0].focus();}}});
// Refresh local profile history after managing an appointment in the native dialog.
$("appointments-dialog").addEventListener("close",()=>{if(activeView==="profile"||activeView==="care"){const name=activeView,y=view.scrollTop,meta=viewFrames.at(-1)?.meta??{};showFeature(name,meta).then(()=>{if(activeView===name)view.scrollTop=y;});}});
