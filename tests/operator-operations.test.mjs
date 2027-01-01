import test from 'node:test';
import assert from 'node:assert/strict';
import {listChargerPoints,seedOperatorBookings,bookingRows,transitionOperatorBooking,invoiceAmount,summarizeOperatorBookings,validateOperatorTariff,operatorMonthly,getOperatorOps} from '../public/operator-operations.mjs';
const a={id:'station-a',name:'A',connectors:[{type:'CCS2',power:'60kW',count:2},{type:'Type 2'}],status:'unknown'},b={id:'station-b',name:'B',connectors:[],status:'unknown'};
test('charger grid counts only known quantities and retains unknown directory status',()=>{
 const rows=listChargerPoints([a,b]);assert.equal(rows[0].knownCount,2);assert.equal(rows[0].examples.length,3);assert.equal(rows[0].unquantified,true);assert.equal(rows[0].station.status,'unknown');assert.equal(rows[1].examples.length,0);
});
test('bookings are filtered by selected station and persist stable IDs across filters',()=>{
 const now=Date.UTC(2026,11,30),ab=seedOperatorBookings([a,b],now);const filtered=bookingRows([b],{seedBookings:ab},now);assert.equal(filtered.length,11);assert.equal(filtered[0].stationId,b.id);assert.ok(filtered[0].id.startsWith('DEMO-'));assert.equal(bookingRows([b],{},now)[0].id,filtered[0].id);
 assert.equal(bookingRows([b],{seedBookings:seedOperatorBookings([a],now)},now).length,11);
 assert.equal(bookingRows([],{},now).length,0);
});
test('booking lifecycle prevents duplicate completion and charges snapshotted tariff only',()=>{
 const p={status:'pending',energy:12,tariff:18};const confirmed={...p,...transitionOperatorBooking(p,'confirmed',20)};assert.equal(confirmed.tariff,20);
 const charging={...confirmed,...transitionOperatorBooking(confirmed,'charging',99)};assert.equal(invoiceAmount(charging),0);
 const complete={...charging,...transitionOperatorBooking(charging,'completed',99)};assert.equal(invoiceAmount(complete),240);assert.throws(()=>transitionOperatorBooking(complete,'completed',20));
 assert.throws(()=>transitionOperatorBooking(p,'completed',20));const cancelled={...p,...transitionOperatorBooking(p,'cancelled')};assert.equal(invoiceAmount(cancelled),0);assert.equal(summarizeOperatorBookings([p,charging,complete,cancelled]).total,240);
});
test('valid tariff accepts bounded draft values and rejects invalid values',()=>{
 assert.deepEqual(validateOperatorTariff('18.25','2'),{energy:18.25,idle:2});for(const input of [['',2],[-1,2],[2000,2],[18,101],[NaN,2]])assert.throws(()=>validateOperatorTariff(...input));assert.deepEqual(getOperatorOps({operations:{tariff:{energy:7}}},'A'),{tariff:{energy:7}});
});
test('monthly example data is deterministic by period and selected site and never nonzero for empty scope',()=>{
 const now=Date.UTC(2026,11,30),x=operatorMonthly([a],'2026-12',[],now);assert.deepEqual(x,operatorMonthly([a],'2026-12',[],now));assert.notDeepEqual(x,operatorMonthly([a,b],'2026-12',[],now));assert.equal(x.weeks.reduce((s,v)=>s+v,0),x.sessions);assert.equal(operatorMonthly([],'2026-12',[],now).revenue,0);assert.throws(()=>operatorMonthly([a],'2026-99',[],now));
 const completed={status:'completed',energy:10,tariff:20};const y=operatorMonthly([a],'2026-12',[completed],now);assert.equal(y.revenue-x.revenue,200);
});

