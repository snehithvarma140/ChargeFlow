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
test('all marketplace cards use licensed or supplied reference photos (no generated fallback)',()=>{
 const all=marketSamples(),samples=all.filter(x=>!x.partReference&&!x.restReference),photos=new Set(samples.map(x=>x.photo));
 const referenced=all.filter(x=>x.partReference);assert.equal(referenced.length,9);for(const item of referenced){assert.ok(item.partReference.image.startsWith('/assets/parts-references/'));assert.ok(statSync(new URL('../public'+item.partReference.image,import.meta.url)).size>1000);assert.match(item.partReference.url,/^https:\/\/(store\.elyfevspare\.com|motorkit\.in)\//);assert.equal(item.partReference.checked,'31 Dec 2026');}
 assert.ok(samples.filter(x=>x.kind==='new'&&x.type==='car').length>=20);
 assert.ok(samples.filter(x=>x.kind==='parts').length>=10);
 assert.equal(photos.size,Object.keys(MARKET_PHOTOS).length);
 for(const item of samples){const p=MARKET_PHOTOS[item.photo];assert.ok(p,item.title);assert.ok(p.source.startsWith('https://commons.wikimedia.org/'));assert.ok(p.author);assert.ok(p.license);assert.ok(p.licenseUrl.startsWith('http'));const path=new URL('../public/assets/marketplace/'+p.file,import.meta.url);assert.ok(existsSync(path),p.file);assert.ok(statSync(path).size>1000);}
});

import {filterMarket,renderExplore,partFit} from '../public/explore.mjs';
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
   const container=new El('div');let back,localDepth=0;
   renderExplore(container,{getProfile:()=>({type:profileType}),read:(_,d)=>d,save:()=>true,toast:()=>{},showFeature:()=>{},registerBack:fn=>back=fn,pushLocalNavigation:()=>localDepth++});
   const cards=()=>container.all(n=>n.className==='market-card');
   const tab=name=>container.one(n=>n.dataset.tab===name);
   assert.equal(cards().length,filterMarket('new').length,profileType);
   const vehicle=container.one(n=>n.attrs['aria-label']==='Filter by vehicle type');vehicle.value='bus';vehicle.onchange();
   assert.equal(cards().length,filterMarket('new','','','bus').length);
   tab('used').click();assert.equal(cards().length,filterMarket('used','','','bus').length);
   tab('rent').click();assert.equal(cards().length,filterMarket('rent','','','bus').length);
   vehicle.value='';vehicle.onchange();tab('buy').click();
   container.one(n=>n.textContent==='Spares & accessories').click();
   assert.equal(cards().length,filterMarket('parts','','',profileType).length);
   assert.equal(container.one(n=>n.textContent==='For my EV').attrs['aria-pressed'],'true');
   container.one(n=>n.textContent==='Browse all parts').click();assert.equal(cards().length,filterMarket('parts').length);
   assert.match(cards()[0].one(n=>n.tag==='h3').textContent,/wallbox/i);
   assert.ok(container.one(n=>n.textContent==='View accessory preview ↗'));
   vehicle.value='bike';vehicle.onchange();assert.equal(cards().length,filterMarket('parts','','','bike').length);
   assert.equal(localDepth,4);assert.equal(back(),true);assert.equal(cards().length,filterMarket('new').length);assert.equal(back(),true);assert.equal(cards().length,filterMarket('rent').length);
   assert.equal(back(),true);assert.equal(cards().length,filterMarket('used').length);assert.equal(back(),true);assert.equal(cards().length,filterMarket('new').length);assert.equal(back(),false);
   const direct=new El('div'),navigations=[];
   renderExplore(direct,{getProfile:()=>({type:profileType}),read:(_,d)=>d,save:()=>true,toast(){},showFeature:(...args)=>navigations.push(args)},{tab:'buy',buyKind:'parts',vehicle:profileType});
   assert.equal(direct.all(n=>n.className==='market-card').length,filterMarket('parts','','',profileType).length);
   assert.equal(direct.one(n=>n.textContent==='Spares & accessories').attrs['aria-pressed'],'true');
   direct.one(n=>n.textContent==='View accessory preview ↗').click();
   assert.deepEqual(navigations,[['care',{tab:'parts'}]]);

  }
 }finally{globalThis.document=previous;}
});

import {listingPhotos,LISTING_PHOTO_LIMIT,LISTING_PHOTO_LENGTH,prepareListingPhoto} from '../public/explore.mjs';
test('listing photo storage accepts only bounded JPEG data and preserves optional legacy drafts',async()=>{
 const image='data:image/jpeg;base64,/9j/2Q==';
 assert.deepEqual(listingPhotos(undefined),[]);
 assert.deepEqual(listingPhotos([image,'https://example.com/photo.jpg','data:image/svg+xml;base64,AAA=','data:image/jpeg;base64,'+'A'.repeat(LISTING_PHOTO_LENGTH)]),[image]);
 assert.equal(listingPhotos(Array(9).fill(image)).length,LISTING_PHOTO_LIMIT);
 await assert.rejects(prepareListingPhoto({type:'image/svg+xml',size:123}),/JPEG, PNG or WebP/);
 await assert.rejects(prepareListingPhoto({type:'image/jpeg',size:13*1024*1024}),/12 MB/);
});

