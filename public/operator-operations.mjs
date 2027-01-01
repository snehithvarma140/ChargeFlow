/** Operator workspace demonstration. Public directory data never implies control,
 * partnership, telemetry, real customer reservations or revenue. */
import {renderOperatorBusiness} from './operator-business.mjs';
import {ENERGY_TOOL_TABS,renderOperatorEnergyTools} from './operator-energy-tools.mjs';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const hash=s=>[...String(s)].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const validId=s=>typeof s==='string'&&s.length>0&&s.length<300;
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const defaultTariff={energy:18,idle:2};
const statuses=['pending','confirmed','charging','completed','cancelled'];
const states=['available','charging','reserved','offline'];
const stateLabels={available:'Free',charging:'Charging',reserved:'Reserved',offline:'Offline',pending:'Awaiting confirmation',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};
export function operatorProviderKey(provider){return typeof provider==='string'?provider:provider?.id||provider?.name||'directory';}
export function getOperatorOps(state,provider){
 const raw=state?.operations;
 return raw&&typeof raw==='object'?raw:{};
}
export function listChargerPoints(stations){
 return (Array.isArray(stations)?stations:[]).filter(s=>validId(s?.id)).map(s=>{
   const connectors=(s.connectors||[]).filter(c=>c&&typeof c==='object');
   const knownCount=connectors.reduce((sum,c)=>sum+(Number.isInteger(c.count)&&c.count>0?c.count:0),0);
   const examples=connectors.flatMap((c,i)=>Array.from({length:Math.min(12,Number.isInteger(c.count)&&c.count>0?c.count:1)},(_,j)=>{
     const h=hash(s.id+':'+i+':'+j);
     return {id:s.id+':'+i+':'+j,type:c.type||'Connector unspecified',power:c.power||'Power unspecified',status:states[h%4]};
   }));
   return {station:s,knownCount,examples,unquantified:connectors.some(c=>!Number.isInteger(c.count)||c.count<1)};
 });
}
/** Demo bays are an illustrative floor plan, never the number of real ports.
 * Use available source specifications, then fill missing display bays explicitly
 * as fictional, so even a newly selected company presents a complete simulation. */