import {stationPointSnapshot,previousOperatorMonth,renderOperatorOperations,operationStations,demoBayPoints,energyStatistics,monthlyEnergyHistory} from '../public/operator-operations.mjs';
test('bay display follows reservation state instead of random occupancy lights',()=>{
 const point=listChargerPoints([a])[0].examples[0];
 const pending={id:'demo-a',stationId:a.id,pointId:point.id,status:'pending',slot:'09:00',energy:10,tariff:18};
 let snapshot=stationPointSnapshot(a,[pending])[0];
 assert.equal(snapshot.status,'available');assert.equal(snapshot.queue.length,1);
 const confirmed={...pending,...transitionOperatorBooking(pending,'confirmed')};
 snapshot=stationPointSnapshot(a,[confirmed])[0];assert.equal(snapshot.status,'reserved');assert.equal(snapshot.queue.length,0);
 const charging={...confirmed,...transitionOperatorBooking(confirmed,'charging')};
 assert.equal(stationPointSnapshot(a,[charging])[0].status,'charging');
 const complete={...charging,...transitionOperatorBooking(charging,'completed')};
 assert.equal(stationPointSnapshot(a,[complete])[0].status,'available');
 assert.equal(a.status,'unknown');
});
test('daily series and weekly breakdown reconcile with all selected-month totals',()=>{
 const now=Date.UTC(2026,11,30);
 const x=operatorMonthly([a],'2026-12',[{date:'2026-12-02',status:'completed',energy:10,tariff:20}],now);
 assert.equal(x.daily.length,31);
 assert.equal(x.daily.reduce((sum,d)=>sum+d.sessions,0),x.sessions);
 assert.equal(x.periods.reduce((sum,d)=>sum+d.energy,0),x.energy);
 assert.equal(x.periods.reduce((sum,d)=>sum+d.revenue,0),x.revenue);
 assert.equal(x.added,1);assert.equal(previousOperatorMonth('2026-01'),'2025-12');
 assert.equal(operatorMonthly([a],'2024-02',[],now).daily.length,29);
});
test('booking entry renders animated SVG bays, slots, queue and nested subscription drafts; statistics entry renders chart and table',()=>{
 class Elem {constructor(tag){this.tagName=tag;this.children=[];this.textContent='';this.style={};this.value='';this.classList={add(){},toggle(){}};}
 append(...els){this.children.push(...els);if(this.tagName==='select'&&!this.value)this.value=els[0]?.value||'';}
 setAttribute(k,v){this[k]=v;}replaceChildren(...els){this.children=els;}}
 const prior=globalThis.document;
 globalThis.document={createElement:tag=>new Elem(tag),createElementNS:(_ns,tag)=>new Elem(tag)};
 try{
   const state={},ctx={stations:[a,b],state,provider:'Example',update:p=>Object.assign(state,p)};
   const flatten=n=>[n,...n.children.flatMap(flatten)];
   const root=new Elem('root');renderOperatorOperations(root,ctx,'bookings');let nodes=flatten(root);
   assert.ok(nodes.some(n=>n.tagName==='svg'));assert.ok(nodes.some(n=>n.textContent.includes('Daily charging slots')));assert.ok(nodes.some(n=>n.textContent.includes('Waiting queue')));assert.ok(nodes.some(n=>n.textContent==='Subscription plans'));assert.ok(nodes.some(n=>n.textContent==='Monthly energy'));assert.equal(nodes.filter(n=>n.className?.startsWith('opx-monthly-energy-column')).length,0);assert.ok(nodes.some(n=>n.textContent==='View monthly energy →'));assert.ok(!nodes.some(n=>n.textContent==='Monthly energy plans'));assert.equal(nodes.filter(n=>n.className?.startsWith('opx-slot opx-slot-')).length,12);assert.equal(nodes.filter(n=>n.className==='opx-slot opx-slot-pending').length,2);assert.equal(nodes.filter(n=>n.className==='opx-queue-item').length,2);
   const search=nodes.find(n=>n['aria-label']==='Search booking station choices'),stationSelect=nodes.find(n=>n['aria-label']==='Booking station');assert.ok(search&&stationSelect);search.value='B';search.oninput();assert.equal(stationSelect.value,a.id);assert.equal(stationSelect.children.length,2);search.value='no results';search.oninput();assert.equal(stationSelect.children.length,1);assert.equal(stationSelect.value,a.id);
   const stats=new Elem('root');renderOperatorOperations(stats,ctx,'statistics');nodes=flatten(stats);
   assert.ok(nodes.some(n=>n.tagName==='table'));assert.ok(nodes.some(n=>n.textContent==='Energy consumption trend'));assert.ok(nodes.some(n=>n.textContent==='SELECTED MONTH CHANGE'));assert.equal(nodes.filter(n=>n.className?.startsWith('opx-monthly-energy-column')).length,12);assert.ok(!nodes.some(n=>/revenue|invoice|earnings/i.test(n.textContent)));const select=nodes.find(n=>n.tagName==='select');select.value='daily';select.onchange();assert.ok(flatten(stats).filter(n=>n.className==='opx-energy-column').length>=28);
   const removed=new Elem('root');renderOperatorOperations(removed,ctx,'points');assert.equal(removed.children.length,0);
 }finally{globalThis.document=prior;}
});

