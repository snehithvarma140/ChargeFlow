const IST_OFFSET=330*60*1000;
export const APPOINTMENT_MS=30*60*1000;
export const DAY_NAMES=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export function istDateKey(now=Date.now()){
 return new Date(now+IST_OFFSET).toISOString().slice(0,10);
}
export function addDays(date,days){
 return new Date(Date.parse(date+"T00:00:00Z")+days*86400000).toISOString().slice(0,10);
}
export function validDate(date){
 return typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+"T00:00:00Z"))&&new Date(date+"T00:00:00Z").toISOString().slice(0,10)===date;
}
export function weekday(date){return new Date(date+"T00:00:00Z").getUTCDay();}
function minutes(value){
 if(typeof value!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return NaN;
 return Number(value.slice(0,2))*60+Number(value.slice(3));
}
function intervalTime(date,minute){return Date.parse(date+"T00:00:00+05:30")+minute*60000;}
export function dailyHours(place,date){
 if(!validDate(date))return null;
 const hours=place?.hours;
 const key=String(weekday(date));
 if(!hours||!Object.hasOwn(hours,key)||!Array.isArray(hours[key]))return null;
 return hours[key].filter(x=>Array.isArray(x)&&x.length===2&&Number.isFinite(minutes(x[0]))&&Number.isFinite(minutes(x[1]))&&minutes(x[0])<minutes(x[1]));
}
export function timeLabel(value){
 const min=minutes(value);if(!Number.isFinite(min))return "";
 const h=Math.floor(min/60),m=min%60;return (h%12||12)+":"+String(m).padStart(2,"0")+" "+(h<12?"AM":"PM");
}
export function openingState(place,now=Date.now()){
 const date=istDateKey(now),periods=dailyHours(place,date);
 if(periods===null)return {label:"Hours not confirmed",state:"unknown",periods:null};
 if(!periods.length)return {label:"Closed today",state:"closed",periods};
 const open=periods.some(([a,b])=>now>=intervalTime(date,minutes(a))&&now<intervalTime(date,minutes(b)));
 return {label:open?"Open now · listed hours":"Closed now · listed hours",state:open?"open":"closed",periods};
}
export function withinWindow(date,now=Date.now()){
 return validDate(date)&&date>=istDateKey(now)&&date<=addDays(istDateKey(now),14);
}
function overlaps(list,from,to){return list.some(x=>!isCancelledAppointment(x)&&Number.isFinite(x.from)&&Number.isFinite(x.to)&&x.from<to&&x.to>from);}
export function appointmentSlots(place,date,list=[],now=Date.now()){
 if(!withinWindow(date,now))return [];
 const periods=dailyHours(place,date);if(periods===null)return null;
 const froms=new Set();
 for(const [a,b] of periods){
  for(let m=Math.ceil(minutes(a)/30)*30;m+30<=minutes(b);m+=30){
   const from=intervalTime(date,m);if(from>=now)froms.add(from);
  }
 }
 return [...froms].sort((a,b)=>a-b).map(from=>({from,to:from+APPOINTMENT_MS,free:!overlaps(list,from,from+APPOINTMENT_MS)}));
}
export function preferredAppointment(place,date,time,list=[],now=Date.now()){
 if(!withinWindow(date,now)||!Number.isFinite(minutes(time)))throw Error("Choose a date in the next 14 days and a valid time.");
 if(minutes(time)%30!==0)throw Error("Choose a time on a half-hour boundary.");
 const from=intervalTime(date,minutes(time)),to=from+APPOINTMENT_MS;
 if(from<now)throw Error("Choose a future appointment time.");
 const slots=appointmentSlots(place,date,list,now);
 if(slots!==null&&!slots.some(s=>s.free&&s.from===from))throw Error("Choose a time inside the published opening hours.");
 if(overlaps(list,from,to))throw Error("You already have a saved appointment at that time.");
 return {from,to,hoursConfirmed:slots!==null};
}
export function saveAppointment(list,place,profile,{date,time,job,reason},now=Date.now()){
 if(!place?.id||!profile?.type||!profile?.brand||typeof job!=="string"||!job.trim()||job.length>100)throw Error("Choose a service before saving.");
 const slot=preferredAppointment(place,date,time,list,now);
 const detail=normalizeVisitNote(reason);
 return {id:globalThis.crypto.randomUUID(),placeId:place.id,placeName:place.name,kind:place.kind,vehicleType:profile.type,brand:profile.brand,job,...(detail?{reason:detail}:{}),...slot,createdAt:now,demo:true};
}

export function normalizeVisitNote(input){
 if(input==null)return "";
 if(typeof input!=="string")throw Error("Enter a short note.");
 const note=input.trim();if(note.length>300||/[\x00-\x08\x0b-\x1f\x7f]/.test(note))throw Error("Enter a visit note of up to 300 characters.");
 return note;
}
export function isCancelledAppointment(a){return a?.status==="cancelled"||Number.isFinite(a?.cancelledAt);}
export function cancelDemoAppointment(list,id,now=Date.now()){
 if(!Array.isArray(list)||!Number.isFinite(now))throw Error("Invalid appointment details.");
 const item=list.find(a=>a?.id===id);
 if(!item||item.demo!==true||!Number.isFinite(item.to)||item.to<=now||Number.isFinite(item.completedAt))throw Error("Only an upcoming local appointment can be cancelled.");
 if(isCancelledAppointment(item))return list;
 return list.map(a=>a.id===id?{...a,status:"cancelled",cancelledAt:now}:a);
}
export function completeDemoAppointment(list,id,now=Date.now(),note){

 if(!Array.isArray(list)||!Number.isFinite(now))throw Error("Invalid appointment details.");
 const item=list.find(a=>a?.id===id);
 if(!item||item.demo!==true||isCancelledAppointment(item)||!Number.isFinite(item.to)||item.to>now)throw Error("Only a past demo visit can be marked completed.");
 const detail=normalizeVisitNote(note);
 if(Number.isFinite(item.completedAt)){
  if(note===undefined||detail===(item.completionNote??""))return list;
  return list.map(a=>a.id===id?{...a,completionNote:detail}:a);
 }
 return list.map(a=>a.id===id?{...a,completedAt:now,...(detail?{completionNote:detail}:{})}:a);

}


// Shared device-local history for profile and Service & repair.
// Never infer that a past preferred slot became a real completed visit.
export function classifyVisit(a,now=Date.now()){
 if(isCancelledAppointment(a))return "cancelled";
 if(a?.demo===true&&Number.isFinite(a.completedAt)&&a.completedAt>=a.from&&a.completedAt<=now)return "completed";
 if(Number.isFinite(a?.to)&&a.to>now)return "scheduled";
 return "unconfirmed";
}
const historyEl=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const labels={completed:"Completed (local)",scheduled:"Requested",unconfirmed:"Past · unconfirmed",cancelled:"Cancelled"};
export function renderAppointmentHistory(container,ctx,{profileShortcut=false}={}){
 const box=historyEl("section",null,"evf-health-section evf-visit-section evf-appointment-history");box.id="evf-appointment-history";
 const heading=historyEl("div",null,"evf-health-head"),headingCopy=historyEl("div");
 headingCopy.append(historyEl("span","MY VEHICLE CARE","evf-kicker"),historyEl("h2","Appointment history"));
 heading.append(headingCopy,historyEl("span","Local demo","evf-demo-tag"));box.append(heading);
 const body=historyEl("div");box.append(body);
 function draw(){
  body.replaceChildren();const now=Date.now(),raw=ctx.getAppointments?.()??ctx.read?.("cf-care-appointments-v1",[])??[];
  const visits=(Array.isArray(raw)?raw:[]).filter(a=>a?.demo===true&&Number.isFinite(a.from)&&Number.isFinite(a.to)).sort((a,b)=>b.from-a.from);
  const groups=historyEl("div",null,"evf-stat-grid evf-visit-grid");
  for(const [status,label] of [["completed","Completed demo visits"],["scheduled","Upcoming requests"],["unconfirmed","Past · unconfirmed"],["cancelled","Cancelled"]]){
   const tile=historyEl("div",null,"evf-stat-card");tile.append(historyEl("span",label),historyEl("strong",String(visits.filter(a=>classifyVisit(a,now)===status).length)));groups.append(tile);
  }
  body.append(groups,historyEl("h3","Your appointments","evf-visit-heading"));
  if(!visits.length)body.append(historyEl("p","No local appointments saved yet. Choose a service centre or repair shop to make a demo request.","evf-scene-note"));
  for(const a of visits){
   const status=classifyVisit(a,now),card=historyEl("article",null,"evf-visit-card"),copy=historyEl("div",null,"evf-visit-copy");
   const fmt=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
   copy.append(historyEl("strong",String(a.placeName||"EV service point")),historyEl("span",fmt.format(a.from)+" IST · "+String(a.brand||"EV")),historyEl("span","Requested service: "+String(a.job||"Service visit")));
   if(a.reason)copy.append(historyEl("span","Reason for visit: "+a.reason));
   copy.append(historyEl("small",status==="completed"?"Completion recorded on this device; not workshop-confirmed.":status==="scheduled"?"Requested locally, not confirmed by the workshop.":status==="cancelled"?"Local request cancelled.": "Appointment time passed; service not confirmed."));
   if(status==="completed"&&a.completionNote)copy.append(historyEl("span","Visit note: "+a.completionNote));
   card.append(copy,historyEl("span",labels[status],"evf-visit-tag evf-visit-"+status));
   if((status==="unconfirmed"||status==="completed")&&typeof ctx.completeAppointment==="function"){
    const form=historyEl("form",null,"evf-visit-form"),label=historyEl("label",status==="completed"?"Edit visit note (optional)":"Why did you visit / what was done? (optional)"),note=historyEl("textarea");
    note.maxLength=300;note.rows=2;note.value=a.completionNote||"";note.placeholder="Add a short note about the visit";label.append(note);
    const button=historyEl("button",status==="unconfirmed"?"Mark demo visit completed":"Save visit note","evf-action");button.type="submit";form.append(label,button);
    form.onsubmit=async ev=>{ev.preventDefault();button.disabled=true;try{const ok=await ctx.completeAppointment(a,note.value);if(ok!==false)draw();else button.disabled=false;}catch{button.disabled=false;ctx.toast?.("Could not save demo visit.");}};card.append(form);
   }
   if(status==="scheduled"&&typeof ctx.cancelAppointment==="function"){
    const cancel=historyEl("button","Cancel local request","evf-action");cancel.type="button";cancel.onclick=async()=>{if(await ctx.cancelAppointment(a.id)!==false)draw();};card.append(cancel);
   }
   body.append(card);
  }
  if(profileShortcut&&typeof ctx.showFeature==="function"){
   const change=historyEl("button","Manage appointments","evf-action evf-action-primary");change.type="button";change.onclick=()=>ctx.showFeature("care",{tab:"repair",focusHistory:true});body.append(change);
  }
 }
 box.append(historyEl("p","Device-local demonstration requests only. Real appointments and repair outcomes are not confirmed or sent to any provider.","evf-scene-note"));
 draw();container.append(box);return {box,refresh:draw};
}
