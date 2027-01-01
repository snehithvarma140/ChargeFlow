/* Owner-side practice tools: never send payments, complaints or charger listings. */
import {demoPay,roundMoney} from "./flow-tools.mjs";

export const PRIVATE_CHARGER_KEY="cf-private-charger-drafts-v1";
export const CHARGE_ISSUE_KEY="cf-charge-issue-drafts-v1";
const BOOKING_KEY="cf-demo-bookings-v1";
const CONNECTORS=["Type 2","CCS2","LEV DC","Bharat AC001","Bharat DC001","15A socket","Other / confirm"];
const ISSUE_TYPES=["Charger unavailable","Connector or cable issue","Incorrect charger status","Payment or refund issue","Booking or queue issue","Company support issue","Unsafe or inaccessible location","Other"];
const CHARGER_ACCESS=["Appointment only","Approved drivers only"];
const list=v=>Array.isArray(v)?v:[];
function shortText(value,label,min,max){
 const v=String(value??"").trim().replace(/\s+/g," ");
 if(v.length<min||v.length>max)throw Error(label+" must have "+min+"–"+max+" characters.");
 return v;
}
function number(value,label,min,max){
 if(value===null||value===""||typeof value==="boolean")throw Error("Enter a valid "+label+".");
 const n=Number(value);if(!Number.isFinite(n)||n<min||n>max)throw Error(label+" must be between "+min+" and "+max+".");return n;
}
const validId=v=>typeof v==="string"&&v.length>0&&v.length<=120;
const isoTime=v=>Number.isFinite(v)&&v>=0;
const localRecords=(ctx,key)=>list(ctx.read?.(key,[])).filter(v=>v?.demo===true);
const ensureSave=(ctx,key,data)=>{if(ctx.save?.(key,data)!==true)throw Error("This device could not save the change.");};
const latestBooking=(ctx,id)=>list(ctx.read?.(BOOKING_KEY,ctx.getBookings?.()??[])).find(b=>b?.id===id);

/* Direct UPI is a simulated checkout with no address, QR, intent or network call.
   Prepay is a separate illustrative overpayment scenario; only the real simulated
   energy bill becomes receipt.total, keeping spend analytics truthful. */
export function demoUpiPay(booking,{prepay=false,now=Date.now()}={}){
 if(booking?.demo!==true||!Number.isFinite(now))throw Error("Choose a valid local sample booking.");
 const paid=demoPay(booking,now);
 const total=paid.receipt.total;
 if(!Number.isFinite(total)||total<0)throw Error("Invalid sample bill.");
 if(!prepay){
  return total===0?paid:{...paid,receipt:{...paid.receipt,method:"upi",upiMode:"direct",demo:true}};
 }
 const authorized=roundMoney(Number(booking.session.plannedTotal));
 if(!booking.session.stoppedEarly||!Number.isFinite(authorized)||authorized<=total||authorized>100000)throw Error("Only an early-stop session with an original larger bill can demonstrate a refund.");
 return {...paid,receipt:{...paid.receipt,method:"upi",upiMode:"sample-prepaid",authorizedTotal:authorized,refund:{amount:roundMoney(authorized-total),status:"pending",requestedAt:now,demo:true}}};
}
export function performUpiPayment(ctx,booking,prepay=false){
 const latest=latestBooking(ctx,booking?.id);
 if(!latest)throw Error("This reservation is no longer saved.");
 const paid=demoUpiPay(latest,{prepay});
 if(!ctx.changeBooking(latest,paid))throw Error("Practice UPI receipt was not saved.");
 return paid;
}
export function refundRows(bookings){
 const seen=new Set();
 return list(bookings).filter(b=>{
  const r=b?.receipt,f=r?.refund;if(!validId(b?.id)||seen.has(b.id)||r?.demo!==true||r.method!=="upi"||r.upiMode!=="sample-prepaid"||!Number.isFinite(r.total)||r.total<0||!Number.isFinite(r.authorizedTotal)||f?.demo!==true||!Number.isFinite(f.amount)||f.amount<=0||roundMoney(r.authorizedTotal-r.total)!==f.amount||!isoTime(f.requestedAt)||!["pending","completed"].includes(f.status)||f.status==="completed"&&(!isoTime(f.completedAt)||f.completedAt<f.requestedAt))return false;
  seen.add(b.id);return true;
 }).sort((a,b)=>b.receipt.refund.requestedAt-a.receipt.refund.requestedAt);
}
export function completeDemoRefund(booking,now=Date.now()){
 if(!refundRows([booking]).length||booking.receipt.refund.status!=="pending"||!isoTime(now)||now<booking.receipt.refund.requestedAt)throw Error("There is no pending sample refund.");
 return {...booking,receipt:{...booking.receipt,refund:{...booking.receipt.refund,status:"completed",completedAt:now}}};
}
export function paymentMethodLabel(receipt){
 return receipt?.method==="no-charge"?"No payment needed":receipt?.method==="wallet"?"EVFlow practice wallet":receipt?.method==="upi"?"Direct UPI (simulation)":"Simulated online payment";
}

