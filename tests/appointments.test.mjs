import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {istDateKey,addDays,dailyHours,openingState,appointmentSlots,saveAppointment,preferredAppointment} from "../public/appointments.mjs";
const data=JSON.parse(readFileSync(new URL("../public/care-data.json",import.meta.url),"utf8"));
const p=data.places.find(x=>x.id==="tata-275822"),ather=data.places.find(x=>x.id==="ather-243"),ola=data.places.find(x=>x.brand==="Ola Electric"),bike={type:"bike",brand:"Ather"};
const now=Date.parse("2026-12-27T16:00:00+05:30");
test("published weekly business hours preserved, including explicit closed days",()=>{
 assert.ok(data.places.filter(x=>x.hours).length>=150);
 assert.deepEqual(dailyHours(p,"2026-12-27"),[["10:00","19:00"]]);
 assert.deepEqual(dailyHours(ather,"2026-12-27"),[["09:30","18:30"]]);
 const kakinada=data.places.find(x=>x.id==="ather-356");assert.deepEqual(dailyHours(kakinada,"2026-12-30"),[["09:30","18:30"]]);
 assert.equal(dailyHours(ola,"2026-12-27"),null);
 assert.equal(openingState(p,now).state,"open");
 assert.equal(openingState(p,Date.parse("2026-12-27T19:05:00+05:30")).state,"closed");
 assert.equal(openingState(ather,now).state,"open");
});
test("IST date boundary is correct independent of browser timezone",()=>{
 assert.equal(istDateKey(Date.parse("2026-12-27T18:40:00Z")),"2026-12-28");
 assert.equal(addDays("2026-12-31",1),"2027-01-01");
});
test("future slots stay within published times and exclude closed dates",()=>{
 const slots=appointmentSlots(p,"2026-12-27",[],now);
 assert.equal(slots.length,6);
 assert.equal(slots[0].from,now);
 assert.equal(slots.at(-1).to,Date.parse("2026-12-27T19:00:00+05:30"));
 assert.equal(appointmentSlots(ather,"2026-12-27",[],now).length,5);
 assert.equal(appointmentSlots(ola,"2026-12-27",[],now),null);
 assert.deepEqual(appointmentSlots(p,"2027-02-01",[],now),[]);
});
test("appointments are local demo records; overlapping, past and closed-hour requests are rejected",()=>{
 const a=saveAppointment([],ather,bike,{date:"2026-12-28",time:"10:00",job:"Routine servicing"},now);
 assert.equal(a.demo,true);assert.equal(a.hoursConfirmed,true);assert.equal(a.placeId,ather.id);assert.equal(a.brand,"Ather");
 assert.throws(()=>saveAppointment([a],ather,bike,{date:"2026-12-28",time:"10:00",job:"Routine servicing"},now),/published opening hours|already/);
 assert.throws(()=>preferredAppointment(ather,"2026-12-27","18:30",[],now),/published opening hours/);
 assert.throws(()=>preferredAppointment(p,"2026-12-27","15:00",[],now),/future/);
 assert.throws(()=>preferredAppointment(p,"2026-12-28","19:00",[],now),/published opening hours/);
 assert.throws(()=>preferredAppointment(p,"2026-12-28","10:10",[],now),/half-hour/);
 const preference=saveAppointment([],ola,{type:"bike",brand:"Ola Electric"},{date:"2026-12-28",time:"10:00",job:"Routine servicing"},now);
 assert.equal(preference.hoursConfirmed,false);
});
test("unknown or missing hours never become available published windows",()=>{
 const place={hours:{"1":[["09:00","12:00"],["13:00","18:00"]]}};
 const slots=appointmentSlots(place,"2026-12-28",[],now);
 assert.ok(!slots.some(x=>x.from>=Date.parse("2026-12-28T12:00:00+05:30")&&x.from<Date.parse("2026-12-28T13:00:00+05:30")));
 assert.equal(appointmentSlots(place,"2026-12-29",[],now),null);
});
test("top-bar Near me removed; geolocation and recenter retained",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8"),js=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.doesNotMatch(html,/id="locate"/);assert.doesNotMatch(js,/\$\("locate"\)/);
 assert.match(html,/id="recenter"/);assert.match(js,/watchPosition/);assert.match(js,/requestLocation\(\)/);
 assert.match(html,/id="appointments-dialog"/);
});

test("minimal top bar no longer advertises demo controls but preserves honest booking labels",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8"),js=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.doesNotMatch(html,/id="demo-button"|DEMO STATUS|STATION MAP/);
 assert.doesNotMatch(js,/\$\("demo-button"\)/);
 assert.doesNotMatch(html,/id="theme-toggle"/);assert.match(html,/id="profile-open"/);assert.match(html,/id="install-app"/);
 assert.doesNotMatch(html,/id="appointments-open"|id="care-status"/);assert.doesNotMatch(js,/\$\("appointments-open"\)|\$\("care-status"\)/);assert.match(js,/openAppointments:showMyAppointments/);assert.match(js,/Confirm demo reservation/);
 assert.match(js,/Save demo appointment/);assert.match(js,/No real-time charger connection/);
});

