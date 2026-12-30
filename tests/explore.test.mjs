import test from 'node:test';
import assert from 'node:assert/strict';
import {MARKET_KEY,marketSamples,normalizeMarket,validateListing,rentalEstimate} from '../public/explore.mjs';
const valid={type:'car',mode:'sale',brand:'MG',model:'ZS EV',city:'Rajahmundry',condition:'Good',details:'Illustrative service history',year:'2022',odometer:'30000',price:'1250000',soh:'',unit:'total'};
test('marketplace catalogs sample offerings and keeps real transactions out of storage schema',()=>{const samples=marketSamples();for(const kind of ['new','used','rent','parts'])assert.ok(samples.some(x=>x.kind===kind));assert.equal(MARKET_KEY,'cf-marketplace-v1');assert.ok(samples.every(x=>x.features.length>0));assert.equal(samples.filter(x=>x.kind==='rent').every(x=>x.hour>0&&x.day>0),true);});
test('listing validation accepts a sale and optional unknown SOH without invented health',()=>{const r=validateListing(valid);assert.equal(r.ok,true);assert.equal(r.listing.price,1250000);assert.equal(r.listing.soh,null);assert.equal(r.listing.odometer,30000);});
test('listing validation rejects empty required values, forged type, invalid SOH and negative price',()=>{for(const patch of [{brand:''},{price:-10},{odometer:''},{type:'operator'},{soh:105},{year:'2022.1'},{details:''},{mode:'rent',unit:'total'}])assert.equal(validateListing({...valid,...patch}).ok,false,JSON.stringify(patch));});
test('rental estimate validates independent price and duration bounds',()=>{assert.deepEqual(rentalEstimate({day:3500,hour:450},'day',3),{rate:3500,count:3,unit:'day',total:10500});assert.equal(rentalEstimate({day:3500,hour:450},'hour',25),null);assert.equal(rentalEstimate({day:3500,hour:450},'day',1.5),null);assert.equal(rentalEstimate({day:-3500},'day',1),null);assert.equal(rentalEstimate({day:3500},'week',1),null);});
test('private local marketplace state tolerates corrupt storage',()=>{assert.deepEqual(normalizeMarket(null),{listings:[],requests:[]});assert.deepEqual(normalizeMarket({listings:[null,{id:'local1'}],requests:'bad'}),{listings:[{id:'local1'}],requests:[]});});

import {MARKET_PHOTOS} from '../public/marketplace-photos.mjs';
import {existsSync,statSync} from 'node:fs';
test('all marketplace cards use genuine licensed local photo assets (no generated fallback)',()=>{
 const samples=marketSamples(),photos=new Set(samples.map(x=>x.photo));
 assert.ok(samples.filter(x=>x.kind==='new'&&x.type==='car').length>=20);
 assert.ok(samples.filter(x=>x.kind==='parts').length>=10);
 assert.equal(photos.size,Object.keys(MARKET_PHOTOS).length);
 for(const item of samples){const p=MARKET_PHOTOS[item.photo];assert.ok(p,item.title);assert.ok(p.source.startsWith('https://commons.wikimedia.org/'));assert.ok(p.author);assert.ok(p.license);assert.ok(p.licenseUrl.startsWith('http'));const path=new URL('../public/assets/marketplace/'+p.file,import.meta.url);assert.ok(existsSync(path),p.file);assert.ok(statSync(path).size>1000);}
});

import {filterMarket,renderExplore} from '../public/explore.mjs';
import {readdirSync,readFileSync} from 'node:fs';
test('shared catalog covers all vehicle categories with distinct, populated tabs and charging hardware first',()=>{
 const all=marketSamples();
 assert.equal(new Set(all.map(v=>v.id)).size,all.length);
 for(const kind of ['new','used','rent']){
  assert.ok(filterMarket(kind).length>=18);
  for(const type of ['car','bike','auto','bus'])assert.ok(filterMarket(kind,'','',type).length>=2,kind+' '+type);
 }
 assert.ok(filterMarket('parts').length>=20);
 assert.match(filterMarket('parts')[0].title,/wallbox/i);
 assert.match(filterMarket('parts')[1].title,/portable/i);
 assert.ok(filterMarket('parts','','','bike').some(v=>/hub motor/i.test(v.title)));
 assert.ok(filterMarket('parts','','','bike').some(v=>/battery/i.test(v.title)));
 assert.ok(filterMarket('parts','','charger').length>0);
 assert.ok(filterMarket('new','Visakhapatnam','','car').every(x=>x.city==='Visakhapatnam'&&x.type==='car'));
 const imageDirs=readdirSync(new URL('../public/assets/marketplace/',import.meta.url)).filter(x=>x.endsWith('.webp')).sort();
 assert.deepEqual(imageDirs,Object.values(MARKET_PHOTOS).map(x=>x.file).sort());
 const credits=readFileSync(new URL('../public/marketplace-photo-credits.html',import.meta.url),'utf8');
 for(const p of Object.values(MARKET_PHOTOS))assert.ok(credits.includes('/assets/marketplace/'+p.file),p.file);
});
test('Explore EVs entry point displays same all-type catalog irrespective of owner profile, supports tabs and filters',()=>{
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';this.hidden=false;}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){this[k]=fn;}
  all(predicate){return [...(predicate(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(predicate)||[])];}
  one(predicate){return this.all(predicate)[0];}
 }
 const previous=globalThis.document;globalThis.document={createElement:t=>new El(t)};
 try{
  for(const profileType of ['car','bike','auto','bus']){
   const container=new El('div');
   renderExplore(container,{getProfile:()=>({type:profileType}),read:(_,d)=>d,save:()=>true,toast:()=>{},showFeature:()=>{}});
   const cards=()=>container.all(n=>n.className==='market-card');
   const tab=name=>container.one(n=>n.dataset.tab===name);
   assert.equal(cards().length,filterMarket('new').length,profileType);
   const vehicle=container.one(n=>n.attrs['aria-label']==='Filter by vehicle type');vehicle.value='bus';vehicle.onchange();
   assert.equal(cards().length,filterMarket('new','','','bus').length);
   tab('used').click();assert.equal(cards().length,filterMarket('used','','','bus').length);
   tab('rent').click();assert.equal(cards().length,filterMarket('rent','','','bus').length);
   vehicle.value='';vehicle.onchange();tab('buy').click();
   container.one(n=>n.textContent==='Spares & accessories').click();
   assert.equal(cards().length,filterMarket('parts').length);
   assert.match(cards()[0].one(n=>n.tag==='h3').textContent,/wallbox/i);
   vehicle.value='bike';vehicle.onchange();assert.equal(cards().length,filterMarket('parts','','','bike').length);
  }
 }finally{globalThis.document=previous;}
});
