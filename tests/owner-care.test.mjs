import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateSOH,validParkingPin,accessoryOptions,repairMatches,makeParkingRecord} from '../public/owner-care.mjs';
test('SOH capacity estimate validates comparable positive capacity values',()=>{
 assert.equal(estimateSOH(50,45),90);
 assert.equal(estimateSOH(50,51),null);
 assert.equal(estimateSOH(0,10),null);
 assert.equal(estimateSOH('50',45),null);
 assert.equal(estimateSOH(50,NaN),null);
});
test('parking GPS validates zero and rejects unknown or out-of-bounds values',()=>{
 assert.equal(validParkingPin(0,0),true);
 assert.equal(validParkingPin(17,81),true);
 assert.equal(validParkingPin(91,81),false);
 assert.equal(validParkingPin(null,81),false);
});
test('repair filters high-voltage requests to model brand service listings',()=>{
 const profile={type:'car',brand:'MG'},places=[{name:'MG service',kind:'service',brand:'MG',vehicleTypes:['car'],distanceKm:3,jobs:['Brand-listed workshop; confirm EV version and repair capability'],address:'Official address'},{name:'Tata service',kind:'service',brand:'Tata',vehicleTypes:['car'],distanceKm:2},{name:'Basic shop',kind:'repair',vehicleTypes:['car'],distanceKm:1}];
 assert.deepEqual(repairMatches(places,profile,'high').map(x=>x.name),['MG service']);
 assert.deepEqual(repairMatches(places,profile,'basic').map(x=>x.name),['Basic shop','MG service']);
});
test('accessory categories adapt to the selected vehicle without asserting fit',()=>{
 assert.ok(accessoryOptions('car').some(x=>x.id==='camera'));
 assert.ok(!accessoryOptions('bike').some(x=>x.id==='mats'));
});

test('parking GPS is optional and coordinates are retained only with explicit consent',()=>{
 const coords={lat:17.034,lon:81.8,accuracy:15,fixAt:9000};
 assert.equal(makeParkingRecord({vehicle:'MG',coords,gpsConsent:false}),null);
 const manual=makeParkingRecord({vehicle:'MG',label:'Mall B2',coords,gpsConsent:false,at:10000});
 assert.equal(manual.locationSource,'manual');assert.equal('lat' in manual,false);assert.equal(manual.at,10000);
 const pinned=makeParkingRecord({vehicle:'MG',coords,gpsConsent:true,at:10000});
 assert.equal(pinned.locationSource,'gps');assert.equal(pinned.label,'Parked vehicle');assert.equal(pinned.accuracy,15);assert.equal(pinned.fixAt,9000);
 assert.equal(makeParkingRecord({vehicle:'MG',coords:{lat:100,lon:81},gpsConsent:true}),null);
});
test('parking photo stores only re-encoded bounded JPEG and the time added',()=>{
 const invalid=makeParkingRecord({label:'A',photo:'data:text/html;base64,dGVzdA==',photoAt:9000});
 assert.equal(invalid.photo,'');assert.equal(invalid.photoAt,null);
 const valid=makeParkingRecord({label:'A',photo:'data:image/jpeg;base64,YQ==',photoAt:9000});
 assert.equal(valid.photoAt,9000);assert.equal(valid.photo,'data:image/jpeg;base64,YQ==');
});