export function saveChargerDraft(records,input,{id=globalThis.crypto.randomUUID(),editId=null,now=Date.now()}={}){
 const rows=list(records);
 if(!validId(id)||!isoTime(now))throw Error("Invalid local charger record.");
 if(editId!==null&&(!validId(editId)||!rows.some(x=>x?.id===editId&&x.demo===true)))throw Error("This charger draft is no longer saved.");
 if(!editId&&(rows.length>=12||rows.some(x=>x?.id===id)))throw Error("Maximum 12 charger drafts on this device.");
 const name=shortText(input?.name,"Charger nickname",2,60);
 const area=shortText(input?.area,"City / general area",2,70);
 const connector=input?.connector,access=input?.access;
 if(!CONNECTORS.includes(connector)||!CHARGER_ACCESS.includes(access))throw Error("Choose a connector and access preference.");
 const power=number(input?.power,"charger power (kW)",.5,350),price=number(input?.price,"example tariff (₹/kWh)",0,100);
 const start=String(input?.start??""),end=String(input?.end??"");
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||start>=end)throw Error("Choose opening and closing times within the same day.");
 if(input?.permission!==true)throw Error("Confirm permission to share and that a professional safety check is needed.");
 const old=editId===null?null:rows.find(x=>x.id===editId);
 const record={id:old?.id??id,name,area,connector,power:Math.round(power*100)/100,price:roundMoney(price),access,start,end,status:old?.status==="paused"?"paused":"draft-ready",createdAt:old?.createdAt??now,updatedAt:now,demo:true};
 return old?rows.map(x=>x.id===editId?record:x):[record,...rows];
}
export function modifyChargerDraft(records,id,action,now=Date.now()){
 const rows=list(records),record=rows.find(x=>x?.id===id&&x.demo===true);
 if(!record||!["pause","resume","remove"].includes(action)||!isoTime(now))throw Error("Invalid charger draft action.");
 if(action==="remove")return rows.filter(x=>x!==record);
 if(action==="pause"&&record.status!=="draft-ready"||action==="resume"&&record.status!=="paused")throw Error("Charger draft is already in this state.");
 return rows.map(x=>x===record?{...x,status:action==="pause"?"paused":"draft-ready",updatedAt:now}:x);
}
function photoValue(v){return typeof v==="string"&&v.length<=120000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:null;}
export function saveIssueDraft(records,input,{id=globalThis.crypto.randomUUID(),now=Date.now()}={}){
 const rows=list(records);
 if(rows.length>=30)throw Error("Maximum 30 issue records. Remove an older draft first.");
 if(!validId(id)||!isoTime(now)||rows.some(x=>x?.id===id))throw Error("Invalid or duplicate local issue.");
 const scope=input?.scope;
 if(!["charger","company"].includes(scope)||!ISSUE_TYPES.includes(input?.category))throw Error("Choose the report type and an issue category.");
 const company=shortText(input?.company,"Charging company",2,90);
 const station=scope==="charger"?shortText(input?.station,"Station name",2,120):"";
 const charger=scope==="charger"?shortText(input?.charger,"Charger / bay reference",0,70):"";
 const description=shortText(input?.description,"Description",8,500);
 const photo=photoValue(input?.photo);
 if(input?.photo&&!photo)throw Error("The supplied photo could not be stored.");
 if(input?.consent!==true)throw Error("Confirm this report stays on this device and is not sent to the company.");
 return [{id,scope,company,station,charger,category:input.category,description,photo,createdAt:now,status:"local-draft",demo:true},...rows];
}
export function modifyIssueDraft(records,id,action,now=Date.now()){
 const rows=list(records),record=rows.find(x=>x?.id===id&&x.demo===true);
 if(!record||!["resolve","reopen","remove"].includes(action)||!isoTime(now))throw Error("Invalid report action.");
 if(action==="remove")return rows.filter(x=>x!==record);
 if(action==="resolve"&&record.status!=="local-draft"||action==="reopen"&&record.status!=="resolved-locally")throw Error("Report is already in this state.");
 return rows.map(x=>x===record?{...x,status:action==="resolve"?"resolved-locally":"local-draft",updatedAt:now}:x);
}

