import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {vehiclePlugProfile,storeVehiclePlug,vehiclePlugKey,stationPlugCode,matchesVehicleStation,matchingStationConnectors,PLUG_LABELS,examplePower} from "../public/vehicle-plugs.mjs";
import {MODEL_CATALOG} from "../public/vehicle-catalog.mjs";
import {routeCandidates} from "../public/trip-planner.mjs";
const profile=(type,brand,model)=>({type,brand,model});
const station=(operator,...types)=>({operator,connectors:types.map(type=>({type}))});
test("different models of the same brand have different plug lists, with source references",()=>{
 const comet=vehiclePlugProfile(profile("car","MG","Comet EV")),zs=vehiclePlugProfile(profile("car","MG","ZS EV 2022"));
 assert.deepEqual(comet.plugs,["type 2"]);assert.deepEqual(zs.plugs,["ccs2","type 2"]);
 assert.match(comet.source,/mgmotor\.co\.in/);
 assert.equal(matchesVehicleStation(station("Voltran","CCS2"),comet),false);
 assert.equal(matchesVehicleStation(station("Voltran","CCS2"),zs),true);
 assert.deepEqual(matchingStationConnectors(station("Tata Power","CCS2","Type 2","CHAdeMO"),comet).map(x=>x.type),["Type 2"]);
});
test("light-vehicle brands do not share generic LEV DC plugs; operator-specific mappings are scoped",()=>{
 const ather=vehiclePlugProfile(profile("bike","Ather","Rizta")),ola=vehiclePlugProfile(profile("bike","Ola Electric","S1 Pro"));
 assert.equal(matchesVehicleStation(station("Ather","LEV DC"),ather),true);
 assert.equal(matchesVehicleStation(station("OLA","LEV DC"),ather),false);
 assert.equal(matchesVehicleStation(station("OLA","LEV DC"),ola),true);
 assert.equal(matchesVehicleStation(station("Unknown","LEV DC"),ola),false);
 assert.equal(matchesVehicleStation(station("Tata Power","CCS2"),ather),false);
});
test("an approved external vehicle charger and bus plug do not imply general station access",()=>{
 const treo=vehiclePlugProfile(profile("auto","Mahindra","Treo")),bus=vehiclePlugProfile(profile("bus","Tata","Starbus EV"));
 assert.equal(matchesVehicleStation(station("Other","15A socket"),treo),true);
 assert.equal(matchesVehicleStation(station("Other","Bharat AC001"),treo),false);
 assert.equal(matchesVehicleStation(station("Other","CCS2"),treo),false);
 assert.equal(matchesVehicleStation(station("Other","CCS2"),bus),true);
 assert.match(bus.note,/access/);
});
test("unknown vehicle needs explicit confirmation; preference is scoped by exact type, brand and model",()=>{
 const p=profile("auto","Montra Electric","Super Auto"),q=profile("auto","Montra Electric","Other");
 const empty=vehiclePlugProfile(p);assert.deepEqual(empty.plugs,[]);assert.ok(empty.canConfirm);assert.equal(matchesVehicleStation(station("Other","CCS2"),empty),false);
 const saved=storeVehiclePlug({},p,"15a socket");assert.equal(saved[vehiclePlugKey(p)],"15a socket");
 assert.deepEqual(vehiclePlugProfile(p,saved).plugs,["15a socket"]);assert.deepEqual(vehiclePlugProfile(q,saved).plugs,[]);
 assert.equal(vehiclePlugProfile(p,saved).basis,"Owner-confirmed plug");
 assert.throws(()=>storeVehiclePlug({},profile("car","MG","Comet EV"),"ccs2"),/documented/);
 const x=profile("car","Tata","Xpres-T EV");assert.deepEqual(vehiclePlugProfile(x).plugs,["type 2"]);assert.deepEqual(vehiclePlugProfile(x,storeVehiclePlug({},x,"bharat dc001")).plugs,["type 2","bharat dc001"]);
});
test("every model can resolve an OEM reference or an explicit unknown/manual state, no generic fallbacks",()=>{
 let automatic=0,manual=0;
 for(const [type,brands] of Object.entries(MODEL_CATALOG))for(const [brand,models] of Object.entries(brands))for(const model of models){
  const p=vehiclePlugProfile(profile(type,brand,model));assert.ok(p.plugs.every(k=>Object.hasOwn(PLUG_LABELS,k)));
  if(p.plugs.length){automatic++;assert.match(p.source,/^https:\/\//);}else{manual++;assert.ok(p.canConfirm);}
 }
 assert.ok(automatic>=25);assert.ok(manual>0);
 assert.equal(stationPlugCode(station("Unknown"),"CCS (variant unspecified)"),null);
 assert.equal(stationPlugCode(station("Unknown"),"LEV DC"),null);
 assert.equal(stationPlugCode(station("Unknown"),"Domestic"),null);
 assert.ok(examplePower("type 2",0)<=22);
});
test("strict trip connector mode only includes documented matching plugs",()=>{
 const origin={lat:17,lon:80},route={geometry:{type:"LineString",coordinates:[[80,17],[81,17]]},distanceKm:110,durationMinutes:100};
 const fixtures=[{id:"yes",lat:17,lon:80.5,...station("Tata Power","CCS2")},{id:"no",lat:17,lon:80.6,...station("Tata Power","Type 2")},{id:"unknown",lat:17,lon:80.7,...station("Other","CCS (variant unspecified)")}];
 assert.deepEqual(routeCandidates(route,fixtures,"ccs2",origin).map(x=>x.id),["yes"]);
});
test("owner map, reservation and station filter share the vehicle-aware check",()=>{
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.match(app,/matchesVehicleStation\(s,spec,filters.connector\)/);
 assert.match(app,/spec.plugs.includes\(p.plug\)/);
 assert.match(app,/if\(!demoPorts\(s\).some\(port=>port.id===p.id\)\)throw Error/);
 assert.match(app,/b.plugType=p.type/);
 assert.doesNotMatch(app,/types\[i%types.length\]\|\|\["CCS2","Type 2"\]/);
});
