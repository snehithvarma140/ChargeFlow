import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadClientModule,isRecoverableAsset,isModuleNetworkFailure} from "../public/module-loader.mjs";
import recover from "../api/recover-module.js";
const base="https://example.test/assets/cf-1234567890abcdef/app.js";
test("normal lazy modules use the fingerprinted version; fallback on module network failure only",async()=>{
 const calls=[];const mock=async(url)=>{calls.push(url);return {name:"profile"};};
 assert.deepEqual(await loadClientModule("profile.mjs",{baseUrl:base,importer:mock}),{name:"profile"});
 assert.deepEqual(calls,[new URL("profile.mjs",base).href]);
 for(const module of ["profile.mjs","assistance.mjs","operator.mjs","owner-network.mjs","operator-energy-tools.mjs"]){
  const loaded=[];const result=await loadClientModule(module,{baseUrl:base,now:()=>99,importer:async url=>{loaded.push(url);if(loaded.length===1)throw new TypeError("Failed to fetch dynamically imported module");return "loaded";}});
  assert.equal(result,"loaded");assert.deepEqual(loaded,["https://example.test/assets/cf-1234567890abcdef/"+module,"https://example.test/"+module+"?evflow-refresh=99"]);
 }
 assert.equal(isModuleNetworkFailure(new TypeError("Cannot read properties of undefined")),false);
 let count=0;await assert.rejects(loadClientModule("profile.mjs",{baseUrl:base,importer:async()=>{count++;throw new Error("render bug");}}),/render bug/);assert.equal(count,1);
});
test("missing versioned UI assets safely redirect to public root modules; never admin or API paths",()=>{
 const state={headers:{},code:null,body:null,ended:false};const res={setHeader:(k,v)=>state.headers[k]=v,status(c){state.code=c;return this;},json(x){state.body=x;return this;},end(){state.ended=true;}};Object.defineProperty(res,"statusCode",{set(v){state.code=v}});
 recover({method:"GET",query:{asset:"profile.mjs"}},res);assert.equal(state.code,307);assert.equal(state.headers.Location,"/profile.mjs");assert.match(state.headers["Cache-Control"],/no-store/);
 recover({method:"GET",query:{asset:"assistance.mjs"}},res);assert.equal(state.code,307);assert.equal(state.headers.Location,"/assistance.mjs");
 recover({method:"GET",query:{asset:"operator.css"}},res);assert.equal(state.code,307);
 for(const asset of ["admin.js","admin.html","../admin.html","/api/admin-stats","https://bad.example/foo","profile.mjs?x",["profile.mjs"]]){assert.equal(isRecoverableAsset(asset),false);recover({method:"GET",query:{asset}},res);assert.equal(state.code,404);}
 recover({method:"POST",query:{asset:"profile.mjs"}},res);assert.equal(state.code,405);
});
test("deployment has a restricted old-module fallback and version freshness indicator; admin is not routed",()=>{
 const config=JSON.parse(readFileSync(new URL("../vercel.json",import.meta.url),"utf8"));
 assert.equal(config.rewrites.length,2);assert.ok(config.rewrites.every(x=>x.source.startsWith("/assets/cf-")&&x.destination.startsWith("/api/recover-module?asset=")));
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");assert.match(app,/if\(!featureNames\[name\]\|\|operatorActive\)return/);assert.match(app,/Reload EVFlow/);
 assert.match(readFileSync(new URL("../public/install.js",import.meta.url),"utf8"),/build-version.json/);
});
