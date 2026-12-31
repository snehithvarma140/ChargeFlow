import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bookingState,createSession,demoPay,sessionConsumption,stopDemoSession} from "../public/flow-tools.mjs";
test("demo checkout advances only after the simulation ends and receipt matches sample bill",()=>{
 const now=Date.now(),b={id:"test-booking",from:now,to:now+1800000,tariff:18,demo:true};
 const session=createSession(b,12,1,now);
 assert.equal(bookingState(session,now+59_000),"charging");
 assert.throws(()=>demoPay(session,now+59_999),/completes/);
 assert.equal(bookingState(session,now+60_000),"completed");
 const paid=demoPay(session,now+60_000);
 assert.equal(bookingState(paid,now+60_000),"paid");
 assert.equal(paid.receipt.total,216);
 assert.equal(paid.receipt.energyKwh,12);
 assert.equal(paid.receipt.demo,true);
});
test("checkout shows the four demo stages, timer, sample invoice and receipt without redundant trip link",()=>{
 const js=readFileSync(new URL("../public/journey.mjs",import.meta.url),"utf8");
 const booking=js.slice(js.indexOf("export function renderBookings"),js.indexOf("export function renderFacilities"));
 assert.match(js,/Slot confirmed","Charging","Payment","Receipt"/);
 assert.match(booking,/evflow-live-countdown/);
 assert.match(booking,/evflow-charge-percent/);
 assert.match(booking,/Demo payment receipt/);
 assert.match(booking,/No actual money moves/);
 assert.doesNotMatch(booking,/action\("Plan a trip"/);
});


test("early stop freezes the meter and bills only delivered energy, even after original completion time",()=>{
 const now=Date.now(),b=createSession({id:"early",from:now,to:now+1800000,tariff:18,demo:true},12,1,now);
 assert.deepEqual(sessionConsumption(b,now+30000),{energyKwh:6,total:108});
 const stopped=stopDemoSession(b,now+30000);
 assert.equal(stopped.session.stoppedEarly,true);
 assert.equal(stopped.session.notified,true);
 assert.equal(stopped.session.plannedEnergyKwh,12);
 assert.equal(stopped.session.plannedTotal,216);
 assert.equal(bookingState(stopped,now+30000),"completed");
 assert.deepEqual(sessionConsumption(stopped,now+100000),{energyKwh:6,total:108});
 assert.throws(()=>stopDemoSession(stopped,now+20000),/no longer charging/);
 assert.throws(()=>stopDemoSession(b,now+60000),/no longer charging/);
 const paid=demoPay(stopped,now+120000);
 assert.equal(paid.receipt.total,108);
 assert.equal(paid.receipt.energyKwh,6);
 assert.equal(paid.receipt.elapsedMs,30000);
 assert.equal(paid.receipt.stoppedEarly,true);
 assert.throws(()=>stopDemoSession(paid,now+30001),/no longer charging/);
});
test("an immediate stop produces a zero-cost receipt without a wallet debit",()=>{
 const now=Date.now(),b=createSession({id:"zero",from:now,to:now+1800000,tariff:18,demo:true},12,1,now);
 const stopped=stopDemoSession(b,now);
 const paid=demoPay(stopped,now);
 assert.equal(paid.receipt.energyKwh,0);
 assert.equal(paid.receipt.total,0);
 assert.equal(paid.receipt.method,"no-charge");
 assert.equal(bookingState(paid),"paid");
});
test("meter uses consistent precision, clamps returned time and preserves full-session bill",()=>{
 const now=Date.now(),b=createSession({id:"precise",from:now,to:now+1800000,tariff:15.67,demo:true},12,1,now);
 const usage=sessionConsumption(b,now+12345);
 assert.equal(usage.energyKwh,2.469);
 assert.equal(usage.total,38.69);
 assert.deepEqual(sessionConsumption(stopDemoSession(b,now+12345),now+60000),usage);
 assert.deepEqual(sessionConsumption(b,now-1000),{energyKwh:0,total:0});
 assert.equal(demoPay(b,now+60000).receipt.total,188.04);
});

test("Bookings interaction stops mid-charge, shows partial bill, pays and restores receipt",async()=>{
 const {renderBookings}=await import("../public/journey.mjs");
 const {chargingReceipts}=await import("../public/profile.mjs");
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{},toggle:()=>{}};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this.attrs[name]=value;}
  querySelectorAll(selector){
   const match=n=>selector==="progress[data-booking]"?n.tag==="progress"&&n.dataset.booking:selector.startsWith(".")?(n.className||"").split(" ").includes(selector.slice(1)):n.tag===selector;
   return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(selector)]);
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 }
 function find(root,text){return root.textContent===text?root:root.children.map(n=>find(n,text)).find(Boolean);}
 const beforeDoc=globalThis.document,beforeWindow=globalThis.window,beforeNow=Date.now;
 const start=Date.now();let now=start+30000;
 let bookings=[createSession({id:"ui",stationName:"Demo station",from:start,to:start+1800000,tariff:18,demo:true},12,1,start)];
 globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};globalThis.window={};Date.now=()=>now;
 const ctx={getBookings:()=>bookings,read:(key,fallback)=>key==="cf-demo-bookings-v1"?bookings:fallback,getProfile:()=>({type:"car",brand:"MG"}),changeBooking:(_,next)=>{bookings=[next];return true;},toast:()=>{}};
 let cleanup;try{
  const root=new Element("div");cleanup=renderBookings(root,ctx);
  assert.equal(root.querySelector(".evflow-charge-accrued").textContent,"₹108");
  assert.ok(find(root,"6.000 / 12 kWh · simulated"));
  await find(root,"Stop charging & review payment").onclick();
  assert.ok(find(root,"■ STOPPED EARLY"));assert.ok(find(root,"6 kWh"));assert.ok(find(root,"₹108"));
  assert.equal(bookings[0].session.estimatedTotal,108);assert.equal(bookings[0].session.endAt,now);
  now=start+120000;
  await find(root,"Pay sample amount").onclick();
  assert.ok(find(root,"Demo payment receipt"));assert.ok(find(root,"Stopped early"));assert.equal(bookings[0].receipt.total,108);
  cleanup();cleanup=renderBookings(root,ctx);
  assert.ok(find(root,"Stopped early"));assert.equal(chargingReceipts(bookings,now)[0].receipt.energyKwh,6);
 }finally{cleanup?.();Date.now=beforeNow;if(beforeDoc===undefined)delete globalThis.document;else globalThis.document=beforeDoc;if(beforeWindow===undefined)delete globalThis.window;else globalThis.window=beforeWindow;}
});
