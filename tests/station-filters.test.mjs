import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stationFilterOptions,stationMatchesFilters,loadStationActivityBatch} from "../public/station-filters.mjs";
const station={id:"operator-x",operator:"Voltran",connectors:[{type:"CCS2"},{type:"Type 2"}]};
const now=Date.UTC(2027,0,1,16);
const record=(overrides={})=>({source:"operator",state:"available",asOf:now,lastUsedAt:now-120000,...overrides});
test("network and connector filters are combined without selecting assumed compatible unknown connectors",()=>{
 const s2={id:"another",operator:"voltran",connectors:[{type:"ccs2"}]};
 assert.deepEqual(stationFilterOptions([station,s2],"network"),[["voltran","Voltran"]]);
 assert.deepEqual(stationFilterOptions([station,s2],"connector"),[["ccs2","CCS2"],["type 2","Type 2"]]);
 assert.ok(stationMatchesFilters(station,{network:"voltran",connector:"ccs2"}));
 assert.equal(stationMatchesFilters(station,{network:"ather",connector:"ccs2"}),false);
 assert.equal(stationMatchesFilters({...station,connectors:[]},{connector:"ccs2"}),false);
});
test("activity filters distinguish verified recency, absence, pending and unavailable",()=>{
 const matches=(activity,r)=>stationMatchesFilters(station,{activity},new Map([[station.id,r]]),now);
 assert.ok(matches("recent",record()));assert.ok(matches("older",record({lastUsedAt:now-3600000})));
 assert.ok(matches("none",record({state:"no-recent",lastUsedAt:null})));assert.ok(matches("unknown",null));
 assert.equal(matches("recent",null),false);assert.equal(matches("none",null),false);
 assert.equal(matches("older",record({state:"no-recent",lastUsedAt:null})),false);
 assert.equal(stationMatchesFilters(station,{activity:"unknown"},new Map(),now),false);
});
test("batch activity fetch is bounded, station-scoped and fails safely",async()=>{
 const ids=Array.from({length:27},(_,i)=>"node/"+i);let calls=0;
 const result=await loadStationActivityBatch(ids,{fetcher:async url=>{
  calls++;const query=new URL(url,"https://evflow.invalid").searchParams.get("stationIds").split(",");
  assert.ok(query.length<=25);return {ok:true,json:async()=>({stations:[{stationId:query[0],state:"unavailable"},{stationId:"other",state:"available"}]})};
 }});
 assert.equal(calls,2);assert.equal(result.size,27);assert.equal(result.has("other"),false);assert.equal(result.get("node/1"),null);
});
test("owner map exposes a compact filter while retaining independent service and repair layers",()=>{
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8"),html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 for(const id of ["station-filter-open","station-filter-network","station-filter-connector","station-filter-activity","station-filter-form"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/stationMatchesFilters\(s,\{\.\.\.filters,connector:""\},stationActivityRecords\)/);
 assert.match(app,/renderStationResults\(q\);renderCareMarkers\(q\)/);
});
