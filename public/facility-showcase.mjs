/* Local-only illustrative facility booking experience; no operator integration. */
export const FACILITY_KEY="cf-facility-visits-v1";
export const FACILITY_HUB=Object.freeze({id:"operator-voltran-rajanagaram",name:"Voltran Rajanagaram Charge Hub",address:"Rajanagaram · Rajahmundry, Andhra Pradesh",url:"https://www.voltran.in/",phone:"+917800174001"});
export const FACILITY_OPTIONS=Object.freeze([
 {id:"restaurant",name:"Restaurant & café",category:"DINE",detail:"Take a relaxed meal break while your EV charges.",tag:"Food listed",price:249,unit:"guest",length:"45-minute table",stock:"Table times",reservation:"Table for",alt:"Illustrative photograph of a warmly lit restaurant"},
 {id:"hotel",name:"Hotel & overnight stay",category:"REST",detail:"Preview a comfortable room for a longer journey.",tag:"Not verified at hub",price:1499,unit:"room",length:"One night",stock:"Room times",reservation:"Guests",alt:"Illustrative photograph of a modern hotel room"},
 {id:"market",name:"Convenience mini-mart",category:"SHOP",detail:"Pick up travel essentials, snacks and drinks.",tag:"Not verified at hub",price:149,unit:"pack",length:"15-minute pickup",stock:"Pickup times",reservation:"Packs",alt:"Illustrative photograph of convenience store shelves"},
 {id:"lounge",name:"Traveler lounge",category:"RELAX",detail:"Pause, use Wi-Fi and enjoy a comfortable wait.",tag:"Wi-Fi/restrooms listed",price:0,unit:"guest",length:"30-minute visit",stock:"Visit times",reservation:"Guests",alt:"Illustrative photograph of a bright waiting lounge"}
]);
const IST=19800000;
const toDate=t=>new Date(t+IST).toISOString().slice(0,10);
const money=n=>n===0?"Free":"₹"+n.toLocaleString("en-IN");
const allTimes=["07:00","08:30","10:00","11:30","13:00","14:30","16:00","17:30","19:00","20:30","22:00"];
const timeString=t=>new Date(t).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
export function demoFacilityTimes(date,now=Date.now()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<toDate(now)||date>toDate(now+14*86400000))return [];
 return allTimes.filter(t=>Date.parse(date+"T"+t+":00+05:30")>now);
}
export function makeFacilityVisit({facilityId,date,time,quantity},now=Date.now(),id=globalThis.crypto.randomUUID()){
 const o=FACILITY_OPTIONS.find(f=>f.id===facilityId),at=Date.parse(date+"T"+time+":00+05:30");
 if(!o||!demoFacilityTimes(date,now).includes(time)||!Number.isInteger(quantity)||quantity<1||quantity>8)throw Error("Choose a sample time and valid quantity.");
 return {id,name:FACILITY_HUB.name,stationId:FACILITY_HUB.id,facility:o.name,facilityId:o.id,at,guests:quantity,quantity,unit:o.unit,total:o.price*(o.unit==="room"?Math.ceil(quantity/2):quantity),status:"requested",demo:true};
}
// Keep a cancellation record, including legacy local requests without a status.
// Never imply that a venue has received, confirmed or cancelled a reservation.
export function cancelFacilityVisit(records,id,now=Date.now()){
 const rows=Array.isArray(records)?records:[];
 const visit=rows.find(v=>v?.id===id);
 if(!visit||visit.status==="cancelled"||!Number.isFinite(now))throw Error("This local request is no longer active.");
 return rows.map(v=>v===visit?{...v,status:"cancelled",cancelledAt:now}:v);
}
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node};
const action=(text,fn,main=false)=>{const b=el("button",text,main?"evflow-primary":"evflow-secondary");b.type="button";b.onclick=fn;return b};
const actions=(...children)=>{const row=el("div",null,"evflow-actions");row.append(...children);return row};
const link=(text,href)=>{const a=el("a",text,"evflow-secondary");a.href=href;if(href.startsWith("https:")){a.target="_blank";a.rel="noopener noreferrer"}return a};
const field=(name,input)=>{const label=el("label",name,"evflow-field");label.append(input);return label};
export function renderFacilityShowcase(container,ctx,selection={}){
 const root=el("section",null,"facility-showcase");
 root.append(el("p","MAKE THE WAIT YOURS","evflow-kicker"),el("h1","Facilities","evflow-title"),el("p","Plan a comfortable stop while your EV charges.","evflow-intro"));
 const chosen=selection.stationId||selection.id||null;
 if(chosen&&chosen!==FACILITY_HUB.id){
  const notice=el("p","No owner-published facilities are verified for your selected station. The booking preview below features only the separate Voltran Rajanagaram hub.","facility-notice");root.append(notice);
 }
 const hub=el("div",null,"facility-hub");
 const hubText=el("div");hubText.append(el("span","FACILITY BOOKING","facility-eyebrow"),el("h2",FACILITY_HUB.name),el("p",FACILITY_HUB.address),el("p","Listed amenities: food, Wi-Fi, restrooms and parking. Other facilities are unverified."));
 hub.append(hubText,actions(link("Operator website ↗",FACILITY_HUB.url),link("Call hub","tel:"+FACILITY_HUB.phone)));root.append(hub);
 root.append(el("p","Reference photos and example prices/times only. No real booking or payment.","facility-disclaimer"));
 const grid=el("div",null,"facility-grid"),booking=el("section",null,"facility-checkout");booking.hidden=true;
 let current=null;
 function showBooking(option){
  current=option;
  for(const button of grid.querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.dataset.facility===option.id));
  booking.hidden=false;booking.replaceChildren();
  const head=el("div",null,"facility-checkout-head"),text=el("div");text.append(el("p","YOUR DEMO RESERVATION","facility-eyebrow"),el("h2",option.name),el("p",FACILITY_HUB.name+" · "+option.length));head.append(text,action("Close",()=>{booking.hidden=true;current=null;for(const button of grid.querySelectorAll("button"))button.setAttribute("aria-pressed","false");}));booking.append(head);
  const form=el("form"),fields=el("div",null,"facility-form-grid"),date=el("input"),time=el("select"),quantity=el("input"),summary=el("div",null,"facility-summary"),total=el("strong");
  const now=Date.now();date.type="date";date.min=toDate(now);date.max=toDate(now+14*86400000);date.required=true;date.value=demoFacilityTimes(date.min,now).length?date.min:toDate(now+86400000);
  time.required=true;quantity.type="number";quantity.min="1";quantity.max="8";quantity.step="1";quantity.value=option.id==="restaurant"?"2":"1";quantity.required=true;
  function updateTimes(){
   time.replaceChildren();const times=demoFacilityTimes(date.value);
   if(!times.length){const o=el("option","No sample times remaining");o.value="";time.append(o);return;}
   for(const t of times){const o=el("option",t+" IST");o.value=t;time.append(o);}
  }
  function updateTotal(){
   const n=quantity.valueAsNumber;if(!Number.isInteger(n)||n<1||n>8){total.textContent="Choose 1–8";return;}
   total.textContent=money(option.price*(option.unit==="room"?Math.ceil(n/2):n));
  }
  date.addEventListener("change",updateTimes);quantity.addEventListener("input",updateTotal);updateTimes();updateTotal();
  fields.append(field("Visit date",date),field("Example "+option.stock.toLowerCase(),time),field(option.reservation,quantity));
  const totalText=el("div");totalText.append(el("span","Sample total · unverified"),total);summary.append(totalText,el("p","Not a venue quote or verified availability."));
  const submit=el("button","Save demo booking request","evflow-primary");submit.type="submit";form.append(fields,summary,el("p","Saved on this device only. No reservation sent and no payment made.","evflow-action-notice"),actions(submit));booking.append(form);
  form.onsubmit=ev=>{ev.preventDefault();try{
   if(current!==option)return;
   const r=makeFacilityVisit({facilityId:option.id,date:date.value,time:time.value,quantity:quantity.valueAsNumber});
   const old=ctx.read(FACILITY_KEY,[]);if(!ctx.save(FACILITY_KEY,[...(Array.isArray(old)?old:[]),r])){ctx.toast("Could not save demo booking.");return}
   ctx.toast("Demo facility booking saved on this device.");
   booking.replaceChildren(); const done=el("div",null,"facility-confirmation");done.setAttribute("role","status");done.append(el("span","✓","facility-check"),el("p","REQUEST SAVED","facility-eyebrow"),el("h2",r.facility),el("p",timeString(r.at)+" IST · "+money(r.total)+" total"),el("p","Saved locally; not sent to the venue. No money moved."),actions(action("View bookings",()=>ctx.showFeature("bookings"),true),action("Choose another facility",()=>{booking.hidden=true;current=null;grid.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed","false"));grid.scrollIntoView({block:"start",behavior:"smooth"})})));booking.append(done);
  }catch(err){ctx.toast(err.message)}};
  requestAnimationFrame(()=>{booking.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});date.focus({preventScroll:true})});
 }
 for(const o of FACILITY_OPTIONS){
  const card=el("article",null,"facility-card"),photo=el("div",null,"facility-photo"),image=el("img");image.src="/facility-images/"+o.id+".webp";image.alt=o.alt;image.width=800;image.height=500;image.loading="lazy";image.decoding="async";
  photo.append(image,el("span",o.category,"facility-category"),el("span","Illustrative photo","facility-photo-label"));
  const content=el("div",null,"facility-card-body"),tag=el("span",o.tag,"facility-verification"),caption=el("div",null,"facility-card-caption");
  const title=el("div");title.append(el("h2",o.name),el("p",o.detail));caption.append(title);
  const cost=el("div",null,"facility-price");cost.append(el("strong",money(o.price)),el("small",o.price===0?"Sample price":"Sample / "+o.unit));caption.append(cost);
  const book=action("Choose "+({restaurant:"table",hotel:"room",market:"pickup",lounge:"visit"}[o.id]),()=>showBooking(o),true);book.dataset.facility=o.id;book.setAttribute("aria-pressed","false");content.append(tag,caption,el("p",o.length,"facility-duration"),actions(book));card.append(photo,content);grid.append(card);
 }
 root.append(grid,booking);
 const credits=el("details",null,"facility-credits");credits.append(el("summary","Photo credits & booking information"),el("p","Illustrative photographs licensed for use by Pexels. No affiliation or endorsement implied. These examples do not establish actual amenities or availability at the hub."),link("Pexels license ↗","https://www.pexels.com/license/"),link("Operator listing ↗",FACILITY_HUB.url));root.append(credits);
 container.append(root);
}
