import {renderVehicleVisual,vehicleHealthDemo} from "./vehicle-visual.mjs";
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
export function renderProfile(container,ctx){
 const profile=ctx.getProfile?.(),stored=ctx.read?.(OWNER_KEY,{})??{},owner={name:typeof stored.name==="string"?stored.name.slice(0,60):"",model:typeof stored.model==="string"&&stored.vehicleKey===(profile?.type||"")+":"+(profile?.brand||"")?stored.model.slice(0,60):""};
 let cleanScene=()=>{};
 const page=el("article","evf-profile");container.append(page);
 const intro=el("section","evf-profile-intro");
 const introTop=el("div","evf-profile-top");
 const avatar=el("div","evf-profile-avatar",String(owner.name??"").trim().slice(0,1).toUpperCase()||"⚡");
 const introContent=el("div","evf-profile-intro-copy");
 const title=el("h1",null,owner.name?.trim()?owner.name.trim():"My EV profile");
 introContent.append(el("span","evf-kicker","YOUR EV SPACE"),title,el("p",null,profile?profile.brand+" · "+(typeLabels[profile.type]??"Electric vehicle"):"Select your electric vehicle"));
 introTop.append(avatar,introContent);
 intro.append(introTop,el("span","evf-demo-tag","Local profile · not connected"));
 const form=el("form","evf-owner-form");
 function field(label,value,placeholder,max){
  const wrap=el("label","evf-field",label),input=el("input");input.type="text";input.value=typeof value==="string"?value:"";input.placeholder=placeholder;input.maxLength=max;input.autocomplete="off";wrap.append(input);form.append(wrap);return input;
 }
 const name=field("Your name (optional)",owner.name,"e.g. Snehith",60);
 const model=field("Vehicle model (optional)",owner.model,"e.g. "+(profile?.type==="bike"?"Rizta":profile?.type==="auto"?"Apé E-City":profile?.type==="bus"?"Electric city bus":"Nexon EV"),60);
 const save=el("button","evf-action evf-action-primary","Save profile");save.type="submit";
 const edit=el("button","evf-action","Change vehicle");edit.type="button";edit.onclick=()=>ctx.editVehicle?.();
 const actions=el("div","evf-form-actions");actions.append(save,edit);form.append(actions);
 form.onsubmit=ev=>{ev.preventDefault();const data={name:name.value.trim(),model:model.value.trim(),vehicleKey:(profile?.type||"")+":"+(profile?.brand||"")};if(ctx.save?.(OWNER_KEY,data)===false){ctx.toast?.("Profile could not be saved on this device.");return;}title.textContent=data.name||"My EV profile";avatar.textContent=(data.name.slice(0,1).toUpperCase()||"⚡");ctx.toast?.("Profile saved on this device.");};
 intro.append(form,el("p","evf-profile-privacy","Stored on this device only. No phone number, vehicle registration or telemetry is needed."));
 page.append(intro);
 const bookings=ctx.getBookings?.()??[],spent=profileSpend(bookings);
 const stats=el("section","evf-stat-section");
 stats.append(el("span","evf-kicker","MY CHARGING"),el("h2",null,"Charging activity"));
 const grid=el("div","evf-stat-grid");
 for(const [label,value,note] of [["Charging spend",money(spent.amount),"Recorded demo payments"],["Paid sessions",String(spent.count),"Settled demo records only"],["Energy charged",spent.energy.toLocaleString("en-IN",{maximumFractionDigits:1})+" kWh","Recorded demo energy"],["Reservations",String(Array.isArray(bookings)?bookings.filter(b=>!b?.cancelled&&b?.status!=="cancelled").length:0),"Local reservations"]]){
  const card=el("div","evf-stat-card");card.append(el("span",null,label),el("strong",null,value),el("small",null,note));grid.append(card);
 }
 stats.append(grid,el("p","evf-scene-note","No real charges or energy readings are shown without an authorized provider. A reservation is not a payment."));
 page.append(stats);
 cleanScene=renderVehicleVisual(page,profile,{mode:"profile"});
 const health=el("section","evf-health-section");
 const heading=el("div","evf-health-head");heading.append(el("div",null),el("span","evf-demo-tag","Simulated"));heading.firstChild.append(el("span","evf-kicker","SYSTEMS"),el("h2",null,"Vehicle condition"));
 health.append(heading,el("p","evf-health-summary","Example battery state of health: 94%. Example state of charge: 64%. Not measured from your selected EV."));
 const hs=el("div","evf-health-grid");
 for(const part of vehicleHealthDemo()){
  const card=el("div","evf-health-card");
  const h=el("div","evf-health-card-head");h.append(el("strong",null,part.name),el("b",null,part.value+"%"));
  const track=el("div","evf-health-track"),bar=el("span");bar.style.width=part.value+"%";bar.style.background=part.color;track.append(bar);
  card.append(h,track,el("small",null,part.detail));hs.append(card);
 }
 health.append(hs,el("p","evf-scene-note","Future vehicle health readings require manufacturer-approved sensor access and validation. These sample values cannot identify faults or indicate that a vehicle is safe to drive."));
 page.append(health);
 const out=el("section","evf-signout");
 out.append(el("h2",null,"Switch to another EV"),el("p",null,"Sign out of this local profile to choose a friend’s or relative’s vehicle."));
 const button=el("button","evf-action evf-signout-button","Sign out");button.type="button";button.onclick=()=>ctx.signOut?.();out.append(button);page.append(out);
 return ()=>cleanScene();
}