const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const card=(...nodes)=>{const n=e("section",null,"evflow-card evflow-network-panel");n.append(...nodes);return n;};
const group=(...nodes)=>{const n=e("div",null,"evflow-actions");n.append(...nodes);return n;};
const action=(text,fn,primary=false)=>{const b=e("button",text,primary?"evflow-primary":"evflow-secondary");b.type="button";b.onclick=fn;return b;};
const submit=text=>{const b=e("button",text,"evflow-primary");b.type="submit";return b;};
const field=(label,input)=>{const n=e("label",label,"evflow-field");n.append(input);return n;};
const input=(value="",type="text",max=120)=>{const n=e("input");n.type=type;n.value=value;n.maxLength=max;n.autocomplete="off";return n;};
const select=(options,value)=>{const n=e("select");for(const [val,label] of options){const o=e("option",label);o.value=val;n.append(o);}n.value=value??options[0]?.[0];return n;};
const check=(text)=>{const label=e("label",null,"evflow-swap-confirm"),el=input("","checkbox");el.required=true;label.append(el,e("span",text));return {label,el};};
const fmt=t=>new Date(t).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})+" IST";
const money=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
function row(label,value){const n=e("div",null,"evflow-booking-row");n.append(e("span",label),e("strong",value));return n;}
function message(node,text){node.textContent=text;}
export function renderRefundTracker(ctx,onChange,withLock=fn=>fn()){
 const box=card(e("span","PRACTICE TRANSACTIONS","evflow-tag"),e("h3","UPI & refund tracking"),e("p","Direct UPI needs no practice wallet balance. A sample prepayment on an early-stopped session creates a simulated excess refund; there is no real bank transfer."));
 box.id="evflow-owner-refunds";
 const bookings=ctx.read?.(BOOKING_KEY,ctx.getBookings?.()??[]),rows=refundRows(bookings);
 const pending=rows.filter(b=>b.receipt.refund.status==="pending"),completed=rows.filter(b=>b.receipt.refund.status==="completed");
 const metrics=e("div",null,"evflow-summary-grid evflow-network-metrics");
 for(const [label,num] of [["Pending refunds",money(pending.reduce((sum,b)=>sum+b.receipt.refund.amount,0))],["Completed refunds",money(completed.reduce((sum,b)=>sum+b.receipt.refund.amount,0))],["Refund records",String(rows.length)]]){const n=e("div");n.append(e("small",label),e("strong",num));metrics.append(n);}box.append(metrics);
 if(!rows.length)box.append(e("p","No sample refunds. Stop a charging simulation early, then choose the UPI prepayment + refund scenario at checkout.","evflow-empty"));
 for(const b of rows){
  const r=b.receipt,f=r.refund,record=card(e("span",f.status==="pending"?"PENDING · SIMULATION":"COMPLETED · SIMULATION","evflow-tag"),e("strong",b.stationName||"Charging station"));
  const details=e("div",null,"evflow-checkout-bill");details.append(row("Practice UPI reference","DEMO-"+b.id.replace(/[^a-z0-9]/gi,"").slice(-8).toUpperCase()),row("Example prepaid amount",money(r.authorizedTotal)),row("Net sample charge",money(r.total)),row("Excess refund",money(f.amount)),row("Recorded",fmt(f.requestedAt)));
  if(f.status==="completed")details.append(row("Resolved locally",fmt(f.completedAt)));record.append(details);
  if(f.status==="pending")record.append(group(action("Complete refund simulation",async()=>{try{await withLock(()=>{const current=latestBooking(ctx,b.id),next=completeDemoRefund(current);if(!ctx.changeBooking(current,next))throw Error("Could not update local refund.");});ctx.toast("Refund marked complete in this simulation only.");onChange();}catch(err){ctx.toast(err.message);}},true)));
  box.append(record);
 }
 return box;
}

