import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createSession,stopDemoSession,bookingState} from "../public/flow-tools.mjs";
import {walletLedger} from "../public/booking-extras.mjs";
import {
 demoUpiPay,performUpiPayment,paymentMethodLabel,completeDemoRefund,refundRows,
 PRIVATE_CHARGER_KEY,CHARGE_ISSUE_KEY,saveChargerDraft,modifyChargerDraft,saveIssueDraft,modifyIssueDraft,
 renderPrivateSharing,renderIssueReports,renderRefundTracker
} from "../public/owner-network.mjs";

const at=Date.now()-180000;
const session=createSession({id:"session-1",stationName:"Sample listed station",from:at,to:at+1800000,tariff:18,demo:true},12,1,at);
const stopped=stopDemoSession(session,at+30000);
const checkoutCtx=booking=>{
 let bookings=[booking];
 return {getBookings:()=>bookings,read:(k,fallback)=>k==="cf-demo-bookings-v1"?bookings:fallback,changeBooking:(old,next)=>{bookings=bookings.map(b=>b.id===old.id?next:b);return true;},toast:()=>{}};
};
test("direct UPI saves only final metered practice bill without wallet or payment account",()=>{
 const ctx=checkoutCtx(stopped),paid=performUpiPayment(ctx,stopped);
 assert.equal(paid.receipt.method,"upi");assert.equal(paymentMethodLabel(paid.receipt),"Direct UPI (simulation)");
 assert.equal(paid.receipt.total,108);assert.equal(paid.receipt.energyKwh,6);
 assert.equal(paid.receipt.refund,undefined);assert.equal(walletLedger([],ctx.getBookings()).balance,0);
 assert.equal(bookingState(paid),"paid");
 assert.throws(()=>performUpiPayment(ctx,stopped),/completes/);
 assert.throws(()=>demoUpiPay(session,{now:at+500}),/completes/);
 assert.throws(()=>demoUpiPay(session,{prepay:true,now:at+60000}),/early-stop/);
});
test("sample prepayment and refund reconcile with early-stop bill and cannot be repeated",()=>{
 const paid=demoUpiPay(stopped,{prepay:true,now:at+60000});
 assert.deepEqual(paid.receipt.refund,{amount:108,status:"pending",requestedAt:at+60000,demo:true});
 assert.equal(paid.receipt.authorizedTotal,216);assert.equal(paid.receipt.total,108);
 assert.equal(refundRows([paid,paid]).length,1);
 const settled=completeDemoRefund(paid,at+65000);assert.equal(settled.receipt.refund.status,"completed");
 assert.equal(settled.receipt.total,paid.receipt.total);assert.equal(bookingState(settled),"paid");
 assert.throws(()=>completeDemoRefund(settled),/no pending/);
 assert.equal(refundRows([{...paid,receipt:{...paid.receipt,refund:{...paid.receipt.refund,amount:999}}}]).length,0);
 assert.equal(walletLedger([], [settled]).balance,0);
 const immediate=demoUpiPay(stopDemoSession(session,at),{prepay:true,now:at});
 assert.equal(immediate.receipt.total,0);assert.equal(immediate.receipt.refund.amount,216);
});
const draft={name:"Office charger",area:"Rajahmundry",connector:"Type 2",power:7.4,price:12,access:"Appointment only",start:"09:00",end:"18:00",permission:true};
test("private sharing remains a local, reversible listing without map address or identity data",()=>{
 const rows=saveChargerDraft([],{...draft,lat:17.0,lon:81.8,address:"private address",contact:"private phone"},{id:"home-1",now:at});
 assert.equal(rows[0].status,"draft-ready");assert.equal(rows[0].demo,true);assert.equal(rows[0].lat,undefined);assert.equal(rows[0].address,undefined);assert.equal(rows[0].contact,undefined);
 const paused=modifyChargerDraft(rows,"home-1","pause",at+100);
 const edited=saveChargerDraft(paused,{...draft,price:15},{editId:"home-1",id:"new",now:at+200});
 assert.equal(edited[0].id,"home-1");assert.equal(edited[0].status,"paused");assert.equal(edited[0].price,15);assert.equal(edited[0].createdAt,at);
 const resumed=modifyChargerDraft(edited,"home-1","resume",at+300);assert.equal(resumed[0].status,"draft-ready");
 assert.deepEqual(modifyChargerDraft(resumed,"home-1","remove",at+400),[]);
 assert.throws(()=>saveChargerDraft([],{...draft,permission:false}),/permission/);
 assert.throws(()=>saveChargerDraft([],{...draft,power:-1}),/power/);
 assert.throws(()=>saveChargerDraft([],{...draft,start:"21:00"}),/opening/);
 assert.throws(()=>saveChargerDraft([],{...draft,connector:"Unknown"}),/connector/);
});
const issue={company:"Sample CPO",scope:"charger",station:"Listed Station",charger:"Bay 02",category:"Payment or refund issue",description:"The charging session ended unexpectedly.",consent:true};
test("report either charging company or charger; drafts retain history, and never imply operator resolution",()=>{
 const first=saveIssueDraft([],issue,{id:"issue-1",now:at});
 const company=saveIssueDraft(first,{...issue,scope:"company",category:"Company support issue"},{id:"issue-2",now:at+1});
 assert.equal(company[0].company,"Sample CPO");assert.equal(company[0].station,"");assert.equal(company[0].charger,"");assert.equal(company[1].charger,"Bay 02");
 assert.equal(company[0].status,"local-draft");assert.equal(company[0].demo,true);
 const resolved=modifyIssueDraft(company,"issue-2","resolve",at+300);assert.equal(resolved[0].status,"resolved-locally");
 assert.equal(modifyIssueDraft(resolved,"issue-2","reopen",at+400)[0].status,"local-draft");
 assert.equal(modifyIssueDraft(resolved,"issue-1","remove",at+400).length,1);
 assert.throws(()=>saveIssueDraft([],{...issue,company:"",scope:"company"}),/company/);
 assert.throws(()=>saveIssueDraft([],{...issue,station:""}),/Station/);
 assert.throws(()=>saveIssueDraft([],{...issue,consent:false}),/Confirm/);
 assert.throws(()=>saveIssueDraft([],{...issue,photo:"https://example.com/image.png"}),/photo/);
});

