import {renderVehicleVisual,vehicleHealthDemo} from "./vehicle-visual.mjs";
import {planTypes,CHARGING_PLAN_KEY,calculateChargingPlan} from "./charging-plan.mjs";
import {makeWalletButton,renderWallet,currentWallet,money as walletMoney} from "./booking-extras.mjs";
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const OWNER_KEY="cf-owner-v1";
const typeLabels={car:"Car / SUV",bike:"Bike / scooter",auto:"Auto / e-rickshaw",bus:"Bus",truck:"Truck / commercial EV"};
export function profileSpend(bookings=[]){
 // Never treat a cancelled, unfinished booking or a listed tariff as a payment.
 // Accept explicit settlement records from the demo charging ledger, when available.
 let amount=0,count=0,energy=0;
 for(const item of Array.isArray(bookings)?bookings:[]){
  if(!item||item.cancelled||item.status==="cancelled")continue;
  const state=String(item.paymentStatus??item.payment?.status??item.receipt?.status??"").toLowerCase();
  const settled=state==="paid"||state==="settled"||state==="demo_paid"||item.payment?.paid===true||item.receipt?.paid===true||(item.receipt?.demo===true&&Number.isFinite(item.receipt?.paidAt));
  if(!settled)continue;
  const price=item.amountPaid??item.demoAmountPaid??item.payment?.amount??item.payment?.amountPaid??item.receipt?.total??item.receipt?.amount;
  if(typeof price!=="number"||!Number.isFinite(price)||price<0)continue;
  amount+=price;count+=1;
  const kwh=item.energyKwh??item.receipt?.energyKwh??item.payment?.energyKwh;
  if(typeof kwh==="number"&&Number.isFinite(kwh)&&kwh>=0)energy+=kwh;
 }
 return {amount,count,energy};
}
const monthKey=t=>{try{return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).format(t);}catch{return "";}}
export function monthlySpend(bookings=[],now=Date.now(),months=6){
 const date=new Date(now+5.5*60*60*1000);
 const buckets=Array.from({length:months},(_,i)=>{
  const at=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-months+1+i,1);
  return {key:monthKey(at),label:new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",month:"short",year:"2-digit"}).format(at),amount:0,count:0};
 });
 for(const b of Array.isArray(bookings)?bookings:[]){
  if(!b||b.cancelled||b.status==="cancelled"||!b.receipt?.demo||!Number.isFinite(b.receipt.paidAt)||b.receipt.paidAt>now||typeof b.receipt.total!=="number"||!Number.isFinite(b.receipt.total)||b.receipt.total<0)continue;
  const bucket=buckets.find(x=>x.key===monthKey(b.receipt.paidAt));if(bucket){bucket.amount+=b.receipt.total;bucket.count++;}
 }
 return buckets;
}
// Deterministic fictional profile examples; never written into the receipt
// store and never included in recorded activity or dashboard analytics.
export function exampleChargingActivity(now=Date.now(),type="car"){
 const factor={car:1,bike:.14,auto:.48,bus:4,truck:3}[type]??1;
 const base=[
  {energy:84,count:4,rate:14},{energy:76,count:4,rate:14},
  {energy:96,count:5,rate:15},{energy:104,count:5,rate:14.5},
  {energy:89,count:5,rate:15},{energy:112,count:6,rate:14.5}
 ];
 const months=monthlySpend([],now).map((month,i)=>{
  const item=base[i],energy=Math.round(item.energy*factor*10)/10;
  return {...month,energy,count:item.count,amount:Math.round(energy*item.rate*100)/100};
 });
 return {sample:true,months,amount:Math.round(months.reduce((sum,m)=>sum+m.amount,0)*100)/100,count:months.reduce((sum,m)=>sum+m.count,0),energy:Math.round(months.reduce((sum,m)=>sum+m.energy,0)*10)/10};
}
export function chargingActivity(bookings=[],now=Date.now(),type="car"){
 const recorded=profileSpend(bookings);
 if(recorded.count>0)return {...recorded,sample:false,months:monthlySpend(bookings,now)};
 return exampleChargingActivity(now,type);
}
function renderMonthlyChart(stats,activity){
 const data=activity.months,max=Math.max(1,...data.map(m=>m.amount)),chart=el("section","evf-monthly-chart");
 chart.append(el("h3",null,"Monthly charging spend"),el("p","evf-scene-note",activity.sample?"Last six calendar months (IST) · fictional example for demonstration.":"Last six calendar months (IST). Recorded demo receipts only."));
 const graph=el("div","evf-month-bars");graph.setAttribute("role","list");graph.setAttribute("aria-label",activity.sample?"Illustrative example monthly charging expenditure":"Recorded monthly demo charging expenditure");
 for(const month of data){
  const bar=el("div","evf-month");bar.setAttribute("role","listitem");
  const column=el("div","evf-month-column"),fill=el("div","evf-month-fill");fill.style.height=(month.amount/max*100).toFixed(1)+"%";column.append(fill);
  bar.append(el("strong",null,money(month.amount)),column,el("small",null,month.label));bar.setAttribute("aria-label",month.label+": "+money(month.amount));graph.append(bar);
 }
 chart.append(graph);
 if(data.every(x=>x.amount===0))chart.append(el("p","evf-scene-note","No paid demo sessions recorded during this period."));
 stats.append(chart);
}
// The checkout receipt already lives inside the saved booking ledger, so
// history and wallet always read the same payment instead of duplicating it.
export function chargingReceipts(bookings=[],now=Date.now()){
 const seen=new Set(),records=[];
 for(const b of Array.isArray(bookings)?bookings:[]){
  const r=b?.receipt;
  if(!b||b.cancelled||b.status==="cancelled"||r?.demo!==true||typeof b.id!=="string"||!b.id||seen.has(b.id)||!Number.isFinite(r.paidAt)||r.paidAt<=0||r.paidAt>now||!Number.isFinite(r.total)||r.total<0||!Number.isFinite(r.energyKwh)||r.energyKwh<0)continue;
  seen.add(b.id);records.push(b);
 }
 return records.sort((a,b)=>b.receipt.paidAt-a.receipt.paidAt);
}
function receiptRow(label,value){
 const row=el("div","evflow-booking-row");row.append(el("span",null,label),el("strong",null,value));return row;
}
export function renderChargingReceiptHistory(stats,ctx){
 const toggle=el("button","evf-action evf-action-primary evf-receipt-toggle","View charging receipt history");
 toggle.type="button";toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls","evf-receipt-history");
 const history=el("div","evf-receipt-history");history.id="evf-receipt-history";history.hidden=true;
 function draw(){
  const receipts=chargingReceipts(ctx.read?.("cf-demo-bookings-v1",ctx.getBookings?.()??[])??[]);
  history.replaceChildren(el("h3",null,"Charging receipt history"),el("p","evf-scene-note","Recorded demo payments saved on this device. No actual money was transferred."));
  if(!receipts.length)history.append(el("p","evf-history-empty","No completed demo payment receipts yet. Finish a charging session and mock payment in Bookings to create your first receipt."));
  for(const b of receipts){
   const r=b.receipt,receipt=el("article","evflow-checkout-panel evflow-checkout-receipt evf-history-receipt"),bill=el("div","evflow-checkout-bill");
   receipt.append(el("span","evflow-tag","✓ MOCK PAYMENT SUCCESSFUL"),el("h4",null,b.stationName||"Charging station"),el("strong","evflow-receipt-total",money(r.total)));
   bill.append(receiptRow("Reference","DEMO-"+b.id.replace(/[^a-zA-Z0-9]/g,"").slice(-8).toUpperCase()),receiptRow("Station",b.stationName||"Charging station"),receiptRow("Charging point",b.portName||"Port"),receiptRow("Energy charged",r.energyKwh+" kWh"),receiptRow("Payment date",new Date(r.paidAt).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST"),receiptRow("Payment method",r.method==="wallet"?"EVFlow demo wallet":"Online payment · demo only"),receiptRow("Total paid (simulated)",money(r.total)));
   receipt.append(bill);history.append(receipt);
  }
 }
 toggle.onclick=()=>{const open=history.hidden;history.hidden=!open;toggle.setAttribute("aria-expanded",String(open));toggle.textContent=open?"Hide charging receipt history":"View charging receipt history";if(open)draw();};
 stats.append(toggle,history);return {toggle,history};
}
export const BATTERY_LEVEL_KEY="cf-battery-level-v1";
export function savedBatteryLevel(records,profile){
 const key=vehicleRegistrationKey(profile);
 const n=records?.[key];return Number.isInteger(n)&&n>=0&&n<=100?n:null;
}
export function storeBatteryLevel(records,profile,level){
 if(!profile?.type||!profile?.brand||!Number.isInteger(level)||level<0||level>100)throw Error("Enter a battery level from 0 to 100%.");
 return {...(records&&typeof records==="object"&&!Array.isArray(records)?records:{}),[vehicleRegistrationKey(profile)]:level};
}
export function renderCurrentBatteryLevel(intro,ctx,profile){
 if(!profile?.type||!profile?.brand)return;
 const saved=savedBatteryLevel(ctx.read?.(BATTERY_LEVEL_KEY,{})??{},profile);
 const box=el("section","evf-battery-level");
 const label=el("label",null,"Current Battery Level");label.htmlFor="evf-battery-range";
 const value=el("output","evf-battery-value",saved===null?"—":saved+"%");value.htmlFor="evf-battery-range";
 const icon=el("span","evf-battery-icon");icon.setAttribute("aria-hidden","true");
 const headline=el("div","evf-battery-heading");headline.append(icon,value);
 const slider=el("input","evf-battery-range");slider.id="evf-battery-range";slider.type="range";slider.min="0";slider.max="100";slider.step="1";slider.value=String(saved??50);
 slider.style.setProperty("--battery-level",slider.value+"%");
 const ends=el("div","evf-battery-ends");ends.append(el("span",null,"0%"),el("span",null,"100%"));
 const note=el("p","evf-scene-note",saved===null?"Move the slider to record your dashboard battery percentage.":"Manually entered · saved on this device. Not a live reading.");
 note.setAttribute("role","status");
 slider.oninput=()=>{value.textContent=slider.value+"%";slider.style.setProperty("--battery-level",slider.value+"%");note.textContent="Manual battery percentage · release to save.";};
 slider.onchange=()=>{try{
  const next=storeBatteryLevel(ctx.read?.(BATTERY_LEVEL_KEY,{})??{},profile,Number(slider.value));
  if(ctx.save?.(BATTERY_LEVEL_KEY,next)===false)throw Error("Couldn't save your battery percentage.");
  note.textContent="Manually entered · saved on this device. Not a live reading.";
 }catch(err){note.textContent=err.message;ctx.toast?.(err.message);}};
 box.append(label,headline,slider,ends,note);intro.append(box);return {slider,value,note};
}
export function createProfileWallet(ctx){
 const panel=el("section","evf-profile-wallet");panel.hidden=true;panel.id="evf-profile-wallet";
 const refresh=()=>{panel.replaceChildren(renderWallet(ctx,refresh));button.querySelector("strong").textContent=walletMoney(currentWallet(ctx).balance);};
 const button=makeWalletButton(ctx,()=>{panel.hidden=!panel.hidden;button.setAttribute("aria-expanded",String(!panel.hidden));if(!panel.hidden)refresh();});
 button.setAttribute("aria-controls",panel.id);
 return {button,panel};
}
export function classifyVisit(a,now=Date.now()){
 if(a?.demo===true&&Number.isFinite(a.completedAt)&&a.completedAt>=a.from&&a.completedAt<=now)return "completed";
 if(Number.isFinite(a?.from)&&a.from>now)return "scheduled";
 return "unconfirmed";
}
function renderVisits(page,ctx){
 const box=el("section","evf-health-section evf-visit-section"),heading=el("div","evf-health-head");
 heading.append(el("div"),el("span","evf-demo-tag","Local demo"));
 heading.firstChild.append(el("span","evf-kicker","MY VEHICLE CARE"),el("h2",null,"Service visits"));
 box.append(heading);const body=el("div");
 function draw(){
  body.replaceChildren();const now=Date.now(),raw=ctx.getAppointments?.()??ctx.read?.("cf-care-appointments-v1",[])??[];
  const visits=(Array.isArray(raw)?raw:[]).filter(a=>a?.demo===true&&Number.isFinite(a.from)&&Number.isFinite(a.to)).sort((a,b)=>b.from-a.from);
  const groups=el("div","evf-stat-grid evf-visit-grid");
  for(const [status,label] of [["completed","Completed demo visits"],["scheduled","Upcoming appointments"],["unconfirmed","Past · unconfirmed"]]){
   const tile=el("div","evf-stat-card");tile.append(el("span",null,label),el("strong",null,String(visits.filter(a=>classifyVisit(a,now)===status).length)));groups.append(tile);
  }
  body.append(groups,el("h3","evf-visit-heading","Appointment history"));
  if(!visits.length)body.append(el("p","evf-scene-note","No local demo appointments saved yet. Choose a service point on the map to request a demo visit."));
  for(const a of visits){
   const status=classifyVisit(a,now),card=el("article","evf-visit-card"),copy=el("div","evf-visit-copy");
   const date=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(a.from);
   copy.append(el("strong",null,String(a.placeName||"EV service point")),el("span",null,date+" IST · "+String(a.job||"Service visit")),el("small",null,String(a.brand||"")+" · "+(status==="completed"?"Completion recorded on this device.":status==="scheduled"?"Scheduled locally, not confirmed by the workshop.":"Appointment time passed; service not confirmed.")));
   const tag=el("span","evf-visit-tag evf-visit-"+status,status==="completed"?"Completed":status==="scheduled"?"Scheduled":"Unconfirmed");
   card.append(copy,tag);
   if(status==="unconfirmed"&&typeof ctx.completeAppointment==="function"){
    const button=el("button","evf-action","Mark demo visit completed");button.type="button";button.onclick=async()=>{button.disabled=true;try{const ok=await ctx.completeAppointment(a);if(ok!==false)draw();else button.disabled=false;}catch{button.disabled=false;ctx.toast?.("Could not save demo visit.");}};card.append(button);
   }
   body.append(card);
  }
  if(typeof ctx.openAppointments==="function"){const c=el("button","evf-action","Manage appointments");c.type="button";c.onclick=()=>ctx.openAppointments();body.append(c);}
 }
 box.append(body,el("p","evf-scene-note","These records are device-local demonstrations. They are not appointments or repair outcomes confirmed by a service provider."));
 draw();page.append(box);
}
export const PARTNERSHIP_KEY="cf-partnership-drafts-v1";
export function preparePartnershipDraft(input,now=Date.now()){
 const kind=String(input?.kind??""), area=String(input?.area??"").trim(), detail=String(input?.detail??"").trim();
 if(!["station","software","both"].includes(kind)||area.length<2||area.length>90||detail.length<10||detail.length>400)throw Error("Choose a collaboration type, enter an area and describe your idea (10–400 characters).");
 return {kind,area,detail,createdAt:now,demo:true,status:"local-draft"};
}
function renderOwnerAdditions(page,ctx){
 const section=el("section","evf-health-section evop-profile-extra");
 section.append(el("span","evf-kicker","YOUR VEHICLE BUSINESS"),el("h2",null,"Rent & sale management"),
  el("p","evf-scene-note","Manage your saved vehicle listings and sample inquiries in one place. No buyer, renter or external marketplace is connected yet."));
 const manage=el("button","evf-action evf-action-primary","Open rent & sale dashboard");
 manage.type="button";manage.onclick=()=>ctx.showFeature?.("market-management");section.append(manage);page.append(section);
 const partner=el("section","evf-health-section evop-profile-extra");
 partner.append(el("span","evf-kicker","GROW WITH EVFLOW"),el("h2",null,"Partnership"),
  el("p","evf-scene-note","Interested in starting a charging station or collaborating on EV software? Prepare a proposal for future partnership discussions. This is a local draft, not a sent application."));
 const form=el("form","evop-form"),grid=el("div","evop-fields");
 const kind=el("select"),kindWrap=el("label","evflow-field","Collaboration type");
 for(const [value,label] of [["station","Start / operate a station"],["software","Software collaboration"],["both","Station and software"]]){const o=el("option",null,label);o.value=value;kind.append(o);}kindWrap.append(kind);
 const areaWrap=el("label","evflow-field","City / service area"),area=el("input");area.required=true;area.minLength=2;area.maxLength=90;area.placeholder="e.g. Rajahmundry";area.autocomplete="off";areaWrap.append(area);
 const detailWrap=el("label","evflow-field","What would you like to collaborate on?"),detail=el("textarea");detail.required=true;detail.minLength=10;detail.maxLength=400;detail.rows=3;detail.placeholder="Describe the station or software need (no personal details).";detailWrap.append(detail);
 grid.append(kindWrap,areaWrap);form.append(grid,detailWrap);
 const submit=el("button","evf-action evf-action-primary","Save partnership draft");submit.type="submit";form.append(submit);
 const records=el("div","evop-request-list");
 const draw=()=>{
  records.replaceChildren();
  const list=ctx.read?.(PARTNERSHIP_KEY,[])??[];
  for(const [idx,r] of (Array.isArray(list)?list:[]).entries()){
   if(r?.demo!==true||r.status!=="local-draft")continue;
   const entry=el("div","evop-request-row"),copy=el("div");
   copy.append(el("strong",null,(r.kind==="station"?"Station partnership":r.kind==="software"?"Software collaboration":"Station & software")+" · "+r.area),el("small",null,r.detail),el("small",null,"Saved locally · Not submitted"));
   const remove=el("button","evf-action","Remove draft");remove.type="button";remove.onclick=()=>{if(ctx.save?.(PARTNERSHIP_KEY,list.filter((_,i)=>i!==idx))===false){ctx.toast?.("Could not remove draft.");return;}draw();};entry.append(copy,remove);records.append(entry);
  }
 };
 form.onsubmit=ev=>{ev.preventDefault();try{
  const draft=preparePartnershipDraft({kind:kind.value,area:area.value,detail:detail.value});
  const raw=ctx.read?.(PARTNERSHIP_KEY,[])??[];const existing=Array.isArray(raw)?raw:[];
  if(ctx.save?.(PARTNERSHIP_KEY,[draft,...existing].slice(0,15))===false)throw Error("Could not save draft.");
  form.reset();ctx.toast?.("Partnership draft saved on this device. Nothing sent.");draw();
 }catch(error){ctx.toast?.(error.message);}};
 partner.append(form,records);draw();page.append(partner);
}
function renderChargingPlanCTA(page,ctx,profile){
 if(!planTypes.includes(profile?.type))return;
 const box=el("section","evf-health-section evop-profile-extra");
 box.append(el("span","evf-kicker","DAILY DRIVING"),el("h2",null,"Charging plan"),el("p","evf-scene-note","Estimate your monthly energy allowance and reduce charging costs by planning home charging and compatible public charging around your shifts."));
 const stored=ctx.read?.(CHARGING_PLAN_KEY,{})??{};
 try{const v=calculateChargingPlan(stored[profile.type]);box.append(el("strong","evop-profile-amount",money(v.selectedCost)+" / month"),el("p","evf-scene-note","Your saved estimate · not a real subscription"));}catch{}
 const c=el("button","evf-action evf-action-primary","Plan my monthly charging");c.type="button";c.onclick=()=>ctx.showFeature?.("charging-plan");box.append(c);page.append(box);
}
export function normalizeOwnerPhone(text){
 const raw=String(text??"").trim();
 if(!raw)return "";
 if(!/^[+0-9 ()-]+$/.test(raw))throw Error("Enter a valid 10-digit Indian mobile number.");
 const compact=raw.replace(/[ ()-]/g,"");
 if(!/^(?:\+?91)?[6-9][0-9]{9}$/.test(compact))throw Error("Enter a valid 10-digit Indian mobile number.");
 const local=compact.replace(/^(?:\+?91)(?=[6-9][0-9]{9}$)/,"");
 if(!/^[6-9][0-9]{9}$/.test(local))throw Error("Enter a valid 10-digit Indian mobile number.");
 return "+91"+local;
}
export function normalizeVehicleRegistration(text){
 const raw=String(text??"").trim();if(!raw)return "";
 const cleaned=raw.toUpperCase().replace(/[ -]/g,"");
 // Typical Indian regional registrations plus BH series; formatting only,
 // not a government ownership or validity check.
 if(!/^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/.test(cleaned)&& !/^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/.test(cleaned))throw Error("Enter a valid-format Indian registration, e.g. AP39AB1234 or 26BH1234AB.");
 return cleaned;
}
export function vehicleRegistrationKey(profile){return [profile?.type??"",profile?.brand??"",profile?.model??""].join(":");}
// Subscription concept only: a local preview, never an entitlement or checkout.
export function createSubscriptionPreview(ctx,profile){
 const badge=el("button","evf-gold-badge");badge.type="button";
 badge.setAttribute("aria-label","Open EVFlow subscription preview");
 badge.setAttribute("aria-expanded","false");badge.setAttribute("aria-controls","evf-subscription-preview");
 const icon=el("span","evf-gold-symbol");
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 1024 1024");svg.setAttribute("aria-hidden","true");
 const border=document.createElementNS("http://www.w3.org/2000/svg","rect");border.setAttribute("x","126");border.setAttribute("y","124");border.setAttribute("width","772");border.setAttribute("height","776");border.setAttribute("rx","180");border.setAttribute("fill","none");border.setAttribute("stroke","currentColor");border.setAttribute("stroke-width","32");border.setAttribute("opacity",".5");
 const bolt=document.createElementNS("http://www.w3.org/2000/svg","path");bolt.setAttribute("d","M562 208 350 489H490L464 669 690 375H546Z");bolt.setAttribute("fill","currentColor");svg.append(border,bolt);icon.append(svg);
 const copy=el("span","evf-gold-copy");copy.append(el("strong",null,"EVFlow Gold"),el("small",null,"Subscription preview"));
 badge.append(icon,copy);
 const preview=el("section","evf-subscription-preview");preview.id="evf-subscription-preview";preview.hidden=true;preview.setAttribute("aria-label","EVFlow Gold subscription preview");
 const top=el("div","evf-subscription-heading");top.append(el("h2",null,"EVFlow Gold"),el("span","evf-subscription-tag","PREVIEW"));
 preview.append(top,el("p",null,"Our planned membership would bring charging and EV services into one place. No paid membership, provider benefits or subscription charges are available at present."));
 const buttons=el("div","evf-form-actions");
 if(planTypes.includes(profile?.type)){
  const plan=el("button","evf-action evf-action-primary","Explore charging plan");plan.type="button";plan.onclick=()=>ctx.showFeature?.("charging-plan");buttons.append(plan);
 }
 const close=el("button","evf-action","Close preview");close.type="button";close.onclick=()=>{setOpen(false);badge.focus();};buttons.append(close);preview.append(buttons);
 const setOpen=open=>{preview.hidden=!open;badge.setAttribute("aria-expanded",String(open));};
 badge.onclick=()=>setOpen(preview.hidden);
 return {badge,preview};
}
export function renderProfile(container,ctx){
 const profile=ctx.getProfile?.(),stored=ctx.read?.(OWNER_KEY,{})??{},registrationKey=vehicleRegistrationKey(profile),owner={
  name:typeof stored.name==="string"?stored.name.slice(0,60):"",
  model:typeof stored.model==="string"&&stored.vehicleKey===(profile?.type||"")+":"+(profile?.brand||"")?stored.model.slice(0,60):String(profile?.model??"").slice(0,60),
  phone:typeof stored.phone==="string"?stored.phone.slice(0,20):"",
  registration:typeof stored.registration==="string"&&stored.registrationVehicleKey===registrationKey?stored.registration.slice(0,16):""
 };
 let cleanScene=()=>{};
 const page=el("article","evf-profile");container.append(page);
 const intro=el("section","evf-profile-intro");
 const introTop=el("div","evf-profile-top");
 const avatar=el("div","evf-profile-avatar",String(owner.name??"").trim().slice(0,1).toUpperCase()||"⚡");
 const introContent=el("div","evf-profile-intro-copy");
 const title=el("h1",null,owner.name?.trim()?owner.name.trim():"My EV profile");
 introContent.append(el("span","evf-kicker","YOUR EV SPACE"),title,el("p",null,profile?profile.brand+(profile.model?" "+profile.model:"")+" · "+(typeLabels[profile.type]??"Electric vehicle"):"Select your electric vehicle"));
 const subscription=createSubscriptionPreview(ctx,profile);
 const wallet=createProfileWallet(ctx),shortcuts=el("div","evf-profile-shortcuts");shortcuts.append(subscription.badge,wallet.button);
 introTop.append(avatar,introContent,shortcuts);
 intro.append(introTop,el("span","evf-demo-tag","Local profile · not connected"),subscription.preview,wallet.panel);
 renderCurrentBatteryLevel(intro,ctx,profile);
 const form=el("form","evf-owner-form");
 function field(label,value,placeholder,max){
  const wrap=el("label","evf-field",label),input=el("input");input.type="text";input.value=typeof value==="string"?value:"";input.placeholder=placeholder;input.maxLength=max;input.autocomplete="off";wrap.append(input);form.append(wrap);return input;
 }
 const name=field("Your name (optional)",owner.name,"e.g. Snehith",60);
 const model=field("Vehicle model (optional)",owner.model,"e.g. "+(profile?.type==="bike"?"Rizta":profile?.type==="auto"?"Apé E-City":profile?.type==="bus"?"Electric city bus":"Nexon EV"),60);
 const phone=field("Phone number (optional)",owner.phone,"e.g. +91 98765 43210",20);phone.type="tel";phone.inputMode="tel";phone.autocomplete="off";
 const registration=field((profile?.type==="car"?"Car registration number":"Vehicle registration number")+" (optional)",owner.registration,"e.g. AP39AB1234",16);registration.autocapitalize="characters";registration.spellcheck=false;registration.autocomplete="off";
 const validation=el("p","evop-status");validation.setAttribute("role","alert");form.append(validation);
 const save=el("button","evf-action evf-action-primary","Save profile");save.type="submit";
 const edit=el("button","evf-action","Change vehicle");edit.type="button";edit.onclick=()=>ctx.editVehicle?.();
 const actions=el("div","evf-form-actions");actions.append(save,edit);form.append(actions);
 form.onsubmit=ev=>{
  ev.preventDefault();validation.textContent="";
  try{
   const data={name:name.value.trim(),model:model.value.trim(),vehicleKey:(profile?.type||"")+":"+(profile?.brand||""),phone:normalizeOwnerPhone(phone.value),registration:normalizeVehicleRegistration(registration.value),registrationVehicleKey:registrationKey};
   if(ctx.save?.(OWNER_KEY,data)===false)throw Error("Profile could not be saved on this device.");
   phone.value=data.phone;registration.value=data.registration;title.textContent=data.name||"My EV profile";avatar.textContent=(data.name.slice(0,1).toUpperCase()||"⚡");ctx.toast?.("Profile saved on this device.");
  }catch(err){validation.textContent=err.message;}
 };
 intro.append(form,el("p","evf-profile-privacy","Optional contact and registration details stay in this device’s browser storage, not in analytics, AI requests or a vehicle registry. They are editable and removed on sign-out. Leave them blank on shared devices."));
 page.append(intro);
 const bookings=ctx.read?.("cf-demo-bookings-v1",ctx.getBookings?.()??[])??[],spent=chargingActivity(bookings,Date.now(),profile?.type??"car");
 const stats=el("section","evf-stat-section");
 stats.append(el("span","evf-kicker","MY CHARGING"),el("h2",null,"Charging activity"),el("span","evf-demo-tag",spent.sample?"Illustrative example · no payments recorded":"Your recorded demo activity"));
 if(spent.sample)stats.append(el("p","evf-scene-note","The amounts, paid sessions and energy below are fictional examples. They will be replaced by your own recorded demo receipts after your first completed demo payment."));
 const grid=el("div","evf-stat-grid");
 for(const [label,value,note] of [["Charging spend",money(spent.amount),spent.sample?"6-month fictional example":"All recorded demo payments"],["Paid sessions",String(spent.count),spent.sample?"Fictional example sessions":"Settled demo records only"],["Energy charged",spent.energy.toLocaleString("en-IN",{maximumFractionDigits:1})+" kWh",spent.sample?"Fictional example energy":"Recorded demo energy"],["Local reservations",String(Array.isArray(bookings)?bookings.filter(b=>!b?.cancelled&&b?.status!=="cancelled").length:0),"Actual saved demo reservations"]]){
  const card=el("div","evf-stat-card");card.append(el("span",null,label),el("strong",null,value),el("small",null,note));grid.append(card);
 }
 stats.append(grid,el("p","evf-scene-note","No real charges or energy readings are shown without an authorized provider. A reservation is not a payment."));
 renderMonthlyChart(stats,spent);
 renderChargingReceiptHistory(stats,ctx);
 page.append(stats);
 renderChargingPlanCTA(page,ctx,profile);
 cleanScene=renderVehicleVisual(page,profile,{mode:"profile"});
 const health=el("section","evf-health-section");
 const heading=el("div","evf-health-head");heading.append(el("div",null),el("span","evf-demo-tag","Simulated"));heading.firstChild.append(el("span","evf-kicker","SYSTEMS"),el("h2",null,"Vehicle condition"));
 health.append(heading,el("p","evf-health-summary","Example battery state of health: 94%. Not measured from your selected EV. Your manually entered current battery level is shown separately above."));
 const hs=el("div","evf-health-grid");
 for(const part of vehicleHealthDemo()){
  const card=el("div","evf-health-card");
  const h=el("div","evf-health-card-head");h.append(el("strong",null,part.name),el("b",null,part.value+"%"));
  const track=el("div","evf-health-track"),bar=el("span");bar.style.width=part.value+"%";bar.style.background=part.color;track.append(bar);
  card.append(h,track,el("small",null,part.detail));hs.append(card);
 }
 health.append(hs,el("p","evf-scene-note","Future vehicle health readings require manufacturer-approved sensor access and validation. These sample values cannot identify faults or indicate that a vehicle is safe to drive."));
 page.append(health);
 renderVisits(page,ctx);
 renderOwnerAdditions(page,ctx);
 const out=el("section","evf-signout");
 out.append(el("h2",null,"Switch to another EV"),el("p",null,"Sign out of this local profile to choose a friend’s or relative’s vehicle."));
 const button=el("button","evf-action evf-signout-button","Sign out");button.type="button";button.onclick=()=>ctx.signOut?.();out.append(button);page.append(out);
 return ()=>cleanScene();
}
