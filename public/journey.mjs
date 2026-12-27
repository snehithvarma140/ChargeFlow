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
export function renderBookings(container,ctx){
 let timer;const render=()=>{
  container.replaceChildren();intro(container,"YOUR JOURNEY","Bookings","View your charging reservations, demo sessions and payments. Actual operator booking, swap reservations and financial payments are not connected.");
  const bks=ctx.getBookings().slice().sort((a,b)=>b.from-a.from);if(!bks.length)container.append(e("p","No charging reservations yet. Open a green point on the map to choose a demo charging slot.","evflow-empty"));
  container.append(group(action("Find chargers on map",ctx.closeView,true),action("Plan a trip",()=>ctx.showFeature("trip"))));
  for(const b of bks){
   const state=bookingState(b);const c=card(e("span",state.toUpperCase()+" · DEMO","evflow-tag"),e("h3",b.stationName||"Charging station"),e("p",(b.portName||"Port")+" · "+fmt(b.from)+" – "+fmt(b.to)+" IST"));
   if(Number.isFinite(b.tariff))c.append(e("p","Locked sample tariff "+money(b.tariff)+"/kWh"));
   if(state==="reserved"){
    const form=e("form");const energy=inputNumber(5,.1,350,.1),minutes=inputNumber(30,1,180);
    form.append(field("Demo energy (kWh)",energy),field("Demo duration (minutes)",minutes));
    const submit=e("button","Simulate charging","evflow-primary");submit.type="submit";const row=group(submit,action("Cancel reservation",()=>{ctx.changeBooking(b,null);render();}));form.append(row);
    form.onsubmit=ev=>{ev.preventDefault();try{const next=createSession(b,energy.valueAsNumber,minutes.valueAsNumber,Date.now());if(!ctx.changeBooking(b,next))return;ctx.toast("Sample session started. No physical charger was activated.");render();}catch(err){ctx.toast(err.message);}};c.append(form);
   }else if(state==="charging"){c.append(e("p","Demo charge in progress · "+Math.max(1,Math.ceil((b.session.endAt-Date.now())/60000))+" min remaining"),e("progress"));const p=c.querySelector("progress");p.max=Math.max(1,b.session.endAt-b.session.startedAt);p.value=Math.max(0,Date.now()-b.session.startedAt);}
   else if(state==="completed"){c.append(e("strong","Sample amount due: "+money(b.session.estimatedTotal)),group(action("Record demo payment",()=>{try{if(!ctx.changeBooking(b,demoPay(b)))return;ctx.toast("Demo receipt recorded. No money moved.");render();}catch(err){ctx.toast(err.message);}},true)));}
   else if(state==="paid"){c.append(e("strong","Sample payment: "+money(b.receipt.total)),e("p","Demo receipt · "+fmt(b.receipt.paidAt)+" IST. No real funds transferred."));}
   else c.append(e("p","Slot ended without a recorded demo charge."));
   c.append(group(action("Station facilities",()=>ctx.showFeature("facilities",{stationId:b.stationId,stationName:b.stationName}))));container.append(c);
  }
  const alerts=card(e("h3","Charging completion alert"),e("p","Enable a reminder for simulated sessions while EVFlow is open. Once actual operator integrations are available, completion alerts can help drivers return and free charging points. They are not a guarantee against battery overheating or fire."));
  alerts.append(group(action("Enable completion notifications",async()=>{if(!("Notification" in window)){ctx.toast("This browser supports in-app reminders only.");return;}try{const result=await Notification.requestPermission();ctx.toast(result==="granted"?"Notifications allowed; demo alerts work while EVFlow is open.":"In-app reminders remain available.");}catch{ctx.toast("Use in-app reminders on this device.");}})));
  const swapping=card(e("h3","Battery swapping"),e("p","Swapping is model- and network-specific. No swap-slot integration is connected. Use the official provider to locate compatible stations or check availability."));
  const type=ctx.getProfile()?.type;
  if(["auto","bike"].includes(type))swapping.append(group(external("Battery Smart", "https://www.batterysmart.in/"),external("Indofast Energy","https://indofastenergy.com/legal/faq")));
  if(["bus","auto","bike","truck"].includes(type))swapping.append(group(external("SUN Mobility","https://www.sunmobility.com/technology/")));
  swapping.append(e("p","No provider partnership or local swap stock is confirmed."));
  const saved=ctx.read(FACILITY_KEY,[]);const visits=card(e("h3","Facility visits"),e("p","Saved local demonstration preferences only. The venue has not received or confirmed them."));
  for(const v of Array.isArray(saved)?saved:[]){const item=card(e("strong",v.name),e("p",v.facility+" · "+fmt(v.at)+" IST · "+v.guests+" guest(s)"),group(action("Cancel preference",()=>{ctx.save(FACILITY_KEY,saved.filter(x=>x.id!==v.id));render();})));visits.append(item);}
  if(!saved.length)visits.append(e("p","No facility preferences saved."));visits.append(group(action("Find facilities",()=>ctx.showFeature("facilities"))));
  container.append(alerts,swapping,visits,card(e("h3","Service appointments"),e("p","Your existing local demo service and repair visits are kept separate from charging reservations."),group(action("Open service appointments",()=>{ctx.closeView();ctx.openAppointments();}))));
 };
 render();timer=setInterval(()=>{if(!container.contains(document.activeElement)||document.activeElement?.tagName!=="INPUT")render();},30000);return ()=>clearInterval(timer);
}
const FACILITIES=[{id:"operator-voltran-rajanagaram",name:"Voltran Rajanagaram Charge Hub",lat:17.0709403,lon:81.8917002,items:["Food / cafeteria","Restrooms","Parking","Wi-Fi"],url:"https://www.voltran.in/",phone:"+917800174001",text:"Operator lists these facilities at this hub. Ask the hub directly about meals or seating; no hotel stay or real facility reservation is confirmed."}];
export function renderFacilities(container,ctx,selection={}){
 intro(container,"MAKE THE WAIT USEFUL","Facilities","Facilities are shown only when a station's operator publishes them. Check availability directly before travelling; no restaurants, hotels or payments are booked by EVFlow.");
 const chosen=selection.stationId||selection.id||null;
 const matches=chosen?FACILITIES.filter(f=>f.id===chosen):FACILITIES;
 if(chosen&&!matches.length)container.append(card(e("strong",selection.stationName||selection.name||"Selected station"),e("p","No owner-published facilities verified for this station. Nothing can be booked through EVFlow."),group(action("Browse published facilities",()=>ctx.showFeature("facilities")))));
 for(const f of matches){
  const c=card(e("span","OPERATOR-LISTED · NOT LIVE","evflow-tag"),e("h3",f.name),e("p",f.items.join(" · ")),e("p",f.text));
  const a=external("Operator website ↗",f.url);const call=e("a","Call hub","evflow-primary");call.href="tel:"+f.phone;c.append(group(call,a));
  const form=e("form");form.append(e("h4","Save a demo cafeteria visit"),e("p","This is a local preference, not a dining reservation. No request will be sent to the station."));
  const when=e("input");when.type="datetime-local";when.required=true;const guests=inputNumber(1,1,8);form.append(field("Preferred date and time (device local time)",when),field("Number of guests",guests));
  const submit=e("button","Save demo preference","evflow-primary");submit.type="submit";form.append(group(submit));
  form.onsubmit=ev=>{ev.preventDefault();const at=new Date(when.value).getTime();if(!Number.isFinite(at)||at<Date.now()){ctx.toast("Choose a future visit time.");return;}const old=ctx.read(FACILITY_KEY,[]);const next=[...(Array.isArray(old)?old:[]),{id:crypto.randomUUID(),name:f.name,facility:"Cafeteria",at,guests:guests.valueAsNumber,demo:true}];if(ctx.save(FACILITY_KEY,next)){ctx.toast("Local demo preference saved. No real reservation was made.");ctx.showFeature("bookings");}else ctx.toast("Could not save preference.");};
  c.append(form);container.append(c);
 }
 container.append(card(e("h3","Book later"),e("p","Actual food or lodging reservations will require owner-confirmed booking access. No invented facilities or bookings.")));
}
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
