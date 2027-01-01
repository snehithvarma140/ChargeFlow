import {vehiclePlugProfile,matchingStationConnectors,stationPlugCode,PLUG_LABELS} from "./vehicle-plugs.mjs";
import {CITIES,distanceKm} from "./ev.mjs";
// A local planning calculator, not a purchased subscription/contract.
export const CHARGING_PLAN_KEY = "cf-charging-plan-v1";
export const planTypes = ["car", "bike", "auto"];
const defaults = {
 car:{dailyKm:120,days:24,efficiency:6,homeShare:45,swapShare:0,homeTariff:7,publicTariff:16,swapTariff:20,budget:6500,allowance:150,planFee:1900},
 bike:{dailyKm:90,days:24,efficiency:35,homeShare:60,swapShare:0,homeTariff:7,publicTariff:16,swapTariff:20,budget:1000,allowance:25,planFee:350},
 auto:{dailyKm:110,days:26,efficiency:12,homeShare:35,swapShare:20,homeTariff:7,publicTariff:16,swapTariff:20,budget:3500,allowance:100,planFee:1300}
};
export function defaultChargingPlan(type){return {...(defaults[type]??defaults.car)};}
export function normalizePlanArea(text){
 const name=String(text??"").trim().replace(/\s+/g," ");
 if(name.length>80||/[\p{Cc}]/u.test(name))throw Error("Enter an area name of up to 80 characters.");
 return name;
}
const range=(n,min,max)=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
export function calculateChargingPlan(p){
 if(!p || !range(p.dailyKm,1,1000)||!range(p.days,1,31)||!Number.isInteger(p.days)
 ||!range(p.efficiency,.5,100)||!range(p.homeShare,0,100)||!range(p.swapShare,0,100)||p.homeShare+p.swapShare>100
 ||!range(p.homeTariff,0,500)||!range(p.publicTariff,0,500)||!range(p.swapTariff,0,500)
 ||!range(p.budget,0,1e7)||!range(p.allowance,0,1e5)||!range(p.planFee,0,1e7))
 throw Error("Enter valid values; home and swap percentages together cannot exceed 100%.");
 const monthlyKm=p.dailyKm*p.days;
 const totalEnergy=monthlyKm/p.efficiency;
 const homeEnergy=totalEnergy*p.homeShare/100, swapEnergy=totalEnergy*p.swapShare/100;
 const publicEnergy=Math.max(0,totalEnergy-homeEnergy-swapEnergy);
 const homeCost=homeEnergy*p.homeTariff, swapCost=swapEnergy*p.swapTariff, publicCost=publicEnergy*p.publicTariff;
 const baseCost=homeCost+swapCost+publicCost;
 const covered=Math.min(publicEnergy,p.allowance), unused=Math.max(0,p.allowance-covered), overage=Math.max(0,publicEnergy-covered);
 const planCost=homeCost+swapCost+p.planFee+overage*p.publicTariff;
 const savings=baseCost-planCost;
 const selectedCost=Math.min(baseCost,planCost);
 return {monthlyKm,totalEnergy,homeEnergy,swapEnergy,publicEnergy,baseCost,planCost,savings,selectedCost,covered,unused,overage,remainingBudget:p.budget-selectedCost,preferPlan:savings>0};
}
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const number=n=>n.toLocaleString("en-IN",{maximumFractionDigits:1});
function section(title,desc){const c=node("section",null,"evflow-card evop-panel");c.append(node("h3",title),node("p",desc));return c;}
function field(label,value,min,max,step=1){const w=node("label",label,"evflow-field"),i=node("input");i.type="number";i.required=true;i.min=min;i.max=max;i.step=step;i.value=value;w.append(i);return [w,i];}
function metric(label,value,note=""){const c=node("div",null,"evop-metric");c.append(node("small",label),node("strong",value));if(note)c.append(node("span",note));return c;}
function button(label,handler){const b=node("button",label,"evflow-primary");b.type="button";b.onclick=handler;return b;}
function renderMonthlyCalculator(container,ctx){
 const type=ctx.getProfile?.()?.type;
 container.append(node("p","SMART ENERGY BUDGET","evflow-kicker"),node("h1","Charging plan","evflow-title"),node("p","Plan your monthly energy needs around work, affordable charging and your own budget.","evflow-intro"));
 if(!planTypes.includes(type)){container.append(section("For daily EV drivers","Charging plans are currently demonstrated for cars, bikes and autos."));return;}
 const stored=ctx.read?.(CHARGING_PLAN_KEY,{})??{};
 let initial=defaultChargingPlan(type);
 try{calculateChargingPlan(stored[type]);initial={...stored[type]};}catch{}
 const details=section("Your monthly driving","Edit these assumptions to reflect your own usage. The default rates and allowance are illustrative, not provider offers.");
 const form=node("form",null,"evop-form");
 const areaWrap=node("label","City / operating area","evflow-field"),area=node("input");
 area.type="text";area.maxLength=80;area.autocomplete="off";area.placeholder="e.g. Rajanagaram, Rajahmundry or Kakinada";
 const origin=ctx.getOrigin?.();
 try{area.value=normalizePlanArea(initial.area??(origin?.area||(!origin?.actual&&origin?.name)||""));}catch{area.value="";}
 areaWrap.append(area);form.append(areaWrap);
 const areaNote=node("p","Enter any city or area by name. Rates are still your own planning estimates, not a live tariff for that location.","evop-note");
 form.append(areaNote);
 const grid=node("div",null,"evop-fields");form.append(grid);
 const fields={};const specs=[
  ["dailyKm","Distance per workday (km)",1,1000,1],["days","Working days per month",1,31,1],
  ["efficiency","Efficiency (km/kWh, including losses)",.5,100,.1],["budget","Monthly energy budget (₹)",0,1e7,1],
  ["homeShare","Home charging share (%)",0,100,1],["swapShare","Swap share (%) — compatible vehicles only",0,100,1],
  ["homeTariff","Home electricity rate (₹/kWh)",0,500,.1],["publicTariff","Public rate (₹/kWh)",0,500,.1],
  ["swapTariff","Swap equivalent rate (₹/kWh)",0,500,.1],["allowance","Sample public plan allowance (kWh)",0,1e5,1],
  ["planFee","Sample monthly plan fee (₹)",0,1e7,1]
 ];
 for(const [key,label,min,max,step] of specs){const [w,i]=field(label,initial[key],min,max,step);fields[key]=i;grid.append(w);}
 const result=node("section",null,"evop-results");result.setAttribute("aria-live","polite");
 const message=node("p",null,"evop-status");
 const current=()=>({...Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value.trim()===""?NaN:Number(i.value)])),area:normalizePlanArea(area.value)});
 let last;
 function update(){
  try{
   const input=current();last=calculateChargingPlan(input);
   const v=last;
   const metrics=node("div",null,"evop-metrics");
   metrics.append(metric("Monthly distance",number(v.monthlyKm)+" km"),metric("Energy needed",number(v.totalEnergy)+" kWh"),metric("Without a plan",money(v.baseCost),"Pay per use"),metric("Sample plan",money(v.planCost),"Allowance + other charging"));
   const mix=node("div",null,"evop-energy-mix");
   for(const [label,value,cls] of [["Home",v.homeEnergy,"home"],["Public",v.publicEnergy,"public"],["Swap",v.swapEnergy,"swap"]]){const bar=node("i",null,"evop-mix-"+cls);bar.style.flexGrow=String(value);bar.style.display=value>0?"block":"none";mix.append(bar);}
   const breakdown=node("p","Home "+number(v.homeEnergy)+" kWh · Public "+number(v.publicEnergy)+" kWh · Swap "+number(v.swapEnergy)+" kWh","evop-note");
   const decision=node("div",null,"evop-recommendation");
   decision.append(node("small",v.preferPlan?"SAMPLE PLAN SAVINGS":"PAY AS YOU GO"),node("strong",v.preferPlan?money(v.savings)+" estimated monthly saving":"Keep the lower-cost option"),node("p",v.preferPlan?"The example allowance is cheaper under these assumptions.":"This sample subscription would not save money with your present usage."));
   result.replaceChildren(node("h3","Monthly energy forecast"+(input.area?" · "+input.area:"")),metrics,mix,breakdown,
     node("p","Allowance used: "+number(v.covered)+" kWh · Unused: "+number(v.unused)+" kWh · Overage: "+number(v.overage)+" kWh"),decision,
     node("p",v.remainingBudget>=0?money(v.remainingBudget)+" remaining in your monthly budget (estimated).":money(-v.remainingBudget)+" above your monthly budget (estimated).","evop-note"));
   message.textContent="";
  }catch(error){last=null;result.replaceChildren();message.textContent=error.message;}
 }
 form.addEventListener("input",update);
 const actions=node("div",null,"evflow-actions");
 const save=button("Save plan on this device",()=>{update();if(!last)return;const plans=ctx.read?.(CHARGING_PLAN_KEY,{})??{};const ok=ctx.save?.(CHARGING_PLAN_KEY,{...plans,[type]:current()});ctx.toast?.(ok===false?"Unable to save plan":"Your local planning estimate was saved.");});
 actions.append(save);form.append(actions,message);details.append(form,result);container.append(details);
 const notes=section("Before you charge","Plan prices, charger access and battery compatibility need operator confirmation. Home charging and off-peak tariffs should be used only if safe, available and permitted. Equivalent swap rates depend on battery and membership; estimates exclude taxes, fixed charges and other fees. An allowance does not activate service or take payment.");
 container.append(notes);
 update();
}

