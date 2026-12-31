import test from 'node:test';
import assert from 'node:assert/strict';
import {changeOperatorAppointment,cleanOperatorService,demoServiceWorkspace,renderOperatorService,profileDirectorySummary,profileDemoStats} from '../public/operator-service.mjs';
test('service sample records are fictional and status workflow is enforced',()=>{
 const {appointments}=demoServiceWorkspace(1000);
 assert.ok(appointments.every(a=>a.demo===true&&a.alias.startsWith('Sample')));
 const initial=appointments.find(a=>a.status==='requested');
 const confirmed=changeOperatorAppointment(appointments,initial.id,'confirmed');
 assert.equal(confirmed.find(a=>a.id===initial.id).status,'confirmed');
 assert.equal(initial.status,'requested');
 assert.throws(()=>changeOperatorAppointment(appointments,initial.id,'completed'));
 const started=changeOperatorAppointment(confirmed,initial.id,'in_progress');
 const completed=changeOperatorAppointment(started,initial.id,'completed');
 assert.equal(completed.find(a=>a.id===initial.id).status,'completed');
 assert.throws(()=>changeOperatorAppointment(completed,initial.id,'confirmed'));
 assert.throws(()=>changeOperatorAppointment([{...initial,demo:false}],initial.id,'confirmed'));
});
test('service catalogue validates duration, price, availability, and category',()=>{
 const good={name:'Inspection',type:'General EV care',availability:'available',minutes:'35',price:'250.55'};
 assert.deepEqual(cleanOperatorService(good),{name:'Inspection',type:'General EV care',availability:'available',minutes:35,price:250.55,notes:''});
 assert.equal(cleanOperatorService({...good,name:''}),null);
 assert.equal(cleanOperatorService({...good,price:-1}),null);
 assert.equal(cleanOperatorService({...good,minutes:0}),null);
 assert.equal(cleanOperatorService({...good,availability:'verified-live'}),null);
 assert.equal(cleanOperatorService({...good,type:'unlisted'}),null);
});

// Minimal DOM harness to exercise routing entry point without requiring a browser.
class TestElement{
 constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.value='';this.attributes={};this.classList={add:()=>{}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(key,value){this.attributes[key]=value;}
}
function find(node,predicate){if(predicate(node))return node;for(const c of node.children||[]){const x=find(c,predicate);if(x)return x;}return null;}
test('operator service and profile entry points render and update only operator state',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new TestElement(t)};
 try{
  const root=new TestElement('main'),ctx={provider:'Sample Network',stations:[],state:{},update(patch){this.state={...this.state,...patch};},navigate(id){this.routed=id;},signOut(){this.signedOut=true;}};
  renderOperatorService(root,ctx,'service');
  assert.ok(find(root,e=>e.textContent==='Service management'));
  const confirm=find(root,e=>e.tagName==='button'&&e.textContent==='Confirm demo request');
  assert.ok(confirm);confirm.onclick();
  assert.equal(ctx.state.serviceWorkspace['provider:Sample Network'].appointments[0].status,'confirmed');
  assert.ok(!('operatorProfile' in ctx.state));
  root.replaceChildren();renderOperatorService(root,ctx,'profile');
  assert.ok(find(root,e=>e.textContent==='Operator profile'));
  assert.ok(!find(root,e=>e.textContent==='Service management'));
  assert.ok(!find(root,e=>e.textContent==='Demo appointments'));
  assert.ok(!find(root,e=>e.textContent==='Explore features'));
  assert.ok(!find(root,e=>e.textContent==='Operator features'));
  const logout=find(root,e=>e.tagName==='button'&&e.textContent==='Sign out / return to start');assert.match(logout.className,/danger/);logout.onclick();
  assert.equal(ctx.signedOut,true);
 }finally{globalThis.document=old;}
});

test('operator profile totals use only the selected company public records',()=>{
 const sample=[{operator:'A',connectors:[{type:'CCS2',count:2}]},{operator:'B',connectors:[{type:'Type 2',count:5}]},{operator:'A',connectors:[{type:'Type 2'}]}];
 assert.deepEqual(profileDirectorySummary('A',sample),{company:'A',stationCount:2,connectorCount:3});
 assert.deepEqual(profileDirectorySummary('All providers',sample),{company:null,stationCount:0,connectorCount:0});
});

test('profile sample operations use only selected company and explicit fictional fallback',()=>{
 const now=Date.parse('2026-12-31T10:00:00Z');
 const stations=[{id:'real-a',operator:'A',connectors:[{type:'CCS2',count:2}]},{id:'private-other',operator:'B',connectors:[{type:'CCS2',count:10}]}];
 const a=profileDemoStats({provider:'A',stations,state:{}},now);
 assert.equal(a.stationCount,1);assert.equal(a.fictional,false);assert.ok(a.sessions>0);
 assert.deepEqual(a,profileDemoStats({provider:'A',stations:[stations[0]],state:{}},now));
 const demo={id:'demo-new',operator:'Unknown',demo:true,connectors:[]};
 const b=profileDemoStats({provider:'Unknown',stations, demoStations:[demo],state:{}},now);
 assert.ok(b.fictional);assert.ok(b.sessions>0);assert.equal(profileDirectorySummary('Unknown',[demo]).stationCount,0);
 assert.equal(profileDemoStats({provider:'Unknown',stations,state:{}},now),null);
});
