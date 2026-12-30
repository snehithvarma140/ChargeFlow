// Operator service and profile demonstration. No connection to owner records,
// identity credentials, external service providers or actual reservations.
import {operatorMonthly,bookingRows,getOperatorOps} from './operator-operations.mjs';
const STATUSES={requested:'Requested',confirmed:'Confirmed',in_progress:'In progress',completed:'Completed',cancelled:'Cancelled'};
const TRANSITIONS={requested:['confirmed','cancelled'],confirmed:['in_progress','cancelled'],in_progress:['completed','cancelled'],completed:[],cancelled:[]};
const SERVICE_STATES={available:'Available',limited:'Limited availability',unavailable:'Unavailable'};
const SERVICE_TYPES=['Charging support','General EV care','Battery assessment','Tyres / wheels','Accessories','Roadside assistance','Other'];
const clean=(x,n=160)=>String(x??'').trim().slice(0,n);
const array=x=>Array.isArray(x)?x:[];
const providerKey=p=>'provider:'+clean(p,150);
const uid=()=>globalThis.crypto?.randomUUID?.()||'demo-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined&&text!==null)x.textContent=text;if(cls)x.className=cls;return x;};
const field=(label,input)=>{const x=el('label',label,'opsvc-field');x.append(input);return x;};
const input=(type,value='',placeholder='')=>{const x=el('input');x.type=type;x.value=String(value??'');x.placeholder=placeholder;return x;};
const select=(items,value)=>{const x=el('select');for(const [v,label] of items){const o=el('option',label);o.value=v;x.append(o);}if(value!==undefined)x.value=value;return x;};
const btn=(label,fn,kind='secondary')=>{const x=el('button',label,'opsvc-btn '+kind);x.type='button';x.onclick=fn;return x;};
const actions=(...xs)=>{const x=el('div',null,'opsvc-actions');x.append(...xs);return x;};
const card=(...xs)=>{const x=el('article',null,'opsvc-card');x.append(...xs);return x;};
const badge=(text,state='')=>el('span',text,'opsvc-badge '+state);
const asDate=value=>{const t=new Date(value);return Number.isFinite(t.getTime())?t.toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST':'Time not set';};
const istInput=(offset=0)=>new Date(Date.now()+offset+5.5*3600000).toISOString().slice(0,16);
const money=(ctx,n)=>ctx.money?ctx.money(n):'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const heading=(title,sub)=>{const x=el('div',null,'opsvc-heading');x.append(el('h2',title),el('p',sub));return x;};
const stationLabel=s=>clean(s?.name??s?.stationName??s?.title,120);
const stationOptions=stations=>[['demo-desk','Sample service desk (not a real site)'],...array(stations).filter(s=>stationLabel(s)).slice(0,250).map((s,i)=>['listed:'+clean(s.id??i,100),stationLabel(s)])];
export function changeOperatorAppointment(records,id,status){
 if(!Object.hasOwn(STATUSES,status))throw Error('Unknown appointment status.');
 const list=array(records),record=list.find(x=>x?.id===id);if(!record||!record.demo||!TRANSITIONS[record.status]?.includes(status))throw Error('This demo appointment cannot move to that status.');
 return list.map(x=>x.id===id?{...x,status,updatedAt:Date.now()}:x);
}
export function cleanOperatorService(data){
 const name=clean(data?.name,100),type=clean(data?.type,40),availability=clean(data?.availability,25),minutes=Number(data?.minutes),price=Number(data?.price);
 if(!name||!SERVICE_TYPES.includes(type)||!Object.hasOwn(SERVICE_STATES,availability)||!Number.isInteger(minutes)||minutes<5||minutes>720||!Number.isFinite(price)||price<0||price>100000)return null;
 return {name,type,availability,minutes,price:Math.round(price*100)/100,notes:clean(data.notes,240)};
}
export function demoServiceWorkspace(now=Date.now()){
 const services=[
  {id:'demo-charging',name:'Charging support & inspection',type:'Charging support',availability:'available',minutes:30,price:0,notes:'Sample only. Discuss charging issues with authorised personnel.'},
  {id:'demo-battery',name:'Battery health assessment',type:'Battery assessment',availability:'limited',minutes:60,price:699,notes:'Sample quote; requires qualified diagnostic technician.'},
  {id:'demo-tyres',name:'Tyre and body care',type:'Tyres / wheels',availability:'available',minutes:30,price:249,notes:'Illustrative basic-work service.'}
 ];
 return {services,appointments:[
  {id:'demo-appt-1',alias:'Sample customer A',vehicle:'EV car',service:services[0].name,station:'Sample service desk',at:now+2*3600000,status:'requested',demo:true},
  {id:'demo-appt-2',alias:'Sample customer B',vehicle:'Electric two-wheeler',service:services[2].name,station:'Sample service desk',at:now+4*3600000,status:'confirmed',demo:true},
  {id:'demo-appt-3',alias:'Sample customer C',vehicle:'Electric auto',service:services[1].name,station:'Sample service desk',at:now-3600000,status:'in_progress',demo:true}
 ]};
}
function workspace(ctx){
 const bag=ctx.state?.serviceWorkspace,key=providerKey(ctx.provider);
 const own=bag&&Object.hasOwn(bag,key)?bag[key]:null;
 return own&&Array.isArray(own.services)&&Array.isArray(own.appointments)?own:demoServiceWorkspace();
}
function updateWorkspace(ctx,next){ctx.update({serviceWorkspace:{...(ctx.state?.serviceWorkspace||{}),[providerKey(ctx.provider)]:next}});}
function getProfile(ctx){
 const bag=ctx.state?.operatorProfile,key=providerKey(ctx.provider);
 const own=bag&&Object.hasOwn(bag,key)?bag[key]:null;
 return {managerLabel:clean(own?.managerLabel,70)||'Demo operator manager'};
}
function updateProfile(ctx,next){ctx.update({operatorProfile:{...(ctx.state?.operatorProfile||{}),[providerKey(ctx.provider)]:next}});}
function stats(items){const row=el('div',null,'opsvc-stats');for(const [label,val,state] of items){const x=el('div',null,'opsvc-stat');x.append(el('small',label),el('strong',val,state));row.append(x);}return row;}
function sectionHeader(title,desc){const h=el('header',null,'opsvc-hero');h.append(el('span','OPERATOR WORKSPACE · DEMONSTRATION','opsvc-kicker'),el('h1',title),el('p',desc));return h;}
function serviceEditor(record,onSave,label='Save service'){
 const form=el('form',null,'opsvc-form');
 const name=input('text',record?.name||'','Service name');name.required=true;name.maxLength=100;
 const type=select(SERVICE_TYPES.map(x=>[x,x]),record?.type||SERVICE_TYPES[0]);
 const state=select(Object.entries(SERVICE_STATES),record?.availability||'available');
 const minutes=input('number',record?.minutes??30);minutes.type='number';minutes.min='5';minutes.max='720';minutes.step='1';minutes.required=true;
 const rate=input('number',record?.price??0);rate.min='0';rate.max='100000';rate.step='.01';rate.required=true;
 const notes=el('textarea');notes.maxLength=240;notes.rows=2;notes.value=record?.notes||'';notes.placeholder='Optional preparation notes or service restrictions';
 const status=el('p',null,'opsvc-form-status');status.setAttribute('role','status');
 const submit=el('button',label,'opsvc-btn primary');submit.type='submit';
 form.append(field('Service name',name),field('Category',type),field('Availability',state),field('Duration (minutes)',minutes),field('Sample price (₹)',rate),field('Description / restrictions',notes),actions(submit),status);
 form.onsubmit=e=>{e.preventDefault();const result=cleanOperatorService({name:name.value,type:type.value,availability:state.value,minutes:minutes.value,price:rate.value,notes:notes.value});if(!result){status.textContent='Check the required service name, duration, and amount.';return;}onSave({...record,id:record?.id||uid(),...result});};
 return form;
}
function renderService(root,ctx){
 const wrap=el('section',null,'opsvc');root.append(wrap);
 const data=workspace(ctx),services=data.services,appointments=data.appointments;
 wrap.append(sectionHeader('Service management','Organise service availability, manage appointment requests, and update a local service catalogue for '+clean(ctx.provider,120)+'.'));
 wrap.append(badge('DEMO RECORDS · no actual reservations or provider updates','caution'));
 wrap.append(stats([['Requested',appointments.filter(a=>a.status==='requested').length,'amber'],['Confirmed / in progress',appointments.filter(a=>['confirmed','in_progress'].includes(a.status)).length,'green'],['Completed',appointments.filter(a=>a.status==='completed').length],['Services available',services.filter(s=>s.availability==='available').length,'green']]));
 const appointmentPanel=card(heading('Appointments','Sample requests and a complete local request → confirm → service → completion workflow.'));
 const filter=select([['all','All status'],...Object.entries(STATUSES)],'all');filter.setAttribute('aria-label','Filter appointment status');
 const results=el('div',null,'opsvc-grid');const draw=()=>{
  results.replaceChildren();
  const list=appointments.filter(a=>filter.value==='all'||a.status===filter.value).slice().sort((a,b)=>Number(a.at)-Number(b.at));
  if(!list.length)results.append(el('p','No matching demo appointments.','opsvc-empty'));
  for(const a of list){
   const item=card(badge(STATUSES[a.status]||'Unknown',a.status),el('h3',a.service||'Demo service'),el('p',[a.alias,a.vehicle].filter(Boolean).join(' · ')),el('small',asDate(a.at)),el('small',a.station||'Sample service desk'));
   const labels={confirmed:'Confirm demo request',in_progress:'Start demo service',completed:'Mark demo complete',cancelled:'Cancel demo'};
   const next=TRANSITIONS[a.status]||[];
   if(next.length)item.append(actions(...next.map(s=>btn(labels[s],()=>{try{updateWorkspace(ctx,{...data,appointments:changeOperatorAppointment(appointments,a.id,s)});}catch(err){ctx.toast?.(err.message);}},s==='cancelled'?'secondary':'primary'))));
   else item.append(el('small','No further actions','opsvc-muted'));results.append(item);
  }
 };filter.onchange=draw;draw();
 const appointmentForm=el('details',null,'opsvc-details');appointmentForm.append(el('summary','Add sample appointment'));
 const form=el('form',null,'opsvc-form');
 const alias=input('text','Sample customer','Fictional customer alias');alias.maxLength=60;alias.required=true;
 const vehicle=select([['EV car','EV car'],['Electric two-wheeler','Electric two-wheeler'],['Electric auto','Electric auto'],['Electric bus','Electric bus'],['Commercial EV','Commercial EV']]);
 const activeServices=services.filter(s=>s.availability!=='unavailable');
 const service=select(activeServices.map(s=>[s.id,s.name]));service.required=true;
 const site=select(stationOptions(ctx.stations));
 const when=input('datetime-local',istInput(3600000));when.min=istInput();when.required=true;
 const message=el('p',null,'opsvc-form-status');message.setAttribute('role','status');
 const submit=el('button','Create demo request','opsvc-btn primary');submit.type='submit';submit.disabled=!activeServices.length;
 form.append(field('Fictional alias (no personal information)',alias),field('Vehicle type',vehicle),field('Service',service),field('Public directory reference / sample desk',site),field('Appointment time (IST)',when),el('small','A directory listing does not verify the provision of this service at that location. This request stays in the browser.'),actions(submit),message);
 form.onsubmit=e=>{e.preventDefault();const a=clean(alias.value,60),selected=activeServices.find(s=>s.id===service.value),at=Date.parse(when.value+':00+05:30');if(!a||!selected||!Number.isFinite(at)||at<Date.now()){message.textContent='Choose a future appointment and available service.';return;}updateWorkspace(ctx,{...data,appointments:[...appointments,{id:uid(),alias:a,vehicle:vehicle.value,service:selected.name,station:site.selectedOptions[0]?.textContent||'Sample service desk',at,status:'requested',demo:true}]});};
 appointmentForm.append(form);appointmentPanel.append(field('View appointments by status',filter),results,appointmentForm);wrap.append(appointmentPanel);
 const catalog=card(heading('Available services','Update service status, example pricing, duration and restrictions. Changes are local, not published to stations.'));
 const serviceRows=el('div',null,'opsvc-grid');
 for(const s of services){
  const status=SERVICE_STATES[s.availability]||'Unknown';
  const item=card(badge(status,s.availability),el('h3',s.name),el('p',s.type+' · '+s.minutes+' min'),el('strong',s.price===0?'No sample fee':money(ctx,s.price)+' sample fee'));
  if(s.notes)item.append(el('p',s.notes));
  const state=select(Object.entries(SERVICE_STATES),s.availability);state.setAttribute('aria-label','Update '+s.name+' availability');state.onchange=()=>updateWorkspace(ctx,{...data,services:services.map(x=>x.id===s.id?{...x,availability:state.value}:x)});
  item.append(field('Quick availability update',state));
  const edit=el('details',null,'opsvc-details');edit.append(el('summary','Edit service details'),serviceEditor(s,next=>updateWorkspace(ctx,{...data,services:services.map(x=>x.id===s.id?next:x)})));item.append(edit);serviceRows.append(item);
 }
 const add=el('details',null,'opsvc-details');add.append(el('summary','Add demo service'),serviceEditor(null,next=>updateWorkspace(ctx,{...data,services:[...services,next]}),'Add sample service'));
 catalog.append(serviceRows,add);wrap.append(catalog);
}
// Use only the chosen provider's public directory records for profile totals.
export function profileDirectorySummary(provider,stations){
 const company=clean(provider,150);
 if(!company||company==='All providers')return {company:null,stationCount:0,connectorCount:0};
 const listed=array(stations).filter(s=>s?.demo!==true&&clean(s?.operator,150)===company);
 const connectorCount=listed.reduce((total,s)=>total+array(s.connectors).reduce((sum,c)=>{
  if(!c||typeof c!=='object')return sum;
  const n=Number(c.count);
  return sum+(Number.isInteger(n)&&n>0?n:(c.type?1:0));
 },0),0);
 return {company,stationCount:listed.length,connectorCount};
}
// Use the same synthetic month and locally completed booking examples as the
// operations reporting module. Never combine this company's data with another.
export function profileDemoStats(ctx,now=Date.now()){
 const company=clean(ctx?.provider,150);
 if(!company||company==='All providers')return null;
 const listed=array(ctx?.stations).filter(s=>s?.demo!==true&&clean(s?.operator,150)===company&&typeof s.id==='string');
 const fictional=array(ctx?.demoStations).filter(s=>s?.demo===true&&typeof s.id==='string'&&(!s.operator||clean(s.operator,150)===company));
 const stations=listed.length?listed:fictional;
 if(!stations.length)return null;
 const month=new Date(now).toISOString().slice(0,7),ops=getOperatorOps(ctx.state,company),rows=bookingRows(stations,ops,now);
 return {...operatorMonthly(stations,month,rows,now),month,stationCount:stations.length,fictional:!listed.length};
}
function renderProfile(root,ctx){
 const wrap=el('section',null,'opsvc opsvc-compact-profile');root.append(wrap);
 const profile=getProfile(ctx),summary=profileDirectorySummary(ctx.provider,ctx.stations),sample=profileDemoStats(ctx);
 const company=summary.company||'No company selected';
 wrap.append(sectionHeader('Operator profile','Your selected company workspace and local operator details.'));
 const hero=card();hero.classList.add('opsvc-profile-card');
 const initials=company.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'EV';
 const avatar=el('div',initials,'opsvc-avatar'),info=el('div');
 info.append(el('h2',company),el('p',profile.managerLabel),badge('SELECTED COMPANY · READ-ONLY'),badge('UNVERIFIED DEMO PROFILE','caution'));hero.append(avatar,info);
 const account=card(heading('Local manager label','Company scope cannot be changed here. A display label is stored locally.'));
 const form=el('form',null,'opsvc-form'),manager=input('text',profile.managerLabel);manager.required=true;manager.maxLength=70;
 const submit=el('button','Save local profile','opsvc-btn primary');submit.type='submit';
 const status=el('p',null,'opsvc-form-status');status.setAttribute('role','status');
 form.append(field('Manager display label (fictional or non-sensitive)',manager),actions(submit),status);
 form.onsubmit=e=>{e.preventDefault();const managerLabel=clean(manager.value,70);if(!managerLabel){status.textContent='Enter a display label.';return;}updateProfile(ctx,{managerLabel});};
 account.append(form);const top=el('div',null,'opsvc-profile-layout');top.append(hero,account);wrap.append(top);
 if(summary.company){
  const directory=card(heading('Public charging directory','Listed records for this company, not live station status.'));
  directory.append(stats([['Listed stations',summary.stationCount,'green'],['Listed connector references',summary.connectorCount,'green']]));
  if(!summary.stationCount)directory.append(el('small','No public directory records in the selected scope.'));
  wrap.append(directory);
 }else wrap.append(card(heading('No company scope','Select an operator company during onboarding. Other companies are not included.')));
 if(sample){
  const activity=card(heading('Monthly sample operations',sample.month+' · seeded examples only; no real charging or financial activity.'));
  if(sample.fictional)activity.append(badge(sample.stationCount+' FICTIONAL SAMPLE HUBS','caution'));
  activity.append(stats([['Sample charging sessions',sample.sessions.toLocaleString('en-IN'),'green'],['Sample energy',sample.energy.toLocaleString('en-IN')+' kWh'],['Sample revenue',money(ctx,sample.revenue),'green']]));
  wrap.append(activity);
 }
 const footer=el('div',null,'opsvc-profile-footer');footer.append(el('small','Demo access only. No company verification, station-control permission or account credentials.'),actions(btn('Sign out / return to start',()=>ctx.signOut?.(),'secondary')));wrap.append(footer);
}
export function renderOperatorService(root,ctx,section='service'){
 if(section==='profile')return renderProfile(root,ctx);
 return renderService(root,ctx);
}
