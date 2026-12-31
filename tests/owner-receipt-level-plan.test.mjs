import {test} from "node:test";
import assert from "node:assert/strict";
import {chargingReceipts,renderChargingReceiptHistory,BATTERY_LEVEL_KEY,savedBatteryLevel,storeBatteryLevel,renderCurrentBatteryLevel,createProfileWallet} from "../public/profile.mjs";
import {CHARGING_PLAN_KEY,defaultChargingPlan,normalizePlanArea,renderChargingPlan} from "../public/charging-plan.mjs";
import {WALLET_KEY,walletTopup,performWalletPayment,performOnlinePayment} from "../public/booking-extras.mjs";
import {createSession} from "../public/flow-tools.mjs";
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.hidden=false;this.textContent="";this.style={setProperty:(k,v)=>this.style[k]=v};this.classList={add:()=>{}};}
 set value(v){this._value=String(v);}
 get value(){return this._value??"";}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(key,value){this.attrs[key]=value;}
 getAttribute(k){return this.attrs[k];}
 addEventListener(key,handler){this["on"+key]=handler;}
 querySelector(tag){return find(this,n=>n.tag===tag);}
}
function find(root,p){if(p(root))return root;for(const child of root.children??[]){const match=find(child,p);if(match)return match;}return null;}
function data(ctx={},values={}){
 const storage=new Map(Object.entries(values));
 return {storage,ctx:{read:(k,fallback)=>storage.has(k)?JSON.parse(storage.get(k)):fallback,save:(k,v)=>{storage.set(k,JSON.stringify(v));return true;},toast:()=>{},getBookings:()=>[],...ctx}};
}
function withDOM(fn){const before=globalThis.document;globalThis.document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag)};try{fn();}finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}}
test("completed mock payments persist in the same ledger and history displays only unique valid settled receipts",()=>withDOM(()=>{
 const now=Date.now()-120000;
 const booking1=createSession({id:"abc-123",from:now,to:now+1800000,tariff:16,demo:true,stationName:"First charger",portName:"Port 1"},12,1,now);
 const booking2={...booking1,id:"abc-456",stationName:"Second charger"};
 const {ctx}=data({},{"cf-demo-bookings-v1":JSON.stringify([booking1,booking2]),[WALLET_KEY]:JSON.stringify(walletTopup([],[],500,now,"wallet-test"))});
 ctx.changeBooking=(old,next)=>ctx.save("cf-demo-bookings-v1",ctx.read("cf-demo-bookings-v1",[]).map(b=>b.id===old.id?next:b));
 const paid1=performWalletPayment(ctx,booking1);const paid2=performOnlinePayment(ctx,booking2);
 assert.equal(chargingReceipts([paid1,paid2,paid1,booking2,{...paid2,id:"cancelled",status:"cancelled"},{...paid1,id:"fake",receipt:{...paid1.receipt,total:NaN}}]).length,2);
 const root=new Element("div"),{toggle,history}=renderChargingReceiptHistory(root,ctx);
 assert.equal(history.hidden,true);toggle.onclick();assert.equal(history.hidden,false);
 assert.equal(toggle.getAttribute("aria-expanded"),"true");assert.ok(find(history,n=>n.textContent==="First charger"));assert.ok(find(history,n=>n.textContent==="Second charger"));assert.ok(find(history,n=>n.textContent==="EVFlow practice wallet"));assert.ok(find(history,n=>n.textContent==="Simulated online payment"));
 toggle.onclick();assert.equal(history.hidden,true);
 const second=renderChargingReceiptHistory(new Element("div"),ctx);second.toggle.onclick();assert.ok(find(second.history,n=>n.textContent==="First charger"));
}));
test("profile wallet is the same local wallet used for booking and doesn't add money merely by opening",()=>withDOM(()=>{
 const now=Date.now()-10000;
 const {ctx}=data({}, {[WALLET_KEY]:JSON.stringify(walletTopup([],[],500,now,"wallet-test"))});
 const {button,panel}=createProfileWallet(ctx);
 assert.equal(button.querySelector("strong").textContent,"₹500");assert.equal(panel.hidden,true);
 button.onclick();assert.equal(panel.hidden,false);assert.equal(button.getAttribute("aria-expanded"),"true");
 assert.ok(find(panel,n=>n.textContent==="EVFlow wallet"));assert.ok(find(panel,n=>n.textContent==="Demo funds added"));
 assert.equal(ctx.read(WALLET_KEY,[]).length,1);
 button.onclick();assert.equal(panel.hidden,true);
}));
test("manual battery percentage updates the 0–100 slider, survives reopening and is separate per selected vehicle",()=>withDOM(()=>{
 const first={type:"car",brand:"MG",model:"ZS EV"},second={...first,model:"Comet EV"};
 const {ctx}=data();const {slider,numeric,value,note}=renderCurrentBatteryLevel(new Element("section"),ctx,first);
 assert.equal(slider.min,"0");assert.equal(slider.max,"100");assert.equal(value.textContent,"—");
 slider.value="68";slider.oninput();assert.equal(value.textContent,"68%");assert.equal(numeric.value,"68");slider.onchange();
 assert.match(note.textContent,/saved/);assert.equal(savedBatteryLevel(ctx.read(BATTERY_LEVEL_KEY,{}),first),68);
 assert.equal(savedBatteryLevel(ctx.read(BATTERY_LEVEL_KEY,{}),second),null);
 assert.throws(()=>storeBatteryLevel({},first,101));
 const reopened=renderCurrentBatteryLevel(new Element("section"),ctx,first);
 assert.equal(reopened.slider.value,"68");assert.equal(reopened.numeric.value,"68");assert.equal(reopened.value.textContent,"68%");
 reopened.numeric.value="75";reopened.numeric.oninput();assert.equal(reopened.slider.value,"75");reopened.numeric.onchange();assert.equal(savedBatteryLevel(ctx.read(BATTERY_LEVEL_KEY,{}),first),75);
 reopened.numeric.value="101";reopened.numeric.oninput();reopened.numeric.onchange();assert.equal(savedBatteryLevel(ctx.read(BATTERY_LEVEL_KEY,{}),first),75);assert.equal(reopened.numeric.getAttribute("aria-invalid"),"true");
 reopened.slider.value="0";reopened.slider.oninput();reopened.slider.onchange();
 assert.equal(savedBatteryLevel(ctx.read(BATTERY_LEVEL_KEY,{}),first),0);
}));
test("charging plan accepts a typed operating area and reloads it without pretending rates are local verified tariffs",()=>withDOM(()=>{
 const {ctx}=data({getProfile:()=>({type:"auto"}),getOrigin:()=>({name:"Rajamahendravaram",actual:false})},{});const root=new Element("div");
 renderChargingPlan(root,ctx);
 const monthly=find(root,n=>n.className==="evwd-optional evwd-monthly");
 const area=find(monthly,n=>n.placeholder==="e.g. Rajanagaram, Rajahmundry or Kakinada");
 assert.equal(area.value,"Rajamahendravaram");area.value="  Rajanagaram,  AP  ";find(monthly,n=>n.tag==="form").oninput();
 assert.ok(find(root,n=>n.textContent==="Monthly energy forecast · Rajanagaram, AP"));
 find(root,n=>n.textContent==="Save plan on this device").onclick();
 const record=ctx.read(CHARGING_PLAN_KEY,{}).auto;assert.equal(record.area,"Rajanagaram, AP");assert.equal(record.dailyKm,defaultChargingPlan("auto").dailyKm);
 const reopened=new Element("div");renderChargingPlan(reopened,ctx);
 assert.equal(find(find(reopened,n=>n.className==="evwd-optional evwd-monthly"),n=>n.placeholder===area.placeholder).value,"Rajanagaram, AP");
 assert.equal(normalizePlanArea("రాజమహేంద్రవరం"),"రాజమహేంద్రవరం");assert.throws(()=>normalizePlanArea("x".repeat(81)));
}));
