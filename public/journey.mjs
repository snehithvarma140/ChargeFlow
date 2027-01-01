import {createStationActivityIndicator} from "./station-activity.mjs";
import {renderFacilityShowcase,FACILITY_KEY,cancelFacilityVisit} from "./facility-showcase.mjs";
import {bookingState,createSession,sessionConsumption,stopDemoSession,commercialSuggestions,rankByExperience,reviewScore} from "./flow-tools.mjs";
import {makeWalletButton,renderWallet,renderSwaps,currentWallet,performWalletPayment,performOnlinePayment,withBookingLock} from "./booking-extras.mjs";
import {performUpiPayment,paymentMethodLabel,renderRefundTracker,renderPrivateSharing,renderIssueReports} from "./owner-network.mjs";
const e=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const action=(text,fn,primary=false)=>{const b=e("button",text,primary?"evflow-primary":"evflow-secondary");b.type="button";b.onclick=fn;return b;};
const group=(...items)=>{const box=e("div",null,"evflow-actions");box.append(...items);return box;};
const fmt=t=>new Date(t).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
const clockTime=t=>new Date(t).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"});
const demoTimeLeft=s=>String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
function bookingRow(label,value){const row=e("div",null,"evflow-booking-row");row.append(e("span",label),e("strong",value));return row;}
function demoSteps(state){
 const labels=["Slot confirmed","Charging","Payment","Receipt"];
 const active={reserved:0,charging:1,completed:2,paid:3,expired:-1}[state]??-1;
 const steps=e("div",null,"evflow-demo-steps evflow-checkout-steps");steps.setAttribute("aria-label","Demo charging journey");
 labels.forEach((text,i)=>{const step=e("div",null,"evflow-checkout-step");const done=active>=0&&(i<active||state==="paid");
  step.classList.toggle("done",done);step.classList.toggle("current",i===active&&state!=="paid");if(i===active)step.setAttribute("aria-current","step");
  step.append(e("span",done?"✓":String(i+1),"evflow-step-circle"),e("small",text));steps.append(step);
 });return steps;
}
const money=v=>"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:2});
function intro(box,kicker,title,text){box.append(e("p",kicker,"evflow-kicker"),e("h1",title,"evflow-title"),e("p",text,"evflow-intro"));}
function field(label,input){const l=e("label",label,"evflow-field");l.append(input);return l;}
function inputNumber(value,min,max,step=1){const i=e("input");i.type="number";i.min=min;i.max=max;i.step=step;i.value=value;i.required=true;return i;}
function select(options){const s=e("select");for(const [value,label] of options){const o=e("option",label);o.value=value;s.append(o);}return s;}
function card(...contents){const c=e("article",null,"evflow-card");c.append(...contents);return c;}
const external=(label,url)=>{const a=e("a",label,"evflow-secondary");a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;};
const CONNECTORS=[["any","Not sure — verify before travel"],["CCS2","CCS2"],["Type 2","Type 2"],["LEV DC","LEV DC"],["Bharat AC001","Bharat AC001"],["Bharat DC001","Bharat DC001"],["CHAdeMO","CHAdeMO"]];
export function renderBookings(container,ctx,selection={}){
 let timer,signature="",walletOpen=false,disposed=false,facilityFeedback="",ownerPanel=["refunds","sharing","report"].includes(selection.ownerPanel)?selection.ownerPanel:"",reportSelection=selection,ownerFormNode=null,ownerFormKind="",ownerFormSelection=null;const processing=new Set();
 const getBookings=()=>{const saved=ctx.read("cf-demo-bookings-v1",ctx.getBookings());return Array.isArray(saved)?saved:[];};
 const statusSignature=()=>getBookings().map(b=>b.id+":"+bookingState(b)).join("|")+";"+currentWallet(ctx).balance;
 const openOwnerPanel=(name,meta={})=>{ownerPanel=name;reportSelection=meta;render();container.querySelector(".evflow-network-nav")?.scrollIntoView?.({block:"nearest"});};
 const render=()=>{if(disposed)return;signature=statusSignature();
  // Reuse an open form through charging countdown/status refreshes so typed
  // report and sharing drafts are not reset by a different booking completing.
  const priorFocus=globalThis.document?.activeElement;
  const restoreFormFocus=ownerFormNode?.contains?.(priorFocus);
  container.replaceChildren();
  const heading=e("div",null,"evflow-bookings-header"),introText=e("div");
  intro(introText,"YOUR JOURNEY","Bookings","Practice bookings, charging and payments. No real reservations, charger control or money transfers.");
  const wallet=makeWalletButton(ctx,()=>{walletOpen=!walletOpen;render();container.querySelector(".evflow-wallet-trigger")?.focus();});
  wallet.setAttribute("aria-expanded",String(walletOpen));if(walletOpen)wallet.setAttribute("aria-controls","evflow-wallet-panel");
  heading.append(introText,wallet);container.append(heading);if(walletOpen)container.append(renderWallet(ctx,render));
  const ownerNav=group();ownerNav.classList.add("evflow-network-nav");ownerNav.setAttribute("aria-label","Additional charging tools");
  for(const [key,label] of [["refunds","UPI & refunds"],["sharing","Private charger sharing"],["report","Report charging issue"]]){
   const button=action(label,()=>{ownerPanel=ownerPanel===key?"":key;if(key==="report"&&ownerFormKind!=="report"&&!reportSelection.stationName&&!reportSelection.company)reportSelection={};render();},ownerPanel===key);button.setAttribute("aria-expanded",String(ownerPanel===key));ownerNav.append(button);
  }container.append(ownerNav);
  if(ownerPanel==="refunds")container.append(renderRefundTracker(ctx,render,withBookingLock));
  else if(ownerPanel==="sharing"||ownerPanel==="report"){
   const reused=ownerFormNode&&ownerFormKind===ownerPanel&&(ownerPanel!=="report"||ownerFormSelection===reportSelection);
   if(!reused){ownerFormNode=ownerPanel==="sharing"?renderPrivateSharing(ctx):renderIssueReports(ctx,reportSelection);ownerFormKind=ownerPanel;ownerFormSelection=reportSelection;}
   container.append(ownerFormNode);
   if(reused&&restoreFormFocus)priorFocus?.focus?.({preventScroll:true});
  }
  const bks=getBookings().slice().sort((a,b)=>(b.id===selection.reservationId)-(a.id===selection.reservationId)||b.from-a.from);if(!bks.length){const preview=card(e("h3","Your charging journey"),demoSteps("reserved"),e("p","Select a charging point on the map to reserve a slot."));container.append(preview);}
  container.append(group(action("Find chargers on map",ctx.closeView,true)));
  for(const b of bks){
   const state=bookingState(b);const stopped=b.session?.stoppedEarly===true;const labels={reserved:"✓ RESERVED · SIMULATION",charging:"⚡ CHARGING · SIMULATION",completed:stopped?"■ STOPPED EARLY · SIMULATION":"✓ CHARGE COMPLETE · SIMULATION",paid:"✓ PAYMENT COMPLETE · SIMULATION",expired:"SLOT EXPIRED · SIMULATION"};
   const c=card(e("span",labels[state],"evflow-tag"),e("h3",b.stationName||"Charging station"));c.classList.add("evflow-booking-card");
   const details=e("div",null,"evflow-booking-details");
   details.append(bookingRow("Charging point",b.portName||"Port"),bookingRow("Reserved for",fmt(b.from)+" – "+clockTime(b.to)+" IST"));
   if(Number.isFinite(b.tariff))details.append(bookingRow("Sample tariff · unverified",money(b.tariff)+"/kWh"));
   c.append(details);if(state==="reserved"||state==="charging")c.append(createStationActivityIndicator(b.stationId));c.append(demoSteps(state));
   if(state==="reserved"){
    const confirmed=e("section",null,"evflow-checkout-panel");confirmed.append(e("h3","Your sample slot is reserved"),e("p","One-minute accelerated charging simulation · 12 kWh target."),e("p","Local demo only: no actual reservation or charger control.","evflow-action-notice"));
    confirmed.append(group(action("Start simulation",()=>{try{if(!ctx.changeBooking(b,createSession(b,12,1,Date.now())))return;ctx.toast("Charging simulation started.");render();}catch(err){ctx.toast(err.message);}},true),action("Cancel reservation",()=>{ctx.changeBooking(b,null);render();})));c.append(confirmed);
   }else if(state==="charging"){
    const charging=e("section",null,"evflow-checkout-panel evflow-checkout-charging");
    const top=e("div",null,"evflow-charge-heading");const h=e("h3","Charging in progress");const pct=e("strong","0%","evflow-charge-percent");pct.dataset.booking=b.id;top.append(h,pct);
    const countdown=e("strong","01:00","evflow-live-countdown");countdown.dataset.booking=b.id;
    const timer=e("div",null,"evflow-charge-timer");timer.append(countdown,e("small","Time remaining"));
    const p=e("progress");p.setAttribute("aria-label","Demo charging progress");p.dataset.booking=b.id;p.max=Math.max(1,b.session.endAt-b.session.startedAt);p.value=Math.max(0,Math.min(p.max,Date.now()-b.session.startedAt));
    const energy=e("span","0.0 / "+b.session.energyKwh+" kWh","evflow-charge-energy");energy.dataset.booking=b.id;
    const accrued=e("strong",money(sessionConsumption(b).total),"evflow-charge-accrued");accrued.dataset.booking=b.id;
    const cost=e("div",null,"evflow-booking-row");cost.append(e("span","Simulated amount used so far"),accrued);
    charging.append(top,timer,p,energy,cost,e("p","Stop at any time and review the energy used."),e("p","Demo meter and tariff only. This button will not stop a physical charger.","evflow-action-notice"));
    const stop=action("Stop charging & review payment",async()=>{
     if(processing.has(b.id))return;
     const stoppedAt=Date.now();processing.add(b.id);stop.disabled=true;
     try{await withBookingLock(()=>{
      const latest=getBookings().find(row=>row.id===b.id);
      if(!latest||latest.session?.startedAt!==b.session.startedAt)throw Error("This session is no longer active.");
      const ended=stopDemoSession(latest,stoppedAt);
      if(!ctx.changeBooking(latest,ended))throw Error("Stop could not be saved. Please retry.");
     });ctx.toast("Charging stopped. Review your bill.");}
     catch(err){ctx.toast(err.message);}finally{processing.delete(b.id);render();}
    });stop.classList.add("evflow-stop-charge");charging.append(group(stop));c.append(charging);
   }else if(state==="completed"){
    const pay=e("section",null,"evflow-demo-payment evflow-checkout-panel");
    pay.append(e("h3","Simulated payment"),e("p",stopped?"Only energy delivered before stopping is billed.":"Review the bill before payment."));
    const bill=e("div",null,"evflow-checkout-bill");bill.append(bookingRow("Simulated energy charged",b.session.energyKwh+" kWh"),bookingRow("Sample tariff · unverified",money(b.tariff)+"/kWh"),bookingRow("Payment method",b.session.estimatedTotal===0?"No payment needed":"Choose a simulation option"),bookingRow("Sample total amount",money(b.session.estimatedTotal)));
    if(stopped){bill.append(bookingRow("Charging time",demoTimeLeft(Math.floor((b.session.endAt-b.session.startedAt)/1000))),bookingRow("Original target",b.session.plannedEnergyKwh+" kWh"),bookingRow("Amount not charged",money(Math.max(0,b.session.plannedTotal-b.session.estimatedTotal))));}
    const payDemo=async method=>{if(processing.has(b.id))return;processing.add(b.id);for(const control of paymentButtons.querySelectorAll("button"))control.disabled=true;try{await withBookingLock(()=>method==="wallet"?performWalletPayment(ctx,b):method==="upi"||method==="upi-prepay"?performUpiPayment(ctx,b,method==="upi-prepay"):performOnlinePayment(ctx,b));ctx.toast(method==="upi-prepay"?"Practice receipt and sample refund saved.":"Receipt saved.");}catch(err){ctx.toast(err.message);}finally{processing.delete(b.id);render();}};
    const balance=currentWallet(ctx).balance;
    const walletPayment=action("Pay from practice wallet ("+money(balance)+")",()=>payDemo("wallet"));
    walletPayment.disabled=Math.round(balance*100)<Math.round(b.session.estimatedTotal*100);
    const zero=b.session.estimatedTotal===0;
    const paymentButtons=group(action(zero?"Save zero-cost receipt":"Simulate payment",()=>payDemo("online"),true));
    if(!zero)paymentButtons.append(action("Pay directly with UPI (demo)",()=>payDemo("upi"),true),walletPayment);
    const refundScenario=stopped&&Number.isFinite(b.session.plannedTotal)&&b.session.plannedTotal>b.session.estimatedTotal;
    if(refundScenario){pay.append(e("p","Optional refund example: if you had prepaid "+money(b.session.plannedTotal)+", the excess "+money(b.session.plannedTotal-b.session.estimatedTotal)+" would be refundable. This is a separate simulation; ordinary checkout only charges the amount used.","evflow-action-notice"));
     paymentButtons.append(action("Simulate UPI prepayment + refund",()=>payDemo("upi-prepay")));}
    if(!zero&&walletPayment.disabled)paymentButtons.append(action("Add practice credits",()=>{walletOpen=true;render();container.querySelector(".evflow-wallet-trigger")?.scrollIntoView({block:"center",behavior:"smooth"});}));
    pay.append(bill,e("strong",money(b.session.estimatedTotal)),e("p","No actual money moves. Receipt saved on this device only.","evflow-action-notice"),paymentButtons);c.append(pay);
   }else if(state==="paid"){
    const receipt=e("section",null,"evflow-checkout-panel evflow-checkout-receipt");
    receipt.append(e("span","✓ SIMULATED PAYMENT SUCCESSFUL","evflow-tag"),e("h3","Payment receipt"),e("strong",money(b.receipt.total),"evflow-receipt-total"));
    const bill=e("div",null,"evflow-checkout-bill");
    bill.append(bookingRow("Reference","DEMO-"+String(b.id||"LOCAL").replace(/[^a-zA-Z0-9]/g,"").slice(-8).toUpperCase()),bookingRow("Station",b.stationName||"Charging station"),bookingRow("Charging point",b.portName||"Port"),bookingRow("Energy charged",b.receipt.energyKwh+" kWh"),bookingRow("Payment date",fmt(b.receipt.paidAt)+" IST"),bookingRow("Payment method",paymentMethodLabel(b.receipt)),bookingRow("Total paid (simulated)",money(b.receipt.total)));
    if(b.receipt.stoppedEarly)bill.append(bookingRow("Session outcome","Stopped early"),bookingRow("Charging time",demoTimeLeft(Math.floor(b.receipt.elapsedMs/1000))));
    if(b.receipt.refund){bill.append(bookingRow("Example prepaid amount",money(b.receipt.authorizedTotal)),bookingRow("Refund amount",money(b.receipt.refund.amount)),bookingRow("Refund status",b.receipt.refund.status==="completed"?"Completed · simulation":"Pending · simulation"));receipt.append(bill,group(action("Track refund",()=>openOwnerPanel("refunds"))));}
    else receipt.append(bill);
    receipt.append(e("p","Saved locally. No actual payment was made."));c.append(receipt);
   }else c.append(e("p","Slot ended without a charge."));
   c.append(group(action("Station facilities",()=>ctx.showFeature("facilities",{stationId:b.stationId,stationName:b.stationName})),action("Report charger / company issue",()=>openOwnerPanel("report",{stationName:b.stationName,portName:b.portName,company:b.operator||ctx.getStations?.()?.find(s=>s.id===b.stationId)?.operator||""}))));container.append(c);
  }
  const alerts=card(e("h3","Charging completion alert"),e("p","Alerts while EVFlow is open. Device notifications require permission. Not connected to physical charger safety monitoring."));
  const deviceAllowed=()=>("Notification" in window&&Notification.permission==="granted");
  const enabled=()=>ctx.read("cf-completion-alert-v1",deviceAllowed())===true;
  const alertButton=action(enabled()?"✓ Completion alerts enabled":"Enable completion alerts",async()=>{
   const next=!enabled();if(!ctx.save("cf-completion-alert-v1",next)){ctx.toast("Could not save alert preference.");return;}
   if(next&&"Notification" in window&&Notification.permission==="default"){try{await Notification.requestPermission();}catch{}}
   ctx.toast(next?(deviceAllowed()?"Completion alerts and device notifications enabled.":"In-app completion alerts enabled. Device notifications are unavailable or not approved."):"Completion alerts turned off.");render();
  });
  alertButton.setAttribute("aria-pressed",String(enabled()));alertButton.classList.toggle("evflow-alert-enabled",enabled());
  alerts.append(group(alertButton),e("p",enabled()?(deviceAllowed()?"In-app alerts and device notifications enabled.":"In-app alerts enabled · device notifications not enabled."):"Alerts off. Completed sessions still appear in Bookings.","evflow-secondary-note"));
  const swapping=renderSwaps(ctx,render);
  const stored=ctx.read(FACILITY_KEY,[]),saved=Array.isArray(stored)?stored:[];
  const visits=card(e("h3","Facility visits"),e("p","Local requests only; not confirmed by venues."));
  visits.classList.add("facility-visit-list");
  const activeCount=saved.filter(v=>v?.status!=="cancelled").length;
  visits.append(e("p",activeCount+" active local request(s) · "+(saved.length-activeCount)+" cancelled","evflow-secondary-note"));
  if(facilityFeedback){const message=e("p",facilityFeedback,"facility-visit-feedback");message.setAttribute("role","status");visits.append(message);}
  for(const v of saved.slice().reverse()){
   const cancelled=v.status==="cancelled";
   const item=card(e("span",cancelled?"CANCELLED LOCALLY":"REQUEST SAVED LOCALLY","facility-visit-state"+(cancelled?" cancelled":"")),e("strong",v.name),e("p",v.facility+" · "+fmt(v.at)+" IST · "+v.guests+" guest(s)"+(Number.isFinite(v.total)?" · "+money(v.total)+" sample total":"")));
   if(cancelled)item.append(e("p","Request cancelled"+(Number.isFinite(v.cancelledAt)?" · "+fmt(v.cancelledAt)+" IST":"")+". No venue booking or payment was affected."));
   else item.append(group(action("Cancel booking",async()=>{
    if(processing.has("facility:"+v.id))return;processing.add("facility:"+v.id);
    try{await withBookingLock(()=>{
     if(!ctx.save(FACILITY_KEY,cancelFacilityVisit(ctx.read(FACILITY_KEY,[]),v.id)))throw Error("Could not save cancellation. Please retry.");
    });facilityFeedback="Facility request cancelled on this device. No venue payment or reservation was affected.";ctx.toast(facilityFeedback);}
    catch(err){facilityFeedback=err.message;ctx.toast(err.message);}finally{processing.delete("facility:"+v.id);render();}
   })));
   visits.append(item);
  }
  if(!saved.length)visits.append(e("p","No facility bookings saved."));visits.append(group(action("Find facilities",()=>ctx.showFeature("facilities"))));
  container.append(alerts,swapping,visits);
 };
 function refreshCountdowns(){
  if(statusSignature()!==signature){render();return;}
  const now=Date.now();for(const b of getBookings()){if(bookingState(b,now)!=="charging")continue;
   const countdown=[...container.querySelectorAll(".evflow-live-countdown")].find(n=>n.dataset.booking===b.id);
   const p=[...container.querySelectorAll("progress[data-booking]")].find(n=>n.dataset.booking===b.id);
   const seconds=Math.max(0,Math.ceil((b.session.endAt-now)/1000)),elapsed=Math.max(0,Math.min(1,(now-b.session.startedAt)/Math.max(1,b.session.endAt-b.session.startedAt)));
   if(countdown)countdown.textContent=demoTimeLeft(seconds);
   if(p)p.value=elapsed*p.max;
   const pct=[...container.querySelectorAll(".evflow-charge-percent")].find(n=>n.dataset.booking===b.id);
   const energy=[...container.querySelectorAll(".evflow-charge-energy")].find(n=>n.dataset.booking===b.id);
   if(pct)pct.textContent=Math.floor(elapsed*100)+"%";
   const usage=sessionConsumption(b,now);
   if(energy)energy.textContent=usage.energyKwh.toFixed(3)+" / "+b.session.energyKwh+" kWh";
   const accrued=[...container.querySelectorAll(".evflow-charge-accrued")].find(n=>n.dataset.booking===b.id);
   if(accrued)accrued.textContent=money(usage.total);
  }
 }
 render();refreshCountdowns();timer=setInterval(refreshCountdowns,1000);return ()=>{disposed=true;clearInterval(timer);};
}
export function renderFacilities(container,ctx,selection={}){return renderFacilityShowcase(container,ctx,selection);}
export function renderCommercial(container,ctx){
 const profile=ctx.getProfile();const isBus=profile?.type==="bus";
 intro(container,"COMMERCIAL EV","Charge while waiting. Earn when ready.",isBus?"Use a scheduled terminal break to look for compatible charging before the next departure.":"Use expected waiting time to find charging near the next passenger pickup area. Compare estimated driving time, compatible connectors and remaining wait time.");
 const c=card(e("span","PLANNING ESTIMATE · NO LIVE RIDE DATA","evflow-tag"));const form=e("form");const wait=inputNumber(isBus?45:30,5,240),range=inputNumber(30,2,300,1),connector=select(CONNECTORS);
 const hotspot=select([["current",isBus?"Current terminal area":"Current pickup area"],...ctx.getStations().slice(0,10).map((s,i)=>[String(i),s.name])]);const result=e("div");
 form.append(field(isBus?"Layover minutes":"Expected waiting minutes",wait),field("Usable range (km, after reserve)",range),field("Vehicle connector",connector),field(isBus?"Next departure vicinity (listed location proxy)":"Preferred passenger area (listed location proxy)",hotspot));const submit=e("button","Find useful charging stops","evflow-primary");submit.type="submit";form.append(group(submit));c.append(form);container.append(c,result);
 form.onsubmit=ev=>{ev.preventDefault();result.replaceChildren();const origin=ctx.getOrigin();const hotspotPoint=hotspot.value==="current"?origin:ctx.getStations()[Number(hotspot.value)]||origin;const suggestions=commercialSuggestions(ctx.getStations(),{connector:connector.value,range:range.valueAsNumber,minutes:wait.valueAsNumber,hotspot:hotspotPoint,origin,vehicleType:profile?.type});result.append(e("h2","Suggested stops","evflow-section-title"));if(!suggestions.length)result.append(e("p","No feasible listed charging stop found for these constraints. Try different inputs, verify range and contact operators.","evflow-empty"));
  for(const s of suggestions){result.append(card(e("strong",s.name),e("p",Math.round(s.travelMinutes)+" min estimated drive · "+Math.floor(s.remainingMinutes)+" min remaining in wait · "+s.hotspotKm.toFixed(1)+" km from selected pickup area"),e("p",s.matches===true?"Listed connector match. Confirm with station.":"Connector unconfirmed. Verify before departure."),group(action("Open charging point",()=>ctx.openStation(s),true))));}
  result.append(e("p","These are approximate comparisons, not route or demand forecasts. No Uber, Ola, Rapido or bus operator data is connected; we cannot predict actual passenger demand or earnings.","evflow-secondary-note"));
 };
}
export function renderExperience(container,ctx){
 intro(container,"COMMUNITY EXPERIENCE","Charging & care rankings","Rank places using experience saved on this device. No fabricated public star ratings, or claims of network-wide reputation.");
 const reviews=ctx.getReviews();
 const list=rankByExperience([...ctx.getStations(),...ctx.getCare()],reviews);
 if(!list.length)container.append(e("p","No places listed around your current location.","evflow-empty"));
 for(const s of list.slice(0,30)){const score=reviewScore(reviews[s.id]);container.append(card(e("strong",s.name),e("p",score===null?"Not rated on this device":score.toFixed(1)+" / 5 · your saved rating"),e("p",Number.isFinite(s.distanceKm)?s.distanceKm.toFixed(1)+" km away":""),group(action("Open on map",()=>s.kind?ctx.openCare(s):ctx.openStation(s),true))));}
}
