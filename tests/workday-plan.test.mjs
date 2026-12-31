import {test} from "node:test";
import assert from "node:assert/strict";
import {calculateWorkdayPlan,defaultWorkdayPlan,validateWorkdayInput,rankWorkdayChargeOptions,workdayChargeOptions,deriveGpsArea,compatibleWorkdayListings,renderChargingPlan,CHARGING_PLAN_KEY} from "../public/charging-plan.mjs";
const ready=(type,changes={})=>({...defaultWorkdayPlan(type),homeArea:"Rajahmundry home area",workArea:"Rajamahendravaram",...changes});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, String(a)+" ≠ "+String(b));
test("auto illustrated preview uses 8AM–8PM, full start, 140 km and one break-time recharge without confirmed feasibility",()=>{
 const p=calculateWorkdayPlan(ready("auto"),"auto");
 assert.equal(p.startingBattery,100);assert.equal(p.estimatedKm,140);assert.equal(p.workStart,480);assert.equal(p.workEnd,1200);
 assert.equal(p.chargeCount,1);assert.equal(p.events.find(e=>e.kind==="charge").title,"Recharge during break");
 assert.equal(p.departure,480);assert.equal(p.arrival,1200);assert.equal(p.events.at(-1).end,1200);assert.equal(p.complete,true);assert.equal(p.feasible,false);
 assert.ok(p.issues.some(x=>/not confirmed/.test(x)));approx(p.endBattery,20);
});
test("timeline never creates fictitious energy or negative distance; cumulative distance, energy, reserve and price reconcile",()=>{
 for(const type of ["car","bike","auto"])for(const startingBattery of [0,20,38,68,100])for(const distance of [20,140,500]){
  const p=calculateWorkdayPlan(ready(type,{startingBattery,dailyKm:distance}),type);
  approx(p.events.reduce((sum,e)=>sum+e.km,0),p.travelledKm);
  approx(p.events.reduce((sum,e)=>sum+e.cost,0),p.cost);
  let time=p.departure,charge=startingBattery;
  for(const e of p.events){approx(time,e.start);approx(charge,e.startSoc);assert.ok(e.end>=e.start);assert.ok(e.km>=0);assert.ok(e.endSoc>=0&&e.endSoc<=100);
   approx(e.endSoc,e.startSoc+100*e.energy/p.capacity);if(e.km>0){assert.ok(e.endSoc>=20-1e-7);approx(e.energy,-e.km*p.consumption);}time=e.end;charge=e.endSoc;}
  approx(time,p.arrival);approx(charge,p.endBattery);assert.equal(p.chargeCount,p.events.filter(e=>e.kind==="charge").length);
  if(p.chargeCount||startingBattery<20)assert.equal(p.feasible,false);
 }
});
test("short break, return reserve, starting charge and daily budget never falsely claim feasible",()=>{
 const short=calculateWorkdayPlan(ready("auto",{startingBattery:30,budget:1,minReturn:95,breaks:[{label:"Lunch",start:"12:00",end:"12:10"}]}),"auto");
 assert.equal(short.feasible,false);assert.ok(short.issues.some(s=>/budget/.test(s)));assert.ok(short.issues.some(s=>/reserve/.test(s)));assert.ok(short.issues.some(s=>/break/.test(s)));
 const empty=calculateWorkdayPlan(ready("bike",{startingBattery:0,dailyKm:15}),"bike");
 assert.equal(empty.feasible,false);assert.ok(empty.issues.some(x=>/before departing/.test(x)));assert.equal(empty.events[0].kind,"charge");
 const simple=calculateWorkdayPlan(ready("car",{dailyKm:10,startingBattery:90,minReturn:50,budget:0}),"car");
 assert.equal(simple.chargeCount,0);assert.equal(simple.cost,0);assert.equal(simple.feasible,true);assert.ok(simple.endBattery>=50);
});
test("charging preferences rank distinct sample pricing/power, fit priorities and taper conservatively",()=>{
 const opts=workdayChargeOptions("car",5,10);
 assert.equal(rankWorkdayChargeOptions(opts,"cheapest")[0].id,"economy");
 assert.equal(rankWorkdayChargeOptions(opts,"fastest")[0].id,"rapid");
 assert.equal(rankWorkdayChargeOptions(opts,"cheapest",45)[0].id,"rapid");
 assert.ok(rankWorkdayChargeOptions(opts,"balanced").length===3);
 const early=workdayChargeOptions("car",2,10)[0],late=workdayChargeOptions("car",2,33)[0];assert.ok(late.minutes>early.minutes);
});
test("on-duty breaks, overnight hours and named locations are validated without coordinates",()=>{
 assert.throws(()=>validateWorkdayInput(ready("auto",{homeArea:""}),"auto"),/home area/);
 assert.throws(()=>validateWorkdayInput(ready("auto",{workArea:""}),"auto"),/city or region/);
 assert.throws(()=>validateWorkdayInput(ready("auto",{startType:"gps",gpsConfirmed:false}),"auto"),/GPS/);
 assert.throws(()=>validateWorkdayInput(ready("auto",{returnType:"other",returnArea:""}),"auto"),/return area/);
 assert.throws(()=>validateWorkdayInput(ready("auto",{breaks:[{start:"11:00",end:"12:30"},{start:"12:00",end:"13:00"}]}),"auto"),/overlap/);
 const overnight=validateWorkdayInput(ready("auto",{workStart:"20:00",workEnd:"05:00",breaks:[{label:"Rest",start:"00:30",end:"01:00"}]}),"auto");
 assert.equal(overnight.end,1740);assert.equal(overnight.breaks[0].start,1470);
 assert.throws(()=>validateWorkdayInput(ready("auto",{breaks:[{start:"08:05",end:"08:35"}]}),"auto"),/commutes/);
 assert.throws(()=>validateWorkdayInput(ready("auto",{breaks:[{start:"08:30",end:"19:10"}]}),"auto"),/working time/);
 const brief=calculateWorkdayPlan(ready("car",{workStart:"10:00",workEnd:"11:00",startingBattery:90,dailyKm:10,breaks:[]}),"car");
 assert.equal(brief.departure,600);assert.equal(brief.arrival,660);assert.ok(brief.commuteMinutes<30);
});
test("GPS label is local approximate only, and verified directory compatibility requires the matching area",()=>{
 assert.equal(deriveGpsArea({latitude:17.0005,longitude:81.804},null),"Near Rajamahendravaram · approximate GPS");
 assert.equal(deriveGpsArea({latitude:17.01,longitude:81.81},{lat:17.009,lon:81.81,area:"Downtown"}),"Near Downtown · approximate GPS");
 assert.equal(deriveGpsArea({latitude:0,longitude:0},null),"Current GPS area · no nearby city label");
 const origin={lat:17,lon:81.8,name:"Rajamahendravaram"},profile={type:"car",brand:"MG",model:"ZS EV"};
 const station={name:"Source listed",lat:17,lon:81.8,distanceKm:2,locationQuality:"published_coordinates",sourceUrl:"https://beeindia.gov.in/example",connectors:[{type:"CCS2"}],status:"unknown"};
 assert.equal(compatibleWorkdayListings([station],origin,"Rajahmundry",profile).length,1);
 assert.deepEqual(compatibleWorkdayListings([station],origin,"Kakinada",profile),[]);
 assert.deepEqual(compatibleWorkdayListings([station],origin,"Rajahmundry",{type:"bike"}),[]);
 assert.deepEqual(compatibleWorkdayListings([{...station,sourceUrl:""}],origin,"Rajahmundry",profile),[]);
});
test("daily plan entry renders initial timeline before form, saves named area and never requests GPS until explicitly chosen",()=>{
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.textContent="";this.style={};this.attrs={};}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,v){this["on"+k]=v;}
  set value(value){this._value=String(value);}get value(){return this._value??"";}
  all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(c=>c.all(p))];}one(p){return this.all(p)[0];}
 }
 const doc=globalThis.document,navigatorDescriptor=Object.getOwnPropertyDescriptor(globalThis,"navigator");let gpsCalls=0;
 globalThis.document={createElement:tag=>new E(tag)};
 Object.defineProperty(globalThis,"navigator",{configurable:true,value:{geolocation:{getCurrentPosition(ok){gpsCalls++;ok({coords:{latitude:17.0005,longitude:81.804}});}}}});
 try{
  const storage={},profile={type:"auto",brand:"Sample",model:"Test"};
  storage["cf-battery-level-v1"]={"auto:Sample:Test":72};
  const ctx={getProfile:()=>profile,getOrigin:()=>({lat:17,lon:81.8,name:"Rajamahendravaram"}),read:(k,f)=>storage[k]??f,save:(k,v)=>{storage[k]=v;return true;}};
  const root=new E("div");renderChargingPlan(root,ctx);
  const preview=root.one(n=>n.className==="evflow-card evwd-preview"),form=root.one(n=>n.className==="evwd-form"),button=root.one(n=>n.tag==="button"&&n.textContent==="Use current GPS");
  assert.ok(preview.one(n=>n.textContent==="My Workday Plan"));assert.equal(gpsCalls,0);
  let scrolled=false;root.one(n=>String(n.className).includes("evwd-settings")).scrollIntoView=()=>{scrolled=true;};
  preview.one(n=>n.textContent==="Edit workday details ↓").onclick();assert.equal(scrolled,true);
  assert.equal(form.one(n=>n.textContent==="Starting battery (%)").children[0].value,"72");
  const start=form.one(n=>n.textContent==="Starting location (required)").children[0];start.value="gps";start.onchange();button.onclick();assert.equal(gpsCalls,1);
  form.onsubmit({preventDefault(){}});
  const saved=storage[CHARGING_PLAN_KEY].workdays["auto:Sample:Test"];
  assert.equal(saved.startType,"gps");assert.equal(saved.workArea,"Rajamahendravaram");assert.equal(saved.gpsConfirmed,undefined);assert.equal(saved.gpsLabel,undefined);
  assert.ok(!JSON.stringify(saved).includes("17.0005"));assert.ok(preview.one(n=>n.textContent.includes("Near Rajamahendravaram")));
 }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc;if(navigatorDescriptor)Object.defineProperty(globalThis,"navigator",navigatorDescriptor);else delete globalThis.navigator;}
});
