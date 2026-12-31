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
 const profile={type:'car',brand:'MG'},places=[{name:'MG service',kind:'service',brand:'MG',vehicleTypes:['car'],distanceKm:3},{name:'Tata service',kind:'service',brand:'Tata',vehicleTypes:['car'],distanceKm:2},{name:'Basic shop',kind:'repair',vehicleTypes:['car'],distanceKm:1}];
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

import {renderOwnerCare,REPAIR_ISSUES} from '../public/owner-care.mjs';
import {existsSync} from 'node:fs';
test('EV Care issue categories identify electrical symptoms independently, do not show chargers, and map only compatible workshops',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value='';}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this.attrs[k]=v;}all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(x=>x.all?.(p)||[])];}one(p){return this.all(p)[0];}}
 const old=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const profile={type:'car',brand:'MG'},places=[{name:'MG service',kind:'service',brand:'MG',vehicleTypes:['car'],distanceKm:3},{name:'Tata service',kind:'service',brand:'Tata',vehicleTypes:['car'],distanceKm:2},{name:'Basic shop',kind:'repair',vehicleTypes:['car'],distanceKm:1},{name:'Not a workshop',kind:'charge',brand:'MG',vehicleTypes:['car'],distanceKm:0}];
  let back,depth=0,layer,opened;const container=new Node('main');
  renderOwnerCare(container,{getProfile:()=>profile,getCare:()=>places,read:(_,d)=>d,save:()=>true,toast(){},registerBack:fn=>back=fn,pushLocalNavigation:()=>depth++,openCareMap:k=>layer=k,openCare:p=>opened=p});
  const btn=t=>container.one(x=>x.tag==='button'&&x.textContent===t),tab=t=>container.one(x=>x.className==='oc-tab'&&x.children[1]?.textContent===t),issue=k=>container.one(x=>x.dataset.issue===k);
  const names=()=>container.all(x=>x.className==='oc-place').map(x=>x.children[1].textContent);
  assert.deepEqual(REPAIR_ISSUES.map(x=>x[0]),['battery','motor','inverter','basic']);
  for(const id of ['battery','motor','inverter']){issue(id).onclick();assert.equal(issue(id).attrs['aria-pressed'],'true');assert.deepEqual(names(),['MG service']);btn('Service map').onclick();assert.equal(layer,'electrical');}
  issue('basic').onclick();assert.deepEqual(names(),['Basic shop','MG service']);btn('Service map').onclick();assert.equal(layer,'basic');btn('View / appointment').onclick();assert.equal(opened.name,'Basic shop');assert.equal(container.one(x=>x.textContent==='Request a quote & warranty check'),undefined);
  tab('Battery health').onclick();assert.equal(depth,1);const img=container.one(x=>x.tag==='img'&&x.src==='/assets/evflow-xray.webp');assert.ok(img);assert.ok(existsSync(new URL('../public/assets/evflow-xray.webp',import.meta.url)));assert.ok(container.one(x=>x.textContent==='Not measured'));assert.equal(container.all(x=>x.textContent==='Not connected').length,3);
  tab('Parts & accessories').onclick();assert.equal(depth,2);assert.ok(container.one(x=>x.src==='/assets/evflow-xray.webp'));assert.equal(back(),true);assert.ok(container.one(x=>x.textContent==='Battery health & diagnostics'));assert.equal(back(),true);assert.equal(issue('basic').attrs['aria-pressed'],'true');assert.equal(back(),false);
 }finally{globalThis.document=old;}
});
