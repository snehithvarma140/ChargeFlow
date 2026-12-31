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
export function renderChargingPlan(container,ctx){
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
