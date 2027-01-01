import {stationPlugCode,PLUG_LABELS} from "./vehicle-plugs.mjs";
// Local-only demo workflows. Neither bookings nor payments are transmitted.
export const roundMoney=n=>Math.round(n*100)/100;
export function priceForPort(base,busyUntil,now,booked=false){
 const idle=booked?0:Math.max(0,(now-busyUntil)/60000);
 const discount=idle>=120?.20:idle>=60?.10:0;
 return {price:roundMoney(base*(1-discount)),discount,idleMinutes:Math.floor(idle)};
}
export function reviewScore(review){return review?.count?review.sum/review.count:null;}
export function rankByExperience(list,reviews,origin,predicate=()=>true){
 return list.filter(predicate).slice().sort((a,b)=>{
  const ar=reviewScore(reviews[a.id]),br=reviewScore(reviews[b.id]);
  if(ar!==null||br!==null){if(ar===null)return 1;if(br===null)return -1;if(ar!==br)return br-ar;}
  return (a.distanceKm??Infinity)-(b.distanceKm??Infinity);
 });
}
export function bookingState(b,now=Date.now()){
 if(b.receipt?.demo===true)return "paid";
 if(b.session?.stoppedEarly||b.session?.endAt&&b.session.endAt<=now)return "completed";
 if(b.session?.endAt)return "charging";
 if(b.to<=now)return "expired";
 return "reserved";
}
export function createSession(b,energy,minutes,now){
 if(bookingState(b,now)!=="reserved"||!Number.isFinite(energy)||energy<=0||energy>350||!Number.isFinite(minutes)||minutes<1||minutes>180)throw Error("Choose valid demo session details.");
 const tariff=Number(b.tariff);
 if(!Number.isFinite(tariff)||tariff<=0)throw Error("This older demo booking has no saved tariff. Please book a new slot.");
 return {...b,session:{startedAt:now,endAt:now+minutes*60000,energyKwh:energy,estimatedTotal:roundMoney(tariff*energy),notified:false,demo:true}};
}
// The demo meter advances linearly with elapsed simulation time. Production
// billing must use authenticated charger meter readings, not this timer.
export function sessionConsumption(b,now=Date.now()){
 const s=b.session;
 if(!s?.demo||!Number.isFinite(now)||!Number.isFinite(s.startedAt)||!Number.isFinite(s.endAt)||!Number.isFinite(s.energyKwh)||!Number.isFinite(b.tariff)||b.tariff<=0)throw Error("Invalid demo charging meter.");
 if(s.stoppedEarly||now>=s.endAt)return {energyKwh:s.energyKwh,total:s.estimatedTotal};
 const fraction=Math.max(0,Math.min(1,(now-s.startedAt)/(s.endAt-s.startedAt)));
 const energyKwh=Math.floor(s.energyKwh*fraction*1000+1e-9)/1000;
 return {energyKwh,total:roundMoney(energyKwh*b.tariff)};
}
export function stopDemoSession(b,now=Date.now()){
 if(bookingState(b,now)!=="charging"||now<b.session.startedAt)throw Error("This demo session is no longer charging.");
 const s=b.session,usage=sessionConsumption(b,now);
 return {...b,session:{...s,plannedEndAt:s.endAt,plannedEnergyKwh:s.energyKwh,plannedTotal:s.estimatedTotal,endAt:now,stoppedEarly:true,energyKwh:usage.energyKwh,estimatedTotal:usage.total,notified:true}};
}
export function demoPay(b,now=Date.now()){
 if(bookingState(b,now)!=="completed")throw Error("Wait until the demo charging session completes.");
 return {...b,receipt:{total:b.session.estimatedTotal,paidAt:now,energyKwh:b.session.energyKwh,demo:true,...(b.session.stoppedEarly?{stoppedEarly:true,stoppedAt:b.session.endAt,elapsedMs:b.session.endAt-b.session.startedAt}:{}),...(b.session.estimatedTotal===0?{method:"no-charge"}:{})}};
}
export function commercialSuggestions(stations,{connector,range,minutes,hotspot,origin,vehicleType}){
 const rad=Math.PI/180;const km=(a,b)=>{const x=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)));};
 return stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)).map(s=>{
  const distance=km(origin,s)*1.25, hotspotKm=km(hotspot,s), connectorKnown=!!s.connectors?.length, matches=connector==="any"?null:connectorKnown?s.connectors.some(c=>Object.hasOwn(PLUG_LABELS,connector)?stationPlugCode(s,c)===connector:String(c.type).toLowerCase()===connector.toLowerCase()):null;
  const travelMinutes=distance/(vehicleType==="bus"?25:30)*60;
  return {...s,distanceKm:distance,hotspotKm,travelMinutes,remainingMinutes:minutes-travelMinutes,matches,score:travelMinutes+hotspotKm*3};
 }).filter(s=>s.distanceKm<=range&&s.remainingMinutes>=5&&s.matches!==false).sort((a,b)=>(a.matches===true?0:1)-(b.matches===true?0:1)||a.score-b.score).slice(0,6);
}
