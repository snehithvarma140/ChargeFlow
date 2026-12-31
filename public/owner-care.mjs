import {careMatches} from './care.mjs';
import {renderAppointmentHistory} from './appointments.mjs';
import {MARKET_PHOTOS,EV_PARTS_REFERENCES} from './marketplace-photos.mjs';
const KEY='cf-owner-care-v1';
const PARK='cf-parking-v1';
export const REPAIR_ISSUES=[
 ['battery','Battery fault','ϟ','Battery warnings, range loss, BMS or cell concerns.'],
 ['motor','Motor fault','◉','Loss of drive, unusual motor noise or power warnings.'],
 ['inverter','Inverter / charging fault','⚡','Power electronics warnings or charging faults.'],
 ['basic','General care','✚','Tyres, wipers, bodywork and other basic repairs.']
];
const TYPES=[['repair','Service & repair','✚'],['battery','Battery','ϟ'],['parts','Parts & accessories','◈'],['parking','Find My EV','◎']];
const LEGACY_TABS={cycle:'battery',security:'parking'};
const ACCESSORIES=[
 {id:'camera',name:'Dashcam',detail:'Windscreen-mounted recording accessory',area:'Near the rear-view mirror',condition:'Requires approved power connection and unobstructed view. Confirm airbag and warranty restrictions.',image:'/assets/evflow-story/v2/cockpit.webp',glyph:'▣',types:['car','bus','truck']},
 {id:'mats',name:'Cabin mats',detail:'Vehicle-specific fitted floor protection',area:'Footwell',condition:'Must fit exact trim; never obstruct pedals or airbag zones.',image:'/assets/evflow-story/v2/cabin.webp',glyph:'▤',types:['car','auto','bus','truck']},
 {id:'organiser',name:'Boot organiser',detail:'Secure cargo storage',area:'Luggage area',condition:'Check exact attachment points, weight limits and emergency access.',image:'/assets/evflow-story/v2/cabin.webp',glyph:'▦',types:['car','auto','bus','truck']},
 {id:'tyres',name:'Replacement tyres',detail:'Model-specific size, load and speed rating',area:'Wheels',condition:'Use manufacturer-approved sizes and ratings; fitter must verify compatibility.',glyph:'◎',types:['car','bike','auto','bus','truck']},
 {id:'charger',name:'Charging connector',detail:'Vehicle and network-specific charging equipment',area:'Charging inlet',condition:'Confirm exact connector, current and manufacturer approval. Never use an unverified adapter.',glyph:'ϟ',types:['car','bike','auto','bus','truck']}
];
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const field=(label,input)=>{const n=el('label',label,'evflow-field');n.dataset.label=label;n.append(input);return n;};
const inp=(placeholder,type='text')=>{const x=el('input');x.type=type;x.placeholder=placeholder;x.maxLength=160;return x;};
const sel=entries=>{const x=el('select');for(const [value,label] of entries){const o=el('option',label);o.value=value;x.append(o);}return x;};
const button=(label,fn,primary=false)=>{const b=el('button',label,primary?'evflow-primary':'evflow-secondary');b.type='button';b.onclick=fn;return b;};
const actions=(...xs)=>{const a=el('div',null,'evflow-actions');a.append(...xs);return a;};
const card=(...xs)=>{const x=el('article',null,'evflow-card oc-card');x.append(...xs);return x;};
const heading=(s,t)=>{const x=el('div',null,'oc-card-heading');x.append(el('h2',s),el('p',t));return x;};
const note=t=>el('p',t,'oc-note');
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const date=n=>new Date(n).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const safeArray=x=>Array.isArray(x)?x:[];
const profileLabel=p=>[p?.brand,p?.model||p?.name].filter(Boolean).join(' ')||'Your EV';
export function repairMatches(places,profile,kind){
 const qualified=safeArray(places).filter(p=>careMatches(p,profile));
 return qualified.filter(p=>kind==='basic'?true:p.kind==='service').sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity));
}
export function estimateSOH(rated,measured){
 if(typeof rated!=='number'||typeof measured!=='number'||!Number.isFinite(rated)||!Number.isFinite(measured)||rated<=0||measured<=0||measured>rated)return null;
 return Math.round(measured/rated*1000)/10;
}
export function validParkingPin(lat,lon){return typeof lat==='number'&&typeof lon==='number'&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;}
// Only retain a GPS fix explicitly supplied by the user-initiated parking action.
// A saved pin is an historical record, not vehicle telemetry.
export function makeParkingRecord({vehicle,label='',level='',note='',photo='',photoAt=null,gpsConsent=false,coords=null,at=Date.now()}={}){
 const place=String(label).trim(),pin=gpsConsent===true&&coords&&validParkingPin(coords.lat,coords.lon);
 if(!place&&!pin)return null;
 const safePhoto=typeof photo==='string'&&photo.length<1000000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo)?photo:'';
 return {vehicle,label:place||'Parked vehicle',level:String(level).trim(),note:String(note).trim(),at,locationSource:pin?'gps':'manual',...(pin?{lat:coords.lat,lon:coords.lon,accuracy:typeof coords.accuracy==='number'&&Number.isFinite(coords.accuracy)&&coords.accuracy>=0?coords.accuracy:null,fixAt:Number.isFinite(coords.fixAt)?coords.fixAt:at}:{}),photo:safePhoto,photoAt:safePhoto&&Number.isFinite(photoAt)?photoAt:null};
}

