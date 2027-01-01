// Operator commercial controls are a local prototype, not published tariffs or reservations.
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const clean=(v,max)=>String(v??'').trim().slice(0,max);
const num=v=>v==null||String(v).trim()===''?NaN:Number(v);
const validDate=date=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;const t=new Date(date+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===date;};
const categories=['car','bike','auto','bus','all'];
const facilityTypes=['Hotel / rooms','Restaurant / café','Mini-mart','Rest area'];
const makeId=()=>globalThis.crypto?.randomUUID?.()??'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const stationName=s=>s.name||s.title||s.id;
const stationIds=stations=>new Set(stations.map(s=>String(s.id)));
const dailyDate=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const demoStationLabel=s=>s.demo?stationName(s):'Example linked to '+stationName(s);
const businessStations=ctx=>{const listed=(ctx.stations??[]).filter(s=>s.id!=null);return listed.length?listed:(ctx.demoStations??[]).filter(s=>s.id!=null&&s.demo===true);};
const unitLabel=kind=>({'Hotel / rooms':'rooms','Restaurant / café':'tables','Mini-mart':'pickup slots','Rest area':'spaces'}[kind]??'units');
const facilityPhotos={'Hotel / rooms':['hotel','Illustrative hotel bedroom'],'Restaurant / café':['restaurant','Illustrative modern restaurant'],'Mini-mart':['market','Illustrative mini-mart'],'Rest area':['lounge','Illustrative resting lounge']};
export function seedOperatorBusiness(ctx){
 const stations=businessStations(ctx),provider=ctx.provider;
 if(!stations.length)return {};
 const linked=i=>String(stations[i%stations.length].id);
 const base=(id,i)=>({id:'sample-'+id,provider,stationId:linked(i),sample:true});
 const plans=[
  {...base('ride',0),name:'Daily Rider',vehicle:'bike',allowance:30,fee:349,overage:14.5,active:true,enrolled:28,usage:19.4},
  {...base('auto',1),name:'Auto Pro',vehicle:'auto',allowance:100,fee:1299,overage:15.5,active:true,enrolled:16,usage:83},
  {...base('car',2),name:'City Drive',vehicle:'car',allowance:150,fee:1999,overage:16.5,active:true,enrolled:12,usage:162},
  {...base('fleet',0),name:'Depot Flex',vehicle:'bus',allowance:500,fee:6499,overage:17,active:false,enrolled:0,usage:338}
 ];
 const facilities=[
  {...base('rooms',0),name:'Sample stay rooms',kind:'Hotel / rooms',capacity:12,rate:1499,open:true},
  {...base('tables',1),name:'Sample charge café',kind:'Restaurant / café',capacity:18,rate:299,open:true},
  {...base('shop',2),name:'Sample mini-mart',kind:'Mini-mart',capacity:24,rate:0,open:true},
  {...base('rest',0),name:'Sample rest lounge',kind:'Rest area',capacity:10,rate:0,open:true}
 ];
 const today=dailyDate(),tomorrow=dailyDate(1);
 const request=(id,fac,date,q,arrival,status='reserved-demo')=>({id:'sample-booking-'+id,provider,facilityId:'sample-'+fac,date,quantity:q,arrival,status,sample:true});
 const requests=[
  request('101','rooms',today,3,'14:00'),request('102','rooms',today,2,'16:00'),request('103','rooms',tomorrow,4,'15:00'),
  request('104','tables',today,5,'12:30'),request('105','tables',today,3,'18:00'),request('106','tables',tomorrow,4,'19:30'),
  request('107','shop',today,6,'10:00'),request('108','rest',today,4,'11:00'),request('109','tables',today,2,'20:00','cancelled-demo')
 ];
 const savedFacilities=ctx.state?.operatorFacilityDrafts;
 return {operatorSubscriptionDrafts:plans,operatorFacilityDrafts:facilities,operatorFacilityRequests:Array.isArray(savedFacilities)?requests.filter(r=>savedFacilities.some(f=>f.id===r.facilityId&&f.provider===provider)):requests};
}
export function validateOperatorOffer(v,stations=[]){
 const name=clean(v.name,80),stationId=String(v.stationId??''),discount=num(v.discount),start=String(v.start??''),end=String(v.end??'');
 if(!name||!finite(discount,1,100)||!categories.includes(v.vehicle)||!stationIds(stations).has(stationId)||!/^\d{2}:\d{2}$/.test(start)||!/^\d{2}:\d{2}$/.test(end)||start===end||Number(start.slice(0,2))>23||Number(end.slice(0,2))>23||Number(start.slice(3))>59||Number(end.slice(3))>59)throw Error('Enter an offer name, a station, discount from 1–100%, and different valid start/end times.');
 return {name,stationId,discount,vehicle:v.vehicle,start,end,active:!!v.active};
}
export function validateOperatorPlan(v,stations=[]){
 const name=clean(v.name,80),stationId=String(v.stationId??''),allowance=num(v.allowance),fee=num(v.fee),overage=num(v.overage);
 if(!name||!stationIds(stations).has(stationId)||!categories.includes(v.vehicle)||!finite(allowance,1,100000)||!finite(fee,0,1e7)||!finite(overage,0,500))throw Error('Enter a plan name, station, customer type, monthly kWh allowance and valid fees.');
 return {name,stationId,vehicle:v.vehicle,allowance,fee,overage,active:!!v.active};
}
export function calculatePlanUsage(plan,used){
 if(!finite(used,0,1e6)||!finite(plan?.allowance,1,100000)||!finite(plan?.fee,0,1e7)||!finite(plan?.overage,0,500))throw Error('Enter valid consumption.');
 const covered=Math.min(used,plan.allowance),remaining=Math.max(plan.allowance-used,0),extra=Math.max(used-plan.allowance,0);
 return {covered,remaining,extra,estimatedTotal:plan.fee+extra*plan.overage};
}
export const FACILITY_PHOTO_LIMIT=3,FACILITY_PHOTO_LENGTH=120000;
export function facilityPhotoList(value){
 return (Array.isArray(value)?value:[]).filter(x=>typeof x==='string'&&x.length<=FACILITY_PHOTO_LENGTH&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x)).slice(0,FACILITY_PHOTO_LIMIT);
}
export async function prepareFacilityPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||!Number.isFinite(file.size)||file.size<=0||file.size>12*1024*1024)throw Error('Choose a JPEG, PNG or WebP image up to 12 MB.');
 const url=URL.createObjectURL(file);
 try {
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('Photo dimensions are too large.');
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
  if(!context)throw Error('Photo preparation is unavailable on this device.');
  for(const size of [960,720,540,400,280]){
   const factor=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.72);if(facilityPhotoList([data]).length)return data;
  }
  throw Error('Photo could not be compressed. Choose a smaller image.');
 } finally{URL.revokeObjectURL(url);}
}
export function validateOperatorFacility(v,stations=[]){
 const name=clean(v.name,80),stationId=String(v.stationId??''),capacity=num(v.capacity),rate=num(v.rate);
 if(!name||!stationIds(stations).has(stationId)||!facilityTypes.includes(v.kind)||!Number.isInteger(capacity)||!finite(capacity,1,10000)||!finite(rate,0,1e7))throw Error('Enter a facility name, station, type, positive capacity and valid price.');
 return {name,stationId,kind:v.kind,capacity,rate,open:!!v.open,...(v.photos!==undefined?{photos:facilityPhotoList(v.photos)}:{})};
}
export function facilityCapacityAt(facility,requests,date){
 const booked=requests.filter(r=>r.facilityId===facility.id&&r.date===date&&r.status==='reserved-demo').reduce((sum,r)=>sum+r.quantity,0);
 return Math.max(0,facility.capacity-booked);
}
export function validateFacilityRequest(v,facility,requests){
 const quantity=num(v.quantity),date=String(v.date??'');
 if(!facility?.open||!validDate(date)||!Number.isInteger(quantity)||quantity<1||quantity>facilityCapacityAt(facility,requests,date))throw Error('Choose an open demo facility, date and quantity within its daily remaining capacity.');
 const arrival=String(v.arrival??'');
 if(arrival&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(arrival))throw Error('Enter a valid arrival time.');
 return {facilityId:facility.id,date,quantity,...(arrival?{arrival}:{}),status:'reserved-demo'};
}
function section(title,desc){const el=node('section',null,'opbiz-card');el.append(node('h3',title),node('p',desc,'opbiz-muted'));return el;}
function button(label,fn,cls='opbiz-button'){const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;}
function inputField(label,type,value,options={}){
 const w=node('label',label,'opbiz-field'),i=node('input');i.type=type;i.value=value??'';i.required=true;Object.entries(options).forEach(([k,v])=>i[k]=v);w.append(i);return [w,i];
}
function selectField(label,options,value){
 const w=node('label',label,'opbiz-field'),i=node('select');i.required=true;
 for(const [v,t] of options){const o=node('option',t);o.value=v;i.append(o);}
 if(value!=null)i.value=value;w.append(i);return [w,i];
}
function formFor(title,detail,fields,onSubmit,action='Save draft'){
 const c=section(title,detail),form=node('form',null,'opbiz-form'),grid=node('div',null,'opbiz-grid'),inputs={},msg=node('p','','opbiz-error');msg.setAttribute('role','status');
 for(const [k,[w,i]] of fields){grid.append(w);inputs[k]=i;}
 const save=node('button',action,'opbiz-button');save.type='submit';form.append(grid,save,msg);c.append(form);
 form.onsubmit=e=>{e.preventDefault();try{onSubmit(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])));}catch(err){msg.textContent=err.message;}};
 return c;
}
const nameField=v=>inputField('Name','text',v,{maxLength:80});
const numberField=(label,v,min,max,step=1)=>inputField(label,'number',v,{min,max,step});
const vehicleField=v=>selectField('Vehicle category',categories.map(k=>[k,k==='all'?'All EVs':k[0].toUpperCase()+k.slice(1)]),v);
const stationField=(stations,v)=>selectField('Station',stations.map(s=>[String(s.id),demoStationLabel(s)]),v);
const price=(ctx,n)=>ctx.money?ctx.money(n):'₹'+Number(n).toLocaleString('en-IN');
const stateRows=(ctx,key)=>Array.isArray(ctx.state?.[key])?ctx.state[key]:(seedOperatorBusiness(ctx)[key]??[]);
const rowsFor=(ctx,key)=>stateRows(ctx,key).filter(x=>x.provider===ctx.provider);
const replace=(ctx,key,existing,next)=>{
 const rows=stateRows(ctx,key),replacement=next?{...next,id:existing?.id??makeId(),provider:ctx.provider}:null;
 let found=false;const updated=rows.flatMap(x=>{if(x.provider!==ctx.provider||x.id!==existing?.id)return [x];found=true;return replacement?[replacement]:[];});
 if(!found&&replacement)updated.push(replacement);
 return ctx.update({[key]:updated});
};
function recordCard(title,desc,enabled,actions,statusLabel){
 const c=node('article',null,'opbiz-record'),heading=node('div',null,'opbiz-record-header'),status=node('span',statusLabel||(enabled?'ENABLED':'DRAFT / PAUSED'),'opbiz-pill'+(enabled?' active':''));
 heading.append(node('strong',title),status);c.append(heading,node('p',desc,'opbiz-muted'));const a=node('div',null,'opbiz-actions');a.append(...actions);c.append(a);return c;
}
function renderOffers(root,ctx,stations){
 const key='operatorOfferDrafts',rows=rowsFor(ctx,key),editArea=node('div'),list=section('Your offer drafts','Change local demo discounts before they could become customer-facing. Nothing is published.');
 const maker=(old={})=>formFor(old.id?'Edit offer':'Create a charging offer','Try off-peak discounts, driver discounts or quiet-hour promotions. End before start means the window crosses midnight.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['vehicle',vehicleField(old.vehicle??'all')],['discount',numberField('Discount (%)',old.discount??10,1,100)],['start',inputField('Start time','time',old.start??'22:00')],['end',inputField('End time','time',old.end??'06:00')],
 ],v=>replace(ctx,key,old,{...validateOperatorOffer({...v,active:old.active},stations)}));
 editArea.append(maker());root.append(editArea);
 for(const row of rows){list.append(recordCard(row.name,`${row.discount}% · ${row.vehicle} · ${demoStationLabel(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})} · ${row.start}–${row.end}`,row.active,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),
 button(row.active?'Pause':'Enable',()=>replace(ctx,key,row,{...row,active:!row.active})),
 button('Delete draft',()=>replace(ctx,key,row,null),'opbiz-secondary')
 ]));}
 if(!rows.length)list.append(node('p','No discount drafts yet. Add one for a listed station.','opbiz-empty'));root.append(list);
}
function metricGrid(items){
 const grid=node('div',null,'opbiz-metric-grid');
 for(const [label,value] of items){const card=node('div',null,'opbiz-metric');card.append(node('small',label),node('strong',value));grid.append(card);}
 return grid;
}
function renderPlans(root,ctx,stations){
 const key='operatorSubscriptionDrafts',rows=rowsFor(ctx,key),editArea=node('div'),list=section('Subscription allowances','A flexible energy allowance is measured in kWh, not a count of full charges. Draft plans do not enroll users.');
 const active=rows.filter(r=>r.active),enrolled=active.reduce((a,r)=>a+(r.enrolled??0),0);
 root.append(metricGrid([['Active plans',String(active.length)],['Enrollments',String(enrolled)],['Monthly plan fees',price(ctx,active.reduce((a,r)=>a+(r.enrolled??0)*r.fee,0))]]));
 const maker=(old={})=>formFor(old.id?'Edit monthly plan':'Create monthly subscription draft','Example prices and local draft only. Set a monthly allowance, fee, and overage; nothing is published or charged.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['vehicle',vehicleField(old.vehicle??'auto')],['allowance',numberField('Monthly allowance (kWh)',old.allowance??100,1,100000,.1)],['fee',numberField('Example monthly fee (₹)',old.fee??1300,0,1e7,.01)],['overage',numberField('Example overage (₹/kWh)',old.overage??16,0,500,.01)]
 ],v=>replace(ctx,key,old,{...old,...validateOperatorPlan({...v,active:old.active},stations)}));
 editArea.append(maker());root.append(editArea);
 for(const row of rows){
 const c=recordCard(row.name,`${row.allowance} kWh/month · ${price(ctx,row.fee)} base fee · ${price(ctx,row.overage)}/kWh overage · ${row.vehicle} · ${demoStationLabel(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})}`,row.active,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),button(row.active?'Pause':'Enable',()=>replace(ctx,key,row,{...row,active:!row.active})),button('Delete draft',()=>replace(ctx,key,row,null),'opbiz-secondary')]);
 const [w,i]=numberField('Monthly usage (kWh)',row.usage??row.allowance,0,1000000,.1),result=node('p','','opbiz-muted');result.setAttribute('aria-live','polite');
 function calc(){try{const t=calculatePlanUsage(row,i.value===''?NaN:Number(i.value));result.textContent=`Covered ${t.covered.toFixed(1)} kWh · Remaining ${t.remaining.toFixed(1)} kWh · Overage ${t.extra.toFixed(1)} kWh · Example total ${price(ctx,t.estimatedTotal)}`;}catch(e){result.textContent=e.message;}}i.oninput=calc;calc();c.append(node('p',`Enrollments: ${row.enrolled??0} · ${price(ctx,(row.enrolled??0)*row.fee)} monthly fees`,'opbiz-muted'),w,result);list.append(c);
 }
 if(!rows.length)list.append(node('p','No monthly plans yet. Create a draft to preview allowance use.','opbiz-empty'));root.append(list);
}
function hasOverbookedDay(id,capacity,requests){
 const usedByDate=new Map();
 for(const r of requests){if(r.facilityId!==id||r.status!=='reserved-demo')continue;const used=(usedByDate.get(r.date)??0)+r.quantity;if(used>capacity)return true;usedByDate.set(r.date,used);}
 return false;
}
function facilityPhotoGallery(photos,onRemove){
 const gallery=node('div',null,'opbiz-photo-gallery');
 facilityPhotoList(photos).forEach((photo,index)=>{
  const figure=node('figure',null,'opbiz-photo-tile'),img=node('img');img.src=photo;img.alt='Facility photo '+(index+1);img.loading='lazy';img.decoding='async';figure.append(img);
  if(onRemove){const remove=button('Remove',()=>onRemove(index),'opbiz-secondary');remove.setAttribute('aria-label','Remove facility photo '+(index+1));figure.append(remove);}
  gallery.append(figure);
 });
 return gallery;
}
function facilityPhotoField(existing){
 let photos=facilityPhotoList(existing),processing=false;
 const wrap=node('fieldset',null,'opbiz-photo-field'),file=node('input'),preview=node('div'),message=node('p','','opbiz-muted');
 file.type='file';file.accept='image/jpeg,image/png,image/webp';file.multiple=true;file.setAttribute('aria-label','Add facility photos');message.setAttribute('role','status');
 function redraw(){
  preview.replaceChildren(facilityPhotoGallery(photos,i=>{if(processing)return;photos=photos.filter((_,j)=>i!==j);message.textContent='Photo removed.';redraw();}));
  file.disabled=processing||photos.length>=FACILITY_PHOTO_LIMIT;
 }
 file.onchange=async()=>{
  const chosen=Array.from(file.files||[]);file.value='';if(!chosen.length||processing)return;
  processing=true;redraw();message.textContent='Preparing photos…';
  const available=FACILITY_PHOTO_LIMIT-photos.length,errors=[];let added=0;
  if(chosen.length>available)errors.push('Choose up to '+available+' more photos.');
  for(const image of chosen.slice(0,available)){
   try{photos.push(await prepareFacilityPhoto(image));added++;}catch(err){errors.push(err.message||'Unable to read photo.');}
  }
  processing=false;message.textContent=[added?added+' photo'+(added===1?'':'s')+' ready.':'',...new Set(errors)].filter(Boolean).join(' ');redraw();
 };
 wrap.append(node('legend','Facility photos'),node('p','Add up to 3 JPEG, PNG or WebP photos (12 MB each). Images are compressed and saved on this device only.','opbiz-muted'),file,preview,message);redraw();
 return [wrap,{get value(){if(processing)throw Error('Wait until photos finish preparing before saving.');return photos.slice();}}];
}
function renderFacilities(root,ctx,stations){
 const key='operatorFacilityDrafts',rqKey='operatorFacilityRequests',rows=rowsFor(ctx,key),requests=rowsFor(ctx,rqKey),editArea=node('div'),list=section('Facility inventory','Stock examples are illustrative; uploaded photos stay on this device and are not verified or published.');
 const today=dailyDate(),available=rows.filter(r=>r.open).reduce((sum,r)=>sum+facilityCapacityAt(r,requests,today),0),reserved=requests.filter(r=>r.date===today&&r.status==='reserved-demo');
 root.append(metricGrid([['Open facilities',String(rows.filter(r=>r.open).length)],['Reservations today',String(reserved.length)],['Available capacity today',String(available)]]));
 const maker=(old={})=>formFor(old.id?'Edit facility':'Add a facility draft','Manage example rooms, dining, shop pickup or rest spaces. Rates and capacity are unverified demo values; changes stay on this device.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['kind',selectField('Facility type',facilityTypes.map(k=>[k,k]),old.kind)],['capacity',numberField('Daily capacity (units)',old.capacity??10,1,10000)],['rate',numberField('Example price per unit (₹)',old.rate??0,0,1e7,.01)],['photos',facilityPhotoField(old.photos)]
 ],v=>{const next=validateOperatorFacility({...v,open:old.open??true},stations);if(old.id&&hasOverbookedDay(old.id,next.capacity,requests))throw Error('Reduce or cancel demo reservations before lowering capacity.');if(replace(ctx,key,old,{...old,...next})===false)throw Error('Unable to save the facility. Device storage may be full; remove some photos and retry.');});
 editArea.append(maker());root.append(editArea);
 for(const row of rows){
 const c=recordCard(row.name,`${row.kind} · ${row.capacity} ${unitLabel(row.kind)}/day · ${price(ctx,row.rate)}/unit · ${demoStationLabel(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})}`,row.open,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),button(row.open?'Close':'Open',()=>replace(ctx,key,row,{...row,open:!row.open})),button('Delete draft',()=>{if(requests.some(r=>r.facilityId===row.id&&r.status==='reserved-demo')){const msg=node('p','Cancel outstanding demo reservations before deleting this facility.','opbiz-error');list.append(msg);return;}replace(ctx,key,row,null);},'opbiz-secondary')
 ]);
 const ownPhotos=facilityPhotoList(row.photos),photo=facilityPhotos[row.kind];
 if(ownPhotos.length){const album=node('div',null,'opbiz-facility-album');album.append(facilityPhotoGallery(ownPhotos),node('small','Photos added on this device','opbiz-muted'));c.append(album);}
 else if(photo&&row.sample){const figure=node('figure',null,'opbiz-photo'),img=node('img');img.src='/facility-images/'+photo[0]+'.webp';img.alt=photo[1];img.loading='lazy';img.width=800;img.height=500;figure.append(img,node('figcaption','Stock example image · not the listed company’s property'));c.append(figure);}else c.append(node('p','No facility photos added.','opbiz-muted'));
 const remaining=facilityCapacityAt(row,requests,today),booked=row.capacity-remaining;
 const occupancy=node('div',null,'opbiz-occupancy');occupancy.append(node('strong',`Today · ${booked} booked / ${row.open?remaining:0} available ${unitLabel(row.kind)}`),node('small',row.open?`${row.capacity} total daily capacity`:'Closed'));
 const bar=node('progress');bar.max=row.capacity;bar.value=booked;bar.setAttribute('aria-label',`Booked ${unitLabel(row.kind)} today`);occupancy.append(bar);c.append(occupancy);list.append(c);}
 if(!rows.length)list.append(node('p','Add demo rooms, café tables, mini-mart pickup slots or resting spaces.','opbiz-empty'));root.append(list);
 if(rows.some(r=>r.open)){
 root.append(formFor('Record reservation','No customer name, contact information, payment or real booking is collected.',[
 ['facilityId',selectField('Facility',rows.filter(r=>r.open).map(r=>[r.id,r.name]))],['date',inputField('Reservation date','date',/^\d{4}-\d{2}-\d{2}$/.test(today)?today:new Date().toISOString().slice(0,10))],['arrival',inputField('Arrival time','time','12:00')],['quantity',numberField('Rooms, tables or spaces requested',1,1,10000)]
 ],v=>replace(ctx,rqKey,null,validateFacilityRequest(v,rows.find(r=>r.id===v.facilityId),requests)),'Record local reservation'));
 }
 const res=section('Reservation register','Review local reservation entries and cancel to release example capacity. No operator or traveler is notified.');
 for(const r of requests){const facility=rows.find(x=>x.id===r.facilityId);const active=r.status==='reserved-demo';const card=recordCard(facility?.name??'Removed draft',`${r.id.startsWith('sample-booking-')?'Booking '+r.id.slice(-3)+' · ':''}${r.date}${r.arrival?' at '+r.arrival:''} · ${r.quantity} ${unitLabel(facility?.kind)} · ${active?'Local reservation':'Cancelled locally'}`,active,active?[button('Cancel reservation',()=>replace(ctx,rqKey,r,{...r,status:'cancelled-demo'}))]:[button('Remove entry',()=>replace(ctx,rqKey,r,null),'opbiz-secondary')],active?'RESERVED':'CANCELLED');if(r.status==='cancelled-demo'){const message=node('p',r.quantity+' '+unitLabel(facility?.kind)+' released in the sample inventory. No real booking changed.','opbiz-muted');message.setAttribute('role','status');card.append(message);}res.append(card);}
 if(!requests.length)res.append(node('p','No reservations yet.','opbiz-empty'));root.append(res);
}
export function renderOperatorBusiness(root,ctx,sectionId){
 const headings={offers:['Offers','Create discount drafts to use idle station capacity.'],subscriptions:['Subscription plans','Create monthly flexible kWh allowances for frequent drivers.'],facilities:['Facilities control & management','Organise amenity inventory and sample reservations.']};
 if(!headings[sectionId])return;
 const [title,description]=headings[sectionId],stations=businessStations(ctx);
 const shell=node('div',null,'opbiz');shell.append(node('h2',title),node('p',description,'opbiz-muted'),node('p',sectionId==='offers'?'LOCAL DEMO · Changes stay in this operator workspace and do not publish offers or take payments.':'Illustrative data • No real subscription, booking or payment is activated.','opbiz-banner'));root.append(shell);
 if(!stations.length){shell.append(section('No listed stations','Select a provider with listed stations before creating business drafts.'));return;}
 ({offers:renderOffers,subscriptions:renderPlans,facilities:renderFacilities}[sectionId])(shell,ctx,stations);
}
