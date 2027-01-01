// The operator role is a device-local demonstration, not authenticated operator access.
// Real directory records are read only. No owner data, real control, or private operator API is used.
import {companyIdentity,companyMatches} from "./operator-company.mjs";
import {loadClientModule} from "./module-loader.mjs";
import {bookingRows,stationPointSnapshot,summarizeOperatorBookings} from "./operator-operations.mjs";
import {DEMAND_ZONES,HEAT_RINGS,heatRadius} from "./operator-demand.mjs";

const STATE_PREFIX="cf-operator-company-v2:";
export const operatorStateKey=company=>STATE_PREFIX+company.key;
export const OPERATOR_MODULES=Object.freeze([
 ["bookings","Bookings","▤","Charger bookings, load balancing, equipment health, battery swapping and subscriptions"],
 ["statistics","Monthly statistics","▥","Monthly energy consumption and usage trends"],
 ["facilities","Facilities control & management","▧","Hotel, food and amenities"],
 ["demand","Demand & requests","◎","Expansion demand and requests"]
]);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const btn=(text,fn,cls="op-btn")=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n)||0);
const ALLOWED=["map","profile",...OPERATOR_MODULES.map(m=>m[0])];
export function directoryFilter(stations,provider,query=""){
 const term=String(query).trim().toLowerCase();
 return stations.filter(s=>companyMatches(s,provider)&&(!term||[s.name,s.operator,s.address,s.district,s.city,...(s.connectors||[]).map(c=>c.type)].some(v=>String(v||"").toLowerCase().includes(term))));
}
export function densityCells(stations){
 const bins=new Map();
 for(const s of stations){
  if(!Number.isFinite(s.lat)||!Number.isFinite(s.lon))continue;
  const key=Math.floor(s.lat*4)+","+Math.floor(s.lon*4),b=bins.get(key)||{lat:0,lon:0,count:0};
  b.lat+=s.lat;b.lon+=s.lon;b.count++;bins.set(key,b);
 }
 return [...bins.values()].map(b=>({lat:b.lat/b.count,lon:b.lon/b.count,count:b.count,radius:Math.min(15000,2500+Math.sqrt(b.count)*1800)}));
}
export function normalizeOperatorState(value){
 return value&&typeof value==="object"&&!Array.isArray(value)?{...value}:{};
}
// Fictional, city-level training hubs for companies without directory listings.
// These points are never presented as operational stations and have no source links.
export function createOperatorDemoStations(company){
 const c=typeof company==="string"?companyIdentity(company):company;if(!c)return [];
 const refs=[["A","Rajahmundry",17.0005,81.804],["B","Vijayawada",16.5062,80.6480],["C","Visakhapatnam",17.6868,83.2185]];
 return refs.map(([id,city,lat,lon],i)=>({id:"demo-"+c.key+"-hub-"+id.toLowerCase(),name:"Demo hub "+id+" · "+city+" area",operator:c.name,city,district:"Illustrative area",lat,lon,demo:true,status:"unknown",address:"Fictional training location · city reference only",connectors:[{type:"CCS2",power:[60,120,90][i]+" kW",count:3},{type:"Type 2",power:"22 kW",count:2},{type:"LEV DC",power:"3.3 kW",count:1}]}));
}
function loadStyles(){
 for(const file of ["operator.css","operator-operations.css","operator-business.css","operator-demand.css","operator-service.css"]){
  const href=new URL(file,import.meta.url).href;
  if(![...document.querySelectorAll("link[rel=stylesheet]")].some(l=>l.href===href)){const link=el("link");link.rel="stylesheet";link.href=href;document.head.append(link);}
 }
}
function kpi(label,value,desc,icon){const c=el("article",null,"op-kpi");c.append(el("div",label,"op-muted"),el("span",icon,"op-kpi-icon"),el("strong",value),el("small",desc));return c;}
export function operatorHomeMetrics(stations,operations={},now=Date.now()){
 const rows=bookingRows(stations,operations,now),today=new Date(now).toISOString().slice(0,10);
 const totals=summarizeOperatorBookings(rows.filter(row=>row.date===today));
 const bays=stations.flatMap(station=>stationPointSnapshot(station,rows));
 const online=bays.filter(b=>b.status!=="offline").length,occupied=bays.filter(b=>b.status==="charging"||b.status==="reserved").length;
 return {total:bays.length,online,revenue:totals.total,queue:totals.queue,wait:totals.queue?Math.round(Math.min(24,4+totals.queue*.6)*10)/10:0,utilization:online?Math.round(1000*occupied/online)/10:0,grid:online?Math.min(95,Math.round(28+44*occupied/online)):0};
}
const HOME_SETTINGS={dynamicPricing:true,fastChargeBoost:true,gridLoadBalancing:true,maintenanceAlerts:false,discount:25};
export function operatorHomeSettings(value){const raw=value&&typeof value==="object"?value:{};return {...HOME_SETTINGS,...Object.fromEntries(Object.keys(HOME_SETTINGS).filter(k=>k!=="discount"&&typeof raw[k]==="boolean").map(k=>[k,raw[k]])),discount:Number.isFinite(raw.discount)?Math.max(10,Math.min(50,raw.discount)):25};}
// What-if estimates operate on a copy, never reschedule bookings, alter issued
// invoices, or send commands to chargers. Assumptions are stated at the controls.
export function operatorScenarioMetrics(base,value){
 const s=operatorHomeSettings(value),round1=n=>Math.round(n*10)/10;
 const revenue=Math.round(base.revenue*(s.dynamicPricing?1.08*(1-s.discount/100*.25):1));
 const wait=round1(base.wait*(s.fastChargeBoost ? .8 : 1));
 const grid=Math.min(100,Math.max(0,Math.round(base.grid*(s.fastChargeBoost?1.1:1)*(s.gridLoadBalancing ? .85 : 1))));
 return {...base,revenue,wait,grid,maintenance:s.maintenanceAlerts?base.total-base.online:0};
}
function stationMatchesQuery(station,query){
 const term=String(query).trim().toLowerCase();
 return !term||[station.name,station.city,station.address,station.district,...(station.connectors||[]).map(c=>c.type)].some(v=>String(v||"").toLowerCase().includes(term));
}
function trendGraphic(value,kind){const n=el("div",null,"op-home-chart op-home-chart-"+kind);n.setAttribute("aria-hidden","true");if(kind==="gauge"){n.style.background=`conic-gradient(from 270deg,#37c5a0 0deg,#447de3 ${Math.min(180,value*9)}deg,var(--op-home-track) 0deg 180deg,transparent 180deg)`;}else if(kind==="bar"){const fill=el("i");fill.style.width=value+"%";n.append(fill);}else{for(const i of [2,4,3,6,4,7,8,6,9]){const bar=el("i");bar.style.height=(i*10)+"%";n.append(bar);}}return n;}
function stationCard(s,onFocus){const c=el("article",null,"op-directory-card");c.append(el("small",s.operator,"op-pill"),el("strong",s.name),el("p",s.address||s.district||"Public directory record","op-muted"),el("span",(s.connectors||[]).map(v=>v.type+(v.power?" · "+v.power:"")).join(" / ")||"Connector details not published","op-muted"),el("small",s.demo?"Fictional demonstration hub · not an actual station":"Live status unknown","op-unknown"));const row=el("div",null,"op-actions");row.append(btn("Locate on map",onFocus));if(/^https:\/\//.test(s.sourceUrl||"")){const a=el("a","Source ↗","op-source");a.href=s.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}c.append(row);return c;}
export function openOperatorWorkspace(root,{read,save,companyName,exit}){
 const company=companyIdentity(companyName);if(!company)throw Error("Company required");
 const STATE_KEY=operatorStateKey(company);
 loadStyles();
 let active=true,section="map",generation=0,viewCleanup=null,mapCleanup=null,allStations=[],directory=null,fetching=true,loadError="",query="",selectedStation=null,kpiStationId="",kpiQuery="",refreshMapMetrics=null;
 const demoStations=createOperatorDemoStations(company);
 const navSession=Date.now()+"-"+Math.random().toString(36).slice(2),historyApi=window.history,scrollByDepth=new Map();let navDepth=0,restoreScroll=0;
 function navEntry(id,depth){return {session:navSession,company:company.key,section:id,depth};}
 function writeNav(id,depth,replace=false){try{const next={...historyApi.state,evflowOperator:navEntry(id,depth)};if(replace)historyApi.replaceState(next,"");else historyApi.pushState(next,"");return true;}catch{return false;}}
 function rememberScroll(){scrollByDepth.set(navDepth,section==="map"?mapBody.scrollTop:overlay.scrollTop);}
 function moveBack(toMap=false){if(historyApi&&navDepth>0&&historyApi.state?.evflowOperator?.session===navSession){if(toMap)historyApi.go(-navDepth);else historyApi.back();return;}if(!toMap&&section!=="profile"&&section!=="map")showScreen("profile",0);else closeProfile();}
 function onOperatorPop(event){if(!active)return;const item=event.state?.evflowOperator;if(item?.session!==navSession||item.company!==company.key||!ALLOWED.includes(item.section))return;rememberScroll();navDepth=item.depth;showScreen(item.section,scrollByDepth.get(navDepth)||0);}

 let state=normalizeOperatorState(read(STATE_KEY,null)),provider=company.name;const controller=new AbortController();
 // The operator workspace is always bright, including older saved preferences.
 root.dataset.appearance="light";state={...state,appearance:"light"};
 const main=el("div",null,"op-main op-main-map"),header=el("header",null,"op-topbar"),headerLeft=el("div",null,"op-top-left"),brand=el("div",null,"op-brand op-map-brand");brand.append(el("i","ϟ"),el("strong","EVFlow"),el("span","OPERATOR"));
 const companyBadge=el("span",provider,"op-company-badge");headerLeft.append(brand,companyBadge);
 const headerRight=el("div",null,"op-header-icons");
 const featureButton=btn("☰",()=>openProfile(),"op-only-feature");featureButton.setAttribute("aria-label","Open operator profile and features");featureButton.setAttribute("aria-expanded","false");featureButton.setAttribute("aria-controls","op-overlay");featureButton.title="Profile and features";
 headerRight.append(featureButton);header.append(headerLeft,headerRight);
 const mapBody=el("div",null,"op-body op-map-body");main.append(header,mapBody);
 const overlay=el("section",null,"op-overlay");overlay.id="op-overlay";overlay.hidden=true;overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Operator profile and features");
 const overlayBar=el("div",null,"op-overlay-bar"),back=btn("← Map",()=>moveBack(false),"op-overlay-btn"),overlayTitle=el("strong","Operator profile");const close=btn("×",()=>moveBack(true),"op-overlay-btn");close.setAttribute("aria-label","Close operator features");overlayBar.append(back,overlayTitle,close);
 const overlayContent=el("div",null,"op-overlay-content");overlay.append(overlayBar,overlayContent);root.replaceChildren(main,overlay);writeNav("map",0,true);window.addEventListener?.("popstate",onOperatorPop);
 function persist(next){if(save(STATE_KEY,next)===false)return false;state=next;return true;}
 function signOut(){if(!window.confirm("Sign out of this company demo? Its local demo records will be cleared."))return;save(STATE_KEY,null);exit();}
 function update(patch){if(!active||!patch||typeof patch!=="object")return false;if(!persist({...state,...patch})){alert("Local storage is unavailable. Your change was not saved.");return false;}refreshMapMetrics?.();if(section!=="map")restoreScroll=overlay.scrollTop;render();return true;}
 function ctx(){const scoped=directoryFilter(allStations,company);return {stations:scoped,allStations:scoped.slice(),demoStations:demoStations.map(s=>({...s,operator:provider})),provider,state,update,saveState:next=>update(next),rerender:render,navigate,money,el,signOut};}
 function appendFeatureBlocks(body){
  const heading=el("div",null,"op-page-heading op-feature-heading");heading.id="operator-feature-blocks";heading.append(el("p","OPERATOR FEATURES","op-eyebrow"),el("h1","Manage your charging network."),el("p","Choose a feature for your company.","op-muted"));body.append(heading);
  const grid=el("div",null,"op-feature-grid");for(const [id,title,icon,desc]of OPERATOR_MODULES){const b=btn("",()=>navigate(id),"op-feature-card");b.append(el("span",icon,"op-feature-icon"),el("strong",title),el("small",desc),el("span","↗","op-feature-arrow"));grid.append(b);}body.append(grid);
 }
 function openProfile(){if(active)navigate("profile");}
 function showScreen(id,scroll=0){
  if(id==="map"){closeProfile();mapBody.scrollTop=scroll;return;}
  // All operator screens share the bright palette.
  root.dataset.appearance="light";
  if(overlay.hidden){const rect=featureButton.getBoundingClientRect?.();overlay.style.setProperty?.("--op-reveal-x",(rect?rect.left+rect.width/2:40)+"px");overlay.style.setProperty?.("--op-reveal-y",(rect?rect.top+rect.height/2:40)+"px");main.inert=true;overlay.hidden=false;overlay.classList.remove?.("opening");void overlay.offsetWidth;overlay.classList.add?.("opening");featureButton.setAttribute("aria-expanded","true");}
  section=id;restoreScroll=scroll;overlay.scrollTop=scroll;render();close.focus?.();
 }
 function closeProfile(){
  if(!active)return;generation++;try{viewCleanup?.();}catch{}viewCleanup=null;section="map";root.dataset.appearance="light";overlay.hidden=true;overlayContent.replaceChildren();main.inert=false;featureButton.setAttribute("aria-expanded","false");featureButton.focus?.();
 }
 function navigate(id){if(!active)return;if(id==="features"){if(section!=="profile"){navigate("profile");}document.getElementById?.("operator-feature-blocks")?.scrollIntoView?.({behavior:"smooth",block:"start"});return;}if(!ALLOWED.includes(id)||id===section)return;if(id==="map"){moveBack(true);return;}if(section==="map"&&id!=="profile")navigate("profile");rememberScroll();const next=navDepth+1;if(writeNav(id,next))navDepth=next;showScreen(id,0);}
 overlay.addEventListener?.("keydown",ev=>{if(ev.key==="Escape"){ev.preventDefault();moveBack(false);}else if(ev.key==="Tab"){const items=[...overlay.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],textarea:not([disabled])")].filter(n=>n.offsetWidth||n.offsetHeight);if(!items.length)return;if(ev.shiftKey&&document.activeElement===items[0]){ev.preventDefault();items.at(-1).focus();}else if(!ev.shiftKey&&document.activeElement===items.at(-1)){ev.preventDefault();items[0].focus();}}});
 function renderMap(){
  try{mapCleanup?.();}catch{}mapCleanup=null;const body=mapBody;body.replaceChildren();
  const own=directoryFilter(allStations,company),isExample=!fetching&&!own.length,mapStations=isExample?demoStations:own;
  const metrics=el("div",null,"op-kpis op-home-kpis"),homeHeader=el("div",null,"op-home-heading");
  const titleBlock=el("div");titleBlock.append(el("h1","Operator Network View · Demand & Dispatch"),el("p",provider+" · Company-only public station locations · Operational figures are simulated","op-muted"));
  const headerActions=el("div",null,"op-home-actions"),scope=el("div",null,"op-kpi-scope"),scopeLabel=el("strong","KPI station filter","op-overline"),stationSearch=el("input"),stationSelect=el("select"),scopeCount=el("small","","op-muted");
  stationSearch.type="search";stationSearch.placeholder="Find station or city";stationSearch.value=kpiQuery;stationSearch.setAttribute("aria-label","Search KPI station choices");
  stationSelect.setAttribute("aria-label","Filter KPI station scope");scopeCount.setAttribute("aria-live","polite");
  function drawStationChoices(){
   if(!fetching&&kpiStationId&&!mapStations.some(s=>s.id===kpiStationId))kpiStationId="";
   const matching=mapStations.filter(s=>stationMatchesQuery(s,kpiQuery));
   const current=mapStations.find(s=>s.id===kpiStationId);
   const allOption=el("option","All company stations");allOption.value="";
   stationSelect.replaceChildren(allOption);
   for(const s of current&&!matching.includes(current)?[current,...matching]:matching){const o=el("option",s.name+(s.city?" · "+s.city:""));o.value=s.id;stationSelect.append(o);}
   stationSelect.value=kpiStationId;
   scopeCount.textContent=fetching?"Loading station choices…":matching.length+" of "+mapStations.length+" choices"+(current&&!matching.includes(current)?" · selected station retained":"");
  }
  stationSearch.oninput=()=>{kpiQuery=stationSearch.value;drawStationChoices();};
  drawStationChoices();scope.append(scopeLabel,stationSearch,stationSelect,scopeCount);headerActions.append(scope,el("span","Today · Sample data","op-home-date"));
  let settings=operatorHomeSettings(state.homeSettings);
  const scopeName=()=>mapStations.find(s=>s.id===kpiStationId)?.name||"All company stations";
  const baseValues=()=>operatorHomeMetrics(mapStations.filter(s=>!kpiStationId||s.id===kpiStationId),state.operations);
  const metricValues=()=>operatorScenarioMetrics(baseValues(),settings);
  const exportButton=btn("Export sample report",()=>{const current=metricValues(),base=baseValues(),csv=["Metric,Sample value",`Active chargers,${current.online}/${current.total}`,`Completed revenue baseline INR,${base.revenue}`,`Projected revenue INR,${current.revenue}`,`Projected queue wait minutes,${current.wait}`,`Utilization %,${current.utilization}`,`Estimated grid load %,${current.grid}`].join("\n");const href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const a=el("a");a.href=href;a.download="EVFlow-operator-demo.csv";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);});headerActions.append(exportButton);
  const kpiScopeNote=el("p","","op-kpi-note");kpiScopeNote.setAttribute("aria-live","polite");
  homeHeader.append(titleBlock,headerActions);body.append(homeHeader,kpiScopeNote,metrics);
  function drawKpis(){const m=metricValues(),base=baseValues(),cards=[["Active chargers",fetching?"…":m.online+" / "+m.total,"Illustrative operational bays","trend",m.online],["Projected revenue",fetching?"…":money(m.revenue),"Sample baseline "+money(base.revenue),"trend",m.revenue],["Queue wait time",fetching?"…":m.wait.toFixed(1)+" mins",m.queue+" sample reservations · estimate","gauge",m.wait],["Utilization rate",fetching?"…":m.utilization.toFixed(1)+"%","Illustrative occupied bays","bar",m.utilization]];kpiScopeNote.textContent="Sample KPIs: "+scopeName()+" · Map directory search does not change this scope.";metrics.replaceChildren(...cards.map(([label,value,desc,kind,n])=>{const card=el("article",null,"op-kpi op-home-kpi");card.append(el("div",label,"op-muted"),el("strong",value),el("small",desc),trendGraphic(n,kind));return card;}));}
  drawKpis();
  if(isExample)body.append(el("p","No company locations found. Violet pins show fictional training hubs, not actual stations.","op-demo-network-note"));
  const searched=()=>mapStations.filter(s=>stationMatchesQuery(s,query));
  const grid=el("div",null,"op-home-grid"),panel=el("section",null,"op-panel op-map-panel op-home-map-card"),top=el("div",null,"op-panel-head"),title=el("div");title.append(el("h2","Charging demand heatmap"),el("p","Map directory search filters company pins and the list below only. Shaded demand is illustrative.","op-muted"));
  const controls=el("div",null,"op-actions"),search=el("input");search.type="search";search.placeholder="Filter map pins and directory";search.value=query;search.setAttribute("aria-label","Search operator station directory");controls.append(search);top.append(title,controls);panel.append(top);
  const mapWrap=el("div",null,"op-map-wrap"),mapHost=el("div",null,"op-network-map");mapHost.setAttribute("aria-label","Illustrative charging demand map and own company stations in Andhra Pradesh");mapHost.tabIndex=-1;
  // Set this before Leaflet runs, even if the lazy stylesheet is still loading.
  mapWrap.style.position="relative";mapHost.style.position="absolute";mapHost.style.inset="0";mapWrap.append(mapHost);
  const legend=el("div",null,"op-map-legend");for(const [color,word]of [["#1fc99a","High sample demand"],["#3c86f7","Moderate sample demand"],[isExample?"#bb87ff":"#42e79a",isExample?"Fictional demo hub":"Your company’s listed stations"],["#4b7cf3","Illustrative suggested site"]]){const row=el("span");const sw=el("i");sw.style.background=color;row.append(sw,el("span",word));legend.append(row);}mapWrap.append(legend);panel.append(mapWrap);
  const settingsPanel=el("section",null,"op-panel op-home-settings");settingsPanel.append(el("h2","Charger status & tariffs"),el("p","What-if simulation only. Changes stay on this device; no live charger control or actual tariff changes.","op-muted"));
  const saveSettings=patch=>{const next=operatorHomeSettings({...settings,...patch});if(!persist({...state,homeSettings:next})){window.alert?.("Your setting could not be saved locally.");return false;}settings=next;refreshMapMetrics?.();return true;};
  for(const [key,label] of [["dynamicPricing","Dynamic pricing"],["fastChargeBoost","Fast-charge boost"],["gridLoadBalancing","Grid load balancing"],["maintenanceAlerts","Maintenance mode alerts"]]){const wrap=el("label",null,"op-home-toggle");const check=el("input");check.type="checkbox";check.checked=settings[key];check.setAttribute("aria-label",label);check.onchange=()=>{if(!saveSettings({[key]:check.checked}))check.checked=settings[key];};const track=el("span",null,"op-home-switch");wrap.append(el("span",label),check,track);settingsPanel.append(wrap);}
  const discount=el("div",null,"op-home-discount"),discountVal=el("strong",settings.discount+"%"),discountLabel=el("label",null,"op-home-discount-label"),range=el("input");range.type="range";range.min="10";range.max="50";range.step="5";range.value=String(settings.discount);range.setAttribute("aria-label","Off-peak discount percent");range.oninput=()=>discountVal.textContent=range.value+"%";range.onchange=()=>{if(!saveSettings({discount:Number(range.value)})){range.value=String(settings.discount);discountVal.textContent=settings.discount+"%";}};discountLabel.append(el("span","Off-peak discount"),discountVal);const scale=el("div",null,"op-home-scale");scale.append(el("span","10%"),el("span","50%"));discount.append(discountLabel,range,scale,el("small","Assume 25% of charging occurs 10 PM–6 AM. Discount applies only with dynamic pricing.","op-muted"));settingsPanel.append(discount);
  const capacity=el("div",null,"op-home-capacity"),capacityTitle=el("div",null,"op-home-discount-label"),capacityValue=el("strong",""),capacityStatus=el("small","","op-muted"),meter=el("div",null,"op-home-capacity-meter");capacityTitle.append(el("span","Grid capacity"),capacityValue);capacity.append(capacityTitle,meter,capacityStatus);settingsPanel.append(capacity);
  const impact=el("div",null,"op-scenario-impact"),impactText=el("p"),maintenanceText=el("p");impact.setAttribute("aria-live","polite");impact.append(el("strong","Illustrative scenario impact"),impactText,maintenanceText,el("small","Model assumptions: dynamic pricing +8% before discount; fast charge −20% wait and +10% grid load; load balancing −15% grid load. Maintenance alerts only flag offline example bays. Invoices and bay status stay unchanged.","op-muted"));settingsPanel.append(impact);
  function drawCapacity(){const value=metricValues().grid;capacityValue.textContent=value+"%";capacityStatus.textContent="Estimated load · "+(value>80?"Elevated":"Stable");meter.replaceChildren(...Array.from({length:20},(_,i)=>el("i",null,i<Math.round(value/5)?"filled":"")));}
  function drawImpact(){const base=baseValues(),m=metricValues(),delta=n=>n>0?"+"+n:String(n);impactText.textContent="Revenue "+delta(m.revenue-base.revenue)+" ₹ · wait "+delta(Math.round((m.wait-base.wait)*10)/10)+" min · grid "+delta(m.grid-base.grid)+" pts";maintenanceText.textContent=settings.maintenanceAlerts?m.maintenance+" illustrative offline bays flagged for review.":"Maintenance notifications off.";}
  drawCapacity();drawImpact();refreshMapMetrics=()=>{drawKpis();drawCapacity();drawImpact();};
  grid.append(panel,settingsPanel);body.append(grid);
  const listing=el("section",null,"op-station-list op-home-station-list");body.append(listing);
  const source=el("p","BEE directory data as of "+(directory?.dataAsOf||"2025-10-26")+"; additional public operator listings. No station, provider partnership, availability, pricing or status is verified live. Shaded demand and suggested sites are simulated, not measured.","op-source-note");if(directory?.sourceUrl){const link=el("a","View BEE source ↗");link.href=directory.sourceUrl;link.target="_blank";link.rel="noopener noreferrer";source.append(" ",link);}body.append(source);
  if(fetching){listing.append(el("p","Loading published directory…","op-muted"));}else if(loadError){listing.append(el("p",loadError,"op-muted"),btn("Retry directory",fetchDirectory));}
  let map=null,shade=null,markers=null;
  function focusStation(s){selectedStation=s.id;drawList();panel.scrollIntoView?.({behavior:"smooth",block:"start"});mapHost.focus?.({preventScroll:true});if(map){map.invalidateSize?.();map.setView([s.lat,s.lon],13);const marker=markers.getLayers().find(m=>m.stationId===s.id);marker?.openTooltip();}}
  function drawList(){
   listing.replaceChildren();const selected=searched();listing.append(el("h3",selected.length+(isExample?" fictional example hubs":" matching directory records")),el("p","Choose a station to inspect its published location and connector references.","op-muted"));
   const first=selectedStation&&selected.find(s=>s.id===selectedStation);const ordered=first?[first,...selected.filter(s=>s.id!==first.id)]:selected;
   for(const s of ordered.slice(0,12))listing.append(stationCard(s,()=>focusStation(s)));
   if(!selected.length)listing.append(el("p",fetching?"Loading directory…":"No matching company station. Try another search; a new company may have no public listings yet.","op-muted"));
   if(selected.length>12)listing.append(el("small","Showing first 12 · search to narrow the list.","op-muted"));
   if(loadError)listing.append(btn("Retry",fetchDirectory));
  }
  function draw(){
   const selected=searched();drawList();
   if(!map)return;
   shade.clearLayers();markers.clearLayers();
   for(const z of DEMAND_ZONES){const color=z.votes>=85?"#1fc99a":"#3c86f7";for(const ring of HEAT_RINGS)window.L.circle([z.lat,z.lon],{radius:heatRadius(z)*ring.scale,stroke:false,fillColor:color,fillOpacity:ring.opacity,interactive:false}).addTo(shade);const pin=window.L.circleMarker([z.lat,z.lon],{radius:6,color:"#fff",weight:2,fillColor:color,fillOpacity:1}).addTo(shade);pin.bindTooltip(el("span","Sample suggested site · "+z.city+" / "+z.area),{direction:"top"});}
   for(const s of selected){
    const marker=window.L.circleMarker([s.lat,s.lon],{radius:isExample?7:5,color:isExample?"#eadcff":"#bcffdd",weight:1.2,fillColor:isExample?"#b67aff":"#24ce82",fillOpacity:.95}).addTo(markers);
    marker.stationId=s.id;marker.bindTooltip(el("span",(s.demo?"FICTIONAL · ":"")+s.name),{direction:"top"});marker.on("click",()=>{selectedStation=s.id;drawList();});
   }

  }
  search.oninput=()=>{query=search.value;selectedStation=null;draw();};
  stationSelect.onchange=()=>{kpiStationId=stationSelect.value;refreshMapMetrics?.();};
  if(window.L){
   // A cold mobile/PWA load can fetch the directory before operator.css is ready.
   // Wait for a measurable host, then keep Leaflet's tile grid in sync with the
   // actual card as the stylesheet, orientation or viewport dimensions change.
   let disposed=false,observer=null,lastWidth=0,lastHeight=0;
   function syncMapSize(){
    if(disposed)return;
    const width=mapHost.clientWidth,height=mapHost.clientHeight;
    if(!(width>0&&height>0))return;
    if(!map&&typeof window.getComputedStyle==="function"&&window.getComputedStyle(mapWrap).overflow!=="hidden")return;
    if(!map){
     map=window.L.map(mapHost,{preferCanvas:true,zoomControl:true,minZoom:4,maxZoom:19,fadeAnimation:false}).setView([15.9,80.2],7);
     window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
     shade=window.L.layerGroup().addTo(map);markers=window.L.layerGroup().addTo(map);draw();
     map.fitBounds(DEMAND_ZONES.map(z=>[z.lat,z.lon]).concat(mapStations.map(s=>[s.lat,s.lon])),{padding:[45,45],maxZoom:12});
     const chosen=searched().find(s=>s.id===selectedStation);if(chosen){map.setView([chosen.lat,chosen.lon],13);markers.getLayers().find(m=>m.stationId===chosen.id)?.openTooltip();}
    }else if(width!==lastWidth||height!==lastHeight){
     map.invalidateSize({pan:false,debounceMoveend:true});
    }
    lastWidth=width;lastHeight=height;
   }
   mapCleanup=()=>{disposed=true;observer?.disconnect();window.removeEventListener?.("resize",syncMapSize);map?.remove();map=null;};
   // ResizeObserver also detects the map acquiring dimensions when CSS loads.
   if(typeof ResizeObserver!=="undefined"){observer=new ResizeObserver(syncMapSize);observer.observe(mapHost);}
   window.addEventListener?.("resize",syncMapSize);
   drawList();requestAnimationFrame(syncMapSize);
  }else {mapHost.append(el("p","Map unavailable. The directory list still works.","op-map-fallback"));drawList();}
 }
 async function render(){
  if(!active)return;if(section==="map"){renderMap();return;}
  const token=++generation;try{viewCleanup?.();}catch{}viewCleanup=null;
  const body=overlayContent;body.replaceChildren();back.textContent=section==="profile"?"← Map":"← Back";overlayTitle.textContent=section==="profile"?"Profile & features":OPERATOR_MODULES.find(m=>m[0]===section)?.[1]||"Operator";
  const m=OPERATOR_MODULES.find(v=>v[0]===section);
  if(section!=="profile"){const heading=el("div",null,"op-page-heading");heading.append(el("p","MODULE "+String(OPERATOR_MODULES.indexOf(m)+1).padStart(2,"0")+" / 04","op-eyebrow"),el("h1",m[1]),el("p",m[3],"op-muted"));body.append(heading);}
  const host=el("div",null,"op-module-host");host.append(el("p","Loading module…","op-muted"));body.append(host);
  try{
   let mod,renderer;
   if(["bookings","statistics"].includes(section)){mod=await loadClientModule("operator-operations.mjs",{baseUrl:import.meta.url});renderer=mod.renderOperatorOperations;}
   else if(section==="facilities"){mod=await loadClientModule("operator-business.mjs",{baseUrl:import.meta.url});renderer=mod.renderOperatorBusiness;}
   else if(section==="demand"){mod=await loadClientModule("operator-demand.mjs",{baseUrl:import.meta.url});renderer=mod.renderOperatorDemand;}
   else{mod=await loadClientModule("operator-service.mjs",{baseUrl:import.meta.url});renderer=mod.renderOperatorService;}
   if(!active||token!==generation)return;host.replaceChildren();const dispose=renderer(host,ctx(),section);if(typeof dispose==="function")viewCleanup=dispose;
   if(section==="profile")appendFeatureBlocks(body);
   if(restoreScroll){overlay.scrollTop=restoreScroll;restoreScroll=0;}
  }catch(err){if(token===generation){host.replaceChildren(el("p","This module was unable to load. Try again.","op-muted"),btn("Retry module",render));console.warn("Operator demo module:",err.message);}}
 }
 async function fetchDirectory(){
  fetching=true;loadError="";renderMap();
  try{const resp=await fetch("/api/operator-directory?"+new URLSearchParams({company:company.name}),{signal:controller.signal});if(!resp.ok)throw Error("Directory unavailable");const data=await resp.json();if(!Array.isArray(data.stations))throw Error("Invalid directory");if(!active)return;directory=data;allStations=data.stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&companyMatches(s,company));provider=data.company||company.name;companyBadge.textContent=provider;}
  catch(err){if(!active)return;loadError="The public station directory could not load. Your demo modules remain available.";allStations=[];}
  finally{if(active){fetching=false;renderMap();if(section!=="map")render();}}
 }
 fetchDirectory();
 return ()=>{active=false;generation++;window.removeEventListener?.("popstate",onOperatorPop);controller.abort();try{viewCleanup?.();mapCleanup?.();}catch{}viewCleanup=null;mapCleanup=null;};
}
