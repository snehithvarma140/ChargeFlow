import {careMatches} from './care.mjs';
import {distanceKm} from './ev.mjs';
import {aiCategory,browserCategory,scrubIssue} from './assist-ai.mjs';
import {renderEVChat} from './ev-chat.mjs';

const EMERGENCY_SOURCE='https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss';
const TATA_NEXON='https://ev.tatamotors.com/content/dam/tml/ev/pdf/owners-manual/nexon-ev-owner-manual.pdf';
const BRAND_SOURCES={
 'Tata':{types:['car'],manual:'https://prod-ev.tatamotors.com/content/tml/ev/in/en/support/owner-manual.html',rsa:'18002098282',support:'https://prod-ev.tatamotors.com/contact-us.html'},
 'Ather':{types:['bike'],manual:'https://www.atherenergy.com/user-manuals',rsa:'7676811777',support:'https://www.atherenergy.com/faq/owning-ather/ather_roadside_assistance'},
 'Ola Electric':{types:['bike'],support:'https://www.olaelectric.com/support',note:'Request assistance in your Ola Electric app; coverage and charges may apply.'},
 'Hyundai':{types:['car'],manual:'https://www.hyundai.com/in/en/connect-to-service/hyundai-service/owners-manual'},
 'Kia':{types:['car'],manual:'https://www.kia.com/in/service/service-and-maintenance/owners-manual.html',rsa:'18001085005',support:'https://www.kia.com/in/service/ev-owners/ev-support.html'},
 'TVS':{types:['bike'],manual:'https://www.tvsmotor.com/our-service/user-manual',support:'https://www.tvsmotor.com/electric-scooters/tvs-iqube/faq'},
 'MG':{types:['car'],rsa:'18001006464',support:'https://www.mgmotor.co.in/dealer-service-locator',models:{'windsor ev':'https://www.mgmotor.co.in/vehicles/windsor-ev-electric-car-in-india/emanual','comet ev':'https://www.mgmotor.co.in/vehicles/comet-ev-electric-car-in-india/service-newdesign','zs ev':'https://www.mgmotor.co.in/vehicles/mgzsev-electric-car-in-india/mg-e-shield-services'}},
 'Mahindra':{types:['car'],models:{'be 6':'https://mvault-cloudfront.mahindra.com/Owner%27s-Manual/BE%206_HTML_16Oct2026/default1.html','xev 9e':'https://mvault-cloudfront.mahindra.com/Owner%27s-Manual/XEV%209e_HTML_20Oct2026/default1.html'}},
 'Tesla':{types:['car'],models:{'model 3':'https://www.tesla.com/ownersmanual/model3/en_eu/GUID-9A3F0F72-71F4-433D-B68B-0A472A9359DF.html'}}
};
const normalized=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\s]+/g,' ').trim().replace(/\s+/g,' ');
export function manufacturerSource(profile,model){
 const candidate=Object.hasOwn(BRAND_SOURCES,profile?.brand)?BRAND_SOURCES[profile.brand]:null;
 const record=candidate?.types.includes(profile?.type)?candidate:null;
 if(!record)return null;
 const name=normalized(model).replace(new RegExp('^'+normalized(profile.brand)+' '),'').replace(/ (?:19|20)\d{2}$/,'');
 const modelLink=record.models&&Object.hasOwn(record.models,name)?record.models[name]:null;
 return {...record,manual:modelLink||record.manual||null,modelSpecific:!!modelLink};
}

