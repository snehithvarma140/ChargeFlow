// The operator role is a device-local demonstration, not authenticated operator access.
// Real directory records are read only. No owner data, real control, or private operator API is used.
import {companyIdentity,companyMatches} from "./operator-company.mjs";
import {loadClientModule} from "./module-loader.mjs";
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
function stationCard(s,onFocus){const c=el("article",null,"op-directory-card");c.append(el("small",s.operator,"op-pill"),el("strong",s.name),el("p",s.address||s.district||"Public directory record","op-muted"),el("span",(s.connectors||[]).map(v=>v.type+(v.power?" · "+v.power:"")).join(" / ")||"Connector details not published","op-muted"),el("small",s.demo?"Fictional demonstration hub · not an actual station":"Live status unknown","op-unknown"));const row=el("div",null,"op-actions");row.append(btn("Locate on map",onFocus));if(/^https:\/\//.test(s.sourceUrl||"")){const a=el("a","Source ↗","op-source");a.href=s.sourceUrl;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}c.append(row);return c;}
export function openOperatorWorkspace(root,{read,save,companyName,exit}){
 const company=companyIdentity(companyName);if(!company)throw Error("Company required");
 const STATE_KEY=operatorStateKey(company);
 loadStyles();
 let active=true,section="map",generation=0,viewCleanup=null,mapCleanup=null,allStations=[],directory=null,fetching=true,loadError="",query="",selectedStation=null;
 const demoStations=createOperatorDemoStations(company);
 let state=normalizeOperatorState(read(STATE_KEY,null)),provider=company.name;const controller=new AbortController();
 root.dataset.appearance=state.appearance==="light"?"light":"dark";
 const main=el("div",null,"op-main op-main-map"),header=el("header",null,"op-topbar"),headerLeft=el("div",null,"op-top-left"),brand=el("div",null,"op-brand op-map-brand");brand.append(el("i","ϟ"),el("strong","EVFlow"),el("span","OPERATOR"));
 const companyBadge=el("span",provider,"op-company-badge");headerLeft.append(brand,companyBadge);
 const headerRight=el("div",null,"op-header-icons");
 const themeButton=btn("",()=>{const appearance=root.dataset.appearance==="light"?"dark":"light";root.dataset.appearance=appearance;persist({...state,appearance});refreshThemeIcon();},"op-only-feature op-theme-icon");
 function refreshThemeIcon(){const light=root.dataset.appearance==="light",label=light?"Switch to dark mode":"Switch to bright mode";themeButton.textContent=light?"☾":"☀";themeButton.setAttribute("aria-label",label);themeButton.title=label;}
 refreshThemeIcon();
 const featureButton=btn("☰",()=>openProfile(),"op-only-feature");featureButton.setAttribute("aria-label","Open operator profile and features");featureButton.setAttribute("aria-expanded","false");featureButton.setAttribute("aria-controls","op-overlay");featureButton.title="Profile and features";
 headerRight.append(themeButton,featureButton);header.append(headerLeft,headerRight);
 const mapBody=el("div",null,"op-body op-map-body");main.append(header,mapBody);
 const overlay=el("section",null,"op-overlay");overlay.id="op-overlay";overlay.hidden=true;overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","Operator profile and features");
 const overlayBar=el("div",null,"op-overlay-bar"),back=btn("← Map",()=>section==="profile"?closeProfile():navigate("profile"),"op-overlay-btn"),overlayTitle=el("strong","Operator profile");const close=btn("×",closeProfile,"op-overlay-btn");close.setAttribute("aria-label","Close operator features");overlayBar.append(back,overlayTitle,close);
 const overlayContent=el("div",null,"op-overlay-content");overlay.append(overlayBar,overlayContent);root.replaceChildren(main,overlay);
 function persist(next){if(save(STATE_KEY,next)===false)return false;state=next;return true;}
 function signOut(){if(!window.confirm("Sign out of this company demo? Its local demo records will be cleared."))return;save(STATE_KEY,null);exit();}
 function update(patch){if(!active||!patch||typeof patch!=="object")return false;if(!persist({...state,...patch})){alert("Local storage is unavailable. Your change was not saved.");return false;}render();return true;}
 function ctx(){const scoped=directoryFilter(allStations,company);return {stations:scoped,allStations:scoped.slice(),demoStations:demoStations.map(s=>({...s,operator:provider})),provider,state,update,saveState:next=>update(next),rerender:render,navigate,money,el,signOut};}
 function appendFeatureBlocks(body){
  const heading=el("div",null,"op-page-heading op-feature-heading");heading.id="operator-feature-blocks";heading.append(el("p","OPERATOR FEATURES","op-eyebrow"),el("h1","Manage your charging network."),el("p","Choose a feature for your company’s demo workspace.","op-muted"));body.append(heading);
  const grid=el("div",null,"op-feature-grid");for(const [id,title,icon,desc]of OPERATOR_MODULES){const b=btn("",()=>navigate(id),"op-feature-card");b.append(el("span",icon,"op-feature-icon"),el("strong",title),el("small",desc),el("span","↗","op-feature-arrow"));grid.append(b);}body.append(grid);
 }
 function openProfile(){
  if(!active)return;
  const rect=featureButton.getBoundingClientRect?.();overlay.style.setProperty?.("--op-reveal-x",(rect?rect.left+rect.width/2:40)+"px");overlay.style.setProperty?.("--op-reveal-y",(rect?rect.top+rect.height/2:40)+"px");
  section="profile";main.inert=true;overlay.hidden=false;overlay.classList.remove?.("opening");void overlay.offsetWidth;overlay.classList.add?.("opening");featureButton.setAttribute("aria-expanded","true");overlay.scrollTop=0;render();close.focus?.();
 }
 function closeProfile(){
  if(!active)return;generation++;try{viewCleanup?.();}catch{}viewCleanup=null;section="map";overlay.hidden=true;overlayContent.replaceChildren();main.inert=false;featureButton.setAttribute("aria-expanded","false");featureButton.focus?.();
 }
 function navigate(id){if(!active)return;if(id==="features"){if(section!=="profile"){navigate("profile");}document.getElementById?.("operator-feature-blocks")?.scrollIntoView?.({behavior:"smooth",block:"start"});return;}if(!ALLOWED.includes(id))return;if(id==="map"){closeProfile();return;}if(overlay.hidden){openProfile();if(id==="profile")return;}section=id;overlay.scrollTop=0;render();}
 overlay.addEventListener?.("keydown",ev=>{if(ev.key==="Escape"){ev.preventDefault();closeProfile();}else if(ev.key==="Tab"){const items=[...overlay.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],textarea:not([disabled])")].filter(n=>n.offsetWidth||n.offsetHeight);if(!items.length)return;if(ev.shiftKey&&document.activeElement===items[0]){ev.preventDefault();items.at(-1).focus();}else if(!ev.shiftKey&&document.activeElement===items.at(-1)){ev.preventDefault();items[0].focus();}}});
 function renderMap(){
  try{mapCleanup?.();}catch{}mapCleanup=null;const body=mapBody;body.replaceChildren();
  const own=directoryFilter(allStations,company),totalConnectors=own.reduce((n,s)=>n+(s.connectors||[]).reduce((a,c)=>a+(Number(c.count)||1),0),0);
  const hero=el("div",null,"op-page-heading");hero.append(el("div",null,"op-eyebrow"),el("h1",provider+" charging network"),el("p","Only this company’s public station records appear here. Shading shows listed-location concentration, not live utilisation or demand.","op-muted"));hero.firstChild.textContent="01 / NETWORK OVERVIEW";body.append(hero);
  const metrics=el("div",null,"op-kpis");
  const demoBayCount=demoStations.reduce((n,s)=>n+s.connectors.reduce((m,c)=>m+c.count,0),0);
  metrics.append(kpi("Public directory locations",fetching?"…":own.length,"Published records, not live sites","⌖"),kpi("Coverage districts",fetching?"…":new Set(own.map(s=>s.district||s.city).filter(Boolean)).size,"Company directory districts / cities","▦"),kpi("Listed connector entries",fetching?"…":totalConnectors,"Published equipment counts / references","ϟ"),kpi("Demo training bays",demoBayCount,"Fictional equipment · actual status unknown","◷"));body.append(metrics);
  const isExample=!fetching&&!own.length;
  if(isExample)body.append(el("p","DEMO NETWORK · No company locations found in the directory. Violet map pins are fictional city-level training hubs, not actual stations.","op-demo-network-note"));
  const mapStations=isExample?demoStations:own;
  const searched=()=>mapStations.filter(s=>!query||[s.name,s.city,s.address].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const panel=el("section",null,"op-panel op-map-panel"),top=el("div",null,"op-panel-head");const title=el("div");title.append(el("h2","Network coverage map"),el("p",isExample?"Fictional demonstration network · Andhra Pradesh":provider+" · Andhra Pradesh directory only","op-muted"));
  const controls=el("div",null,"op-actions");const search=el("input");search.type="search";search.placeholder="Search own station or city";search.value=query;search.setAttribute("aria-label","Search operator station directory");controls.append(search);top.append(title,controls);panel.append(top);
  const split=el("div",null,"op-map-split"),mapWrap=el("div",null,"op-map-wrap"),mapHost=el("div",null,"op-network-map");mapHost.setAttribute("aria-label","Map of Andhra Pradesh published EV station locations");mapWrap.append(mapHost);
  const legend=el("div",null,"op-map-legend");for(const [color,word]of (isExample?[["#bb87ff","Fictional demo hub"],["#a98ce2","Illustrative coverage shade"]]:[["#42e79a","Your company’s listed stations"],["#9dfed1","Directory concentration shade"]])){const row=el("span");const sw=el("i");sw.style.background=color;row.append(sw,el("span",word));legend.append(row);}mapWrap.append(legend);
  const listing=el("aside",null,"op-station-list");split.append(mapWrap,listing);panel.append(split);body.append(panel);
  const source=el("p","BEE directory data as of "+(directory?.dataAsOf||"2025-10-26")+"; additional public operator listings. No station, provider partnership, availability, pricing or status is verified live.","op-source-note");if(directory?.sourceUrl){const link=el("a","View BEE source ↗");link.href=directory.sourceUrl;link.target="_blank";link.rel="noopener noreferrer";source.append(" ",link);}body.append(source);
  if(fetching){listing.append(el("p","Loading published directory…","op-muted"));}else if(loadError){listing.append(el("p",loadError,"op-muted"),btn("Retry directory",fetchDirectory));}
  let map=null,shade=null,markers=null;
  function focusStation(s){selectedStation=s.id;if(map){map.setView([s.lat,s.lon],13);const marker=markers.getLayers().find(m=>m.stationId===s.id);marker?.openTooltip();}drawList();}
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
   for(const d of densityCells(selected)){const opacity=Math.min(.27,.06+d.count*.014);window.L.circle([d.lat,d.lon],{radius:d.radius,stroke:false,fillColor:isExample?"#a98ce2":"#47df9b",fillOpacity:opacity,interactive:false}).addTo(shade);}
   for(const s of selected){
    const marker=window.L.circleMarker([s.lat,s.lon],{radius:isExample?7:5,color:isExample?"#eadcff":"#bcffdd",weight:1.2,fillColor:isExample?"#b67aff":"#24ce82",fillOpacity:.95}).addTo(markers);
    marker.stationId=s.id;marker.bindTooltip(el("span",(s.demo?"FICTIONAL · ":"")+s.name),{direction:"top"});marker.on("click",()=>{selectedStation=s.id;drawList();});
   }

  }
  search.oninput=()=>{query=search.value;selectedStation=null;draw();};
  if(window.L){
   map=window.L.map(mapHost,{preferCanvas:true,zoomControl:true,minZoom:4,maxZoom:19,fadeAnimation:false}).setView([15.9,80.2],7);
   window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'}).addTo(map);
   shade=window.L.layerGroup().addTo(map);markers=window.L.layerGroup().addTo(map);draw();
   if(mapStations.length===1)map.setView([mapStations[0].lat,mapStations[0].lon],12);else if(mapStations.length>1)map.fitBounds(mapStations.map(s=>[s.lat,s.lon]),{padding:[45,45],maxZoom:12});
   mapCleanup=()=>{map?.remove();map=null;};
   requestAnimationFrame(()=>map?.invalidateSize());
  }else {mapHost.append(el("p","Map unavailable. The directory list still works.","op-map-fallback"));drawList();}
 }
 async function render(){
  if(!active)return;if(section==="map"){renderMap();return;}
  const token=++generation;try{viewCleanup?.();}catch{}viewCleanup=null;
  const body=overlayContent;body.replaceChildren();back.textContent=section==="profile"?"← Map":"← Profile";overlayTitle.textContent=section==="profile"?"Profile & features":OPERATOR_MODULES.find(m=>m[0]===section)?.[1]||"Operator";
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
  }catch(err){if(token===generation){host.replaceChildren(el("p","This module was unable to load. Try again.","op-muted"),btn("Retry module",render));console.warn("Operator demo module:",err.message);}}
 }
 async function fetchDirectory(){
  fetching=true;loadError="";renderMap();
  try{const resp=await fetch("/api/operator-directory?"+new URLSearchParams({company:company.name}),{signal:controller.signal});if(!resp.ok)throw Error("Directory unavailable");const data=await resp.json();if(!Array.isArray(data.stations))throw Error("Invalid directory");if(!active)return;directory=data;allStations=data.stations.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&companyMatches(s,company));provider=data.company||company.name;companyBadge.textContent=provider;}
  catch(err){if(!active)return;loadError="The public station directory could not load. Your demo modules remain available.";allStations=[];}
  finally{if(active){fetching=false;renderMap();if(section!=="map")render();}}
 }
 fetchDirectory();
 return ()=>{active=false;generation++;controller.abort();try{viewCleanup?.();mapCleanup?.();}catch{}viewCleanup=null;mapCleanup=null;};
}
