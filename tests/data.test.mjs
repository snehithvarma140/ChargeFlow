import test from "node:test";import assert from "node:assert/strict";
import {snapshotStations} from "../src/stations.mjs";
test("public snapshot contains Rajamahendravaram records without claiming live status",()=>{const found=snapshotStations(17.0005,81.804,15000);assert.ok(found.length>5);assert.ok(found.some(x=>x.name.includes("River Bay")));assert.ok(found.every(x=>x.status==="unknown"&&x.sourcePage>0));});

import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
const source=JSON.parse(gunzipSync(readFileSync(new URL("../data/bee-stations.json.gz",import.meta.url))).toString("utf8"));
const quarantined=JSON.parse(readFileSync(new URL("../data/bee-ap-quarantine.json",import.meta.url),"utf8")).records;
test("statewide government installation list is dated and quarantines bad coordinates, not proposals",()=>{
 assert.equal(source.dataAsOf,"2025-10-26");
 assert.equal(source.stations.length,source.audit.sourceLocationGroups);
 assert.equal(source.stations.length,783);
 assert.equal(source.audit.apSourceRows,863);
 assert.equal(source.audit.acceptedRows,860);
 assert.equal(source.audit.preservedPreviousStationIds,345);
 assert.equal(quarantined.length,6);
 assert.ok(source.stations.every(s=>s.state==="Andhra Pradesh"&&s.status==="unknown"&&s.sourceDataAsOf==="2025-10-26"&&s.deploymentStatus==="listed_installation_not_live_verified"&&s.sourceUrl.startsWith(source.sourceUrl+"#page=")&&s.connectors.length>0));
 assert.ok(source.stations.every(s=>!quarantined.some(q=>s.operator===q.operator&&s.lat===q.lat&&s.lon===q.lon)));
 assert.equal(new Set(source.stations.map(s=>s.id)).size,source.stations.length);
 assert.equal(source.audit.fameIIAggregate.operational,469);
 assert.equal(source.audit.plannedTender.sites,131);
});
test("AP statewide source now includes distant districts rather than only selected city samples",()=>{
 for (const [lat,lon] of [[14.4426,79.9865],[14.6819,77.6006],[15.8281,78.0373],[18.2949,83.8938],[13.6288,79.4192],[17.0005,81.804]])assert.ok(snapshotStations(lat,lon,25000).length>0);
 assert.ok(source.stations.some(s=>s.ownership==="private"&&s.operator==="Tata Power"));
 assert.ok(source.stations.some(s=>s.ownership==="government_or_psu"&&s.operator==="BPCL"));
});
test("Tuni and Nagari have independently sourced HPCL outlet pins rather than guessed relocation",async()=>{
 const {addedStations}=await import("../src/extra-stations.mjs");
 const hpcl=addedStations.filter(s=>s.operator==="HPCL");
 assert.equal(hpcl.length,3);
 assert.ok(hpcl.every(s=>s.status==="unknown"&&s.sourceUrl==="https://www.hindustanpetroleum.com/pages/ev-charging"&&s.connectors.every(c=>c.type==="Unknown — confirm connector")));
 assert.ok(addedStations.some(s=>s.operator==="RenEV"));
 assert.ok(addedStations.some(s=>s.operator==="Voltran"));
});
