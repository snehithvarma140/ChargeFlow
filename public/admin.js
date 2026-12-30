const $=id=>document.getElementById(id);
const show=(id,yes)=>$(id).hidden=!yes;
const n=x=>Number(x)||0;
const format=x=>n(x).toLocaleString('en-IN');
let requestEpoch=0,signingOut=false;
function clearStats(){
 for(const key of ['active','browser','app','installs','searches','routes','bookings'])$(key).textContent='—';
 $('chart').replaceChildren();$('chart-labels').replaceChildren();$('dashboard-message').textContent='';
}
function state(which){if(which==='login')clearStats();show('loading',which==='loading');show('login',which==='login');show('dashboard',which==='dashboard');show('logout',which==='dashboard');}
async function auth(action){
 const email=$('email').value.trim(),password=$('password').value;
 if(action==='logout'){signingOut=true;requestEpoch++;}
 if(action!=='logout'&&!$('login-form').reportValidity())return;
 const buttons=[...document.querySelectorAll('#login-form button'),$('logout')];
 buttons.forEach(b=>b.disabled=true);$('login-message').textContent='';
 try{
  const r=await fetch('/api/admin-auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='logout'?{action}:{action,email,password}),credentials:'same-origin'});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||'Sign-in failed');
  $('password').value='';
  if(action==='logout'){state('login');return;}
  await load();
 }catch(e){if(action==='logout'){$('dashboard-message').textContent='Sign-out could not be confirmed. Please retry when connected.';}else $('login-message').textContent=e.message;}
 finally{if(action==='logout')$('refresh').disabled=false;signingOut=false;buttons.forEach(b=>b.disabled=false);}
}
function render(data){
 const days=data.days||[],today=days.find(x=>x.day===data.today)||{};
 $('active').textContent=format(today.visitors);
 for(const key of ['browser','app','installs','searches','routes','bookings']) $(''+key).textContent=format(days.reduce((a,x)=>a+n(x[key]),0));
 const chart=$('chart');chart.replaceChildren();chart.style.gridTemplateColumns='repeat('+Math.max(1,days.length)+',minmax(0,1fr))';
 const peak=Math.max(1,...days.map(x=>n(x.browser)+n(x.app)));
 for(const d of days){
  const bar=document.createElement('div');bar.className='bar-stack';bar.title=d.day+': '+n(d.browser)+' website, '+n(d.app)+' app opens';bar.setAttribute('aria-label',bar.title);
  for(const [key,cls] of [['app','bar-app'],['browser','bar-web']]){const part=document.createElement('div');part.className=cls;part.style.height=(100*n(d[key])/peak)+'%';bar.append(part);}
  chart.append(bar);
 }
 const labels=$('chart-labels');labels.replaceChildren();for(const d of [days[0],days.at(-1)])if(d){const e=document.createElement('span');e.textContent=d.day;labels.append(e);}
}
async function load(){
 if(signingOut)return;const epoch=++requestEpoch;
 $('refresh').disabled=true;
 try{
  const r=await fetch('/api/admin-stats?days='+$('range').value,{credentials:'same-origin',cache:'no-store'});
  if(epoch!==requestEpoch||signingOut)return;
  if(r.status===401){state('login');return;}
  const d=await r.json();if(epoch!==requestEpoch||signingOut)return;if(!r.ok)throw Error(d.error||'Unable to load data');
  render(d);state('dashboard');$('dashboard-message').textContent='Updated '+new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'});
 }catch(e){if(epoch!==requestEpoch||signingOut)return;const logged=!$('dashboard').hidden;if(!logged)state('login');$(logged?'dashboard-message':'login-message').textContent=e.message;}
 finally{if(epoch===requestEpoch)$('refresh').disabled=false;}
}
$('login-form').addEventListener('submit',e=>{e.preventDefault();auth('login');});$('logout').onclick=()=>auth('logout');$('refresh').onclick=load;$('range').onchange=load;load();
