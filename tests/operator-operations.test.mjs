import test from 'node:test';
import assert from 'node:assert/strict';
import {listChargerPoints,seedOperatorBookings,bookingRows,transitionOperatorBooking,invoiceAmount,summarizeOperatorBookings,validateOperatorTariff,operatorMonthly,getOperatorOps} from '../public/operator-operations.mjs';
const a={id:'station-a',name:'A',connectors:[{type:'CCS2',power:'60kW',count:2},{type:'Type 2'}],status:'unknown'},b={id:'station-b',name:'B',connectors:[],status:'unknown'};
test('charger grid counts only known quantities and retains unknown directory status',()=>{
 const rows=listChargerPoints([a,b]);assert.equal(rows[0].knownCount,2);assert.equal(rows[0].examples.length,3);assert.equal(rows[0].unquantified,true);assert.equal(rows[0].station.status,'unknown');assert.equal(rows[1].examples.length,0);
});
test('bookings are filtered by selected station and persist stable IDs across filters',()=>{
 const now=Date.UTC(2026,11,30),ab=seedOperatorBookings([a,b],now);const filtered=bookingRows([b],{seedBookings:ab},now);assert.equal(filtered.length,2);assert.equal(filtered[0].stationId,b.id);assert.ok(filtered[0].id.startsWith('DEMO-'));assert.equal(bookingRows([b],{},now)[0].id,filtered[0].id);
 assert.equal(bookingRows([b],{seedBookings:seedOperatorBookings([a],now)},now).length,2);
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
