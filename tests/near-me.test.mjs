import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {nearestChargingStations,CHARGER_PIN_SVG,SERVICE_PIN_SVG} from "../public/ev.mjs";
const origin={lat:17,lon:81.8};
test("near me sorts measured straight-line distance, caps radius and ignores invalid points",()=>{
 const list=[{id:"far",name:"Far",lat:18,lon:82},{id:"b",name:"B",lat:17.1,lon:81.8},{id:"a",name:"A",lat:17.01,lon:81.8},{id:"invalid",lat:NaN,lon:81.9}];
 const nearby=nearestChargingStations(list,origin);
 assert.deepEqual(nearby.map(s=>s.id),["a","b"]);assert.ok(nearby[0].distanceKm<nearby[1].distanceKm);assert.ok(Math.abs(nearby[0].distanceKm-1.112)<.02);assert.equal(list[2].distanceKm,undefined);
 assert.deepEqual(nearestChargingStations(list,{lat:NaN,lon:81.8}),[]);
});
test("green charger and blue service symbols are distinct vector pictograms; repair retains wrench",()=>{
 assert.match(CHARGER_PIN_SVG,/<svg/);assert.match(SERVICE_PIN_SVG,/<svg/);assert.notEqual(CHARGER_PIN_SVG,SERVICE_PIN_SVG);
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");const css=readFileSync(new URL("../public/style.css",import.meta.url),"utf8");
 assert.match(app,/station-pictogram.*CHARGER_PIN_SVG/);assert.match(app,/p.kind==="repair"\?WRENCH_SVG:SERVICE_PIN_SVG/);assert.match(css,/station-marker.station-pictogram\{background:linear-gradient/);
});
test("Near Me is an always-visible top-right green single-station card and activity indicator stays while filter block is removed",()=>{
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8"),html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 assert.doesNotMatch(html,/id="near-me-toggle"/);assert.match(html,/<section id="near-me-panel" class="near-me-panel" aria-labelledby="near-me-heading">/);assert.match(html,/<h2 id="near-me-heading">Near Me/);
 assert.match(app,/nearestChargingStations\(visible,origin\)\[0\]/);assert.doesNotMatch(app,/for\(const s of nearby\)/);assert.match(html,/id="near-me-station"/);assert.match(app,/String\(s.name\|\|"Listed charging station"\).split\(","\)\[0\].trim\(\)/);assert.match(app,/s.distanceKm.toFixed\(1\)\+" km","near-me-distance"/);assert.match(app,/origin.actual\?/);assert.match(app,/openStation\(s\)/);
 const css=readFileSync(new URL("../public/style.css",import.meta.url),"utf8");assert.match(css,/\.near-me-panel\{position:absolute;top:104px;right:18px/);assert.match(css,/\.near-me-row\{display:grid;width:100%;grid-template-columns:minmax\(0,1fr\) auto/);assert.doesNotMatch(html,/id="station-filter-activity"/);assert.match(app,/createStationActivityIndicator\(s.id\)/);
});
