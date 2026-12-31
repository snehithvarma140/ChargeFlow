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

test("owner subscription preview has been removed",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../public/profile.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(source,/createSubscriptionPreview|EVFlow Gold|e\.g\. Snehith|98765 43210/);
 assert.match(source,/shortcuts\.append\(wallet\.button\)/);
});
