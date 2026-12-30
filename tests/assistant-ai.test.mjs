import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aiCategory,browserCategory,scrubIssue} from '../public/assist-ai.mjs';
import {triageIssue,applyAIClassification,manufacturerSource} from '../public/assistance.mjs';
import {createAssistHandler,validateAssistRequest} from '../api/assist.js';

test('AI outputs are category-only, never unreviewed generated repair steps',()=>{
 assert.equal(aiCategory(' Battery '),'battery');
 assert.equal(aiCategory('battery: open the pack'),null);
 assert.equal(aiCategory('<script>bad()</script>'),null);
 const local=triageIssue({description:'unknown'});
 const classified=applyAIClassification(local,'motor');
 assert.equal(classified.severity,'stop');
 assert.equal(classified.category,'motor');
 assert.match(classified.steps.join(' '),/Do not touch high-voltage/);
});
test('AI may escalate but never weaken local urgent guidance or erase a manual source',()=>{
 const urgent=triageIssue({description:'Smoke while charging'});
 assert.deepEqual(applyAIClassification(urgent,'charging'),urgent);
 const low=triageIssue({description:'tyre pressure'});
 assert.equal(applyAIClassification(low,'emergency').severity,'emergency');
 const exact=triageIssue({description:'Critical Battery Malfunction',model:'Nexon EV',year:'2025',profile:{brand:'Tata',type:'car'}});
 assert.deepEqual(applyAIClassification(exact,'critical'),exact);
});
test('MG model variants use genuine service/manual and MG customer assistance',()=>{
 const mg=manufacturerSource({brand:'MG',type:'car'},'MG ZS EV 2022');
 assert.equal(mg.modelSpecific,true);
 assert.match(mg.manual,/mg-e-shield-services/);
 assert.equal(mg.rsa,'18001006464');
});
test('only user-reviewed symptom and colour can be sent to the remote route',()=>{
 const issue='My charger is broken, test@example.com, AP05AB1234, 9876543210';
 assert.doesNotMatch(scrubIssue(issue),/test@example\.com|AP05AB1234|9876543210/);
 assert.equal(validateAssistRequest({issue:'Charging fails',color:'amber',consent:false}),null);
 assert.equal(validateAssistRequest({issue:'Charging fails',color:'amber',consent:true,gps:'17.1,81.5'}),null);
 assert.deepEqual(validateAssistRequest({issue:'Charging fails',color:'amber',consent:true}),{issue:'Charging fails',color:'amber'});
});
test('Chrome AI invokes an installed model only, with no automatic model download',async()=>{
 let created=0,destroyed=0;
 const model={availability:async()=> 'downloadable',create:async()=>{created++;}};
 assert.equal(await browserCategory({model,description:'battery'}),null);assert.equal(created,0);
 model.availability=async()=> 'available';
 model.create=async()=>{created++;return {prompt:async()=> 'motor',destroy:()=>destroyed++};};
 assert.equal(await browserCategory({model,description:'motor warning'}),'motor');
 assert.equal(created,1);assert.equal(destroyed,1);
});
function response(){return {code:200,headers:{},payload:null,setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(x){this.payload=x;return this;}};}
const req={method:'POST',headers:{host:'localhost:3000',origin:'http://localhost:3000','content-type':'application/json'},body:{issue:'Charger error',color:'amber',consent:true}};
test('online no-key mode is honest and sends no external requests',async()=>{
 let called=0;const h=createAssistHandler({env:{},fetcher:async()=>{called++;}});let r=response();
 await h({method:'GET'},r);assert.deepEqual(r.payload,{onlineAvailable:false});
 r=response();await h(req,r);assert.equal(r.code,503);assert.equal(called,0);
 assert.equal(r.headers['Cache-Control'],'no-store');
});
test('only explicitly free configured, same-origin requests call the fixed Gemini model',async()=>{
 let called=0;const h=createAssistHandler({env:{EVFLOW_GEMINI_API_KEY:'mock-key',EVFLOW_AI_FREE_TIER_CONFIRMED:'true'},fetcher:async(url,options)=>{
  called++;assert.match(url,/gemini-3.5-flash-lite:generateContent$/);
  assert.equal(options.headers['x-goog-api-key'],'mock-key');assert.doesNotMatch(url,/mock-key/);
  assert.doesNotMatch(options.body,/mock-key|gps|profile/);
  return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:'charging'}]}}]})};
 }});
 let r=response();await h({...req,headers:{...req.headers,origin:'https://unrelated.example'}},r);assert.equal(r.code,403);assert.equal(called,0);
 r=response();await h(req,r);assert.equal(called,1);assert.equal(r.code,200);assert.deepEqual(r.payload,{category:'charging',provider:'Gemini 3.5 Flash-Lite'});
});
