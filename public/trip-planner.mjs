// Pure route-corridor planning. A listed point is not proof of access, uptime or chargeability.
import {PLUG_LABELS,stationPlugCode} from "./vehicle-plugs.mjs";
import { distanceKm } from "./ev.mjs";

export const CONNECTORS = ["CCS2","Type 2","LEV AC","LEV DC","Bharat AC001","Bharat DC001","CHAdeMO","Type 1","CCS1","Domestic","Other / unknown",...Object.keys(PLUG_LABELS)];
export const RESERVE_FACTOR = .8;
const DETOUR_FACTOR = 1.5;
export const DEFAULT_DETOUR_KM = 8;
export const MAX_DETOUR_KM = 20;
export function validDetourRange(value) {
  return Number.isFinite(value) && value >= 1 && value <= MAX_DETOUR_KM;
}
const rad = deg => deg * Math.PI / 180;
function validCoordinate(c) { return Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0])<=180 && Math.abs(c[1])<=90; }
function point(c) { return {lat:c[1],lon:c[0]}; }
function round(x) { return Math.round(x*10)/10; }
function connectorKey(x) { return String(x??"").toLowerCase().trim().replace(/[^a-z0-9]/g,""); }

export function readCompatibility(station, connector) {
  if(!connector || connector==="Other / unknown") return "unknown";
  if(!Array.isArray(station.connectors)||!station.connectors.length) return "unknown";
  const names=station.connectors.map(c=>connectorKey(c.type)).filter(Boolean);
  if(!names.length) return "unknown";
  const standard=stationPlugCode(null,connector);
  if(standard)return station.connectors.some(c=>stationPlugCode(station,c)===standard)?"matches":names.every((_,i)=>!stationPlugCode(station,station.connectors[i]))?"unknown":"no-match";
  return names.includes(connectorKey(connector)) ? "matches" : "no-match";
}

function segmentsOf(geometry) {
  const coords=geometry?.type==="LineString"?geometry.coordinates:null;
  if(!Array.isArray(coords)||coords.length<2||coords.length>100000||!coords.every(validCoordinate))throw Error("Route geometry unavailable.");
  const segments=[];let travelled=0;
  for(let i=1;i<coords.length;i++){
    const a=point(coords[i-1]),b=point(coords[i]),length=distanceKm(a,b);
    if(length<=0)continue;
    segments.push({a,b,length,start:travelled});travelled+=length;
  }
  if(!travelled)throw Error("Route length unavailable.");
  return {segments,travelled};
}

function project(p,segment) {
  // A local metric projection, used only for short proximity estimates.
  const {a,b,length,start}=segment;
  const scale=111.195;
  const sx=scale*Math.cos(rad((a.lat+b.lat+p.lat)/3)),sy=scale;
  const bx=(b.lon-a.lon)*sx,by=(b.lat-a.lat)*sy;
  const px=(p.lon-a.lon)*sx,py=(p.lat-a.lat)*sy;
  const t=Math.max(0,Math.min(1,(px*bx+py*by)/(bx*bx+by*by||1)));
  return {along:start+t*length,away:Math.hypot(px-t*bx,py-t*by)};
}

export function routeCandidates(route, stations, connector, origin, detourRangeKm=DEFAULT_DETOUR_KM) {
  if(!validDetourRange(detourRangeKm))throw Error("Choose a detour range between 1 and 20 km.");
  const {segments,travelled}=segmentsOf(route.geometry);
  const factor=route.distanceKm/travelled;
  if(!Number.isFinite(factor)||factor<=0)throw Error("Route distance unavailable.");
  const list=[];const seen=new Set();
  // Avoid expensive projection for stations well outside the route bounding box.
  const lats=[],lons=[];
  for(const s of segments){lats.push(s.a.lat,s.b.lat);lons.push(s.a.lon,s.b.lon);}
  let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;
  for(const x of lats){minLat=Math.min(minLat,x);maxLat=Math.max(maxLat,x);}
  for(const x of lons){minLon=Math.min(minLon,x);maxLon=Math.max(maxLon,x);}
  const latPad=Math.max(.1,detourRangeKm/110);
  const lonPad=Math.max(.15,detourRangeKm/(110*Math.cos(rad(Math.min(89,Math.max(Math.abs(minLat),Math.abs(maxLat))+latPad)))));
  for(const station of stations){
    if(seen.has(station.id)||!Number.isFinite(station.lat)||!Number.isFinite(station.lon)||station.lat<minLat-Math.max(.15,latPad)||station.lat>maxLat+Math.max(.15,latPad)||station.lon<minLon-Math.max(.2,lonPad)||station.lon>maxLon+Math.max(.2,lonPad))continue;
    if(station.access==="private"||station.access==="no"||station.access==="customers")continue;
    const compatibility=readCompatibility(station,connector);
    if(compatibility==="no-match"||(Object.hasOwn(PLUG_LABELS,connector)&&compatibility!=="matches"))continue;
    let best=null;
    for(const seg of segments){
      if(station.lat<Math.min(seg.a.lat,seg.b.lat)-latPad||station.lat>Math.max(seg.a.lat,seg.b.lat)+latPad||station.lon<Math.min(seg.a.lon,seg.b.lon)-lonPad||station.lon>Math.max(seg.a.lon,seg.b.lon)+lonPad)continue;
      const value=project(station,seg);
      if(!best||value.away<best.away)best=value;
    }
    if(!best||best.away>detourRangeKm)continue;
    seen.add(station.id);
    list.push({...station,alongKm:best.along*factor,offRouteKm:best.away,distanceKm:distanceKm(origin,station),compatibility});
  }
  return list.sort((a,b)=>a.alongKm-b.alongKm||a.offRouteKm-b.offRouteKm);
}

