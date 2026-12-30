import {test} from "node:test";
import assert from "node:assert/strict";
import {exampleChargingActivity,chargingActivity} from "../public/profile.mjs";
const now=Date.parse("2026-12-27T14:00:00Z");
test("example sample is deterministic and its 6 monthly bars reconcile with all totals",()=>{
 const a=exampleChargingActivity(now,"car");
 assert.deepEqual(a,exampleChargingActivity(now,"car"));
 assert.equal(a.months.length,6);
 assert.equal(a.sample,true);
 assert.equal(a.amount,a.months.reduce((sum,m)=>sum+m.amount,0));
 assert.equal(a.count,a.months.reduce((sum,m)=>sum+m.count,0));
 assert.equal(a.energy,a.months.reduce((sum,m)=>sum+m.energy,0));
 assert.equal(a.months.at(-1).key,"2026-12");
 assert.ok(exampleChargingActivity(now,"bike").energy<a.energy);
});
test("first settled local receipt replaces example totals and monthly bars; reservations never fabricate payment",()=>{
 const reserved={status:"reserved",tariff:18};
 assert.equal(chargingActivity([reserved],now).sample,true);
 const paid={receipt:{demo:true,paidAt:now,total:240,energyKwh:16}};
 const x=chargingActivity([paid,reserved],now);
 assert.equal(x.sample,false);
 assert.equal(x.amount,240);assert.equal(x.count,1);assert.equal(x.energy,16);
 assert.equal(x.months.at(-1).amount,240);assert.equal(x.months.reduce((sum,m)=>sum+m.amount,0),240);
});

test("gold subscription badge opens a preview, links to an eligible charging-plan calculator, and never writes an entitlement",async()=>{
 const {createSubscriptionPreview}=await import("../public/profile.mjs");
 const before=globalThis.document;
 class FakeElement {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.hidden=false;}
  append(...children){this.children.push(...children);}
  setAttribute(key,value){this.attrs[key]=value;}
  focus(){this.focused=true;}
 }
 globalThis.document={createElement:tag=>new FakeElement(tag),createElementNS:(_,tag)=>new FakeElement(tag)};
 try{
  const actions=[];
  const ctx={showFeature:feature=>actions.push(feature),save:()=>{throw Error("Subscription preview must not save anything.");}};
  const {badge,preview}=createSubscriptionPreview(ctx,{type:"car"});
  assert.equal(badge.attrs["aria-expanded"],"false");assert.equal(preview.hidden,true);
  badge.onclick();assert.equal(preview.hidden,false);assert.equal(badge.attrs["aria-expanded"],"true");
  assert.match(preview.children[1].textContent,/No paid membership/);
  const [plan,close]=preview.children[2].children;plan.onclick();assert.deepEqual(actions,["charging-plan"]);
  close.onclick();assert.equal(preview.hidden,true);assert.equal(badge.focused,true);
  const bus=createSubscriptionPreview(ctx,{type:"bus"}).preview;
  assert.equal(bus.children[2].children.length,1);assert.equal(bus.children[2].children[0].textContent,"Close preview");
 }finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
});
