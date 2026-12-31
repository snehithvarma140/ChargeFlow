import {test} from "node:test";
import assert from "node:assert/strict";
import {calculateChargingPlan,defaultChargingPlan} from "../public/charging-plan.mjs";
import {calculateDriverShift} from "../public/commercial.mjs";
import {preparePartnershipDraft} from "../public/profile.mjs";
test("charging allowance only covers public kWh, includes overage and home/swap costs",()=>{
 const result=calculateChargingPlan({dailyKm:100,days:20,efficiency:10,homeShare:25,swapShare:25,homeTariff:6,publicTariff:15,swapTariff:20,budget:4000,allowance:75,planFee:750});
 assert.equal(result.totalEnergy,200);assert.equal(result.publicEnergy,100);assert.equal(result.homeEnergy,50);assert.equal(result.swapEnergy,50);
 assert.equal(result.covered,75);assert.equal(result.overage,25);
 assert.equal(result.baseCost,2800);assert.equal(result.planCost,2425);assert.equal(result.savings,375);assert.equal(result.remainingBudget,1575);assert.equal(result.preferPlan,true);
});
test("plan forecast validates shares and avoids false savings when unused allowance is expensive",()=>{
 const p=defaultChargingPlan("bike");
 assert.throws(()=>calculateChargingPlan({...p,homeShare:80,swapShare:30}),/percentages/);
 assert.throws(()=>calculateChargingPlan({...p,efficiency:0}),/valid values/);
 const result=calculateChargingPlan({...p,homeShare:100,swapShare:0});
 assert.equal(result.covered,0);assert.ok(result.unused>0);assert.equal(result.preferPlan,false);assert.equal(result.baseCost,result.selectedCost);
});
test("driver waiting break overlap and costs use supplied estimates",()=>{
 const v=calculateDriverShift({earnings:1500,km:120,efficiency:12,tariff:15,otherExpenses:100,shiftHours:10,waitMinutes:30,chargeMinutes:40,travelMinutes:10});
 assert.equal(v.energy,10);assert.equal(v.electricity,150);assert.equal(v.net,1250);assert.equal(v.downtimeAfter,20);assert.equal(v.timeSaved,30);
 assert.throws(()=>calculateDriverShift({earnings:0,km:0}),/Check/);
});
test("partnership request is a local draft only",()=>{
 const draft=preparePartnershipDraft({kind:"software",area:" Rajahmundry ",detail:"A charger software integration."},123);
 assert.deepEqual(draft,{kind:"software",area:"Rajahmundry",detail:"A charger software integration.",createdAt:123,demo:true,status:"local-draft"});
 assert.throws(()=>preparePartnershipDraft({kind:"station",area:"",detail:"Need"}));
});

test("commercial map never reports availability from static listings, demos or stale operator status",async()=>{
 const {driverStationAvailability,illustrativePickupZones}=await import("../public/commercial.mjs");
 const now=1000000;
 assert.equal(driverStationAvailability({status:"available"},now).state,"unknown");
 assert.equal(driverStationAvailability({availability:{source:"operator-integration",status:"available",verified:false,checkedAt:now}},now).state,"unknown");
 assert.equal(driverStationAvailability({availability:{source:"operator-integration",status:"available",verified:true,checkedAt:now-360000}},now).state,"unknown");
 assert.equal(driverStationAvailability({availability:{source:"operator-integration",status:"available",verified:true,checkedAt:now-1000}},now).state,"available");
 assert.equal(driverStationAvailability({availability:{source:"operator-integration",status:"busy",verified:true,checkedAt:now}},now).state,"busy");
 const zones=illustrativePickupZones({lat:17,lon:81.8});assert.equal(zones.length,3);assert.ok(zones.every(z=>z.demo===true&&z.name.startsWith("Example zone")));
});
test("optional owner phone and registration normalize common Indian formats without contacting a registry",async()=>{
 const {normalizeOwnerPhone,normalizeVehicleRegistration,vehicleRegistrationKey}=await import("../public/profile.mjs");
 assert.equal(normalizeOwnerPhone(""),"");assert.equal(normalizeOwnerPhone("+91 98765-43210"),"+919876543210");
 assert.throws(()=>normalizeOwnerPhone("1234"),/mobile/);
 assert.equal(normalizeVehicleRegistration("ap 39 ab 1234"),"AP39AB1234");
 assert.equal(normalizeVehicleRegistration("26 bh 1234 ab"),"26BH1234AB");
 assert.throws(()=>normalizeVehicleRegistration("abc123"),/registration/);
 assert.notEqual(vehicleRegistrationKey({type:"car",brand:"MG",model:"ZS"}),vehicleRegistrationKey({type:"car",brand:"MG",model:"Comet"}));
});