test('complete seeded simulation has all four bay states and a populated queue, even for a station with no connector data',()=>{
 const now=Date.UTC(2026,11,31),rows=seedOperatorBookings([b],now),points=stationPointSnapshot(b,rows);
 assert.equal(points.length,4);assert.deepEqual(points.map(p=>p.status),['charging','available','reserved','offline']);
 assert.equal(points[0].queue.length,2);assert.equal(points[3].queue.length,0);assert.ok(points.every(p=>p.illustrative));
 assert.ok(demoBayPoints(b).every(p=>p.specification==='Fictional sample connector'));
 assert.equal(rows.filter(r=>r.status==='completed').length,4);assert.ok(summarizeOperatorBookings(rows).total>0);
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.equal(b.connectors.length,0);
});
test('fallback scope is fictitious only when there are no real public stations',()=>{
 const fake={id:'demo-x',name:'Sample hub',demo:true,connectors:[]},bad={id:'bad'};
 assert.deepEqual(operationStations({stations:[a],demoStations:[fake,bad]}),[a]);
 assert.deepEqual(operationStations({stations:[],demoStations:[fake,bad]}),[fake]);
 assert.ok(operatorMonthly(operationStations({stations:[],demoStations:[fake]}),'2026-12').revenue>0);
});

test('energy KPIs reflect actual series sums and select peak by energy',()=>{
 const s={daily:[{day:1,energy:8,sessions:8},{day:2,energy:12,sessions:1}],energy:20,sessions:9};
 assert.deepEqual(energyStatistics(s),{total:20,average:10,peakDay:2,peakEnergy:12,perSession:2.22});
 assert.deepEqual(energyStatistics({daily:[],energy:0,sessions:0}),{total:0,average:0,peakDay:null,peakEnergy:0,perSession:0});
});

test('monthly energy history covers twelve consecutive months, reconciles with monthly consumption and stays company-scoped',()=>{
 const now=Date.UTC(2026,11,31),end='2026-12',months=monthlyEnergyHistory([a],{},end,now);
 assert.equal(months.length,12);assert.equal(months[0].month,'2026-01');assert.equal(months.at(-1).month,end);assert.equal(months.at(-1).energy,operatorMonthly([a],end,bookingRows([a],{},now),now).energy);
 assert.deepEqual(months,monthlyEnergyHistory([a],{},end,now));assert.notDeepEqual(months,monthlyEnergyHistory([a,b],{},end,now));
 assert.ok(monthlyEnergyHistory([],{},end,now).every(x=>x.energy===0));assert.throws(()=>monthlyEnergyHistory([a],{},'2027-01',now));assert.equal(monthlyEnergyHistory([a],{},'2026-02',now)[0].month,'2025-03');
});

test('each station in a long list has consistent example bookings in the aggregate and selected scope',()=>{
 const stations=Array.from({length:12},(_,i)=>({...a,id:'long-'+i,name:'Long '+i}));
 const now=Date.UTC(2026,11,30),all=bookingRows(stations,{},now),single=bookingRows([stations[11]],{},now);
 assert.equal(all.length,stations.length*11);assert.deepEqual(all.filter(r=>r.stationId===stations[11].id),single);
});