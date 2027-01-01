/* Device-local, simulated credits and swapping. No financial or charger APIs. */
import {bookingState,demoPay} from "./flow-tools.mjs";
export const WALLET_KEY="cf-demo-wallet-topups-v1";
export const SWAP_KEY="cf-demo-swaps-v1";
const BOOKING_KEY="cf-demo-bookings-v1";
const validMoney=(v,max=1e9)=>typeof v==="number"&&Number.isFinite(v)&&v>0&&v<=max&&Math.abs(v*100-Math.round(v*100))<.000001;
const cents=v=>Math.round(v*100);
export const money=v=>"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:2});
const ownStrings=(v)=>typeof v==="string"&&v.length>0&&v.length<=200;

export function walletLedger(topups=[],bookings=[]){
 const distinct=new Set(),rows=[];
 for(const t of Array.isArray(topups)?topups:[]){
  if(!t||t.demo!==true||!ownStrings(t.id)||!Number.isFinite(t.at)||!validMoney(t.amount,5000)||distinct.has("t:"+t.id))continue;
  distinct.add("t:"+t.id);rows.push({id:t.id,kind:"topup",at:t.at,amount:t.amount,label:"Demo funds added"});
 }
 for(const b of Array.isArray(bookings)?bookings:[]){
  if(!b||!ownStrings(b.id)||distinct.has("b:"+b.id)||b.receipt?.demo!==true||b.receipt.method!=="wallet"||!Number.isFinite(b.receipt.paidAt)||!validMoney(b.receipt.total))continue;
  distinct.add("b:"+b.id);rows.push({id:b.id,kind:"payment",at:b.receipt.paidAt,amount:-b.receipt.total,label:b.stationName||"Charging session"});
 }
 const balance=rows.reduce((total,r)=>total+cents(r.amount),0)/100;
 return {balance,rows:rows.sort((a,b)=>b.at-a.at)};
}
export function walletTopup(topups,bookings,amount,now=Date.now(),id=globalThis.crypto.randomUUID()){
 if(!validMoney(amount,5000)||amount<10)throw Error("Enter a demo amount from ₹10 to ₹5,000, with up to two decimal places.");
 if(!Number.isFinite(now)||!ownStrings(id))throw Error("Invalid demo transaction.");
 const rows=Array.isArray(topups)?topups:[];
 if(rows.some(t=>t?.id===id))throw Error("Demo top-up already recorded.");
 if(walletLedger(rows,bookings).balance+amount>10000)throw Error("Demo wallet balance cannot exceed ₹10,000.");
 return [...rows,{id,amount,at:now,demo:true}];
}
export function walletPayBooking(booking,topups,bookings,now=Date.now()){
 const latest=(Array.isArray(bookings)?bookings:[]).find(b=>b?.id===booking?.id);
 if(!latest||bookingState(latest,now)!=="completed")throw Error("This booking is not awaiting demo payment; refresh Bookings.");
 if(!validMoney(latest.session?.estimatedTotal))throw Error("Invalid sample bill.");
 if(cents(walletLedger(topups,bookings).balance)<cents(latest.session.estimatedTotal))throw Error("Insufficient demo balance. Add practice credits or use mock online payment.");
 const paid=demoPay(latest,now);
 return {...paid,receipt:{...paid.receipt,method:"wallet"}};
}
// Serialize demo ledger writes in tabs that support Web Locks. Local writes
// are otherwise synchronous, and never represent actual financial transactions.
export async function withBookingLock(fn){
 if(globalThis.navigator?.locks?.request)return navigator.locks.request("evflow-local-demo-ledger",async()=>fn());
 return fn();
}
function localBookings(ctx){const b=ctx.read(BOOKING_KEY,ctx.getBookings());return Array.isArray(b)?b:[];}
export function currentWallet(ctx){return walletLedger(ctx.read(WALLET_KEY,[]),localBookings(ctx));}
export function performWalletPayment(ctx,booking){
 const bookings=localBookings(ctx),paid=walletPayBooking(booking,ctx.read(WALLET_KEY,[]),bookings),latest=bookings.find(b=>b.id===booking.id);
 // The receipt is the wallet debit, so changing the booking is a single write
 // rather than separately subtracting balance and hoping both writes succeed.
 if(!ctx.changeBooking(latest,paid))throw Error("Demo payment was not saved. Your demo credits were not deducted.");
 return paid;
}
export function performOnlinePayment(ctx,booking){
 const b=localBookings(ctx).find(b=>b.id===booking.id);
 if(!b)throw Error("This reservation is no longer saved.");
 const paid=demoPay(b);
 if(!ctx.changeBooking(b,paid))throw Error("Mock online payment was not saved.");
 return paid;
}