test("curated transit anchors are actual sourced locations, limited to the current map vicinity",async()=>{
 const {nearbyTransitPickupPoints}=await import("../public/commercial.mjs");
 const r=nearbyTransitPickupPoints({lat:17.0005,lon:81.804});
 assert.equal(r.length,2);assert.ok(r.every(p=>p.source.startsWith("https://www.openstreetmap.org/node/")));
 const k=nearbyTransitPickupPoints({lat:16.9891,lon:82.2475});
 assert.equal(k.length,2);assert.ok(k.every(p=>p.name.includes("Kakinada")));
 assert.deepEqual(nearbyTransitPickupPoints({lat:12.9716,lon:77.5946}),[]);
});

test("Commercial Drivers keeps map and working charging comparison without the three removed panels",async()=>{
 const {renderCommercialDrivers}=await import("../public/commercial.mjs");
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent="";this.value="";this.style={};this.classList={add(){}};}
  append(...nodes){this.children.push(...nodes);if(this.tag==="select"&&!this.value&&nodes[0]?.tag==="option")this.value=nodes[0].value;}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this.attrs[k]=v;}
  checkValidity(){return this.value!==""&&Number.isFinite(Number(this.value))&&Number(this.value)>=Number(this.min)&&Number(this.value)<=Number(this.max);}
  all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(p)||[])];}
  one(p){return this.all(p)[0];}
 }
 const previousDocument=globalThis.document,previousLeaflet=globalThis.L;
 globalThis.document={createElement:tag=>new Node(tag)};globalThis.L=undefined;
 try{
  const origin={lat:17,lon:81.8},station={name:"Known charging station",lat:17.001,lon:81.8,connectors:[{type:"CCS2"}]};
  const section=new Node("main");let opened,feature,closed=false;
  const clean=renderCommercialDrivers(section,{getProfile:()=>({type:"car"}),getOrigin:()=>origin,getStations:()=>[station],openStation:s=>opened=s,showFeature:id=>feature=id,closeView:()=>closed=true});
  const headings=section.all(n=>n.tag==="h3").map(n=>n.textContent);
  assert.deepEqual(headings,["Pickup & charging map","Find charging during your break"]);
  const text=section.all(()=>true).map(n=>n.textContent).join(" ");
  assert.doesNotMatch(text,/plan your working day|where could you wait|fleet/i);
  const labels=section.all(n=>n.tag==="label");
  assert.ok(labels.some(n=>n.textContent==="Expected waiting break (minutes)"));
  assert.ok(labels.some(n=>n.textContent==="Charging time needed (minutes)"));
  assert.equal(labels.length,5);
  const btn=title=>section.one(n=>n.tag==="button"&&n.textContent===title);
  btn("Compare charging stops").onclick();
  assert.ok(section.one(n=>n.textContent==="Known charging station"));
  btn("Open on map").onclick();assert.equal(opened.name,station.name);
  btn("Open monthly charging plan").onclick();assert.equal(feature,"charging-plan");
  btn("Find stations on map").onclick();assert.equal(closed,true);
  labels.find(n=>n.textContent==="Expected waiting break (minutes)").children[0].value="0";
  btn("Compare charging stops").onclick();
  assert.ok(section.one(n=>n.textContent==="Enter a valid waiting and charging time."));
  clean?.();
 }finally{globalThis.document=previousDocument;globalThis.L=previousLeaflet;}
});
