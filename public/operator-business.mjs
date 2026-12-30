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
export function validateOperatorFacility(v,stations=[]){
 const name=clean(v.name,80),stationId=String(v.stationId??''),capacity=num(v.capacity),rate=num(v.rate);
 if(!name||!stationIds(stations).has(stationId)||!facilityTypes.includes(v.kind)||!Number.isInteger(capacity)||!finite(capacity,1,10000)||!finite(rate,0,1e7))throw Error('Enter a facility name, station, type, positive capacity and valid price.');
 return {name,stationId,kind:v.kind,capacity,rate,open:!!v.open};
}
export function facilityCapacityAt(facility,requests,date){
 const booked=requests.filter(r=>r.facilityId===facility.id&&r.date===date&&r.status==='reserved-demo').reduce((sum,r)=>sum+r.quantity,0);
 return Math.max(0,facility.capacity-booked);
}
export function validateFacilityRequest(v,facility,requests){
 const quantity=num(v.quantity),date=String(v.date??'');
 if(!facility?.open||!validDate(date)||!Number.isInteger(quantity)||quantity<1||quantity>facilityCapacityAt(facility,requests,date))throw Error('Choose an open demo facility, date and quantity within its daily remaining capacity.');
 return {facilityId:facility.id,date,quantity,status:'reserved-demo'};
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
function formFor(title,detail,fields,onSubmit,action='Save demo draft'){
 const c=section(title,detail),form=node('form',null,'opbiz-form'),grid=node('div',null,'opbiz-grid'),inputs={},msg=node('p','','opbiz-error');msg.setAttribute('role','status');
 for(const [k,[w,i]] of fields){grid.append(w);inputs[k]=i;}
 const save=node('button',action,'opbiz-button');save.type='submit';form.append(grid,save,msg);c.append(form);
 form.onsubmit=e=>{e.preventDefault();try{onSubmit(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])));}catch(err){msg.textContent=err.message;}};
 return c;
}
const nameField=v=>inputField('Name','text',v,{maxLength:80});
const numberField=(label,v,min,max,step=1)=>inputField(label,'number',v,{min,max,step});
const vehicleField=v=>selectField('Vehicle category',categories.map(k=>[k,k==='all'?'All EVs':k[0].toUpperCase()+k.slice(1)]),v);
const stationField=(stations,v)=>selectField('Station',stations.map(s=>[String(s.id),stationName(s)]),v);
const price=(ctx,n)=>ctx.money?ctx.money(n):'₹'+Number(n).toLocaleString('en-IN');
const stateRows=(ctx,key)=>Array.isArray(ctx.state?.[key])?ctx.state[key]:[];
const rowsFor=(ctx,key)=>stateRows(ctx,key).filter(x=>x.provider===ctx.provider);
const replace=(ctx,key,existing,next)=>ctx.update({[key]:[...stateRows(ctx,key).filter(x=>!(x.provider===ctx.provider&&x.id===existing?.id)),...(next?[{...next,id:existing?.id??makeId(),provider:ctx.provider}]:[])]});
function recordCard(title,desc,enabled,actions){
 const c=node('article',null,'opbiz-record'),heading=node('div',null,'opbiz-record-header'),status=node('span',enabled?'ENABLED IN DEMO':'DRAFT / PAUSED','opbiz-pill'+(enabled?' active':''));
 heading.append(node('strong',title),status);c.append(heading,node('p',desc,'opbiz-muted'));const a=node('div',null,'opbiz-actions');a.append(...actions);c.append(a);return c;
}
function renderOffers(root,ctx,stations){
 const key='operatorOfferDrafts',rows=rowsFor(ctx,key),editArea=node('div'),list=section('Your offer drafts','Change local demo discounts before they could become customer-facing. Nothing is published.');
 const maker=(old={})=>formFor(old.id?'Edit offer':'Create a charging offer','Try off-peak discounts, driver discounts or quiet-hour promotions. End before start means the window crosses midnight.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['vehicle',vehicleField(old.vehicle??'all')],['discount',numberField('Discount (%)',old.discount??10,1,100)],['start',inputField('Start time','time',old.start??'22:00')],['end',inputField('End time','time',old.end??'06:00')],
 ],v=>replace(ctx,key,old,{...validateOperatorOffer({...v,active:old.active},stations)}));
 editArea.append(maker());root.append(editArea);
 for(const row of rows){list.append(recordCard(row.name,`${row.discount}% · ${row.vehicle} · ${stationName(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})} · ${row.start}–${row.end}`,row.active,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),
 button(row.active?'Pause demo':'Enable demo',()=>replace(ctx,key,row,{...row,active:!row.active})),
 button('Delete draft',()=>replace(ctx,key,row,null),'opbiz-secondary')
 ]));}
 if(!rows.length)list.append(node('p','No discount drafts yet. Add one for a listed station.','opbiz-empty'));root.append(list);
}
function renderPlans(root,ctx,stations){
 const key='operatorSubscriptionDrafts',rows=rowsFor(ctx,key),editArea=node('div'),list=section('Monthly energy plans','A flexible energy allowance is measured in kWh, not a count of full charges. Draft plans do not enroll users.');
 const maker=(old={})=>formFor(old.id?'Edit monthly plan':'Create monthly subscription draft','Set a monthly allowance, flat fee, and overage price. Unused kWh expiry and vehicle eligibility must be confirmed before launch.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['vehicle',vehicleField(old.vehicle??'auto')],['allowance',numberField('Monthly allowance (kWh)',old.allowance??100,1,100000,.1)],['fee',numberField('Monthly fee (₹)',old.fee??1300,0,1e7,.01)],['overage',numberField('Overage (₹/kWh)',old.overage??16,0,500,.01)]
 ],v=>replace(ctx,key,old,validateOperatorPlan({...v,active:old.active},stations)));
 editArea.append(maker());root.append(editArea);
 for(const row of rows){
 const c=recordCard(row.name,`${row.allowance} kWh/month · ${price(ctx,row.fee)} base fee · ${price(ctx,row.overage)}/kWh overage · ${row.vehicle} · ${stationName(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})}`,row.active,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),button(row.active?'Pause demo':'Enable demo',()=>replace(ctx,key,row,{...row,active:!row.active})),button('Delete draft',()=>replace(ctx,key,row,null),'opbiz-secondary')]);
 const [w,i]=numberField('Example monthly usage (kWh)',row.allowance,0,1000000,.1),result=node('p','','opbiz-muted');result.setAttribute('aria-live','polite');
 function calc(){try{const t=calculatePlanUsage(row,i.value===''?NaN:Number(i.value));result.textContent=`Covered ${t.covered.toFixed(1)} kWh · Remaining ${t.remaining.toFixed(1)} kWh · Overage ${t.extra.toFixed(1)} kWh · Example total ${price(ctx,t.estimatedTotal)}`;}catch(e){result.textContent=e.message;}}i.oninput=calc;calc();c.append(w,result);list.append(c);
 }
 if(!rows.length)list.append(node('p','No monthly plans yet. Create a draft to preview allowance use.','opbiz-empty'));root.append(list);
}
function hasOverbookedDay(id,capacity,requests){
 const usedByDate=new Map();
 for(const r of requests){if(r.facilityId!==id||r.status!=='reserved-demo')continue;const used=(usedByDate.get(r.date)??0)+r.quantity;if(used>capacity)return true;usedByDate.set(r.date,used);}
 return false;
}
function renderFacilities(root,ctx,stations){
 const key='operatorFacilityDrafts',rqKey='operatorFacilityRequests',rows=rowsFor(ctx,key),requests=rowsFor(ctx,rqKey),editArea=node('div'),list=section('Facility inventory','All entries are operator-created examples, not evidence of a real hotel, shop or restaurant at a station.');
 const maker=(old={})=>formFor(old.id?'Edit facility':'Add a facility draft','Manage rooms, dining capacity, shop pickup slots or resting spaces. Daily capacities are simplified demo inventory.',[
 ['name',nameField(old.name)],['stationId',stationField(stations,old.stationId)],['kind',selectField('Facility type',facilityTypes.map(k=>[k,k]),old.kind)],['capacity',numberField('Daily capacity (units)',old.capacity??10,1,10000)],['rate',numberField('Example price per unit (₹)',old.rate??0,0,1e7,.01)]
 ],v=>{const next=validateOperatorFacility({...v,open:old.open??true},stations);if(old.id&&hasOverbookedDay(old.id,next.capacity,requests))throw Error('Reduce or cancel demo reservations before lowering capacity.');replace(ctx,key,old,next);});
 editArea.append(maker());root.append(editArea);
 for(const row of rows){
 list.append(recordCard(row.name,`${row.kind} · ${row.capacity} units/day · ${price(ctx,row.rate)}/unit · ${stationName(stations.find(s=>String(s.id)===row.stationId)??{name:'Previously listed station'})}`,row.open,[
 button('Edit',()=>{editArea.replaceChildren(maker(row));editArea.scrollIntoView?.({behavior:'smooth'});}),button(row.open?'Close demo':'Open demo',()=>replace(ctx,key,row,{...row,open:!row.open})),button('Delete draft',()=>{if(requests.some(r=>r.facilityId===row.id&&r.status==='reserved-demo')){const msg=node('p','Cancel outstanding demo reservations before deleting this facility.','opbiz-error');list.append(msg);return;}replace(ctx,key,row,null);},'opbiz-secondary')
 ]));}
 if(!rows.length)list.append(node('p','Add demo rooms, café tables, mini-mart pickup slots or resting spaces.','opbiz-empty'));root.append(list);
 if(rows.some(r=>r.open)){
 const today=new Date().toLocaleDateString('en-CA');
 root.append(formFor('Record a demo reservation','No customer name, contact information, payment or real booking is collected.',[
 ['facilityId',selectField('Facility',rows.filter(r=>r.open).map(r=>[r.id,r.name]))],['date',inputField('Reservation date','date',/^\d{4}-\d{2}-\d{2}$/.test(today)?today:new Date().toISOString().slice(0,10))],['quantity',numberField('Units requested',1,1,10000)]
 ],v=>replace(ctx,rqKey,null,validateFacilityRequest(v,rows.find(r=>r.id===v.facilityId),requests)),'Record local reservation'));
 }
 const res=section('Reservation register','Review local reservation entries and cancel to release example capacity. No operator or traveler is notified.');
 for(const r of requests){const facility=rows.find(x=>x.id===r.facilityId);const active=r.status==='reserved-demo';res.append(recordCard(facility?.name??'Removed draft',`${r.date} · ${r.quantity} unit(s) · ${active?'Demo reservation':'Cancelled locally'}`,active,active?[button('Cancel demo reservation',()=>replace(ctx,rqKey,r,{...r,status:'cancelled-demo'}))]:[button('Remove entry',()=>replace(ctx,rqKey,r,null),'opbiz-secondary')]));}
 if(!requests.length)res.append(node('p','No demo reservations yet.','opbiz-empty'));root.append(res);
}
export function renderOperatorBusiness(root,ctx,sectionId){
 const headings={offers:['Offers','Create discount drafts to use idle station capacity.'],subscriptions:['Subscription plans','Create monthly flexible kWh allowances for frequent drivers.'],facilities:['Facilities control & management','Organise amenity inventory and sample reservations.']};
 if(!headings[sectionId])return;
 const [title,description]=headings[sectionId],stations=(ctx.stations??[]).filter(s=>s.id!=null);
 const shell=node('div',null,'opbiz');shell.append(node('h2',title),node('p',description,'opbiz-muted'),node('p',sectionId==='offers'?'LOCAL DEMO · Changes stay in this operator workspace and do not publish offers or take payments.':'LOCAL DEMO · Changes stay in this operator workspace and do not activate subscriptions, confirm bookings or take payments.','opbiz-banner'));root.append(shell);
 if(!stations.length){shell.append(section('No listed stations','Select a provider with listed stations before creating business drafts.'));return;}
 ({offers:renderOffers,subscriptions:renderPlans,facilities:renderFacilities}[sectionId])(shell,ctx,stations);
}