/** This is conservative, local, rule-based triage, not a vehicle diagnosis. */
export function triageIssue({description='',color='unknown',profile=null,model='',year=''}={}){
 const t=normalized(description);
 const out=(severity,title,meaning,steps,category='other',source=null)=>({severity,title,meaning,steps,category,source});
 // High-consequence signals always override routine/charging recommendations.
 if (/\b(smoke|smoking|fire|flames?|sparks?|sparking|burning smell|burnt smell|hissing|explosion|exploded|electric shock|electrocuted|battery leaking|battery leak)\b/.test(t)) return out('emergency','Potential immediate danger','Smoke, fire, electric shock, unusual battery noise or burning odour can indicate a serious hazard. The app cannot assess the actual condition.',[
 'If moving, stop as safely as conditions permit. If plugged in, do not approach or handle the charging equipment.',
 'Move everyone away from the vehicle if it is safe to do so. Stay clear of traffic and do not touch damaged components.',
 'Call 112 in India and tell the responders that the vehicle is electric. Do not drive or attempt a repair.'
 ],'emergency',EMERGENCY_SOURCE);
 const critical = color==='red' || /\b(red warning|red light|red battery|red brake|critical|stop safely|stop vehicle|stop driving|evacuate|high voltage|hv alert|hv fault|brake failure|no brakes|brakes failed|cannot brake|brakes not working|steering failure|loss of steering|overheat\w*|too hot|thermal runaway|power loss|lost power|sudden loss|collision|crash|accident|flood\w*|submerg\w*)\b/.test(t);
 const battery=/\b(battery|soc|charge level|range|bms|voltage|hv)\b/.test(t);
 const thermal=/\b(thermal|temperature|coolant|cooling|heat|hot|overheat\w*)\b/.test(t);
 const charging=/\b(charg\w*|plug|connector|charger|charging port|evse)\b/.test(t);
 const brake=/\b(brake\w*|abs|regen\w*)\b/.test(t);
 const motor=/\b(motor|inverter|drive unit|traction system|power electronics|drive system|drivetrain)\b/.test(t);
 const electrical=/\b(12 ?v|12 volt|low voltage|electrical|won t start|not starting|no ready|dashboard blank|display blank)\b/.test(t);
 const tyre=/\b(tyres?|tires?|tpms|punctur\w*|flat tire|flat tyre|low pressure)\b/.test(t);
 const runout=/\b(out of charge|ran out of charge|run out of charge|battery empty|battery dead|zero charge|0 charge|0 percent|stranded|no range|range zero|0 km|unable to move|won t move|will not move|immobilized|immobilised|breakdown|broken down)\b/.test(t);
 const nexon=profile?.brand==='Tata'&&profile?.type==='car'&&normalized(model)==='nexon ev'&&String(year)==='2025';
 if(nexon&&/\bcritical battery malfunction\b/.test(t))return out('stop','Critical battery warning','The July 2025 Nexon.ev manual directs drivers to stop and immediately leave the vehicle when this exact alert occurs.',[
 'Follow the exact warning shown by the vehicle. Stop safely and move occupants away if it is safe.',
 'Call emergency services if anyone is in danger, if there is smoke, heat or fire, or after a serious accident. Tell responders the vehicle is electric.',
 'Do not drive, recharge or attempt repairs. Arrange manufacturer-authorized assistance.'
 ],'battery',TATA_NEXON+'#page=141');
 if(nexon&&/\b(hv critical alert|hv alert|high voltage alert)\b/.test(t))return out('stop','High-voltage warning','The July 2025 Nexon.ev manual treats the red high-voltage alert as a reason to stop and contact an authorized EV service centre.',[
 'Pull over and stop safely. Follow the vehicle display and exact manual for your variant.',
 'Do not continue driving or charging until an authorized EV technician advises otherwise.',
 'Call roadside assistance for recovery. Never touch high-voltage cables, the battery enclosure or connectors.'
 ],'battery',TATA_NEXON+'#page=137');
 if(critical)return out('stop','Stop safely and request help','A red, critical or potentially safety-related warning requires attention. Warning colours and meanings differ by vehicle; do not assume the vehicle is safe to continue.',[
 'Stop safely as soon as conditions allow and follow the manufacturer’s displayed directions.',
 'Contact a qualified EV technician or your manufacturer’s roadside assistance before continuing. Arrange EV-appropriate recovery if needed.',
 'Do not open the battery, inverter, motor or high-voltage cables. If there is fire or smoke, move away and call 112 in India.'
 ],brake?'brake':thermal?'thermal':battery?'battery':charging?'charging':'other');
 if(runout)return out('recovery','Roadside recovery needed','A depleted battery, immobile vehicle or breakdown needs a recovery assessment; an app cannot determine whether charging or towing is appropriate.',[
 'If possible, bring the vehicle to a safe position away from traffic. Do not use your phone while driving.',
 'Call your manufacturer or an EV-qualified roadside provider. Ask about safe towing or compatible charging assistance.',
 'Do not improvise jump-starting, towing or portable charging. Your vehicle’s manual specifies what is allowed.'
 ],'recovery');
 if(thermal)return out('caution','Temperature or cooling warning','The issue may involve battery or electrical-system temperature control. It is not a reliable indication of which part has failed.',[
 'Stop in a safe place and check the exact warning in your vehicle manual.',
 'Do not continue charging if a temperature fault is present. Contact an authorized EV service centre for advice.',
 'If the warning turns red, there is severe heat, smoke or unusual odour, stop use and follow emergency guidance.'
 ],'thermal');
 if(brake)return out('caution','Braking-system warning','Brake, ABS and regenerative-braking warnings can have different meanings. Normal braking capability cannot be verified here.',[
 'If braking feels abnormal, stop safely and arrange roadside assistance; do not continue driving.',
 'Locate the exact warning in your vehicle’s manual and contact qualified EV service before continuing.',
 'Do not attempt to repair brake electronics or high-voltage regeneration components yourself.'
 ],'brake');
 if(tyre)return out('caution','Tyre or pressure warning','The warning may concern tyre pressure, damage or the pressure-monitoring system; no specific fault has been verified.',[
 'Park safely. If a tyre is visibly damaged or flat, do not drive.',
 'Use your vehicle manual and door/vehicle pressure label to identify the correct requirement. Contact roadside assistance for damage.',
 'A listed tyre workshop may help with routine tyres only. Confirm the exact job and EV type before visiting.'
 ],'tyre');
 if(charging&&!battery)return out('caution','Charging issue','This may concern a charger, connector, charging lock or the vehicle itself. The cause has not been identified.',[
 'Follow the displayed warning and manufacturer instructions. If charging has stopped or the equipment shows a fault, contact the station operator.',
 'Do not force, modify or bypass connectors, or touch damaged charging equipment.',
 'For a persistent vehicle-side warning, contact an authorized EV service centre.'
 ],'charging');
 if(motor)return out('stop','Drive-system warning','The warning may involve the electric drive motor, controller or inverter. The actual component and severity cannot be confirmed from text alone.',[
 'Stop safely and follow the exact displayed warning and vehicle manual. Do not continue if propulsion is affected.',
 'Contact manufacturer-authorized EV assistance for assessment before continuing.',
 'Do not touch high-voltage components or attempt electrical testing or repair.'
 ],'motor');
 if(electrical)return out('caution','Electrical-system warning','This may involve the low-voltage electrical supply, startup controls or another electrical fault. The app cannot verify the cause.',[
 'Park safely. Record the exact warning and consult the model-specific manual.',
 'If the vehicle does not enter ready state, do not try to force it or improvise a jump-start.',
 'Ask qualified EV service to assess the fault; if stranded, arrange roadside assistance.'
 ],'electrical');
 if(battery)return out('caution','Battery or range warning','This may refer to charge level, battery health or the electrical system. A dashboard warning alone cannot measure or diagnose battery health.',[
 'Read the exact dashboard message and check the model-specific manual. If the warning is red or tells you to stop, do so safely.',
 'If it is simply a low-charge reminder, use a compatible charger only if safe and reachable; otherwise request roadside assistance.',
 'Do not open or test the battery yourself. Contact your authorized EV service centre for recurring warnings.'
 ],'battery');
 return out(color==='amber'?'caution':'uncertain','Warning needs more detail','There is not enough reliable information to identify this warning. It could be informational or safety-related.',[
 'Stop somewhere safe before using EVFlow. Enter the exact dashboard words and colour, plus your vehicle model and model year.',
 'Check the symbol/message in your official model-specific manual. Do not rely on icon appearances across brands.',
 'If the vehicle behaves abnormally, displays a red warning or tells you to stop, do not continue without professional advice.'
 ],'unknown');
}

