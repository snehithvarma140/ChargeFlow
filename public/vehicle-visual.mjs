import {mountVehicleModel} from "./vehicle-model.mjs";
// Original schematic EV illustrations; values here are intentionally simulated,
// never read from a vehicle or interpreted as diagnostics for a specific model.
const HEALTH = Object.freeze([
 {key:"battery",name:"Battery pack",value:94,detail:"Sample state of health",color:"#75e7b0"},
 {key:"motor",name:"Drive motor",value:97,detail:"Sample performance",color:"#75e7b0"},
 {key:"controller",name:"Power electronics",value:96,detail:"Sample condition",color:"#75e7b0"},
 {key:"thermal",name:"Thermal system",value:92,detail:"Sample cooling condition",color:"#75e7b0"},
 {key:"tyres",name:"Tyres & brakes",value:89,detail:"Sample inspection score",color:"#c6e78b"}
]);
export function vehicleHealthDemo(){return HEALTH.map(x=>({...x}));}
const SPECS={
 car:{label:"Electric car",wheel:[170,440],radius:44,body:"M79 227L91 199Q105 185 153 173L216 115Q227 104 247 102L355 102Q386 104 410 129L459 177L521 190Q552 200 555 233L555 263L503 272Q497 219 440 218Q387 218 378 272H232Q228 218 170 218Q117 218 107 272L79 267Q66 249 79 227Z",windows:"M174 174L231 121Q239 116 252 116H290V174ZM304 116H351Q374 118 391 136L425 174H304Z",trim:"M86 216L530 216M290 180v66M305 188h32",battery:[231,270,151,35],motor:[462,254],controller:[193,209],thermal:[341,212],bodyShift:-75,wheelShift:34},
 bike:{label:"Electric bike / scooter",wheel:[210,415],radius:42,body:"M183 213Q168 191 191 182L229 182L258 208L264 230L334 230L360 146L382 121L395 124L401 145L383 153L382 174L401 184L431 227L408 238L381 212L358 251H247L228 238L197 238L165 230Z",windows:"M214 173L252 173L266 185H201Q194 182 201 177ZM367 148L379 133L391 136L385 147Z",trim:"M202 198L237 207M264 231H341M384 155l14 1",battery:[265,252,82,28],motor:[208,260],controller:[292,207],thermal:[370,213],bodyShift:-66,wheelShift:31},
 auto:{label:"Electric auto / rickshaw",wheel:[157,461],radius:44,body:"M89 259V167L122 103Q130 88 166 88H340Q364 90 376 113L409 177Q421 184 445 188L498 207L523 258H510Q503 222 463 221Q419 220 407 269H206Q199 218 156 219Q109 219 101 268Z",windows:"M139 116H239V176H116ZM252 116H335Q350 119 361 142L382 176H252Z",trim:"M96 195H390M251 180V258M413 194L456 204",battery:[227,271,165,35],motor:[172,264],controller:[367,201],thermal:[316,218],bodyShift:-78,wheelShift:34},
 bus:{label:"Electric bus",wheel:[160,450],radius:45,body:"M59 103Q59 84 82 84H492Q534 84 549 111L564 143V252Q564 268 545 270H509Q504 216 451 216Q398 216 389 270H220Q214 216 160 216Q106 216 98 270H79Q58 270 58 250Z",windows:"M77 109H160V171H77ZM174 109H260V171H174ZM274 109H358V171H274ZM372 109H455V171H372ZM469 109H493Q520 110 536 143L545 171H469Z",trim:"M66 197H553M465 178v75M478 178v71",battery:[229,269,156,36],motor:[142,253],controller:[322,207],thermal:[495,199],bodyShift:-70,wheelShift:34},
 truck:{label:"Electric commercial truck",wheel:[152,452],radius:45,body:"M60 97H320V227H60ZM329 136H435Q460 137 476 161L495 189L536 201Q554 208 554 231V265H515Q511 218 452 218Q399 218 392 265H213Q208 219 152 219Q99 219 91 265H60V236H329Z",windows:"M350 150H433Q451 151 462 170L474 187H350Z",trim:"M66 114H310M75 220H315M349 199H494M387 194V257",battery:[225,266,158,37],motor:[466,250],controller:[365,212],thermal:[298,219],bodyShift:-78,wheelShift:34}
};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
let sceneCount=0;
function wheelMarkup(x,r,id){
 let spokes="";
 for(let i=0;i<6;i++)spokes+='<path d="M 0 -7 L 0 -'+(r*.70)+'" stroke="#8caea5" stroke-width="5" stroke-linecap="round" transform="rotate('+(i*60)+')"/>';
 return '<g class="evf-wheel" transform="translate('+x+' 266)"><circle r="'+r+'" fill="#152620" stroke="#49695f" stroke-width="3"/><circle r="'+(r*.75)+'" fill="url(#'+id+'rim)" stroke="#87b4a6" stroke-width="2"/>'+spokes+'<circle r="'+(r*.25)+'" fill="#314942" stroke="#bce9d6" stroke-width="2"/></g>';
}
function sceneMarkup(spec,id){
 const [bx,by,bw,bh]=spec.battery,[mx,my]=spec.motor,[cx,cy]=spec.controller,[tx,ty]=spec.thermal;
 const label=(x,y,text,side="middle")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+side+'" fill="currentColor" font-size="12" font-weight="700">'+text+'</text>';
 let cells="";const n=Math.max(4,Math.round(bw/25));for(let i=0;i<n;i++){const w=(bw-18)/n;cells+='<rect x="'+(bx+9+i*w)+'" y="'+(by+7)+'" width="'+(w-3)+'" height="'+(bh-14)+'" rx="3" fill="#3f956c" stroke="#8ee6bb" stroke-width=".7"/>';}
 return '<svg viewBox="0 0 640 420" role="img" class="evf-vehicle-svg" aria-label="'+spec.label+' conceptual exploded illustration (not the actual vehicle model)">'+
 '<defs><linearGradient id="'+id+'body" x1="0" x2="0.8" y1="0" y2="1"><stop stop-color="#a5fbd0"/><stop offset=".35" stop-color="#48a57c"/><stop offset=".7" stop-color="#277354"/><stop offset="1" stop-color="#133c31"/></linearGradient><linearGradient id="'+id+'glass" x1="0" x2="1" y1=".1" y2="1"><stop stop-color="#c8eee9"/><stop offset=".22" stop-color="#5a8c8c"/><stop offset=".7" stop-color="#203b3b"/><stop offset="1" stop-color="#142e2d"/></linearGradient><radialGradient id="'+id+'rim"><stop stop-color="#bce9d6"/><stop offset=".5" stop-color="#526e65"/><stop offset="1" stop-color="#182924"/></radialGradient><radialGradient id="'+id+'shadow"><stop stop-color="#4cbf8b" stop-opacity=".35"/><stop offset="1" stop-color="#4cbf8b" stop-opacity="0"/></radialGradient><filter id="'+id+'glow"><feGaussianBlur stdDeviation="3.5"/></filter></defs>'+
 '<ellipse cx="320" cy="326" rx="253" ry="38" fill="url(#'+id+'shadow)"/><ellipse cx="320" cy="330" rx="235" ry="34" fill="none" stroke="#6dcca3" stroke-width="1.5" stroke-dasharray="4 7" opacity=".25"/>'+
 '<path d="M101 260H529" stroke="#7ed5aa" stroke-width="2" opacity=".3"/>'+
 '<g class="evf-part evf-chassis"><path d="M112 247H526L504 274H133Z" fill="#314d43" stroke="#7cbda0" stroke-width="3"/><path d="M131 258H502" stroke="#a8e1c8" stroke-width="2" opacity=".8"/></g>'+
 '<g class="evf-part evf-wheels">'+spec.wheel.map(x=>wheelMarkup(x,spec.radius,id)).join("")+'</g>'+
 '<g class="evf-part evf-pack"><rect x="'+bx+'" y="'+by+'" width="'+bw+'" height="'+bh+'" rx="7" fill="#183e32" stroke="#a3eccc" stroke-width="2"/>'+cells+'<path d="M'+(bx+bw/2-3)+' '+(by+5)+'l-8 14h9l-3 13 12-17h-9l4-10z" fill="#e3ffb9"/>'+'<g class="evf-part-caption">'+label(bx+bw/2,by+bh+19,"Battery pack · 94%")+'</g></g>'+
 '<g class="evf-part evf-motor"><g transform="translate('+mx+' '+my+')"><rect x="-23" y="-20" width="46" height="40" rx="12" fill="#334e4a" stroke="#89e8b6" stroke-width="2"/><path d="M-11-19V19M0-19V19M11-19V19" stroke="#80a89a" stroke-width="2"/><circle cx="23" cy="0" r="10" fill="#91c9b6" stroke="#234737" stroke-width="2"/><rect x="-34" y="-5" height="10" width="13" rx="3" fill="#a8c5bb"/></g><g class="evf-part-caption">'+label(mx,my+34,"Motor · 97%")+'</g></g>'+
 '<g class="evf-part evf-controller"><g transform="translate('+cx+' '+cy+')"><rect x="-26" y="-17" width="52" height="34" rx="5" fill="#163f32" stroke="#91efbe" stroke-width="2"/><path d="M-20-10H20M-20-3H20M-20 4H20M-20 11H20" stroke="#68ac8c" stroke-width="2"/><circle cx="16" cy="-10" r="3" fill="#a9f7b1"/></g><g class="evf-part-caption">'+label(cx,cy-25,"Electronics · 96%")+'</g></g>'+
 '<g class="evf-part evf-thermal"><g transform="translate('+tx+' '+ty+')"><rect x="-25" y="-15" width="50" height="30" rx="5" fill="#234f53" stroke="#a5e2dc" stroke-width="2"/><path d="M-18-9H17V-3H-17V3H17V9H-18" fill="none" stroke="#7bdac8" stroke-width="3" stroke-linecap="round"/></g><g class="evf-part-caption">'+label(tx,ty-24,"Cooling · 92%")+'</g></g>'+
 '<g class="evf-part evf-shell"><path d="'+spec.body+'" fill="url(#'+id+'body)" stroke="#b8ffe0" stroke-width="2.4" stroke-linejoin="round"/><path d="'+spec.windows+'" fill="url(#'+id+'glass)" stroke="#b0eccf" stroke-width="1.5" stroke-linejoin="round"/><path d="'+spec.trim+'" fill="none" stroke="#d7ffec" stroke-opacity=".45" stroke-width="1.4"/><path d="M315 241l-9-10h9l-1-9 13 13h-9z" fill="#caffdb"/></g>'+
 '<g class="evf-part-caption"><text x="320" y="398" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700" letter-spacing="2">SCHEMATIC · DEMO HEALTH</text></g>'+
 '</svg>';
}
export function renderVehicleVisual(container,profile,{mode="profile"}={}){
 const spec=SPECS[profile?.type]??SPECS.car,id="evf-vehicle-"+(++sceneCount)+"-";
 const scene=el("section","evf-vehicle-scene");
 scene.dataset.mode=mode;
 const caption=el("div","evf-scene-head");
 const heading=el("div");
 const showModel=!profile?.type||(profile.type==="car"&&/^mg(?: motor)?$/i.test(profile.brand||""));
 heading.append(el("span","evf-kicker","VEHICLE OVERVIEW"),el("h2",null,showModel?"MG ZS EV · Concept":profile?.brand?profile.brand+" · "+spec.label:spec.label),el("p","evf-scene-desc",showModel?"An original rotating electric crossover illustration. Scroll to reveal the component systems.":"Explore the illustrative component systems inside your vehicle."));
 caption.append(heading,el("span","evf-demo-tag","Demo data"));
 const frame=el("div","evf-vehicle-frame");
 frame.style.setProperty("--body-shift",spec.bodyShift+"px");
 frame.style.setProperty("--wheel-shift",spec.wheelShift+"px");
 if(!showModel)frame.innerHTML=sceneMarkup(spec,id);else frame.classList.add("evf-model-frame");
 const progress=el("div","evf-scene-progress");
 progress.append(el("span",null,"SCROLL TO EXPLORE"),el("div","evf-scene-line"));
 const foot=el("p","evf-scene-note",showModel?"MG ZS EV-inspired original illustrative 3D model, not official MG CAD or your exact vehicle configuration. Component placement and health values are simulated.":"Illustrative geometry, not a model-specific diagram. Health is simulated until an authorized vehicle connection exists.");
 const components=el("div","evf-scene-components");
 for(const part of HEALTH.slice(0,4)){const chip=el("span","evf-component-chip");chip.append(el("span",null,part.name),el("b",null,part.value+"%"));components.append(chip);}
 scene.append(caption,frame,progress,components,foot);
 container.append(scene);
 const motion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
 let raf=0,progressValue=0,model=null;
 const scrollRoot=()=>{
  let p=scene.parentElement;while(p && p!==document.body){
   const css=getComputedStyle(p);if(/auto|scroll/.test(css.overflowY)&&p.scrollHeight>p.clientHeight+3)return p;p=p.parentElement;
  }return null;
 };
 const update=()=>{
  raf=0;if(!scene.isConnected)return;
  const r=frame.getBoundingClientRect(),root=scrollRoot(),v=root?root.getBoundingClientRect():{top:0,height:window.innerHeight};
  // Explode as the frame moves from the lower into the upper viewport.
  const p=motion?.matches?1:Math.max(0,Math.min(1,(v.top+v.height*.38-r.top)/Math.max(125,v.height*.48)));
  progressValue=p;frame.style.setProperty("--explode",p.toFixed(3));
  if(motion?.matches)model?.draw();
  frame.classList.toggle("evf-exploded",p>.08);
  progress.style.setProperty("--scene-progress",(p*100).toFixed(1)+"%");
 };
 const queue=()=>{if(!raf)raf=requestAnimationFrame(update);};
 if(showModel){model=mountVehicleModel(frame,{getProgress:()=>progressValue,reduced:motion?.matches===true});if(!model){frame.classList.remove("evf-model-frame");frame.innerHTML=sceneMarkup(spec,id);}}
 document.addEventListener("scroll",queue,{capture:true,passive:true});window.addEventListener("resize",queue,{passive:true});motion?.addEventListener?.("change",queue);queue();
 return ()=>{model?.dispose();document.removeEventListener("scroll",queue,true);window.removeEventListener("resize",queue);motion?.removeEventListener?.("change",queue);if(raf)cancelAnimationFrame(raf);};
}

