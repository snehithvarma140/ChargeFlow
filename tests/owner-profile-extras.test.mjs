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
