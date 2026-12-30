/** Operator demand lab. Only the signed-in company’s listed stations are observed directory data. Demand,
 * votes, energy and revenue are an explicitly illustrative planning exercise. */
export const DEMAND_ZONES=Object.freeze([
 {id:"rjy",city:"Rajahmundry",area:"Morampudi / NH16",lat:17.001,lon:81.805,votes:86,mix:[28,23,36,13],chargers:[38,44,18],radius:4000},
 {id:"kkd",city:"Kakinada",area:"City / port corridor",lat:16.989,lon:82.247,votes:64,mix:[25,35,30,10],chargers:[43,42,15],radius:3500},
 {id:"vskp",city:"Visakhapatnam",area:"Urban / industrial corridor",lat:17.723,lon:83.295,votes:112,mix:[40,22,21,17],chargers:[31,49,20],radius:5500},
 {id:"vja",city:"Vijayawada",area:"NH16 / central city",lat:16.516,lon:80.655,votes:98,mix:[36,18,29,17],chargers:[33,47,20],radius:5000},
 {id:"gnt",city:"Guntur",area:"City / highway approach",lat:16.307,lon:80.442,votes:48,mix:[27,30,35,8],chargers:[43,42,15],radius:3500},
 {id:"tpt",city:"Tirupati",area:"City / intercity routes",lat:13.629,lon:79.420,votes:72,mix:[38,25,23,14],chargers:[34,47,19],radius:4000},
 {id:"knl",city:"Kurnool",area:"NH44 / city approach",lat:15.829,lon:78.037,votes:38,mix:[32,29,25,14],chargers:[41,41,18],radius:3500}
].map(x=>Object.freeze({...x,mix:Object.freeze(x.mix),chargers:Object.freeze(x.chargers)})));
const VEHICLE_TYPES=["Car","Bike / scooter","Auto / e-rickshaw","Bus"];
const CHARGER_TYPES=["AC charging","DC fast charging","Battery swapping"];
// These large visual planning zones intentionally represent only a simulated
// region, NOT the smaller real-directory station count radius.
export const HEAT_RINGS=Object.freeze([
 {scale:1,opacity:.23,weight:1},
 {scale:.68,opacity:.29,weight:1},
 {scale:.38,opacity:.40,weight:1.6}
].map(Object.freeze));
export function heatRadius(zone,demand=zone.votes,filtered=false){
 const upper=filtered?45:115;
 return Math.round(16000+Math.max(0,Math.min(1,demand/upper))*18000);
}
const EXAMPLE_PROPOSALS=Object.freeze([
 {zoneId:"rjy",type:"Auto / e-rickshaw",notes:"Example: survey e-auto drivers around the highway corridor and compare approved charging options.",sessions:25,kwh:6,tariff:14},
 {zoneId:"vskp",type:"Car",notes:"Example: ask drivers about waiting times and shortlist a compliant urban fast-charging site.",sessions:18,kwh:25,tariff:18}
]);
const R=6371;
export function directoryCount(zone,stations){
 return (Array.isArray(stations)?stations:[]).filter(s=>{
  if(s==null||typeof s.lat!=="number"||typeof s.lon!=="number"||!Number.isFinite(s.lat)||!Number.isFinite(s.lon))return false;
  const p1=zone.lat*Math.PI/180,p2=s.lat*Math.PI/180;
  const a=Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin((s.lon-zone.lon)*Math.PI/360)**2;
  return R*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))))<=zone.radius/1000;
 }).length;
}
export function planningEstimate(input){
 const sessions=Number(input?.sessions),kwh=Number(input?.kwh),tariff=Number(input?.tariff);
 if([input?.sessions,input?.kwh,input?.tariff].some(x=>x==null||x==="")||![sessions,kwh,tariff].every(Number.isFinite)||!Number.isInteger(sessions)||sessions<0||sessions>500||kwh<=0||kwh>500||tariff<0||tariff>100)return null;
 return {sessions,kwh,tariff,energyPerDay:sessions*kwh,revenuePerDay:sessions*kwh*tariff,revenuePerMonth:sessions*kwh*tariff*30};
}
export function createDemandDraft(raw){
 const zone=DEMAND_ZONES.find(z=>z.id===raw?.zoneId),type=String(raw?.type||""),notes=String(raw?.notes||"").trim().slice(0,280),estimate=planningEstimate(raw);
 if(!zone||!VEHICLE_TYPES.includes(type)||!notes||!estimate)return null;
 return {zoneId:zone.id,city:zone.city,type,notes,estimate,status:"Private draft (demo)",createdAt:Date.now(),id:globalThis.crypto?.randomUUID?.()||"demand-"+Date.now()+"-"+Math.random().toString(36).slice(2,9)};
}
export function renderOperatorDemand(root,ctx){
 const e=(tag,text,cls)=>ctx.el?.(tag,text,cls)||Object.assign(document.createElement(tag),{textContent:text??"",className:cls??""});
 const add=(tag,text,cls,parent=root)=>{const n=e(tag,text,cls);parent.append(n);return n;};
 const button=(text,fn,parent,cls="od-button")=>{const b=add("button",text,cls,parent);b.type="button";b.onclick=fn;return b;};
 const fmt=n=>ctx.money?.(n)||"₹"+Number(n).toLocaleString("en-IN");
 const wrapper=add("section",null,"od-demand");
 const head=add("div",null,"od-heading",wrapper);
 add("p","NETWORK EXPANSION · PLANNING LAB","od-kicker",head);
 add("h1","Demand & requests",null,head);
 add("p","Explore example EV demand around Andhra Pradesh cities and draft expansion proposals. Vote figures and mixes are simulated, not live feedback or forecasts.","od-muted",head);
 const ribbon=add("div",null,"od-warning",wrapper);
 add("strong","DEMO SCENARIO",null,ribbon);add("span","Only your company’s listed stations are counted, separately from the simulated demand examples. No other company data or private customer locations are shown.",null,ribbon);
 const overview=e("div",null,"od-kpis");
 // Use only the signed-in company’s station list, never the global directory.
 const companyStations=Array.isArray(ctx.stations)?ctx.stations:[];
 const kpi=(label,value,note)=>{const card=add("article",null,"od-card od-kpi",overview);add("span",label,"od-muted",card);add("strong",String(value),null,card);add("small",note,"od-muted",card);};
 kpi("Example demand votes",DEMAND_ZONES.reduce((sum,z)=>sum+z.votes,0),"Illustrative only");
 kpi("Your company’s listed stations",companyStations.length,"Company directory records; not live status");
 kpi("Example zones near your stations",DEMAND_ZONES.filter(z=>directoryCount(z,companyStations)>0).length,"Within each example zone’s stated radius");
 kpi("Example planning cities",DEMAND_ZONES.length,"Not a verified demand ranking");

 const mapCard=add("div",null,"od-card od-map-card",wrapper);const mapHeadline=add("div",null,"od-map-heading",mapCard);add("h2","AP demand heatmap",null,mapHeadline);add("span","ILLUSTRATIVE HEAT REGIONS","od-chip",mapHeadline);
 const controls=add("div",null,"od-controls",mapCard);
 const label=add("label","Vehicle demand filter",null,controls);const filter=add("select",null,null,label);filter.setAttribute("aria-label","Vehicle demand filter");
 ["All vehicle types",...VEHICLE_TYPES].forEach((v,i)=>{const option=add("option",v,null,filter);option.value=String(i-1);});filter.value="-1";
 const mapActions=add("div",null,"od-map-actions",controls);button("Show all AP regions",()=>{if(!map||disposed)return;fitRegions();},mapActions,"od-button");
 add("small","Click a shaded area to inspect its simulated demand. Heat shading is illustrative, not an administrative boundary or a verified demand extent.","od-muted",mapCard);
 const mapEl=add("div",null,"od-map",mapCard);mapEl.setAttribute("aria-label","Example demand map of Andhra Pradesh");
 const legend=add("div",null,"od-legend",mapCard);
 for(const [color,txt] of [["#20c997","Lower sample demand"],["#e9b949","Medium sample demand"],["#ff695c","Higher sample demand"]]){const mark=add("span",null,null,legend);const dot=add("i",null,null,mark);dot.style.backgroundColor=color;add("span",txt,null,mark);}
 wrapper.append(overview);
 if(!companyStations.length)add("p","No stations are listed for your company yet. You can still explore the simulated planning zones and save private proposals.","od-muted",wrapper);
 const main=add("div",null,"od-columns",wrapper),left=add("section",null,"od-card",main),right=add("section",null,"od-card",main);
 add("h2","Illustrative location requests",null,left);
 const list=add("div",null,"od-list",left);
 const details=add("div",null,"od-detail",right);
 let current=DEMAND_ZONES[0],map=null,layer=null,observer=null,disposed=false,selectedType=-1;
 const value=z=>selectedType===-1?z.votes:Math.round(z.votes*z.mix[selectedType]/100);
 const color=z=>value(z)>(selectedType<0?85:30)?"#ff695c":value(z)>(selectedType<0?50:15)?"#e9b949":"#20c997";
 const countText=z=>directoryCount(z,companyStations)+" of your company’s listed stations within "+(z.radius/1000)+" km";
 function bars(values,labels,parent){
  for(let i=0;i<labels.length;i++){const line=add("div",null,"od-bar-line",parent);const row=add("div",null,"od-bar-label",line);add("span",labels[i],null,row);add("strong",values[i]+"%",null,row);const track=add("div",null,"od-bar-track",line);const fill=add("div",null,"od-bar-fill",track);fill.style.width=values[i]+"%";}
 }
 function drawDetails(){
  details.replaceChildren();
  add("p","SELECTED EXAMPLE LOCATION","od-kicker",details);add("h2",current.city+" · "+current.area,null,details);
  add("p",value(current)+" illustrative votes · "+countText(current),"od-muted",details);
  add("h3","Vehicle mix (illustrative)",null,details);bars(current.mix,VEHICLE_TYPES,details);
  add("h3","Requested charging mix (illustrative)",null,details);bars(current.chargers,CHARGER_TYPES,details);
  add("h3","Expansion checks",null,details);
  const check=add("ul",null,"od-checks",details);
  ["Validate real driver demand and queue duration","Measure available grid power, site access and permissions","Review your company’s connectors, uptime and utilisation","Collect capital, maintenance, electricity and land cost quotations"].forEach(s=>add("li",s,null,check));
  add("h3","Gross revenue scenario",null,details);
  add("p","Change assumptions below. This is arithmetic only, not an expected revenue, profitability or feasibility result.","od-muted",details);
  const fields=add("div",null,"od-fields",details);
  const input=(title,val,max,step)=>{const l=add("label",title,null,fields);const x=add("input",null,null,l);x.type="number";x.value=String(val);x.min="0";x.max=String(max);x.step=String(step);return x;};
  const sessions=input("Sessions / day",20,500,1),kwh=input("kWh / session",15,500,.1),tariff=input("Tariff ₹ / kWh",18,100,.1);
  const estimate=add("div",null,"od-estimate",details);estimate.setAttribute("aria-live","polite");
  const values=()=>({sessions:sessions.value,kwh:kwh.value,tariff:tariff.value});
  const refresh=()=>{const q=planningEstimate(values());estimate.replaceChildren();if(!q){add("p","Enter valid assumptions.","od-muted",estimate);return;}add("strong",fmt(q.revenuePerMonth)+" / month",null,estimate);add("small",fmt(q.revenuePerDay)+" / day · "+q.energyPerDay.toLocaleString("en-IN")+" kWh/day · gross before all costs, 30-day scenario","od-muted",estimate);};
  [sessions,kwh,tariff].forEach(x=>x.oninput=refresh);refresh();
  const form=add("div",null,"od-draft-form",details);const typeLabel=add("label","Proposed vehicle segment",null,form);const type=add("select",null,null,typeLabel);
  VEHICLE_TYPES.forEach(t=>{let o=add("option",t,null,type);o.value=t;});
  const notesLabel=add("label","Proposed next step",null,form);const notes=add("textarea",null,null,notesLabel);notes.rows=3;notes.maxLength=280;notes.placeholder="E.g. Survey local drivers and shortlist sites; no private customer information.";
  const feedback=add("p",null,"od-muted",form);feedback.setAttribute("role","status");
  button("Save private expansion draft",()=>{
   const draft=createDemandDraft({zoneId:current.id,type:type.value,notes:notes.value,...values()});
   if(!draft){feedback.textContent="Enter the next step and valid scenario assumptions.";return;}
   const existing=Array.isArray(ctx.state?.demandRequests)?ctx.state.demandRequests:[];
   if(existing.length>=100){feedback.textContent="Remove an old draft before saving another.";return;}
   ctx.update({demandRequests:[draft,...existing]});feedback.textContent="Private demo draft saved.";
   ctx.rerender?.();
  },form,"od-button od-primary");
 }
 function drawList(){list.replaceChildren();for(const z of [...DEMAND_ZONES].sort((a,b)=>value(b)-value(a))){
  const b=button("",()=>{current=z;drawList();drawDetails();if(map&&!disposed){map.setView([z.lat,z.lon],Math.max(9,map.getZoom()));drawZones();}},list,"od-location");b.setAttribute("aria-pressed",String(current.id===z.id));
  const text=add("span",null,null,b);add("strong",z.city,null,text);add("small",z.area,null,text);add("small",countText(z),null,text);
  const badge=add("span",value(z)+" sample votes","od-vote",b);badge.style.color=color(z);
 }}
 const L=globalThis.window?.L;
 function fitRegions(){
  if(!map||disposed)return;
  if(typeof map.fitBounds==="function"){
   // Give the largest example heat rings room within the viewport.
   map.fitBounds([[13.30,77.65],[18.03,83.66]],{padding:[12,12],maxZoom:8});
  }else map.setView([15.9,80.6],7);
 }
 function drawZones(){
  if(!layer||disposed)return;layer.clearLayers();
  for(const z of DEMAND_ZONES){
   const intensity=value(z),radius=heatRadius(z,intensity,selectedType>=0),active=current.id===z.id;
   const click=()=>{current=z;drawList();drawDetails();};
   const pop=e("div",null,"od-popup");add("strong",z.city+" · example region",null,pop);add("p",intensity+" sample votes · "+countText(z),null,pop);
   // Three concentric geographical fills give an evident shaded demand area
   // at statewide zoom. Keep the same click behavior on every ring.
   for(const [index,ring] of HEAT_RINGS.entries()){
    const circle=L.circle([z.lat,z.lon],{radius:radius*ring.scale,color:active&&index===0?"#ffffff":color(z),opacity:active?.97:.67,weight:active&&index===0?2.3:ring.weight,fillOpacity:ring.opacity,fillColor:color(z)}).addTo(layer);
    circle.bindPopup(pop);circle.on("click",click);
    if(index===2&&typeof circle.bindTooltip==="function"){
     const caption=e("span",z.city+" · "+intensity,null);
     circle.bindTooltip(caption,{className:"od-map-tooltip",permanent:true,direction:"center",opacity:1});
    }
   }
  }
 }
 if(L){try{
   map=L.map(mapEl,{scrollWheelZoom:false,zoomControl:true,attributionControl:true,zoomSnap:.5,zoomDelta:.5}).setView([15.9,80.6],7);
   L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
   layer=L.layerGroup().addTo(map);drawZones();fitRegions();
   if(typeof ResizeObserver!=="undefined"){observer=new ResizeObserver(()=>{if(!disposed)map?.invalidateSize({pan:false});});observer.observe(mapEl);}
   setTimeout(()=>{if(!disposed)map?.invalidateSize({pan:false});},0);
 }catch{map?.remove?.();map=null;layer=null;mapEl.textContent="Map could not load. All sample locations remain available below.";}
 }else mapEl.textContent="Map unavailable. All sample locations remain available below.";
 filter.onchange=()=>{selectedType=Number(filter.value);drawList();drawDetails();drawZones();};
 drawList();drawDetails();
 const drafts=add("section",null,"od-card od-drafts",wrapper);add("h2","Private expansion drafts",null,drafts);
 add("p","Two example planning proposals are provided below as starting points. They are not submitted requests or actual operator records.","od-muted",drafts);
 for(const example of EXAMPLE_PROPOSALS){
  const zone=DEMAND_ZONES.find(z=>z.id===example.zoneId),row=add("article",null,"od-draft-row od-example-draft",drafts),info=add("div",null,null,row);
  add("strong",zone.city+" · "+example.type,null,info);add("p",example.notes,"od-muted",info);add("small","ILLUSTRATIVE TEMPLATE, NOT SAVED","od-muted",info);
  button("Use as private draft",()=>{const existing=Array.isArray(ctx.state?.demandRequests)?ctx.state.demandRequests:[];if(existing.length>=100)return;const draft=createDemandDraft(example);if(draft){ctx.update({demandRequests:[draft,...existing]});ctx.rerender?.();}},row);
 }
 const saved=Array.isArray(ctx.state?.demandRequests)?ctx.state.demandRequests:[];
 if(!saved.length)add("p","No private proposals saved yet.","od-muted",drafts);
 for(const draft of saved){
  if(!draft||typeof draft.id!=="string")continue;
  const card=add("article",null,"od-draft-row",drafts);const info=add("div",null,null,card);add("strong",String(draft.city||"Draft")+" · "+String(draft.type||""),null,info);add("p",String(draft.notes||""),"od-muted",info);
  add("small","Private demo · Assumptions only","od-muted",info);
  button("Remove draft",()=>{ctx.update({demandRequests:saved.filter(d=>d?.id!==draft.id)});ctx.rerender?.();},card);
 }
 return ()=>{disposed=true;observer?.disconnect();map?.remove();map=null;};
}