// Daily workday planning: category examples, not vehicle specifications or an
// actual trip/charger quote. A conservative energy buffer and reserve are included.
const WORKDAY_MODELS={
 car:{capacity:40,kmPerKwh:5,distance:120,start:"09:00",end:"18:00",battery:64,powers:[3.3,7,24]},
 bike:{capacity:3,kmPerKwh:25,distance:80,start:"09:00",end:"18:00",battery:80,powers:[.5,.9,1.5]},
 auto:{capacity:13.5,kmPerKwh:12,distance:140,start:"08:00",end:"20:00",battery:100,powers:[1.1,3.3,4.5]}
};
const planningReserve=.20, energyBuffer=1.15, chargeEfficiency=.85;
const prefs=["cheapest","fastest","balanced"],areaKey=name=>String(name??"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"").replace(/^near/,"");
export function defaultWorkdayPlan(type){
 const m=WORKDAY_MODELS[type]??WORKDAY_MODELS.car;
 return {startType:"home",homeArea:"",gpsConfirmed:false,workStart:m.start,workEnd:m.end,workArea:"",preference:"balanced",dailyKm:m.distance,startingBattery:m.battery,breaks:type==="auto"?[{label:"Lunch",start:"13:00",end:"14:00"}]:[],returnType:"start",returnArea:"",minReturn:20,budget:null};
}
const timeMinutes=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):NaN;
function boundedText(value,label,required=true){
 const t=normalizePlanArea(value);if(required&&!t)throw Error("Enter "+label+".");return t;
}
export function validateWorkdayInput(input,type){
 if(!planTypes.includes(type))throw Error("Choose a supported EV category.");
 const m=WORKDAY_MODELS[type],start=timeMinutes(input?.workStart),endClock=timeMinutes(input?.workEnd),end=endClock<start?endClock+1440:endClock;
 if(!Number.isFinite(start)||!Number.isFinite(end)||end-start<60||end-start>18*60)throw Error("Choose working hours lasting 1–18 hours.");
 // Selected hours encompass the entire workday, including each commute.
 const commuteMinutes=Math.min(30,Math.max(5,Math.floor((end-start)*.15/5)*5)),workWindowStart=start+commuteMinutes,workWindowEnd=end-commuteMinutes;
 if(!["home","gps"].includes(input.startType))throw Error("Choose your starting location.");
 const homeArea=boundedText(input.homeArea,"your home area",input.startType==="home"||input.returnType==="home");
 if(input.startType==="gps"&&input.gpsConfirmed!==true)throw Error("Use current GPS or choose Home and type your area.");
 const workArea=boundedText(input.workArea,"your working city or region");
 const returnType=input.returnType??"start";
 if(!["start","home","other"].includes(returnType))throw Error("Choose a return location.");
 const returnArea=returnType==="other"?boundedText(input.returnArea,"your return area"):"";
 if(!prefs.includes(input.preference))throw Error("Choose a charging preference.");
 const dailyKm=input.dailyKm===null||input.dailyKm===""||input.dailyKm===undefined?m.distance:Number(input.dailyKm),startingBattery=Number(input.startingBattery),minReturn=input.minReturn===null||input.minReturn===""||input.minReturn===undefined?20:Number(input.minReturn);
 const budget=input.budget===null||input.budget===""||input.budget===undefined?null:Number(input.budget);
 if(!range(dailyKm,1,1000)||input.startingBattery===""||input.startingBattery==null||!range(startingBattery,0,100)||!range(minReturn,0,100)||(budget!==null&&!range(budget,0,100000)))throw Error("Check distance, battery percentages and daily rupee budget.");
 if(!Array.isArray(input.breaks)||input.breaks.length>2)throw Error("Add up to two breaks.");
 const breaks=[];
 for(const b of input.breaks){
  if(!b.start&&!b.end)continue;
  let a=timeMinutes(b.start),z=timeMinutes(b.end);if(a<start)a+=1440;if(z<start)z+=1440;
  if(!Number.isFinite(a)||!Number.isFinite(z)||a<workWindowStart||z>workWindowEnd||z<=a)throw Error("Breaks must fit between the planned outward and return commutes.");
  breaks.push({start:a,end:z,label:b.label==="Rest"?"Rest":"Lunch"});
 }
 breaks.sort((a,b)=>a.start-b.start);
 if(breaks.some((b,i)=>i&&b.start<breaks[i-1].end)||breaks.reduce((sum,b)=>sum+b.end-b.start,0)>workWindowEnd-workWindowStart-30)throw Error("Breaks must not overlap and must leave at least 30 minutes of working time.");
 return {startType:input.startType,gpsLabel:input.startType==="gps"?boundedText(input.gpsLabel,"GPS area",false):"",homeArea,workArea,returnType,returnArea,preference:input.preference,start,end,commuteMinutes,workWindowStart,workWindowEnd,dailyKm,startingBattery,minReturn,budget,breaks};
}
export function workdayChargeOptions(type,kwh,currentKwh=0){
 const m=WORKDAY_MODELS[type];if(!m||!range(kwh,0,m.capacity)||!range(currentKwh,0,m.capacity)||currentKwh+kwh>m.capacity+1e-8)throw Error("Invalid charging estimate.");
 // Above 80%, model charging at half the assumed effective rate.
 const over80=Math.max(0,currentKwh+kwh-m.capacity*.8)-Math.max(0,currentKwh-m.capacity*.8);
 const equivalentKwh=kwh+over80,gridEnergy=kwh/chargeEfficiency;
 return [
  {id:"economy",label:"Lower-power charging",rate:12,power:m.powers[0]},
  {id:"standard",label:"Medium-power charging",rate:16,power:m.powers[1]},
  {id:"rapid",label:"Higher-power charging",rate:21,power:m.powers[2]}
 ].map(o=>({...o,gridEnergy,cost:gridEnergy*o.rate,minutes:Math.ceil((equivalentKwh/(o.power*.8)*60+15)/5)*5})); // 15 min assumed access/setup, no measured queue.
}
export function rankWorkdayChargeOptions(options,preference,availableMinutes=0){
 const rows=options.slice();const sort=(a,b)=>{
  if(preference==="cheapest")return a.cost-b.cost||a.minutes-b.minutes;
  if(preference==="fastest")return a.minutes-b.minutes||a.cost-b.cost;
  const c=Math.max(1,...rows.map(x=>x.cost)),m=Math.max(1,...rows.map(x=>x.minutes));
  return (a.cost/c+a.minutes/m)-(b.cost/c+b.minutes/m)||a.cost-b.cost;
 };
 return rows.sort((a,b)=>(availableMinutes>0?Number(a.minutes>availableMinutes)-Number(b.minutes>availableMinutes):0)||sort(a,b));
}
export function calculateWorkdayPlan(input,type){
 const p=validateWorkdayInput(input,type),m=WORKDAY_MODELS[type],capacity=m.capacity,consumption=energyBuffer/m.kmPerKwh;
 const reserve=capacity*planningReserve,returnReserve=capacity*Math.max(planningReserve,p.minReturn/100);
 let battery=capacity*p.startingBattery/100,time=p.start,remaining=p.dailyKm,cost=0,complete=true,chargeCount=0;
 const events=[],issues=new Set();
 const pct=e=>Math.max(0,Math.min(100,e/capacity*100));
 const positionName=p.startType==="home"?p.homeArea:p.gpsLabel||"Current GPS (approximate)";
 const returnName=p.returnType==="other"?p.returnArea:p.returnType==="home"?p.homeArea:positionName;
 const row=(kind,title,detail,minutes,km=0,energy=0,price=0)=>{
  const before=pct(battery);battery+=energy;
  const event={kind,title,detail,start:time,end:time+minutes,km,startSoc:before,endSoc:pct(battery),energy,cost:price};
  time+=minutes;events.push(event);return event;
 };
 let breaks=p.breaks.map(b=>({...b,assumed:false}));
 if(!breaks.length&&p.end-p.start>=240){
  const midpoint=Math.floor((p.workWindowStart+p.workWindowEnd)/2/15)*15;
  breaks=[{start:midpoint,end:midpoint+30,label:"Suggested rest",assumed:true}];
 }
 const workDuration=p.workWindowEnd-p.workWindowStart-breaks.reduce((sum,b)=>sum+b.end-b.start,0);
 const outboundKm=p.dailyKm*.15,returnKm=p.dailyKm*.15,workingKm=p.dailyKm-outboundKm-returnKm;
 function charge(availableMinutes=0,beforeStart=false){
  if(chargeCount>=80){issues.add("Distance requires too many hypothetical charging sessions. Reduce the distance or use a different charging plan.");complete=false;return 0;}
  // Top up only enough to reach the requested reserve or at most 80%;
  // up to 90% for high return targets. Don't estimate a full-charge guarantee.
  const cap=capacity*(p.minReturn>80?.9:.8),target=Math.min(cap,remaining*consumption+returnReserve),needed=target-battery;
  if(needed<=1e-8)return 0;
  const pick=rankWorkdayChargeOptions(workdayChargeOptions(type,needed,battery),p.preference,availableMinutes)[0];
  const title=beforeStart?"Charge before departure":availableMinutes?"Recharge during break":"Additional charge stop";
  row("charge",title,pick.label+" · assumed ₹"+pick.rate+"/kWh · "+pick.power+" kW · compatible charging access must be confirmed",pick.minutes,0,needed,pick.cost);
  chargeCount++;cost+=pick.cost;
  if(beforeStart)issues.add("Starting charge is too low to use the planned reserve. Confirm suitable charging access before departing.");
  if(availableMinutes&&pick.minutes>availableMinutes)issues.add("A planned break is too short for the estimated charging session; work or return time would need to shift.");
  return pick.minutes;
 }
 function drive(km,duration,title,detail,kind="work"){
  let left=km;
  if(left<=1e-8){row(kind,title,detail,duration);return;}
  while(left>1e-7){
   if(battery<=reserve+1e-8){
    if(!charge()){issues.add("Battery cannot sustain the next part of the planned distance. Change the plan and confirm real charging access.");complete=false;return;}
   }
   const amount=Math.min(left,Math.max(0,(battery-reserve)/consumption));
   if(amount<=1e-9){complete=false;issues.add("Insufficient battery for the planned driving segment.");return;}
   row(kind,title,detail,duration*amount/km,amount,-amount*consumption);
   remaining=Math.max(0,remaining-amount);left-=amount;
   if(left>1e-7&&!charge()){complete=false;issues.add("A further charging stop is needed but cannot fit the assumed battery target.");return;}
  }
 }
 if(battery<=reserve+1e-8&&!charge(0,true)){complete=false;issues.add("Starting battery is below the minimum planning reserve.");}
 if(complete){
  if(battery-outboundKm*consumption<reserve-1e-8)charge(0,true);
  drive(outboundKm,p.commuteMinutes,"Leave starting location",positionName+" → "+p.workArea,"start");
 }
 let before=p.workWindowStart;
 for(const b of breaks){
  if(!complete)break;
  const duration=b.start-before;
  if(duration>0)drive(workingKm*duration/workDuration,duration,before===p.workWindowStart?"Start work":"Resume work",p.workArea+" · assumed steady daily distance distribution");
  if(!complete)break;
  const breakLength=b.end-b.start;
  if(time>b.start+1)issues.add("An earlier charge stop would move a preferred break later.");
  const charged=remaining*consumption+returnReserve>battery+1e-7?charge(breakLength):0;
  if(charged<breakLength)row("break",b.label+" break"+(b.assumed?" (example)":""),"Rest time; charging station access is not assumed.",breakLength-charged);
  before=b.end;
 }
 if(complete&&p.workWindowEnd>before)drive(workingKm*(p.workWindowEnd-before)/workDuration,p.workWindowEnd-before,before===p.workWindowStart?"Start work":"Resume work",p.workArea+" · estimated driving throughout the shift");
 if(complete){
  if(battery-returnKm*consumption<returnReserve-1e-8)charge();
  drive(returnKm,p.commuteMinutes,"Return to destination",returnName,"return");
 }
 if(chargeCount)issues.add("Charging stops are estimated opportunities, not confirmed compatible, accessible or available stations.");
 if(complete&&battery<returnReserve-1e-6)issues.add("Estimated return charge does not meet your requested reserve; revise distance or charging plan.");
 if(!complete)issues.add("The estimated timeline cannot cover the entire requested workday.");
 if(p.budget!==null&&cost>p.budget+1e-6)issues.add("Estimated charging spend exceeds your daily budget.");
 if(time>p.end+1)issues.add("Charging interruptions extend beyond your planned work and return times.");
 const endBattery=pct(battery),travelled=p.dailyKm-remaining,returnTarget=Math.max(20,p.minReturn);
 const feasible=complete&&travelled+1e-6>=p.dailyKm&&endBattery+1e-6>=returnTarget&&(p.budget===null||cost<=p.budget+1e-6)&&time<=p.end+1&&chargeCount===0&&p.startingBattery>=20;
 return {events,issues:[...issues],estimatedKm:p.dailyKm,travelledKm:travelled,startingBattery:p.startingBattery,endBattery,chargeCount,cost,complete,feasible,returnTarget,capacity,kmPerKwh:m.kmPerKwh,consumption,workStart:p.start,workEnd:p.end,departure:p.start,arrival:time,commuteMinutes:p.commuteMinutes,breaks,dailyBudget:p.budget};
}