// AI categories can only select reviewed local guidance and may never lower urgency.
const CATEGORY_EXAMPLES={emergency:'smoke',critical:'critical',recovery:'ran out of charge',battery:'battery warning',thermal:'temperature warning',charging:'charging fault',brake:'brake warning',tyre:'tyre pressure',motor:'drive system warning',electrical:'12 volt electrical warning'};
const SEVERITY_RANK={uncertain:0,caution:1,recovery:2,stop:3,emergency:4};
export function applyAIClassification(local,category,input={}){
 category=aiCategory(category);
 const example=CATEGORY_EXAMPLES[category];
 if(!example)return local;
 const reviewed=triageIssue({...input,description:example});
 if(SEVERITY_RANK[reviewed.severity]>SEVERITY_RANK[local.severity]||
    (local.category==='unknown'&&SEVERITY_RANK[reviewed.severity]>=SEVERITY_RANK[local.severity]))return reviewed;
 return local;
}

export function assistanceCare(places,profile,origin,category){
 if(!profile||!Array.isArray(places)||!origin||category==='emergency')return [];
 return places.filter(p=>careMatches(p,profile)&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&
  (p.kind==='service'||(category==='tyre'&&p.kind==='repair'&&(p.jobs||[]).some(j=>/tyre|tire|wheel|puncture/i.test(j)))))
  .map(p=>({...p,distanceKm:distanceKm(origin,p)})).filter(p=>p.distanceKm<=25)
  .sort((a,b)=>a.distanceKm-b.distanceKm).slice(0,5);
}
// Read only the generated guidance, never a user's photo, description or location.
export function guidanceNarration(result,profile=null,brand=null){
 const parts=[result.title,result.meaning,...result.steps];
 if(result.severity==='emergency')parts.push('Emergency assistance in India: one one two.');
 else if(brand?.rsa)parts.push(profile.brand+' roadside assistance: '+String(brand.rsa).split('').join(' ')+'. Confirm coverage and charges. EVFlow has not dispatched help.');
 else if(brand?.note)parts.push(brand.note);
 parts.push('This is guidance only, not a live vehicle diagnosis.');
 const text=parts.join(' ');
 // The current triage output is English; if a future output is localized, pick its script.
 const count=regex=>(text.match(regex)||[]).length;
 const telugu=count(/[\u0C00-\u0C7F]/g),hindi=count(/[\u0900-\u097F]/g),latin=count(/[A-Za-z]/g);
 return {text,lang:telugu>latin&&telugu>hindi?'te-IN':hindi>latin?'hi-IN':'en-IN'};
}
export function localSpeechVoice(voices,lang){
 const target=String(lang).toLowerCase(),base=target.split('-')[0];
 const local=(voices||[]).filter(v=>v?.localService===true&&typeof v.lang==='string');
 return local.find(v=>v.lang.toLowerCase().replaceAll('_','-')===target)
  ||local.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===base)||null;
}
export function createGuidanceSpeaker({synthesis,Utterance,onState=()=>{}}){
 let current=null,token=0;
 // Voice lists may load lazily. Query once without speaking or requesting permission.
 try{synthesis?.getVoices?.();}catch{}
 const stop=()=>{token++;if(current){current=null;try{synthesis.cancel();}catch{}}onState(false,'');};
 const toggle=({text,lang})=>{
  if(current){stop();return false;}
  if(!synthesis||typeof Utterance!=='function'){onState(false,'Audio reading is not supported in this browser. The written guidance is available below.');return false;}
  let voice;
  try{voice=localSpeechVoice(synthesis.getVoices(),lang);}catch{}
  if(!voice){onState(false,'No matching on-device voice is available. Install or enable a local text-to-speech voice in your device, or read the guidance below.');return false;}
  try{
   const n=++token,utterance=new Utterance(text);current=utterance;
   utterance.voice=voice;utterance.lang=lang;utterance.rate=0.96;
   const finish=message=>{if(token!==n)return;current=null;onState(false,message);};
   utterance.onstart=()=>{if(token===n)onState(true,'Reading guidance…');};
   utterance.onend=()=>finish('Reading complete.');
   utterance.onerror=()=>finish('Could not play audio. You can read the guidance below or retry.');
   onState(true,'Starting audio…');synthesis.speak(utterance);return true;
  }catch{current=null;onState(false,'Could not play audio. You can read the guidance below or retry.');return false;}
 };
 return {toggle,stop};
}

