import { test } from "node:test";
import assert from "node:assert/strict";
import { makeTripPlan, routeCandidates, readCompatibility } from "../public/trip-planner.mjs";
import { planTrip, validateTripQuery } from "../api/trip.js";
const origin={lat:17,lon:80},destination={lat:17,lon:81};
const route={distanceKm:120,durationMinutes:150,geometry:{type:"LineString",coordinates:[[80,17],[80.5,17],[81,17]]},source:"OSRM / OpenStreetMap",traffic:"No live traffic data"};
const station=(id,lon,connector="CCS2",lat=17,access=null)=>({id,name:id,lat,lon,access,connectors:connector?[{type:connector}]:[]});
const params={origin,currentRange:90,chargedRange:90,connector:"CCS2"};
test("direct trip within 80% entered range does not invent charging stops",()=>{
 const r=makeTripPlan(route,[],{...params,currentRange:160});
 assert.equal(r.status,"direct");assert.deepEqual(r.stops,[]);assert.equal(r.endLegKm,120);
});
test("listed connector match gives a plausible complete two-leg plan",()=>{
 const r=makeTripPlan(route,[station("Midpoint",80.5)],params);
 assert.equal(r.status,"estimated");assert.equal(r.stops.length,1);assert.equal(r.stops[0].id,"Midpoint");
 assert.equal(r.stops[0].alongKm,60);assert.equal(r.stops[0].estimatedLegKm,60);assert.equal(r.endLegKm,60);
 assert.equal(r.currentPlanningRangeKm,72);
 assert.equal(r.stops[0].etaMinutes,75);
});
test("connector mismatch, private points and far-off-route points cannot become suggestions",()=>{
 const r=routeCandidates(route,[station("wrong",80.5,"Type 2"),station("private",80.5,"CCS2",17,"private"),station("far",80.5,"CCS2",17.3),station("ok",80.5)],"CCS2",origin);
 assert.deepEqual(r.map(s=>s.id),["ok"]);
 assert.equal(readCompatibility({connectors:[]},"CCS2"),"unknown");
 assert.equal(readCompatibility({connectors:[{type:"CCS2"}]},"Other / unknown"),"unknown");
});
test("unknown connectors are conditional, and listed matches preferred where feasible",()=>{
 const r=makeTripPlan(route,[station("unknown",80.48,null)],params);
 assert.equal(r.status,"conditional");assert.equal(r.stops[0].compatibility,"unknown");
 const r2=makeTripPlan(route,[station("unknown",80.48,null),station("matching",80.5)],params);
 assert.equal(r2.status,"estimated");assert.equal(r2.stops[0].id,"matching");
});
test("route gaps explicitly prohibit complete-route claims",()=>{
 const r=makeTripPlan(route,[station("near",80.2),station("far",80.9)],{...params,currentRange:40,chargedRange:40});
 assert.equal(r.status,"gap");assert.equal(r.gap.lastReachableKm,24);assert.ok(r.gap.estimatedRemainingKm>90);
 assert.equal(r.stops.length,1);assert.match(r.gap.message,/No complete route/);
});
test("detour budget prevents an otherwise too-distant stop",()=>{
 const r=makeTripPlan(route,[station("off",80.5,"CCS2",17.065)],{...params,currentRange:80,chargedRange:80});
 assert.equal(r.status,"gap");assert.equal(r.stops.length,0);
});
const query={aLat:"17",aLon:"80",bLat:"17",bLon:"81",currentRange:"90",chargedRange:"90",connector:"CCS2"};
test("API validates coordinates and ranges before any outside routing call",async()=>{
 assert.deepEqual(validateTripQuery(query),{origin,destination,currentRange:90,chargedRange:90,connector:"CCS2"});
 assert.throws(()=>validateTripQuery({...query,bLat:""}),/locations/);
 assert.throws(()=>validateTripQuery({...query,currentRange:"Infinity"}),/ranges/);
 assert.throws(()=>validateTripQuery({...query,connector:"bogus"}),/connector/);
 const p=await planTrip(query,{router:async(a,b)=>{assert.deepEqual(a,origin);assert.deepEqual(b,destination);return route;},stations:[station("real fixture",80.5)]});
 assert.equal(p.stops[0].id,"real fixture");assert.equal(p.route,route);
});

test("demo planning assumptions are explicit, vehicle-aware and require no live telemetry",async()=>{
 const {demoTripAssumptions}=await import("../public/trip-planner.mjs");
 const mg=demoTripAssumptions({type:"car",brand:"MG"});
 assert.equal(mg.name,"MG ZS EV demo");assert.equal(mg.chargePercent,64);assert.equal(mg.currentRange,192);assert.equal(mg.chargedRange,240);assert.equal(mg.connector,"CCS2");
 assert.equal(demoTripAssumptions({type:"car",brand:"MG"},"Comet EV").connector,"Other / unknown");
 assert.equal(demoTripAssumptions({type:"bike",brand:"Ather"}).connector,"Other / unknown");
 assert.ok(demoTripAssumptions({type:"bike",brand:"Ather"}).currentRange<mg.currentRange);
});
test("route schematic derives stop positions and distinguishes incomplete coverage",async()=>{
 const {routeSchematic}=await import("../public/trip-planner.mjs");
 const complete=routeSchematic(route,[{alongKm:60}]);assert.equal(complete.stops.length,1);
 assert.ok(complete.end.x>complete.start.x);assert.ok(complete.stops[0].x>complete.start.x&&complete.stops[0].x<complete.end.x);
 assert.equal(complete.path,complete.plannedPath);
 const partial=routeSchematic(route,[{alongKm:24}],24);
 assert.notEqual(partial.path,partial.plannedPath);assert.equal(routeSchematic(route,[],0).plannedPath,"");
 assert.ok([partial.start,partial.end,...partial.stops].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});

test("trip form uses fixed demo assumptions; condensed result does not fetch or list extra care or chargers",async()=>{
 const {readFileSync}=await import("node:fs");
 const code=readFileSync(new URL("../public/trip.mjs",import.meta.url),"utf8"),css=readFileSync(new URL("../public/trip.css",import.meta.url),"utf8");
 assert.match(code,/currentRange:defaults.currentRange,chargedRange:defaults.chargedRange,connector:defaults.connector/);
 assert.doesNotMatch(code,/Adjust planning assumptions|Other listed route-side chargers|Optional care along your route|\/care-data\.json/);
 assert.match(code,/animateMotion/);assert.match(code,/path:diagram.plannedPath/);
 assert.match(css,/prefers-reduced-motion:reduce[^\n]+trip-route-traveller\{display:none/);
});
