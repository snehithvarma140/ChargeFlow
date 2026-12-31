import test from 'node:test';
import assert from 'node:assert/strict';
import {validateOperatorOffer,validateOperatorPlan,calculatePlanUsage,validateOperatorFacility,facilityCapacityAt,validateFacilityRequest,renderOperatorBusiness,seedOperatorBusiness} from '../public/operator-business.mjs';
const stations=[{id:'1',name:'Listed station'}];
const offer={name:'Night discount',stationId:'1',discount:10,vehicle:'auto',start:'22:00',end:'06:00'};
test('offer drafts permit overnight but not unknown stations or invalid percentage',()=>{
 assert.equal(validateOperatorOffer(offer,stations).discount,10);
 for(const patch of [{stationId:'2'},{discount:0},{discount:101},{start:'29:00'},{start:'06:00'}])assert.throws(()=>validateOperatorOffer({...offer,...patch},stations));
});
test('flexible energy plan includes exact overage and does not imply actual entitlement',()=>{
 const plan=validateOperatorPlan({name:'Auto plan',stationId:'1',vehicle:'auto',allowance:100,fee:1200,overage:16},stations);
 assert.deepEqual(calculatePlanUsage(plan,125),{covered:100,remaining:0,extra:25,estimatedTotal:1600});
 assert.deepEqual(calculatePlanUsage(plan,40),{covered:40,remaining:60,extra:0,estimatedTotal:1200});
 assert.equal(plan.active,false);
 assert.throws(()=>calculatePlanUsage(plan,-1));
 assert.throws(()=>validateOperatorPlan({...plan,allowance:0},stations));
});
test('facility reservations enforce daily capacity and ignore cancelled entries',()=>{
 const facility={...validateOperatorFacility({name:'Demo café',stationId:'1',kind:'Restaurant / café',capacity:4,rate:30,open:true},stations),id:'fac1'};
 const requests=[{facilityId:'fac1',date:'2026-12-31',quantity:2,status:'reserved-demo'},{facilityId:'fac1',date:'2026-12-31',quantity:2,status:'cancelled-demo'}];
 assert.equal(facilityCapacityAt(facility,requests,'2026-12-31'),2);
 assert.equal(facilityCapacityAt(facility,requests,'2027-01-01'),4);
 assert.deepEqual(validateFacilityRequest({quantity:'2',date:'2026-12-31'},facility,requests),{facilityId:'fac1',date:'2026-12-31',quantity:2,status:'reserved-demo'});
 assert.throws(()=>validateFacilityRequest({quantity:3,date:'2026-12-31'},facility,requests));
 assert.throws(()=>validateFacilityRequest({quantity:1,date:'2026-12-31'},{...facility,open:false},requests));
 assert.throws(()=>validateOperatorFacility({...facility,capacity:1.5},stations));
});
test('render entry points provide clear demo banner and create forms without mutating state',()=>{
 class Elem{constructor(tag){this.tagName=tag;this.children=[];this.textContent='';}append(...els){this.children.push(...els);}setAttribute(){} replaceChildren(...els){this.children=els;}}
 const prior=globalThis.document;globalThis.document={createElement:tag=>new Elem(tag)};
 try{
   let writes=0;
   const ctx={stations,provider:'Demo',state:{},update:()=>writes++};
   for(const id of ['offers','subscriptions','facilities']){
     const root=new Elem('root');
     renderOperatorBusiness(root,ctx,id);
     const flatten=n=>[n,...n.children.flatMap(flatten)];
     const nodes=flatten(root);
     assert.ok(nodes.some(n=>n.textContent.includes(id==='offers'?'LOCAL DEMO':'Illustrative data')));
     assert.ok(nodes.some(n=>n.tagName==='form'));
   }
   assert.equal(writes,0);
 }finally{globalThis.document=prior;}
});

test('fictional samples are populated without a provider directory, and booking capacity is consistent',()=>{
 const ctx={provider:'Example operator',stations:[],demoStations:[{id:'demo-1',name:'Sample charging hub',demo:true}],state:{}};
 const seeds=seedOperatorBusiness(ctx);
 assert.equal(seeds.operatorSubscriptionDrafts.length,4);
 assert.equal(seeds.operatorFacilityDrafts.length,4);
 assert.equal(seeds.operatorFacilityRequests.length,9);
 assert.ok(seeds.operatorSubscriptionDrafts.every(r=>r.sample&&r.stationId==='demo-1'));
 const rooms=seeds.operatorFacilityDrafts.find(r=>r.kind==='Hotel / rooms');
 const date=seeds.operatorFacilityRequests.find(r=>r.facilityId===rooms.id).date;
 assert.equal(facilityCapacityAt(rooms,seeds.operatorFacilityRequests,date),7);
 assert.equal(seedOperatorBusiness({...ctx,state:{operatorFacilityDrafts:[]}}).operatorFacilityRequests.length,0);
 assert.deepEqual(seedOperatorBusiness({...ctx,demoStations:[]}),{});
});
test('sample render shows image, example occupancy and reservation arrival',()=>{
 class Elem{constructor(tag){this.tagName=tag;this.children=[];this.textContent='';}append(...els){this.children.push(...els);}setAttribute(){} replaceChildren(...els){this.children=els;}}
 const prior=globalThis.document;globalThis.document={createElement:tag=>new Elem(tag)};
 try {
  const ctx={provider:'Sample',stations:[],demoStations:[{id:'demo-1',name:'Sample charging hub',demo:true}],state:{},update(patch){Object.assign(this.state,patch);}};
  const root=new Elem('root');renderOperatorBusiness(root,ctx,'facilities');
  const flatten=n=>[n,...n.children.flatMap(flatten)],nodes=flatten(root);
  assert.equal(nodes.filter(n=>n.tagName==='img').length,4);
  assert.ok(nodes.some(n=>n.textContent==='Today · 5 booked / 7 available rooms'));
  assert.ok(nodes.some(n=>n.textContent.includes('Booking 101')));
  const cancel=nodes.find(n=>n.textContent==='Cancel reservation');cancel.onclick();
  assert.equal(ctx.state.operatorFacilityRequests.find(r=>r.id==='sample-booking-101').status,'cancelled-demo');
  assert.equal(ctx.state.operatorFacilityRequests.length,9);
  const nextRoot=new Elem('root');renderOperatorBusiness(nextRoot,ctx,'facilities');
  assert.ok(flatten(nextRoot).some(n=>n.textContent==='Today · 2 booked / 10 available rooms'));
 } finally {globalThis.document=prior;}
});
