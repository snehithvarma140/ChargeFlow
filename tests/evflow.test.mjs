import {test} from "node:test";
import assert from "node:assert/strict";
import {priceForPort,createSession,demoPay,bookingState,rankByExperience,commercialSuggestions} from "../public/flow-tools.mjs";
import {nearestArea} from "../api/area.js";
import {mergeExtra} from "../src/extra-stations.mjs";
import {profileSpend} from "../public/profile.mjs";
import {readFileSync} from "node:fs";
const now=Date.now();
test("idle rates only discount after stated sample threshold and never during booked use",()=>{
 assert.equal(priceForPort(20,now-59*60000,now).price,20);
 assert.equal(priceForPort(20,now-60*60000,now).price,18);
 assert.equal(priceForPort(20,now-121*60000,now).price,16);
 assert.equal(priceForPort(20,now-121*60000,now,true).price,20);
});
test("charge and payment workflow only records demo receipt after completion",()=>{
 const b={id:"demo",from:now,to:now+1800000,tariff:18,demo:true};
 const s=createSession(b,5,1,now);assert.equal(bookingState(s,now),"charging");
 assert.throws(()=>demoPay(s,now),/completes/);const paid=demoPay(s,now+60000);
 assert.equal(paid.receipt.total,90);assert.equal(paid.receipt.demo,true);assert.equal(bookingState(paid,now+60000),"paid");assert.deepEqual(profileSpend([b,paid]),{amount:90,count:1,energy:5});
});
test("ranking only uses locally saved real user rating, not synthetic stars",()=>{
 const list=[{id:"a",distanceKm:2},{id:"b",distanceKm:1},{id:"c",distanceKm:3}];
 assert.deepEqual(rankByExperience(list,{}).map(p=>p.id),["b","a","c"]);
 assert.deepEqual(rankByExperience(list,{c:{sum:5,count:1}}).map(p=>p.id),["c","b","a"]);
});
test("local area resolver returns nearby label and avoids inventing distant towns",()=>{
 assert.ok(nearestArea(17.0801,81.8695).area?.name);
 assert.equal(nearestArea(0,0).area,null);
 assert.throws(()=>nearestArea(NaN,0));
});
test("independent public charging locations are sourced and occupancy unknown",()=>{
 const rows=mergeExtra([],{lat:17.02,lon:81.80},25);
 assert.ok(rows.some(s=>s.operator==="Voltran"));
 assert.ok(rows.some(s=>s.operator==="RenEV"));
 for(const row of rows){assert.equal(row.status,"unknown");assert.match(row.sourceUrl,/^https:/);}
});
test("commercial suggestions refuse mismatched or out-of-range stops",()=>{
 const origin={lat:17,lon:81.8};const s= [{id:"good",lat:17.01,lon:81.8,connectors:[{type:"CCS2"}]},{id:"wrong",lat:17.001,lon:81.8,connectors:[{type:"Type 2"}]},{id:"far",lat:18,lon:81.8,connectors:[{type:"CCS2"}]}];
 assert.deepEqual(commercialSuggestions(s,{origin,hotspot:origin,connector:"CCS2",range:20,minutes:30,vehicleType:"auto"}).map(x=>x.id),["good"]);
});
test("EVFlow brand and both entry points exist without changing stable PWA identity",()=>{
 const page=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");const manifest=JSON.parse(readFileSync(new URL("../public/manifest.webmanifest",import.meta.url),"utf8"));
 assert.match(page,/EV NETWORK/);assert.match(page,/id="profile-open"/);assert.match(page,/id="features-open"/);assert.match(page,/id="map-wait"/);assert.equal(manifest.short_name,"EVFlow");assert.equal(manifest.id,"/");
});
test("monthly spending is actual demo receipts grouped by IST, not unpaid tariffs", async()=>{
 const {monthlySpend}=await import("../public/profile.mjs");
 const now=Date.parse("2026-12-27T18:00:00+05:30");
 const paidAt=Date.parse("2026-11-30T19:00:00Z");
 const b=[{tariff:100,from:paidAt},{receipt:{demo:true,total:125,paidAt}},{receipt:{demo:true,total:900,paidAt:Date.parse("2026-11-30T17:00:00Z")}}];
 const months=monthlySpend(b,now);
 assert.equal(months.length,6);
 assert.equal(months.at(-1).amount,125);
 assert.equal(months.at(-2).amount,900);
});
test("visit history never counts a past appointment as completed without explicit demo completion",async()=>{
 const {classifyVisit}=await import("../public/profile.mjs");
 assert.equal(classifyVisit({demo:true,from:5,to:10},20),"unconfirmed");
 assert.equal(classifyVisit({demo:true,from:30,to:40},20),"scheduled");
 assert.equal(classifyVisit({demo:true,from:5,to:10,completedAt:15},20),"completed");
});
