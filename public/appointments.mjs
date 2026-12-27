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
function overlaps(list,from,to){return list.some(x=>Number.isFinite(x.from)&&Number.isFinite(x.to)&&x.from<to&&x.to>from);}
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
export function saveAppointment(list,place,profile,{date,time,job},now=Date.now()){
 if(!place?.id||!profile?.type||!profile?.brand||typeof job!=="string"||!job.trim()||job.length>100)throw Error("Choose a service before saving.");
 const slot=preferredAppointment(place,date,time,list,now);
 return {id:globalThis.crypto.randomUUID(),placeId:place.id,placeName:place.name,kind:place.kind,vehicleType:profile.type,brand:profile.brand,job,...slot,createdAt:now,demo:true};
}

export function completeDemoAppointment(list,id,now=Date.now()){
 if(!Array.isArray(list)||!Number.isFinite(now))throw Error("Invalid appointment details.");
 const item=list.find(a=>a?.id===id);
 if(!item||item.demo!==true||!Number.isFinite(item.to)||item.to>now)throw Error("Only a past demo visit can be marked completed.");
 if(Number.isFinite(item.completedAt))return list;
 return list.map(a=>a.id===id?{...a,completedAt:now}:a);
}
