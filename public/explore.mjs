/* EVFlow owner marketplace. This is deliberately a device-local prototype.
   No public listing, booking, seller notification or financial transaction occurs. */
export const MARKET_KEY="cf-marketplace-v1";
const CITIES=["Rajahmundry","Kakinada","Visakhapatnam","Vijayawada","Other area"];
const TYPES=[["car","Car / SUV"],["bike","Bike / scooter"],["auto","Auto / e-rickshaw"],["bus","Bus"]];
const PHOTO="/assets/evflow-story/drive.webp";
const asset=(type)=>type==="car"?PHOTO:null;
const sample=Object.freeze([
 {id:"new-zs",kind:"new",type:"car",title:"MG ZS EV",city:"Rajahmundry",price:1800000,features:["Electric SUV","Dealer inquiry","Ask about battery warranty"]},
 {id:"new-comet",kind:"new",type:"car",title:"MG Comet EV",city:"Kakinada",price:750000,features:["Compact city EV","Dealer inquiry","Check charging options"]},
 {id:"new-bike",kind:"new",type:"bike",title:"Electric city scooter",city:"Visakhapatnam",price:120000,features:["Two-wheeler","City commuting","Verify battery terms"]},
 {id:"new-auto",kind:"new",type:"auto",title:"Electric passenger auto",city:"Vijayawada",price:350000,features:["Commercial EV","Passenger transport","Verify charging inlet"]},
 {id:"part-mats",kind:"parts",type:"car",title:"All-weather floor mats",city:"Rajahmundry",price:2600,features:["Accessory","Check model-specific fit","Professional fitting optional"]},
 {id:"part-tyre",kind:"parts",type:"car",title:"EV-rated tyre",city:"Kakinada",price:6800,features:["Replacement part","Confirm size and load rating","Qualified fitting recommended"]},
 {id:"part-cable",kind:"parts",type:"car",title:"Charging cable",city:"Visakhapatnam",price:8500,features:["Charging accessory","Verify connector and rating","Manufacturer-approved only"]},
 {id:"used-zs",kind:"used",type:"car",title:"MG ZS EV · 2022",city:"Rajahmundry",price:1250000,features:["Illustrative 32,000 km","Battery report required","Ownership check pending"]},
 {id:"used-bike",kind:"used",type:"bike",title:"Electric scooter · 2024",city:"Kakinada",price:65000,features:["Illustrative 9,000 km","Battery assessment pending","Service history to check"]},
 {id:"rent-zs",kind:"rent",type:"car",title:"Electric SUV",city:"Rajahmundry",hour:450,day:3500,features:["Self-drive example","5 seats, illustrative","Charging extra · demo"]},
 {id:"rent-bike",kind:"rent",type:"bike",title:"Electric city scooter",city:"Visakhapatnam",hour:80,day:550,features:["City use example","Two-wheeler","Helmet availability to verify"]},
 {id:"rent-auto",kind:"rent",type:"auto",title:"Electric passenger auto",city:"Vijayawada",hour:180,day:1200,features:["Commercial rental example","Verify permit and insurance","Confirm charger compatibility"]}
]);
export const marketSamples=()=>sample.map(x=>({...x,features:[...x.features]}));
const blank=()=>({listings:[],requests:[]});
export function normalizeMarket(value){
 if(!value||typeof value!=="object")return blank();
 return {listings:Array.isArray(value.listings)?value.listings.filter(x=>x&&typeof x.id==="string").slice(0,100):[],requests:Array.isArray(value.requests)?value.requests.filter(x=>x&&typeof x.id==="string").slice(0,100):[]};
}
const str=(x,n=100)=>typeof x==="string"?x.trim().slice(0,n):"";
const finite=(v,min,max)=>{if(typeof v==="string"&&!v.trim()||v==null)return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null;};
export function validateListing(raw,now=new Date()){
 const type=str(raw?.type,10),mode=str(raw?.mode,10),brand=str(raw?.brand,60),model=str(raw?.model,80),city=str(raw?.city,40),condition=str(raw?.condition,100),details=str(raw?.details,500);
 const year=finite(raw?.year,1990,now.getFullYear()+1),odometer=finite(raw?.odometer,0,1000000),price=finite(raw?.price,1,100000000);
 const soh=raw?.soh===""||raw?.soh==null?null:finite(raw.soh,0,100);
 const unit=mode==="rent"?str(raw?.unit,10):"total";
 if(!TYPES.some(([k])=>k===type)||!["sale","rent"].includes(mode)||!brand||!model||!CITIES.includes(city)||!condition||!details||year==null||!Number.isInteger(year)||odometer==null||price==null||raw?.soh!==""&&raw?.soh!=null&&soh==null||!["hour","day","total"].includes(unit)||mode==="rent"&&unit==="total")return {ok:false,error:"Complete all required vehicle details with valid values."};
 return {ok:true,listing:{type,mode,brand,model,city,condition,details,year,odometer,price,unit,soh}};
}
export function rentalEstimate(item,unit,duration){
 const count=finite(duration,1,unit==="hour"?24:30);
 const rate=finite(item?.[unit],1,1000000);
 if(!["hour","day"].includes(unit)||count===null||!Number.isInteger(count)||rate===null)return null;
 return {rate,count,unit,total:Math.round(rate*count*100)/100};
}
const money=v=>"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:2});
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
function button(label,fn,cls="market-button"){const b=make("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;}
function intro(root,kicker,title,desc){root.append(make("p",kicker,"evflow-kicker"),make("h1",title,"evflow-title"),make("p",desc,"evflow-intro"));}
const save=(ctx,state)=>{if(ctx.save(MARKET_KEY,state)===false){ctx.toast("Could not save on this device.");return false;}return true;};
const load=ctx=>normalizeMarket(ctx.read(MARKET_KEY,blank()));
const uid=()=>globalThis.crypto?.randomUUID?.()||"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,9);
function field(label,control){const el=make("label",label,"evflow-field");el.append(control);return el;}
function input(name,value="",type="text",required=true){const el=make("input");el.name=name;el.type=type;el.value=value??"";el.required=required;return el;}
function select(name,pairs,value){const el=make("select");el.name=name;for(const item of pairs){const [key,label]=Array.isArray(item)?item:[item,item];const opt=make("option",label);opt.value=key;el.append(opt);}if(value!=null)el.value=value;return el;}
function status(text){return make("span",text,"market-badge");}
function currentCity(ctx){const o=ctx.getOrigin?.();const v=String(o?.name||"");return CITIES.find(c=>c!=="Other area"&&v.toLowerCase().includes(c.toLowerCase()))||"";}
// Inline original symbols for non-car vehicles / parts. They are deliberately
// category illustrations rather than misleading model photographs.
function icon(type){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 240 120");svg.setAttribute("aria-hidden","true");
 const add=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);};
 if(type==="bike"){add("circle",{cx:62,cy:87,r:22,fill:"#142b22",stroke:"#6fcc9b","stroke-width":4});add("circle",{cx:176,cy:87,r:22,fill:"#142b22",stroke:"#6fcc9b","stroke-width":4});add("path",{d:"M62 86L89 47L146 47L176 87M103 86L134 43L157 31M142 30H172M62 85H139",fill:"none",stroke:"#a2efd0","stroke-width":8,"stroke-linecap":"round","stroke-linejoin":"round"});add("rect",{x:91,y:46,width:46,height:28,rx:7,fill:"#459f71"});}
 else if(type==="auto"){add("path",{d:"M50 84V45Q50 22 75 22H160L191 54V84Z",fill:"#3d9770",stroke:"#95efb8","stroke-width":3});add("path",{d:"M73 33H146L173 51H73Z",fill:"#163b35"});add("circle",{cx:82,cy:91,r:17,fill:"#0c241b",stroke:"#a2efd0","stroke-width":3});add("circle",{cx:172,cy:91,r:17,fill:"#0c241b",stroke:"#a2efd0","stroke-width":3});}
 else if(type==="part"){add("rect",{x:81,y:38,width:78,height:49,rx:10,fill:"#409a6e",stroke:"#9af7be","stroke-width":4});add("path",{d:"M96 38V25M143 38V25M121 49L106 67H120L112 80L137 58H123Z",stroke:"#e7fff0",fill:"#e7fff0","stroke-width":3,"stroke-linecap":"round"});}
 else {add("path",{d:"M35 84V55L67 48L85 25H154L182 49L207 56V84Z",fill:"#3d9770",stroke:"#95efb8","stroke-width":3});add("path",{d:"M77 49L91 32H148L170 49Z",fill:"#183e33"});add("circle",{cx:70,cy:87,r:17,fill:"#0c241b",stroke:"#a2efd0","stroke-width":3});add("circle",{cx:177,cy:87,r:17,fill:"#0c241b",stroke:"#a2efd0","stroke-width":3});}
 return svg;
}
function image(item){
 const frame=make("div",null,"market-image");
 const mg=item.title.startsWith("MG ZS")||item.id==="rent-zs";
 if(item.kind!=="parts"&&mg&&asset(item.type)){const img=make("img");img.src=PHOTO;img.alt="Illustration of a similar electric SUV, not this actual listing";img.loading="lazy";frame.append(img,make("small","Concept image · not an actual listing photograph","market-image-caption"));}
 else {frame.append(icon(item.kind==="parts"?"part":item.type),make("small","Category illustration","market-image-caption"));}
 return frame;
}
function listingForm(root,ctx,onDone,existing=null){
 const p=ctx.getProfile?.()||{},form=make("form",null,"market-form");
 const mode=select("mode",[["sale","Offer vehicle for sale"],["rent","Offer vehicle for rent"]],existing?.mode||"sale");
 const type=select("type",TYPES,existing?.type||p.type||"car");
 const brand=input("brand",existing?.brand??p.brand??"");brand.maxLength=60;
 const model=input("model",existing?.model??p.model??"");model.maxLength=80;
 const year=input("year",existing?.year??new Date().getFullYear(),"number");year.min=1990;year.max=new Date().getFullYear()+1;year.step="1";
 const city=select("city",CITIES,existing?.city||currentCity(ctx)||CITIES[0]);
 const odometer=input("odometer",existing?.odometer??"","number");odometer.min=0;odometer.max=1000000;odometer.step="1";
 const price=input("price",existing?.price??"","number");price.min=1;price.max=100000000;price.step="1";
 const unit=select("unit",[["day","Per day"],["hour","Per hour"]],existing?.unit==="hour"?"hour":"day");
 const condition=select("condition",["Good","Fair","Needs repair","Not assessed"],existing?.condition||"Not assessed");
 const soh=input("soh",existing?.soh??"","number",false);soh.min=0;soh.max=100;soh.step=".1";
 const details=make("textarea");details.name="details";details.rows=4;details.required=true;details.maxLength=500;details.value=existing?.details??"";details.placeholder="Service history, known defects, charger type, document status. Do not add phone numbers, addresses or other private details.";
 const pricing=field("Expected price (₹)",price),units=field("Rent duration unit",unit);
 function refresh(){pricing.firstChild.textContent=mode.value==="rent"?"Rental rate (₹)":"Expected sale price (₹)";units.hidden=mode.value!=="rent";}
 mode.onchange=refresh;refresh();
 const grid=make("div",null,"market-form-grid");
 grid.append(field("Listing purpose",mode),field("Vehicle type",type),field("Brand",brand),field("Model / variant",model),field("Model year",year),field("City / area",city),field("Odometer (km)",odometer),pricing,units,field("Vehicle condition",condition),field("Battery SOH % (optional; only if independently known)",soh));
 const submit=make("button",existing?"Save draft changes":"Save local listing draft","market-button market-primary");submit.type="submit";
 const err=make("p","","market-error");err.setAttribute("role","alert");
 form.append(grid,field("Vehicle details and disclosures",details),make("p","This remains a private draft on this device. No real listing or contact details are published. Never claim battery health or warranty coverage without evidence.","evflow-secondary-note"),err,submit);
 form.onsubmit=event=>{event.preventDefault();const data=Object.fromEntries(new FormData(form));data.unit=mode.value==="rent"?unit.value:"total";const result=validateListing(data);if(!result.ok){err.textContent=result.error;return;}
  const state=load(ctx);const next={...result.listing,id:existing?.id||uid(),updatedAt:Date.now(),createdAt:existing?.createdAt||Date.now(),status:"draft"};
  if(!existing&&state.listings.length>=100){err.textContent="You have 100 saved drafts. Remove a draft before adding another.";return;}
  state.listings=existing?state.listings.map(x=>x.id===existing.id?next:x):[next,...state.listings];
  if(save(ctx,state)){ctx.toast("Vehicle listing draft saved locally.");onDone();}
 };
 root.append(form);
}
function requestCard(item,ctx,root,onDone){
 const box=make("article",null,"market-card");
 box.append(image(item));
 const content=make("div",null,"market-card-content");
 content.append(status("ILLUSTRATIVE DEMO"),make("h3",item.title),make("p",item.city,"market-location"));
 const feats=make("ul",null,"market-specs");for(const f of item.features)feats.append(make("li",f));content.append(feats);
 let estimate=()=>null;
 if(item.kind==="rent"){
  content.append(make("strong",money(item.hour)+"/hr · "+money(item.day)+"/day","market-price"));
  const range=make("div",null,"market-rent-grid"),unit=select("unit",[["hour","Hours"],["day","Days"]],"day"),duration=input("duration","1","number");
  duration.min=1;duration.max=30;duration.step=1;
  const total=make("output");total.setAttribute("aria-live","polite");estimate=()=>rentalEstimate(item,unit.value,duration.value);
  const refresh=()=>{duration.max=unit.value==="hour"?24:30;const quote=estimate();total.textContent=quote?"Sample total: "+money(quote.total):"Enter a valid duration.";};unit.onchange=refresh;duration.oninput=refresh;refresh();
  range.append(field("Duration unit",unit),field("Duration",duration));content.append(range,total);
 }else content.append(make("strong",money(item.price),"market-price"),make("small","Illustrative price, not a dealer quotation."));
 const action=button(item.kind==="rent"?"Save demo rental request":"Save demo inquiry",()=>{
   let quote=null;if(item.kind==="rent"&&(quote=estimate())===null){ctx.toast("Choose a valid rental duration.");return;}
   const state=load(ctx);if(state.requests.length>=100){ctx.toast("Remove an old request before saving another.");return;}
   const itemRequest={id:uid(),itemId:item.id,title:item.title,kind:item.kind,city:item.city,status:"draft",createdAt:Date.now(),quote:quote||{total:item.price}};
   state.requests=[itemRequest,...state.requests];if(save(ctx,state)){ctx.toast("Saved locally. No seller or rental operator was contacted.");action.textContent="✓ Request saved";action.disabled=true;onDone?.();}
 },"market-button market-primary");
 content.append(action);box.append(content);root.append(box);
}
export function renderExplore(container,ctx,selection={}){
 const root=make("section",null,"market-module"),body=make("div"),tabs=make("div",null,"market-tabs");
 const groups=[["buy","Buy"],["used","2nd hand"],["rent","Rent"],["sale","Sale"]];
 let tab=groups.some(([k])=>k===selection.tab)?selection.tab:"buy",buyKind="new",location="",query="";
 intro(root,"EVFLOW · MARKETPLACE","Explore EVs","Discover vehicles, parts and rental options in a clearly labeled sample marketplace. Save inquiries and vehicle offers privately.");
 const tools=make("div",null,"market-toolbar"),city=select("market-city",[["","All sample areas"],...CITIES.filter(x=>x!=="Other area")],currentCity(ctx)),search=input("market-query","","search",false);search.placeholder="Search vehicles or accessories";search.setAttribute("aria-label","Search marketplace");
 city.setAttribute("aria-label","Filter by sample area");location=city.value;
 tools.append(search,city,button("My requests & drafts ↗",()=>ctx.showFeature("market-management"),"market-button"));
 const update=()=>{body.replaceChildren();for(const b of tabs.children)b.setAttribute("aria-pressed",String(b.dataset.tab===tab));
  tools.hidden=tab==="sale";
  if(tab==="sale"){body.append(make("h2","Offer your vehicle","market-heading"),make("p","Create a local sale or rental draft. Other users cannot see it yet.","market-note"));listingForm(body,ctx,()=>ctx.showFeature("market-management"));return;}
  if(tab==="buy"){
   const toggles=make("div",null,"market-switch");
   [["new","New EV vehicles"],["parts","Spares & accessories"]].forEach(([key,label])=>{const b=button(label,()=>{buyKind=key;update();},"market-button");b.setAttribute("aria-pressed",String(key===buyKind));toggles.append(b);});body.append(toggles);
  }
  const kind=tab==="buy"?buyKind:tab;const grid=make("div",null,"market-grid");
  const visible=sample.filter(x=>x.kind===kind&&(!location||x.city===location)&&(!query||[x.title,x.city,x.type,...x.features].join(" ").toLowerCase().includes(query)));
  body.append(make("p",visible.length+" illustrative "+(visible.length===1?"result":"results")+" · availability, compatibility and prices are not verified.","market-note"));
  for(const item of visible)requestCard(item,ctx,grid);
  if(!visible.length){const empty=make("div","No sample matches. Explore all areas or change your search.","evflow-empty");empty.append(button("Show all sample areas",()=>{location="";city.value="";query="";search.value="";update();}));body.append(empty);}
  else body.append(grid);
 };
 for(const [key,label] of groups){const b=button(label,()=>{tab=key;update();},"market-tab");b.dataset.tab=key;tabs.append(b);}
 city.onchange=()=>{location=city.value;update();};search.oninput=()=>{query=search.value.trim().toLowerCase();update();};
 root.append(tabs,tools,body);container.append(root);update();
}
export function renderMarketManagement(container,ctx){
 const root=make("section",null,"market-module"),content=make("div");
 intro(root,"EVFLOW · PROFILE","Rent & sale management","Manage offers and rental or purchase inquiries saved from the marketplace. This demonstration never sends them to another person.");
 root.append(button("Explore EVs ↗",()=>ctx.showFeature("explore"),"market-button"),content);container.append(root);
 const draw=()=>{content.replaceChildren();const state=load(ctx);
  const summary=make("div",null,"evflow-summary-grid");for(const [label,value]of [["Vehicle drafts",state.listings.length],["Saved inquiries",state.requests.filter(x=>x.status==="draft").length],["Archived inquiries",state.requests.filter(x=>x.status==="cancelled").length]]){const c=make("div");c.append(make("small",label),make("strong",String(value)));summary.append(c);}content.append(summary,make("h2","My vehicle offers","market-heading"));
  content.append(button("Create new offer",()=>{content.replaceChildren();listingForm(content,ctx,draw);},"market-button market-primary"));
  if(!state.listings.length)content.append(make("div","No offers saved yet. Create a vehicle sale or rental draft.","evflow-empty"));
  for(const listing of state.listings){const card=make("article",null,"market-record");card.append(status("PRIVATE DRAFT · "+(listing.mode==="rent"?"RENT":"SALE")),make("h3",String(listing.brand||"")+" "+String(listing.model||"")),make("p",String(listing.city||"")+" · "+String(listing.year||"")+" · "+String(listing.odometer??"")+" km"),make("strong",money(listing.price)+(listing.mode==="rent"?"/"+listing.unit:"")));
   const row=make("div",null,"market-actions");row.append(button("Edit draft",()=>{content.replaceChildren();listingForm(content,ctx,draw,listing);}),button("Remove draft",()=>{if(!window.confirm("Remove this local vehicle offer?"))return;const latest=load(ctx);latest.listings=latest.listings.filter(x=>x.id!==listing.id);if(save(ctx,latest))draw();}));card.append(row);content.append(card);}
  content.append(make("h2","My saved inquiries & rental requests","market-heading"));
  if(!state.requests.length)content.append(make("div","No inquiries or rental requests saved. Browse Explore EVs to try the workflow.","evflow-empty"));
  for(const request of state.requests){const card=make("article",null,"market-record");card.append(status(request.status==="cancelled"?"ARCHIVED":"LOCAL DRAFT · NOT SENT"),make("h3",String(request.title||"Vehicle inquiry")),make("p",String(request.city||"")+" · "+(request.kind==="rent"?"Rental request":"Purchase inquiry")),make("strong",money(request.quote?.total??0)+" sample total"));if(request.kind==="rent"&&request.quote)card.append(make("p",String(request.quote.count)+" "+String(request.quote.unit)+"(s) · illustrative rate"));
   const row=make("div",null,"market-actions");if(request.status!=="cancelled")row.append(button("Archive request",()=>{const latest=load(ctx);latest.requests=latest.requests.map(x=>x.id===request.id?{...x,status:"cancelled"}:x);if(save(ctx,latest))draw();}));
   row.append(button("Delete request",()=>{if(!window.confirm("Delete this local request?"))return;const latest=load(ctx);latest.requests=latest.requests.filter(x=>x.id!==request.id);if(save(ctx,latest))draw();}));card.append(row);content.append(card);
  }
 };draw();
}