export function renderPrivateSharing(ctx){
 let editing=null;
 const box=card(e("span","PRIVATE · LOCAL DRAFTS","evflow-tag"),e("h3","Private charger sharing"),e("p","Prepare a future appointment-based sharing listing for an existing home or business charger. No public map marker, address, customer access or earnings are published."));
 box.id="evflow-owner-sharing";
 const formArea=e("div"),recordsArea=e("div"),feedback=e("p",null,"evflow-secondary-note");feedback.setAttribute("role","status");box.append(formArea,feedback,recordsArea);
 function drawForm(){
  const old=editing?localRecords(ctx,PRIVATE_CHARGER_KEY).find(x=>x.id===editing):null;
  const form=e("form"),grid=e("div",null,"evflow-network-fields");
  const name=input(old?.name??"","text",60),area=input(old?.area??"","text",70),connector=select(CONNECTORS.map(x=>[x,x]),old?.connector??"Type 2"),power=input(old?.power??7.4,"number"),price=input(old?.price??12,"number"),access=select(CHARGER_ACCESS.map(x=>[x,x]),old?.access),start=input(old?.start??"09:00","time"),end=input(old?.end??"18:00","time");
  name.placeholder="e.g. Apartment AC charger";area.placeholder="City / broad locality only";name.required=area.required=start.required=end.required=power.required=price.required=true;
  power.min=".5";power.max="350";power.step=".1";price.min="0";price.max="100";price.step=".01";
  const consent=check("I have permission to list this charger and understand that electrical safety, local rules, insurance and access must be verified before any real sharing. Do not include private addresses or contact details.");
  grid.append(field("Charger nickname",name),field("City / broad area",area),field("Connector",connector),field("Rated power (kW)",power),field("Example tariff (₹/kWh)",price),field("Access preference",access),field("Available from (IST)",start),field("Available until (IST)",end));
  const buttons=group(submit(old?"Save charger changes":"Create private charger draft"));
  if(old)buttons.append(action("Cancel edit",()=>{editing=null;drawForm();}));
  form.append(e("h4",old?"Edit charger draft":"Add a charger"),grid,consent.label,e("p","Stored on this device only. Verify charger compatibility, tariffs and legal permissions before accepting real bookings.","evflow-action-notice"),buttons);
  form.onsubmit=event=>{event.preventDefault();try{
   const next=saveChargerDraft(localRecords(ctx,PRIVATE_CHARGER_KEY),{name:name.value,area:area.value,connector:connector.value,power:Number(power.value),price:Number(price.value),access:access.value,start:start.value,end:end.value,permission:consent.el.checked},{editId:editing});
   ensureSave(ctx,PRIVATE_CHARGER_KEY,next);editing=null;message(feedback,"Charger draft saved on this device. Nothing published.");ctx.toast("Private charger draft saved.");drawForm();drawRecords();
  }catch(err){message(feedback,err.message);ctx.toast(err.message);}};
  formArea.replaceChildren(form);
 }
 function drawRecords(){
  const rows=localRecords(ctx,PRIVATE_CHARGER_KEY);
  recordsArea.replaceChildren(e("h4","My private charger drafts"),e("p",rows.filter(x=>x.status==="draft-ready").length+" ready drafts · "+rows.filter(x=>x.status==="paused").length+" paused · none published"));
  if(!rows.length)recordsArea.append(e("p","Create your first charger draft above.","evflow-empty"));
  for(const r of rows){
   const item=card(e("span",r.status==="paused"?"PAUSED · PRIVATE":"READY DRAFT · NOT PUBLIC","evflow-tag"),e("strong",r.name),e("p",r.area+" · "+r.connector+" · "+r.power+" kW"),e("p",money(r.price)+"/kWh example · "+r.start+"–"+r.end+" IST · "+r.access));
   const modify=kind=>{try{ensureSave(ctx,PRIVATE_CHARGER_KEY,modifyChargerDraft(localRecords(ctx,PRIVATE_CHARGER_KEY),r.id,kind));if(editing===r.id){editing=null;drawForm();}message(feedback,kind==="remove"?"Draft removed.":kind==="pause"?"Draft paused.":"Draft marked ready; still not published.");drawRecords();}catch(err){message(feedback,err.message);ctx.toast(err.message);}};
   item.append(group(action("Edit",()=>{editing=r.id;drawForm();formArea.scrollIntoView?.({block:"nearest"});}),action(r.status==="paused"?"Resume draft":"Pause draft",()=>modify(r.status==="paused"?"resume":"pause")),action("Remove draft",()=>{if(globalThis.confirm?.("Remove this local charger draft?")!==false)modify("remove");})));recordsArea.append(item);
  }
 }
 drawForm();drawRecords();return box;
}