// Name only from local map context or built-in city centres. Never store or
// transmit the raw GPS coordinates, and don't invent an exact map address.
export function deriveGpsArea(coords,origin){
 const lat=coords?.latitude,lon=coords?.longitude;
 if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)return null;
 const position={lat,lon};
 const label=String(origin?.area||origin?.name||"").trim();
 if(label&&!/^(your location|current location|map|selected coordinates)$/i.test(label)&&Number.isFinite(origin?.lat)&&Number.isFinite(origin?.lon)&&distanceKm(position,origin)<3)return "Near "+label.replace(/^near\s+/i,"")+" · approximate GPS";
 const city=Object.values(CITIES).map(c=>({...c,d:distanceKm(c,position)})).sort((a,b)=>a.d-b.d)[0];
 if(city?.d<25)return "Near "+city.name+" · approximate GPS";
 return "Current GPS area · no nearby city label";
}
function formatWorkTime(minute){
 const n=Math.round(minute),m=((n%1440)+1440)%1440,h=Math.floor(m/60);
 return (h%12||12)+":"+String(m%60).padStart(2,"0")+" "+(h<12?"AM":"PM")+(n>=1440?" (+1d)":n<0?" (prev day)":"");
}
function fieldText(label,placeholder,value=""){
 const wrap=node("label",label,"evflow-field"),input=node("input");input.type="text";input.placeholder=placeholder;input.maxLength=80;input.autocomplete="off";input.value=value;wrap.append(input);return [wrap,input];
}
function fieldSelect(label,options,chosen){
 const wrap=node("label",label,"evflow-field"),select=node("select");
 for(const [val,text] of options){const o=node("option",text);o.value=val;select.append(o);}select.value=chosen;wrap.append(select);return [wrap,select];
}
function fieldTime(label,value){
 const wrap=node("label",label,"evflow-field"),input=node("input");input.type="time";input.value=value??"";wrap.append(input);return [wrap,input];
}
const workdayVehicleKey=profile=>[profile?.type??"",profile?.brand??"",profile?.model??""].join(":");
const vehicleBattery=(ctx,profile)=>{const n=ctx.read?.("cf-battery-level-v1",{})?.[workdayVehicleKey(profile)];return Number.isInteger(n)&&n>=0&&n<=100?n:null;};
export function compatibleWorkdayListings(stations,origin,area,profile,spec=vehiclePlugProfile(profile)){
 // Directory evidence only: match the current named search area and explicitly
 // known connector. Do not infer charger availability or its actual tariff.
 const alias=k=>({rajahmundry:"rajamahendravaram",vizag:"visakhapatnam",rjy:"rajamahendravaram"}[k]??k);
 const name=alias(areaKey(area)),currentNames=[origin?.area,origin?.name].filter(Boolean).map(t=>alias(areaKey(t)));
 if(!name||!currentNames.includes(name)||!Number.isFinite(origin?.lat)||!Number.isFinite(origin?.lon))return [];
 if(!spec.plugs.length)return [];
 return (Array.isArray(stations)?stations:[]).filter(s=>s&&Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&Number.isFinite(s.distanceKm)&&s.distanceKm<=15&&s.locationQuality==="published_coordinates"&&typeof s.sourceUrl==="string"&&/^https:\/\//.test(s.sourceUrl)&&!["private","no","customers"].includes(s.access)&&matchingStationConnectors(s,spec).length>0).sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,5);
}
function renderWorkdayTimeline(target,plan,input,sample=false,manualBattery=false,onEdit){
 target.replaceChildren();
 const header=node("div",null,"evwd-hero-head"),heading=node("div");heading.append(node("p",sample?"WORKDAY EXAMPLE":"YOUR DAILY ESTIMATE","evflow-kicker"),node("h2","My Workday Plan"),node("p",input.workArea+" · "+(input.preference[0].toUpperCase()+input.preference.slice(1))+" charging preference"));
 header.append(heading,node("span",sample?"Illustrative":"Estimate","evflow-tag"));
 const stats=node("div",null,"evwd-stats");stats.append(metric("Working hours",formatWorkTime(plan.workStart)+" – "+formatWorkTime(plan.workEnd)),metric("Starting battery",number(plan.startingBattery)+"%",manualBattery?"Manual profile value":sample?"Separate workday scenario":"Planner input"),metric("Estimated distance",number(plan.estimatedKm)+" km","Includes return"),metric("Charging stops",String(plan.chargeCount),"Unconfirmed opportunities"));
 target.append(header,stats);
 if(sample)target.append(node("p","This workday uses its own time, distance and energy assumptions; it is separate from trip and battery-health examples.","evwd-note"));
 if(onEdit){const edit=button("Edit workday details ↓",onEdit);edit.className="evflow-secondary evwd-edit";target.append(edit);}
 const events=node("div",null,"evwd-timeline");
 for(const event of plan.events){
  const line=node("article",null,"evwd-event evwd-"+event.kind),dot=node("span",({start:"→",work:"▤",charge:"ϟ",break:"☕",return:"⌂"})[event.kind]||"•","evwd-dot"),body=node("div",null,"evwd-event-body");
  body.append(node("small",formatWorkTime(event.start)+(event.end-event.start>=1?" – "+formatWorkTime(event.end):"")),node("h3",event.title),node("p",event.detail));
  const facts=node("div",null,"evwd-event-facts");facts.append(node("span","Battery "+number(event.startSoc)+"% → "+number(event.endSoc)+"%"));
  if(event.km>1e-8)facts.append(node("span",number(event.km)+" km"));
  if(event.kind==="charge")facts.append(node("strong","~"+money(event.cost)+" · "+number(event.energy)+" kWh added"));
  body.append(facts);line.append(dot,body);events.append(line);
 }
 target.append(events);
 const footer=node("div",null,"evwd-return");footer.append(metric("Estimated end battery",number(plan.endBattery)+"%","Requested reserve: "+plan.returnTarget+"%"),metric("Daily charging estimate","~"+money(plan.cost),"Excludes starting charge"),metric(plan.complete?"Estimated return":"Timeline ends",formatWorkTime(plan.arrival),plan.complete?"Illustrative time":"Incomplete distance"));
 target.append(footer);
 const assumptions=node("div",null,"evwd-options"),optionHeading=node("strong","Illustrative charging options");assumptions.append(optionHeading);
 const ratedOptions=node("div",null,"evwd-option-grid");
 const type=Object.keys(WORKDAY_MODELS).find(k=>WORKDAY_MODELS[k].capacity===plan.capacity)||"car";
 for(const o of workdayChargeOptions(type,Math.min(1,plan.capacity*.2)))ratedOptions.append(metric(o.label,"₹"+o.rate+"/kWh",o.power+" kW assumed power"));
 assumptions.append(ratedOptions,node("p","Preference ranks these examples by cost/time, prioritizing options that fit your break. The estimates include 15 minutes for access/setup, 85% energy efficiency and slower charging above 80%; not actual network rates, queue times, charging access or vehicle power limits.","evwd-note"));target.append(assumptions);
 if(plan.issues.length){const warnings=node("div",null,"evwd-warnings");warnings.append(node("strong","Check before relying on this plan"));const list=node("ul");for(const issue of plan.issues)list.append(node("li",issue));warnings.append(list);target.append(warnings);}
 else target.append(node("p","No additional charging is estimated under these assumptions. Confirm actual range, roads and use before travelling.","evwd-note"));
 target.append(node("p","Assumptions: "+number(plan.capacity)+" kWh usable battery, "+number(plan.kmPerKwh)+" km/kWh, 15% extra energy buffer, 20% minimum planning reserve, "+number(plan.commuteMinutes)+"-minute outward/return windows within the selected hours, and 15% of daily km per commute. Remaining distance is distributed across working periods. This is a hypothetical schedule, not live telemetry, traffic, routes, tariff or charger availability.","evwd-note"));
}
function renderWorkdayListings(target,ctx,area,profile){
 target.replaceChildren();const spec=ctx.getChargeProfile?.()??vehiclePlugProfile(profile);const matches=compatibleWorkdayListings(ctx.getStations?.(),ctx.getOrigin?.(),area,profile,spec);
 target.append(node("h3","Nearby charging directory"),node("p","Only explicitly matching listed connectors in the current map area are shown. Actual compatibility, access, price and live availability must still be confirmed.","evwd-note"));
 if(!matches.length){target.append(node("p","No matching sourced charging points can be verified from the currently loaded map for this operating area. Search the area on the map and confirm suitable chargers before using the plan.","evwd-note"));return;}
 for(const s of matches){const box=node("div",null,"evwd-listing");box.append(node("strong",s.name||"Listed charging station"),node("small",number(s.distanceKm)+" km from map centre · "+matchingStationConnectors(s,spec).map(c=>PLUG_LABELS[stationPlugCode(s,c)]).join(", ")+" listed · availability unknown"));
  if(ctx.openStation)box.append(button("View on map",()=>ctx.openStation(s)));target.append(box);}
}
export function renderChargingPlan(container,ctx){
 const profile=ctx.getProfile?.(),type=profile?.type;
 container.append(node("p","SMART DAILY CHARGING","evflow-kicker"),node("h1","Charging plan","evflow-title"),node("p","Plan your workday, charging breaks and return battery level around your own routine.","evflow-intro"));
 if(!planTypes.includes(type)){container.append(section("For daily EV drivers","Charging plans are currently demonstrated for cars, bikes and autos."));return;}
 const wrapper=node("div",null,"evwd-page"),timeline=node("section",null,"evflow-card evwd-preview");
 wrapper.append(timeline);container.append(wrapper);
 const saved=ctx.read?.(CHARGING_PLAN_KEY,{})?.workdays?.[workdayVehicleKey(profile)]??{};
 const base=defaultWorkdayPlan(type),manual=vehicleBattery(ctx,profile);
 let initial={...base,...saved,gpsConfirmed:false};
 if(manual!==null)initial.startingBattery=manual;
 const origin=ctx.getOrigin?.();
 if(!initial.workArea)initial.workArea=origin?.area||(!origin?.actual&&origin?.name)||"";
 let details;const editDetails=()=>details?.scrollIntoView?.({block:"start",behavior:"auto"});
 const sample={...initial,startType:"home",homeArea:initial.homeArea||"Example starting area",workArea:initial.workArea||"Example work area",returnType:"start",gpsConfirmed:false}; // preview does not silently use GPS.
 try{const hasSaved=Object.keys(saved).length>0&&initial.startType==="home"&&initial.homeArea&&initial.workArea;const shown=hasSaved?initial:sample;renderWorkdayTimeline(timeline,calculateWorkdayPlan(shown,type),shown,!hasSaved,manual!==null,editDetails);}catch{const preview={...base,homeArea:"Example starting area",workArea:"Example work area"};renderWorkdayTimeline(timeline,calculateWorkdayPlan(preview,type),preview,true,false,editDetails);}
 details=section("Plan your working day","Enter your own starting area, working hours and charging preferences. All information stays on this device unless you separately open the map.");details.className+=" evwd-settings";wrapper.append(details);
 const form=node("form",null,"evwd-form"),grid=node("div",null,"evop-fields");form.append(grid);
 const [startWrap,startSelect]=fieldSelect("Starting location (required)",[["home","Home / manually entered area"],["gps","Current GPS location"]],initial.startType);
 const [homeWrap,home]=fieldText("Home area / address description","e.g. Rajanagaram",initial.homeArea);
 const gpsBlock=node("div",null,"evwd-gps"),gpsStatus=node("p","Current GPS has not been requested.","evwd-note");let gpsConfirmed=false,gpsLabel="";
 const gps=button("Use current GPS",()=>{
  if(!globalThis.navigator?.geolocation){gpsStatus.textContent="GPS unavailable. Choose Home and type a starting area instead.";return;}
  gps.disabled=true;gpsStatus.textContent="Requesting one-time location permission…";
  navigator.geolocation.getCurrentPosition(pos=>{gps.disabled=false;gpsLabel=deriveGpsArea(pos?.coords,ctx.getOrigin?.())||"";gpsConfirmed=Boolean(gpsLabel);gpsStatus.textContent=gpsConfirmed?gpsLabel+". Coordinates are not stored or sent.":"GPS unavailable. Choose Home and enter a manual area.";},()=>{gps.disabled=false;gpsConfirmed=false;gpsLabel="";gpsStatus.textContent="GPS unavailable or denied. Choose Home and enter a manual area.";},{enableHighAccuracy:false,maximumAge:0,timeout:10000});
 });
 gpsBlock.append(gps,gpsStatus);
 const [startTimeWrap,startTime]=fieldTime("Work starts (required)",initial.workStart),[endTimeWrap,endTime]=fieldTime("Work ends (required)",initial.workEnd);startTime.required=endTime.required=true;
 const [areaWrap,area]=fieldText("Working city / region (required)","e.g. Rajanagaram, Rajahmundry or Kakinada",initial.workArea);area.required=true;
 const [preferenceWrap,preference]=fieldSelect("Charging preference (required)",[["cheapest","Cheapest"],["fastest","Fastest"],["balanced","Balanced"]],initial.preference);preference.required=true;
 const [batWrap,bat]=field("Starting battery (%)",initial.startingBattery,0,100);batWrap.append(node("small",manual!==null?"From your manually entered profile battery level; editable.":"Enter your actual battery percentage.","evwd-note"));
 grid.append(startWrap,homeWrap,gpsBlock,startTimeWrap,endTimeWrap,areaWrap,preferenceWrap,batWrap);
 const optional=node("details",null,"evwd-optional");optional.append(node("summary","Optional: distance, breaks, return & budget"));
 const optionalGrid=node("div",null,"evop-fields");
 const [kmWrap,kmInput]=field("Expected daily distance including return (km)",initial.dailyKm,1,1000);kmInput.required=false;
 const [returnWrap,returnSelect]=fieldSelect("Return location",[["start","Back to starting location"],["home","Home"],["other","Other destination"]],initial.returnType);
 const [returnAreaWrap,returnArea]=fieldText("Other destination / area","e.g. Kakinada",initial.returnArea);
 const [minWrap,minReturn]=field("Minimum return battery (%)",initial.minReturn,0,100);minReturn.required=false;minWrap.append(node("small","At least 20% planning reserve applies even if you enter less.","evwd-note"));
 const [budgetWrap,budget]=field("Daily charging budget (₹)",initial.budget??"",0,100000);budget.required=false;
 const [lunchStartWrap,lunchStart]=fieldTime("Lunch break starts",initial.breaks?.[0]?.start),[lunchEndWrap,lunchEnd]=fieldTime("Lunch break ends",initial.breaks?.[0]?.end);
 const [restStartWrap,restStart]=fieldTime("Rest break starts",initial.breaks?.[1]?.start),[restEndWrap,restEnd]=fieldTime("Rest break ends",initial.breaks?.[1]?.end);
 optionalGrid.append(kmWrap,lunchStartWrap,lunchEndWrap,restStartWrap,restEndWrap,returnWrap,returnAreaWrap,minWrap,budgetWrap);
 optional.append(optionalGrid,node("p","Without entries, a typical distance and a 30-minute break (for shifts of 4+ hours) are assumed. Starting charge is excluded from cost.","evwd-note"));form.append(optional);
 const sync=()=>{const useHome=startSelect.value==="home"||returnSelect.value==="home";homeWrap.hidden=!useHome;home.disabled=!useHome;home.required=useHome;gpsBlock.hidden=startSelect.value!=="gps";returnAreaWrap.hidden=returnSelect.value!=="other";returnArea.disabled=returnSelect.value!=="other";returnArea.required=returnSelect.value==="other";};
 startSelect.onchange=returnSelect.onchange=sync;sync();
 const current=()=>({startType:startSelect.value,gpsConfirmed,gpsLabel,homeArea:home.value,workStart:startTime.value,workEnd:endTime.value,workArea:area.value,preference:preference.value,startingBattery:bat.value,dailyKm:kmInput.value,breaks:[{label:"Lunch",start:lunchStart.value,end:lunchEnd.value},{label:"Rest",start:restStart.value,end:restEnd.value}],returnType:returnSelect.value,returnArea:returnArea.value,minReturn:minReturn.value,budget:budget.value});
 const actions=node("div",null,"evflow-actions"),submit=node("button","Generate my workday plan","evflow-primary"),message=node("p",null,"evop-status");
 submit.type="submit";actions.append(submit);form.append(actions,message);details.append(form);
 const nearby=section("Charging stops and availability","No live tariffs or charger controls are connected.");nearby.className+=" evwd-nearby";wrapper.append(nearby);
 form.onsubmit=ev=>{ev.preventDefault();try{
  const input=current(),plan=calculateWorkdayPlan(input,type);message.textContent="";
  renderWorkdayTimeline(timeline,plan,input,false,manual!==null&&Number(input.startingBattery)===manual,editDetails);
  renderWorkdayListings(nearby,ctx,input.workArea,profile);
  // GPS capture is one-time and stays ephemeral. Never persist position or
  // permission status, no route requests/AI calls, and private labels local only.
  const {gpsConfirmed:_,gpsLabel:__gps,...storedInput}=input,plans=ctx.read?.(CHARGING_PLAN_KEY,{})??{};
  const ok=ctx.save?.(CHARGING_PLAN_KEY,{...plans,workdays:{...plans.workdays,[workdayVehicleKey(profile)]:storedInput}});
  ctx.toast?.(ok===false?"Plan generated; local save unavailable.":"Workday plan saved on this device.");
  timeline.scrollIntoView?.({block:"start",behavior:"auto"});
 }catch(err){message.textContent=err.message;}};
 const monthly=node("details",null,"evwd-optional evwd-monthly");monthly.append(node("summary","Monthly charging budget calculator (optional)"));
 const monthlyBody=node("div");renderMonthlyCalculator(monthlyBody,ctx);monthly.append(monthlyBody);wrapper.append(monthly);
}
