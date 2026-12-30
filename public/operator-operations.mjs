/** Operator workspace demonstration. Public directory data never implies control,
 * partnership, telemetry, real customer reservations or revenue. */
import {renderOperatorBusiness} from './operator-business.mjs';
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const hash=s=>[...String(s)].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const validId=s=>typeof s==='string'&&s.length>0&&s.length<300;
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const defaultTariff={energy:18,idle:2};
const statuses=['pending','confirmed','charging','completed','cancelled'];
const states=['available','charging','reserved','offline'];
const stateLabels={available:'Free',charging:'Booked / charging',reserved:'Reserved',offline:'Offline',pending:'Awaiting confirmation',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};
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
 return (stations||[]).filter(s=>validId(s?.id)).slice(0,8).flatMap(s=>{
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
   return {...point,status,condition:status==='offline'?'Demo maintenance required':'Demo healthy',bookings:related,queue,active,reserved};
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
 const block=panel('Charging bays · Live-style demo','Animated floor plan, bookings and queue. Extra bays and connector specifications are fictional demonstration examples, not a physical site inventory. Actual availability, safety and condition are unknown.');
 root.append(block);
 const select=node('select');select.setAttribute('aria-label','Booking station');
 for(const s of stations){const o=node('option',s.name||s.id);o.value=s.id;select.append(o);}
 select.value=station.id;select.onchange=()=>persist(ctx,ops,{stationId:select.value,pointId:null});
 block.append(select,node('p',station.demo?'Fictional demonstration hub — not a real station':station.address||station.city||'Public listing','opx-note'));
 const snapshots=stationPointSnapshot(station,rows);
 const selected=snapshots.find(p=>p.id===ops.pointId)||snapshots[0];
 const legend=node('div',null,'opx-legend');for(const s of states){const badge=pill(s);badge.textContent+=' · '+snapshots.filter(b=>b.status===s).length;legend.append(badge);}block.append(legend);
 const grid=node('div',null,'opx-bay-grid');
 for(const [i,point] of snapshots.entries()){
   const card=node('button',null,'opx-bay'+(point===selected?' opx-bay-selected':''));card.type='button';card.setAttribute('aria-pressed',String(point===selected));card.onclick=()=>persist(ctx,ops,{pointId:point.id});
   card.append(node('span','Bay '+String(i+1).padStart(2,'0'),'opx-bay-label'),chargerGraphic(point.status),node('strong',point.type),node('small',point.power),pill(point.status),node('small',point.condition),node('small',point.specification));grid.append(card);
 }
 if(!snapshots.length){block.append(node('p','Connector specification unavailable in the public directory. Bookings below are station-level examples only.','opx-note'));return;}
 block.append(grid);
 const detail=node('section',null,'opx-bay-detail');
 detail.append(node('h4','Selected bay · '+selected.type),node('p',selected.condition+' · '+(selected.active?'Charging in progress':selected.reserved?'Booking confirmed':selected.status==='offline'?'No demo slots offered while offline':'Free in the illustrative schedule'),'opx-note'));
 const slots=node('div',null,'opx-slots');
 const booked=selected.bookings.filter(b=>['confirmed','charging'].includes(b.status));
 const times=[...new Set(['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30',...booked.map(b=>b.slot)])].sort((a,b)=>parseFloat(a.replace(':','.'))-parseFloat(b.replace(':','.')));
 for(const time of times){
    const match=booked.find(b=>b.slot===time);
    const status=selected.status==='offline'?'offline':match?(match.status==='charging'?'charging':'reserved'):'available';
    const card=node('div',null,'opx-slot');card.append(node('strong',time),pill(status));if(selected.queue.some(b=>b.slot===time))card.append(node('small','Request pending','opx-note'));slots.append(card);
 }
 const line=node('p',selected.queue.length?selected.queue.length+' awaiting confirmation':'No pending requests in this bay.','opx-note');
 const queueList=node('div',null,'opx-queue-list');
 selected.queue.forEach((b,i)=>{const q=node('div',null,'opx-queue-item');q.append(node('strong','#'+(i+1)+' · '+b.id),node('small',b.slot+' · '+b.energy+' kWh requested'),pill('pending'));queueList.append(q);});
 detail.append(node('h4','Sample daily slots'),slots,node('h4','Waiting queue'),line,queueList);block.append(detail);
}
function bookings(root,ctx,stations,ops,money){
 const station=stations.find(s=>s.id===ops.stationId)||stations[0];
 const scoped=station?[station]:[];
 const rows=bookingRows(scoped,ops);const summary=summarizeOperatorBookings(rows);
 if(station)chargerVisual(root,ctx,stations,ops,station,rows);
 root.append(metrics([['Queued / booked',summary.queue,'Sample reservations'],['Charging',summary.active,'Sample sessions'],['Completed invoices',summary.completed,'Demo invoices only'],['Invoice total',money(summary.total),'No real transactions']]));
 if(!station){empty(root);renderOperatorBusiness(root,ctx,'subscriptions');return;}
 const tariff=ops.tariff||defaultTariff;
 const t=panel('Tariff draft','Edit illustrative charging rates. Changes affect new confirmations only; earlier confirmed sessions and completed invoices retain their rate. No published prices are changed.');
 const form=node('form',null,'opx-form');
 function field(label,value,max){const l=node('label',label),i=node('input');i.type='number';i.min='0';i.max=String(max);i.step='.01';i.required=true;i.value=String(value);l.append(i);return [l,i];}
 const [energy,e]=field('Energy ₹ / kWh',tariff.energy,1000),[idle,i]=field('Idle ₹ / minute (draft only)',tariff.idle,100);
 const save=node('button','Save local draft','opx-button');save.type='submit';const msg=node('p','','opx-note');msg.setAttribute('role','status');
 form.append(energy,idle,save);form.onsubmit=event=>{event.preventDefault();try{persist(ctx,ops,{tariff:validateOperatorTariff(e.value,i.value)});}catch(err){msg.textContent=err.message;}};
 t.append(form,msg);root.append(t);
 const block=panel('Booking queue & invoices','Practice confirmation, cancellation, charging progression and invoice review with generated reservations. Actions never contact stations or customers.');
 root.append(block);
 const filter=node('select');filter.setAttribute('aria-label','Booking status');
 for(const status of ['all',...statuses]){const o=node('option',status==='all'?'All bookings':stateLabels[status]);o.value=status;filter.append(o);}
 const list=node('div',null,'opx-booking-list');
 const stationMap=new Map(stations.map(s=>[s.id,s.name||s.id]));
 function draw(){list.replaceChildren();for(const b of rows.filter(r=>filter.value==='all'||r.status===filter.value)){
   const card=node('article',null,'opx-booking');const main=node('div');main.append(node('strong',b.id+' · '+stationMap.get(b.stationId)),node('small',b.date+' · '+b.slot+' · '+b.energy+' kWh illustrative · '+money(b.tariff)+'/kWh'));
   const actions=node('div',null,'opx-actions');actions.append(pill(b.status));
   const next={pending:[['Confirm','confirmed'],['Cancel','cancelled']],confirmed:[['Start demo','charging'],['Cancel','cancelled']],charging:[['Complete demo','completed']]}[b.status]||[];
   const blockedStart=rows.some(x=>x.id!==b.id&&x.pointId===b.pointId&&x.status==='charging');
   const blockedConfirm=rows.some(x=>x.id!==b.id&&x.pointId===b.pointId&&x.slot===b.slot&&['charging','confirmed'].includes(x.status));
   for(const [label,status] of next){const blocked=status==='charging'&&blockedStart||status==='confirmed'&&blockedConfirm;const action=btn(label,()=>persist(ctx,ops,{seedBookings:[...(ops.seedBookings||[]),...seedOperatorBookings(scoped).filter(b=>!(ops.seedBookings||[]).some(x=>x.id===b.id))],bookingUpdates:{...(ops.bookingUpdates||{}),[b.id]:transitionOperatorBooking(b,status,tariff.energy)}}),status==='cancelled');action.disabled=blocked;if(blocked)action.title='Another sample session occupies this bay or slot.';actions.append(action);}
   if(b.status==='completed')actions.append(node('strong',money(invoiceAmount(b))+' · demo invoice'));
   card.append(main,actions);list.append(card);
  }
  if(!list.children.length)list.append(node('p','No demo reservations in this status.','opx-note'));
 }
 filter.onchange=draw;block.append(filter,list);draw();
 renderOperatorBusiness(root,ctx,'subscriptions');
}
export function previousOperatorMonth(month){const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))-2,1));return d.toISOString().slice(0,7);}
function statistics(root,ctx,stations,ops,money){
 const now=new Date();const current=now.toISOString().slice(0,7);
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(ops.month||'')?ops.month:current;
 const control=panel('Monthly performance','Illustrative reporting for this provider only, including locally completed sample bookings for the current month. All history and comparisons are generated examples, not operator-reported figures.');
 const label=node('label','Report month','opx-month'),input=node('input');input.type='month';input.value=month;input.max=current;label.append(input);input.onchange=()=>{if(input.value&&input.value<=current)persist(ctx,ops,{month:input.value});};control.append(label);root.append(control);
 const rows=bookingRows(stations,ops),s=operatorMonthly(stations,month,rows),prev=operatorMonthly(stations,previousOperatorMonth(month),rows);
 function trend(a,b){if(!b)return 'No sample baseline';const v=Math.round((a-b)/b*100);return (v>=0?'+':'')+v+'% vs prior sample month';}
 root.append(metrics([['Sample sessions',s.sessions.toLocaleString('en-IN'),trend(s.sessions,prev.sessions)],['Sample energy',s.energy.toLocaleString('en-IN')+' kWh',trend(s.energy,prev.energy)],['Sample revenue',money(s.revenue),trend(s.revenue,prev.revenue)],['Sample avg. invoice',money(s.avgTicket),trend(s.avgTicket,prev.avgTicket)],[stations.some(x=>x.demo)?'Fictional sample hubs':'Listed locations',stations.length,stations.some(x=>x.demo)?'Demonstration sites only':'Public directory records only'],['Local demo completions',s.added,'Included in selected month']]));
 const chart=panel('Monthly activity trend','Choose daily or weekly periods and switch the chart between session count, energy and invoice revenue. Figures are synthetic.');
 const row=node('div',null,'opx-actions'),period=node('select'),measure=node('select');period.setAttribute('aria-label','Chart grouping');measure.setAttribute('aria-label','Chart measure');
 for(const [value,text] of [['weekly','Weekly periods'],['daily','Daily']]){const o=node('option',text);o.value=value;period.append(o);}
 for(const [value,text] of [['sessions','Sessions'],['energy','Energy (kWh)'],['revenue','Revenue (₹)']]){const o=node('option',text);o.value=value;measure.append(o);}
 row.append(period,measure);const bars=node('div',null,'opx-bars');const note=node('p','','opx-note');note.setAttribute('aria-live','polite');
 const fmt=(v,k)=>k==='revenue'?money(v):v.toLocaleString('en-IN')+(k==='energy'?' kWh':'');
 function draw(){bars.replaceChildren();const daily=period.value==='daily',k=measure.value,items=daily?s.daily:s.periods,prior=daily?prev.daily:prev.periods;
   bars.classList.toggle('opx-bars-daily',daily);const max=Math.max(1,...items.map(d=>d[k]),...prior.map(d=>d[k]));
   items.forEach((d,i)=>{const old=prior[i]?.[k]||0,cell=node('div',null,'opx-bar'),track=node('div',null,'opx-bar-track'),fill=node('div',null,'opx-bar-fill'),past=node('div',null,'opx-bar-past');
    const label=daily?String(d.day):['1–7','8–14','15–21','22–end'][i];fill.style.height=(d[k]/max*100)+'%';past.style.height=(old/max*100)+'%';track.append(past,fill);cell.title=label+': '+fmt(d[k],k)+' · prior: '+fmt(old,k);cell.append(node('strong',daily?'':fmt(d[k],k)),track,node('small',label));bars.append(cell);
   });
   note.textContent='Green: '+month+' · blue: '+previousOperatorMonth(month)+' · peak sample session day: '+(s.sessions?s.peakDay:'—')+'.';
 }
 period.onchange=draw;measure.onchange=draw;chart.append(row,bars,note);root.append(chart);draw();
 const table=panel('Weekly breakdown','Sample total sessions, energy delivered and invoice revenue for each period.');
 const tableEl=node('table',null,'opx-stat-table'),thead=node('thead'),tr=node('tr');for(const h of ['Days','Sessions','Energy','Revenue'])tr.append(node('th',h));thead.append(tr);tableEl.append(thead);
 const body=node('tbody');s.periods.forEach((p,i)=>{const r=node('tr');for(const v of [['1–7','8–14','15–21','22–end'][i],String(p.sessions),fmt(p.energy,'energy'),fmt(p.revenue,'revenue')])r.append(node('td',v));body.append(r);});tableEl.append(body);table.append(tableEl);root.append(table);
 if(!stations.length)empty(root);
}
export function renderOperatorOperations(root,ctx,section){
 const stations=operationStations(ctx),ops=getOperatorOps(ctx.state,ctx.provider),money=ctx.money||rupee;
 const wrap=node('div',null,'opx-workspace');wrap.append(node('p','DEMO WORKSPACE · Public listed locations or fictional sample hubs. No operator account, live charger control, real billing or customer data.','opx-disclaimer'));
 if(section==='bookings')bookings(wrap,ctx,stations,ops,money);else if(section==='statistics')statistics(wrap,ctx,stations,ops,money);else return;
 root.append(wrap);
}