// Never start a microphone session unless the browser confirms on-device recognition.
export function createLocalDictation({Speech,onText=()=>{},onState=()=>{},onPack=()=>{}}){
 let recognition=null,token=0,packCandidate=null,installing=false,phase='idle';
 const idle=message=>{phase='idle';recognition=null;onState(false,message);};
 const cancel=()=>{token++;const rec=recognition;packCandidate=null;installing=false;onPack(null);idle('');try{rec?.abort?.();}catch{}};
 const toggle=async()=>{
  if(installing){onState(false,'The on-device voice pack is downloading. You can type while it finishes.');return;}
  if(phase==='checking'){cancel();return;}
  if(phase==='listening'){
   phase='finishing';onState(true,'Finishing voice input…');
   try{recognition.stop();}catch{cancel();}return;
  }
  if(phase==='finishing')return;
  const unavailable='Local speech recognition is unavailable on this device. Use keyboard dictation or type your warning.';
  if(typeof Speech!=='function'||typeof Speech.available!=='function'||!Speech.prototype||!('processLocally' in Speech.prototype)){
   idle(unavailable);return;
  }
  const n=++token;packCandidate=null;onPack(null);phase='checking';onState(true,'Checking on-device voice input…');
  try{
   let lang,downloadable;
   for(const candidate of ['en-IN','en-US','en-GB']){
    const available=await Speech.available({langs:[candidate],processLocally:true,quality:'dictation'});
    if(n!==token)return;
    if(available==='available'){lang=candidate;break;}
    if(!downloadable&&['downloadable','downloading'].includes(available)&&typeof Speech.install==='function')downloadable=candidate;
   }
   if(!lang){
    if(downloadable){packCandidate=downloadable;onPack({lang:downloadable,installing:false});idle('An on-device English voice pack is needed. Download it only if you want to use the microphone, or type your warning.');}
    else idle(unavailable);
    return;
   }
   const rec=new Speech();recognition=rec;rec.processLocally=true;rec.lang=lang;rec.interimResults=false;rec.continuous=false;
   if(rec.processLocally!==true){idle(unavailable);return;}
   let gotText=false,error=false;
   rec.onresult=e=>{
    if(n!==token)return;
    for(let i=e.resultIndex||0;i<e.results.length;i++){
     const value=e.results[i];if(value.isFinal===false)continue;
     const transcript=String(value[0]?.transcript||'').trim();
     if(transcript){gotText=true;onText(transcript);}
    }
    if(gotText)onState(true,'Review the transcribed words before continuing.');
   };
   rec.onerror=()=>{if(n!==token)return;error=true;idle('Voice input could not start or was interrupted. Check microphone permission or type your warning.');};
   rec.onend=()=>{if(n!==token||error)return;idle(gotText?'Review the transcribed words before continuing.':'No speech detected. Tap the microphone to try again, or type your warning.');};
   phase='listening';onState(true,'Listening on this device… Tap again to finish.');rec.start();
  }catch{if(n===token)idle(unavailable);}
 };
 const installPack=async()=>{
  if(!packCandidate||installing||phase!=='idle'||typeof Speech?.install!=='function')return;
  const n=++token,lang=packCandidate;installing=true;onPack({lang,installing:true});onState(false,'Downloading the on-device voice pack… No microphone input is being sent.');
  try{
   const success=await Speech.install({langs:[lang],processLocally:true,quality:'dictation'});
   if(n!==token)return;
   installing=false;
   if(success){packCandidate=null;onPack(null);idle('On-device English voice pack ready. Tap the microphone again to speak.');}
   else {onPack({lang,installing:false});idle('Voice pack could not be installed. Retry, use keyboard dictation, or type your warning.');}
  }catch{if(n===token){installing=false;onPack({lang,installing:false});idle('Voice pack could not be installed. Retry, use keyboard dictation, or type your warning.');}}
 };
 return {toggle,cancel,installPack,get active(){return phase!=='idle';}};
}

