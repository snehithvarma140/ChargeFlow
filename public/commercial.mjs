import {planTypes} from "./charging-plan.mjs";
import {commercialSuggestions} from "./flow-tools.mjs";
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const decimal=n=>n.toLocaleString("en-IN",{maximumFractionDigits:1});
function field(label,value,min,max,step=1){const w=node("label",label,"evflow-field"),i=node("input");i.type="number";i.required=true;i.min=min;i.max=max;i.step=step;i.value=value;w.append(i);return [w,i];}
function metric(label,value,note){const c=node("div",null,"evop-metric");c.append(node("small",label),node("strong",value));if(note)c.append(node("span",note));return c;}
function section(title,desc){const c=node("section",null,"evflow-card evop-panel");c.append(node("h3",title),node("p",desc));return c;}
function button(label,fn,secondary=false){const b=node("button",label,secondary?"evflow-secondary":"evflow-primary");b.type="button";b.onclick=fn;return b;}
const valid=(x,lo,hi)=>typeof x==="number"&&Number.isFinite(x)&&x>=lo&&x<=hi;
export function calculateDriverShift(p){
 if(!p||!valid(p.earnings,0,1e6)||!valid(p.km,1,1000)||!valid(p.efficiency,.5,100)||!valid(p.tariff,0,500)
 ||!valid(p.otherExpenses,0,1e6)||!valid(p.waitMinutes,0,720)||!valid(p.chargeMinutes,0,720)||!valid(p.travelMinutes,0,720)
 ||!valid(p.shiftHours,1,24)||p.waitMinutes>p.shiftHours*60||p.travelMinutes+p.chargeMinutes>p.shiftHours*60)
 throw Error("Check the shift length, time estimates and cost inputs.");
 const energy=p.km/p.efficiency, electricity=energy*p.tariff;
 const totalCost=electricity+p.otherExpenses;
 const chargeTripTime=p.chargeMinutes+p.travelMinutes;
 const downtimeBefore=chargeTripTime;
 const downtimeAfter=Math.max(0,chargeTripTime-p.waitMinutes);
 const timeSaved=downtimeBefore-downtimeAfter;
 const productiveHours=Math.max(0,p.shiftHours-downtimeAfter/60);
 return {energy,electricity,totalCost,net:p.earnings-totalCost,costPerKm:totalCost/p.km,downtimeBefore,downtimeAfter,timeSaved,productiveHours};
}
export function renderCommercialDrivers(container,ctx){
 const type=ctx.getProfile?.()?.type;
 container.append(node("p","EVFLOW · COMMERCIAL","evflow-kicker"),node("h1","Charge while waiting","evflow-title"),node("p","Plan charging around your taxi, auto or delivery shifts. Earn when ready.","evflow-intro"));
 if(!planTypes.includes(type)){container.append(section("Driver workspace unavailable","The commercial driver demo is currently for cars, bikes and autos."));return;}
 const box=section("Plan your working day","Example numbers only. Enter your own earnings, trip distance, energy tariff and downtime to compare the cost of charging during a waiting break.");
 const defaults={earnings:type==="bike"?900:type==="auto"?1300:2300,km:type==="bike"?90:120,efficiency:type==="bike"?35:type==="auto"?12:6,tariff:16,otherExpenses:80,waitMinutes:45,chargeMinutes:30,travelMinutes:15,shiftHours:10};
 const grid=node("div",null,"evop-fields"),fields={};
 for(const [key,label,min,max,step] of [
  ["earnings","Estimated gross shift earnings (₹)",0,1e6,1],["km","Shift distance (km)",1,1000,1],
  ["efficiency","Efficiency (km/kWh)",.5,100,.1],["tariff","Energy tariff (₹/kWh)",0,500,.1],
  ["otherExpenses","Other shift expenses (₹)",0,1e6,1],["shiftHours","Shift length (hours)",1,24,.5],
  ["waitMinutes","Expected waiting break (minutes)",0,720,1],["chargeMinutes","Charging time needed (minutes)",0,720,1],["travelMinutes","Total extra travel / queue (minutes)",0,720,1]
 ]){const [w,i]=field(label,defaults[key],min,max,step);fields[key]=i;grid.append(w);}
 const output=node("div",null,"evop-results");output.setAttribute("aria-live","polite");
 function update(){
  try{
   const v=calculateDriverShift(Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.value.trim()===""?NaN:Number(i.value)])));
   const metrics=node("div",null,"evop-metrics");
   metrics.append(metric("Estimated energy",decimal(v.energy)+" kWh"),metric("Electricity",money(v.electricity)),metric("Shift running cost",money(v.totalCost),money(v.costPerKm)+"/km"),metric("Net shift estimate",money(v.net),"After entered expenses"));
   const time=node("div",null,"evop-recommendation");time.append(node("small","WAITING BREAK COMPARISON"),node("strong",decimal(v.timeSaved)+" minutes of charging time overlap"),node("p","Charging and travel outside your planned wait: "+decimal(v.downtimeAfter)+" minutes, compared with "+decimal(v.downtimeBefore)+" minutes if done separately."));
   output.replaceChildren(metrics,time,node("p",decimal(v.productiveHours)+" hours left in the shift after non-overlapping charging time. No guarantee of passengers, earnings or charger availability.","evop-note"));
  }catch(error){output.replaceChildren(node("p",error.message,"evop-status"));}
 }
 grid.addEventListener("input",update);box.append(grid,output);container.append(box);update();
 const match=section("Find charging during your break","Compare listed nearby stations using your expected wait, usable range and connector. Select a pickup vicinity or keep the current map area. Availability and compatibility must be confirmed with the operator.");
 const matchFields=node("div",null,"evop-fields");
 const [rangeWrap,range]=field("Usable range after reserve (km)",30,1,300,1);
 const connectorWrap=node("label","Vehicle connector","evflow-field"),connector=node("select");
 for(const [value,label] of [["any","Not sure (verify before travel)"],["CCS2","CCS2"],["Type 2","Type 2"],["LEV DC","LEV DC"],["Bharat AC001","Bharat AC001"],["Bharat DC001","Bharat DC001"],["CHAdeMO","CHAdeMO"]]){
  const opt=node("option",label);opt.value=value;connector.append(opt);
 }
 connectorWrap.append(connector);
 const stations=ctx.getStations?.()??[];
 const hotspotWrap=node("label","Pickup vicinity (listed location proxy)","evflow-field"),hotspot=node("select");
 const current=node("option","Current map area");current.value="current";hotspot.append(current);
 for(const [i,s] of stations.slice(0,12).entries()){const opt=node("option",s.name||"Listed station");opt.value=String(i);hotspot.append(opt);}
 hotspotWrap.append(hotspot);matchFields.append(rangeWrap,connectorWrap,hotspotWrap);
 const candidates=node("div",null,"evop-candidates");candidates.setAttribute("aria-live","polite");
 const matchActions=node("div",null,"evflow-actions");
 matchActions.append(button("Compare charging stops",()=>{
  candidates.replaceChildren();
  const origin=ctx.getOrigin?.();
  if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)||!range.checkValidity()){candidates.append(node("p","Choose a map location and usable range first.","evop-status"));return;}
  const wait=Number(fields.waitMinutes.value), chargeTime=Number(fields.chargeMinutes.value);
  const h=hotspot.value==="current"?origin:stations[Number(hotspot.value)]||origin;
  if(!Number.isFinite(wait)||wait<5||!Number.isFinite(chargeTime)||chargeTime<0){candidates.append(node("p","Enter a valid waiting and charging time.","evop-status"));return;}
  const matches=commercialSuggestions(stations,{connector:connector.value,range:Number(range.value),minutes:wait,hotspot:h,origin,vehicleType:type});
  candidates.append(node("h4","Nearby listed options"));
  if(!matches.length)candidates.append(node("p","No matching station in the current map area within this range and wait. Try another area or verify options with station operators.","evop-note"));
  for(const s of matches){
   const item=node("div",null,"evop-zone");
   item.append(node("span",s.matches===true?"Listed connector match · verify":"Connector not confirmed"),node("strong",s.name||"Listed station"),
     node("small",Math.ceil(s.travelMinutes)+" min estimated drive · "+Math.max(0,Math.floor(s.remainingMinutes))+" min of waiting time left · "+decimal(s.hotspotKm)+" km straight-line from pickup vicinity"),
     node("small",s.remainingMinutes>=chargeTime?"May fit charging duration before any onward travel or queue.":"Not enough time for your entered charging duration."),node("small","Live occupancy and tariff not verified."));
   const row=node("div",null,"evflow-actions");row.append(button("Open on map",()=>ctx.openStation?.(s),true));item.append(row);candidates.append(item);
  }
  candidates.append(node("p","Drive time is a rough estimate, not traffic or route data. Allow additional time for queue, onward journey and actual charger power.","evop-note"));
 }));
 match.append(matchFields,matchActions,candidates);container.append(match);
 const pickup=section("Where could you wait?","Choose a familiar pickup area, then look for a compatible station nearby. Pickup-demand examples below demonstrate the feature only; EVFlow is not connected to rideshare demand data.");
 const zones=node("div",null,"evop-zone-grid");const examples=[["Railway station / transit hub","Morning and evening","Example shift demand"],["Market / business district","Midday and evening","Example pickup area"],["Office / commercial area","Office commute hours","Example pickup area"]];
 const status=node("p","No area selected.","evop-note");
 for(const [name,time,label] of examples){const z=node("button",null,"evop-zone");z.type="button";z.setAttribute("aria-pressed","false");z.append(node("span",label),node("strong",name),node("small",time));z.onclick=()=>{zones.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===z)));status.textContent="Selected example: "+name+". Search a real area on the map and confirm demand and charger compatibility yourself.";};zones.append(z);}
 const actions=node("div",null,"evflow-actions");actions.append(button("Find stations on map",()=>ctx.closeView?.()),button("Open monthly charging plan",()=>ctx.showFeature?.("charging-plan"),true));pickup.append(zones,status,actions);container.append(pickup);
 const fleet=section("Fleet / terminal charging","Illustrative schedule planning: fleet managers could compare shift starts, charger occupancy and available depot windows to avoid vehicles queuing together.");
 const timeline=node("div",null,"evop-timeline");
 for(const [time,name,desc] of [["06:00","Departure check","Confirm vehicle range for the first shift"],["13:00","Layover window","Allocate one compatible charger during planned wait"],["21:00","Depot window","Review energy usage and stagger the next charge"]]){
  const row=node("div",null,"evop-schedule-row");row.append(node("strong",time),node("div",null));row.lastChild.append(node("b",name),node("small",desc));timeline.append(row);
 }
 fleet.append(timeline,node("p","Example timing only. No live bus/terminal schedule, fleet telemetry, actual depot reservation or ride-platform integration is connected.","evop-note"));container.append(fleet);
}
