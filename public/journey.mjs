import {renderFacilityShowcase} from "./facility-showcase.mjs";
import {bookingState,createSession,demoPay,commercialSuggestions,rankByExperience,reviewScore} from "./flow-tools.mjs";
const e=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const action=(text,fn,primary=false)=>{const b=e("button",text,primary?"evflow-primary":"evflow-secondary");b.type="button";b.onclick=fn;return b;};
const group=(...items)=>{const box=e("div",null,"evflow-actions");box.append(...items);return box;};
const fmt=t=>new Date(t).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
const money=v=>"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:2});
function intro(box,kicker,title,text){box.append(e("p",kicker,"evflow-kicker"),e("h1",title,"evflow-title"),e("p",text,"evflow-intro"));}
function field(label,input){const l=e("label",label,"evflow-field");l.append(input);return l;}
function inputNumber(value,min,max,step=1){const i=e("input");i.type="number";i.min=min;i.max=max;i.step=step;i.value=value;i.required=true;return i;}
function select(options){const s=e("select");for(const [value,label] of options){const o=e("option",label);o.value=value;s.append(o);}return s;}
function card(...contents){const c=e("article",null,"evflow-card");c.append(...contents);return c;}
const FACILITY_KEY="cf-facility-visits-v1";
const external=(label,url)=>{const a=e("a",label,"evflow-secondary");a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;};
const CONNECTORS=[["any","Not sure — verify before travel"],["CCS2","CCS2"],["Type 2","Type 2"],["LEV DC","LEV DC"],["Bharat AC001","Bharat AC001"],["Bharat DC001","Bharat DC001"],["CHAdeMO","CHAdeMO"]];
export function renderBookings(container,ctx,selection={}){
 let timer,signature="";const statusSignature=()=>ctx.getBookings().map(b=>b.id+":"+bookingState(b)).join("|");
 const render=()=>{signature=statusSignature();
  container.replaceChildren();intro(container,"YOUR JOURNEY","Bookings","View your charging reservations, demo sessions and payments. Actual operator booking, swap reservations and financial payments are not connected.");
  const bks=ctx.getBookings().slice().sort((a,b)=>(b.id===selection.reservationId)-(a.id===selection.reservationId)||b.from-a.from);if(!bks.length)container.append(e("p","No charging reservations yet. Open a green point on the map to choose a demo charging slot.","evflow-empty"));
  container.append(group(action("Find chargers on map",ctx.closeView,true),action("Plan a trip",()=>ctx.showFeature("trip"))));
  for(const b of bks){
   const state=bookingState(b);const c=card(e("span",state.toUpperCase()+" · DEMO","evflow-tag"),e("h3",b.stationName||"Charging station"),e("p",(b.portName||"Port")+" · "+fmt(b.from)+" – "+fmt(b.to)+" IST"));
   if(Number.isFinite(b.tariff))c.append(e("p","Locked sample tariff "+money(b.tariff)+"/kWh"));
   const steps=e("div",null,"evflow-demo-steps");for(const [i,title] of ["Reserve","Charge","Pay"].entries()){const step=e("span",(i+1)+" · "+title);const complete=state==="paid"||i===0||i===1&&["charging","completed"].includes(state);if(complete)step.className="done";steps.append(step);}c.append(steps);
   if(state==="reserved"){
    c.append(e("p","Demo session: 12 kWh · 1 minute simulation. No actual charger will be activated."));
    c.append(group(action("Continue demo charging",()=>{try{if(!ctx.changeBooking(b,createSession(b,12,1,Date.now())))return;ctx.toast("Demo session started. No physical charger was activated.");render();}catch(err){ctx.toast(err.message);}},true),action("Cancel reservation",()=>{ctx.changeBooking(b,null);render();})));
   }else if(state==="charging"){
    const countdown=e("strong","Charging in progress","evflow-live-countdown");countdown.dataset.booking=b.id;
    const p=e("progress");p.setAttribute("aria-label","Demo charging progress");p.dataset.booking=b.id;p.max=Math.max(1,b.session.endAt-b.session.startedAt);p.value=Math.max(0,Date.now()-b.session.startedAt);
    c.append(countdown,p,e("p","EVFlow will show the completed session and demo payment when the timer ends. No electricity or money is transferred."));
    c.append(group(action("Finish simulation now",()=>{const now=Date.now();if(!ctx.changeBooking(b,{...b,session:{...b.session,endAt:now}}))return;ctx.toast("Demo charge completed. You can now preview payment.");render();})));
   }else if(state==="completed"){
    const pay=e("section",null,"evflow-demo-payment");
    pay.append(e("span","✓ CHARGING COMPLETE · SAMPLE RECEIPT","evflow-tag"),e("h3","Demo payment"),e("p",b.session.energyKwh+" kWh · "+money(b.tariff)+"/kWh"),e("strong",money(b.session.estimatedTotal)),e("p","Example online checkout. No banking details or money are used."),group(action("Pay sample amount",()=>{try{if(!ctx.changeBooking(b,demoPay(b)))return;ctx.toast("Demo payment recorded. No money moved.");render();}catch(err){ctx.toast(err.message);}},true)));
    c.append(pay);
   }else if(state==="paid"){c.append(e("span","✓ DEMO PAYMENT COMPLETE","evflow-tag"),e("strong","Sample payment: "+money(b.receipt.total)),e("p","Demo receipt · "+fmt(b.receipt.paidAt)+" IST. No real funds transferred."));}
   else c.append(e("p","Slot ended without a recorded demo charge."));
   c.append(group(action("Station facilities",()=>ctx.showFeature("facilities",{stationId:b.stationId,stationName:b.stationName}))));container.append(c);
  }
  const alerts=card(e("h3","Charging completion alert"),e("p","Enable alerts for simulated sessions while EVFlow is open. Device notifications also require browser permission. These reminders are not connected to a physical charger or a guarantee against overheating or fire."));
  const deviceAllowed=()=>("Notification" in window&&Notification.permission==="granted");
  const enabled=()=>ctx.read("cf-completion-alert-v1",deviceAllowed())===true;
  const alertButton=action(enabled()?"✓ Completion alerts enabled":"Enable completion alerts",async()=>{
   const next=!enabled();if(!ctx.save("cf-completion-alert-v1",next)){ctx.toast("Could not save alert preference.");return;}
   if(next&&"Notification" in window&&Notification.permission==="default"){try{await Notification.requestPermission();}catch{}}
   ctx.toast(next?(deviceAllowed()?"Completion alerts and device notifications enabled.":"In-app completion alerts enabled. Device notifications are unavailable or not approved."):"Completion alerts turned off.");render();
  });
  alertButton.setAttribute("aria-pressed",String(enabled()));alertButton.classList.toggle("evflow-alert-enabled",enabled());
  alerts.append(group(alertButton),e("p",enabled()?(deviceAllowed()?"In-app alerts and device notifications enabled.":"In-app alerts enabled · device notifications not enabled."):"Alerts off. Completed sessions still appear in Bookings.","evflow-secondary-note"));
  const swapping=card(e("h3","Battery swapping"),e("p","Swapping is model- and network-specific. No swap-slot integration is connected. Use the official provider to locate compatible stations or check availability."));
  const type=ctx.getProfile()?.type;
  if(["auto","bike"].includes(type))swapping.append(group(external("Battery Smart", "https://www.batterysmart.in/"),external("Indofast Energy","https://indofastenergy.com/legal/faq")));
  if(["bus","auto","bike","truck"].includes(type))swapping.append(group(external("SUN Mobility","https://www.sunmobility.com/technology/")));
  swapping.append(e("p","No provider partnership or local swap stock is confirmed."));
  const saved=ctx.read(FACILITY_KEY,[]);const visits=card(e("h3","Facility visits"),e("p","Saved local demo bookings only. The venue has not received or confirmed them."));
  for(const v of Array.isArray(saved)?saved:[]){const item=card(e("strong",v.name),e("p",v.facility+" · "+fmt(v.at)+" IST · "+v.guests+" guest(s)"+(Number.isFinite(v.total)?" · "+money(v.total)+" sample total":"")),group(action("Cancel demo booking",()=>{ctx.save(FACILITY_KEY,saved.filter(x=>x.id!==v.id));render();})));visits.append(item);}
  if(!saved.length)visits.append(e("p","No demo facility bookings saved."));visits.append(group(action("Find facilities",()=>ctx.showFeature("facilities"))));
  container.append(alerts,swapping,visits);
 };
 function refreshCountdowns(){
  if(statusSignature()!==signature){render();return;}
  const now=Date.now();for(const b of ctx.getBookings()){if(bookingState(b,now)!=="charging")continue;
   const countdown=[...container.querySelectorAll(".evflow-live-countdown")].find(n=>n.dataset.booking===b.id);
   const p=[...container.querySelectorAll("progress[data-booking]")].find(n=>n.dataset.booking===b.id);
   if(countdown)countdown.textContent="Demo charging · "+Math.max(0,Math.ceil((b.session.endAt-now)/1000))+"s remaining";
   if(p)p.value=Math.max(0,Math.min(p.max,now-b.session.startedAt));
  }
 }
 render();refreshCountdowns();timer=setInterval(refreshCountdowns,1000);return ()=>clearInterval(timer);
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