const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function button(text,fn,cls='ef-assist-btn'){const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;}
function link(text,href,cls='ef-assist-btn'){const a=node('a',text,cls);a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}return a;}
function field(label,input){const l=node('label',label,'ef-assist-field');l.append(input);return l;}
const addText=(parent,tag,text,cls)=>parent.append(node(tag,text,cls));

export function renderAssistance(container,ctx){
 container.replaceChildren();
 let imageURL=null,file=null,generation=0,closed=false,speaker=null,aiController=null,aiSequence=0;
 const wrapper=node('div',null,'ef-assistance');
 container.append(wrapper);
 addText(wrapper,'div','EVFLOW · ASSISTANCE','ef-assist-kicker');
 addText(wrapper,'h1','Your EV assistant','ef-assist-title');
 addText(wrapper,'p','Describe a warning or problem and find safe next steps. Local safety guidance answers immediately; optional AI helps interpret unclear symptoms when available. This is not live vehicle diagnostics.','ef-assist-subtitle');
 const emergency=node('section',null,'ef-assist-emergency');
 addText(emergency,'strong','Danger now?');
 addText(emergency,'p','Smoke, fire, electric shock or immediate danger: move away safely and call emergency services. Do not drive or approach damaged charging equipment.');
 emergency.append(link('Call 112 · India','tel:112','ef-assist-btn ef-assist-danger'),link('Government source ↗',EMERGENCY_SOURCE,'ef-assist-inline'));wrapper.append(emergency);

 const profile=ctx.getProfile?.()||null;
 const form=node('form',null,'ef-assist-card ef-assist-form');
 const issueHead=node('div',null,'ef-assist-issue-head');
 addText(issueHead,'h2','Describe your issue');
 const mic=button('',()=>{speaker?.stop();dictation.toggle();},'ef-assist-btn ef-assist-mic');
 const micIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');micIcon.setAttribute('viewBox','0 0 24 24');micIcon.setAttribute('aria-hidden','true');
 const micPath=document.createElementNS('http://www.w3.org/2000/svg','path');micPath.setAttribute('d','M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Zm-7 9v1a7 7 0 0 0 14 0v-1m-7 8v3m-4 0h8');micIcon.append(micPath);mic.append(micIcon);
 mic.setAttribute('aria-label','Speak your issue (on-device)');mic.setAttribute('aria-pressed','false');mic.title='Speak your issue (on-device)';
 issueHead.append(mic);form.append(issueHead);
 addText(form,'p',profile?profile.brand+' · Selected vehicle category':'Choose your vehicle profile for matching service options.','ef-assist-muted');
 const vehicleFields=node('div',null,'ef-assist-row');
 const model=node('input');model.type='text';model.maxLength=70;model.autocomplete='off';model.placeholder='Exact model, e.g. Nexon EV';model.value=String(profile?.model||'').slice(0,70);
 const year=node('input');year.type='text';year.inputMode='numeric';year.maxLength=4;year.placeholder='Model year';year.pattern='[0-9]{4}';year.value=String(profile?.year||'').slice(0,4);
 vehicleFields.append(field('Vehicle model',model),field('Model year (optional)',year));form.append(vehicleFields);
 const color=node('select');
 for(const [v,label] of [['unknown','Not sure / no light'],['red','Red / STOP'],['amber','Amber / yellow'],['other','Other / information']]){
  const option=node('option',label);option.value=v;color.append(option);
 }
 form.append(field('Warning colour',color));
 const details=node('textarea');details.rows=5;details.maxLength=500;details.placeholder='Enter the exact message or describe what happened…';
 form.append(field('Dashboard warning or symptoms',details));
 const voiceStatus=node('p','','ef-assist-muted ef-assist-mic-status');voiceStatus.setAttribute('role','status');
 const packButton=button('Download on-device English voice pack',()=>dictation.installPack(),'ef-assist-btn ef-assist-secondary ef-assist-pack');packButton.hidden=true;form.append(voiceStatus,packButton);
 const dictation=createLocalDictation({Speech:globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition,
  onPack:pack=>{packButton.hidden=!pack;packButton.disabled=!!pack?.installing;packButton.textContent=pack?.installing?'Downloading on-device English voice pack…':'Download on-device English voice pack';},
  onText:transcript=>{if(!closed)details.value=(details.value+' '+transcript).trim().slice(0,500);},
  onState:(active,message)=>{
   const label=active?'Finish voice input':'Speak your issue (on-device)';
   mic.setAttribute('aria-pressed',String(active));mic.setAttribute('aria-label',label);mic.title=label;voiceStatus.textContent=message;
  }});
 const chips=node('div',null,'ef-assist-chips');
 for(const label of ['Battery warning','Charging fault','Brake warning','Tyre pressure','Ran out of charge','Vehicle overheating']){
  chips.append(button(label,()=>{details.value=label;details.focus();},'ef-assist-chip'));
 }
 form.append(chips);
 const photo=node('section',null,'ef-assist-photo');
 addText(photo,'strong','Dashboard photo (optional)');
 addText(photo,'p','Choose or take a photo while safely parked. It stays on this screen and is never uploaded.','ef-assist-muted');
 const input=node('input');input.type='file';input.accept='image/*';input.setAttribute('capture','environment');input.setAttribute('aria-label','Choose dashboard photo');
 const preview=node('img');preview.alt='Your dashboard warning photo';preview.hidden=true;
 const scanStatus=node('p','','ef-assist-muted');scanStatus.setAttribute('role','status');
 const actions=node('div',null,'ef-assist-actions');
 const clearPhoto=()=>{generation++;if(imageURL)URL.revokeObjectURL(imageURL);imageURL=null;file=null;preview.removeAttribute('src');preview.hidden=true;input.value='';scanStatus.textContent='';};
 const scan=button('Read warning text',async()=>{
  if(!file){scanStatus.textContent='Choose a photo first.';return;}
  if(typeof globalThis.TextDetector!=='function'){scanStatus.textContent='Text recognition is not available in this browser. Type the visible warning above.';return;}
  let bmp;const n=++generation;scanStatus.textContent='Reading text on this device…';
  try{
   bmp=await createImageBitmap(file);const found=await new globalThis.TextDetector().detect(bmp);
   if(closed||generation!==n)return;
   const text=found.map(x=>String(x.rawValue||'')).join(' ').trim();
   if(text){details.value=(details.value?details.value+'\n':'')+text;details.value=details.value.slice(0,500);scanStatus.textContent='Text read from image. Check and correct it before continuing.';}
   else scanStatus.textContent='No readable text found. Type the exact warning manually.';
  }catch{if(!closed&&generation===n)scanStatus.textContent='Text could not be read. Type the warning manually.';}
  finally{bmp?.close?.();}
 });
 input.onchange=()=>{
  generation++;
  if(imageURL)URL.revokeObjectURL(imageURL);
  imageURL=null;file=null;preview.removeAttribute('src');preview.hidden=true;
  const chosen=input.files?.[0];
  if(!chosen){scanStatus.textContent='';return;}
  if(!chosen.type.startsWith('image/')||chosen.type==='image/svg+xml'||chosen.size>12*1024*1024){input.value='';scanStatus.textContent='Choose a normal image up to 12 MB.';return;}
  file=chosen;imageURL=URL.createObjectURL(file);preview.src=imageURL;preview.hidden=false;
  scanStatus.textContent='Photo ready. Check the text yourself, or try local text recognition if supported.';
 };
 actions.append(scan,button('Remove photo',clearPhoto,'ef-assist-btn ef-assist-secondary'));photo.append(input,preview,actions,scanStatus);form.append(photo);
 const submit=node('button','Get guidance','ef-assist-btn ef-assist-primary');submit.type='submit';form.append(submit);wrapper.append(form);
 const response=node('section',null,'ef-assist-response');response.setAttribute('aria-live','polite');wrapper.append(response);

 function renderResult(result,mode='Local safety guidance'){
  speaker?.stop();speaker=null;
  response.replaceChildren();
  const card=node('article',null,'ef-assist-card ef-assist-result '+result.severity);
  const labels={emergency:'EMERGENCY',stop:'STOP & GET HELP',recovery:'ROADSIDE RECOVERY',caution:'CHECK BEFORE DRIVING',uncertain:'MORE INFORMATION NEEDED'};
  addText(card,'strong',labels[result.severity],'ef-assist-severity');
  addText(card,'p',mode,'ef-assist-mode');
  addText(card,'h2',result.title);
  const brand=manufacturerSource(profile,model.value);
  const audio=node('div',null,'ef-assist-audio');
  const audioButton=button('Listen to guidance',()=>speaker?.toggle(guidanceNarration(result,profile,brand)),'ef-assist-btn ef-assist-speaker');
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M3 9h4l5-4v14l-5-4H3zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14');icon.append(path);
  const audioText=node('span','Listen to guidance');audioButton.replaceChildren(icon,audioText);
  audioButton.setAttribute('aria-label','Listen to guidance');audioButton.setAttribute('aria-pressed','false');
  const audioStatus=node('p','','ef-assist-muted');audioStatus.setAttribute('role','status');
  audio.append(audioButton,audioStatus);card.append(audio);
  speaker=createGuidanceSpeaker({synthesis:globalThis.speechSynthesis,Utterance:globalThis.SpeechSynthesisUtterance,onState:(active,message)=>{
   const label=active?'Stop reading':'Listen to guidance';audioText.textContent=label;
   audioButton.setAttribute('aria-label',label);audioButton.setAttribute('aria-pressed',String(active));
   audioStatus.textContent=message;
  }});
  addText(card,'p',result.meaning);
  const list=node('ol');for(const s of result.steps)list.append(node('li',s));card.append(list);
  const sources=node('div',null,'ef-assist-sources');
  addText(sources,'h3','Official guidance');
  if(result.source)sources.append(link(result.category==='emergency'?'Emergency Response Support System ↗':'Exact manual reference (July 2025) ↗',result.source,'ef-assist-inline'));
  if(brand?.manual)sources.append(link(brand.modelSpecific?'Model-specific manufacturer guide ↗':'Choose your model and year in the official manual ↗',brand.manual,'ef-assist-inline'));
  if(brand?.support)sources.append(link('Manufacturer service / roadside support ↗',brand.support,'ef-assist-inline'));
  if(profile?.brand==='MG'&&['battery','charging','thermal'].includes(result.category))sources.append(link('MG battery health and charging guidance ↗','https://www.mgmotor.co.in/blogs/how-long-does-an-ev-battery-last','ef-assist-inline'));
  if(!brand?.manual&&!result.source)addText(sources,'p','No verified model-specific manual in this tool. Use the manual supplied with your vehicle or ask its manufacturer.','ef-assist-muted');
  else addText(sources,'p','Confirm the guide matches the exact variant and year. The generic triage above is not a model-specific fault diagnosis.','ef-assist-muted');
  card.append(sources);
  if(result.severity==='emergency')card.append(link('Call 112 · India','tel:112','ef-assist-btn ef-assist-danger'));
  else if(brand?.rsa){card.append(link('Call '+profile.brand+' roadside assistance · '+brand.rsa,'tel:'+brand.rsa,'ef-assist-btn ef-assist-primary'));addText(card,'p','Manufacturer contact; confirm coverage, availability and charges. EVFlow has not dispatched help.','ef-assist-muted');}
  else addText(card,'p',brand?.note||'Call your manufacturer’s roadside number in the owner’s manual/app or a qualified EV recovery provider. No assistance has been dispatched.','ef-assist-muted');
  response.append(card);

  if(result.severity==='emergency')return;
  const origin=ctx.getOrigin?.();
  let listings=[];
  try{listings=assistanceCare(ctx.getCare?.(),profile,origin,result.category);}catch{}
  const near=node('section',null,'ef-assist-card ef-assist-list');
  addText(near,'h2',result.severity==='stop'||result.severity==='recovery'?'Service contacts for recovery':'Nearby care contacts');
  addText(near,'p','Mapped listings only · confirm model, required job, hours and availability by phone. Distances are straight-line.','ef-assist-muted');
  if(!origin?.actual)addText(near,'p','Distances use the selected map reference, not a verified current GPS position.','ef-assist-muted');
  if(!listings.length)addText(near,'p','No matching verified brand service listing in our current nearby directory. Try the official manufacturer locator.','ef-assist-muted');
  for(const p of listings){
   const row=node('div',null,'ef-assist-list-row');addText(row,'strong',p.name);addText(row,'span',(p.kind==='service'?'Brand service listing':'Basic tyre repair listing')+' · '+p.distanceKm.toFixed(1)+' km','ef-assist-muted');
   const controls=node('div',null,'ef-assist-actions');
   if(p.phone&&/^\+?[0-9 ()-]{7,24}$/.test(p.phone))controls.append(link('Call listing','tel:'+p.phone.replace(/[^+0-9]/g,''),'ef-assist-btn ef-assist-secondary'));
   // Critical cases never offer self-drive directions.
   if(result.severity!=='stop'&&result.severity!=='recovery')controls.append(button('View on map',()=>ctx.openCare?.(p),'ef-assist-btn'));
   else addText(controls,'span','Use recovery provider, not self-drive.','ef-assist-muted');
   row.append(controls);near.append(row);
  }
  response.append(near);
 }
 // No request to an external AI is made automatically.
 // Immediate reviewed guidance remains visible while the optional classifier works.
 function renderAIOptions(symptom,local){
  if(['emergency','stop','recovery'].includes(local.severity)||!symptom.description.trim())return;
  const aiCard=node('section',null,'ef-assist-card ef-assist-ai');
  addText(aiCard,'h3','Understand with AI');
  addText(aiCard,'p','Optional AI interprets the reported symptom, then EVFlow selects reviewed safety steps. AI cannot establish a fault or confirm the vehicle is safe.','ef-assist-muted');
  const aiStatus=node('p','','ef-assist-muted');aiStatus.setAttribute('role','status');
  const localBtn=button('Check with on-device AI',async()=>{
   const n=++aiSequence;aiController?.abort();const controller=new AbortController();aiController=controller;
   localBtn.disabled=true;aiStatus.textContent='Checking whether an on-device AI model is ready…';
   const timeout=setTimeout(()=>controller.abort(),15000);
   const category=await browserCategory({description:symptom.description,color:symptom.color,signal:controller.signal});
   clearTimeout(timeout);
   if(closed||n!==aiSequence)return;
   if(!category){localBtn.disabled=false;aiStatus.textContent='On-device AI is not available or ready in this browser. No model was downloaded or data uploaded. Keep using the local result.';return;}
   const interpreted=applyAIClassification(local,category,symptom);
   renderResult(interpreted,'On-device AI interpretation · reviewed safety steps');
   renderAIOptions(symptom,interpreted);
  });
  if(typeof globalThis.LanguageModel?.availability!=='function')localBtn.hidden=true;
  aiCard.append(localBtn,aiStatus);
  const onlineInfo=node('p','Checking whether online AI is configured…','ef-assist-muted');aiCard.append(onlineInfo);response.append(aiCard);
  const n=aiSequence;const checkController=new AbortController();
  const checkTimeout=setTimeout(()=>checkController.abort(),5000);
  fetch('/api/assist',{cache:'no-store',signal:checkController.signal}).then(r=>r.ok?r.json():null).then(status=>{
   if(closed||n!==aiSequence||!aiCard.isConnected)return;
   if(!status?.onlineAvailable){onlineInfo.textContent='Online AI is not connected. The local safety guide works without an account or API.';return;}
   onlineInfo.textContent='Optional online AI · Google Gemini. Free-tier requests may be used to improve Google’s services or reviewed by humans.';
   const consentBox=node('div',null,'ef-assist-ai-consent');
   addText(consentBox,'strong','Review the exact text before sending');
   const review=node('textarea');review.rows=3;review.maxLength=500;review.value=scrubIssue(symptom.description);review.setAttribute('aria-label','Review and anonymize symptom text before sending');
   addText(consentBox,'p','Remove names, numbers, registration, VIN, location, and personal or confidential details. Only this text and warning colour are sent. Photo, profile, GPS and account details stay here.','ef-assist-muted');
   consentBox.append(review);
   const checkbox=node('input');checkbox.type='checkbox';
   const text=node('label',null,'ef-assist-ai-label');text.append(checkbox,node('span','I am 18 or older, have removed personal information and agree to send the reviewed symptom to Google Gemini for this request.'));
   const send=button('Send reviewed text to AI',async()=>{
    if(!checkbox.checked||review.value.trim().length<3)return;
    const sanitized=scrubIssue(review.value);
    if(sanitized!==review.value.trim()){review.value=sanitized;checkbox.checked=false;send.disabled=true;aiStatus.textContent='Identifiers were removed. Review and confirm again before sending.';return;}
    const seq=++aiSequence;aiController?.abort();const controller=new AbortController();aiController=controller;
    send.disabled=true;checkbox.checked=false;localBtn.disabled=true;aiStatus.textContent='AI is interpreting your issue; local safety guidance is still available.';
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
     const r=await fetch('/api/assist',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,body:JSON.stringify({issue:sanitized,color:symptom.color,consent:true})});
     const data=r.ok?await r.json():null;if(closed||seq!==aiSequence)return;
     if(!aiCategory(data?.category))throw Error('unavailable');
     const interpreted=applyAIClassification(local,data.category,symptom);
     renderResult(interpreted,'Gemini AI interpretation · reviewed safety steps');
     renderAIOptions(symptom,interpreted);
    }catch{if(!closed&&seq===aiSequence){localBtn.disabled=false;aiStatus.textContent='Online AI is unavailable. The local safety guidance above remains available.';}}
    finally{clearTimeout(timeout);}
   });
   send.disabled=true;checkbox.onchange=()=>{send.disabled=!checkbox.checked;};
   review.oninput=()=>{checkbox.checked=false;send.disabled=true;};
   consentBox.append(text,link('Google Gemini API terms ↗','https://ai.google.dev/gemini-api/terms','ef-assist-inline'),send);aiCard.append(consentBox);
  }).catch(()=>{if(!closed&&n===aiSequence)onlineInfo.textContent='Online AI unavailable. Local safety guidance is ready.';}).finally(()=>clearTimeout(checkTimeout));
 }

 form.onsubmit=ev=>{ev.preventDefault();if(dictation.active){voiceStatus.textContent='Finish voice input with the microphone before continuing.';return;}if(!details.value.trim()&&color.value==='unknown'){details.focus();ctx.toast?.('Enter warning text or choose the warning colour.');return;}
  aiController?.abort();aiSequence++;
  const symptom={description:details.value,color:color.value,profile,model:model.value,year:year.value};
  const local=triageIssue(symptom);
  renderResult(local);renderAIOptions(symptom,local);
  response.scrollIntoView({behavior:'smooth',block:'start'});
 };
 const cleanupChat=renderEVChat(container,ctx,{triageIssue,manufacturerSource,applyAIClassification,openIssue:value=>{if(value)details.value=String(value).slice(0,500);details.focus();details.scrollIntoView({behavior:'smooth',block:'center'});}});
 return ()=>{cleanupChat();closed=true;generation++;aiSequence++;aiController?.abort();speaker?.stop();speaker=null;dictation.cancel();if(imageURL)URL.revokeObjectURL(imageURL);imageURL=null;file=null;};
}
