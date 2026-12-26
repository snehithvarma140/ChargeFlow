import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateEvent,verifiedOwner,adminCookie} from '../src/analytics.mjs';
import telemetry from '../api/telemetry.js';
import stats from '../api/admin-stats.js';
import auth from '../api/admin-auth.js';
const cfg={email:'test@example.test'};
const id='12345678-1234-4abc-8abc-123456789abc';
const token='header.payload.signature_1234';
const origin='https://example.test';
Object.assign(process.env,{CF_ADMIN_EMAIL:cfg.email,CF_SUPABASE_URL:'https://db.example.test',CF_SUPABASE_KEY:'test-key',CF_ORIGIN:origin});
const req=(method,body,headers={},query={})=>({method,body,headers:{origin,...headers},query});
function response(){return {headers:{},code:0,payload:null,setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(x){this.payload=x;return this;}};}
test('event validation drops location and personal details; rejects unknown events',()=>{
 const event={event_id:id,visitor_id:id,event_type:'open',mode:'app',lat:17,lon:81,email:'private'};
 assert.deepEqual(validateEvent(event),{event_id:id,visitor_id:id,event_type:'open',mode:'app'});
 assert.equal(validateEvent({...event,event_type:'location'}),null);
 assert.equal(validateEvent({...event,visitor_id:'not-a-uuid'}),null);
});
test('owner access requires verified exact address and server cookie',()=>{
 assert.equal(verifiedOwner({email:'test@example.test'},cfg),false);
 assert.equal(verifiedOwner({email:'other@example.test',email_confirmed_at:'2026-01-01'},cfg),false);
 assert.equal(verifiedOwner({email:'TEST@example.test',email_confirmed_at:'2026-01-01'},cfg),true);
 assert.equal(adminCookie({headers:{cookie:'__Host-cf-admin='+token}}),token);
});
test('unauthenticated summary denied before contacting database',async()=>{
 const res=response();await stats(req('GET'),res);assert.equal(res.code,401);
 assert.equal(res.headers['Cache-Control'],'no-store');
});
test('cross-origin analytics and unauthorized admin login blocked',async()=>{
 let res=response();await telemetry(req('POST',{}, {origin:'https://other.test'}),res);assert.equal(res.code,403);
 res=response();await auth(req('POST',{action:'login',email:'other@example.test',password:'NotARealPassword'}),res);assert.equal(res.code,401);
});
test('valid anonymous event forwarded without private fields',async()=>{
 const saved=global.fetch;
 try{
  global.fetch=async (url,options)=>{assert.match(url,/cf_usage_events$/);assert.equal(options.headers.Prefer,'return=minimal');assert.equal(JSON.parse(options.body).lat,undefined);return new Response(null,{status:201});};
  const r=response();await telemetry(req('POST',{event_id:id,visitor_id:id,event_type:'install',mode:'browser',lat:17}),r);assert.equal(r.code,200);
 }finally{global.fetch=saved;}
});
test('verified owner is allowed to read only aggregate stats',async()=>{
 const saved=global.fetch;let calls=0;
 try{
  global.fetch=async(url,options)=>{calls++;assert.equal(options.headers.Authorization,'Bearer '+token);return new Response(JSON.stringify(url.endsWith('/user')?{email:cfg.email,email_confirmed_at:'2026-01-01'}:{today:'2026-12-26',days:[]}),{status:200});};
  const r=response();await stats(req('GET',null,{cookie:'__Host-cf-admin='+token},{days:'7'}),r);assert.equal(r.code,200);assert.equal(calls,2);assert.deepEqual(r.payload.days,[]);
 }finally{global.fetch=saved;}
});
test('a non-owner access token is rejected even if it has a verified email',async()=>{
 const saved=global.fetch;let calls=0;
 try{
  global.fetch=async()=>{calls++;return new Response(JSON.stringify({email:'unauthorized@example.test',email_confirmed_at:'2026-01-01'}),{status:200});};
  const r=response();await stats(req('GET',null,{cookie:'__Host-cf-admin='+token}),r);assert.equal(r.code,401);assert.equal(calls,1);
 }finally{global.fetch=saved;}
});

test("new account creation is blocked even with the owner email",async()=>{const r=response();await auth(req("POST",{action:"signup",email:cfg.email,password:"NotARealPassword"}),r);assert.equal(r.code,403);assert.match(r.payload.error,/Registration closed/);});
