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
