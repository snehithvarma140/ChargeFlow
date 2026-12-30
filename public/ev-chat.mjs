import {aiCategory,browserCategory,scrubIssue} from './assist-ai.mjs';

const MG_BATTERY='https://www.mgmotor.co.in/blogs/how-long-does-an-ev-battery-last';
const HELP_112='https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss';
const SWAP='https://www.batterysmart.in/';
const TOPICS={
 battery:{title:'Battery health',body:'State of charge (SOC) tells you how much energy remains now. State of health (SOH) estimates how much capacity the battery retains compared with when new. They are different measurements. A dashboard warning alone cannot establish SOH; ask a qualified EV service centre for model-specific diagnostics. Charging habits, temperature, driving and battery chemistry can affect range and health.',action:'care',actionLabel:'Explore EV Care'},
 charging:{title:'Charging your EV',body:'AC charging typically suits longer stays; DC fast charging can deliver energy faster if both the EV and charger support it. Check the exact connector, permitted power, tariff and operator availability in advance. EVFlow can help find listed stations, but current bookings and payments are demos. Follow your vehicle’s manual for charging limits and do not use damaged equipment.',action:'bookings',actionLabel:'Open charging bookings'},
 swap:{title:'Battery swapping',body:'Swapping replaces a depleted removable battery with a charged compatible pack at a supported station. The vehicle and swap provider must use the same approved battery system; most fixed-pack EV cars cannot be routinely swapped. Follow the provider’s process, confirm price and availability, and never dismantle a traction battery yourself.',action:'bookings',actionLabel:'Open swap options',link:SWAP,linkLabel:'Battery Smart provider'},
 range:{title:'Range and trip planning',body:'Actual range depends on remaining charge, usable capacity, speed, temperature, terrain, traffic, load and climate control. Plan a buffer and compatible charging stops instead of relying on the advertised range. Avoid driving on a warning or a depleted battery. EVFlow can estimate route and charging stops from manually entered vehicle data.',action:'trip',actionLabel:'Plan a trip'},
 care:{title:'Service and repair',body:'For electrical, braking, motor, inverter or high-voltage battery problems, use a qualified EV workshop or manufacturer-authorized service centre. Ask for the diagnostic report, estimate and warranty coverage before accepting work. EVFlow’s directory and demo appointments are a starting point; confirm workshop availability and capability directly.',action:'care',actionLabel:'Find EV Care options'},
 parts:{title:'Parts and accessories',body:'Match accessories to your exact vehicle brand, model, variant and model year. Confirm manufacturer approval, electrical load, fit, warranty impact and safety compatibility with an authorized installer before buying. Visual previews are illustrative and do not certify compatibility.',action:'care',actionLabel:'Explore parts and accessories'},
 cost:{title:'Charging costs',body:'An estimated energy charge is kWh delivered × tariff in ₹/kWh, plus any applicable session, parking or other disclosed fees. Compare compatible options, including home charging, and confirm the actual price with the operator. Your energy use, tariffs and any other fees determine your real running cost.',action:'charging-plan',actionLabel:'Open charging plan'},
 commercial:{title:'Commercial EV charging',body:'For taxis, autos and delivery riders, estimate energy need from daily distance and efficiency. Compare home, public and swap costs; plan charging during normal idle time rather than losing profitable trips. Demand suggestions and savings calculations in EVFlow are illustrative unless supported by operator or fleet data.',action:'commercial',actionLabel:'Commercial driver tools'},
 explore:{title:'Buying or renting an EV',body:'Compare real-world range, charging connector, battery health records, warranty, service availability, running cost, insurance and vehicle ownership history. For a used EV, request verified documents and get a qualified inspection before paying. EVFlow’s marketplace currently demonstrates listings and requests; it is not a verified seller or a live transaction service.',action:'explore',actionLabel:'Explore EVs'},
 location:{title:'Vehicle location & safety',body:'You can save a parking pin, level and photo locally. Live location, remote lock, movement, towing and theft/geofence alerts need authorized vehicle or tracker integration. EVFlow cannot currently verify or control these features remotely. For a possible theft, contact local authorities instead of confronting anyone.',action:'care',actionLabel:'Open vehicle safety tools'},
 booking:{title:'Bookings, payments & wallet',body:'Choose a listed station and a suitable time, then review cost, connector and any other fees. EVFlow supports a simulated charging, booking, notification, wallet/payment and receipt flow. Real reservations, charging and money transfer require operator and payment integrations.',action:'bookings',actionLabel:'View bookings'},
 facilities:{title:'Charging stop facilities',body:'Before travelling, check a station’s opening hours, facilities and actual availability. EVFlow shows an illustrative facility booking flow with a local hub example. Confirm the venue and service directly before relying on a reservation.',action:'facilities',actionLabel:'View facilities'},
 general:{title:'Understanding electric vehicles',body:'An EV uses an electric motor powered by a battery instead of relying solely on a conventional engine. Key ownership questions include usable range, electricity and charging costs, charger compatibility, battery warranty and qualified servicing. Ask about charging, battery health, trip planning, repairs or buying.'},
};
const format=(topic,context={})=>({...TOPICS[topic],topic,...context});
const normalized=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
function symptomText(t){
 return /\b(fault|warning|not working|doesn.?t work|won.?t|cannot|can.?t|not charging|charge fails|charge stopped|error|broken|breakdown|failed|failing|trouble|stranded|damage|overheat|smoke|burning|stopped|red light|dashboard|loss of|abnormal|noise|leaking|puncture|flat tyre|flat tire)\b/.test(t);
}
const educational=t=>/\b(what is|what are|what does|difference|meaning|explain|how (?:does|do|long|much|many|to|can)|tell me|learn|compare|guide|cost|price|worth|better|which|recommend|buy|rent|sell)\b/.test(t);
function fromTriage(result,profile,manufacturerSource){
 const brand=manufacturerSource?.(profile,profile?.model||'');
 return {topic:'symptom',severity:result.severity,title:result.title,body:result.meaning,steps:result.steps,
  link:result.severity==='emergency'?HELP_112:result.source||brand?.manual||brand?.support,
  linkLabel:result.severity==='emergency'?'Emergency response information':'Official vehicle guidance',
  phone:result.severity==='emergency'?'112':undefined,
  action:['emergency','stop','recovery'].includes(result.severity)?undefined:'care',
  actionLabel:'View EV Care',
  detail:true};
}
export function answerEVChat(message,{previous=null,profile=null,triageIssue,manufacturerSource}={}){
 const raw=String(message||'').trim().slice(0,500),t=normalized(raw);
 const safety=triageIssue({description:raw,profile,model:profile?.model||'',year:profile?.year||''});
 const followup=/^(?:and\s+)?(?:what (?:next|about|if)|how (?:much|long|often|about)|(?:can|should|must|do) i|is (?:it|that|this)|why|then|what should i do)/.test(t);
 // A new emergency always overrides the previous context.
 if(safety.severity==='emergency')return {...fromTriage(safety,profile,manufacturerSource),triage:safety};
 // A known critical warning remains urgent through follow-up questions.
 if(previous?.severity&&(followup||/^yes$|^okay$|^now what$/.test(t))&&['emergency','stop','recovery'].includes(previous.severity)){
  const severityRank={uncertain:0,caution:1,recovery:2,stop:3,emergency:4};
  const retained=previous.triage&&severityRank[previous.triage.severity]>=severityRank[safety.severity]?previous.triage:safety;return {...fromTriage(retained,profile,manufacturerSource),triage:retained};
 }
 if(['emergency','stop','recovery'].includes(safety.severity)||symptomText(t)&&!educational(t)){
  return {...fromTriage(safety,profile,manufacturerSource),triage:safety};
 }
 if(/\b(?:hello|hi|hey|good morning)\b/.test(t)&&t.length<30)return {topic:'general',title:'Hello!',body:'I can help with EV charging, battery health, range, swapping, repairs, running costs and finding the right EV. What would you like to know?'};
 if(/\b(?:thank you|thanks)\b/.test(t)&&t.length<40)return {topic:previous?.topic||'general',title:'You’re welcome.',body:'If another question comes up, ask here. For a vehicle warning, share its exact wording and colour when safely parked.'};
 if(/\b(?:soh|soc|state of health|state of charge|battery health|battery life|battery degradation|battery lifespan|battery warranty)\b/.test(t))return format('battery',profile?.brand==='MG'?{link:MG_BATTERY,linkLabel:'MG battery health guide'}:{});
 if(/\b(?:swap|swapping|swappable)\b/.test(t))return format('swap');
 if(/\b(?:wallet|book|booking|payment|reservation|receipt|alert)\b/.test(t)&&!symptomText(t))return format('booking');
 if(/\b(?:facility|facilities|cafe|restaurant|hotel|amenities|restroom)\b/.test(t))return format('facilities');
 if(/\b(?:charging|charge|charger|kwh|kilowatt|tariff|electricity)\b/.test(t)&&/\b(?:cost|price|bill|expense|budget|money|rupee|payment)\b/.test(t))return format('cost');
 if(/\b(?:buy|purchase|used|second hand|second-hand|rent|rental|sell|resale|marketplace)\b/.test(t))return format('explore');
 if(/\b(?:taxi|fleet|commercial|auto driver|delivery rider|rapido|earnings|downtime)\b/.test(t))return format('commercial',!['car','bike','auto'].includes(profile?.type)?{action:'charging-plan',actionLabel:'Open charging plan'}:{});
 if(/\b(?:park|parking|location|tracker|theft|geofence|lock|towing)\b/.test(t)&&!symptomText(t))return format('location');
 if(/\b(?:range|distance|trip|journey|route|mileage)\b/.test(t)&&!symptomText(t))return format('range');
 if(/\b(?:parts|spares|accessor(?:y|ies)|dashcam|floor mats)\b/.test(t))return format('parts');
 if(/\b(?:service|repair|care centre|care center|workshop|warranty|maintenan\w*)\b/.test(t)&&!symptomText(t))return format('care');
 if(/\b(?:charging|charge|charger|ccs2|type 2|ac|dc|connector|plug)\b/.test(t)&&!symptomText(t))return format('charging');
 if(/\bbattery\b/.test(t)&&!symptomText(t))return format('battery',profile?.brand==='MG'?{link:MG_BATTERY,linkLabel:'MG battery health guide'}:{});
 if(/\b(?:what (?:is|are) (?:an? )?ev(?:s)?|electric vehicles|electric vehicle|how (?:does|do) electric cars work)\b/.test(t))return format('general');
 if(symptomText(t)||safety.category!=='unknown')return {...fromTriage(safety,profile,manufacturerSource),triage:safety};
 if(followup&&previous){
  if(previous.topic==='symptom'&&previous.triage)return {...fromTriage(previous.triage,profile,manufacturerSource),triage:previous.triage};
  if(previous.topic==='charging'&&/\b(?:much|price|cost)\b/.test(t))return format('cost');
  if(previous.topic==='charging'&&/\b(?:long|time|duration)\b/.test(t))return {topic:'charging',title:'How long does charging take?',body:'A rough estimate is energy needed (kWh) divided by average charging power (kW). Real power can taper as the battery fills, and vehicle/charger limits, battery temperature and losses affect actual time. Confirm your model and charging session with the operator.',action:'bookings',actionLabel:'View charging options'};
  if(previous.topic==='swap'&&/\b(?:much|cost|price|long|time)\b/.test(t))return {topic:'swap',title:'Swap price and time',body:'The exact price and service time depend on the compatible battery, network, station and plan. Ask the swap provider for its current tariff and availability. EVFlow has no live swap stock or confirmed reservation.',action:'bookings',actionLabel:'View swap options'};
  if(previous.topic==='battery'&&/\b(?:much|cost|price|long|time|often)\b/.test(t))return {topic:'battery',title:'Battery assessment and lifespan',body:'Battery testing cost, replacement coverage and lifespan vary by model, age, usage and warranty. Ask an authorized centre for an SOH diagnostic report and a written quote; a dashboard percentage cannot determine replacement cost. Use the model-specific warranty terms.',action:'care',actionLabel:'Open EV Care'};
  if(TOPICS[previous.topic])return format(previous.topic);
 }
 return {topic:previous?.topic||'general',title:'Can you tell me a little more?',body:'I don’t have a verified answer to that question. You can ask about battery health, charging and range, swapping, trip planning, service, accessories, running costs or buying. For a warning, share its exact wording and colour. Use a qualified provider for any unsafe or unfamiliar fault.',detail:true};
}
const e=(tag,text,cls)=>{const item=document.createElement(tag);if(text!=null)item.textContent=text;if(cls)item.className=cls;return item;};
function btn(label,cb,cls='ef-chat-btn'){const b=e('button',label,cls);b.type='button';b.onclick=cb;return b;}
function external(label,url){const a=e('a',label,'ef-chat-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
export function renderEVChat(container,ctx,{triageIssue,manufacturerSource,applyAIClassification,openIssue}={}){
 const launcher=btn('EV Chat',()=>open(),'ef-chat-launcher');
 launcher.id='ev-chat-launcher';launcher.setAttribute('aria-expanded','false');launcher.setAttribute('aria-label','Open EV Chat');launcher.setAttribute('aria-controls','ev-chat-panel');
 launcher.prepend(e('span','✦','ef-chat-launch-icon'));
 const panel=e('section',null,'ef-chat-panel');panel.id='ev-chat-panel';panel.hidden=true;panel.setAttribute('aria-label','EV Chat');
 const bar=e('header',null,'ef-chat-header'),head=e('div');head.append(e('strong','EV Assistant'),e('small','Local EV guide','ef-chat-mode'));
 const close=btn('×',()=>hide(),'ef-chat-close');close.setAttribute('aria-label','Minimize EV Chat');bar.append(head,close);
 const log=e('div',null,'ef-chat-log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.setAttribute('aria-relevant','additions');log.setAttribute('aria-label','EV chat conversation');
 const suggestions=e('div',null,'ef-chat-suggestions');
 const form=e('form',null,'ef-chat-form');
 const input=e('textarea');input.id='ev-chat-input';input.placeholder='Ask a question about your EV…';input.rows=1;input.maxLength=500;input.setAttribute('aria-label','Ask an EV question');
 const send=e('button','Send','ef-chat-send');send.type='submit';
 form.append(input,send);
 const footer=e('p','Messages stay in this chat session. No data is sent by default.','ef-chat-privacy');
 const reset=btn('Clear chat',()=>clear(),'ef-chat-reset');
 const foot=e('div',null,'ef-chat-footer');foot.append(footer,reset);
 panel.append(bar,log,suggestions,form,foot);container.append(launcher,panel);
 let previous=null,sequence=0,closed=false,activeAI=null,online=false,checked=false;
 const profile=ctx.getProfile?.()||null;
 const prompts=['What is battery SOH?','How does battery swapping work?','How much does charging cost?','Plan my trip'];
 for(const p of prompts)suggestions.append(btn(p,()=>submit(p),'ef-chat-suggestion'));
 function trimLog(){while(log.children.length>34)log.firstElementChild?.remove();}
 function jump(){log.scrollTop=log.scrollHeight;}
 function welcome(){
  const box=e('div',null,'ef-chat-message ef-chat-assistant');box.append(e('small','EVFlow · Local guide','ef-chat-byline'),e('p','Hi! Ask me about charging, battery health, range, swapping, repairs, or choosing an EV. I can also help you understand a warning.'));log.append(box);
 }
 welcome();
 function open(){
  if(closed)return;
  panel.hidden=false;launcher.hidden=true;launcher.setAttribute('aria-expanded','true');input.focus();jump();
  if(!checked){checked=true;const controller=new AbortController();const tm=setTimeout(()=>controller.abort(),5000);
   fetch('/api/assist',{cache:'no-store',signal:controller.signal}).then(r=>r.ok?r.json():null).then(status=>{if(closed)return;online=status?.onlineAvailable===true;head.querySelector('small').textContent=online?'Local guide · optional online AI':'Local guide · online AI not connected';}).catch(()=>{if(!closed)head.querySelector('small').textContent='Local guide · online AI unavailable';}).finally(()=>clearTimeout(tm));}
 }
 function hide(){if(closed)return;panel.hidden=true;launcher.hidden=false;launcher.setAttribute('aria-expanded','false');launcher.focus();}
 panel.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();hide();}});
 function renderAnswer(answer,mode='Local guide'){
  const box=e('article',null,'ef-chat-message ef-chat-assistant'+(answer.severity?' ef-chat-'+answer.severity:''));
  box.append(e('small','EVFlow · '+mode,'ef-chat-byline'),e('strong',answer.title),e('p',answer.body));
  if(answer.steps?.length){const list=e('ol');for(const step of answer.steps)list.append(e('li',step));box.append(list);}
  if(answer.phone){const phone=e('a','Call '+answer.phone+' · India','ef-chat-emergency-link');phone.href='tel:'+answer.phone;box.append(phone);}
  const actions=e('div',null,'ef-chat-actions');
  if(answer.action)actions.append(btn(answer.actionLabel||'Open feature',()=>ctx.showFeature?.(answer.action),'ef-chat-action'));
  if(answer.link)actions.append(external(answer.linkLabel||'Official guidance',answer.link));
  if(answer.detail&&!['emergency','stop','recovery'].includes(answer.severity))actions.append(btn('Detailed warning check',()=>{hide();openIssue?.(answer.raw||'');},'ef-chat-action'));
  if(actions.childNodes.length)box.append(actions);
  log.append(box);trimLog();jump();return box;
 }
 function clear(){sequence++;activeAI?.abort();previous=null;log.replaceChildren();welcome();jump();input.focus();}
 function addAI(box,answer,raw,n){
  if(!answer.triage||['emergency','stop','recovery'].includes(answer.severity))return;
  const row=e('div',null,'ef-chat-ai');const status=e('p','','ef-chat-ai-status');status.setAttribute('role','status');
  const local=btn('Interpret with device AI',async()=>{
   local.disabled=true;status.textContent='Checking for an installed AI model…';
   activeAI?.abort();const controller=new AbortController();activeAI=controller;const tm=setTimeout(()=>controller.abort(),15000);
   const category=await browserCategory({description:raw,color:'unknown',signal:controller.signal});clearTimeout(tm);
   if(closed||sequence!==n)return;
   if(!category){status.textContent='On-device model unavailable; no download or upload was started.';local.disabled=false;return;}
   aiAnswer(category,'On-device AI · reviewed safety steps');
  });
  function aiAnswer(category,mode){
   const symptom={description:raw,color:'unknown',profile,model:profile?.model||'',year:profile?.year||''};
   const interpretation=applyAIClassification(previous?.triage||answer.triage,category,symptom);
   previous={...fromTriage(interpretation,profile,manufacturerSource),triage:interpretation,raw};
   row.remove();renderAnswer(previous,mode);
  }
  if(typeof globalThis.LanguageModel?.availability==='function')row.append(local);
  if(online){
   const show=btn('Optional online AI',()=>{
    show.disabled=true;
    const disclosure=e('div',null,'ef-chat-consent');
    disclosure.append(e('p','Google Gemini free-tier inputs may be reviewed by humans or used to improve its services. Remove all personal and confidential information. Only the reviewed symptom text is sent; no chat history, GPS, photo or profile.'));
    const review=e('textarea');review.value=scrubIssue(raw);review.maxLength=500;review.setAttribute('aria-label','Review anonymized EV symptom');
    const check=e('input');check.type='checkbox';const label=e('label');label.append(check,e('span','I am 18+ and agree to send this reviewed, non-personal text to Google Gemini.'));
    const go=btn('Send reviewed symptom',async()=>{
     if(!check.checked||review.value.trim().length<3||sequence!==n)return;
     const clean=scrubIssue(review.value);if(clean!==review.value.trim()){review.value=clean;check.checked=false;go.disabled=true;status.textContent='Review the redacted text again before sending.';return;}
     check.checked=false;go.disabled=true;activeAI?.abort();const controller=new AbortController();activeAI=controller;const tm=setTimeout(()=>controller.abort(),15000);
     status.textContent='Checking the symptom with AI…';
     try{const r=await fetch('/api/assist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({issue:clean,color:'unknown',consent:true}),cache:'no-store',signal:controller.signal});
      const data=r.ok?await r.json():null;if(closed||sequence!==n)return;if(!aiCategory(data?.category))throw Error('unavailable');
      aiAnswer(data.category,'Gemini AI · reviewed safety steps');
     }catch{if(!closed&&sequence===n)status.textContent='Online AI unavailable. The local guide remains available.';}
     finally{clearTimeout(tm);}
    });
    go.disabled=true;check.onchange=()=>{go.disabled=!check.checked;};review.oninput=()=>{check.checked=false;go.disabled=true;};
    disclosure.append(review,label,external('Gemini terms','https://ai.google.dev/gemini-api/terms'),go);row.insertBefore(disclosure,status);jump();
   });
   row.append(show);
  }
  if(!row.childNodes.length)return;
  row.append(status);box.append(row);
 }
 function submit(v){
  const text=String(v??input.value).trim().slice(0,500);if(!text||closed)return;
  input.value='';activeAI?.abort();const n=++sequence;
  for(const controls of log.querySelectorAll('.ef-chat-ai'))controls.remove();
  const bubble=e('div',null,'ef-chat-message ef-chat-user');bubble.append(e('small','You','ef-chat-byline'),e('p',text));log.append(bubble);
  previous={...answerEVChat(text,{previous,profile,triageIssue,manufacturerSource}),raw:text};
  const response=renderAnswer(previous);addAI(response,previous,text,n);input.focus();
 }
 form.onsubmit=ev=>{ev.preventDefault();submit();};
 input.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();submit();}};
 return ()=>{closed=true;sequence++;activeAI?.abort();panel.remove();launcher.remove();};
}
