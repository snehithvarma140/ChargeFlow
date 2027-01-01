import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {OPERATOR_MODULES,directoryFilter,densityCells,normalizeOperatorState,operatorStateKey,createOperatorDemoStations,operatorHomeMetrics,operatorHomeSettings,operatorScenarioMetrics} from "../public/operator.mjs";
import {companyIdentity,companyMatches} from "../public/operator-company.mjs";
import {operatorDirectory} from "../src/stations.mjs";
import handler from "../api/operator-directory.js";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("four numbered modules; profile precedes features; no separate points, offers, plans or service",()=>{
 assert.deepEqual(OPERATOR_MODULES.map(m=>m[0]),["bookings","statistics","facilities","demand"]);
 const onboard=read("public/onboarding.mjs"),app=read("public/app.js"),html=read("public/index.html"),ops=read("public/operator.mjs");
 assert.match(onboard,/Enter your company name/);assert.match(onboard,/operator\(company\)/);assert.match(onboard,/completed:false,workspace:'operator'/);
 assert.match(app,/onOperator:launchOperator/);assert.match(app,/operatorSession\?\.role==="operator"&&operatorSession\?\.mode==="demo"&&companyIdentity\(operatorSession.company\)/);
 assert.match(app,/mapRoot\.hidden=true;mapRoot\.inert=true/);assert.match(app,/trackingWanted=false;stopWatch/);
 assert.match(html,/id="operator-workspace" class="operator-workspace" hidden inert/);
 assert.match(ops,/Open operator profile and features/);assert.match(ops,/if\(section==="profile"\)appendFeatureBlocks\(body\)/);assert.doesNotMatch(ops,/navItem\(|renderFeatures\(/);
 assert.doesNotMatch(ops,/op-shortcuts|providerSel|Show other brands|All providers/);
 assert.match(ops,/function appendFeatureBlocks/);assert.match(ops,/root.dataset.appearance/);assert.match(ops,/\+new URLSearchParams\(\{company:company.name\}\)/);
 const ownerMenu=app.slice(app.indexOf("async function renderMenu"),app.indexOf("async function showFeature"));
 assert.doesNotMatch(ownerMenu,/featureBlock\("operator"|launchOperator/);
});
test("company matching is exact, normalized, case insensitive and rejects all-company queries",()=>{
 assert.equal(companyIdentity(" TATA power ").key,"tatapower");assert.equal(companyIdentity("Ather Energy").key,"ather");
 assert.ok(companyMatches({operator:"Tata Power"},"tatapower"));assert.equal(companyMatches({operator:"Ather"},"Tata Power"),false);
 for(const company of ["","All providers","All companies","all","<script>","constructor",null])assert.equal(companyIdentity(company),null);
 assert.equal(companyIdentity("Example EV Company").key,"exampleevcompany");
});
test("company directory never returns other companies and supports unknown/new companies",()=>{
 const data=operatorDirectory("Tata Power");assert.equal(data.stations.length,37);
 assert.equal(new Set(data.stations.map(x=>x.operator)).size,1);assert.equal(data.stations[0].operator,"Tata Power");
 assert.ok(data.stations.every(x=>x.status==="unknown"&&x.sourceUrl&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&!x.phone&&!x.revenue&&!x.booking&&!x.user));
 assert.equal(operatorDirectory("Ather").stations.length,85);assert.equal(operatorDirectory("RenEV").stations.length,2);
 assert.equal(operatorDirectory("New EV Company").stations.length,0);assert.throws(()=>operatorDirectory("All providers"));
 assert.equal(directoryFilter([...data.stations,...operatorDirectory("Ather").stations],"Tata Power").length,37);
 const cells=densityCells(data.stations);assert.equal(cells.reduce((sum,x)=>sum+x.count,0),37);
});
test("company API requires a company and is GET only; no data on invalid/all request",()=>{
 let status,body;const headers={};const res={status:s=>{status=s;return res},json:x=>{body=x;return res},setHeader:(k,v)=>{headers[k]=v}};
 handler({method:"POST"},res);assert.equal(status,405);
 handler({method:"GET"},res);assert.equal(status,400);assert.equal(body.stations,undefined);
 handler({method:"GET",query:{company:"All providers"}},res);assert.equal(status,400);
 handler({method:"GET",query:{company:"RenEV"}},res);assert.equal(status,200);assert.equal(body.stations.length,2);assert.ok(body.stations.every(s=>s.operator==="RenEV"));assert.match(headers["Cache-Control"],/no-store/);
});
test("operator local state is isolated by company identity, no owner records",()=>{
 assert.deepEqual(normalizeOperatorState(null),{});assert.deepEqual(normalizeOperatorState({appearance:"light"}),{appearance:"light"});
 assert.notEqual(operatorStateKey(companyIdentity("Tata Power")),operatorStateKey(companyIdentity("Ather")));
 assert.equal(operatorStateKey(companyIdentity("Ather")),operatorStateKey(companyIdentity("Ather Energy")));
 const s=read("public/operator.mjs");assert.doesNotMatch(s,/cf-owner-v1|cf-demo-bookings-v1|admin-stats|api\/telemetry/);
 assert.match(s,/const STATE_KEY=operatorStateKey\(company\)/);assert.match(s,/save\(STATE_KEY,null\);exit\(\)/);
});
test("workspace always uses bright mode, ignores an old dark preference, and keeps every module bright",async()=>{
 const {openOperatorWorkspace}=await import("../public/operator.mjs");
 class N {
  constructor(tag){this.tag=tag;this.tagName=tag;this.children=[];this.attrs={};this.dataset={};this.style={};this.textContent="";this.value="";this.scrollTop=0;this.classList={add:()=>{},remove:()=>{},toggle:()=>{}};}
  append(...x){this.children.push(...x);if(this.tag==="select"&&!this.value&&x[0]?.tag==="option")this.value=x[0].value;}replaceChildren(...x){this.children=x;this.textContent="";}setAttribute(k,v){this.attrs[k]=v;}
  get firstChild(){return this.children[0];}
  scrollIntoView(){this.revealed=true;}focus(){this.focused=true;}
  all(fn){return [...(fn(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(fn)||[])];}
 }
 const original={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch,requestAnimationFrame:globalThis.requestAnimationFrame,ResizeObserver:globalThis.ResizeObserver};
 const root=new N("main"),head=new N("head"),writes=[],own=operatorDirectory("RenEV").stations,other=operatorDirectory("Ather").stations[0];let url="";
 globalThis.document={createElement:t=>new N(t),createElementNS:(_,t)=>new N(t),querySelectorAll:()=>[],head};
 const entries=[null];let index=0,popListener=null;
 const history={get state(){return entries[index];},replaceState(v){entries[index]=v;},pushState(v){entries.splice(++index,Infinity,v);},back(){this.go(-1);},go(n){index=Math.max(0,Math.min(entries.length-1,index+n));popListener?.({state:entries[index]});}};
 const mapCalls=[],invalidations=[],observers=[];let mapCreations=0;
 globalThis.ResizeObserver=class {constructor(fn){this.fn=fn;observers.push(this);}observe(node){this.node=node;}disconnect(){this.disconnected=true;}};
 const map={setView(coords,zoom){mapCalls.push([coords,zoom]);return this;},fitBounds(){return this;},invalidateSize(options){invalidations.push(options);},remove(){}};
 const layer=()=>({layers:[],addTo(){return this;},clearLayers(){this.layers=[];},getLayers(){return this.layers;}});
 const marker=()=>({addTo(target){target.layers?.push(this);return this;},bindTooltip(){return this;},on(){return this;},openTooltip(){this.opened=true;}});
 globalThis.requestAnimationFrame=fn=>fn();
 globalThis.window={L:{map:()=>{mapCreations++;return map;},tileLayer:()=>({addTo(){return this;}}),layerGroup:layer,circle:marker,circleMarker:marker},confirm:()=>true,history,addEventListener:(type,fn)=>{if(type==="popstate")popListener=fn;},removeEventListener:(type,fn)=>{if(type==="popstate"&&popListener===fn)popListener=null;}};globalThis.fetch=async q=>{url=q;return {ok:true,json:async()=>({stations:[...own,other],company:"RenEV",dataAsOf:"2025-10-26"})}};
 let cleanup;
 try{
  cleanup=openOperatorWorkspace(root,{read:()=>({appearance:"dark"}),save:(k,v)=>{writes.push([k,v]);return true;},companyName:"RenEV",exit:()=>{}});
  await new Promise(r=>setImmediate(r));assert.equal(url,"/api/operator-directory?company=RenEV");
  // Reproduce a cold load: the async directory completes while the lazy CSS
  // has not yet given the map any dimensions. Never initialize at zero size.
  assert.equal(mapCreations,0);assert.ok(observers[0].disconnected);
  const homeMap=root.all(n=>n.className==="op-network-map")[0];
  assert.equal(homeMap.style.position,"absolute");assert.equal(homeMap.style.inset,"0");
  const observer=observers.find(o=>o.node===homeMap);
  homeMap.clientWidth=360;homeMap.clientHeight=340;observer.fn();
  assert.equal(mapCreations,1);
  homeMap.clientWidth=720;homeMap.clientHeight=480;observer.fn();
  assert.deepEqual(invalidations.at(-1),{pan:false,debounceMoveend:true});assert.equal(mapCreations,1);
  const count=invalidations.length;observer.fn();assert.equal(invalidations.length,count);
  // A stale observer from the replaced loading screen cannot recreate a map.
  observers[0].node.clientWidth=360;observers[0].node.clientHeight=340;observers[0].fn();assert.equal(mapCreations,1);

  assert.ok(root.all(n=>n.textContent==="2 matching directory records").length);
  assert.ok(!root.all(n=>n.textContent.includes("Ather")).length);
  for(const label of ["Active chargers","Projected revenue","Queue wait time","Utilization rate","Charging demand heatmap","Charger status & tariffs"])assert.ok(root.all(n=>n.textContent===label).length,label);
  const kpi=(label)=>root.all(n=>n.className==="op-kpi op-home-kpi"&&n.all(x=>x.textContent===label).length)[0].all(n=>n.tag==="strong")[0].textContent;
  const toggle=root.all(n=>n.attrs["aria-label"]==="Dynamic pricing")[0];assert.ok(toggle.checked);const revenue=kpi("Projected revenue");toggle.checked=false;toggle.onchange();assert.equal(writes.at(-1)[1].homeSettings.dynamicPricing,false);assert.notEqual(kpi("Projected revenue"),revenue);
  const boost=root.all(n=>n.attrs["aria-label"]==="Fast-charge boost")[0];const wait=kpi("Queue wait time");boost.checked=false;boost.onchange();assert.notEqual(kpi("Queue wait time"),wait);
  const balance=root.all(n=>n.attrs["aria-label"]==="Grid load balancing")[0];const load=root.all(n=>n.className==="op-home-capacity")[0].all(n=>n.tag==="strong")[0].textContent;balance.checked=false;balance.onchange();assert.notEqual(root.all(n=>n.className==="op-home-capacity")[0].all(n=>n.tag==="strong")[0].textContent,load);
  const maintenance=root.all(n=>n.attrs["aria-label"]==="Maintenance mode alerts")[0];maintenance.checked=true;maintenance.onchange();assert.ok(root.all(n=>n.textContent.includes("illustrative offline bays flagged")).length);
  const discount=root.all(n=>n.attrs["aria-label"]==="Off-peak discount percent")[0];discount.value="35";discount.oninput();discount.onchange();assert.equal(writes.at(-1)[1].homeSettings.discount,35);
  const kpiSearch=root.all(n=>n.attrs["aria-label"]==="Search KPI station choices")[0],kpiSelect=root.all(n=>n.attrs["aria-label"]==="Filter KPI station scope")[0],directorySearch=root.all(n=>n.attrs["aria-label"]==="Search operator station directory")[0];
  const allKpis=kpi("Active chargers");kpiSearch.value=own[0].name;kpiSearch.oninput();assert.ok(kpiSelect.children.some(n=>n.value===own[0].id));assert.equal(kpi("Active chargers"),allKpis);
  assert.ok(root.all(n=>n.textContent==="2 matching directory records").length);
  kpiSelect.value=own[0].id;kpiSelect.onchange();const oneKpi=kpi("Active chargers");assert.notEqual(oneKpi,allKpis);
  assert.ok(root.all(n=>n.textContent==="2 matching directory records").length);
  directorySearch.value=own[1].name;directorySearch.oninput();assert.equal(kpi("Active chargers"),oneKpi);
  assert.ok(root.all(n=>n.textContent==="1 matching directory records").length);
  root.all(n=>n.textContent==="Locate on map")[0].onclick();assert.ok(root.all(n=>n.className?.includes("op-home-map-card")&&n.revealed).length);assert.deepEqual(mapCalls.at(-1),[[own[1].lat,own[1].lon],13]);
  directorySearch.value="";directorySearch.oninput();kpiSelect.value="";kpiSelect.onchange();assert.equal(kpi("Active chargers"),allKpis);
  assert.equal(root.dataset.appearance,"light");
  assert.equal(root.all(n=>n.attrs["aria-label"]==="Switch to dark mode"||n.attrs["aria-label"]==="Switch to bright mode").length,0);
  assert.equal(writes.at(-1)[0],operatorStateKey(companyIdentity("RenEV")));assert.equal(writes.at(-1)[1].appearance,"light");
  const header=root.all(n=>n.className==="op-topbar")[0];assert.ok(!header.all(n=>n.textContent==="● DEMO MODE"||n.textContent==="Appearance").length);assert.equal(header.all(n=>n.tag==="button").length,1);
  const icon=root.all(n=>n.attrs["aria-label"]==="Open operator profile and features")[0];assert.ok(icon);assert.equal(root.all(n=>n.className==="op-feature-card").length,0);icon.onclick();
  for(let i=0;i<20&&!root.all(n=>n.className==="op-feature-card").length;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(root.all(n=>n.className==="op-feature-card").length,4);
  assert.ok(root.all(n=>n.textContent==="Bookings").length);
  const overlay=root.all(n=>n.id==="op-overlay")[0];assert.equal(overlay.hidden,false);assert.equal(root.dataset.appearance,"light");assert.equal(writes.at(-1)[1].appearance,"light");
  // Exercise actual launcher card callbacks and async module imports, rather
  // than only unit-rendering each individual module in isolation.
  async function waitFor(predicate){for(let i=0;i<30&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate());}
  for(const [name,marker] of [["Bookings","Daily charging slots"],["Monthly statistics","Energy consumption trend"],["Facilities control & management","Illustrative data"],["Demand & requests","Illustrative demand"]]){
    const card=root.all(n=>n.className==="op-feature-card"&&n.all(x=>x.textContent===name).length)[0];assert.ok(card,name);overlay.scrollTop=350;card.onclick();
    await waitFor(()=>root.all(n=>n.textContent.includes(marker)).length>0);
    assert.equal(root.all(n=>n.textContent.includes("unable to load")).length,0,name);assert.equal(root.dataset.appearance,"light",name);
    assert.equal(root.all(n=>n.textContent.includes("Ather")).length,0,name);
    assert.ok(root.all(n=>n.textContent==="← Back").length);
    history.back();
    await waitFor(()=>root.all(n=>n.className==="op-feature-card").length===4);assert.equal(overlay.scrollTop,350);assert.equal(root.dataset.appearance,"light");
  }
  history.back();assert.equal(overlay.hidden,true);assert.equal(root.dataset.appearance,"light");assert.ok(root.all(n=>n.textContent==="2 matching directory records").length);
 }finally{cleanup?.();assert.ok(observers[0].disconnected);assert.ok(observers[1].disconnected);Object.assign(globalThis,original);}
});

test("fictional hubs are explicitly flagged and never masquerade as public directory records",()=>{
 const samples=createOperatorDemoStations("New Example EV");
 assert.equal(samples.length,3);assert.ok(samples.every(s=>s.demo===true&&s.operator==="New Example EV"&&!s.sourceUrl&&s.address.includes("Fictional")));
 assert.equal(operatorDirectory("New Example EV").stations.length,0);
});

test("network home metrics are derived from fictional company booking data and settings are bounded",()=>{
 const stations=createOperatorDemoStations("Example EV");const m=operatorHomeMetrics(stations,{},Date.UTC(2026,11,31));
 assert.ok(m.total>0&&m.online<=m.total&&m.queue>0&&m.revenue>0&&m.wait>0&&m.utilization<=100);
 assert.deepEqual(operatorHomeMetrics([]),{total:0,online:0,revenue:0,queue:0,wait:0,utilization:0,grid:0});
 assert.equal(operatorHomeSettings({discount:99}).discount,50);assert.equal(operatorHomeSettings({discount:-7}).discount,10);assert.equal(operatorHomeSettings({dynamicPricing:false}).dynamicPricing,false);
});

test("scenario assumptions affect projections but never mutate sample booking baselines",()=>{
 const base={total:12,online:10,revenue:10000,queue:6,wait:10,utilization:50,grid:60};
 const initial=operatorScenarioMetrics(base,{dynamicPricing:false,fastChargeBoost:false,gridLoadBalancing:false,maintenanceAlerts:false,discount:25});
 assert.deepEqual(initial,{...base,maintenance:0});
 const changed=operatorScenarioMetrics(base,{dynamicPricing:true,fastChargeBoost:true,gridLoadBalancing:true,maintenanceAlerts:true,discount:25});
 assert.equal(changed.revenue,10125);assert.equal(changed.wait,8);assert.equal(changed.grid,56);assert.equal(changed.maintenance,2);assert.equal(changed.online,10);assert.equal(changed.utilization,50);assert.equal(base.revenue,10000);
 assert.equal(operatorScenarioMetrics(base,{dynamicPricing:true,discount:50}).revenue,9450);
 assert.equal(operatorScenarioMetrics(operatorHomeMetrics([]),{}).revenue,0);
});