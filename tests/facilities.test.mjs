import test from "node:test";
import assert from "node:assert/strict";
import {FACILITY_HUB,FACILITY_KEY,FACILITY_OPTIONS,makeFacilityVisit,demoFacilityTimes,cancelFacilityVisit} from "../public/facility-showcase.mjs";
import {renderBookings} from "../public/journey.mjs";
const now=Date.parse("2026-12-27T11:00:00+05:30");
test("only Voltran hub demo and four unique categories",()=>{
 assert.equal(FACILITY_HUB.id,"operator-voltran-rajanagaram");
 assert.deepEqual(FACILITY_OPTIONS.map(o=>o.id),["restaurant","hotel","market","lounge"]);
 assert.match(FACILITY_OPTIONS[1].tag,/not verified/i);assert.match(FACILITY_OPTIONS[2].tag,/not verified/i);
});
test("demo reservation stores exact IST time and no real payment",()=>{
 const visit=makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2},now,"demo");
 assert.equal(visit.at,Date.parse("2026-12-27T13:00:00+05:30"));assert.equal(visit.total,498);assert.equal(visit.guests,2);assert.equal(visit.demo,true);assert.equal(visit.stationId,FACILITY_HUB.id);
 assert.equal(makeFacilityVisit({facilityId:"hotel",date:"2026-12-28",time:"13:00",quantity:3},now,"demo").total,2998);
 assert.equal(makeFacilityVisit({facilityId:"lounge",date:"2026-12-28",time:"13:00",quantity:1},now,"demo").total,0);
});
test("past and out-of-range dates, invalid quantities and invented amenities rejected",()=>{
 assert.deepEqual(demoFacilityTimes("2026-12-26",now),[]);assert.deepEqual(demoFacilityTimes("2027-01-11",now),[]);
 assert.ok(!demoFacilityTimes("2026-12-27",now).includes("07:00"));
 for(const options of [{facilityId:"unknown"},{quantity:9},{date:"2026-12-26"},{date:"2027-01-11"},{time:"07:00"},{quantity:1.5}]){
  assert.throws(()=>makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2,...options},now,"demo"));
 }
});

test("local facility cancellation persists status, preserves unrelated requests and accepts legacy records",()=>{
 const first=makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2},now,"demo1");
 delete first.status;
 const second=makeFacilityVisit({facilityId:"hotel",date:"2026-12-28",time:"13:00",quantity:1},now,"demo2");
 const records=[first,second];
 const next=cancelFacilityVisit(records,first.id,now+1000);
 assert.equal(next[0].status,"cancelled");assert.equal(next[0].cancelledAt,now+1000);assert.equal(next[0].total,498);
 assert.equal(next[1],second);assert.equal(next[1].status,"requested");assert.equal(first.status,undefined);
 assert.throws(()=>cancelFacilityVisit(next,first.id),/no longer active/);
 assert.throws(()=>cancelFacilityVisit(next,"missing"),/no longer active/);
});

test("Bookings facility request cancellation immediately confirms status and survives reopening; storage errors remain visible",async()=>{
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{},toggle:()=>{}};}
  append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}
  setAttribute(key,value){this.attrs[key]=value;}
  querySelectorAll(selector){const matches=n=>selector.startsWith(".")?(n.className||"").split(" ").includes(selector.slice(1)):n.tag===selector;return this.children.flatMap(n=>[...(matches(n)?[n]:[]),...n.querySelectorAll(selector)]);}
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 }
 const find=(root,t)=>root.textContent===t?root:root.children.map(n=>find(n,t)).find(Boolean);
 const beforeDoc=globalThis.document,beforeWin=globalThis.window;
 globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};globalThis.window={};
 let saved=[makeFacilityVisit({facilityId:"restaurant",date:"2026-12-27",time:"13:00",quantity:2},now,"old")],storageWorks=false,toast="";
 const ctx={getBookings:()=>[],read:(key,fallback)=>key===FACILITY_KEY?saved:fallback,getProfile:()=>({type:"car",brand:"MG"}),save:(key,next)=>{assert.equal(key,FACILITY_KEY);if(!storageWorks)return false;saved=next;return true;},toast:text=>{toast=text;}};
 let cleanup;
 try{
  const root=new Element("div");cleanup=renderBookings(root,ctx);
  assert.ok(find(root,"REQUEST SAVED LOCALLY"));
  await find(root,"Cancel booking").onclick();
  assert.match(toast,/Could not save cancellation/);assert.ok(find(root,"Cancel booking"));assert.equal(saved[0].status,"requested");
  storageWorks=true;await find(root,"Cancel booking").onclick();
  assert.match(toast,/Facility request cancelled on this device/);assert.ok(find(root,"CANCELLED LOCALLY"));assert.ok(find(root,"0 active local request(s) · 1 cancelled"));assert.equal(find(root,"Cancel booking"),undefined);
  assert.equal(root.querySelector(".facility-visit-feedback").attrs.role,"status");
  assert.equal(saved[0].status,"cancelled");
  cleanup();cleanup=renderBookings(root,ctx);assert.ok(find(root,"CANCELLED LOCALLY"));assert.equal(find(root,"Cancel booking"),undefined);
 }finally{cleanup?.();if(beforeDoc===undefined)delete globalThis.document;else globalThis.document=beforeDoc;if(beforeWin===undefined)delete globalThis.window;else globalThis.window=beforeWin;}
});
