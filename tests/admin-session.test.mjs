import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../public/admin.js',import.meta.url),'utf8');
function makeEnv(fetch){
 class E{constructor(){this.hidden=true;this.value='30';this.textContent='';this.style={};this.children=[];}addEventListener(){}reportValidity(){return true;}replaceChildren(){this.children=[];}append(c){this.children.push(c);}setAttribute(){}}
 const elements=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,new E());return elements.get(id);};
 const document={getElementById:get,querySelectorAll:()=>[],createElement:()=>new E()};
 const env=vm.createContext({document,fetch,Date,Math,Number,Error});
 vm.runInContext(source,env);
 return {get,env};
}
const wait=()=>new Promise(r=>setImmediate(r));
const result={today:'2026-12-31',days:[{day:'2026-12-31',visitors:12,browser:16,app:2}]};
const ok=()=>({ok:true,status:200,json:async()=>result});
test('failed signout is not falsely represented as revoked session',async()=>{
 const {get,env}=makeEnv(async url=>{if(url.includes('admin-auth'))throw Error('offline');return ok();});
 await wait();assert.equal(get('dashboard').hidden,false);
 await vm.runInContext('auth("logout")',env);
 assert.equal(get('dashboard').hidden,false);
 assert.match(get('dashboard-message').textContent,/could not be confirmed/);
});
test('successful signout removes visible data and ignores stale in-flight stats',async()=>{
 let complete,initial=true;
 const {get,env}=makeEnv(async url=>{
  if(url.includes('admin-auth'))return {ok:true,status:200,json:async()=>({ok:true})};
  if(initial){initial=false;return ok();}
  return await new Promise(r=>{complete=r;});
 });
 await wait();assert.equal(get('active').textContent,'12');
 const pending=vm.runInContext('load()',env);await wait();
 await vm.runInContext('auth("logout")',env);
 assert.equal(get('login').hidden,false);
 assert.equal(get('active').textContent,'—');
 complete(ok());await pending;
 assert.equal(get('dashboard').hidden,true);
 assert.equal(get('active').textContent,'—');
});
