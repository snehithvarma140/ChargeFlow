export const CITIES = {
  rajahmundry: { name: "Rajamahendravaram", lat: 17.0005, lon: 81.8040 },
  kakinada: { name: "Kakinada", lat: 16.9891, lon: 82.2475 },
  vijayawada: { name: "Vijayawada", lat: 16.5062, lon: 80.6480 },
  visakhapatnam: { name: "Visakhapatnam", lat: 17.6868, lon: 83.2185 },
  bhimavaram: { name: "Bhimavaram", lat: 16.5449, lon: 81.5212 },
  guntur: { name: "Guntur", lat: 16.3067, lon: 80.4365 },
  hyderabad: { name: "Hyderabad", lat: 17.3850, lon: 78.4867 },
  bengaluru: { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
  chennai: { name: "Chennai", lat: 13.0827, lon: 80.2707 }
};
export function distanceKm(a,b) {
  const rad = n => n*Math.PI/180;
  const dLat = rad(b.lat-a.lat), dLon = rad(b.lon-a.lon);
  const x = Math.sin(dLat/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)));
}
const socketNames = {"type2":"Type 2","type2_combo":"CCS2","chademo":"CHAdeMO","type1":"Type 1","type1_combo":"CCS1","schuko":"Schuko","cee_blue":"CEE","domestic":"Domestic","bharat_ac001":"Bharat AC001","bharat_dc001":"Bharat DC001","tesla_supercharger":"Tesla"};
export function normalizeStation(el) {
  const lat=Number(el.lat??el.center?.lat),lon=Number(el.lon??el.center?.lon), t=el.tags??{};
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat===0&&lon===0) return null;
  const connectors = Object.entries(t).filter(([k,v]) => /^socket:[^:]+$/.test(k)&&v!=="no"&&v!=="0").map(([k,v])=>({type:socketNames[k.slice(7)]??k.slice(7).replaceAll("_"," "), count:v==="yes"?null:Number(v)||null,power:t[k+":output"]??null}));
  const address=[t["addr:street"],t["addr:city"],t["addr:postcode"]].filter(Boolean).join(", ");
  return {id:el.type+"/"+el.id,name:t.name||t.operator||t.brand||"EV charging station",lat,lon,address,operator:t.operator||t.brand||null,connectors,
    capacity:Number(t.capacity)||null, openingHours:t.opening_hours||null,access:t.access||null,fee:t.fee||null,
    website:t.website||t["contact:website"]||null, updatedAt:el.timestamp||null,source:"OpenStreetMap", status:"unknown"};
}
export function compatible(station, connector) {
  if (!connector || connector==="any") return "any";
  if (!station.connectors.length) return "unknown";
  return station.connectors.some(x=>x.type.toLowerCase()===connector.toLowerCase())?"matches":"no-match";
}
export function energyPlan({batteryKwh,consumption,chargePercent,reservePercent,targetPercent,chargerKw,pricePerKwh=0}) {
  const values = [batteryKwh,consumption,chargePercent,reservePercent,targetPercent,chargerKw,pricePerKwh];
  if (!values.every(Number.isFinite)|| batteryKwh<=0||consumption<=0||chargerKw<=0||pricePerKwh<0||chargePercent<0||chargePercent>100||reservePercent<0||reservePercent>=100||targetPercent<chargePercent||targetPercent>100) throw Error("Check the vehicle and charging values.");
  const available = batteryKwh*Math.max(0,chargePercent-reservePercent)/100;
  const add = batteryKwh*(targetPercent-chargePercent)/100;
  return {rangeKm:available/consumption*100,energyKwh:add,minutes:add/(chargerKw*0.85)*60,cost:add*pricePerKwh};
}
export function rankStations(stations, origin, connector, maxRange) {
  return stations.map(s=>({...s,distanceKm:distanceKm(origin,s),compatibility:compatible(s,connector)}))
    .sort((a,b)=>({matches:0,any:0,unknown:1,"no-match":2}[a.compatibility]-{matches:0,any:0,unknown:1,"no-match":2}[b.compatibility])||(a.distanceKm-b.distanceKm))
    .map(s=>({...s,withinEstimatedRange:s.distanceKm*1.25<=maxRange}));
}


// Distance-sorted nearby directory results; no availability or travel-time claim.
export function nearestChargingStations(stations,origin,radiusKm=25){
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon))return [];
 return (Array.isArray(stations)?stations:[]).filter(s=>s&&Number.isFinite(s.lat)&&Number.isFinite(s.lon))
  .map(s=>({...s,distanceKm:distanceKm(origin,s)})).filter(s=>Number.isFinite(s.distanceKm)&&s.distanceKm<=radiusKm)
  .sort((a,b)=>a.distanceKm-b.distanceKm||String(a.name||"").localeCompare(String(b.name||"")));
}
export const CHARGER_PIN_SVG='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3" width="11" height="17" rx="2"/><rect x="6" y="6" width="6" height="4" rx=".8"/><path d="M9.8 12l-2.7 3.5H10L8.7 18M2 21h14M14.5 15h2a2 2 0 0 0 2-2V8.5m-1.8 0h3.6V6.8H21m-3.4 0v1.7"/></svg>';
export const SERVICE_PIN_SVG='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18m-12 0v2h6v-2"/></svg>';

export function nextAlternative(stations,selected){
 if(!selected)return null;
 const others=stations.filter(s=>s.id!==selected.id&&Number.isFinite(s.distanceKm)).sort((a,b)=>a.distanceKm-b.distanceKm);
 return others.find(s=>s.distanceKm>=selected.distanceKm)??others[0]??null;
}

// Leaflet requests visible tiles in center-first order. Give only the first two
// of each batch high priority, before assigning src; do not prefetch off-screen
// tiles or change the tile provider, resolution, coordinates, or browser cache.
export function priorityTileLayer(L,url,options,documentRef=globalThis.document){
 const layer=L.tileLayer(url,options);
 let priorityBudget=2;
 layer.on("loading",()=>{priorityBudget=2;});
 layer.createTile=function(coords,done){
  const tile=documentRef.createElement("img");
  L.DomEvent.on(tile,"load",L.Util.bind(this._tileOnLoad,this,done,tile));
  L.DomEvent.on(tile,"error",L.Util.bind(this._tileOnError,this,done,tile));
  if(this.options.crossOrigin||this.options.crossOrigin==="")tile.crossOrigin=this.options.crossOrigin===true?"":this.options.crossOrigin;
  if(typeof this.options.referrerPolicy==="string")tile.referrerPolicy=this.options.referrerPolicy;
  tile.alt="";
  tile.loading="eager";
  tile.fetchPriority=priorityBudget>0?"high":"auto";
  priorityBudget=Math.max(0,priorityBudget-1);
  tile.src=this.getTileUrl(coords);
  return tile;
 };
 return layer;
}
