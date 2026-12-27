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

import {guidanceNarration,localSpeechVoice,createGuidanceSpeaker} from '../public/assistance.mjs';

test('narration includes displayed guidance and critical advice, not raw warning text',()=>{
 const r=triageIssue({description:'Smoke coming from my vehicle registration AB1234',color:'red'});
 const {text,lang}=guidanceNarration(r);
 assert.equal(lang,'en-IN');assert.match(text,/112|one one two/);assert.match(text,/not a live vehicle diagnosis/);
 assert.doesNotMatch(text,/AB1234/);
});
test('selects local matching language only, never a remote voice or wrong language',()=>{
 const remote={lang:'en-IN',localService:false},local={lang:'en-US',localService:true},other={lang:'te-IN',localService:true};
 assert.equal(localSpeechVoice([remote,local,other],'en-IN'),local);
 assert.equal(localSpeechVoice([remote,other],'en-IN'),null);
 assert.equal(localSpeechVoice([local,other],'te-IN'),other);
});
test('speaker is user-initiated, stoppable, completes cleanly and falls back without local voice',()=>{
 let queued=[],cancelCount=0,states=[];
 const synth={getVoices:()=>[{lang:'en-IN',localService:true}],speak:u=>queued.push(u),cancel:()=>cancelCount++};
 class Utterance{constructor(text){this.text=text;}}
 const controller=createGuidanceSpeaker({synthesis:synth,Utterance,onState:(a,t)=>states.push([a,t])});
 assert.equal(queued.length,0);
 assert.equal(controller.toggle({text:'Safety advice',lang:'en-IN'}),true);
 assert.equal(queued[0].text,'Safety advice');assert.equal(queued[0].voice.localService,true);
 assert.equal(states.at(-1)[0],true);controller.toggle({text:'Safety advice',lang:'en-IN'});
 assert.equal(cancelCount,1);assert.equal(states.at(-1)[0],false);
 queued[0].onend();assert.equal(states.at(-1)[1],'');
 controller.toggle({text:'Next',lang:'en-IN'});queued[1].onend();
 assert.equal(states.at(-1)[1],'Reading complete.');
 synth.getVoices=()=>[{lang:'en-IN',localService:false}];controller.toggle({text:'No local voice',lang:'en-IN'});
 assert.match(states.at(-1)[1],/No matching on-device/);assert.equal(queued.length,2);
 controller.stop();assert.equal(cancelCount,1);
});

import {createLocalDictation} from '../public/assistance.mjs';

test('dictation starts only on confirmed local recognition and appends final text',async()=>{
 let sessions=[],checks=[],texts=[],states=[];
 class Speech{
  static async available(options){checks.push(options);return options.langs[0]==='en-IN'?'available':'unavailable';}
  get processLocally(){return this.local;} set processLocally(value){this.local=value;}
  start(){sessions.push(this);} stop(){this.onend?.();} abort(){this.onend?.();}
 }
 const c=createLocalDictation({Speech,onText:t=>texts.push(t),onState:(a,t)=>states.push([a,t])});
 assert.equal(sessions.length,0);await c.toggle();assert.equal(sessions.length,1);
 assert.equal(sessions[0].processLocally,true);assert.equal(checks[0].processLocally,true);assert.equal(c.active,true);
 const partial=[{transcript:'partial'}];partial.isFinal=false;
 const final=[{transcript:'Battery warning'}];final.isFinal=true;
 sessions[0].onresult({resultIndex:0,results:[partial,final]});assert.deepEqual(texts,['Battery warning']);
 await c.toggle();assert.equal(c.active,false);assert.match(states.at(-1)[1],/Review the transcribed/);
});
test('dictation denies remote-only browser and cancels pending availability safely',async()=>{
 let started=0,states=[],resolve;
 class Legacy{start(){started++;}}
 const legacy=createLocalDictation({Speech:Legacy,onState:(a,t)=>states.push([a,t])});
 await legacy.toggle();assert.equal(started,0);assert.match(states.at(-1)[1],/unavailable/);
 class Speech{
  static available(){return new Promise(r=>resolve=r);}
  get processLocally(){return this.local;} set processLocally(value){this.local=value;}
  start(){started++;}
 }
 const local=createLocalDictation({Speech,onState:(a,t)=>states.push([a,t])});
 const task=local.toggle();local.cancel();resolve('available');await task;assert.equal(started,0);assert.equal(local.active,false);
});

test('downloadable local English pack requires an explicit download action, then a fresh mic tap',async()=>{
 let installs=[],starts=0,checks=[],packs=[],states=[],installed=false;
 class Speech{
  static async available(o){checks.push(o);return installed?'available':'downloadable';}
  static async install(o){installs.push(o);installed=true;return true;}
  get processLocally(){return this.local;} set processLocally(value){this.local=value;}
  start(){starts++;} abort(){}
 }
 const c=createLocalDictation({Speech,onPack:v=>packs.push(v),onState:(a,t)=>states.push([a,t])});
 await c.toggle();assert.equal(installs.length,0);assert.equal(starts,0);
 assert.equal(packs.at(-1).lang,'en-IN');assert.equal(checks[0].quality,'dictation');
 await c.installPack();assert.equal(installs.length,1);assert.deepEqual(installs[0],{langs:['en-IN'],processLocally:true,quality:'dictation'});
 assert.equal(starts,0);assert.equal(packs.at(-1),null);assert.match(states.at(-1)[1],/ready/);
 await c.toggle();assert.equal(starts,1);
});
