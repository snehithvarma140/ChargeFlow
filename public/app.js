import { CITIES, energyPlan, rankStations, distanceKm } from "./ev.mjs";
const $=id=>document.getElementById(id);
const e=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const defaults={name:"My EV",batteryKwh:40,consumption:16,chargePercent:60,reservePercent:15,targetPercent:80,chargerKw:30,pricePerKwh:20,connector:"any"};
let vehicle={...defaults,...read("cf-vehicle",{})}, saved=read("cf-saved",[]), origin=CITIES.rajahmundry, stations=[], map, markerLayer, routeMap, routeLayer, fetchSeq=0;
const cityOptions=select=>{for(const [key,c] of Object.entries(CITIES)){const opt=e("option",c.name);opt.value=key; select.append(opt);}};
[$("city"),$("origin"),$("destination")].forEach(cityOptions);$("destination").value="vijayawada";
function navigate(page){
  document.querySelectorAll(".page").forEach(p=>p.hidden=p.id!==page);
  document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const titles={discover:"Discover chargers",trip:"Trip planner",vehicle:"My vehicle",saved:"Saved stations"};
  $("page-title").replaceChildren(document.createTextNode(titles[page]),e("span",".","accent"));document.querySelector(".sidebar").classList.remove("open");
  if(page==="saved")renderSaved();if(page==="trip")requestAnimationFrame(initRouteMap);if(page==="discover")requestAnimationFrame(()=>map?.invalidateSize());
}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$("mobile-menu").addEventListener("click",()=>document.querySelector(".sidebar").classList.toggle("open"));
$("vehicle-top").addEventListener("click",()=>navigate("vehicle"));
function initMap(){
 if(!window.L){$("map").hidden=true;$("map-fallback").hidden=false;return;}
 map=L.map("map",{zoomControl:true}).setView([origin.lat,origin.lon],12);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
 markerLayer=L.layerGroup().addTo(map);
}
function initRouteMap(){
 if(!window.L){$("route-map").hidden=true;return;}
 if(routeMap){routeMap.invalidateSize();return;}
 routeMap=L.map("route-map").setView([origin.lat,origin.lon],8);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(routeMap);
 routeLayer=L.layerGroup().addTo(routeMap);
}
const fields={name:"vehicle-name",batteryKwh:"battery",consumption:"consumption",chargePercent:"charge",reservePercent:"reserve",targetPercent:"target",chargerKw:"power",pricePerKwh:"tariff",connector:"vehicle-connector"};
function setProfile(){for(const [k,id] of Object.entries(fields))$(id).value=vehicle[k];$("profile-label").textContent=vehicle.name;$("connector").value=vehicle.connector;renderVehicle();}
function renderVehicle(){
 try{const p=energyPlan(vehicle);$("range-stat").textContent=Math.floor(p.rangeKm)+" km";$("vehicle-result").textContent=`Estimated usable range: ${p.rangeKm.toFixed(0)} km\nEnergy needed: ${p.energyKwh.toFixed(1)} kWh · Estimated charging time: ${Math.ceil(p.minutes)} min\nEstimated energy cost: ₹${p.cost.toFixed(0)}`;}
 catch(err){$("vehicle-result").textContent=err.message;$("range-stat").textContent="—";}
}
$("vehicle-form").addEventListener("submit",event=>{
 event.preventDefault();const next={};for(const [k,id] of Object.entries(fields))next[k]=["name","connector"].includes(k)?$(id).value:Number($(id).value);
 try{energyPlan(next);vehicle=next;save("cf-vehicle",vehicle);setProfile();renderStations();}
 catch(err){$("vehicle-result").textContent=err.message;}
});
const markerIcon=()=>L.divIcon({className:"",html:'<div class="map-marker">ϟ</div>',iconSize:[30,30],iconAnchor:[15,15]});
function renderMarkers(ranked){if(!map)return;markerLayer.clearLayers();L.circleMarker([origin.lat,origin.lon],{radius:7,color:"#152a20",fillColor:"#91ffb7",fillOpacity:1}).addTo(markerLayer).bindTooltip("Search origin");for(const s of ranked){const m=L.marker([s.lat,s.lon],{icon:markerIcon()}).addTo(markerLayer);const box=e("div");box.append(e("b",s.name),e("small",s.distanceKm.toFixed(1)+" km straight-line · Occupancy unknown"));m.bindPopup(box);} }
function renderStationCard(s,showDistance=true){
 const card=e("article",null,"station"),head=e("div",null,"station-head");head.append(e("h3",s.name));if(showDistance&&Number.isFinite(s.distanceKm))head.append(e("span",s.distanceKm.toFixed(1)+" km","distance"));card.append(head);
 card.append(e("p",[s.operator,s.address].filter(Boolean).join(" · ")||"Address / operator not recorded"));
 const badges=e("div");
 badges.append(e("span",s.compatibility==="matches"?"Connector matches":s.compatibility==="no-match"?"Different connector":s.connectors.length?s.connectors.map(c=>c.type).join(", "):"Connector unknown",s.compatibility==="matches"?"badge":"badge warn"));
 badges.append(e("span","Occupancy unknown","badge warn"));if(s.access)badges.append(e("span","Access: "+s.access,"badge"));if(s.withinEstimatedRange===false)badges.append(e("span","Outside estimated radius","badge warn"));card.append(badges);
 if(s.connectors?.length)card.append(e("p",s.connectors.map(c=>c.type+(c.count?" × "+c.count:"")+(c.power?" · "+c.power:"")).join(" / ")));
 if(s.openingHours)card.append(e("p","Hours: "+s.openingHours));
 const actions=e("div",null,"station-actions"), view=e("button","◎ Map");view.type="button";view.onclick=()=>{navigate("discover");map?.setView([s.lat,s.lon],15);};
 const directions=e("a","Directions ↗");directions.href=`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=17/${s.lat}/${s.lon}`;directions.target="_blank";directions.rel="noopener noreferrer";
 const favorite=e("button",saved.some(x=>x.id===s.id)?"♥ Saved":"♡ Save");favorite.type="button";favorite.onclick=()=>{if(saved.some(x=>x.id===s.id))saved=saved.filter(x=>x.id!==s.id);else saved.push(s);save("cf-saved",saved);renderStations();renderSaved();};
 actions.append(view,directions,favorite);card.append(actions);return card;
}
function empty(title,desc){const el=e("div",null,"empty");el.append(e("span","◎"),e("h3",title),e("p",desc));return el;}
function renderSaved(){const list=$("saved-list");list.replaceChildren(...(saved.length?saved.map(s=>renderStationCard(s,false)):[empty("Nothing saved yet","Bookmark a station from Discover chargers.") ]));}
function renderStations(){
 let range=0;try{range=energyPlan(vehicle).rangeKm;}catch{}
 const ranked=rankStations(stations,origin,$("connector").value,range);
 const search=$("station-search").value.trim().toLowerCase();
 const visible=ranked.filter(s=>!search||[s.name,s.address,s.operator,...s.connectors.map(c=>c.type)].some(x=>String(x??"").toLowerCase().includes(search)));
 $("count-stat").textContent=stations.length;$("match-stat").textContent=$("connector").value==="any"?"—":ranked.filter(s=>s.compatibility==="matches").length;
 $("list-count").textContent=visible.length+" mapped points";
 $("station-list").replaceChildren(...(visible.length?visible.map(s=>renderStationCard(s)):[empty("No mapped points found","Try a larger radius, another city, or clear your search. No mapped point does not mean no chargers exist.")]));
 renderMarkers(visible);
}
async function fetchStations(){
 const seq=++fetchSeq;$("load-stations").disabled=true;$("station-list").replaceChildren(empty("Checking public maps","Finding charging locations around "+origin.name+"…"));$("data-stat").textContent="Retrieving map data";$("source-notice").textContent="Charging occupancy is not available from public map data.";
 map?.setView([origin.lat,origin.lon],12);
 try{const r=await fetch(`/api/stations?lat=${origin.lat}&lon=${origin.lon}&radius=${$("radius").value}`);const p=await r.json();if(!r.ok)throw Error(p.error||"Map data unavailable");if(seq!==fetchSeq)return;stations=p.stations;$("data-stat").textContent=p.stale?"Stale cached map data":p.cached?"Cached map data":"Map data retrieved";$("source-notice").textContent=`${p.source} · Retrieved ${new Date(p.fetchedAt).toLocaleString()}. Check operator availability before driving.`;renderStations();}
 catch(err){if(seq!==fetchSeq)return;stations=[];$("count-stat").textContent="—";$("match-stat").textContent="—";$("data-stat").textContent="Source unavailable";$("station-list").replaceChildren(empty("Data temporarily unavailable",err.message));markerLayer?.clearLayers();}
 finally{if(seq===fetchSeq)$("load-stations").disabled=false;}
}
$("city").addEventListener("change",()=>{origin=CITIES[$("city").value];fetchStations();});
$("load-stations").addEventListener("click",()=>fetchStations());
$("radius").addEventListener("change",()=>fetchStations());
$("connector").addEventListener("change",renderStations);$("station-search").addEventListener("input",renderStations);
$("locate").addEventListener("click",()=>{
 if(!navigator.geolocation){$("source-notice").textContent="Geolocation is not supported by this browser. Select a city instead.";return;}
 $("locate").disabled=true;$("source-notice").textContent="Requesting your location. Your approximate coordinates will be used to retrieve stations.";
 navigator.geolocation.getCurrentPosition(pos=>{origin={name:"current location",lat:pos.coords.latitude,lon:pos.coords.longitude};$("locate").disabled=false;fetchStations();},()=>{$("locate").disabled=false;$("source-notice").textContent="Location access unavailable. Choose a city instead.";},{timeout:10000,maximumAge:120000,enableHighAccuracy:false});
});
$("plan-route").addEventListener("click",async()=>{
 const a=CITIES[$("origin").value],b=CITIES[$("destination").value],out=$("route-result");
 if(a===b){out.textContent="Choose two different cities.";return;}
 $("plan-route").disabled=true;out.textContent="Calculating the road route…";initRouteMap();
 try{const params=new URLSearchParams({aLat:a.lat,aLon:a.lon,bLat:b.lat,bLon:b.lon});const r=await fetch("/api/route?"+params);const p=await r.json();if(!r.ok)throw Error(p.error||"Routing unavailable");
 const range=energyPlan(vehicle).rangeKm,assumedEnergy=p.distanceKm*vehicle.consumption/100;
 const stops = p.distanceKm>range?Math.ceil(Math.max(0,p.distanceKm-range)/(vehicle.batteryKwh*(100-vehicle.reservePercent)/100/vehicle.consumption*100)) : 0;
 out.textContent=`${a.name} → ${b.name}\nDriving distance: ${p.distanceKm.toFixed(0)} km · Est. time: ${Math.floor(p.durationMinutes/60)}h ${Math.floor(p.durationMinutes%60)}m\nEstimated energy demand: ${assumedEnergy.toFixed(1)} kWh. ${stops?("At least "+stops+" charging stop(s) under ideal assumptions. Actual stops depend on charger locations."):"Estimated battery range covers this route with your chosen reserve."}\nSource: ${p.source}. No live traffic or verified charger availability.`;
 if(routeMap){routeLayer.clearLayers();const layer=L.geoJSON(p.geometry,{style:{color:"#1a9c53",weight:6}}).addTo(routeLayer);L.marker([a.lat,a.lon],{icon:markerIcon()}).addTo(routeLayer).bindTooltip(a.name);L.marker([b.lat,b.lon],{icon:markerIcon()}).addTo(routeLayer).bindTooltip(b.name);routeMap.fitBounds(layer.getBounds(),{padding:[25,25]});}
 }catch(err){out.textContent=`Road route unavailable: ${err.message}. Straight-line distance: ${distanceKm(a,b).toFixed(0)} km (not a driving route). Try again before planning your journey.`;}
 finally{$("plan-route").disabled=false;}
});
initMap();setProfile();renderSaved();fetchStations();