import {renderMarketManagement} from '../public/explore.mjs';
test('rent and sale management saves photo previews, retains them when editing, and supports removal',async()=>{
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  get firstChild(){return {textContent:''};}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){this[k]=fn;}
  all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(p)||[])];}
  one(p){return this.all(p)[0];}
  getContext(){return {fillRect(){},drawImage(){}};}
  toDataURL(){return 'data:image/jpeg;base64,/9j/2Q==';}
 }
 const old={document:globalThis.document,Image:globalThis.Image,FormData:globalThis.FormData};
 globalThis.document={createElement:t=>new El(t)};
 globalThis.Image=class{naturalWidth=960;naturalHeight=640;async decode(){}};
 globalThis.FormData=class{constructor(form){this.fields=form.all(n=>n.name).map(n=>[n.name,n.value]);}*[Symbol.iterator](){yield* this.fields;}};
 try{
  let state={listings:[],requests:[]};
  const ctx={getProfile:()=>({type:'car',brand:'MG',model:'ZS EV'}),read:()=>state,save:(_,s)=>(state=s,true),toast:()=>{},showFeature:()=>{}};
  const root=new El('div'),find=t=>root.one(n=>n.textContent===t),form=()=>root.one(n=>n.tag==='form'),findName=n=>root.one(x=>x.name===n);
  renderMarketManagement(root,ctx);find('Create new offer').click();
  for(const [k,v] of Object.entries(valid))if(findName(k))findName(k).value=v;
  const f=root.one(n=>n.type==='file');f.files=[new Blob(['fixture'],{type:'image/jpeg'}),new Blob(['fixture'],{type:'image/png'})];await f.onchange();
  assert.equal(root.all(n=>n.tag==='img').length,2);
  form().onsubmit({preventDefault(){}});assert.equal(state.listings.length,1);assert.equal(state.listings[0].photos.length,2);
  const reloaded=new El('div');renderMarketManagement(reloaded,ctx);assert.equal(reloaded.all(n=>n.tag==='img').length,2);
  find('Edit draft').click();assert.equal(root.all(n=>n.tag==='img').length,2);
  root.one(n=>n.attrs['aria-label']==='Remove vehicle photo 1').click();
  findName('mode').value='rent';findName('mode').onchange();findName('unit').value='day';
  form().onsubmit({preventDefault(){}});assert.equal(state.listings[0].mode,'rent');assert.equal(state.listings[0].photos.length,1);assert.equal(root.all(n=>n.tag==='img').length,1);
 }finally{Object.assign(globalThis,old);}
});

test('Statiq supplier references give current snapshot variants and link to official sources without fake inventory',()=>{
 const products=filterMarket('parts').slice(0,2);
 assert.deepEqual(products.map(x=>x.id),['statiq-nectar','statiq-portable']);
 assert.deepEqual(products.map(x=>x.supplier.variants.map(v=>v.price)),[[35999,40999,44999],[14999,20999,18999]]);
 for(const p of products){assert.match(p.supplier.url,/^https:\/\/www\.statiq\.in\/shop\//);assert.match(p.supplier.image,/^https:\/\/d3orevttu06iqr\.cloudfront\.net\/website\/home_solutions\//);assert.equal(p.city,'Online supplier');assert.equal(p.supplier.checked,'31 Dec 2026');}
 assert.equal(filterMarket('parts','Online supplier').filter(p=>p.supplier).length,2);assert.equal(filterMarket('parts','Online supplier').filter(p=>p.partReference).length,9);
 assert.equal(filterMarket('parts','','CY Gold 48V 1250W','auto').length,1);assert.equal(filterMarket('parts','','WP Single Push','bike').length,1);
 const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 const csp=config.headers.flatMap(x=>x.headers).find(x=>x.key==='Content-Security-Policy'&&x.value.includes('tile.openstreetmap.org')).value;
 for(const p of products)assert.ok(csp.includes(p.supplier.image));
});

test('Rest Cubes is a separate Buy category with real supplier references, independent of vehicle filters',()=>{
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';this.hidden=false;}
  append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,fn){this[k]=fn;}
  all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(p)||[])];}
  one(p){return this.all(p)[0];}
 }
 const rest=filterMarket('rest'),config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 const csp=config.headers.flatMap(h=>h.headers).filter(h=>h.key==='Content-Security-Policy').map(h=>h.value);
 assert.equal(rest.length,10);
 assert.equal(new Set(rest.map(x=>x.restReference.image)).size,10);
 for(const item of rest){
  assert.match(item.restReference.url,/^https:\/\/(sleepingpodsindia\.in|biduapods\.com)\//);
  assert.match(item.restReference.image,/^https:\/\/(assets\.zyrosite\.com|biduapods\.com)\//);
  assert.ok(csp.some(x=>x.includes(item.restReference.image)));
  assert.ok(item.restReference.caption);assert.equal(item.restReference.checked,'31 Dec 2026');
 }
 assert.equal(filterMarket('rest','','','bike').length,rest.length);
 assert.equal(filterMarket('rest','','BIDUA').length,7);
 const old=globalThis.document;globalThis.document={createElement:t=>new El(t)};
 try{
  for(const profileType of ['car','bike','auto','bus']){
   const root=new El('div');let back;
   renderExplore(root,{getProfile:()=>({type:profileType}),read:(_,d)=>d,save:()=>{throw Error('Supplier reference must not transact');},toast(){},showFeature(){},registerBack:fn=>back=fn,pushLocalNavigation(){}});
   const cards=()=>root.all(x=>x.className==='market-card'),control=label=>root.one(x=>x.attrs['aria-label']===label);
   const vehicle=control('Filter by vehicle type');vehicle.value='bus';vehicle.onchange();
   root.one(x=>x.textContent==='Rest cubes'&&x.tag==='button').click();
   assert.equal(cards().length,10);assert.ok(vehicle.hidden&&control('Filter by example area').hidden);
   for(const card of cards()){
    const img=card.one(x=>x.tag==='img');assert.ok(rest.some(r=>r.restReference.image===img.src));assert.equal(img.referrerPolicy,'no-referrer');
    const supplier=card.one(x=>x.textContent==='View supplier listing ↗');assert.ok(supplier.href.startsWith('https://'));assert.ok(!card.one(x=>x.textContent==='Save inquiry'));
   }
   const search=control('Search marketplace');search.value='wooden';search.oninput();assert.equal(cards().length,1);
   search.value='';search.oninput();assert.equal(back(),true);assert.equal(cards().length,filterMarket('new','','','bus').length);assert.equal(vehicle.hidden,false);
  }
 }finally{globalThis.document=old;}
});