export function demoBayPoints(station){
 const row=listChargerPoints([station])[0];if(!row)return [];
 const examples=row.examples.map(p=>({...p,illustrative:true,specification:'Listed connector type; illustrative bay'}));
 for(let i=examples.length;i<4;i++){
   const spec=[['CCS2','60 kW'],['Type 2','7.4 kW'],['CCS2','30 kW'],['Type 2','22 kW']][i%4];
   examples.push({id:station.id+':demo-bay:'+i,type:spec[0],power:spec[1],illustrative:true,specification:'Fictional sample connector'});
 }
 return examples;
}
export function operationStations(ctx={}){
 const real=(ctx.stations||[]).filter(s=>validId(s?.id));
 return real.length?real:(ctx.demoStations||[]).filter(s=>validId(s?.id)&&s.demo===true);
}
export function seedOperatorBookings(stations,now=Date.now()){
 const date=new Date(now).toISOString().slice(0,10);
 return (stations||[]).filter(s=>validId(s?.id)).flatMap(s=>{
   const h=hash(s.id),code=h.toString(36).toUpperCase(),points=demoBayPoints(s),base={stationId:s.id,date,sampleVersion:2};
   // A coherent live-style example: one active bay, one free bay, one
   // reserved bay, one maintenance bay; queues on operational bays only.
   const specs=[
     [0,'09:00','charging'],[0,'10:30','pending'],[0,'12:00','pending'],
     [1,'11:00','pending'],[2,'11:30','confirmed'],[2,'13:00','pending'],
     [0,'07:00','completed'],[1,'07:30','completed'],[2,'08:00','completed'],
     [1,'08:30','completed'],[2,'14:00','cancelled']
   ];
   return specs.map(([pointIndex,slot,status],i)=>({...base,pointId:points[pointIndex]?.id||null,id:'DEMO-'+code+'-V2-'+String(i+1).padStart(2,'0'),slot,status,tariff:15+(hash(s.id+'rate'+i)%8),energy:8+hash(s.id+'energy'+i)%43}));
 });
}
export function bookingRows(stations,ops={},now=Date.now()){
 const ids=new Set((stations||[]).map(s=>s.id));
 const existing=Array.isArray(ops.seedBookings)?ops.seedBookings.filter(b=>b.sampleVersion===2):[];
 const present=new Set(existing.map(b=>b.id));
 const seeded=[...existing,...seedOperatorBookings(stations,now).filter(b=>!present.has(b.id))];
 // Additional currently visible sites get sample rows, while previous rows
 // retain their IDs and state across filters. Explicitly demo-only.
 return seeded.filter(b=>ids.has(b.stationId)&&statuses.includes(b.status)&&validId(b.id)).map(b=>{
   const override=ops.bookingUpdates?.[b.id];
   b={...b,slot:String(b.slot||'').padStart(5,'0'),pointId:b.pointId||demoBayPoints(stations.find(s=>s.id===b.stationId))[0]?.id||null};
   return override&&statuses.includes(override.status)?{...b,...override,id:b.id,stationId:b.stationId}:b;
 });
}
export function transitionOperatorBooking(booking,next,tariff=defaultTariff.energy){
 const allowed={pending:['confirmed','cancelled'],confirmed:['charging','cancelled'],charging:['completed']};
 if(!allowed[booking?.status]?.includes(next))throw Error('This booking transition is not allowed.');
 const applied=next==='confirmed'?Number(tariff):Number(booking.tariff);
 if(!Number.isFinite(applied)||applied<0||applied>1000)throw Error('Invalid demo tariff.');
 return {status:next,tariff:applied};
}
export function invoiceAmount(b){return b?.status==='completed'&&Number.isFinite(b.energy)&&b.energy>=0&&Number.isFinite(b.tariff)&&b.tariff>=0?round(b.energy*b.tariff):0;}
export function summarizeOperatorBookings(rows){
 return rows.reduce((a,b)=>{
   if(b.status==='pending'||b.status==='confirmed')a.queue++;
   if(b.status==='charging')a.active++;
   if(b.status==='completed'){a.completed++;a.energy+=b.energy;a.total=round(a.total+invoiceAmount(b));}
   if(b.status==='cancelled')a.cancelled++;
   return a;
 },{queue:0,active:0,completed:0,cancelled:0,energy:0,total:0});
}
export function validateOperatorTariff(energy,idle){
 const e=Number(energy),i=Number(idle);
 if(energy===''||idle===''||!Number.isFinite(e)||!Number.isFinite(i)||e<0||e>1000||i<0||i>100)throw Error('Enter energy ₹0–1,000/kWh and idle ₹0–100/min.');
 return {energy:round(e),idle:round(i)};
}
/** Deterministic, illustrative historical monthly charts; never actual KPIs. */
export function operatorMonthly(stations,month,rows=[],now=Date.now()){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Select a valid month.');
 const count=(stations||[]).length,seed=hash((stations||[]).map(s=>s.id).sort().join('|')+'|'+month);
 const daysInMonth=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
 const unit=13+seed%8;
 const daily=Array.from({length:daysInMonth},(_,i)=>{const sessions=count*(2+hash(seed+'-'+(i+1))%7);return {day:i+1,sessions,energy:sessions*unit,revenue:round(sessions*unit*defaultTariff.energy)};});
 const currentMonth=new Date(now).toISOString().slice(0,7);
 let added=0;
 if(count&&month===currentMonth)for(const b of rows.filter(x=>x.status==='completed')){
   if(b.date&&!b.date.startsWith(month))continue;
   const d=Math.max(1,Math.min(daysInMonth,Number(b.date?.slice(-2))||new Date(now).getUTCDate()));
   daily[d-1].sessions++;daily[d-1].energy+=Number(b.energy)||0;daily[d-1].revenue=round(daily[d-1].revenue+invoiceAmount(b));added++;
 }
 const groups=[daily.slice(0,7),daily.slice(7,14),daily.slice(14,21),daily.slice(21)];
 const sum=(arr,key)=>arr.reduce((n,x)=>n+x[key],0);
 const weeks=groups.map(g=>sum(g,'sessions')),sessions=sum(daily,'sessions'),energy=round(sum(daily,'energy')),revenue=round(sum(daily,'revenue'));
 const peak=daily.reduce((best,d)=>d.sessions>best.sessions?d:best,daily[0]);
 return {weeks,daily,periods:groups.map(g=>({sessions:sum(g,'sessions'),energy:round(sum(g,'energy')),revenue:round(sum(g,'revenue'))})),energy,sessions,revenue,avgTicket:sessions?Math.round(revenue/sessions):0,utilization:count?Math.min(100,22+seed%40):0,added,peakDay:peak.day};
}
function btn(text,fn,secondary=false){const b=node('button',text,secondary?'opx-button opx-secondary':'opx-button');b.type='button';b.onclick=fn;return b;}
function metric(label,value,description){const d=node('div',null,'opx-metric');d.append(node('span',label),node('strong',value),node('small',description));return d;}
function metrics(items){const d=node('div',null,'opx-metrics');d.append(...items.map(a=>metric(...a)));return d;}
function panel(title,desc){const d=node('section',null,'opx-panel');d.append(node('h3',title),node('p',desc,'opx-note'));return d;}
function pill(status){return node('span',stateLabels[status]||'Unknown','opx-pill opx-'+status);}
function empty(root){root.append(node('p','No listed stations in this provider / location filter. Select another provider or area.','opx-empty'));}
const rupee=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
function persist(ctx,ops,patch){
 const operations={...ops,...patch};
 if(ctx.update)ctx.update({operations});else{ctx.saveState?.({...ctx.state,operations});ctx.rerender?.();}
}
export function stationPointSnapshot(station,bookings=[]){
 const examples=demoBayPoints(station);
 return examples.map((point,i)=>{
   const related=bookings.filter(b=>b.stationId===station.id&&(b.pointId===point.id||(!b.pointId&&i===0)));
   const active=related.find(b=>b.status==='charging'),reserved=related.find(b=>b.status==='confirmed');
   const queue=related.filter(b=>b.status==='pending');
   const status=active?'charging':reserved?'reserved':queue.length?'available':i===3?'offline':'available';
   return {...point,status,condition:status==='offline'?'Maintenance required':'Healthy',bookings:related,queue,active,reserved};
 });
}
const SVG='http://www.w3.org/2000/svg';
function chargerGraphic(status){
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('viewBox','0 0 200 156');svg.setAttribute('aria-hidden','true');svg.classList.add('opx-charger-svg','opx-charger-'+status);
 function shape(tag,attrs){const e=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e;}
 shape('path',{d:'M8 136 H192',stroke:'#38516b','stroke-width':'2'});
 shape('path',{d:'M35 138 V25 H88 V138',fill:'#263e55',stroke:'#6e8aa2','stroke-width':'2'});
 shape('rect',{x:'40',y:'30',width:'43',height:'96',rx:'9',fill:'#182638',stroke:'#93aac1','stroke-width':'2'});
 const power=status==='offline'?'#ff9a9b':status==='reserved'?'#ffcc76':status==='charging'?'#8bd4ff':'#77f6ad';
 shape('rect',{x:'48',y:'43',width:'27',height:'25',rx:'4',fill:'#0b1725',stroke:power,'stroke-width':'1.8'});
 shape('path',{d:'M62 47 55 58 H62 L59 66 69 54 H63 Z',fill:power});
 shape('circle',{cx:'62',cy:'82',r:'3',fill:power,class:'opx-light'});
 shape('path',{d:'M82 76 C114 82 91 133 123 133 H151 V92',fill:'none',stroke:'#07131e','stroke-width':'8','stroke-linecap':'round'});
 shape('path',{d:'M82 76 C114 82 91 133 123 133 H151 V92',fill:'none',stroke:power,'stroke-width':'3','stroke-linecap':'round',class:'opx-cable'});
 if(status==='charging'||status==='reserved'){
   shape('path',{d:'M104 109 L112 91 126 85 157 85 171 92 187 104 190 123 184 130 104 130 100 124 Z',fill:status==='charging'?'#4d91bd':'#ad843d',stroke:'#b0c8df','stroke-width':'1.4'});
   shape('path',{d:'M117 92 H155 L169 104 H110 Z',fill:'#172b42',stroke:'#9cb4c8'});
   shape('circle',{cx:'119',cy:'130',r:'8',fill:'#101d2d',stroke:'#9bb1c6','stroke-width':'2'});
   shape('circle',{cx:'174',cy:'130',r:'8',fill:'#101d2d',stroke:'#9bb1c6','stroke-width':'2'});
   shape('circle',{cx:'151',cy:'109',r:'4',fill:power,class:'opx-light'});
 }
 shape('rect',{x:'146',y:'77',width:'10',height:'18',rx:'2',fill:'#b4c5d5',stroke:'#23384c'});
 shape('rect',{x:'113',y:'34',width:'74',height:'23',rx:'6',fill:'#0b1725',stroke:'#55748a'});
 shape('rect',{x:'187',y:'41',width:'4',height:'9',rx:'1',fill:'#55748a'});
 shape('rect',{x:'117',y:'38',width:status==='charging'?'49':status==='available'?'66':'22',height:'15',rx:'3',fill:power,class:'opx-energy-fill'});
 return svg;
}
function chargerVisual(root,ctx,stations,ops,station,rows){
 const block=panel('Charging bays','Select a bay to view its schedule and waiting queue.');
 root.append(block);
 const selector=node('div',null,'opx-station-picker'),search=node('input'),select=node('select'),count=node('small','','opx-note');search.type='search';search.placeholder='Find station by name or city';search.setAttribute('aria-label','Search booking station choices');select.setAttribute('aria-label','Booking station');count.setAttribute('aria-live','polite');
 function drawChoices(){const term=String(search.value||'').trim().toLowerCase(),matches=stations.filter(s=>!term||[s.name,s.address,s.city,s.district].some(v=>String(v||'').toLowerCase().includes(term)));select.replaceChildren();for(const s of matches.includes(station)?matches:[station,...matches]){const o=node('option',s.name||s.id);o.value=s.id;select.append(o);}select.value=station.id;count.textContent=matches.length+' of '+stations.length+' choices'+(matches.includes(station)?'':' · selected station retained');}
 search.oninput=drawChoices;drawChoices();select.onchange=()=>persist(ctx,ops,{stationId:select.value,pointId:null});
 selector.append(node('strong','Booking station'),search,select,count);block.append(selector,node('p',station.demo?'Fictional training hub — not a real station':station.address||station.city||'Public listing','opx-note'));
 const snapshots=stationPointSnapshot(station,rows);
 const selected=snapshots.find(p=>p.id===ops.pointId)||snapshots[0];
 const legend=node('div',null,'opx-legend');for(const s of states){const badge=pill(s);badge.textContent+=' · '+snapshots.filter(b=>b.status===s).length;legend.append(badge);}block.append(legend);
 const grid=node('div',null,'opx-bay-grid');
 for(const [i,point] of snapshots.entries()){
   const card=node('button',null,'opx-bay'+(point===selected?' opx-bay-selected':''));card.type='button';card.setAttribute('aria-pressed',String(point===selected));card.onclick=()=>persist(ctx,ops,{pointId:point.id});
   card.append(node('span','Bay '+String(i+1).padStart(2,'0'),'opx-bay-label'),chargerGraphic(point.status),node('strong',point.type),node('small',point.power),pill(point.status),node('small',point.condition));grid.append(card);
 }
 if(!snapshots.length){block.append(node('p','Connector specification unavailable in the public directory. Bookings below are station-level examples only.','opx-note'));return;}
 block.append(grid);
 const detail=node('section',null,'opx-bay-detail');
 const number=snapshots.indexOf(selected)+1,head=node('header',null,'opx-bay-detail-head'),title=node('div');
 title.append(node('small','SELECTED BAY','opx-overline'),node('h3','Bay '+String(number).padStart(2,'0')+' · '+selected.type),node('p',selected.power+' · '+selected.condition,'opx-note'));
 head.append(title,pill(selected.status));detail.append(head);
 const booked=selected.bookings.filter(b=>['confirmed','charging'].includes(b.status));
 const times=[...new Set(['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30',...booked.map(b=>b.slot),...selected.queue.map(b=>b.slot)])].sort();
 const slots=times.map(time=>{
   const match=booked.find(b=>b.slot===time),pending=selected.queue.filter(b=>b.slot===time).length;
   return {time,pending,status:selected.status==='offline'?'offline':match?(match.status==='charging'?'charging':'reserved'):pending?'pending':'available'};
 });
 const summary=node('div',null,'opx-schedule-summary');
 for(const [status,label] of [['available','Free'],['charging','Charging'],['reserved','Reserved'],['pending','Pending'],['offline','Offline']]){
  const count=slots.filter(s=>s.status===status).length;if(count)summary.append(node('span',count+' '+label,'opx-slot-count opx-'+status));
 }
 const scheduleHead=node('div',null,'opx-section-heading');scheduleHead.append(node('h4','Daily charging slots'),node('small','30-minute intervals · IST','opx-note'));detail.append(scheduleHead,summary);
 const slotGrid=node('div',null,'opx-slots');
 for(const slot of slots){
   const c=node('div',null,'opx-slot opx-slot-'+slot.status);const status=slot.status==='pending'?'Request pending':stateLabels[slot.status];
   c.append(node('strong',slot.time),node('span',status,'opx-slot-state'),node('small',slot.pending?slot.pending+' waiting':slot.status==='available'?'Open slot':slot.status==='offline'?'Unavailable':'Occupied','opx-slot-caption'));slotGrid.append(c);
 }
 detail.append(slotGrid);
 const queueHead=node('div',null,'opx-section-heading');queueHead.append(node('h4','Waiting queue'),node('span',selected.queue.length+' pending','opx-queue-count'));detail.append(queueHead);
 const queueList=node('div',null,'opx-queue-list');
 if(!selected.queue.length)queueList.append(node('p','No pending requests in this bay.','opx-note'));
 selected.queue.slice().sort((a,b)=>a.slot.localeCompare(b.slot)).forEach((b,i)=>{
   const q=node('div',null,'opx-queue-item'),order=node('span',String(i+1).padStart(2,'0'),'opx-queue-order'),info=node('div',null,'opx-queue-info');
   info.append(node('strong','Booking '+b.id.replace(/^DEMO-/,'')),node('small',b.slot+' · '+b.energy+' kWh requested'));
   q.append(order,info,pill('pending'));queueList.append(q);
 });
 detail.append(queueList);block.append(detail);
}
function bookings(root,ctx,stations,ops,money){
 const station=stations.find(s=>s.id===ops.stationId)||stations[0];
 const scoped=station?[station]:[];
 const rows=bookingRows(scoped,ops);const summary=summarizeOperatorBookings(rows);
 if(station)chargerVisual(root,ctx,stations,ops,station,rows);
 root.append(metrics([['Queued / booked',summary.queue,'Reservations'],['Charging',summary.active,'Active sessions'],['Completed invoices',summary.completed,'Settled sessions'],['Invoice total',money(summary.total),'Completed invoices']]));
 if(!station){empty(root);monthlyEnergyShortcut(root,ctx);appendSubscriptions(root,ctx);return;}
 const tariff=ops.tariff||defaultTariff;
 const t=panel('Tariff draft','Local sample rates only. Changes apply to future demo confirmations, never actual tariffs or past invoices.');
 const form=node('form',null,'opx-form');
 function field(label,value,max){const l=node('label',label),i=node('input');i.type='number';i.min='0';i.max=String(max);i.step='.01';i.required=true;i.value=String(value);l.append(i);return [l,i];}
 const [energy,e]=field('Energy ₹ / kWh',tariff.energy,1000),[idle,i]=field('Idle ₹ / minute (draft only)',tariff.idle,100);
 const save=node('button','Save local draft','opx-button');save.type='submit';const msg=node('p','','opx-note');msg.setAttribute('role','status');
 form.append(energy,idle,save);form.onsubmit=event=>{event.preventDefault();try{persist(ctx,ops,{tariff:validateOperatorTariff(e.value,i.value)});}catch(err){msg.textContent=err.message;}};
 t.append(form,msg);root.append(t);
 const block=panel('Booking queue & invoices','Manage simulated reservations and invoice examples on this device. No actual reservations or payment are made.');
 root.append(block);
 const filter=node('select');filter.setAttribute('aria-label','Booking status');
 for(const status of ['all',...statuses]){const o=node('option',status==='all'?'All bookings':stateLabels[status]);o.value=status;filter.append(o);}
 const list=node('div',null,'opx-booking-list');
 const stationMap=new Map(stations.map(s=>[s.id,s.name||s.id]));
 function draw(){list.replaceChildren();for(const b of rows.filter(r=>filter.value==='all'||r.status===filter.value)){
   const card=node('article',null,'opx-booking');const main=node('div');main.append(node('strong',b.id.replace(/^DEMO-/,'')+' · '+stationMap.get(b.stationId)),node('small',b.date+' · '+b.slot+' · '+b.energy+' kWh · '+money(b.tariff)+'/kWh'));
   const actions=node('div',null,'opx-actions');actions.append(pill(b.status));
   const next={pending:[['Confirm','confirmed'],['Cancel','cancelled']],confirmed:[['Start charging','charging'],['Cancel','cancelled']],charging:[['Complete charging','completed']]}[b.status]||[];
   const blockedStart=rows.some(x=>x.id!==b.id&&x.pointId===b.pointId&&x.status==='charging');
   const blockedConfirm=rows.some(x=>x.id!==b.id&&x.pointId===b.pointId&&x.slot===b.slot&&['charging','confirmed'].includes(x.status));
   for(const [label,status] of next){const blocked=status==='charging'&&blockedStart||status==='confirmed'&&blockedConfirm;const action=btn(label,()=>persist(ctx,ops,{seedBookings:[...(ops.seedBookings||[]),...seedOperatorBookings(scoped).filter(b=>!(ops.seedBookings||[]).some(x=>x.id===b.id))],bookingUpdates:{...(ops.bookingUpdates||{}),[b.id]:transitionOperatorBooking(b,status,tariff.energy)}}),status==='cancelled');action.disabled=blocked;if(blocked)action.title='Another sample session occupies this bay or slot.';actions.append(action);}
   if(b.status==='completed')actions.append(node('strong',money(invoiceAmount(b))+' · invoice'));
   card.append(main,actions);list.append(card);
  }
  if(!list.children.length)list.append(node('p','No reservations in this status.','opx-note'));
 }
 filter.onchange=draw;block.append(filter,list);draw();
 monthlyEnergyShortcut(root,ctx);appendSubscriptions(root,ctx);
}
function monthlyEnergyShortcut(root,ctx){
 const card=panel('Monthly energy','View the company’s 12-month energy chart and monthly report in Statistics.');
 card.append(btn('View monthly energy →',()=>ctx.navigate?.('statistics')));root.append(card);
}
export function previousOperatorMonth(month){const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))-2,1));return d.toISOString().slice(0,7);}
// Rolling calendar months, using the same company-scoped energy series as
// the detailed statistics. Future months and actual meter data are not implied.
export function monthlyEnergyHistory(stations,ops={},endMonth=new Date().toISOString().slice(0,7),now=Date.now()){
 const current=new Date(now).toISOString().slice(0,7);
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(endMonth)||endMonth>current)throw Error('Select a valid report month.');
 const rows=bookingRows(stations,ops,now),months=[];
 for(let i=11;i>=0;i--){
  const month=new Date(Date.UTC(Number(endMonth.slice(0,4)),Number(endMonth.slice(5))-1-i,1)).toISOString().slice(0,7);
  const {energy}=operatorMonthly(stations,month,rows,now);
  months.push({month,energy});
 }
 return months;
}
function renderMonthlyEnergy(root,stations,ops,endMonth=new Date().toISOString().slice(0,7)){
 const months=monthlyEnergyHistory(stations,ops,endMonth),total=round(months.reduce((n,m)=>n+m.energy,0)),latest=months.at(-1);
 const fmt=n=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
 const label=(m,withYear=false)=>new Date(m+'-01T12:00:00Z').toLocaleDateString('en-IN',{month:'short',...(withYear?{year:'2-digit'}:{}),timeZone:'UTC'});
 const box=panel('Monthly energy','Illustrative energy consumed by the company network over 12 months (kWh).');
 const summary=node('div',null,'opx-monthly-summary');
 for(const [title,value,note] of [['Latest month',fmt(latest.energy)+' kWh',label(latest.month,true)],['12-month total',fmt(total)+' kWh',label(months[0].month,true)+' – '+label(latest.month,true)],['Monthly average',fmt(round(total/12))+' kWh','Per calendar month']]){
  const card=node('div',null,'opx-monthly-metric');card.append(node('small',title),node('strong',value),node('span',note));summary.append(card);
 }
 box.append(summary);
 const frame=node('div',null,'opx-monthly-energy-frame'),ticks=node('div',null,'opx-monthly-energy-ticks'),scroll=node('div',null,'opx-monthly-energy-scroll'),bars=node('div',null,'opx-monthly-energy-bars');scroll.append(bars);frame.append(ticks,scroll);
 const max=Math.max(1,...months.map(m=>m.energy)),step=Math.max(1,Math.ceil(max/4)),scale=step*4;
 for(let i=4;i>=0;i--)ticks.append(node('span',fmt(i*step)));
 months.forEach((m,i)=>{
  const cell=node('div',null,'opx-monthly-energy-column'+(i===11?' is-latest':'')),track=node('div',null,'opx-monthly-energy-track'),bar=node('div',null,'opx-monthly-energy-fill');
  bar.style.height=m.energy/scale*100+'%';track.append(bar);
  cell.setAttribute('aria-label',label(m.month,true)+': '+fmt(m.energy)+' kWh');cell.title=label(m.month,true)+': '+fmt(m.energy)+' kWh';
  cell.append(node('strong',fmt(m.energy)),track,node('small',label(m.month,true)));bars.append(cell);
 });
 box.append(frame);root.append(box);
}
function appendSubscriptions(root,ctx){
 const details=node('details',null,'opx-subscription-fold');details.append(node('summary','Subscription plans'));renderOperatorBusiness(details,ctx,'subscriptions');root.append(details);
}
export function energyStatistics(series){
 const days=series.daily||[],total=series.energy||0;
 const peak=days.reduce((best,d)=>!best||d.energy>best.energy?d:best,null);
 return {total,average:days.length?round(total/days.length):0,peakDay:total?peak?.day:null,peakEnergy:total?peak?.energy||0:0,perSession:series.sessions?round(total/series.sessions):0};
}
function statistics(root,ctx,stations,ops){
 const now=new Date(),current=now.toISOString().slice(0,7);
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(ops.month||'')&&ops.month<=current?ops.month:current;
 const control=node('header',null,'opx-energy-header'),title=node('div');
 title.append(node('small','ENERGY REPORT','opx-overline'),node('h3','Monthly energy consumption'),node('p','Review energy delivered across your company’s charging network.','opx-note'));
 const label=node('label','Report month','opx-month'),input=node('input');input.type='month';input.value=month;input.max=current;label.append(input);input.onchange=()=>{if(input.value&&input.value<=current)persist(ctx,ops,{month:input.value});};control.append(title,label);root.append(control);
 renderMonthlyEnergy(root,stations,ops,month);
 const rows=bookingRows(stations,ops),s=operatorMonthly(stations,month,rows),prev=operatorMonthly(stations,previousOperatorMonth(month),rows),data=energyStatistics(s);
 const fmt=v=>Number(v).toLocaleString('en-IN',{maximumFractionDigits:2}),kwh=v=>fmt(v)+' kWh';
 const monthName=m=>new Date(m+'-01T12:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});
 const change=prev.energy?Math.round((data.total-prev.energy)/prev.energy*100):null;
 const hero=node('div',null,'opx-energy-hero'),total=node('div',null,'opx-energy-total');
 total.append(node('small','SELECTED MONTH CHANGE','opx-overline'),node('strong',change===null?'—':(change>=0?'+':'')+change+'%'),node('p',monthName(month)+' · '+(change===null?'No prior baseline':'vs '+monthName(previousOperatorMonth(month)))));
 const secondary=node('div',null,'opx-energy-kpis');
 for(const [name,value,hint] of [['Daily average',kwh(data.average),'Across calendar days'],['Peak day',kwh(data.peakEnergy),data.peakDay?'Day '+data.peakDay:'No usage'],['Energy per charge',kwh(data.perSession),fmt(s.sessions)+' charging sessions']]){
  const card=node('div',null,'opx-energy-kpi');card.append(node('small',name),node('strong',value),node('span',hint));secondary.append(card);
 }
 hero.append(total,secondary);root.append(hero);
 const chart=panel('Energy consumption trend','Compare selected and previous months in kWh.');
 const row=node('div',null,'opx-energy-chart-controls'),period=node('select');period.setAttribute('aria-label','Chart grouping');
 for(const [value,text] of [['weekly','Weekly periods'],['daily','Daily']]){const o=node('option',text);o.value=value;period.append(o);}
 const legend=node('div',null,'opx-energy-legend');legend.append(node('span',monthName(month),'opx-current-key'),node('span',monthName(previousOperatorMonth(month)),'opx-prior-key'));row.append(legend,period);
 const chartFrame=node('div',null,'opx-energy-chart-frame'),ticks=node('div',null,'opx-energy-ticks'),scroll=node('div',null,'opx-energy-scroll'),bars=node('div',null,'opx-energy-bars');scroll.append(bars);chartFrame.append(ticks,scroll);
 const note=node('p','','opx-energy-chart-note');note.setAttribute('aria-live','polite');
 function draw(){
  bars.replaceChildren();ticks.replaceChildren();const daily=period.value==='daily',items=daily?s.daily:s.periods,prior=daily?prev.daily:prev.periods;
  bars.classList.toggle('opx-energy-daily',daily);bars.style.gridTemplateColumns='repeat('+items.length+',minmax(0,1fr))';
  const max=Math.max(1,...items.map(d=>d.energy),...prior.map(d=>d.energy)),step=Math.max(1,Math.ceil(max/4)),scale=step*4;
  for(let i=4;i>=0;i--)ticks.append(node('span',fmt(i*step)));
  items.forEach((d,i)=>{const old=prior[i]?.energy||0,cell=node('div',null,'opx-energy-column'),track=node('div',null,'opx-energy-track'),fill=node('div',null,'opx-energy-current'),past=node('div',null,'opx-energy-past');
   const name=daily?String(d.day):['1–7','8–14','15–21','22–end'][i];
   fill.style.height=d.energy/scale*100+'%';past.style.height=old/scale*100+'%';
   track.append(past,fill);cell.title=name+': '+kwh(d.energy)+' · previous '+kwh(old);cell.setAttribute('aria-label',cell.title);
   cell.append(node('strong',daily?'':fmt(d.energy)),track,node('small',name));bars.append(cell);
  });
  note.textContent='Peak energy: '+(data.peakDay?'day '+data.peakDay+' · '+kwh(data.peakEnergy):'no usage')+' · Values in kWh.';
 }
 period.onchange=draw;chart.append(row,chartFrame,note);root.append(chart);draw();
 const table=node('details',null,'opx-panel opx-weekly-details');table.append(node('summary','Weekly breakdown (kWh)'),node('p','Energy delivered and each period’s share of the month.','opx-note'));
 const tableEl=node('table',null,'opx-stat-table opx-energy-table'),thead=node('thead'),tr=node('tr');
 for(const h of ['Days','Energy (kWh)','Monthly share'])tr.append(node('th',h));thead.append(tr);tableEl.append(thead);
 const body=node('tbody');s.periods.forEach((p,i)=>{const r=node('tr'),share=data.total?100*p.energy/data.total:0,shareCell=node('td'),meter=node('div',null,'opx-energy-share'),fill=node('i');fill.style.width=share+'%';meter.append(fill);shareCell.append(node('span',share.toFixed(1)+'%'),meter);r.append(node('td',['1–7','8–14','15–21','22–end'][i]),node('td',fmt(p.energy)),shareCell);body.append(r);});
 const sum=node('tr',null,'opx-energy-sum');sum.append(node('td','Total'),node('td',fmt(data.total)),node('td',data.total?'100%':'0%'));body.append(sum);tableEl.append(body);table.append(tableEl);root.append(table);
 if(!stations.length)empty(root);
}
export function renderOperatorOperations(root,ctx,section){
 const stations=operationStations(ctx),ops=getOperatorOps(ctx.state,ctx.provider),money=ctx.money||rupee;
 const wrap=node('div',null,'opx-workspace');wrap.append(node('p','Illustrative data • No live charger control, billing or customer records.','opx-disclaimer'));
 if(section==='bookings'){
  const tab=ENERGY_TOOL_TABS.some(([id])=>id===ops.energyToolTab)?ops.energyToolTab:'bookings',tabs=node('nav',null,'opx-energy-tool-tabs');
  tabs.setAttribute('aria-label','Charging operations tools');
  for(const [id,label] of ENERGY_TOOL_TABS){const control=btn(label,()=>persist(ctx,ops,{energyToolTab:id}),tab!==id);control.setAttribute('aria-pressed',String(tab===id));tabs.append(control);}wrap.append(tabs);
  if(tab==='bookings')bookings(wrap,ctx,stations,ops,money);
  else renderOperatorEnergyTools(wrap,ctx,stations,ops,tab,station=>stationPointSnapshot(station,bookingRows([station],ops)),patch=>persist(ctx,ops,patch));
 }else if(section==='statistics')statistics(wrap,ctx,stations,ops,money);else return;
 root.append(wrap);
}
