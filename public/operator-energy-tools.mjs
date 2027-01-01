// Device-local, company-scoped what-if tools. No charger commands, real telemetry,
// battery compatibility verification, swapping services or payments are performed.
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const button=(text,fn,secondary=false)=>{const b=node('button',text,'opx-button'+(secondary?' opx-secondary':''));b.type='button';b.onclick=fn;return b;};
const panel=(heading,note)=>{const p=node('section',null,'opx-panel opx-tool-panel');p.append(node('h3',heading),node('p',note,'opx-note'));return p;};
const labelInput=(label,value,min,max,step='.1')=>{const l=node('label',label,'opx-tool-field'),i=node('input');i.type='number';i.min=String(min);i.max=String(max);i.step=step;i.required=true;i.value=String(value);i.setAttribute('aria-label',label);l.append(i);return [l,i];};
const hash=s=>[...String(s)].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
const finite=(value,min,max,label)=>{const n=Number(value);if(value===''||value==null||!Number.isFinite(n)||n<min||n>max)throw Error(label+' must be '+min+'–'+max+'.');return n;};
const deci=n=>Math.floor((Number(n)+1e-8)*10);
const readMap=(value,key)=>value&&typeof value==='object'&&Object.hasOwn(value,key)?value[key]:undefined;
const dateLabel=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'—';
const kw=n=>Number(n).toFixed(1)+' kW';
const statusLabels={healthy:'Healthy',attention:'Attention',offline:'Offline',open:'Open',working:'In review',resolved:'Resolved',ready:'Ready',charging:'Charging',inspection:'Inspection',reserved:'Reserved',issued:'Awaiting return',completed:'Completed',cancelled:'Cancelled'};
function badge(status){return node('span',statusLabels[status]||status,'opx-tool-badge opx-tool-'+status);}
function metric(label,value,detail){const p=node('article',null,'opx-tool-metric');p.append(node('small',label),node('strong',value),node('span',detail));return p;}
function metrics(...values){const box=node('div',null,'opx-tool-metrics');box.append(...values.map(v=>metric(...v)));return box;}
function selectOptions(label,values,selected){const l=node('label',label,'opx-tool-field'),s=node('select');s.setAttribute('aria-label',label);for(const [id,text] of values){const o=node('option',text);o.value=id;s.append(o);}s.value=selected;l.append(s);return [l,s];}

export const ENERGY_TOOL_TABS=Object.freeze([['bookings','Charging bookings'],['balance','Smart load balancing'],['health','Charger health'],['swap','Battery swapping']]);
export function chargerRating(point){
 const match=String(point?.power||'').match(/(\d+(?:\.\d+)?)\s*kW\b/i);const power=match?Number(match[1]):NaN;
 return Number.isFinite(power)&&power>0&&power<=1000?Math.floor(power*10)/10:22;
}
export function defaultLoadScenario(points=[]){
 const demands=Object.fromEntries(points.map(p=>[p.id,p.status==='offline'?0:p.status==='charging'?Math.floor(chargerRating(p)*8)/10:p.status==='reserved'?Math.floor(chargerRating(p)*6)/10:0]));
 const offered=Object.values(demands).reduce((a,b)=>a+b,0),base=15;
 return {capacity:Math.max(40,Math.ceil((offered*.7+base)/10)*10),base,priority:'',demands};
}
/** Allocation in integer tenths of kW to avoid rounding above any bound.
 * Fair-share water filling; optional prioritized bay first. Offline bays get zero. */