export function renderIssueReports(ctx,selection={}){
 const box=card(e("span","LOCAL ISSUE RECORDS","evflow-tag"),e("h3","Report charging or company issue"),e("p","Save a structured complaint about a specific charger or a charging company. No complaint is submitted to an operator from this demo."));
 box.id="evflow-owner-report";
 const form=e("form"),grid=e("div",null,"evflow-network-fields"),scope=select([["charger","Station / charger"],["company","Charging company"]],selection.scope==="company"?"company":"charger");
 const company=input(selection.company??"","text",90),station=input(selection.stationName??"","text",120),charger=input(selection.portName??"","text",70),category=select(ISSUE_TYPES.map(x=>[x,x])),description=e("textarea");
 company.required=true;company.placeholder="Company name";station.placeholder="Station name / public location";charger.placeholder="Optional bay or charger ID";description.rows=3;description.minLength=8;description.maxLength=500;description.required=true;description.placeholder="Describe the issue without phone numbers, payment IDs or other personal details.";
 const stationField=field("Charging station",station),chargerField=field("Charger / bay (optional)",charger);
 const stations=ctx.getStations?.()??[];
 const known=select([["","Choose a listed station (optional)"],...list(stations).slice(0,100).map(s=>[String(s.id),String(s.name)])],"");
 known.onchange=()=>{const chosen=list(stations).find(s=>String(s.id)===known.value);if(chosen){station.value=chosen.name;company.value=chosen.operator==="Unknown"?"":chosen.operator??"";}};
 const knownField=field("Fill from nearby stations",known);
 function switchScope(){const isStation=scope.value==="charger";for(const node of [stationField,chargerField,knownField])node.hidden=!isStation;station.required=isStation;}
 scope.onchange=switchScope;switchScope();
 const consent=check("I understand this record stays on my device and is not sent to the company. Please avoid personal data; for actual support, contact the operator directly.");
 const photoInput=input("","file");photoInput.accept="image/jpeg,image/png,image/webp";
 const photoNote=e("p","Optional photo stays on this device only. Avoid faces, payment screens or private information.","evflow-secondary-note");
 const feedback=e("p",null,"evflow-secondary-note");feedback.setAttribute("role","status");
 const button=submit("Save local issue report");
 grid.append(field("Report about",scope),field("Charging company",company),knownField,stationField,chargerField,field("Issue category",category));
 form.append(grid,field("What went wrong?",description),field("Optional issue photo",photoInput),photoNote,consent.label,e("p","For an electrical hazard or emergency, move away and contact the station operator or emergency services. This is not emergency dispatch.","evflow-action-notice"),group(button));
 const records=e("div");box.append(form,feedback,records);
 form.onsubmit=async event=>{event.preventDefault();if(button.disabled)return;button.disabled=true;
  try{let photo=null;if(photoInput.files?.[0]){
   const {prepareListingPhoto}=await import("./explore.mjs");photo=await prepareListingPhoto(photoInput.files[0]);
  }
  const next=saveIssueDraft(localRecords(ctx,CHARGE_ISSUE_KEY),{scope:scope.value,company:company.value,station:station.value,charger:charger.value,category:category.value,description:description.value,photo,consent:consent.el.checked});
  ensureSave(ctx,CHARGE_ISSUE_KEY,next);description.value="";photoInput.value="";consent.el.checked=false;
  message(feedback,"Issue report saved locally. No company was contacted.");ctx.toast("Local issue report saved.");drawRecords();
  }catch(err){message(feedback,err.message);ctx.toast(err.message);}finally{button.disabled=false;}
 };
 function drawRecords(){
  const rows=localRecords(ctx,CHARGE_ISSUE_KEY);records.replaceChildren(e("h4","My issue history"),e("p",rows.length+" local records · "+rows.filter(x=>x.status==="local-draft").length+" open"));
  if(!rows.length)records.append(e("p","No issue reports saved yet.","evflow-empty"));
  for(const r of rows){
   const current=r.status==="resolved-locally";
   const item=card(e("span",current?"RESOLVED BY YOU · LOCAL":"NOT SUBMITTED · LOCAL DRAFT","evflow-tag"),e("strong",r.category+" · "+r.company),e("p",r.scope==="company"?"Company-level issue":r.station+(r.charger?" · "+r.charger:"")),e("p",String(r.description)),e("p",fmt(r.createdAt)));
   if(photoValue(r.photo)){const img=e("img");img.src=r.photo;img.alt="Your locally saved issue photo";img.className="evflow-issue-photo";item.append(img);}
   const modify=kind=>{try{ensureSave(ctx,CHARGE_ISSUE_KEY,modifyIssueDraft(localRecords(ctx,CHARGE_ISSUE_KEY),r.id,kind));message(feedback,kind==="remove"?"Local report removed.":kind==="resolve"?"Report marked resolved by you on this device.":"Local report reopened.");drawRecords();}catch(err){message(feedback,err.message);ctx.toast(err.message);}};
   item.append(group(action(current?"Reopen local report":"Mark resolved by me",()=>modify(current?"reopen":"resolve")),action("Remove report",()=>{if(globalThis.confirm?.("Remove this local issue report?")!==false)modify("remove");})));records.append(item);
  }
 }
 drawRecords();return box;
}
