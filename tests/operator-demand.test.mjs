import test from 'node:test';
import assert from 'node:assert/strict';
import {DEMAND_ZONES,HEAT_RINGS,heatRadius,directoryCount,planningEstimate,createDemandDraft,renderOperatorDemand} from '../public/operator-demand.mjs';

test('planning zones use explicit examples and consistent mix percentages',()=>{
 assert.equal(DEMAND_ZONES.length,7);
 assert.equal(new Set(DEMAND_ZONES.map(z=>z.id)).size,7);
 for(const zone of DEMAND_ZONES){
  assert.equal(zone.mix.reduce((a,b)=>a+b,0),100);
  assert.equal(zone.chargers.reduce((a,b)=>a+b,0),100);
 }
 const z=DEMAND_ZONES[0];
 assert.equal(directoryCount(z,[{lat:z.lat,lon:z.lon},null,{lat:0,lon:0},{lat:"17",lon:81.8}]),1);
});
test('gross revenue math is bounded and never claims net earnings',()=>{
 assert.deepEqual(planningEstimate({sessions:20,kwh:15,tariff:18}),{sessions:20,kwh:15,tariff:18,energyPerDay:300,revenuePerDay:5400,revenuePerMonth:162000});
 for (const input of [{sessions:501,kwh:15,tariff:18},{sessions:20,kwh:0,tariff:18},{sessions:20,kwh:15,tariff:-1},{sessions:20,kwh:15,tariff:""},{sessions:20.5,kwh:15,tariff:18}])assert.equal(planningEstimate(input),null);
});
test('only valid sample zone and local draft can be saved',()=>{
 const input={zoneId:'rjy',type:'Bike / scooter',notes:' Survey local drivers ',sessions:20,kwh:15,tariff:18};
 const d=createDemandDraft(input);assert.equal(d.city,'Rajahmundry');assert.equal(d.notes,'Survey local drivers');assert.match(d.status,/Private draft/);
 for(const edit of [{zoneId:'nonexistent'},{notes:''},{type:'Unknown'},{tariff:101}])assert.equal(createDemandDraft({...input,...edit}),null);
});
test('demand entry point works without Leaflet, changes filter, saves local draft and cleans up',()=>{
 class El {
  constructor(tag,text,cls){this.tag=tag;this.textContent=text??'';this.className=cls??'';this.children=[];this.style={};this.attrs={};this.value='';}
  append(...c){this.children.push(...c);if(this.tag==="select"&&this.value===""&&c[0]?.tag==="option")this.value=c[0].value;}
  replaceChildren(...c){this.children=c;this.textContent='';}
  setAttribute(k,v){this.attrs[k]=v;}
  all(f){return [...(f(this)?[this]:[]),...this.children.flatMap(x=>x.all(f))];}
  one(f){return this.all(f)[0];}
 }
 const root=new El('div'),state={},ctx={el:(...args)=>new El(...args),state,stations:[],allStations:[{name:'Unrelated operator site',lat:DEMAND_ZONES[0].lat,lon:DEMAND_ZONES[0].lon}],update:p=>Object.assign(state,p),rerender:()=>{}};
 const cleanup=renderOperatorDemand(root,ctx);
 assert.equal(root.all(n=>n.className==='od-location').length,7);
 assert.match(root.one(n=>n.className==='od-map').textContent,/unavailable/);
 assert.ok(root.one(n=>n.textContent==='Illustrative demand'));
 assert.ok(root.one(n=>n.textContent?.startsWith('No stations are listed for your company')));
 assert.ok(root.one(n=>n.textContent?.startsWith('0 of your company’s listed stations within ')));
 assert.ok(!root.one(n=>n.textContent?.includes('Unrelated operator site')));
 assert.ok(!root.one(n=>n.textContent==='AP directory locations'));
 const filter=root.one(n=>n.attrs['aria-label']==='Vehicle demand filter');filter.value='2';filter.onchange();
 assert.equal(root.all(n=>n.className==='od-location').length,7);
 const details=root.one(n=>n.className==='od-detail');
 const type=details.one(n=>n.tag==='select'),notes=details.one(n=>n.tag==='textarea');
 type.value='Bus';notes.value='Survey demand near bus terminal';
 details.one(n=>n.tag==='button'&&n.textContent==='Save private expansion draft').onclick();
 assert.equal(state.demandRequests.length,1);
 assert.equal(root.all(n=>n.textContent==='Use as private draft').length,2);
 root.one(n=>n.textContent==='Use as private draft').onclick();
 assert.equal(state.demandRequests.length,2);
 assert.equal(state.demandRequests[0].zoneId,'rjy');
 assert.equal(state.demandRequests[1].type,'Bus');
 assert.match(state.demandRequests[0].status,/demo/);
 cleanup();
});
test('Leaflet map displays all heat zones with attribution and is removed on cleanup',()=>{
 class El{
  constructor(tag,text,cls){this.tag=tag;this.textContent=text??'';this.className=cls??'';this.children=[];this.style={};this.attrs={};this.value='';}
  append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}setAttribute(k,v){this.attrs[k]=v;}
 }
 const prior=globalThis.window;
 let circles=[],removed=0,attribution='',fit=0,labels=0,handlers=[];
 const map={setView(){return this;},fitBounds(){fit++;return this;},invalidateSize(){return this;},remove(){removed++;}},layer={addTo(){return this;},clearLayers(){circles=[];}};
 globalThis.window={L:{map:()=>map,tileLayer:(url,o)=>{attribution=o.attribution;return {addTo:()=>{}};},layerGroup:()=>layer,circle:(position,options)=>{circles.push({position,options});return {addTo(){return this;},bindPopup(){},bindTooltip(){labels++;},on(event,fn){handlers.push(fn);}};}}};
 try{
  const root=new El('div'),cleanup=renderOperatorDemand(root,{el:(...x)=>new El(...x),stations:[],allStations:[],state:{}});
  assert.equal(circles.length,DEMAND_ZONES.length*HEAT_RINGS.length);
  assert.equal(labels,DEMAND_ZONES.length);
  assert.equal(fit,1);assert.match(attribution,/OpenStreetMap/);
  for(let i=0;i<circles.length;i+=3){
   assert.ok(circles[i].options.radius>=16000);
   assert.ok(circles[i].options.radius>circles[i+1].options.radius);
   assert.ok(circles[i+1].options.fillOpacity<circles[i+2].options.fillOpacity);
  }
  assert.ok(heatRadius(DEMAND_ZONES[0],100)>heatRadius(DEMAND_ZONES[0],10));
  handlers[3]();cleanup();assert.equal(removed,1);
 }finally{globalThis.window=prior;}
});