class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value="";this.classList={add:()=>{},toggle:()=>{}};}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(key,value){this.attrs[key]=value;}
}
function find(root,pred){if(pred(root))return root;for(const child of root.children??[]){const result=find(child,pred);if(result)return result;}}
const valueFor=(root,label)=>find(root,n=>n.tag==="label"&&n.textContent===label)?.children[0];
const text=(root,label)=>find(root,n=>n.textContent===label);
const formOf=root=>find(root,n=>n.tag==="form");
const consentOf=root=>find(root,n=>n.tag==="input"&&n.type==="checkbox");
function memoryCtx(){
 const storage=new Map();
 return {read:(k,f)=>storage.has(k)?JSON.parse(storage.get(k)):f,save:(k,v)=>{storage.set(k,JSON.stringify(v));return true;},toast:()=>{},getStations:()=>[{id:"listed-1",name:"Example directory station",operator:"Sample CPO"}]};
}
async function withDOM(task){
 const prev=globalThis.document;globalThis.document={createElement:tag=>new Element(tag)};
 try{return await task();}finally{if(prev===undefined)delete globalThis.document;else globalThis.document=prev;}
}
test("owner charger sharing form saves, edits and pauses through the existing Bookings tool",()=>withDOM(async()=>{
 const ctx=memoryCtx();
 let root=renderPrivateSharing(ctx);
 valueFor(root,"Charger nickname").value="My charger";valueFor(root,"City / broad area").value="Kakinada";consentOf(root).checked=true;
 formOf(root).onsubmit({preventDefault(){}});
 assert.equal(ctx.read(PRIVATE_CHARGER_KEY,[]).length,1);assert.ok(text(root,"READY DRAFT · NOT PUBLIC"));
 text(root,"Pause draft").onclick();assert.ok(text(root,"PAUSED · PRIVATE"));
 text(root,"Edit").onclick();valueFor(root,"Example tariff (₹/kWh)").value="11";consentOf(root).checked=true;formOf(root).onsubmit({preventDefault(){}});
 root=renderPrivateSharing(ctx);assert.equal(ctx.read(PRIVATE_CHARGER_KEY,[])[0].price,11);assert.ok(text(root,"PAUSED · PRIVATE"));
}));
test("station and company issue reporting form saves selected scope and preserves local status after reload",()=>withDOM(async()=>{
 const ctx=memoryCtx();let root=renderIssueReports(ctx,{company:"Sample CPO",stationName:"Example station",portName:"Bay 2"});
 assert.equal(valueFor(root,"Charging station").value,"Example station");
 valueFor(root,"What went wrong?").value="The cable lock did not release.";consentOf(root).checked=true;
 await formOf(root).onsubmit({preventDefault(){}});
 assert.equal(ctx.read(CHARGE_ISSUE_KEY,[])[0].charger,"Bay 2");assert.ok(text(root,"NOT SUBMITTED · LOCAL DRAFT"));
 const scope=valueFor(root,"Report about");scope.value="company";scope.onchange();
 assert.equal(valueFor(root,"Charging station").required,false);
 valueFor(root,"What went wrong?").value="The company support was unavailable.";consentOf(root).checked=true;
 await formOf(root).onsubmit({preventDefault(){}});
 assert.equal(ctx.read(CHARGE_ISSUE_KEY,[])[0].station,"");
 root=renderIssueReports(ctx);assert.ok(text(root,"Company-level issue"));
 text(root,"Mark resolved by me").onclick();assert.ok(text(root,"RESOLVED BY YOU · LOCAL"));
}));
test("refund tracker transitions pending to complete via booking ledger and actual direct checkout is wired",()=>withDOM(async()=>{
 const booking=demoUpiPay(stopped,{prepay:true,now:at+60000}),ctx=checkoutCtx(booking);
 let root;const refresh=()=>root=renderRefundTracker(ctx,refresh);refresh();
 assert.ok(text(root,"PENDING · SIMULATION"));await text(root,"Complete refund simulation").onclick();
 assert.ok(text(root,"COMPLETED · SIMULATION"));
 assert.equal(ctx.getBookings()[0].receipt.refund.status,"completed");
 const js=readFileSync(new URL("../public/journey.mjs",import.meta.url),"utf8"),app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");
 assert.match(js,/Pay directly with UPI \(demo\)/);assert.match(js,/Simulate UPI prepayment \+ refund/);
 assert.match(app,/ownerPanel:"report",stationName:s.name/);
 assert.match(app,/cf-private-charger-drafts-v1/);assert.match(app,/cf-charge-issue-drafts-v1/);
}));