test('My EV parts rejects known model mismatches and shows connector evidence only as unverified product fit',()=>{
 const all=filterMarket('parts'),byId=id=>all.find(p=>p.id===id),zs={type:'car',brand:'MG',model:'ZS EV 2022'},comet={type:'car',brand:'MG',model:'Comet EV'};
 const matched=partFit(byId('statiq-nectar'),zs);assert.equal(matched.match,true);assert.match(matched.source,/mgmotor/);assert.match(matched.label,/unverified/);
 assert.equal(partFit(byId('buy-part-chademo'),zs).match,false);
 assert.equal(partFit(byId('buy-part-powertrain'),zs).match,false);
 assert.equal(partFit(byId('buy-part-powertrain'),{type:'car',brand:'Nissan',model:'Ariya'}).match,false);
 assert.equal(partFit(byId('buy-part-powertrain'),{type:'car',brand:'Nissan',model:'Leaf'}).match,true);
 assert.equal(partFit(byId('part-ccs'),comet).match,false);
 assert.equal(partFit(byId('statiq-portable'),comet).match,true);
 assert.equal(partFit(byId('buy-part-bikecharger'),{type:'bike',brand:'TVS',model:'iQube'}).match,false);
 assert.equal(partFit(byId('buy-part-bikecharger'),{type:'bike',brand:'Ather',model:'450X'}).match,true);
 assert.match(partFit(byId('part-tyre'),zs).label,/Category match only/);
 assert.equal(partFit(byId('cy-gold-1250'),zs).match,false);
});

test('Explore entry point defaults to model-aware parts, browse all remains available, and actions disclose status',()=>{
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';}
  append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,fn){this[k]=fn;}
  all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(p)||[])];}
  one(p){return this.all(p)[0];}
 }
 const old=globalThis.document;globalThis.document={createElement:t=>new El(t)};
 try{
  const root=new El('main'),profile={type:'car',brand:'MG',model:'Comet EV'};
  renderExplore(root,{getProfile:()=>profile,read:(_,d)=>d,save:()=>true,toast(){},showFeature(){}},{tab:'buy',buyKind:'parts'});
  const titles=()=>root.all(x=>x.className==='market-card').map(x=>x.one(n=>n.tag==='h3').textContent);
  assert.ok(titles().some(t=>t.includes('Statiq Nectar')));
  assert.ok(!titles().some(t=>/CHAdeMO|CCS2 charging connector|e-rickshaw motor/.test(t)));
  assert.ok(root.one(x=>x.href==='https://www.mgmotor.co.in/vehicles/comet-ev-electric-car-in-india/specifications'));
  assert.ok(root.one(x=>x.className==='market-action-note'&&x.textContent.includes('SUPPLIER SNAPSHOT')));
  assert.ok(root.one(x=>x.className==='market-action-note'&&x.textContent.includes('DEMO · Local-only inquiry')));
  root.one(x=>x.textContent==='Browse all parts').click();
  assert.ok(titles().some(t=>t.includes('CHAdeMO')));
  assert.ok(titles().some(t=>t.includes('e-rickshaw motor')));
  root.one(x=>x.textContent==='For my EV').click();
  assert.ok(!titles().some(t=>t.includes('CHAdeMO')));
 }finally{globalThis.document=old;}
});