import {renderOwnerCare,REPAIR_ISSUES,demoBattery,partRecommendations} from '../public/owner-care.mjs';
test('battery samples are category-specific; manual level never changes example SOH',()=>{
 const profile={type:'car',brand:'MG',model:'ZS EV'};const d=demoBattery(profile,{});
 assert.deepEqual([d.soh,d.capacity,d.fullCapacity,d.charge,d.range],[94,40,37.6,78,234]);assert.equal(d.manual,false);
 const manual=demoBattery(profile,{'car:MG:ZS EV':25});assert.equal(manual.charge,25);assert.equal(manual.range,75);assert.equal(manual.soh,94);assert.equal(manual.manual,true);
 assert.notEqual(demoBattery({type:'bike'},{}).capacity,d.capacity);assert.notEqual(demoBattery({type:'bus'},{}).capacity,d.capacity);
 assert.ok(partRecommendations('car').some(r=>r.id==='camera'));assert.ok(!partRecommendations('bike').some(r=>r.id==='camera'));
});
test('EV Care uses issue dropdown and merged tabs, keeps workshop results and navigates to spares',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(x=>x.all?.(p)||[])];}one(p){return this.all(p)[0];}}
 const old=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const profile={type:'car',brand:'MG'},places=[{name:'MG service',kind:'service',brand:'MG',vehicleTypes:['car'],distanceKm:3,jobs:['Brand-listed workshop; confirm EV version and repair capability'],address:'Official address'},{name:'Tata service',kind:'service',brand:'Tata',vehicleTypes:['car'],distanceKm:2},{name:'Basic shop',kind:'repair',vehicleTypes:['car'],distanceKm:1,jobs:['Tyres and fitting; confirm puncture repair and vehicle type']},{name:'Not a workshop',kind:'charge',brand:'MG',vehicleTypes:['car'],distanceKm:0}];
  let back,depth=0,layer,opened,destination;const container=new Node('main');
  renderOwnerCare(container,{getProfile:()=>profile,getCare:()=>places,read:(_,d)=>d,save:()=>true,toast(){},registerBack:fn=>back=fn,pushLocalNavigation:()=>depth++,openCareMap:k=>layer=k,openCare:p=>opened=p,showFeature:(...args)=>destination=args});
  const btn=t=>container.one(x=>x.tag==='button'&&x.textContent===t),tab=t=>container.one(x=>x.className==='oc-tab'&&x.children[1]?.textContent===t),dropdown=()=>container.one(x=>x.tag==='select');
  const names=()=>container.all(x=>x.className==='oc-place').map(x=>x.children[1].textContent);
  assert.deepEqual(REPAIR_ISSUES.map(x=>x[0]),['battery','motor','inverter','basic']);
  assert.equal(container.all(x=>x.className==='oc-tab').length,4);
  for(const id of ['battery','motor','inverter']){const d=dropdown();d.value=id;d.onchange();assert.deepEqual(names(),['MG service']);btn('Service map').onclick();assert.equal(layer,'electrical');}
  dropdown().value='basic';dropdown().onchange();assert.deepEqual(names(),['MG service','Basic shop']);assert.ok(container.one(x=>x.textContent==='Manufacturer-listed service centres'));assert.ok(container.one(x=>x.textContent==='General repair shops'));assert.ok(container.one(x=>x.textContent==='Tyres and fitting; confirm puncture repair and vehicle type'));btn('Service map').onclick();assert.equal(layer,'basic');container.all(x=>x.tag==='button'&&x.textContent==='View / appointment')[1].onclick();assert.equal(opened.name,'Basic shop');
  const offers=container.all(x=>x.className==='oc-service-offer');assert.equal(offers.length,4);assert.ok(offers.every(o=>o.one(n=>n.tag==='img'&&n.src.startsWith('/assets/marketplace/'))));offers[1].onclick();assert.equal(dropdown().value,'motor');assert.deepEqual(names(),['MG service']);assert.equal(container.all(x=>x.className==='oc-service-offer')[1].attrs['aria-pressed'],'true');assert.ok(container.one(x=>x.textContent==='Motor noise and drivetrain fault assessment'));assert.ok(!container.one(x=>x.textContent==='General repair shops'));dropdown().value='basic';dropdown().onchange();
  tab('Battery').onclick();assert.equal(depth,1);assert.ok(container.one(x=>x.textContent==='Battery Health'));assert.ok(container.one(x=>x.textContent==='94%'));assert.ok(container.one(x=>x.textContent==='234 km'));assert.ok(container.one(x=>x.textContent==='Battery buy-back'));assert.ok(container.one(x=>x.textContent==='Record an existing battery test'));assert.ok(!container.one(x=>x.src==='/assets/evflow-xray.webp'));
  tab('Parts & accessories').onclick();assert.equal(depth,2);assert.ok(container.one(x=>x.className==='oc-part-art'));assert.ok(!container.one(x=>x.textContent==='Compatibility, warranty & installation request'));
  const carReference=container.one(x=>x.src==='/assets/parts-references/evflow-xray-reference.webp');assert.ok(carReference);assert.match(carReference.alt,/car cutaway.*battery.*motor.*inverter.*cooling/i);assert.doesNotMatch(carReference.alt,/parking|service|predictive/i);assert.ok(container.one(x=>x.textContent==='REFERENCE ILLUSTRATION'));
  const first=container.one(x=>x.className==='oc-part-art').children[0].src;dropdown().value='tyres';dropdown().onchange();assert.notEqual(container.one(x=>x.className==='oc-part-art').children[0].src,first);assert.match(container.one(x=>x.className==='oc-part-art').children[0].src,/part-tyres/);
  assert.ok(!dropdown().children.some(o=>o.textContent.includes('Smart BLK 48/60/72V 32A')));assert.ok(!dropdown().children.some(o=>o.textContent.includes('CY Gold 48V 1500W')));assert.ok(accessoryOptions('auto').some(x=>x.id==='cy-gold-1250'));assert.ok(accessoryOptions('bike').some(x=>x.name.includes('Smart BLK')));btn('Explore spare parts').onclick();assert.deepEqual(destination,['explore',{tab:'buy',buyKind:'parts',vehicle:'car'}]);
  btn('Shop spares & accessories').onclick();assert.deepEqual(destination,['explore',{tab:'buy',buyKind:'parts',vehicle:'car'}]);
  tab('Find My EV').onclick();assert.ok(!container.one(x=>x.textContent==='Vehicle safety & alerts'));assert.ok(!container.one(x=>x.textContent==='Live location'));assert.ok(!container.one(x=>x.textContent==='Around your EV'));assert.ok(btn('Mark parked & leave'));
  assert.equal(back(),true);assert.ok(container.one(x=>x.textContent==='Recommended for MG'));assert.equal(back(),true);assert.ok(container.one(x=>x.textContent==='Battery Health'));assert.equal(back(),true);assert.equal(dropdown().value,'basic');assert.equal(back(),false);
 }finally{globalThis.document=old;}
});