test("only a past demo service appointment can be explicitly completed", async()=>{
 const {completeDemoAppointment}=await import("../public/appointments.mjs");
 const v={id:"visit",demo:true,from:100,to:200};
 assert.throws(()=>completeDemoAppointment([v],"visit",199));
 assert.throws(()=>completeDemoAppointment([{...v,demo:false}],"visit",300));
 const result=completeDemoAppointment([v],"visit",300);
 assert.equal(result[0].completedAt,300);
 assert.equal(v.completedAt,undefined);
 assert.deepEqual(completeDemoAppointment(result,"visit",500),result);
});


test("saved demo slot opens the bookings view",()=>{
 const js=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.match(js,/Demo reservation saved\. No real charger has been booked\."\);showFeature\("bookings",\{reservationId:b.id\}\)/);
});

test("appointment reason, explicit completion note and cancellation persist without blocking released slots",async()=>{
 const {completeDemoAppointment,cancelDemoAppointment,classifyVisit}=await import("../public/appointments.mjs");
 const a=saveAppointment([],ather,bike,{date:"2026-12-28",time:"10:00",job:"Battery diagnostics",reason:"  Battery warning  "},now);
 assert.equal(a.reason,"Battery warning");
 assert.equal(classifyVisit(a,now),"scheduled");
 const cancelled=cancelDemoAppointment([a],a.id,now);
 assert.equal(classifyVisit(cancelled[0],now),"cancelled");assert.equal(cancelled[0].reason,"Battery warning");
 assert.doesNotThrow(()=>saveAppointment(cancelled,ather,bike,{date:"2026-12-28",time:"10:00",job:"Routine servicing"},now));
 assert.throws(()=>completeDemoAppointment(cancelled,a.id,a.to+1),/past demo/);
 assert.equal(classifyVisit(a,a.to+1),"unconfirmed");
 const completed=completeDemoAppointment([a],a.id,a.to+1,"Technician checked warning");
 assert.equal(classifyVisit(completed[0],a.to+2),"completed");assert.equal(completed[0].completionNote,"Technician checked warning");
 const amended=completeDemoAppointment(completed,a.id,a.to+2,"Recorded battery inspection");
 assert.equal(amended[0].completionNote,"Recorded battery inspection");assert.equal(amended[0].completedAt,completed[0].completedAt);
 assert.throws(()=>saveAppointment([],ather,bike,{date:"2026-12-28",time:"10:00",job:"Battery diagnostics",reason:"x".repeat(301)},now),/300/);
});
test("profile appointment shortcut routes directly into Service & repair and history renders actual records/reasons/statuses",async()=>{
 const {renderAppointmentHistory,completeDemoAppointment}=await import("../public/appointments.mjs");
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.textContent="";}
  append(...x){this.children.push(...x);}
  replaceChildren(...x){this.children=x;}
 }
 const doc=globalThis.document;
 globalThis.document={createElement:t=>new Node(t)};
 const find=(node,p)=>p(node)?node:node.children.map(n=>find(n,p)).find(Boolean);
 const today=Date.now(),past={id:"old",demo:true,from:today-600000,to:today-300000,brand:"MG",placeName:"Test Garage",job:"Motor inspection",reason:"Noise during acceleration"},current={id:"next",demo:true,from:today+300000,to:today+600000,placeName:"Test Workshop",brand:"MG",job:"Battery diagnostics"};
 let records=[past,current],routed=[];
 try{
  const container=new Node("main");
  const ctx={getAppointments:()=>records,showFeature:(...arg)=>routed.push(arg),completeAppointment:(a,note)=>{records=completeDemoAppointment(records,a.id,Date.now(),note);return true;}};
  renderAppointmentHistory(container,ctx,{profileShortcut:true});
  assert.ok(find(container,n=>n.textContent==="Requested service: Motor inspection"));
  assert.ok(find(container,n=>n.textContent==="Reason for visit: Noise during acceleration"));
  assert.ok(find(container,n=>n.textContent==="Test Garage"));assert.ok(find(container,n=>n.textContent==="Past · unconfirmed"));
  assert.equal(find(container,n=>n.textContent==="Visit note: "),undefined);
  find(container,n=>n.textContent==="Manage appointments").onclick();
  assert.deepEqual(routed,[["care",{tab:"repair",focusHistory:true}]]);
  const form=find(container,n=>n.tag==="form");find(form,n=>n.tag==="textarea").value="Owner recorded workshop check";
  await form.onsubmit({preventDefault(){}});
  assert.ok(find(container,n=>n.textContent==="Completed (local)"));
  assert.ok(find(container,n=>n.textContent==="Visit note: Owner recorded workshop check"));
  const careRoot=new Node("div");renderAppointmentHistory(careRoot,ctx);
  assert.ok(find(careRoot,n=>n.textContent==="Visit note: Owner recorded workshop check"));
  assert.equal(find(careRoot,n=>n.textContent==="Manage appointments"),undefined);
 }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc;}
});

test("map appointment shortcut enters the shared service-repair history rather than the obsolete modal",()=>{
 const js=readFileSync(new URL("../public/app.js",import.meta.url),"utf8"),start=js.indexOf("function showMyAppointments(){"),end=js.indexOf('$("appointments-close")',start);
 assert.match(js.slice(start,end),/showFeature\("care",\{tab:"repair",focusHistory:true\}\)/);assert.doesNotMatch(js.slice(start,end),/showModal\(/);
 assert.match(js,/all.onclick=showMyAppointments/);
});
