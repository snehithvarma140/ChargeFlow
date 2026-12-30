/** Operator workspace demonstration. Public directory data never implies control,
 * partnership, telemetry, real customer reservations or revenue. */
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const hash=s=>[...String(s)].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const validId=s=>typeof s==='string'&&s.length>0&&s.length<300;
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const defaultTariff={energy:18,idle:2};
const statuses=['pending','confirmed','charging','completed','cancelled'];
const states=['available','charging','reserved','offline'];
const stateLabels={available:'Available',charging:'Charging',reserved:'Reserved',offline:'Offline',pending:'Awaiting confirmation',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled'};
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
export function seedOperatorBookings(stations,now=Date.now()){
 const date=new Date(now).toISOString().slice(0,10);
 return (stations||[]).filter(s=>validId(s?.id)).slice(0,8).flatMap((s,index)=>{
   const h=hash(s.id),code=h.toString(36).toUpperCase(),base={stationId:s.id,tariff:defaultTariff.energy,date,energy:8+h%33};
   return [{...base,id:'DEMO-'+code+'A',slot:(9+index%7)+':00',status:statuses[index%4]},
    {...base,id:'DEMO-'+code+'B',slot:(10+index%7)+':30',status:'completed',energy:4+(h%25)}];
 });
}
export function bookingRows(stations,ops={},now=Date.now()){
 const ids=new Set((stations||[]).map(s=>s.id));
 const existing=Array.isArray(ops.seedBookings)?ops.seedBookings:[];
 const present=new Set(existing.map(b=>b.id));
 const seeded=[...existing,...seedOperatorBookings(stations,now).filter(b=>!present.has(b.id))];
 // Additional currently visible sites get sample rows, while previous rows
 // retain their IDs and state across filters. Explicitly demo-only.
 return seeded.filter(b=>ids.has(b.stationId)&&statuses.includes(b.status)&&validId(b.id)).map(b=>{
   const override=ops.bookingUpdates?.[b.id];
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
 if(!count)return {weeks:[0,0,0,0],energy:0,sessions:0,revenue:0,avgTicket:0,utilization:0};
 const weeks=Array.from({length:4},(_,i)=>Math.round(count*(18+((seed>>>i*5)%23))));
 const syntheticSessions=weeks.reduce((a,b)=>a+b,0);
 const currentMonth=new Date(now).toISOString().slice(0,7);
 const realDemo=month===currentMonth?summarizeOperatorBookings(rows):summarizeOperatorBookings([]);
 const sessions=syntheticSessions+realDemo.completed,energy=Math.round(syntheticSessions*(13+seed%8)+realDemo.energy);
 const revenue=round((syntheticSessions*(13+seed%8))*defaultTariff.energy+realDemo.total);
 if(month===currentMonth)weeks[3]+=realDemo.completed;
 return {weeks,energy,sessions,revenue,avgTicket:sessions?Math.round(revenue/sessions):0,utilization:Math.min(100,22+seed%40)};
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
function points(root,ctx,stations){
 const rows=listChargerPoints(stations);
 const listed=rows.reduce((n,s)=>n+s.knownCount,0),examples=rows.flatMap(r=>r.examples);
 root.append(metrics([['Public directory sites',rows.length,'Selected provider / map area'],['Specified connector count',listed,'Only source-provided counts'],['Demo active points',examples.filter(x=>x.status==='charging').length,'Illustrative, not connected'],['Demo offline points',examples.filter(x=>x.status==='offline').length,'Illustrative, not detected']]));
 const block=panel('Station point visualization','Status lights below are generated examples. Real availability is unknown; no charger connection or remote controls are active.');
 const legend=node('div',null,'opx-legend');for(const s of states)legend.append(pill(s));block.append(legend);root.append(block);
 if(!rows.length)return empty(block);
 const select=node('select');select.setAttribute('aria-label','Filter visual stations');const all=node('option','All listed sites');all.value='';select.append(all);
 for(const {station} of rows){const o=node('option',station.name||station.id);o.value=station.id;select.append(o);}
 const grid=node('div',null,'opx-grid');let limit=12;
 const more=btn('Show more listed sites',()=>{limit+=12;draw();},true);
 const draw=()=>{grid.replaceChildren();const filtered=rows.filter(r=>!select.value||select.value===r.station.id);
   for(const r of filtered.slice(0,limit)){
    const card=node('article',null,'opx-site');card.append(node('h4',r.station.name||r.station.id),node('p',r.station.address||r.station.city||'Public listing','opx-note'),node('small','Actual status: unknown'));
    const p=node('div',null,'opx-point-grid');
    for(const ex of r.examples) {const t=node('div',null,'opx-point');t.append(node('span','ϟ','opx-point-icon'),node('strong',ex.type),node('small',ex.power),pill(ex.status));p.append(t);}
    if(!r.examples.length)p.append(node('p','Connector details not available in this public record.'));
    if(r.unquantified)card.append(node('p','Connector quantity unspecified: one visual sample per listed type.','opx-note'));
    card.append(p);
    if(r.station.sourceUrl&&/^https:\/\//.test(r.station.sourceUrl)){const a=node('a','Public source');a.href=r.station.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}
    grid.append(card);
   }
   more.hidden=filtered.length<=limit;
 };
 select.onchange=()=>{limit=12;draw();};block.append(select,grid,more);draw();
}
function bookings(root,ctx,stations,ops,money){
 const rows=bookingRows(stations,ops);const summary=summarizeOperatorBookings(rows);
 root.append(metrics([['Queued / booked',summary.queue,'Sample reservations'],['Charging',summary.active,'Sample sessions'],['Completed invoices',summary.completed,'Demo invoices only'],['Invoice total',money(summary.total),'No real transactions']]));
 if(!stations.length)return empty(root);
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
   for(const [label,status] of next)actions.append(btn(label,()=>persist(ctx,ops,{seedBookings:[...(ops.seedBookings||[]),...seedOperatorBookings(stations).filter(b=>!(ops.seedBookings||[]).some(x=>x.id===b.id))],bookingUpdates:{...(ops.bookingUpdates||{}),[b.id]:transitionOperatorBooking(b,status,tariff.energy)}}),status==='cancelled'));
   if(b.status==='completed')actions.append(node('strong',money(invoiceAmount(b))+' · demo invoice'));
   card.append(main,actions);list.append(card);
  }
  if(!list.children.length)list.append(node('p','No demo reservations in this status.','opx-note'));
 }
 filter.onchange=draw;block.append(filter,list);draw();
}
function statistics(root,ctx,stations,ops,money){
 const now=new Date();const current=now.toISOString().slice(0,7);
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(ops.month||'')?ops.month:current;
 const control=panel('Monthly performance','Explore an illustrative monthly history based on selected listed sites, plus locally completed sample bookings for the current month. These are not operator-reported figures.');
 const label=node('label','Report month','opx-month'),input=node('input');input.type='month';input.value=month;input.max=current;label.append(input);input.onchange=()=>{if(input.value&&input.value<=current)persist(ctx,ops,{month:input.value});};control.append(label);root.append(control);
 const s=operatorMonthly(stations,month,bookingRows(stations,ops));
 root.append(metrics([['Illustrative sessions',s.sessions,month],['Illustrative energy',s.energy.toLocaleString('en-IN')+' kWh','Sample total'],['Illustrative revenue',money(s.revenue),'No actual revenue'],['Sample avg. invoice',money(s.avgTicket),'Energy-based estimate']]));
 const chart=panel('Sessions by period of month','Synthetic sessions, not observed demand or station utilization.');const bars=node('div',null,'opx-bars');
 const max=Math.max(1,...s.weeks);
 s.weeks.forEach((v,i)=>{const cell=node('div',null,'opx-bar');const fill=node('div',null,'opx-bar-fill');fill.style.height=(v/max*100)+'%';const track=node('div',null,'opx-bar-track');track.append(fill);cell.append(node('strong',v),track,node('small','Period '+(i+1)));bars.append(cell);});
 chart.append(bars);root.append(chart);
 if(!stations.length)empty(root);
}
export function renderOperatorOperations(root,ctx,section){
 const stations=Array.isArray(ctx.stations)?ctx.stations:[],ops=getOperatorOps(ctx.state,ctx.provider),money=ctx.money||rupee;
 const wrap=node('div',null,'opx-workspace');wrap.append(node('p','DEMO WORKSPACE · Public station listings only. No operator account, live charger control, real billing or customer data.','opx-disclaimer'));
 if(section==='points')points(wrap,ctx,stations);else if(section==='bookings')bookings(wrap,ctx,stations,ops,money);else if(section==='statistics')statistics(wrap,ctx,stations,ops,money);else return;
 root.append(wrap);
}