// Editorial full-width stories after the rotating vehicle, based on the existing
// app features. The images illustrate use cases; no real operators are depicted.
export function renderFeatureStory(container,profile,{openFeature}={}){
 const story=el("section","evf-story");
 story.append(el("p","evf-kicker","EVFLOW · EVERY JOURNEY"),el("h2","evf-story-title","Beyond the charging point"),el("p","evf-story-intro","Discover, plan, charge and look after your "+(profile?.type==="bike"?"electric two-wheeler":profile?.type==="auto"?"electric auto":profile?.type==="bus"?"electric bus":profile?.type==="truck"?"commercial EV":"electric vehicle")+" with one connected experience."));
 const scenes=[
  {src:"drive.webp",alt:"Original illustration of an electric SUV on a scenic Indian highway",num:"01 / JOURNEY",title:"Go further. Plan smarter.",body:"Plan your route around compatible charging locations and see suggested charging stops before you leave. Availability and prices still need operator confirmation.",cta:"Plan a trip",route:"trip"},
  {src:"charge.webp",alt:"Illustrative modern EV charging pavilion",num:"02 / CHARGING",title:"Make the most of your charging time.",body:"Explore local charging stations, demo reservations, estimated charging sessions, sample receipts and published amenities nearby.",cta:"Explore bookings",route:"bookings"},
  {src:"care.webp",alt:"Illustrative EV service workshop with diagnostic equipment",num:"03 / CARE",title:"Confidence beyond the road.",body:"Find brand service centres and basic repair shops on the map. Use warning explanations, roadside guidance and service appointments without pretending to have live diagnostics.",cta:"Explore assistance",route:"assistance"}
 ];
 for(const item of scenes){
  const panel=el("article","evf-story-panel"),pic=el("img","evf-story-img");pic.src="/assets/evflow-story/"+item.src;pic.alt=item.alt;pic.width=520;pic.height=782;pic.loading="lazy";pic.decoding="async";
  const copy=el("div","evf-story-copy");copy.append(el("span","evf-kicker",item.num),el("h3",null,item.title),el("p",null,item.body));
  if(typeof openFeature==="function"){const b=el("button","evf-action evf-action-primary",item.cta+" ↗");b.type="button";b.onclick=()=>openFeature(item.route);copy.append(b);}
  panel.append(pic,copy);story.append(panel);
 }
 story.append(el("p","evf-story-credit","Original conceptual imagery, not manufacturer photos, not actual partners or locations."));container.append(story);
}