const SWAP_PROVIDERS=[
 {id:"battery-smart",name:"Battery Smart",types:["bike","auto"],url:"https://www.batterysmart.in/drivers",detail:"Exchange a depleted compatible pack for a charged pack using the network’s driver service."},
 {id:"indofast",name:"Indofast Energy",types:["bike","auto"],url:"https://indofastenergy.com/legal/faq",detail:"Onboard a compatible partner vehicle, confirm package and network terms. Provider bills according to its energy-use plan."},
 {id:"sun-mobility",name:"SUN Mobility",types:["bike","auto","bus","truck"],url:"https://www.sunmobility.com/technology/",detail:"Uses dedicated modular battery docks and Quick Interchange Stations. Fleet/bus eligibility requires provider confirmation."}
];
export function swapProviders(type){return SWAP_PROVIDERS.filter(p=>p.types.includes(type));}
const typePacks={bike:1,auto:2,bus:4,truck:3};
function swapProfileKey(profile){return [profile?.type,profile?.brand,profile?.model||""].map(v=>String(v||"").trim().toLowerCase()).join(":");}
export function swapQuote(type,packCount){if(!Object.hasOwn(typePacks,type)||!Number.isInteger(packCount)||packCount<1||packCount>4)throw Error("Choose a compatible demonstration battery setup.");return packCount*90;}
export function demoSwapReservation(records,profile,providerId,packCount,when,compatibilityConfirmed,now=Date.now(),id=globalThis.crypto.randomUUID()){
 const provider=swapProviders(profile?.type).find(p=>p.id===providerId);
 if(!provider||!compatibilityConfirmed)throw Error("Select a compatible network and confirm you are using a swap-capable demonstration vehicle.");
 if(!Number.isFinite(when)||when<now+60000||when>now+7*86400000||!ownStrings(id))throw Error("Select a sample slot at least one minute ahead and within seven days.");
 const rows=Array.isArray(records)?records:[];
 if(rows.some(r=>r?.id===id||r?.demo&&r.status==="reserved"&&r.profileKey===swapProfileKey(profile)))throw Error("An active local swap reservation already exists for this vehicle.");
 return [...rows,{id,profileKey:swapProfileKey(profile),providerId,packCount,scheduledAt:when,createdAt:now,status:"reserved",amount:swapQuote(profile.type,packCount),demo:true}];
}
export function updateDemoSwap(records,id,next,now=Date.now()){
 const rows=Array.isArray(records)?records:[];
 const current=rows.find(r=>r?.id===id&&r.demo===true);
 if(!current||current.status!=="reserved"||!["completed","cancelled"].includes(next)||!Number.isFinite(now))throw Error("This sample reservation is no longer active.");
 return rows.map(r=>r===current?{...r,status:next,updatedAt:now}:r);
}
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
function btn(text,fn,primary=false){const b=e("button",text,primary?"evflow-primary":"evflow-secondary");b.type="button";b.onclick=fn;return b;}
function group(...nodes){const x=e("div",null,"evflow-actions");x.append(...nodes);return x;}
function field(label,input){const el=e("label",label,"evflow-field");el.append(input);return el;}
function card(...nodes){const x=e("section",null,"evflow-card");x.append(...nodes);return x;}
const fmt=t=>new Date(t).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";
function external(text,url){const a=e("a",text,"evflow-secondary");a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
export function makeWalletButton(ctx,onClick){
 const b=btn("",onClick);
 b.className="evflow-wallet-trigger";
 b.setAttribute("aria-label","Open practice wallet");b.setAttribute("aria-expanded","false");
 const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("fill","none");icon.setAttribute("stroke","currentColor");icon.setAttribute("stroke-width","1.8");icon.setAttribute("aria-hidden","true");icon.setAttribute("stroke-linejoin","round");
 const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d","M3 7.5V6a2.5 2.5 0 0 1 2.5-2.5h12A2.5 2.5 0 0 1 20 6v1.5M3 7.5h17a1 1 0 0 1 1 1V20H5a2 2 0 0 1-2-2V7.5Zm18 4h-5a2.5 2.5 0 0 0 0 5h5");icon.append(p);
 const value=e("span"),small=e("small","Practice wallet"),strong=e("strong",money(currentWallet(ctx).balance));value.append(small,strong);b.append(icon,value);
 return b;
}
export function renderWallet(ctx,onChange){
 const {balance,rows}=currentWallet(ctx);
 const box=card(e("span","SIMULATED CREDITS","evflow-tag"),e("h3","EVFlow wallet"),e("strong",money(balance),"evflow-wallet-balance"),e("p","Simulated credits only. No real money or bank account."));
 box.classList.add("evflow-wallet-panel");box.id="evflow-wallet-panel";
 const form=e("form",null,"evflow-wallet-topup");
 const amount=e("input");amount.type="number";amount.min="10";amount.max="5000";amount.step=".01";amount.required=true;amount.value="500";amount.inputMode="decimal";
 form.append(field("Add practice credits (₹)",amount));
 form.append(group(...[100,500,1000].map(n=>btn(money(n),()=>{amount.value=String(n);}))));
 const submit=e("button","Add practice credits","evflow-primary");submit.type="submit";form.append(e("p","Local demo credits only. No bank account linked or charged.","evflow-action-notice"),group(submit));
 form.onsubmit=async ev=>{ev.preventDefault();if(submit.disabled)return;submit.disabled=true;
  try{await withBookingLock(()=>{
   const next=walletTopup(ctx.read(WALLET_KEY,[]),localBookings(ctx),amount.valueAsNumber);
   if(!ctx.save(WALLET_KEY,next))throw Error("Browser storage unavailable. Demo funds were not added.");
  });ctx.toast("Demo credits added. No money moved.");onChange();}catch(err){ctx.toast(err.message);submit.disabled=false;}
 };
 box.append(form,e("h4","Transaction history"));
 if(!rows.length)box.append(e("p","No transactions yet."));
 const list=e("div",null,"evflow-wallet-ledger");for(const row of rows){const r=e("div",null,"evflow-wallet-ledger-row");const info=e("div");info.append(e("strong",row.label),e("small",fmt(row.at)));r.append(info,e("strong",(row.amount<0?"−":"+")+money(Math.abs(row.amount)),row.amount<0?"debit":"credit"));list.append(r);}box.append(list);
 return box;
}
export function renderSwaps(ctx,onChange){
 const profile=ctx.getProfile(),providers=swapProviders(profile?.type);
 const box=card(e("span","NETWORK-SPECIFIC","evflow-tag"),e("h3","Battery swapping"),e("p","For a vehicle built and enrolled to use an approved swap battery, exchange a depleted pack for a charged one at its supported network. Not all removable batteries are swappable."));
 box.classList.add("evflow-swap-panel");
 const steps=e("ol",null,"evflow-swap-steps");
 for(const [a,b] of [["Confirm compatibility","Check exact vehicle, pack and provider account; confirm station stock and terms in the official app."],["Choose a station","Find an approved station and check availability or appointment options with the operator."],["Exchange at the station","Follow the trained operator or kiosk's instructions. Never open, modify or force a high-voltage battery."],["Continue your journey","Verify the pack is recognized and the provider's actual energy/rental bill. Keep the receipt."]]){
  const li=e("li");li.append(e("strong",a),e("p",b));steps.append(li);
 }box.append(steps);
 if(!providers.length){
  box.append(e("p",profile?.brand?"Swapping is not enabled for your selected "+profile.brand+" vehicle in EVFlow. Continue with compatible plug-in charging unless the manufacturer explicitly confirms a swap service.":"Select a compatible vehicle in your profile to explore the swap demo.","evflow-swap-warning"));return box;
 }
 const info=e("div",null,"evflow-swap-providers");
 for(const p of providers){const row=e("div");row.append(e("strong",p.name),e("p",p.detail),group(external("Official provider information ↗",p.url)));info.append(row);}box.append(info);
 box.append(e("p","Practice reservation only. Verify actual stations, compatibility and prices with the provider.","evflow-swap-warning"));
 const all=ctx.read(SWAP_KEY,[]),records=(Array.isArray(all)?all:[]).filter(r=>r?.demo&&r.profileKey===swapProfileKey(profile)),active=records.find(r=>r.status==="reserved");
 if(!active){
  const form=e("form"),network=e("select"),pack=e("select"),slot=e("select"),confirm=e("input");confirm.type="checkbox";confirm.required=true;
  for(const p of providers){const option=e("option",p.name);option.value=p.id;network.append(option);}
  for(let i=1;i<=4;i++){const option=e("option",String(i)+" pack"+(i===1?"":"s"));option.value=String(i);pack.append(option);}pack.value=String(typePacks[profile.type]||1);
  // Sample appointment windows, never claim actual provider availability.
  const start=Math.ceil((Date.now()+10*60*1000)/(30*60*1000))*30*60*1000;
  for(let i=0;i<4;i++){const when=start+i*30*60*1000,opt=e("option",fmt(when));opt.value=String(when);slot.append(opt);}
  const total=e("strong",money(swapQuote(profile.type,Number(pack.value))),"evflow-swap-price");
  pack.onchange=()=>{total.textContent=money(swapQuote(profile.type,Number(pack.value)));};
  const check=e("label",null,"evflow-swap-confirm");check.append(confirm,e("span","I understand this demo assumes a compatible vehicle and that real compatibility must be verified with its manufacturer/provider."));
  const cost=e("div",null,"evflow-swap-estimate");cost.append(e("span","Illustrative swap total (₹90 per demo pack; not a provider tariff)"),total);
  form.append(field("Battery provider",network),field("Battery count",pack),field("Preferred time",slot),cost,check);
  const submit=e("button","Reserve demo swap","evflow-primary");submit.type="submit";form.append(e("p","Saved on this device only. No pack reserved, provider notified or payment made.","evflow-action-notice"),group(submit));
  form.onsubmit=async ev=>{ev.preventDefault();if(submit.disabled)return;submit.disabled=true;try{await withBookingLock(()=>{
   const next=demoSwapReservation(ctx.read(SWAP_KEY,[]),profile,network.value,Number(pack.value),Number(slot.value),confirm.checked);
   if(!ctx.save(SWAP_KEY,next))throw Error("Unable to save this demo swap.");
  });ctx.toast("Sample swap saved locally. No station notified.");onChange();}catch(err){submit.disabled=false;ctx.toast(err.message);}};
  box.append(form);
 }
 if(records.length){
  const history=e("section",null,"evflow-swap-history");history.append(e("h4","My swap requests"));
  for(const r of records.slice().sort((a,b)=>b.createdAt-a.createdAt).slice(0,20)){
   const item=card(e("span",r.status.toUpperCase()+" · PRACTICE","evflow-tag"),e("strong",providers.find(p=>p.id===r.providerId)?.name||"Sample swap network"),e("p",fmt(r.scheduledAt)+" · "+r.packCount+" pack(s) · "+money(r.amount)+" estimated cost"));
   if(r.status==="reserved"){
    const update=async status=>{try{await withBookingLock(()=>{if(!ctx.save(SWAP_KEY,updateDemoSwap(ctx.read(SWAP_KEY,[]),r.id,status)))throw Error("Could not save sample status.");});ctx.toast(status==="completed"?"Sample swap completed. No battery or funds transferred.":"Demo swap cancelled.");onChange();}catch(err){ctx.toast(err.message);}};
    item.append(e("p","These controls update only the local practice record.","evflow-action-notice"),group(btn("Complete swap simulation",()=>update("completed"),true),btn("Cancel demo swap",()=>update("cancelled"))));
   }else if(r.status==="completed")item.append(e("p","Sample session record only. No payment was collected."));
   history.append(item);
  }box.append(history);
 }
 return box;
}
