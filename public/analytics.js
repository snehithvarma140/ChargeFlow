/* Explicit opt-in; event names and rotating daily random IDs only. */
(() => {
 const consentKey='cf-analytics-consent-v1',idKey='cf-analytics-day-v1';
 let consent=null, volatileID=null,lastDay=null;
 try { const v=localStorage.getItem(consentKey);if(v==='yes'||v==='no')consent=v; }catch{}
 const getMode=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true?'app':'browser';
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const visitor=()=>{
  const d=day();
  try{const saved=JSON.parse(localStorage.getItem(idKey)||'null');if(saved?.day===d&&saved.id)return saved.id;}catch{}
  if(lastDay!==d||!volatileID){volatileID=crypto.randomUUID();lastDay=d;}
  try{localStorage.setItem(idKey,JSON.stringify({day:d,id:volatileID}));}catch{}
  return volatileID;
 };
 const lastSent=new Map();
 const track=event_type=>{
  if(consent!=='yes')return;
  if(!['open','install','station_search','route','demo_booking'].includes(event_type))return;
  const t=Date.now(); if(event_type!=='open'&&event_type!=='install'&&t-(lastSent.get(event_type)||0)<1500)return;
  lastSent.set(event_type,t);
  try{
   const body=JSON.stringify({event_type,mode:getMode(),visitor_id:visitor(),event_id:crypto.randomUUID()});
   fetch('/api/telemetry',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,credentials:'omit'}).catch(()=>{});
  }catch{}
 };
 window.chargeflowTrack=track;
 window.addEventListener('appinstalled',()=>track('install'));
 document.addEventListener('DOMContentLoaded',()=>{
  const panel=document.getElementById('analytics-consent'),button=document.getElementById('privacy-settings');
  const update=()=>{panel.hidden=consent!==null;button.hidden=!panel.hidden;};
  const set=v=>{
   const before=consent;consent=v;
   try{localStorage.setItem(consentKey,v);if(v==='no')localStorage.removeItem(idKey);}catch{}
   if(v==='no'){volatileID=null;lastDay=null;lastSent.clear();}
   update();if(v==='yes'&&before!=='yes')track('open');
  };
  document.getElementById('analytics-allow').onclick=()=>set('yes');
  document.getElementById('analytics-decline').onclick=()=>set('no');
  button.onclick=()=>{panel.hidden=false;button.hidden=true;};
  update();if(consent==='yes')track('open');
 });
})();
