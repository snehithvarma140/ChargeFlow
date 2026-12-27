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
 if(b.session?.endAt&&b.session.endAt<=now)return "completed";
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
export function demoPay(b,now=Date.now()){
 if(bookingState(b,now)!=="completed")throw Error("Wait until the demo charging session completes.");
 return {...b,receipt:{total:b.session.estimatedTotal,paidAt:now,energyKwh:b.session.energyKwh,demo:true}};
}
export function commercialSuggestions(stations,{connector,range,minutes,hotspot,origin,vehicleType}){
 const rad=Math.PI/180;const km=(a,b)=>{const x=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,x)));};
 return stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)).map(s=>{
  const distance=km(origin,s)*1.25, hotspotKm=km(hotspot,s), connectorKnown=!!s.connectors?.length, matches=connector==="any"?null:connectorKnown?s.connectors.some(c=>String(c.type).toLowerCase()===connector.toLowerCase()):null;
  const travelMinutes=distance/(vehicleType==="bus"?25:30)*60;
  return {...s,distanceKm:distance,hotspotKm,travelMinutes,remainingMinutes:minutes-travelMinutes,matches,score:travelMinutes+hotspotKm*3};
 }).filter(s=>s.distanceKm<=range&&s.remainingMinutes>=5&&s.matches!==false).sort((a,b)=>(a.matches===true?0:1)-(b.matches===true?0:1)||a.score-b.score).slice(0,6);
}
