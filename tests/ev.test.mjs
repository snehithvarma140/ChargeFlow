import test from "node:test";
import assert from "node:assert/strict";
import {distanceKm,normalizeStation,compatible,energyPlan,rankStations} from "../src/ev.mjs";
test("coordinates use great circle distance",()=>assert.ok(Math.abs(distanceKm({lat:0,lon:0},{lat:0,lon:1})-111.19)<0.2));
test("unknown occupancy is never treated as available",()=>{const s=normalizeStation({type:"node",id:1,lat:17,lon:81,tags:{"socket:type2_combo":"2"}});assert.equal(s.status,"unknown");assert.equal(s.connectors[0].type,"CCS2");assert.equal(compatible(s,"Type 2"),"no-match");});
test("missing connector info stays unknown",()=>assert.equal(compatible({connectors:[]},"CCS2"),"unknown"));
test("range and duration include reserve and charging losses",()=>{const p=energyPlan({batteryKwh:40,consumption:16,chargePercent:50,reservePercent:10,targetPercent:80,chargerKw:30,pricePerKwh:20});assert.equal(p.rangeKm,100);assert.equal(p.energyKwh,12);assert.equal(p.cost,240);assert.ok(p.minutes>24);});
test("invalid values rejected",()=>assert.throws(()=>energyPlan({batteryKwh:0,consumption:16,chargePercent:50,reservePercent:10,targetPercent:80,chargerKw:30})));
test("rank by compatibility and conservative screening",()=>{const s=rankStations([{id:"a",lat:17,lon:81.1,connectors:[{type:"Type 2"}]},{id:"b",lat:17,lon:81.2,connectors:[{type:"CCS2"}]}],{lat:17,lon:81},"CCS2",20);assert.equal(s[0].id,"b");assert.equal(s[0].withinEstimatedRange,false);});