export function calculateSmartLoad(points,scenario){
 const capacity=deci(finite(scenario.capacity,0,10000,'Site capacity'));
 const base=deci(finite(scenario.base,0,capacity/10,'Non-charging load'));
 const rows=points.map(p=>{
  const max=deci(chargerRating(p));
  const request=deci(finite(readMap(scenario.demands,p.id)??0,0,max/10,'Bay request'));
  return {id:p.id,requested: p.status==='offline'?0:request,limit:max,allocated:0,offline:p.status==='offline'};
 });
 const priority=rows.find(r=>r.id===scenario.priority&&!r.offline);
 if(scenario.priority&&!priority)throw Error('Select an operational priority bay or Fair share.');
 let remaining=capacity-base;
 if(priority){priority.allocated=Math.min(priority.requested,remaining);remaining-=priority.allocated;}
 let pending=rows.filter(r=>r!==priority&&r.requested>0);
 while(remaining>0&&pending.length){
  const share=Math.max(1,Math.floor(remaining/pending.length));
  for(const row of pending){const add=Math.min(share,row.requested-row.allocated,remaining);row.allocated+=add;remaining-=add;if(!remaining)break;}
  pending=pending.filter(r=>r.allocated<r.requested);
 }
 const allocated=rows.reduce((s,r)=>s+r.allocated,0),requested=rows.reduce((s,r)=>s+r.requested,0);
 return {capacity:capacity/10,base:base/10,allocated:allocated/10,requested:requested/10,headroom:(capacity-base-allocated)/10,unserved:(requested-allocated)/10,rows:rows.map(r=>({...r,requested:r.requested/10,allocated:r.allocated/10,limit:r.limit/10}))};
}
function safeScenario(points,raw){const defaults=defaultLoadScenario(points);const scenario={...defaults,...raw,demands:{...defaults.demands,...raw?.demands}};try{calculateSmartLoad(points,scenario);return scenario;}catch{return defaults;}}
function toolState(ops,station){const data=readMap(ops.energyTools,station.id);return data&&typeof data==='object'?data:{};}

