import test from "node:test";
import assert from "node:assert/strict";
import {FACILITY_HUB,FACILITY_OPTIONS,makeFacilityVisit,demoFacilityTimes} from "../public/facility-showcase.mjs";
const now=Date.parse("2026-12-27T11:00:00+05:30");
test("only Voltran hub demo and four unique categories",()=>{
 assert.equal(FACILITY_HUB.id,"operator-voltran-rajanagaram");
 assert.deepEqual(FACILITY_OPTIONS.map(o=>o.id),["restaurant","hotel","market","lounge"]);
 assert.match(FACILITY_OPTIONS[1].tag,/not verified/i);assert.match(FACILITY_OPTIONS[2].tag,/not verified/i);
});
test("demo reservation stores exact IST time and no real payment",()=>{
 const visit=makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2},now,"demo");
 assert.equal(visit.at,Date.parse("2026-12-27T13:00:00+05:30"));assert.equal(visit.total,498);assert.equal(visit.guests,2);assert.equal(visit.demo,true);assert.equal(visit.stationId,FACILITY_HUB.id);
 assert.equal(makeFacilityVisit({facilityId:"hotel",date:"2026-12-28",time:"13:00",quantity:3},now,"demo").total,2998);
 assert.equal(makeFacilityVisit({facilityId:"lounge",date:"2026-12-28",time:"13:00",quantity:1},now,"demo").total,0);
});
test("past and out-of-range dates, invalid quantities and invented amenities rejected",()=>{
 assert.deepEqual(demoFacilityTimes("2026-12-26",now),[]);assert.deepEqual(demoFacilityTimes("2027-01-11",now),[]);
 assert.ok(!demoFacilityTimes("2026-12-27",now).includes("07:00"));
 for(const options of [{facilityId:"unknown"},{quantity:9},{date:"2026-12-26"},{date:"2027-01-11"},{time:"07:00"},{quantity:1.5}]){
  assert.throws(()=>makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2,...options},now,"demo"));
 }
});