test('service offerings remain visible without any nearby listings and map/appointments are actionable',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(x=>x.all?.(p)||[])];}one(p){return this.all(p)[0];}}
 const old=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{const container=new Node('main');let map,appointments=false;renderOwnerCare(container,{getProfile:()=>({type:'bike',brand:'Ather'}),getCare:()=>[],read:(_,d)=>d,save:()=>true,toast(){},openCareMap:k=>map=k});container.one(x=>x.className?.includes('evf-appointment-history')).scrollIntoView=()=>{appointments=true;};
 assert.ok(container.one(x=>x.textContent==='Appointment history'));assert.equal(container.all(x=>x.className==='oc-service-offer').length,4);assert.ok(container.one(x=>x.src==='/assets/marketplace/part-bikebattery.webp'));assert.ok(container.one(x=>x.textContent?.includes('select another area to expand your search')));assert.equal(container.all(x=>x.className==='oc-place').length,0);
 container.one(x=>x.textContent==='Service map').onclick();assert.equal(map,'electrical');container.one(x=>x.textContent==='My appointments').onclick();assert.equal(appointments,true);
 }finally{globalThis.document=old;}
});

test('an initially empty directory loads once and refreshes service cards without losing selected concern',async()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(x=>x.all?.(p)||[])];}one(p){return this.all(p)[0];}}
 const old=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{const container=new Node('main');let places=[],calls=0;renderOwnerCare(container,{getProfile:()=>({type:'car',brand:'MG'}),getCare:()=>places,refreshCare:async()=>{calls++;places=[{name:'MG centre',kind:'service',brand:'MG',vehicleTypes:['car']}];},read:(_,d)=>d,save:()=>true,toast(){}});
 assert.ok(container.one(x=>x.textContent==='Loading nearby service directory…'));const select=container.one(x=>x.tag==='select');select.value='motor';select.onchange();await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);assert.equal(select.value,'motor');assert.ok(container.one(x=>x.textContent==='MG centre'));assert.ok(!container.one(x=>x.textContent==='Loading nearby service directory…'));
 }finally{globalThis.document=old;}
});

test('Find My EV retains a single parking card, saved photo, pin and clear action',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value='';this.isConnected=true;}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(x=>x.all?.(p)||[])];}one(p){return this.all(p)[0];}}
 const previous=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{
  let record=makeParkingRecord({vehicle:'MG ZS EV',label:'Mall B2',photo:'data:image/jpeg;base64,YQ==',gpsConsent:true,coords:{lat:17,lon:81},at:1});
  const root=new Node('main'),ctx={getProfile:()=>({type:'car',brand:'MG',model:'ZS EV'}),read:(k,d)=>k==='cf-parking-v1'?record:d,save:(k,v)=>(record=v,true),toast(){}};
  renderOwnerCare(root,ctx,{tab:'parking'});
  assert.equal(root.all(x=>x.className==='evflow-card oc-card').length,1);
  assert.ok(root.one(x=>x.src==='data:image/jpeg;base64,YQ=='));
  assert.ok(root.one(x=>x.textContent==='Open saved pin on map'));
  assert.ok(!root.one(x=>x.textContent==='View live surroundings'));
  root.one(x=>x.textContent==='I’m back · clear parking spot').onclick();assert.equal(record,null);assert.ok(!root.one(x=>x.textContent==='Open saved pin on map'));
  root.one(x=>x.placeholder==='e.g. Mall parking, west entrance').value='Station B1';
  root.one(x=>x.tag==='form').onsubmit({preventDefault(){}});assert.equal(record.label,'Station B1');assert.equal(record.locationSource,'manual');
 }finally{globalThis.document=previous;}
});
