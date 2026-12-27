import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { CITIES } from "../public/ev.mjs";
const code=readFileSync(new URL("../public/startup.js",import.meta.url),"utf8");
const source=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
function start(state,fix,slow=false){
 const links=[],window={};let reads=0;
 const document={currentScript:{dataset:{lat:String(CITIES.rajahmundry.lat),lon:String(CITIES.rajahmundry.lon)}},createElement:()=>({}),head:{append:x=>links.push(x)}};
 const navigator={permissions:{query:async()=>({state})},geolocation:{getCurrentPosition(ok,err){reads++;if(!slow)queueMicrotask(()=>fix?ok(fix):err());}}};
 vm.runInNewContext(code,{document,window,navigator,Promise,setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,50)),clearTimeout,Math,Number});
 return {links,promise:window.chargeflowInitialPosition,reads:()=>reads};
}
test("initial HTML fallback matches the actual city reference",()=>{
 assert.ok(source.includes('data-lat="'+CITIES.rajahmundry.lat+'"'));
 assert.ok(source.includes('data-lon="'+CITIES.rajahmundry.lon+'"'));
});
test("GPS denial preloads one labeled city fallback; prompt requests GPS first",async()=>{
 const denied=start("denied",null);assert.equal(await denied.promise,null);assert.equal(denied.reads(),0);assert.equal(denied.links.length,1);assert.equal(denied.links[0].href,"https://tile.openstreetmap.org/13/5957/3703.png");
 const fix={coords:{latitude:16.9891,longitude:82.2475,accuracy:35},timestamp:Date.now()};
 const prompt=start("prompt",fix);assert.equal(await prompt.promise,fix);assert.equal(prompt.reads(),1);assert.equal(prompt.links.length,1);assert.match(prompt.links[0].href,/\/14\//);assert.equal(prompt.links[0].fetchPriority,"high");
});
test("already authorized location preloads actual location at initial zoom instead of fallback",async()=>{
 const fix={coords:{latitude:16.9891,longitude:82.2475,accuracy:25},timestamp:Date.now()};
 const x=start("granted",fix);assert.equal(await x.promise,fix);assert.equal(x.reads(),1);assert.equal(x.links.length,1);
 assert.match(x.links[0].href,/^https:\/\/tile\.openstreetmap\.org\/14\//);
 assert.notEqual(x.links[0].href,"https://tile.openstreetmap.org/13/5957/3703.png");
});
test("slow authorized fix falls back once, with a bounded delay",async()=>{
 const x=start("granted",null,true);assert.equal(await x.promise,null);assert.equal(x.links.length,1);
});