function legDistance(a,b) {
  // From a charger back to route, travel along route, then detour to next charger.
  // Estimated, not a routed detour. Reserve and conservative factor reduce, not eliminate uncertainty.
  return Math.max(0,b.alongKm-a.alongKm)+DETOUR_FACTOR*(a.offRouteKm+b.offRouteKm);
}
function preferred(a,b) {
  if(!b)return true;
  if(a.unknown!==b.unknown)return a.unknown<b.unknown;
  if(a.count!==b.count)return a.count<b.count;
  return a.detour<b.detour;
}
function bestPath(candidates, distance, currentLimit, nextLimit) {
  const nodes=[{alongKm:0,offRouteKm:0,start:true},...candidates.filter(s=>s.alongKm<distance-.3),{alongKm:distance,offRouteKm:0,destination:true}];
  const best=[{unknown:0,count:0,detour:0,path:[]}];
  for(let j=1;j<nodes.length;j++){
    let chosen=null;
    for(let i=0;i<j;i++){
      if(!best[i])continue;
      const a=nodes[i],b=nodes[j];if(legDistance(a,b)>(i===0?currentLimit:nextLimit)+1e-8)continue;
      const state={unknown:best[i].unknown+(!b.destination&&b.compatibility!=="matches"?1:0),count:best[i].count+(!b.destination?1:0),detour:best[i].detour+(!b.destination?b.offRouteKm:0),path:[...best[i].path,j]};
      if(preferred(state,chosen))chosen=state;
    }
    best[j]=chosen;
  }
  const complete=Boolean(best.at(-1));let end=nodes.length-1;
  if(!complete){end=0;for(let i=1;i<nodes.length-1;i++)if(best[i]&&nodes[i].alongKm>nodes[end].alongKm)end=i;}
  const chain=best[end]?.path??[];
  let previous=nodes[0],km=0;
  const stops=[];
  for(const i of chain){
    const node=nodes[i];const legKm=legDistance(previous,node);km+=legKm;
    if(!node.destination)stops.push({...node,estimatedLegKm:round(legKm),estimatedTravelKm:round(km)});
    previous=node;
  }
  return {complete,stops,last:previous,endLegKm:complete?round(legDistance(chain.length>1?nodes[chain[chain.length-2]]:nodes[0],nodes.at(-1))):null};
}