export function accessoryOptions(type='car'){return [...ACCESSORIES.filter(a=>a.types.includes(type)),...EV_PARTS_REFERENCES.map(p=>({id:p.id,name:p.title+' · '+(p.type==='bike'?'Scooter / bike':'E-rickshaw'),detail:p.features[0],area:p.area,condition:p.features.slice(1).join(' '),reference:p}))];}
// Stable illustrative samples, not manufacturer specifications or sensor readings.
export function demoBattery(profile,records){
 const type=profile?.type||'car';
 const [capacity,fullRange,soh,temp,cycles,age,warranty]=({
  car:[40,300,94,34,186,2,6],bike:[3.5,110,92,32,226,2,3],
  auto:[8,125,90,35,412,3,2],bus:[240,220,93,36,362,2,6],
  truck:[125,180,95,35,268,1,7]
 })[type]||[40,300,94,34,186,2,6];
 const key=[profile?.type??'',profile?.brand??'',profile?.model??''].join(':');
 const n=records?.[key],manual=Number.isInteger(n)&&n>=0&&n<=100;
 const charge=manual?n:78;
 return {capacity,fullCapacity:Math.round(capacity*soh)/100,soh,temp,cycles,age,warranty,charge,manual,range:Math.round(fullRange*charge/100)};
}
const recommendations={
 car:[['Tyres','Example tread wear','tyres','tyre'],['Cabin mats','Example cabin care','mats','mat'],['Dashcam','Example driver accessory','camera','dashcam'],['Charging connector','Example inlet inspection','charger','charging']],
 bike:[['Replacement tyres','Example tread wear','tyres','tyre'],['Charging connector','Example inlet inspection','charger','charging']],
 auto:[['Replacement tyres','Example tread wear','tyres','tyre'],['Cabin mats','Example floor protection','mats','mat'],['Charging connector','Example inlet inspection','charger','charging']],
 bus:[['Replacement tyres','Example tread wear','tyres','tyre'],['Dashcam','Example driver accessory','camera','dashcam'],['Charging connector','Example inlet inspection','charger','charging']],
 truck:[['Replacement tyres','Example tread wear','tyres','tyre'],['Dashcam','Example driver accessory','camera','dashcam'],['Charging connector','Example inlet inspection','charger','charging']]
};
export function partRecommendations(type='car'){return (recommendations[type]||recommendations.car).map(([title,detail,id,query],i)=>({title,detail,id,query,sampleScore:[72,83,89,94][i]}));}
// Preserve the supplied car cutaway pixels; the 94% shown is not the user's reading.
function accessoryReference(){
 const figure=el('figure',null,'oc-part-reference');figure.append(el('span','DEMO ILLUSTRATION · NOT YOUR VEHICLE DATA','oc-part-reference-badge'));
 const img=el('img');img.src='/assets/parts-references/evflow-xray-reference.webp';img.alt='Supplied EV car cutaway showing labelled battery, motor, inverter and cooling.';img.loading='lazy';figure.append(img,el('figcaption','Supplied car cutaway. Component labels and health values are illustrative, not live readings or a diagnosis.'));return figure;
}
function accessoryPreview(a,vehicleType){
 const figure=el('figure',null,'oc-part-preview'),visual=el('div',null,'oc-part-art');
 const ref=a.reference,photo=MARKET_PHOTOS[({camera:'part-dashcam',mats:'part-mats',tyres:'part-tyres',charger:vehicleType==='bike'?'part-bikecharger':'part-cable'})[a.id]];
 if(ref||photo){const img=el('img');img.src=ref?ref.partReference.image:'/assets/marketplace/'+photo.file;img.alt=(ref?'Supplied product reference photograph: ':'Related component reference photograph: ')+a.name;img.loading='lazy';visual.append(img);}else visual.append(el('p','No verified photograph for this accessory.','oc-note'));
 figure.append(visual);const caption=el('figcaption',a.area+' · '+(ref?'Supplied product photo; model fit not established.':photo?'Related component photo, not a model-specific fit.':'Exact vehicle fit must be confirmed.'));
 if(ref||photo){const source=el('a',ref?'Supplier listing ↗':'Photo source ↗');source.href=ref?ref.partReference.url:photo.source;source.target='_blank';source.rel='noopener noreferrer';caption.append(source);}figure.append(caption);return figure;
}
function batteryDashboard(d){
 const shell=card();shell.className+=' oc-health-dashboard';
 const top=el('div',null,'oc-health-head');top.append(el('h2','Battery Health'),el('span','Demo preview','evflow-tag'));shell.append(top);
 const summary=el('div',null,'oc-health-summary'),ring=el('div',null,'oc-health-ring');ring.setAttribute('style','--oc-soh:'+d.soh+'%');ring.setAttribute('role','img');ring.setAttribute('aria-label','Example battery state of health '+d.soh+' percent');
 ring.append(el('strong',d.soh+'%'),el('small','Sample healthy'));
 function metric(label,value,extra){const item=el('div',null,'oc-health-metric');item.append(el('span',label),el('strong',value));if(extra)item.append(el('small',extra));return item;}
 const hero=el('div',null,'oc-health-primary');hero.append(metric('Current charge',d.charge+'%',d.manual?'Manual profile value':'Demo value'),metric('Estimated range',d.range+' km','Illustrative estimate'));summary.append(ring,hero);shell.append(summary);
 const rows=el('div',null,'oc-health-grid');rows.append(metric('Battery temperature',d.temp+'°C'),metric('Original capacity',d.capacity+' kWh'),metric('Current full-charge capacity',d.fullCapacity+' kWh'),metric('Charge cycles',String(d.cycles)),metric('Battery age',d.age+' years'),metric('Warranty remaining',d.warranty+' years'));shell.append(rows,note('Example values for the selected vehicle category, not live telemetry, OEM specifications, warranty entitlement or a safe-to-drive assessment. Any current charge entered manually is shown separately from battery health.'));
 return shell;
}
export function renderOwnerCare(container,ctx,selection={}){
 const initialTab=LEGACY_TABS[selection.tab]||selection.tab;let active=TYPES.some(([id])=>id===initialTab)?initialTab:'repair',closed=false;const tabHistory=[],scroller=container.closest?.('#evflow-view');
 let jobKind=REPAIR_ISSUES.some(([id])=>id===selection.issue)?selection.issue:'battery';
 const navigate=id=>{if(active===id)return;tabHistory.push({active,scroll:scroller?.scrollTop||0});ctx.pushLocalNavigation?.();active=id;render();};
 ctx.registerBack?.(()=>{if(!tabHistory.length)return false;const prev=tabHistory.pop();active=prev.active;render();if(scroller)scroller.scrollTop=prev.scroll;return true;});
 const profile=ctx.getProfile?.(),vehicle=profileLabel(profile);
 const root=el('section',null,'owner-care');container.append(root);
 const header=el('header',null,'oc-hero');
 header.append(el('p','CARE FOR EVERY JOURNEY','evflow-kicker'),el('h1','EV Care','evflow-title'),el('p','A safer, simpler way to care for '+vehicle+' — service, battery records, parts and peace of mind.','evflow-intro'),el('span','Vehicle-specific guidance · No live telemetry','evflow-tag'));
 const tabs=el('nav',null,'oc-tabs');tabs.setAttribute('aria-label','EV Care categories');
 const panel=el('div',null,'oc-panel');root.append(header,tabs,panel);
 const get=()=>safeArray(ctx.read(KEY,[]));
 const add=(type,details)=>{
  const record={id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2),type,vehicle,at:Date.now(),details};
  if(!ctx.save(KEY,[record,...get()].slice(0,40))){ctx.toast('Could not save on this device.');return false;}
  ctx.toast('Saved locally. No provider has received this request.');return true;
 };
 const history=(types)=>{
  const rows=get().filter(x=>x.vehicle===vehicle&&types.includes(x.type));if(!rows.length)return;
  const x=card(el('h3','Your saved care records'),note('Local records only. No confirmed service, quotes, payment or provider actions.'));
  for(const r of rows){const row=el('div',null,'oc-record');row.append(el('strong',r.type),el('p',r.details),el('small',date(r.at)),actions(button('Remove',()=>{if(ctx.save(KEY,get().filter(x=>x.id!==r.id)))render();else ctx.toast('Could not remove the record.');})));x.append(row);}panel.append(x);
 };
 const requestForm=(title,type,placeholder,extra=[])=>{
  const form=el('form',null,'oc-form');const area=el('textarea');area.placeholder=placeholder;area.maxLength=500;area.required=true;area.rows=3;
  form.append(...extra,field('Details',area));const b=el('button','Save request draft','evflow-primary');b.type='submit';form.append(actions(b));
  form.onsubmit=ev=>{ev.preventDefault();const detail=extra.map(x=>{const i=x.querySelector('input,select');const value=i?.selectedOptions?.[0]?.textContent??i?.value??'';return value.trim()?x.dataset.label+': '+value.trim():'';}).filter(Boolean).join(' · ');if(add(type,[detail,area.value.trim()].filter(Boolean).join(' · ')))render();};
  return card(el('h3',title),note('Prepare a request to discuss with a qualified provider. This does not send anything.'),form);
 };
 const renderRepair=()=>{
  const block=card(heading('Service & repair','Explore care options for '+vehicle+'. Choose your concern, then find a nearby source-listed workshop.'));
  const issue=sel(REPAIR_ISSUES.map(([id,title])=>[id,title]));issue.value=jobKind;
  const offerGrid=el('div',null,'oc-service-grid');
  const description=el('div',null,'oc-service-focus');
  const results=el('div',null,'oc-results');
  let loading=typeof ctx.refreshCare==='function'&&!safeArray(ctx.getCare?.()).length;
  const offers={
   battery:{title:'Battery diagnosis',photo:profile?.type==='bike'?'part-bikebattery':'part-battery',jobs:['Battery warning and range-loss inspection','Technician-led capacity and BMS assessment']},
   motor:{title:'Motor & drivetrain',photo:profile?.type==='bike'?'part-hubmotor':'part-axle',jobs:['Drive-power warning inspection','Motor noise and drivetrain fault assessment']},
   inverter:{title:'Charging & electronics',photo:'part-inverter',jobs:['Power-electronics warning inspection','Charging inlet and charging-fault assessment']},
   basic:{title:'General maintenance',photo:'part-tyres',jobs:['Tyres, punctures and fitting','Routine mechanical or body care where supported']}
  };
  function placeCard(p){
   const x=el('section',null,'oc-place');
   x.append(el('span',p.kind==='service'?'Brand service centre':'General repair · Basic jobs','evflow-tag'),el('h3',p.name),el('p',p.address||'Address not listed'),el('small',Number.isFinite(p.distanceKm)?p.distanceKm.toFixed(1)+' km straight-line · '+(p.source||'Source-listed location'):(p.source||'Source-listed location')));
   const jobs=safeArray(p.jobs).filter(j=>typeof j==='string'&&j.trim());
   if(jobs.length){const list=el('ul',null,'oc-service-jobs');for(const j of jobs)list.append(el('li',j));x.append(el('strong','Listed services'),list);}
   else x.append(note('Specific supported jobs are not published. Ask before visiting.'));
   const a=actions(button('View / appointment',()=>ctx.openCare?.(p),true));
   if(p.sourceUrl&&/^https:\/\//i.test(p.sourceUrl)){const l=el('a','Original listing','evflow-secondary');l.href=p.sourceUrl;l.target='_blank';l.rel='noopener noreferrer';a.append(l);}x.append(a);return x;
  }
  const show=()=>{
   offerGrid.replaceChildren();description.replaceChildren();results.replaceChildren();
   for(const [id,title,icon] of REPAIR_ISSUES){
    const data=offers[id],photo=MARKET_PHOTOS[data.photo],tile=el('button',null,'oc-service-offer');tile.type='button';tile.setAttribute('aria-pressed',String(jobKind===id));
    const media=el('div',null,'oc-service-media');const img=el('img');img.src='/assets/marketplace/'+photo.file;img.alt='Related component reference: '+data.title;img.loading='lazy';media.append(img,el('span','Component reference','oc-service-photo-label'));
    const copy=el('div',null,'oc-service-copy');copy.append(el('span',icon,'oc-service-icon'),el('strong',data.title),el('small',title),el('span',id===jobKind?'Selected ✓':'Explore care →','oc-service-select'));tile.append(media,copy);
    tile.onclick=()=>{jobKind=id;issue.value=id;show();};offerGrid.append(tile);
   }
   const data=offers[jobKind],photo=MARKET_PHOTOS[data.photo];description.append(el('span','SERVICE GUIDE · NOT A DIAGNOSIS','evflow-tag'),el('h3',data.title),el('p',REPAIR_ISSUES.find(([id])=>id===jobKind)?.[3]));
   const jobs=el('ul',null,'oc-service-jobs');for(const j of data.jobs)jobs.append(el('li',j));description.append(jobs,note('Ask the provider about these jobs; this guide does not establish a fault or a workshop’s capabilities.'));
   const source=el('a','Component photo source ↗');source.href=photo.source;source.target='_blank';source.rel='noopener noreferrer';description.append(source);
   if(loading){results.append(el('p','Loading nearby service directory…','evflow-empty'));return;}
   const found=repairMatches(ctx.getCare?.(),profile,jobKind);
   const table=(label,desc,rows,empty)=>{const section=el('section',null,'oc-service-group');section.append(el('h3',label),note(desc));if(rows.length)for(const p of rows.slice(0,5))section.append(placeCard(p));else section.append(el('p',empty,'evflow-empty'));results.append(section);};
   table('Manufacturer-listed service centres','Selected brand and vehicle category · nearest directory results.',found.filter(p=>p.kind==='service'),'No matching manufacturer-listed centre in the currently loaded nearby area. Use the service map and select another area to expand your search; contact your manufacturer for additional centres.');
   if(jobKind==='basic')table('General repair shops','Basic repair listings only; specific jobs are shown as published.',found.filter(p=>p.kind==='repair'),'No nearby general repair listings loaded. Try another area on the service map.');
   else results.append(note('Electrical faults require a manufacturer-authorised or demonstrably qualified EV technician. General repair listings are not offered for high-voltage diagnosis or repair.'));
   results.append(note('Directory information only — contact the workshop to confirm model support, qualifications, hours, price and availability. EVFlow does not verify live workshop capacity.'));
  };issue.onchange=()=>{if(REPAIR_ISSUES.some(([id])=>id===issue.value)){jobKind=issue.value;show();}};show();
  let visitHistory;
  const scrollHistory=()=>visitHistory?.box.scrollIntoView?.({block:'start',behavior:'smooth'});
  block.append(field('What needs attention?',issue),offerGrid,description,results,actions(button('Service map',()=>{if(ctx.openCareMap)ctx.openCareMap(jobKind==='basic'?'basic':'electrical');else ctx.closeView?.();}),button('My appointments',scrollHistory,true)));panel.append(block);
  visitHistory=renderAppointmentHistory(panel,ctx);
  if(selection.focusHistory){selection={...selection,focusHistory:false};if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{if(!closed&&active==='repair'&&visitHistory.box.isConnected)scrollHistory();});else scrollHistory();}
  if(loading)Promise.resolve().then(()=>ctx.refreshCare()).catch(()=>{}).finally(()=>{loading=false;if(!closed&&active==='repair'&&block.isConnected!==false)show();});
 };
 const renderBattery=()=>{
  panel.append(batteryDashboard(demoBattery(profile,ctx.read('cf-battery-level-v1',{}))));
  const rated=inp('e.g. 50.3','number');rated.min='0.1';rated.max='700';rated.step='0.1';rated.required=true;
  const measured=inp('e.g. 47.5','number');measured.min='0.1';measured.max='700';measured.step='0.1';measured.required=true;
  const out=el('div',null,'oc-battery-status');out.setAttribute('role','status');
  const form=el('form',null,'oc-form');
  const result=()=>estimateSOH(Number(rated.value),Number(measured.value));
  form.append(field('Original usable capacity (kWh)',rated),field('Tested usable capacity (kWh)',measured));
  const calc=el('button','Calculate illustrative SOH','evflow-primary');calc.type='submit';
  const save=button('Save reported assessment',()=>{const value=result();if(value===null){ctx.toast('Enter valid capacity figures (tested ≤ original).');return;}if(add('Battery assessment','Estimated SOH '+value+'% from owner-entered tested capacity '+measured.value+' / '+rated.value+' kWh. Not a certified report.'))render();});
  form.append(actions(calc,save),out);
  form.onsubmit=ev=>{ev.preventDefault();const p=result();out.replaceChildren();if(p===null){out.append(el('p','Enter valid positive comparable usable capacities. Tested capacity cannot exceed original in this simple estimate.'));return;}
   const meter=el('progress');meter.max=100;meter.value=p;meter.setAttribute('aria-label','Illustrative estimated state of health');out.append(el('strong',p+'%','oc-stat'),meter,note('Capacity ratio only; not a certified diagnostic finding. Test conditions and OEM methodology matter.'));};
  panel.append(card(el('h3','Record an existing battery test'),note('Use values from a technician-approved capacity test only. EVFlow is not connected to your BMS.'),form));
  const service=sel([['soh','SOH report / certified capacity test'],['bms','BMS / cell-level diagnostics'],['calibration','OEM-approved calibration assessment'],['repair','Battery repair assessment'],['replace','Replacement assessment']]);
  panel.append(requestForm('Battery service request','Battery service','Enter relevant warning, existing report or service request. Do not open or work on a high-voltage battery.',[field('Inspection needed',service)]));history(['Battery assessment','Battery service']);
 };
 const renderParts=()=>{
  const opts=accessoryOptions(profile?.type||'car');
  const selector=sel(opts.map(a=>[a.id,a.name]));selector.value=opts[0]?.id||'';
  const preview=el('div',null,'oc-part-selection'),description=el('div',null,'oc-accessory-info');
  const shell=card(heading('Parts & accessories','Explore vehicle components and accessories. Supplier references include scooters and e-rickshaws; these are not confirmed to fit your '+vehicle+'.'),accessoryReference(),field('Accessory to explore',selector),preview,description);
  const shop=ref=>ctx.showFeature?.('explore',ref?{tab:'buy',buyKind:'parts',vehicle:ref.type,query:ref.title}:{tab:'buy',buyKind:'parts',vehicle:profile?.type||''});
  const update=()=>{const a=opts.find(x=>x.id===selector.value);if(!a)return;preview.replaceChildren(accessoryPreview(a,profile?.type));description.replaceChildren(el('h3',a.name),el('p',a.detail),note(a.condition));if(a.reference){const ref=a.reference;description.append(el('span','Supplier reference · Compatibility unverified','evflow-tag'),note(Number.isFinite(ref.price)?money(ref.price)+' supplier listing snapshot (31 Dec 2026). Stock and pricing may change.':'Supplier pricing varies; confirm exact quote and minimum order.'));}description.append(actions(button('Explore spare parts',()=>shop(a.reference),true)));};
  selector.onchange=update;update();panel.append(shell);
  const rec=card(heading('Recommended for '+vehicle,'Vehicle-specific example suggestions based on your selected category. No sensor-linked diagnosis.'),el('span','Demo suggestions','evflow-tag'));
  const rows=el('div',null,'oc-recommendation-grid');
  for(const r of partRecommendations(profile?.type||'car')){
   const tile=el('section',null,'oc-recommendation'),meter=el('progress');meter.max=100;meter.value=r.sampleScore;meter.setAttribute('aria-label','Illustrative sample condition score '+r.sampleScore+'%');
   tile.append(el('h3',r.title),el('p',r.detail),el('strong',r.sampleScore+'% sample condition'),meter,actions(button('Browse spare parts',()=>shop(),true)));rows.append(tile);
  }
  rec.append(rows,note('All numbers are example data; they do not establish actual part health, suitability or a need to replace anything. Confirm part specifications for your exact model.'),actions(button('Shop spares & accessories',()=>shop(),true)));panel.append(rec);
 };
 const renderCycle=()=>{
  const grid=el('div',null,'oc-three');for(const [title,icon,desc] of [['Battery buy-back','₹','Request an assessment and valuation from a qualified operator.'],['Exchange','↔','Ask whether an eligible replacement or trade-in is offered.'],['Recycling & second life','♻','Only authorised recyclers or qualified second-life integrators should assess retired batteries.']])grid.append(card(el('strong',icon,'oc-icon'),el('h3',title),el('p',desc)));
  const kind=sel([['buyback','Buy-back assessment'],['exchange','Exchange / replacement'],['recycle','Authorised recycling'],['second-life','Second-life suitability assessment']]);
  panel.append(grid,requestForm('Prepare a battery lifecycle request','Battery lifecycle','Describe the battery and request. A provider must confirm eligibility and safe handling.',[field('Service needed',kind)]),note('Do not transport or handle a damaged battery yourself. Seek manufacturer/qualified assistance. No recycler partner or valuation is currently verified.'));history(['Battery lifecycle']);
 };
 const parkingCameraCard=(record)=>{
  const camera=card(heading('Around your EV','See the parking-area reference you saved. Live video and security events require a compatible, authorised vehicle camera.'));
  if(record?.vehicle===vehicle&&typeof record.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(record.photo)){
   const img=el('img');img.className='oc-parking-photo';img.src=record.photo;img.alt='Parking surroundings photo you added';camera.append(img,el('span','STILL REFERENCE · NOT LIVE','evflow-tag'),note('Added '+date(record.photoAt||record.at)+'. This image does not show what is happening now.'));
  }
  const stage=el('div',null,'oc-camera-offline');stage.append(el('span','▣','oc-camera-icon'),el('strong','Live view unavailable'),el('small','No authorised vehicle camera connected'));
  const live=button('View live surroundings',()=>{},true);live.disabled=true;live.title='Requires an authorised compatible vehicle camera API';
  const alerts=button('Enable theft / unusual activity alerts',()=>{});alerts.disabled=true;alerts.title='Requires authorised vehicle camera and event integration';
  camera.append(stage,actions(live,alerts),note('Monitoring and alerts are inactive. EVFlow will require a supported vehicle/dashcam, the manufacturer’s or camera provider’s remote-view API, and your explicit access approval. No camera or background location is activated by this page.'));
  return camera;
 };
 const renderParking=()=>{
  const record=ctx.read(PARK,null),b=card(heading('Find my EV','When you park and leave your vehicle, mark its position now. Find the same safe parking point later.'));
  if(record&&record.vehicle===vehicle){
   const saved=el('div',null,'oc-park-saved');saved.append(el('span','PARKING SPOT SAVED · LAST KNOWN','evflow-tag'),el('h3',record.label||'Saved parking spot'),note([record.level&&'Level: '+record.level,record.note,'Marked '+date(record.at)].filter(Boolean).join(' · ')));
   if(validParkingPin(record.lat,record.lon)){const map=el('a','Open saved pin on map','evflow-secondary');map.href='https://www.openstreetmap.org/?mlat='+encodeURIComponent(record.lat)+'&mlon='+encodeURIComponent(record.lon)+'#map=19/'+encodeURIComponent(record.lat)+'/'+encodeURIComponent(record.lon);map.target='_blank';map.rel='noopener noreferrer';saved.append(note('GPS pin'+(typeof record.accuracy==='number'?' · approx. ±'+Math.round(record.accuracy)+' m':'')+' · last position recorded '+date(record.fixAt||record.at)+'. Not live.'),actions(map));}
   else saved.append(note('Manual parking location. No GPS coordinates stored.'));
   saved.append(actions(button('I’m back · clear parking spot',()=>{if(ctx.save(PARK,null)){ctx.toast('Parking spot cleared.');render();}else ctx.toast('Could not clear saved spot.');})));b.append(saved);
  }
  const location=el('p','GPS is optional. By default no coordinates will be requested or stored.','oc-note');location.setAttribute('role','status');
  const useGPS=el('input');useGPS.type='checkbox';
  const consent=el('label',null,'oc-gps-consent');consent.append(useGPS,el('span','Use my current GPS position when I mark this parking spot. One location fix only.'));
  const label=inp('e.g. Mall parking, west entrance'),level=inp('e.g. B2, section C'),desc=inp('e.g. next to lift 3');
  const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';
  const fileStatus=note('Optional: add a photo of the parking area. It is a saved reference, not live video. Max 8 MB input, resized locally.');
  let photo='',photoAt=null,photoSeq=0,processing=false,locating=false;
  const form=el('form',null,'oc-form'),save=el('button','Mark parked & leave','evflow-primary');save.type='submit';
  const refresh=()=>{save.disabled=processing||locating;save.textContent=locating?'Marking parking location…':'Mark parked & leave';};
  useGPS.onchange=()=>{location.textContent=useGPS.checked?'GPS permission will be requested only when you mark this parking spot.':'GPS is optional. By default no coordinates will be requested or stored.';};
  file.onchange=async()=>{photo='';photoAt=null;const token=++photoSeq,f=file.files?.[0];processing=false;refresh();if(!f)return;if(f.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type)){fileStatus.textContent='Please choose a JPEG, PNG or WebP up to 8 MB.';file.value='';return;}processing=true;refresh();const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();if(token!==photoSeq)return;const size=Math.min(1,720/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*size));c.height=Math.max(1,Math.round(img.naturalHeight*size));c.getContext('2d').drawImage(img,0,0,c.width,c.height);photo=c.toDataURL('image/jpeg',.72);photoAt=Date.now();fileStatus.textContent='Reference photo ready; original metadata removed during re-encoding.';}catch{if(token===photoSeq)fileStatus.textContent='Unable to process this photo.';}finally{URL.revokeObjectURL(url);if(token===photoSeq){processing=false;refresh();}}};
  form.append(field('Parking place / description (required without GPS)',label),field('Level / zone',level),field('Landmark',desc),consent,location,field('Parking-area reference photo',file),fileStatus,actions(save),note('Mark only while safely parked near the vehicle. Automatic detection of leaving the EV needs authorised vehicle/Bluetooth integration; this web app does not detect it.'));
  form.onsubmit=ev=>{
   ev.preventDefault();if(processing||locating)return;
   const draft={vehicle,label:label.value,level:level.value,note:desc.value,photo,photoAt,gpsConsent:useGPS.checked};
   const finish=(coords=null)=>{if(closed||!form.isConnected)return;locating=false;refresh();const next=makeParkingRecord({...draft,coords,at:Date.now()});if(!next){location.textContent='Enter a parking description or choose GPS to mark your spot.';return;}if(ctx.save(PARK,next)){ctx.toast('Parking spot marked locally.');render();}else ctx.toast('Storage unavailable or full. Try saving without a photo.');};
   if(!useGPS.checked){finish();return;}
   if(!navigator.geolocation){location.textContent='GPS unavailable. Uncheck GPS and use a parking description.';return;}
   locating=true;refresh();location.textContent='Waiting for your one-time location permission…';
   navigator.geolocation.getCurrentPosition(pos=>{if(closed||!form.isConnected)return;const {latitude,longitude,accuracy}=pos.coords;if(!useGPS.checked){locating=false;refresh();location.textContent='GPS consent removed. Mark again without GPS.';return;}if(!validParkingPin(latitude,longitude)){locating=false;refresh();location.textContent='Invalid GPS location returned. Try again or save manually.';return;}finish({lat:latitude,lon:longitude,accuracy,fixAt:pos.timestamp});},()=>{if(closed||!form.isConnected)return;locating=false;refresh();location.textContent='Location unavailable or permission denied. Uncheck GPS and save a description, or try again.';},{enableHighAccuracy:true,timeout:12000,maximumAge:0});
  };b.append(form);panel.append(b,parkingCameraCard(record));
 };
 const renderSafety=()=>{
  panel.append(card(heading('Vehicle safety & alerts','EVFlow cannot confirm whether your EV is locked, moving or protected. The selected vehicle is not connected.')));
  const checks=[['Live location','Requires a verified vehicle connection and owner permission.'],['Lock status / remote lock','No manufacturer-authorised control connected.'],['Movement and towing alerts','Requires authorised real-time telemetry.'],['Theft / unusual activity / geofence alerts','Requires authorised vehicle security-event and location feeds. No monitoring or alert delivery is active.']];
  const x=el('div',null,'oc-two');for(const [title,desc] of checks)x.append(card(el('span','NOT CONNECTED','evflow-tag'),el('h3',title),el('p',desc)));panel.append(x,card(el('h3','Use your vehicle’s authorised app or emergency contact'),note('Use official manufacturer services for actual lock/location and security features. In suspected theft or danger, contact local authorities. EVFlow does not dispatch help.'),actions(button('Ask assistance',()=>ctx.showFeature?.('assistance')))));
 };
 const render=()=>{
  tabs.replaceChildren();panel.replaceChildren();
  for(const [id,label,icon] of TYPES){const t=el('button',null,'oc-tab');t.type='button';t.append(el('span',icon),el('span',label));t.setAttribute('aria-pressed',String(active===id));t.onclick=()=>navigate(id);tabs.append(t);}
  ({repair:renderRepair,battery:()=>{renderBattery();renderCycle();},parts:renderParts,parking:()=>{renderParking();renderSafety();}})[active]();
 };render();
 return ()=>{closed=true;};
}
