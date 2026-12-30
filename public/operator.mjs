// The operator role is a device-local demonstration, not authenticated operator access.
// Real directory records are read only. No owner data, real control, or private operator API is used.
const STATE_KEY="cf-operator-demo-workspace-v1";
export const OPERATOR_MODULES=Object.freeze([
 ["points","Visual representation of points","▦","Charger and bay view"],
 ["bookings","Amounts & bookings","▤","Revenue, queues and tariffs"],
 ["offers","Offers","◇","Promotions and discounts"],
 ["statistics","Monthly statistics","▥","Energy and revenue trends"],
 ["subscriptions","Subscription plans","◈","Charging allowances"],
 ["facilities","Facilities control & management","▧","Hotel, food and amenities"],
 ["demand","Demand & requests","◎","Expansion demand"],
 ["service","Service management","✚","Appointments and services"]
]);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const btn=(text,fn,cls="op-btn")=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n)||0);
const ALLOWED=["map",...OPERATOR_MODULES.map(m=>m[0]),"profile"];
export function directoryFilter(stations,provider="All providers",query=""){
 const term=String(query).trim().toLowerCase();
 return stations.filter(s=>(provider==="All providers"||s.operator===provider)&&(!term||[s.name,s.operator,s.address,s.district,s.city,...(s.connectors||[]).map(c=>c.type)].some(v=>String(v||"").toLowerCase().includes(term))));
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
 return value&&typeof value==="object"&&!Array.isArray(value)&&value.providers&&typeof value.providers==="object"&&!Array.isArray(value.providers)?{providers:{...value.providers},provider:typeof value.provider==="string"?value.provider:"All providers"}:{providers:{},provider:"All providers"};
}
function loadStyles(){
 for(const file of ["operator.css","operator-operations.css","operator-business.css","operator-demand.css","operator-service.css"]){
  const href=new URL(file,import.meta.url).href;
  if(![...document.querySelectorAll("link[rel=stylesheet]")].some(l=>l.href===href)){const link=el("link");link.rel="stylesheet";link.href=href;document.head.append(link);}
 }
}
function kpi(label,value,desc,icon){const c=el("article",null,"op-kpi");c.append(el("div",label,"op-muted"),el("span",icon,"op-kpi-icon"),el("strong",value),el("small",desc));return c;}
function stationCard(s,onFocus){const c=el("article",null,"op-directory-card");c.append(el("small",s.operator,"op-pill"),el("strong",s.name),el("p",s.address||s.district||"Public directory record","op-muted"),el("span",(s.connectors||[]).map(v=>v.type+(v.power?" · "+v.power:"")).join(" / ")||"Connector details not published","op-muted"),el("small","Live status unknown","op-unknown"));const row=el("div",null,"op-actions");row.append(btn("Locate on map",onFocus));if(/^https:\/\//.test(s.sourceUrl||"")){const a=el("a","Source ↗","op-source");a.href=s.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}c.append(row);return c;}
export function openOperatorWorkspace(root,{read,save,exit}){
 loadStyles();
 let active=true,section="map",generation=0,cleanup=null,allStations=[],directory=null,fetching=true,loadError="",query="",networkOnly=false,selectedStation=null;
 let state=normalizeOperatorState(read(STATE_KEY,null)),provider="All providers";const controller=new AbortController();
 const side=el("aside",null,"op-sidebar"),brand=el("div",null,"op-brand");brand.append(el("i","ϟ"),el("strong","EVFlow"),el("span","OPERATOR"));side.append(brand,el("p","NETWORK WORKSPACE","op-side-label"));
 const nav=el("nav",null,"op-nav");nav.setAttribute("aria-label","Operator modules");
 const navItem=(id,title,icon,index)=>{const b=btn("",()=>navigate(id),"op-nav-button");b.dataset.section=id;b.append(el("span",icon,"op-nav-icon"),el("span",title,"op-nav-title"));if(index)b.append(el("small",String(index).padStart(2,"0"),"op-nav-no"));nav.append(b);return b;};
 navItem("map","Network map","⌖");OPERATOR_MODULES.forEach((m,i)=>navItem(m[0],m[1],m[2],i+1));navItem("profile","Operator profile","◉");side.append(nav);
 const bottom=el("div",null,"op-sidebar-bottom");bottom.append(el("small","DEMO ACCESS"),el("p","No company account is connected."),btn("Sign out",signOut,"op-btn op-exit"));side.append(bottom);
 const main=el("div",null,"op-main"),header=el("header",null,"op-topbar"),headerLeft=el("div",null,"op-top-left"),headerTitle=el("strong","Network map"),providerSel=el("select");providerSel.setAttribute("aria-label","Select station provider");
 const allOpt=el("option","All Andhra Pradesh providers");allOpt.value="All providers";providerSel.append(allOpt);
 headerLeft.append(headerTitle,providerSel,el("span","● DEMO MODE","op-demo-badge"));
 const shortcuts=el("div",null,"op-shortcuts");shortcuts.append(btn("Map",()=>navigate("map"),"op-btn"),btn("Dashboard",()=>navigate("points"),"op-btn"),btn("Service",()=>navigate("service"),"op-btn"),btn("Profile",()=>navigate("profile"),"op-btn op-profile-btn"));
 header.append(headerLeft,shortcuts);const body=el("div",null,"op-body");main.append(header,body);root.replaceChildren(side,main);
 function persist(next){if(save(STATE_KEY,next)===false)return false;state=next;return true;}
 function signOut(){if(!window.confirm("Sign out of the operator demo? Local demo records for this workspace will be cleared."))return;save(STATE_KEY,null);exit();}
 function update(patch){if(!active||!patch||typeof patch!=="object")return false;const prior=state.providers[provider]||{};if(!persist({...state,provider,providers:{...state.providers,[provider]:{...prior,...patch}}})){alert("Local storage is unavailable. Your change was not saved.");return false;}render();return true;}
 function ctx(){return {stations:directoryFilter(allStations,provider),allStations:allStations.slice(),provider,state:state.providers[provider]||{},update,saveState:next=>update(next),rerender:render,navigate,money,el,signOut};}
 function resetProvider(){const providers=[...new Set(allStations.map(s=>s.operator).filter(Boolean))].sort((a,b)=>a.localeCompare(b));providerSel.replaceChildren(allOpt);for(const name of providers){const o=el("option",name+" ("+allStations.filter(s=>s.operator===name).length+")");o.value=name;providerSel.append(o);}provider=providers.includes(state.provider)?state.provider:"All providers";providerSel.value=provider;}
 providerSel.onchange=()=>{provider=providerSel.value;query="";selectedStation=null;persist({...state,provider});render();};
 function navigate(id){if(!ALLOWED.includes(id)||!active)return;section=id;body.scrollTop=0;render();}
 function renderMap(){
  const own=directoryFilter(allStations,provider),totalConnectors=own.reduce((n,s)=>n+(s.connectors||[]).reduce((a,c)=>a+(Number(c.count)||1),0),0);
  const hero=el("div",null,"op-page-heading");hero.append(el("div",null,"op-eyebrow"),el("h1","Andhra Pradesh charging network"),el("p","Explore the actual public station directory by operator brand. Shading shows listed-location concentration, not live utilisation or demand.","op-muted"));hero.firstChild.textContent="01 / NETWORK OVERVIEW";body.append(hero);
  const metrics=el("div",null,"op-kpis");metrics.append(kpi("Directory locations",fetching?"…":own.length,"Published records, not live sites","⌖"),kpi("Provider brands",fetching?"…":new Set(own.map(s=>s.operator)).size,"Selected directory","▦"),kpi("Listed connector entries",fetching?"…":totalConnectors,"Published equipment counts / references","ϟ"),kpi("Connected telemetry","Not connected","Real availability unknown","◷"));body.append(metrics);
  const panel=el("section",null,"op-panel op-map-panel"),top=el("div",null,"op-panel-head");const title=el("div");title.append(el("h2","Network coverage map"),el("p",provider==="All providers"?"All AP charging networks":"Highlighting "+provider+" · other brands shown in muted blue","op-muted"));
  const controls=el("div",null,"op-actions");const search=el("input");search.type="search";search.placeholder="Search station, city or brand";search.value=query;search.setAttribute("aria-label","Search operator station directory");const toggle=btn(networkOnly?"Show other brands":"Selected brand only",()=>{networkOnly=!networkOnly;toggle.textContent=networkOnly?"Show other brands":"Selected brand only";draw();},"op-btn");toggle.disabled=provider==="All providers";
  controls.append(search,toggle);top.append(title,controls);panel.append(top);
  const split=el("div",null,"op-map-split"),mapWrap=el("div",null,"op-map-wrap"),mapHost=el("div",null,"op-network-map");mapHost.setAttribute("aria-label","Map of Andhra Pradesh published EV station locations");mapWrap.append(mapHost);
  const legend=el("div",null,"op-map-legend");for(const [color,word]of [["#42e79a","Selected or all listed stations"],["#68829b","Other provider"],["#9dfed1","Directory concentration shade"]]){const row=el("span");const sw=el("i");sw.style.background=color;row.append(sw,el("span",word));legend.append(row);}mapWrap.append(legend);
  const listing=el("aside",null,"op-station-list");split.append(mapWrap,listing);panel.append(split);body.append(panel);
  const source=el("p","BEE directory data as of "+(directory?.dataAsOf||"2025-10-26")+"; additional public operator listings. No station, provider partnership, availability, pricing or status is verified live.","op-source-note");if(directory?.sourceUrl){const link=el("a","View BEE source ↗");link.href=directory.sourceUrl;link.target="_blank";link.rel="noopener noreferrer";source.append(" ",link);}body.append(source);
  if(fetching){listing.append(el("p","Loading published directory…","op-muted"));}else if(loadError){listing.append(el("p",loadError,"op-muted"),btn("Retry directory",fetchDirectory));}
  let map=null,shade=null,markers=null;
  function focusStation(s){selectedStation=s.id;if(map){map.setView([s.lat,s.lon],13);const marker=markers.getLayers().find(m=>m.stationId===s.id);marker?.openTooltip();}drawList();}
  function drawList(){
   listing.replaceChildren();const selected=directoryFilter(allStations,provider,query);listing.append(el("h3",selected.length+" matching directory records"),el("p","Choose a station to inspect its published location and connector references.","op-muted"));
   const first=selectedStation&&selected.find(s=>s.id===selectedStation);const ordered=first?[first,...selected.filter(s=>s.id!==first.id)]:selected;
   for(const s of ordered.slice(0,12))listing.append(stationCard(s,()=>focusStation(s)));
   if(!selected.length)listing.append(el("p",fetching?"Loading directory…":"No matching station. Try another brand or city.","op-muted"));
   if(selected.length>12)listing.append(el("small","Showing first 12 · search to narrow the list.","op-muted"));
   if(loadError)listing.append(btn("Retry",fetchDirectory));
  }
  function draw(){
   const selected=directoryFilter(allStations,provider,query);drawList();
   if(!map)return;
   shade.clearLayers();markers.clearLayers();
   const selIds=new Set(selected.map(s=>s.id));
   for(const d of densityCells(selected)){const opacity=Math.min(.27,.06+d.count*.014);window.L.circle([d.lat,d.lon],{radius:d.radius,stroke:false,fillColor:"#47df9b",fillOpacity:opacity,interactive:false}).addTo(shade);}
   const others=provider==="All providers"||networkOnly?[]:directoryFilter(allStations,"All providers",query).filter(s=>!selIds.has(s.id));
   for(const s of [...others,...selected]){
    const isSel=selIds.has(s.id);const marker=window.L.circleMarker([s.lat,s.lon],{radius:isSel?5:2.6,color:isSel?"#bcffdd":"#668299",weight:isSel?1.2:.8,fillColor:isSel?"#24ce82":"#627b90",fillOpacity:isSel?.95:.4}).addTo(markers);
    marker.stationId=s.id;marker.bindTooltip(el("span",s.operator+" · "+s.name),{direction:"top"});marker.on("click",()=>{if(isSel){selectedStation=s.id;drawList();}else{selectedStation=s.id;providerSel.value=s.operator;providerSel.onchange();}});
   }
  }
  search.oninput=()=>{query=search.value;selectedStation=null;draw();};
  if(window.L){
   map=window.L.map(mapHost,{preferCanvas:true,zoomControl:true,minZoom:4,maxZoom:19,fadeAnimation:false}).setView([15.9,80.2],7);
   window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
   shade=window.L.layerGroup().addTo(map);markers=window.L.layerGroup().addTo(map);map.on("tileerror",()=>{});draw();
   cleanup=()=>map.remove();
   requestAnimationFrame(()=>map?.invalidateSize());
  }else {mapHost.append(el("p","Map unavailable. The directory list still works.","op-map-fallback"));drawList();}
 }
 async function render(){
  if(!active)return;
  const token=++generation;try{cleanup?.();}catch{}cleanup=null;
  for(const n of nav.children)n.setAttribute("aria-current",n.dataset.section===section?"page":"false");
  headerTitle.textContent=section==="map"?"Network map":section==="profile"?"Operator profile":OPERATOR_MODULES.find(m=>m[0]===section)?.[1]||"Operator";
  body.replaceChildren();
  if(section==="map"){renderMap();return;}
  const m=OPERATOR_MODULES.find(v=>v[0]===section);
  const heading=el("div",null,"op-page-heading");heading.append(el("p",section==="profile"?"OPERATOR ACCOUNT · DEMO":"MODULE "+String(OPERATOR_MODULES.indexOf(m)+1).padStart(2,"0")+" / 08","op-eyebrow"),el("h1",m?.[1]||"Operator profile"),el("p",m?.[3]||"Manage your demonstration workspace. No verified company account.","op-muted"));body.append(heading);
  const host=el("div",null,"op-module-host");host.append(el("p","Loading module…","op-muted"));body.append(host);
  try{
   let mod,renderer;
   if(["points","bookings","statistics"].includes(section)){mod=await import("./operator-operations.mjs");renderer=mod.renderOperatorOperations;}
   else if(["offers","subscriptions","facilities"].includes(section)){mod=await import("./operator-business.mjs");renderer=mod.renderOperatorBusiness;}
   else if(section==="demand"){mod=await import("./operator-demand.mjs");renderer=mod.renderOperatorDemand;}
   else{mod=await import("./operator-service.mjs");renderer=mod.renderOperatorService;}
   if(!active||token!==generation)return;host.replaceChildren();const dispose=renderer(host,ctx(),section);if(typeof dispose==="function")cleanup=dispose;
  }catch(err){if(token===generation){host.replaceChildren(el("p","This module was unable to load. Try again.","op-muted"),btn("Retry module",render));console.warn("Operator demo module:",err.message);}}
 }
 async function fetchDirectory(){
  fetching=true;loadError="";render();
  try{const resp=await fetch("/api/operator-directory",{signal:controller.signal});if(!resp.ok)throw Error("Directory unavailable");const data=await resp.json();if(!Array.isArray(data.stations))throw Error("Invalid directory");if(!active)return;directory=data;allStations=data.stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&typeof s.operator==="string");resetProvider();}
  catch(err){if(!active)return;loadError="The public station directory could not load. Your demo modules remain available.";allStations=[];}
  finally{if(active){fetching=false;render();}}
 }
 fetchDirectory();
 return ()=>{active=false;generation++;controller.abort();try{cleanup?.();}catch{}cleanup=null;};
}