export function makeTripPlan(route,stations,{origin,currentRange,chargedRange,connector,detourRangeKm=DEFAULT_DETOUR_KM}) {
  if(!Number.isFinite(currentRange)||!Number.isFinite(chargedRange)||currentRange<=0||chargedRange<=0||!Number.isFinite(route.distanceKm)||route.distanceKm<=0||!Number.isFinite(route.durationMinutes)||route.durationMinutes<0)throw Error("Invalid route or range.");
  const currentLimit=currentRange*RESERVE_FACTOR,nextLimit=chargedRange*RESERVE_FACTOR;
  const candidates=routeCandidates(route,stations,connector,origin,detourRangeKm);
  const path=bestPath(candidates,route.distanceKm,currentLimit,nextLimit);
  const travelSpeed=route.distanceKm/Math.max(1,route.durationMinutes);
  const stops=path.stops.map((s,i)=>({...s,alongKm:round(s.alongKm),offRouteKm:round(s.offRouteKm),etaMinutes:Math.round(s.estimatedTravelKm/travelSpeed+i*30)}));
  const summary=stops.some(s=>s.compatibility!=="matches")?"conditional":"estimated";
  const status=!path.complete?"gap":stops.length?summary:"direct";
  const limit=path.stops.length?nextLimit:currentLimit;
  const gap=!path.complete?{lastReachableKm:round(path.last.alongKm),estimatedRemainingKm:round(route.distanceKm-path.last.alongKm),postChargePlanningRangeKm:round(limit),message:"No complete route can be established from the listed chargers and your entered ranges. Do not rely on this plan alone."}:null;
  const nearbyAlternatives=candidates.filter(c=>!stops.some(s=>s.id===c.id)).map(c=>({...c,alongKm:round(c.alongKm),offRouteKm:round(c.offRouteKm)}));
  // Keep the response bounded while representing alternatives throughout the route.
  const alternatives=nearbyAlternatives.length<=24?nearbyAlternatives:Array.from({length:24},(_,i)=>nearbyAlternatives[Math.floor(i*(nearbyAlternatives.length-1)/23)]);
  return {route,stops,candidates:alternatives,totalCandidates:candidates.length,detourRangeKm,coverage:"Selected Andhra Pradesh locations from the BEE published station list (not exhaustive; not live).",status,gap,endLegKm:path.endLegKm,currentPlanningRangeKm:round(currentLimit),postChargePlanningRangeKm:round(nextLimit)};
}

// Fictional planning inputs, never interpreted as live battery or model specifications.
export function demoTripAssumptions(profile,model="") {
  const type=profile?.type||"car",brand=String(profile?.brand||"").trim();
  const claimedModel=String(model||"").trim();
  const mgDemo=type==="car"&&(!brand||brand.toLowerCase()==="mg"&&(!claimedModel||/zs[\s-]*ev/i.test(claimedModel)));
  const fullRange=mgDemo?300:({car:260,bike:90,auto:110,bus:200,truck:180}[type]??180);
  return {name:mgDemo?"MG ZS EV demo":(brand?brand+" "+(claimedModel||({car:"car",bike:"bike",auto:"auto",bus:"bus",truck:"truck"}[type]||"EV")):"EV")+" demo",
    chargePercent:64,targetPercent:80,fullRange,currentRange:Math.round(fullRange*.64),chargedRange:Math.round(fullRange*.8),
    connector:mgDemo?"CCS2":"Other / unknown"};
}

// Diagram is derived from the same driving polyline, rotated so the journey reads
// left-to-right; it is a schematic, not geographic navigation.
export function routeSchematic(route,stops=[],gapKm=null) {
  const {segments,travelled}=segmentsOf(route.geometry);
  const first=segments[0].a,last=segments.at(-1).b;
  const lonScale=Math.cos(rad((first.lat+last.lat)/2));
  const angle=Math.atan2(last.lat-first.lat,(last.lon-first.lon)*lonScale);
  function local(p){const x=(p.lon-first.lon)*lonScale,y=p.lat-first.lat;return {x:x*Math.cos(angle)+y*Math.sin(angle),y:-x*Math.sin(angle)+y*Math.cos(angle)};}
  const base=[local(first),...segments.map(s=>local(s.b))];
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of base){minX=Math.min(p.x,minX);maxX=Math.max(p.x,maxX);minY=Math.min(p.y,minY);maxY=Math.max(p.y,maxY);}
  const scale=Math.min(540/Math.max(1e-10,maxX-minX),140/Math.max(1e-10,maxY-minY));
  function display(p){return {x:340+(p.x-(minX+maxX)/2)*scale,y:120-(p.y-(minY+maxY)/2)*scale};}
  function sample(frac){
    const at=Math.min(1,Math.max(0,frac))*travelled;
    let low=0,high=segments.length-1;
    while(low<high){const mid=(low+high)>>1;if(segments[mid].start+segments[mid].length<at)low=mid+1;else high=mid;}
    const seg=segments[low],t=Math.min(1,Math.max(0,(at-seg.start)/seg.length));
    return display(local({lat:seg.a.lat+(seg.b.lat-seg.a.lat)*t,lon:seg.a.lon+(seg.b.lon-seg.a.lon)*t}));
  }
  function path(fraction){if(fraction<=0)return "";const steps=Math.min(320,Math.max(2,Math.ceil(320*fraction)));return Array.from({length:steps+1},(_,i)=>{const p=sample(i/steps*fraction);return (i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1);}).join(" ");}
  const fraction=gapKm===null?1:Math.min(1,Math.max(0,gapKm/route.distanceKm));
  return {path:path(1),plannedPath:path(fraction),start:sample(0),end:sample(1),stops:stops.map((s,i)=>({...sample(s.alongKm/route.distanceKm),number:i+1}))};
}
