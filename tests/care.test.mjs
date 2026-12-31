import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {VEHICLES, validProfile, nearbyCare, careMatches, mergeCare} from "../public/care.mjs";
import {normalizeRepair,getCommunityCare} from "../src/care.mjs";
import handler from "../api/care.js";
const data=JSON.parse(readFileSync(new URL("../public/care-data.json",import.meta.url),"utf8"));
const rjy={lat:17.0005,lon:81.804};
const kak={lat:16.9891,lon:82.2475};
test("vehicle categories and brand validation",()=>{
 assert.deepEqual(Object.keys(VEHICLES),["car","bike","auto","bus","truck"]);
 for(const type of Object.keys(VEHICLES))assert.ok(validProfile({type,brand:VEHICLES[type].brands[0]}));
 assert.equal(validProfile({type:"car",brand:"  "}),false);assert.equal(validProfile({type:"invalid",brand:"Tata"}),false);
});
test("official directory contains real, sourced coordinates and distinct repair shops",()=>{
 assert.ok(data.places.length>100);
 assert.equal(new Set(data.places.map(p=>p.id)).size,data.places.length);
 for(const p of data.places){assert.ok(Number.isFinite(p.lat)&&Number.isFinite(p.lon));assert.match(p.sourceUrl,/^https:\/\//);assert.ok(p.jobs.length);assert.ok(p.vehicleTypes.every(x=>Object.hasOwn(VEHICLES,x)));assert.ok(["service","repair"].includes(p.kind));}
 assert.ok(data.places.some(p=>p.kind==="repair"&&p.name.includes("Varahi")));
});
test("Rajahmundry Ather selection returns Ather centres and basic bike repairs, not Tata or Ola",()=>{
 const list=nearbyCare(data.places,rjy,{type:"bike",brand:"Ather"});
 assert.ok(list.some(p=>p.kind==="service"&&p.name.includes("VL Puram")));
 assert.ok(list.some(p=>p.kind==="repair"));
 assert.ok(list.filter(p=>p.kind==="service").every(p=>p.brand==="Ather"));
 assert.ok(list.every(p=>p.vehicleTypes.includes("bike")&&p.distanceKm<=25));
});
test("brand switch preserves multi-brand repair and prevents cross-brand results",()=>{
 const a=nearbyCare(data.places,rjy,{type:"bike",brand:"Ather"});
 const b=nearbyCare(data.places,rjy,{type:"bike",brand:"Ola Electric"});
 assert.ok(b.some(p=>p.kind==="service"&&p.brand==="Ola Electric"));
 assert.deepEqual(a.filter(p=>p.kind==="repair").map(p=>p.id),b.filter(p=>p.kind==="repair").map(p=>p.id));
 assert.ok(!b.some(p=>p.brand==="Ather"));
});
test("car service centres match brand and nearest city; general workshops remain visible",()=>{
 const a=nearbyCare(data.places,rjy,{type:"car",brand:"TATA"}),b=nearbyCare(data.places,kak,{type:"car",brand:"Tata"});
 assert.ok(a.some(p=>p.name.includes("Siva Sankar")&&p.kind==="service"));
 assert.ok(b.some(p=>p.name.includes("Kusuma")&&p.kind==="service"));
 assert.ok(a.some(p=>p.name.includes("Varahi")&&p.kind==="repair"));
 assert.ok(a.every((p,i)=>i===0||p.distanceKm>=a[i-1].distanceKm));
 assert.ok(!b.some(p=>p.name.includes("Varahi")));
});
test("vehicle type must match; unknown brand doesn't fabricate service centres",()=>{
 assert.ok(!nearbyCare(data.places,rjy,{type:"bus",brand:"Tata"}).some(p=>p.kind==="service"&&p.vehicleTypes.includes("car")));
 assert.ok(!nearbyCare(data.places,rjy,{type:"car",brand:"Unknown Brand"}).some(p=>p.kind==="service"));
});
test("OSM repair tags never claim OEM verification or unsupported vehicles",()=>{
 const p=normalizeRepair({type:"node",id:42,lat:17,lon:81.8,tags:{name:"Workshop",brand:"Tata",shop:"car_repair"}});
 assert.equal(p.kind,"repair");assert.equal(p.brand,"");assert.deepEqual(p.vehicleTypes,["car"]);
 assert.equal(careMatches(p,{type:"bike",brand:"Ather"}),false);
 assert.equal(normalizeRepair({type:"node",id:2,lat:17,lon:81.8,tags:{shop:"car"}}),null);
 assert.equal(mergeCare([p],[p]).length,1);
});
test("invalid API input is rejected; community failure degrades cleanly",async()=>{
 const res={status(n){this.code=n;return this},json(x){this.data=x;return this},setHeader(){}};
 await handler({method:"GET",query:{lat:"999",lon:"81"}},res);assert.equal(res.code,400);
 const orig=globalThis.fetch;globalThis.fetch=async()=>{throw Error("outage")};
 try{const result=await getCommunityCare(17,81.8);assert.equal(result.available,false);assert.deepEqual(result.places,[]);}finally{globalThis.fetch=orig;}
});
test("AP manufacturer audit corrects Kadapa, adds service centres and excludes suspect or duplicate pins",()=>{
 const audit=data.sourceAudit;
 assert.equal(data.places.length,audit.originalRecords+audit.newTataServiceRecords+audit.newMGServiceRecords);
 assert.equal(audit.newTataServiceRecords,20);
 assert.equal(audit.newMGServiceRecords,1);
 assert.equal(audit.excludedCandidateRecords.length,5);
 assert.ok(audit.excludedCandidateRecords.every(r=>!data.places.some(p=>p.id===r.id)));
 const mg=data.places.find(p=>p.brand==="MG"&&p.name.includes("KADAPA"));
 assert.deepEqual([mg.lat,mg.lon],[14.472281,78.841641]);
 assert.match(mg.coordinateSourceUrl,/dealers\.mgmotor\.co\.in/);
 assert.ok(nearbyCare(data.places,{lat:14.48,lon:78.83},{type:"car",brand:"MG"}).some(p=>p.id===mg.id));
 assert.ok(!nearbyCare(data.places,{lat:15.83,lon:78.04},{type:"car",brand:"MG"}).some(p=>p.id===mg.id));
 const updated=data.places.filter(p=>p.sourceCheckedAt==="2026-12-31");
 assert.equal(updated.length,22);
 assert.ok(updated.every(p=>p.kind==="service"&&p.vehicleTypes.join()==="car"&&p.address.includes("Andhra Pradesh")&&p.locationQuality));
 assert.ok(nearbyCare(data.places,{lat:14.49,lon:78.83},{type:"car",brand:"Tata"}).some(p=>p.id==="tata-375150"));
 assert.ok(nearbyCare(data.places,{lat:14.67,lon:77.59},{type:"car",brand:"Tata"}).some(p=>p.id==="tata-104962"));
});
