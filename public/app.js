import { CITIES, distanceKm, nextAlternative } from "./ev.mjs";
import { nextSlots, reserveSlot, SLOT_MS } from "./booking.mjs";
const $=id=>document.getElementById(id);
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true;}catch{return false;}};
const fmt=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"});
const day=t=>new Date(t).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",timeZone:"Asia/Kolkata"});
let origin={...CITIES.rajahmundry,actual:false},positions=[],selected=null,selectedPort=null,selectedSlot=null,seq=0,map,markerLayer,routeLayer,originLayer,toastTimer;
let bookings=read("cf-demo-bookings-v1",[]), demoStart=read("cf-demo-start-v1",null);
if(!Number.isFinite(demoStart)||Date.now()-demoStart>24*60*60*1000){demoStart=Date.now();save("cf-demo-start-v1",demoStart);}
const hash=s=>Array.from(String(s)).reduce((v,c)=>((v*31+c.charCodeAt(0))>>>0),0);
function demoPorts(station){
 const n=hash(station.id),types=station.connectors?.map(c=>c.type)??[];
 const count=3+n%3;return Array.from({length:count},(_,i)=>({id:station.id+"-demo-"+(i+1),name:"Port "+(i+1),type:types[i%types.length]||["CCS2","Type 2"][i%2],busyUntil:(n+i)%3===0?demoStart:demoStart+(10+((n+i*13)%4)*10)*60000,price:14+((n+i*7)%12),power:[30,60,7.4,22,50][(n+i)%5]}));
}
function demoFree(station){const now=Date.now();return demoPorts(station).filter(p=>p.busyUntil<=now&&!bookings.some(b=>b.connector===p.id&&b.from<=now&&b.to>now)).length;}
function toast(text){$("toast").textContent=text;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,4500);}
for(const [key,c] of Object.entries(CITIES)){const opt=e("option",c.name);opt.value=key;$("city").append(opt);}
$("city").value="rajahmundry";
function markerIcon(station,active=false){
 return L.divIcon({className:"",html:`<div class="station-marker${active?" selected":""}${demoFree(station)>0?" free-marker":""}"><span>ϟ</span></div>`,iconSize:[38,38],iconAnchor:[19,31]});
}
function initMap(){
 if(!window.L){$("map").hidden=true;$("map-fallback").hidden=false;return;}
 map=L.map("map",{zoomControl:false,minZoom:3}).setView([origin.lat,origin.lon],13);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
 L.control.scale({imperial:false,position:"bottomright"}).addTo(map);
 markerLayer=L.layerGroup().addTo(map);routeLayer=L.layerGroup().addTo(map);originLayer=L.layerGroup().addTo(map);
}
function renderOrigin(){
 if(!map)return;originLayer.clearLayers();
 const car='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11l2-5h10l2 5 2 2v5h-3v-2H6v2H3v-5zM7 7.5 5.8 11h12.4L17 7.5zM6 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm12 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/></svg>';
 const icon=L.divIcon({className:"",html:origin.actual?'<div class="car-marker">'+car+'</div>':'<div class="origin-marker"></div>',iconSize:origin.actual?[45,45]:[20,20],iconAnchor:origin.actual?[22,22]:[10,10]});
 L.marker([origin.lat,origin.lon],{icon,zIndexOffset:1000}).addTo(originLayer).bindTooltip(origin.actual?"Your current location":origin.name+" city reference point");
}
function renderMap(list){
 if(!map)return;markerLayer.clearLayers();renderOrigin();
 for(const s of list){const m=L.marker([s.lat,s.lon],{icon:markerIcon(s,selected?.id===s.id),title:s.name}).addTo(markerLayer);const t=e("span",s.name);m.bindTooltip(t,{direction:"top",offset:[0,-20]});m.on("click",()=>openStation(s));}
}
function renderResults(){
 const q=$("station-search").value.trim().toLowerCase();
 const visible=positions.filter(s=>!q||[s.name,s.address,s.operator,...(s.connectors??[]).map(c=>c.type)].some(x=>String(x??"").toLowerCase().includes(q)));
 $("station-count").textContent=visible.length;
 const container=$("station-list");container.replaceChildren();
 if(!visible.length){container.append(e("p","No listed stations match. Try another city or search.","muted"));renderMap(visible);return;}
 for(const s of visible){const b=e("button",null,"nearby-item"+(selected?.id===s.id?" active":""));b.type="button";b.append(e("span","ϟ","nearby-icon"));const text=e("span",null,"nearby-name");text.append(e("b",s.name),e("small",demoFree(s)+" demo ports free · not live"));b.append(text,e("span",s.distanceKm.toFixed(1)+" km","nearby-distance"));b.addEventListener("click",()=>openStation(s));container.append(b);}
 renderMap(visible);
}
async function fetchStations(){
 const run=++seq;$("map-status").textContent="Finding mapped chargers…";$("location-status").textContent=origin.actual?"Using your current location":origin.name+" · city reference point";$("station-list").replaceChildren(e("p","Loading station locations…","muted"));$("station-count").textContent="—";
 closePanel();positions=[];markerLayer?.clearLayers();routeLayer?.clearLayers();map?.setView([origin.lat,origin.lon],13);renderOrigin();
 try{
 const r=await fetch(`/api/stations?lat=${origin.lat}&lon=${origin.lon}&radius=25000`);const d=await r.json();if(!r.ok)throw Error(d.error||"Stations unavailable");if(run!==seq)return;
 positions=d.stations.map(s=>({...s,distanceKm:distanceKm(origin,s)})).sort((a,b)=>a.distanceKm-b.distanceKm);
 $("map-status").textContent=positions.length+" listed stations within 25 km";
 $("location-status").textContent=(origin.actual?"Current location":"City reference: "+origin.name)+" · "+(d.snapshot?"BEE published list":"OpenStreetMap data");
 $("data-attribution").textContent=(d.coverage||d.source)+" • Blue/green markers refer to demo availability only.";
 renderResults();
 }catch(err){if(run!==seq)return;$("map-status").textContent="Station source unavailable";$("station-count").textContent="—";$("station-list").replaceChildren(e("p",err.message,"muted"));$("data-attribution").textContent="No sample locations are shown. Choose another city.";}
}
function requestLocation(){
 if(!navigator.geolocation){toast("Location unsupported. Select a city.");return;}
 $("locate").disabled=true;$("location-status").textContent="Waiting for location permission…";
 navigator.geolocation.getCurrentPosition(p=>{
 $("locate").disabled=false;origin={name:"Your location",lat:p.coords.latitude,lon:p.coords.longitude,actual:true,accuracy:p.coords.accuracy};
 $("city").selectedIndex=-1;fetchStations();
 },()=>{$("locate").disabled=false;$("location-status").textContent="Location not shared · showing "+origin.name+" city reference";},{timeout:10000,maximumAge:0,enableHighAccuracy:true});
}
$("city").addEventListener("change",()=>{if(CITIES[$("city").value]){origin={...CITIES[$("city").value],actual:false};fetchStations();}});
$("locate").addEventListener("click",requestLocation);$("reload").addEventListener("click",fetchStations);$("station-search").addEventListener("input",renderResults);
$("zoom-in").onclick=()=>map?.zoomIn();$("zoom-out").onclick=()=>map?.zoomOut();$("recenter").onclick=()=>map?.setView([origin.lat,origin.lon],13);
$("toggle-nearby").onclick=()=>{const list=$("station-list");list.hidden=!list.hidden;$("toggle-nearby").setAttribute("aria-expanded",String(!list.hidden));$("toggle-nearby").textContent=list.hidden?"+":"−";};
function closePanel(){$("alternative-island").hidden=true;document.querySelector(".map-app").classList.remove("has-alternative");selected=null;selectedPort=null;selectedSlot=null;$("detail-panel").hidden=true;routeLayer?.clearLayers();}
$("close-panel").onclick=()=>{closePanel();renderResults();};document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&!$("detail-panel").hidden){closePanel();renderResults();}});
function heading(text){return e("h3",text,"section-label");}
function metric(label,value){const x=e("div",null,"metric");x.append(e("small",label),e("strong",value));return x;}
function renderAlternative(){
 const alt=nextAlternative(positions,selected);
 const island=$("alternative-island");island.hidden=!alt;document.querySelector(".map-app").classList.toggle("has-alternative",!!alt);
 if(!alt)return;
 $("alternative-name").textContent=alt.name;
 const extra=alt.distanceKm-selected.distanceKm;
 $("alternative-distance").textContent=alt.distanceKm.toFixed(1)+" km from you · "+(extra>=0?"+"+extra.toFixed(1)+" km farther":Math.abs(extra).toFixed(1)+" km closer")+" (straight-line)";
 island.onclick=()=>openStation(alt);
}
function openStation(station){selected=station;selectedPort=null;selectedSlot=null;$("detail-panel").hidden=false;$("detail-panel").scrollTop=0;routeLayer?.clearLayers();if(map){const width=innerWidth>700?400:0;map.setView([station.lat,station.lon],Math.max(13,map.getZoom()));if(width)map.panBy([width/3,0],{animate:false});}renderDetails();renderResults();renderAlternative();}
function renderDetails(){
 const s=selected;if(!s)return;
 const box=$("detail-content");box.replaceChildren();
 $("detail-label").textContent="REAL LOCATION · DEMO SERVICE";
 box.append(e("h1",s.name,"detail-title"),e("p",s.address||"Address not listed","detail-desc"));
 const source=e("a","View original station listing ↗","muted");source.target="_blank";source.rel="noopener noreferrer";source.href=s.sourceUrl||"https://www.openstreetmap.org/"+s.id;box.append(source);
 const ports=demoPorts(s),free=demoFree(s),metrics=e("div",null,"metrics");metrics.append(metric("NEARBY DISTANCE",s.distanceKm.toFixed(1)+" km"),metric("DEMO AVAILABLE",free+" / "+ports.length));box.append(metrics);
 const practical=e("div","Location is real. Availability, waiting times, price and reservations below are simulated; they are NOT confirmed by the charging operator.","test-warning");box.append(practical);
 if(s.connectors?.length){box.append(heading("Published connector details"));for(const c of s.connectors){const x=e("div",null,"port");x.append(e("span","ϟ","port-symbol"));const y=e("div",null,"port-text");y.append(e("b",c.type),e("small",[c.power,c.count?c.count+" listed connector(s)":null].filter(Boolean).join(" · ")||"Specifications incomplete"));x.append(y);box.append(x);}}
 const route=e("button","Route to station ↗","btn primary wide");route.onclick=()=>drawRoute(s,route);box.append(route);
 box.append(heading("Demo charging points"),e("p","Select a test charging point to see its next available 30-minute slot and estimated tariff.","muted"));
 for(const p of ports){const now=Date.now(),active=bookings.find(b=>b.connector===p.id&&b.from<=now&&b.to>now),busy=Math.max(p.busyUntil,active?.to||0),isBusy=busy>now;
 const row=e("button",null,"port port-button"+(selectedPort?.id===p.id?" active":""));row.type="button";const text=e("div",null,"port-text");text.append(e("b",p.name+" · "+p.type),e("small",p.power+" kW (sample) · ₹"+p.price+"/kWh sample"));row.append(e("span","ϟ","port-symbol"),text,e("span",isBusy?"Busy · "+fmt(busy):"Free now","status "+(isBusy?"busy":"free")));row.onclick=()=>{selectedPort=p;selectedSlot=null;renderDetails();$("slot-heading")?.scrollIntoView({block:"nearest"});};box.append(row);}
 if(selectedPort){const p=selectedPort;const h=heading("Book a demo slot · "+p.name);h.id="slot-heading";box.append(h,e("p","Time shown in IST · 30 minutes per reservation · no actual charging or payment.","muted"));
 const grid=e("div",null,"slot-grid");const slots=nextSlots(Date.now(),bookings,p.id,p.busyUntil,10);for(const slot of slots){const b=e("button",day(slot.from)+" · "+fmt(slot.from),"slot"+(selectedSlot?.from===slot.from?" selected":""));b.disabled=!slot.free;b.onclick=()=>{selectedSlot=slot;renderDetails();$("slot-heading")?.scrollIntoView({block:"nearest"});};grid.append(b);}box.append(grid);
 if(selectedSlot){box.append(e("p",fmt(selectedSlot.from)+" – "+fmt(selectedSlot.to)+" · Sample tariff ₹"+p.price+"/kWh · No payment","muted"));const confirm=e("button","Confirm demo reservation","btn primary wide");confirm.onclick=()=>{
 try{bookings=read("cf-demo-bookings-v1",[]);const b=reserveSlot(bookings,selectedSlot,Date.now(),p.busyUntil);b.stationId=s.id;b.stationName=s.name;b.portName=p.name;bookings.push(b);if(!save("cf-demo-bookings-v1",bookings)){bookings.pop();throw Error("Browser storage is unavailable; reservation not saved.");}selectedSlot=null;renderDetails();renderResults();toast("Demo reservation saved. No real charger has been booked.");}
 catch(err){toast(err.message);renderDetails();}
 };box.append(confirm);}}
 const reservations=bookings.filter(b=>b.stationId===s.id&&b.to>Date.now());
 if(reservations.length){box.append(heading("Your demo reservations"));for(const b of reservations){const row=e("div",null,"booking-row");row.append(e("span",b.portName+" · "+day(b.from)+" "+fmt(b.from)));const c=e("button","Cancel","btn clear");c.onclick=()=>{bookings=read("cf-demo-bookings-v1",[]).filter(x=>x.id!==b.id);if(!save("cf-demo-bookings-v1",bookings)){toast("Could not save cancellation.");return;}renderDetails();renderResults();toast("Demo reservation cancelled.");};row.append(c);box.append(row);}}
 box.append(e("p","No real-time charger connection, payment or operator reservation is active. Demo bookings are saved in this browser only.","muted"));
}
async function drawRoute(s,button){
 button.disabled=true;button.textContent="Calculating route…";const q=new URLSearchParams({aLat:origin.lat,aLon:origin.lon,bLat:s.lat,bLon:s.lon});try{
 const r=await fetch("/api/route?"+q);const d=await r.json();if(!r.ok)throw Error(d.error);routeLayer?.clearLayers();if(map){const layer=L.geoJSON(d.geometry,{style:{color:"#69cfff",weight:5,opacity:.95}}).addTo(routeLayer);map.fitBounds(layer.getBounds(),{paddingTopLeft:[55,100],paddingBottomRight:innerWidth>700?[410,50]:[30,50]});}
 button.textContent=d.distanceKm.toFixed(1)+" km driving · "+Math.round(d.durationMinutes)+" min (estimate)";toast("Route displayed · no real-time traffic data.");
 }catch(err){button.textContent="Route unavailable · retry";toast("Route service unavailable; use another navigation app.");}finally{button.disabled=false;}
}
$("demo-button").onclick=()=>{if(positions[0]){openStation(positions[0]);toast("Demonstration uses an actual listed station, not real availability.");}else toast("Load a real listed station first.");};
document.addEventListener("storage",ev=>{if(ev.key==="cf-demo-bookings-v1"){bookings=read("cf-demo-bookings-v1",[]);renderResults();if(selected)renderDetails();}});
initMap();fetchStations();requestLocation();
setInterval(()=>{if(positions.length){renderResults();if(selected&&!selectedSlot)renderDetails();}},60000);
