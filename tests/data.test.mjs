import test from "node:test";import assert from "node:assert/strict";
import {snapshotStations} from "../src/stations.mjs";
test("public snapshot contains Rajamahendravaram records without claiming live status",()=>{const found=snapshotStations(17.0005,81.804,15000);assert.ok(found.length>5);assert.ok(found.some(x=>x.name.includes("River Bay")));assert.ok(found.every(x=>x.status==="unknown"&&x.sourcePage>0));});
