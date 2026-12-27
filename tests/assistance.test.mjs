import {test} from 'node:test';
import assert from 'node:assert/strict';
import {triageIssue, manufacturerSource, assistanceCare} from '../public/assistance.mjs';

test('urgent warning prioritizes emergency even with charging words',()=>{
 const r=triageIssue({description:'Smoke coming while charging',color:'amber'});
 assert.equal(r.severity,'emergency');assert.match(r.steps.join(' '),/112/);
 assert.equal(assistanceCare([],null,null,r.category).length,0);
});
test('red unknown and overheating are stop-and-seek-help cases',()=>{
 for(const x of [{description:'unknown',color:'red'},{description:'Battery overheating'},{description:'Brakes not working'},{description:'HV Critical alert'}]){
  const r=triageIssue(x);assert.equal(r.severity,'stop');assert.match(r.steps.join(' '),/stop/i);
 }
});
test('depleted battery routes to recovery instead of driving or DIY',()=>{
 const r=triageIssue({description:'Ran out of charge',color:'amber'});assert.equal(r.severity,'recovery');
 assert.match(r.steps.join(' '),/roadside|recovery/i);
});
test('categories distinguish battery, charging, tyre, unknown without claimed diagnosis',()=>{
 for(const [description,category] of [['battery health','battery'],['charger unavailable','charging'],['tyre pressure','tyre'],['abs','brake'],['coolant','thermal'],['code xyz123','unknown']]){
  assert.equal(triageIssue({description}).category,category);
 }
});
test('Tata manual-specific result is restricted to exact model and year',()=>{
 const profile={type:'car',brand:'Tata'};
 const exact=triageIssue({description:'Critical Battery Malfunction',model:'Nexon EV',year:'2025',profile});
 assert.equal(exact.severity,'stop');assert.match(exact.source,/nexon-ev-owner-manual.pdf#page=141/);
 assert.equal(triageIssue({description:'Critical Battery Malfunction',model:'Tigor EV',year:'2025',profile}).source,null);
 assert.equal(triageIssue({description:'Critical Battery Malfunction',model:'Nexon EV',year:'2024',profile}).source,null);
});
test('manufacturer links scope to vehicle type, do not invent phone numbers',()=>{
 assert.equal(manufacturerSource({type:'bike',brand:'Ather'},'Rizta').rsa,'7676811777');
 assert.equal(manufacturerSource({type:'bus',brand:'Tata'},'bus'),null);
 assert.equal(manufacturerSource({type:'car',brand:'Mahindra'},'BE 6').modelSpecific,true);
 assert.equal(manufacturerSource({type:'car',brand:'Mahindra'},'unknown').manual,null);
 assert.equal(manufacturerSource({type:'car',brand:'__proto__'},''),null);
});
test('care listing filters by selected brand and restricts basic repair to tyres',()=>{
 const profile={type:'bike',brand:'Ather'},origin={lat:17,lon:81.8};
 const same={id:'a',kind:'service',brand:'Ather',vehicleTypes:['bike'],lat:17.002,lon:81.8};
 const wrong={...same,id:'b',brand:'Ola Electric'};
 const tyre={...same,id:'c',kind:'repair',jobs:['tyre fitting']};
 const other={...same,id:'d',kind:'repair',jobs:['routine service']};
 const places=[same,wrong,tyre,other];
 assert.deepEqual(assistanceCare(places,profile,origin,'battery').map(p=>p.id),['a']);
 assert.deepEqual(assistanceCare(places,profile,origin,'tyre').map(p=>p.id),['a','c']);
 assert.deepEqual(assistanceCare(places,profile,origin,'emergency'),[]);
});
