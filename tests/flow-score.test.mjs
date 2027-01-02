import {test} from "node:test";
import assert from "node:assert/strict";
import {stationFlowScore,createFlowScoreCard} from "../public/flow-score.mjs";
import {readFileSync} from "node:fs";
const spec={plugs:["ccs2","type 2"]};
const station={id:"source-1",distanceKm:2.5,connectors:[{type:"CCS2",count:3},{type:"Type 2",count:1}],facilitySource:"https://example.test/station",amenities:["Food","Restrooms","Parking","Wi-Fi"]};
test("scores use a decimal out of ten and improve with source-listed compatible capacity, amenities and proximity",()=>{
 assert.equal(stationFlowScore(station,spec).score,9.6);
 assert.equal(stationFlowScore({...station,distanceKm:5},spec).score,9.2);
 assert.equal(stationFlowScore({...station,distanceKm:0},spec).score,10);
 assert.equal(stationFlowScore(station,spec,"ccs2").score,9.1);
 assert.equal(stationFlowScore({...station,distanceKm:25,connectors:[{type:"CCS2"}],facilitySource:null},spec).score,3);
});
test("unknown plugs, distance and demo metadata cannot invent a score",()=>{
 assert.equal(stationFlowScore(station,{plugs:[]}),null);
 assert.equal(stationFlowScore(station,{plugs:["leccs"]}),null);
 assert.equal(stationFlowScore({...station,distanceKm:NaN},spec),null);
 const sample={distanceKm:2.5,connectors:[{type:"CCS2"}],amenities:["Food"],demoPorts:100,price:1,status:"available",reviews:[{rating:5}]};
 assert.equal(stationFlowScore(sample,spec).score,6.6);
 assert.deepEqual(stationFlowScore(sample,spec),stationFlowScore({...sample,status:"offline",demoPorts:1,price:400},spec));
});
test("station details render a distinct score with transparent basis and fallback",()=>{
 const old=globalThis.document;
 globalThis.document={createElement(tag){return {tag,children:[],style:{},attributes:{},append(...n){this.children.push(...n)},setAttribute(k,v){this.attributes[k]=v}}}};
 try{
  const card=createFlowScoreCard(station,spec,"",{name:"Rajahmundry"});
  assert.equal(card.children[0].children[1].textContent,"9.6 / 10");
  assert.equal(card.children[1].attributes["aria-valuenow"],"9.6");
  assert.match(card.children.at(-1).textContent,/Not a live availability/);
  assert.match(card.children[2].children[1].children[1].textContent,/Rajahmundry reference/);
  assert.equal(createFlowScoreCard(station,{plugs:[]}).children[0].children[1].textContent,"Not rated");
 }finally{globalThis.document=old;}
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.match(app,/box\.append\(createFlowScoreCard\(s,spec,stationFilters\.connector,origin\)\)/);
});
