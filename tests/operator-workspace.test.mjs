import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {OPERATOR_MODULES,directoryFilter,densityCells,normalizeOperatorState} from "../public/operator.mjs";
import {operatorDirectory} from "../src/stations.mjs";
import handler from "../api/operator-directory.js";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("exactly eight numbered operator modules, separate map/profile; no owner menus expose operator entry",()=>{
 assert.deepEqual(OPERATOR_MODULES.map(m=>m[0]),["points","bookings","offers","statistics","subscriptions","facilities","demand","service"]);
 const onboard=read("public/onboarding.mjs"),app=read("public/app.js"),html=read("public/index.html");
 assert.match(onboard,/if\(type==='operator'\)\{operator\(\);return;\}/);
 assert.match(onboard,/completed:false,workspace:'operator'/);
 assert.match(app,/onOperator:launchOperator/);assert.match(app,/role==="operator"&&read\(OPERATOR_SESSION,null\)\?\.mode==="demo"/);
 assert.match(app,/mapRoot\.hidden=true;mapRoot\.inert=true/);assert.match(app,/trackingWanted=false;stopWatch/);
 assert.match(html,/id="operator-workspace" class="operator-workspace" hidden inert/);
 const ownerMenu=app.slice(app.indexOf("async function renderMenu"),app.indexOf("async function showFeature"));
 assert.doesNotMatch(ownerMenu,/featureBlock\("operator"|launchOperator/);
});
test("AP directory contains 791 public locations, unknown status, no real customer or operator controls",()=>{
 const data=operatorDirectory();assert.equal(data.stations.length,791);
 assert.equal(new Set(data.stations.map(x=>x.id)).size,791);
 assert.ok(data.stations.every(x=>x.status==="unknown"&&x.sourceUrl&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)));
 assert.equal(directoryFilter(data.stations,"Ather").length,85);
 assert.ok(data.stations.every(s=>!s.phone&&!s.revenue&&!s.booking&&!s.user));
 assert.ok(directoryFilter(data.stations,"RenEV").length===2);
 assert.ok(directoryFilter(data.stations,"All providers","Kakinada").length>0);
 const cells=densityCells(data.stations);assert.equal(cells.reduce((sum,x)=>sum+x.count,0),791);assert.ok(cells.length>1);
});
test("operator directory is GET-only with public metadata; no user submission",()=>{
 let status,body;const headers={};const res={status:s=>{status=s;return res},json:x=>{body=x;return res},setHeader:(k,v)=>{headers[k]=v}};
 handler({method:"POST"},res);assert.equal(status,405);
 handler({method:"GET"},res);assert.equal(status,200);assert.equal(body.stations.length,791);assert.match(headers["Cache-Control"],/public/);
});
test("operator local record starts separately, persistence is provider-scoped",()=>{
 assert.deepEqual(normalizeOperatorState(null),{providers:{},provider:"All providers"});
 assert.deepEqual(normalizeOperatorState({provider:"Tata Power",providers:{"Tata Power":{example:1}}}),{providers:{"Tata Power":{example:1}},provider:"Tata Power"});
 const s=read("public/operator.mjs");assert.match(s,/cf-operator-demo-workspace-v1/);
 assert.doesNotMatch(s,/cf-owner-v1|cf-demo-bookings-v1|admin-stats|api\/telemetry/);
 assert.match(s,/\[provider\]:\{\.\.\.prior,\.\.\.patch\}/);assert.match(s,/save\(STATE_KEY,null\);exit\(\)/);
});
