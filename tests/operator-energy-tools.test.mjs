import test from 'node:test';
import assert from 'node:assert/strict';
import {chargerRating,calculateSmartLoad,defaultLoadScenario,sampleChargerHealth,createHealthTicket,transitionHealthTicket,sampleSwapInventory,reserveSwap,advanceSwap,updateSwapPack} from '../public/operator-energy-tools.mjs';
import {renderOperatorOperations} from '../public/operator-operations.mjs';
const points=[
 {id:'a',power:'60 kW',type:'CCS2',status:'charging'},
 {id:'b',power:'22 kW',type:'Type 2',status:'available'},
 {id:'c',power:'30 kW',type:'CCS2',status:'reserved'},
 {id:'d',power:'30 kW',type:'CCS2',status:'offline'}
];
test('load balancing allocates requested charging under capacity after site load; never allocates offline or exceeds limits',()=>{
 const scenario={capacity:54.5,base:16.2,priority:'',demands:{a:60,b:22,c:30,d:20}};
 const act=calculateSmartLoad(points,scenario);
 assert.equal(act.allocated,38.3);assert.equal(act.headroom,0);assert.equal(act.requested,112);assert.equal(act.unserved,73.7);assert.equal(act.rows[3].allocated,0);
 assert.ok(act.rows.every(r=>r.allocated<=r.limit&&r.allocated<=r.requested));
 const good=calculateSmartLoad(points,{...scenario,capacity:200});assert.equal(good.allocated,112);assert.equal(good.headroom,71.8);
 const priority=calculateSmartLoad(points,{...scenario,priority:'b'});assert.equal(priority.rows[1].allocated,22);assert.ok(priority.allocated<=38.3);
 for(const patch of [{base:60},{capacity:-1},{priority:'d'},{demands:{a:90}},{demands:{a:-1}}])assert.throws(()=>calculateSmartLoad(points,{...scenario,...patch}));
 assert.equal(chargerRating({power:'Unknown'}),22);
 assert.ok(calculateSmartLoad(points,defaultLoadScenario(points)).allocated<=defaultLoadScenario(points).capacity);
 assert.equal(scenario.demands.d,20);
});
test('sample health is explicit and tickets cannot duplicate unresolved records or skip invalid transitions',()=>{
 const health=sampleChargerHealth(points);assert.equal(health[3].status,'offline');assert.equal(health[3].temperature,null);assert.equal(health[3].power,0);assert.ok(health[0].connectivity.includes('sample'));
 let tickets=createHealthTicket([],health[3],'Sample timeout','2026-12-31T12:00:00Z');
 assert.equal(tickets[0].status,'open');assert.throws(()=>createHealthTicket(tickets,health[3],'duplicate'));
 tickets=transitionHealthTicket(tickets,tickets[0].id,'working');assert.equal(tickets[0].status,'working');tickets=transitionHealthTicket(tickets,tickets[0].id,'resolved');assert.equal(tickets[0].status,'resolved');assert.throws(()=>transitionHealthTicket(tickets,tickets[0].id,'working'));
 assert.equal(createHealthTicket(tickets,health[3],'New local record').length,2);
});
test('swaps reserve exact sample family, prevent double reservation, release cancellation and track issued battery until return/charging',()=>{
 let inv=sampleSwapInventory();assert.equal(inv.packs.length,9);assert.throws(()=>reserveSwap(inv,'48V'));
 inv=reserveSwap(inv,'S-A48');inv=reserveSwap(inv,'S-A48');assert.throws(()=>reserveSwap(inv,'S-A48'));
 assert.equal(inv.packs.filter(p=>p.status==='reserved').length,2);
 const [r1,r2]=inv.reservations;assert.notEqual(r1.packId,r2.packId);assert.throws(()=>updateSwapPack(inv,r1.packId,'ready'));
 inv=advanceSwap(inv,r1.id,'cancelled');assert.equal(inv.packs.find(p=>p.id===r1.packId).status,'ready');assert.throws(()=>advanceSwap(inv,r1.id,'completed'));
 inv=advanceSwap(inv,r2.id,'completed');assert.equal(inv.packs.find(p=>p.id===r2.packId).status,'issued');
 inv=updateSwapPack(inv,r2.packId,'inspection');inv=updateSwapPack(inv,r2.packId,'charging');inv=updateSwapPack(inv,r2.packId,'ready');assert.equal(inv.packs.find(p=>p.id===r2.packId).soc,100);
 assert.equal(inv.reservations.length,2);
});
test('actual Bookings render exposes tools, interactive inputs and persistent station-scoped demo workflows without replacing existing panel',()=>{
 class N{constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.value='';this.style={};this.classList={add(){},toggle(){}}}
 append(...x){this.children.push(...x);if(this.tagName==='select'&&!this.value)this.value=x[0]?.value||'';}
 replaceChildren(...x){this.children=x;}
 setAttribute(k,v){this[k]=v;}}
 const old=globalThis.document;globalThis.document={createElement:t=>new N(t),createElementNS:(_,t)=>new N(t)};
 const stations=[{id:'a',name:'A',connectors:[{type:'CCS2',power:'60 kW',count:1}]},{id:'b',name:'B',connectors:[]}],state={};const ctx={stations,state,provider:'Company A',update:patch=>Object.assign(state,patch)};
 const flatten=n=>[n,...n.children.flatMap(flatten)];let tree;
 function draw(){const root=new N('root');renderOperatorOperations(root,ctx,'bookings');tree=flatten(root);}
 function get(text){const found=tree.find(n=>n.textContent===text);assert.ok(found,text);return found;}
 function field(label){const found=tree.find(n=>n['aria-label']===label);assert.ok(found,label);return found;}
 try{
 draw();get('Daily charging slots');get('Smart load balancing').onclick();draw();
 const capacity=field('Sample site capacity (kW)');capacity.value='45';capacity.oninput();const form=tree.find(n=>n.tagName==='form');assert.ok(form);form.onsubmit({preventDefault(){}});assert.equal(state.operations.energyTools.a.load.capacity,45);
 get('Charger health').onclick();draw();field('Issue / maintenance note').value='Inspect example';tree.find(n=>n.tagName==='form').onsubmit({preventDefault(){}});assert.equal(state.operations.energyTools.a.tickets.length,1);
 draw();get('Review').onclick();draw();get('Resolve').onclick();assert.equal(state.operations.energyTools.a.tickets[0].status,'resolved');
 draw();get('Battery swapping').onclick();draw();get('Reserve sample pack').onclick();draw();get('Complete sample swap').onclick();assert.equal(state.operations.energyTools.a.swap.reservations[0].status,'completed');
 draw();const station=field('Energy tool station');station.value='b';station.onchange();draw();get('Reserve sample pack').onclick();assert.equal(state.operations.energyTools.b.swap.reservations[0].status,'reserved');assert.equal(state.operations.energyTools.a.swap.reservations[0].status,'completed');
 draw();get('Charging bookings').onclick();draw();get('Daily charging slots');
 }finally{globalThis.document=old;}
});