export function sampleChargerHealth(points,checkCount=0){
 return points.map((p,i)=>{
  const h=hash(p.id),status=p.status==='offline'?'offline':i===1?'attention':'healthy',online=status!=='offline',power=p.status==='charging'?Math.round(chargerRating(p)*.76*10)/10:0;
  return {id:p.id,label:'Bay '+String(i+1).padStart(2,'0'),type:p.type,rating:chargerRating(p),status,power:online?power:0,temperature:online?(status==='attention'?53:32+(h+checkCount)%8):null,connectivity:online?'Connected (sample)':'Disconnected (sample)',fault:status==='offline'?'Communication timeout':status==='attention'?'Thermal warning':'No sample fault',uptime:online?Math.min(100,95.1+(h%40)/10):83.7};
 });
}
export function createHealthTicket(tickets,health,reason,now=new Date().toISOString()){
 if(!health?.id||!String(reason).trim()||String(reason).trim().length>180)throw Error('Enter a maintenance note (1–180 characters).');
 if(tickets.some(t=>t.pointId===health.id&&t.status!=='resolved'))throw Error('An unresolved local ticket already exists for this bay.');
 const id='MT-'+String(tickets.length+1).padStart(3,'0');
 return [...tickets,{id,pointId:health.id,bay:health.label,reason:String(reason).trim(),status:'open',createdAt:now,updatedAt:now}];
}
export function transitionHealthTicket(tickets,id,status,now=new Date().toISOString()){
 const ticket=tickets.find(t=>t.id===id);const allowed={open:['working','resolved'],working:['resolved']};
 if(!ticket||!allowed[ticket.status]?.includes(status))throw Error('Invalid maintenance ticket transition.');
 return tickets.map(t=>t.id===id?{...t,status,updatedAt:now}:t);
}
export const SAMPLE_SWAP_FAMILIES=Object.freeze([
 {id:'S-A48',label:'Sample family A · 48 V',capacity:'2.0 kWh'},
 {id:'S-B60',label:'Sample family B · 60 V',capacity:'3.0 kWh'},
 {id:'S-C72',label:'Sample family C · 72 V',capacity:'4.0 kWh'}
]);
export function sampleSwapInventory(){
 return {packs:SAMPLE_SWAP_FAMILIES.flatMap((f,i)=>Array.from({length:3},(_,j)=>({id:'PK-'+(i+1)+'0'+(j+1),family:f.id,status:j===0?'ready':j===1?'ready':i===1?'inspection':'charging',soc:j===0?100:j===1?94:i===1?null:62}))),reservations:[]};
}
export function reserveSwap(inventory,family,now=new Date().toISOString()){
 if(!SAMPLE_SWAP_FAMILIES.some(f=>f.id===family))throw Error('Choose a sample compatible battery family.');
 const pack=inventory.packs.find(p=>p.family===family&&p.status==='ready'&&p.soc>=90);if(!pack)throw Error('No ready packs in this sample family.');
 const id='SW-'+String(inventory.reservations.length+1).padStart(3,'0');
 return {packs:inventory.packs.map(p=>p.id===pack.id?{...p,status:'reserved'}:p),reservations:[...inventory.reservations,{id,packId:pack.id,family,status:'reserved',createdAt:now,updatedAt:now}]};
}
export function advanceSwap(inventory,id,next,now=new Date().toISOString()){
 const r=inventory.reservations.find(x=>x.id===id);if(!r||r.status!=='reserved'||!['completed','cancelled'].includes(next))throw Error('Invalid swap reservation transition.');
 const pack=inventory.packs.find(p=>p.id===r.packId);if(!pack||pack.status!=='reserved')throw Error('The reserved pack is no longer available in this sample inventory.');
 return {packs:inventory.packs.map(p=>p.id===pack.id?{...p,status:next==='completed'?'issued':'ready',soc:next==='completed'?null:p.soc}:p),reservations:inventory.reservations.map(x=>x.id===id?{...x,status:next,updatedAt:now}:x)};
}
export function updateSwapPack(inventory,id,next){
 const pack=inventory.packs.find(p=>p.id===id);const allowed={charging:['ready','inspection'],ready:['inspection'],inspection:['charging'],issued:['inspection']};
 if(!pack||!allowed[pack.status]?.includes(next))throw Error('Invalid pack transition.');
 return {...inventory,packs:inventory.packs.map(p=>p.id===id?{...p,status:next,soc:next==='ready'?100:next==='charging'?45:null}:p)};
}
function renderLoad(host,points,saved,persist){
 let scenario=safeScenario(points,saved.load),result=calculateSmartLoad(points,scenario);
 const box=panel('Smart load balancing','Simulation only. Configure an illustrative site power budget; no actual site capacity, equipment rating or electrical setting has been verified. A qualified operator must confirm all hardware limits.');
 const summary=node('div',null,'opx-tool-summary'),bar=node('div',null,'opx-tool-meter'),barBase=node('i'),barChg=node('i');bar.append(barBase,barChg);
 const [cl,ci]=labelInput('Sample site capacity (kW)',scenario.capacity,0,10000),[bl,bi]=labelInput('Other site load (kW)',scenario.base,0,10000);
 const [pl,pi]=selectOptions('Allocation priority',[['','Fair share'],...points.filter(p=>p.status!=='offline').map(p=>[p.id,'Bay '+String(points.indexOf(p)+1).padStart(2,'0')+' · '+p.type])],scenario.priority||'');
 const form=node('form',null,'opx-tool-form'),inputs=node('div',null,'opx-tool-form-grid'),requestList=node('div',null,'opx-tool-list'),msg=node('p','','opx-note');msg.setAttribute('role','status');inputs.append(cl,bl,pl);form.append(inputs);
 const rows=points.map((p,i)=>{
  const row=node('article',null,'opx-tool-row'),title=node('div'),[l,input]=labelInput('Requested kW · Bay '+String(i+1).padStart(2,'0'),p.status==='offline'?0:readMap(scenario.demands,p.id)||0,0,chargerRating(p));input.disabled=p.status==='offline';title.append(node('strong','Bay '+String(i+1).padStart(2,'0')+' · '+p.type),node('small',p.status==='offline'?'Offline · no allocation':kw(chargerRating(p))+' sample maximum'));const allocation=node('strong','','opx-tool-allocation');row.append(title,l,allocation);requestList.append(row);return {input,id:p.id,allocation};
 });
 const actions=node('div',null,'opx-tool-actions'),submit=node('button','Save sample scenario','opx-button');submit.type='submit';
 actions.append(submit,button('Reset sample',()=>persist({load:defaultLoadScenario(points)}),true));form.append(requestList,actions,msg);
 function read(){return {capacity:Number(ci.value),base:Number(bi.value),priority:pi.value,demands:Object.fromEntries(rows.map(r=>[r.id,r.input.value]))};}
 function draw(){try{if(ci.value===''||bi.value==='')throw Error('Enter both power values.');scenario=read();result=calculateSmartLoad(points,scenario);msg.textContent='Illustrative allocation only. '+(result.unserved?kw(result.unserved)+' requested charging power deferred.':'All requested power fits the sample budget.');submit.disabled=false;
  summary.replaceChildren(metrics(['Charging power',kw(result.allocated),'Of '+kw(result.requested)+' requested'],['Other site load',kw(result.base),'Reserved before chargers'],['Spare headroom',kw(result.headroom),'Within sample capacity']));
  barBase.style.width=(result.capacity?result.base/result.capacity*100:0)+'%';barChg.style.width=(result.capacity?result.allocated/result.capacity*100:0)+'%';
  result.rows.forEach((r,i)=>rows[i].allocation.textContent=kw(r.allocated)+' allocated');
 }catch(err){msg.textContent=err.message;submit.disabled=true;}}
 for(const input of [ci,bi,pi,...rows.map(r=>r.input)])input.oninput=draw;
 form.onsubmit=e=>{e.preventDefault();draw();if(!submit.disabled)persist({load:scenario});};
 box.append(summary,bar,node('small','Gray = other site load · Green = allocated charging power · Empty = headroom','opx-note'),form);host.append(box);draw();
}
function renderHealth(host,points,saved,persist){
 const checked=Number.isInteger(saved.healthChecks)?saved.healthChecks:0,health=sampleChargerHealth(points,checked),tickets=Array.isArray(saved.tickets)?saved.tickets:[];
 const box=panel('Charger health monitoring','Illustrative sensor readings and local maintenance tickets. These readings are generated examples, not actual electrical measurements or diagnoses.');
 box.append(metrics(['Healthy',health.filter(h=>h.status==='healthy').length,'Sample bays'],['Attention / offline',health.filter(h=>h.status!=='healthy').length,'Sample alerts'],['Unresolved tickets',tickets.filter(t=>t.status!=='resolved').length,'Local records']));
 const head=node('div',null,'opx-tool-actions');head.append(button('Refresh sample readings',()=>persist({healthChecks:checked+1,healthCheckedAt:new Date().toISOString()}),true),node('small',saved.healthCheckedAt?'Sample refreshed '+dateLabel(saved.healthCheckedAt):'Static sample readings · no telemetry','opx-note'));box.append(head);
 const cards=node('div',null,'opx-tool-card-grid');for(const h of health){
  const card=node('article',null,'opx-tool-card'),top=node('div',null,'opx-tool-card-heading');top.append(node('strong',h.label+' · '+h.type),badge(h.status));card.append(top,node('p',h.fault,'opx-note'));
  const stats=node('div',null,'opx-tool-readings');for(const [label,value] of [['Output',kw(h.power)],['Temperature',h.temperature==null?'Unavailable':h.temperature+'°C'],['Sample uptime',h.uptime.toFixed(1)+'%'],['Connectivity',h.connectivity]]){const x=node('div');x.append(node('small',label),node('strong',value));stats.append(x);}card.append(stats);cards.append(card);
 }box.append(cards);host.append(box);
 const tbox=panel('Maintenance tickets','Record and track a simulated issue without dispatching technicians or changing charger status.');
 const form=node('form',null,'opx-tool-form'),[l,sel]=selectOptions('Maintenance bay',health.map(h=>[h.id,h.label+' · '+h.type]),health.find(h=>h.status!=='healthy')?.id||health[0]?.id),noteLabel=node('label','Issue / maintenance note','opx-tool-field'),note=node('input'),msg=node('p','','opx-note');note.required=true;note.maxLength=180;note.placeholder='e.g. Review sample communication timeout';note.setAttribute('aria-label','Issue / maintenance note');noteLabel.append(note);const submit=node('button','Create local ticket','opx-button');submit.type='submit';msg.setAttribute('role','status');
 form.append(l,noteLabel,submit,msg);form.onsubmit=e=>{e.preventDefault();try{persist({tickets:createHealthTicket(tickets,health.find(h=>h.id===sel.value),note.value)});}catch(err){msg.textContent=err.message;}};
 tbox.append(form);
 for(const ticket of tickets.slice().reverse()){
  const row=node('article',null,'opx-tool-row'),info=node('div'),actions=node('div',null,'opx-tool-actions');info.append(node('strong',ticket.id+' · '+ticket.bay),node('p',ticket.reason),node('small',dateLabel(ticket.updatedAt)));actions.append(badge(ticket.status));if(ticket.status==='open')actions.append(button('Review',()=>persist({tickets:transitionHealthTicket(tickets,ticket.id,'working')}),true));if(ticket.status!=='resolved')actions.append(button('Resolve',()=>persist({tickets:transitionHealthTicket(tickets,ticket.id,'resolved')}),true));row.append(info,actions);tbox.append(row);
 }
 if(!tickets.length)tbox.append(node('p','No local maintenance tickets.','opx-note'));host.append(tbox);
}
function renderSwap(host,saved,persist){
 const inv=saved.swap?.packs&&saved.swap?.reservations?saved.swap:sampleSwapInventory();
 const box=panel('Battery swapping management','Fictional battery packs and swap reservations stored here only. Pack voltage does not establish compatibility: exact connector, battery family, manufacturer and approved swapping system must be verified for real use.');
 box.append(metrics(['Ready packs',inv.packs.filter(p=>p.status==='ready'&&p.soc>=90).length,'Sample inventory'],['Reserved packs',inv.packs.filter(p=>p.status==='reserved').length,'Local reservations'],['Charging / inspection',inv.packs.filter(p=>['charging','inspection'].includes(p.status)).length,'Unavailable sample packs']));
 const families=node('div',null,'opx-tool-card-grid');
 for(const family of SAMPLE_SWAP_FAMILIES){
  const card=node('article',null,'opx-tool-card'),top=node('div',null,'opx-tool-card-heading'),packs=inv.packs.filter(p=>p.family===family.id),ready=packs.filter(p=>p.status==='ready'&&p.soc>=90).length;top.append(node('strong',family.label),node('small',ready+' ready','opx-note'));card.append(top,node('small',family.capacity+' · Fictional compatibility code '+family.id,'opx-note'));
  for(const pack of packs){
   const row=node('div',null,'opx-pack-row'),info=node('div'),actions=node('div',null,'opx-tool-actions');info.append(node('strong','▰ '+pack.id),node('small',pack.soc==null?'SOC unavailable':pack.soc+'% SOC'));actions.append(badge(pack.status));
   const next={charging:['Mark ready','ready'],ready:['Inspect','inspection'],inspection:['To charging','charging'],issued:['Return to inspection','inspection']}[pack.status];
   if(next)actions.append(button(next[0],()=>persist({swap:updateSwapPack(inv,pack.id,next[1])}),true));row.append(info,actions);card.append(row);
  }
  const reserve=button('Reserve sample pack',()=>persist({swap:reserveSwap(inv,family.id)}));reserve.disabled=!ready;card.append(reserve);families.append(card);
 }box.append(families);host.append(box);
 const history=panel('Swap reservations & history','Completing a reservation simulates issuing a pack; it cannot be reserved again until it returns to inspection and charging. Cancelling releases the reserved pack.');
 for(const r of inv.reservations.slice().reverse()){
  const row=node('article',null,'opx-tool-row'),info=node('div'),actions=node('div',null,'opx-tool-actions');info.append(node('strong',r.id+' · '+r.packId),node('small',r.family+' · '+dateLabel(r.updatedAt)));actions.append(badge(r.status));if(r.status==='reserved')actions.append(button('Complete sample swap',()=>persist({swap:advanceSwap(inv,r.id,'completed')})),button('Cancel reservation',()=>persist({swap:advanceSwap(inv,r.id,'cancelled')}),true));row.append(info,actions);history.append(row);
 }
 if(!inv.reservations.length)history.append(node('p','No sample reservations yet. Use Reserve sample pack to start.','opx-note'));host.append(history);
}
export function renderOperatorEnergyTools(root,ctx,stations,ops,tab,pointsFor,update){
 if(!stations.length){root.append(node('p','No company stations or fictional hubs available.','opx-empty'));return;}
 const station=stations.find(s=>s.id===ops.stationId)||stations[0],saved=toolState(ops,station),points=pointsFor(station);
 const selector=panel('Station scope','Only this company’s records are selectable. Equipment and inventory are simulated even when a station comes from a public directory.');
 const select=node('select'),search=node('input'),count=node('small','','opx-note');search.type='search';search.placeholder='Find station by name or city';search.setAttribute('aria-label','Search energy tool stations');select.setAttribute('aria-label','Energy tool station');
 const draw=()=>{const q=String(search.value||'').toLowerCase().trim(),matches=stations.filter(s=>!q||[s.name,s.city,s.address].some(v=>String(v||'').toLowerCase().includes(q)));select.replaceChildren();for(const s of matches.includes(station)?matches:[station,...matches]){const o=node('option',s.name||s.id);o.value=s.id;select.append(o);}select.value=station.id;count.textContent=matches.length+' of '+stations.length+' choices';};draw();search.oninput=draw;select.onchange=()=>update({stationId:select.value,pointId:null});selector.append(search,select,count);root.append(selector);
 const persist=patch=>update({energyTools:{...ops.energyTools,[station.id]:{...saved,...patch}}});
 if(tab==='balance')renderLoad(root,points,saved,persist);
 else if(tab==='health')renderHealth(root,points,saved,persist);
 else if(tab==='swap')renderSwap(root,saved,persist);
}
