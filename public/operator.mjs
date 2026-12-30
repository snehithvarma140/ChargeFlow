// The operator role is a device-local demonstration, not authenticated operator access.
// Real directory records are read only. No owner data, real control, or private operator API is used.
import {companyIdentity,companyMatches} from "./operator-company.mjs";
const STATE_PREFIX="cf-operator-company-v2:";
export const operatorStateKey=company=>STATE_PREFIX+company.key;
export const OPERATOR_MODULES=Object.freeze([
 ["bookings","Bookings","▤","Animated points, slots, queue, amounts, subscriptions"],
 ["statistics","Monthly statistics","▥","Energy and revenue performance"],
 ["facilities","Facilities control & management","▧","Hotel, food and amenities"],
 ["demand","Demand & requests","◎","Expansion demand and requests"]
]);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const btn=(text,fn,cls="op-btn")=>{const b=el("button",text,cls);b.type="button";b.onclick=fn;return b;};
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n)||0);
const ALLOWED=["map","profile","features",...OPERATOR_MODULES.map(m=>m[0])];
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
function loadStyles(){
 for(const file of ["operator.css","operator-operations.css","operator-business.css","operator-demand.css","operator-service.css"]){
  const href=new URL(file,import.meta.url).href;
  if(![...document.querySelectorAll("link[rel=stylesheet]")].some(l=>l.href===href)){const link=el("link");link.rel="stylesheet";link.href=href;document.head.append(link);}
 }
}
function kpi(label,value,desc,icon){const c=el("article",null,"op-kpi");c.append(el("div",label,"op-muted"),el("span",icon,"op-kpi-icon"),el("strong",value),el("small",desc));return c;}
function stationCard(s,onFocus){const c=el("article",null,"op-directory-card");c.append(el("small",s.operator,"op-pill"),el("strong",s.name),el("p",s.address||s.district||"Public directory record","op-muted"),el("span",(s.connectors||[]).map(v=>v.type+(v.power?" · "+v.power:"")).join(" / ")||"Connector details not published","op-muted"),el("small","Live status unknown","op-unknown"));const row=el("div",null,"op-actions");row.append(btn("Locate on map",onFocus));if(/^https:\/\//.test(s.sourceUrl||"")){const a=el("a","Source ↗","op-source");a.href=s.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}c.append(row);return c;}
export function openOperatorWorkspace(root,{read,save,companyName,exit}){
 const company=companyIdentity(companyName);if(!company)throw Error("Company required");
 const STATE_KEY=operatorStateKey(company);
 loadStyles();
 let active=true,section="map",generation=0,cleanup=null,allStations=[],directory=null,fetching=true,loadError="",query="",selectedStation=null;
 let state=normalizeOperatorState(read(STATE_KEY,null)),provider=company.name;const controller=new AbortController();
 root.dataset.appearance=state.appearance==="light"?"light":"dark";
 const side=el("aside",null,"op-sidebar"),brand=el("div",null,"op-brand");brand.append(el("i","ϟ"),el("strong","EVFlow"),el("span","OPERATOR"));side.append(brand,el("p","NETWORK WORKSPACE","op-side-label"));
 const nav=el("nav",null,"op-nav");nav.setAttribute("aria-label","Operator modules");
 const navItem=(id,title,icon,index)=>{const b=btn("",()=>navigate(id),"op-nav-button");b.dataset.section=id;b.append(el("span",icon,"op-nav-icon"),el("span",title,"op-nav-title"));if(index)b.append(el("small",String(index).padStart(2,"0"),"op-nav-no"));nav.append(b);return b;};
 navItem("profile","Operator profile","◉");navItem("features","Features","▦");navItem("map","Network map","⌖");OPERATOR_MODULES.forEach((m,i)=>navItem(m[0],m[1],m[2],i+1));side.append(nav);
 const bottom=el("div",null,"op-sidebar-bottom");bottom.append(el("small","DEMO ACCESS"),el("p","No company account is connected."),btn("Sign out",signOut,"op-btn op-exit"));side.append(bottom);
 const main=el("div",null,"op-main"),header=el("header",null,"op-topbar"),headerLeft=el("div",null,"op-top-left"),headerTitle=el("strong","Network map"),companyBadge=el("span",provider,"op-company-badge");
 headerLeft.append(headerTitle,companyBadge,el("span","● DEMO MODE","op-demo-badge"));
 const themeField=el("label",null,"op-theme-control");themeField.append(el("span","Appearance"));
 const themeSelect=el("select");themeSelect.setAttribute("aria-label","Operator appearance");for(const [value,label]of [["dark","Dark"],["light","Bright"]]){const opt=el("option",label);opt.value=value;themeSelect.append(opt);}themeSelect.value=root.dataset.appearance;themeField.append(themeSelect);headerLeft.append(themeField);
 header.append(headerLeft);const body=el("div",null,"op-body");main.append(header,body);root.replaceChildren(side,main);
 function persist(next){if(save(STATE_KEY,next)===false)return false;state=next;return true;}
 themeSelect.onchange=()=>{const appearance=themeSelect.value==="light"?"light":"dark";root.dataset.appearance=appearance;persist({...state,appearance});};
 function signOut(){if(!window.confirm("Sign out of this company demo? Its local demo records will be cleared."))return;save(STATE_KEY,null);exit();}
 function update(patch){if(!active||!patch||typeof patch!=="object")return false;if(!persist({...state,...patch})){alert("Local storage is unavailable. Your change was not saved.");return false;}render();return true;}
 function ctx(){const scoped=directoryFilter(allStations,company);return {stations:scoped,allStations:scoped.slice(),provider,state,update,saveState:next=>update(next),rerender:render,navigate,money,el,signOut};}
 function renderFeatures(){
  const heading=el("div",null,"op-page-heading");heading.append(el("p","OPERATOR FEATURES","op-eyebrow"),el("h1","Manage your charging network."),el("p","Your company's EVFlow tools, in one place.","op-muted"));body.append(heading);
  const grid=el("div",null,"op-feature-grid");for(const [id,title,icon,desc]of OPERATOR_MODULES){const b=btn("",()=>navigate(id),"op-feature-card");b.append(el("span",icon,"op-feature-icon"),el("strong",title),el("small",desc),el("span","↗","op-feature-arrow"));grid.append(b);}body.append(grid);
  const mapCard=el("section",null,"op-feature-intro");mapCard.append(el("div","CHARGE. CARE. CONNECT.","op-eyebrow"),el("h2","One map. Your own company."),el("p","Return to your network map to explore public listings, or use the demo modules to manage bookings, plans and facilities. Real live operations require a verified integration.","op-muted"),btn("Back to network map",()=>navigate("map"),"op-btn"));body.append(mapCard);
 }
 function navigate(id){if(!ALLOWED.includes(id)||!active)return;section=id;body.scrollTop=0;render();}
 function renderMap(){
  const own=directoryFilter(allStations,company),totalConnectors=own.reduce((n,s)=>n+(s.connectors||[]).reduce((a,c)=>a+(Number(c.count)||1),0),0);
  const hero=el("div",null,"op-page-heading");hero.append(el("div",null,"op-eyebrow"),el("h1",provider+" charging network"),el("p","Only this company’s public station records appear here. Shading shows listed-location concentration, not live utilisation or demand.","op-muted"));hero.firstChild.textContent="01 / NETWORK OVERVIEW";body.append(hero);
  const metrics=el("div",null,"op-kpis");metrics.append(kpi("Directory locations",fetching?"…":own.length,"Published records, not live sites","⌖"),kpi("Coverage districts",fetching?"…":new Set(own.map(s=>s.district||s.city).filter(Boolean)).size,"Company directory districts / cities","▦"),kpi("Listed connector entries",fetching?"…":totalConnectors,"Published equipment counts / references","ϟ"),kpi("Connected telemetry","Not connected","Real availability unknown","◷"));body.append(metrics);
  const panel=el("section",null,"op-panel op-map-panel"),top=el("div",null,"op-panel-head");const title=el("div");title.append(el("h2","Network coverage map"),el("p",provider+" · Andhra Pradesh directory only","op-muted"));
  const controls=el("div",null,"op-actions");const search=el("input");search.type="search";search.placeholder="Search own station or city";search.value=query;search.setAttribute("aria-label","Search operator station directory");controls.append(search);top.append(title,controls);panel.append(top);
  const split=el("div",null,"op-map-split"),mapWrap=el("div",null,"op-map-wrap"),mapHost=el("div",null,"op-network-map");mapHost.setAttribute("aria-label","Map of Andhra Pradesh published EV station locations");mapWrap.append(mapHost);
  const legend=el("div",null,"op-map-legend");for(const [color,word]of [["#42e79a","Your company’s listed stations"],["#9dfed1","Directory concentration shade"]]){const row=el("span");const sw=el("i");sw.style.background=color;row.append(sw,el("span",word));legend.append(row);}mapWrap.append(legend);
  const listing=el("aside",null,"op-station-list");split.append(mapWrap,listing);panel.append(split);body.append(panel);
  const source=el("p","BEE directory data as of "+(directory?.dataAsOf||"2025-10-26")+"; additional public operator listings. No station, provider partnership, availability, pricing or status is verified live.","op-source-note");if(directory?.sourceUrl){const link=el("a","View BEE source ↗");link.href=directory.sourceUrl;link.target="_blank";link.rel="noopener noreferrer";source.append(" ",link);}body.append(source);
  if(fetching){listing.append(el("p","Loading published directory…","op-muted"));}else if(loadError){listing.append(el("p",loadError,"op-muted"),btn("Retry directory",fetchDirectory));}
  let map=null,shade=null,markers=null;
  function focusStation(s){selectedStation=s.id;if(map){map.setView([s.lat,s.lon],13);const marker=markers.getLayers().find(m=>m.stationId===s.id);marker?.openTooltip();}drawList();}
  function drawList(){
   listing.replaceChildren();const selected=directoryFilter(allStations,company,query);listing.append(el("h3",selected.length+" matching directory records"),el("p","Choose a station to inspect its published location and connector references.","op-muted"));
   const first=selectedStation&&selected.find(s=>s.id===selectedStation);const ordered=first?[first,...selected.filter(s=>s.id!==first.id)]:selected;
   for(const s of ordered.slice(0,12))listing.append(stationCard(s,()=>focusStation(s)));
   if(!selected.length)listing.append(el("p",fetching?"Loading directory…":"No matching company station. Try another search; a new company may have no public listings yet.","op-muted"));
   if(selected.length>12)listing.append(el("small","Showing first 12 · search to narrow the list.","op-muted"));
   if(loadError)listing.append(btn("Retry",fetchDirectory));
  }
  function draw(){
   const selected=directoryFilter(allStations,company,query);drawList();
   if(!map)return;
   shade.clearLayers();markers.clearLayers();
   for(const d of densityCells(selected)){const opacity=Math.min(.27,.06+d.count*.014);window.L.circle([d.lat,d.lon],{radius:d.radius,stroke:false,fillColor:"#47df9b",fillOpacity:opacity,interactive:false}).addTo(shade);}
   for(const s of selected){
    const marker=window.L.circleMarker([s.lat,s.lon],{radius:5,color:"#bcffdd",weight:1.2,fillColor:"#24ce82",fillOpacity:.95}).addTo(markers);
    marker.stationId=s.id;marker.bindTooltip(el("span",s.name),{direction:"top"});marker.on("click",()=>{selectedStation=s.id;drawList();});
   }

  }
  search.oninput=()=>{query=search.value;selectedStation=null;draw();};
  if(window.L){
   map=window.L.map(mapHost,{preferCanvas:true,zoomControl:true,minZoom:4,maxZoom:19,fadeAnimation:false}).setView([15.9,80.2],7);
   window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
   shade=window.L.layerGroup().addTo(map);markers=window.L.layerGroup().addTo(map);draw();
   if(own.length===1)map.setView([own[0].lat,own[0].lon],12);else if(own.length>1)map.fitBounds(own.map(s=>[s.lat,s.lon]),{padding:[45,45],maxZoom:12});
   cleanup=()=>map.remove();
   requestAnimationFrame(()=>map?.invalidateSize());
  }else {mapHost.append(el("p","Map unavailable. The directory list still works.","op-map-fallback"));drawList();}
 }
 async function render(){
  if(!active)return;
  const token=++generation;try{cleanup?.();}catch{}cleanup=null;
  for(const n of nav.children)n.setAttribute("aria-current",n.dataset.section===section?"page":"false");
  headerTitle.textContent=section==="map"?"Network map":section==="profile"?"Operator profile":section==="features"?"Features":OPERATOR_MODULES.find(m=>m[0]===section)?.[1]||"Operator";
  body.replaceChildren();
  if(section==="map"){renderMap();return;}
  if(section==="features"){renderFeatures();return;}
  const m=OPERATOR_MODULES.find(v=>v[0]===section);
  const heading=el("div",null,"op-page-heading");heading.append(el("p",section==="profile"?"OPERATOR ACCOUNT · DEMO":"MODULE "+String(OPERATOR_MODULES.indexOf(m)+1).padStart(2,"0")+" / 04","op-eyebrow"),el("h1",m?.[1]||"Operator profile"),el("p",m?.[3]||"Manage your demonstration workspace. No verified company account.","op-muted"));body.append(heading);
  const host=el("div",null,"op-module-host");host.append(el("p","Loading module…","op-muted"));body.append(host);
  try{
   let mod,renderer;
   if(["bookings","statistics"].includes(section)){mod=await import("./operator-operations.mjs");renderer=mod.renderOperatorOperations;}
   else if(section==="facilities"){mod=await import("./operator-business.mjs");renderer=mod.renderOperatorBusiness;}
   else if(section==="demand"){mod=await import("./operator-demand.mjs");renderer=mod.renderOperatorDemand;}
   else{mod=await import("./operator-service.mjs");renderer=mod.renderOperatorService;}
   if(!active||token!==generation)return;host.replaceChildren();const dispose=renderer(host,ctx(),section);if(typeof dispose==="function")cleanup=dispose;
  }catch(err){if(token===generation){host.replaceChildren(el("p","This module was unable to load. Try again.","op-muted"),btn("Retry module",render));console.warn("Operator demo module:",err.message);}}
 }
 async function fetchDirectory(){
  fetching=true;loadError="";render();
  try{const resp=await fetch("/api/operator-directory?"+new URLSearchParams({company:company.name}),{signal:controller.signal});if(!resp.ok)throw Error("Directory unavailable");const data=await resp.json();if(!Array.isArray(data.stations))throw Error("Invalid directory");if(!active)return;directory=data;allStations=data.stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&companyMatches(s,company));provider=data.company||company.name;companyBadge.textContent=provider;}
  catch(err){if(!active)return;loadError="The public station directory could not load. Your demo modules remain available.";allStations=[];}
  finally{if(active){fetching=false;render();}}
 }
 fetchDirectory();
 return ()=>{active=false;generation++;controller.abort();try{cleanup?.();}catch{}cleanup=null;};
}
