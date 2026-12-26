const $=id=>document.getElementById(id);
const show=(id,yes)=>$(id).hidden=!yes;
const n=x=>Number(x)||0;
const format=x=>n(x).toLocaleString('en-IN');
function state(which){show('loading',which==='loading');show('login',which==='login');show('dashboard',which==='dashboard');show('logout',which==='dashboard');}
async function auth(action){
 const email=$('email').value.trim(),password=$('password').value;
 if(action!=='logout'&&!$('login-form').reportValidity())return;
 const buttons=[...document.querySelectorAll('#login-form button'),$('logout')];
 buttons.forEach(b=>b.disabled=true);$('login-message').textContent='';
 try{
  const r=await fetch('/api/admin-auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='logout'?{action}:{action,email,password}),credentials:'same-origin'});
  const d=await r.json();
  if(!r.ok)throw Error(d.error||'Sign-in failed');
  $('password').value='';
  if(action==='signup'){$('login-message').textContent='Check your Gmail and verify the account. Then return here and sign in. If you already have an account, use Sign in.';return;}
  if(action==='logout'){state('login');return;}
  await load();
 }catch(e){$('login-message').textContent=e.message;if(action==='logout'){state('login');}}
 finally{buttons.forEach(b=>b.disabled=false);}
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
 const rows=$('daily-rows');rows.replaceChildren();for(const d of [...days].reverse()){const tr=document.createElement('tr');for(const key of ['day','visitors','browser','app','installs','searches','routes','bookings']){const td=document.createElement('td');td.textContent=key==='day'?d.day:format(d[key]);tr.append(td);}rows.append(tr);}
}
async function load(){
 $('refresh').disabled=true;
 try{
  const r=await fetch('/api/admin-stats?days='+$('range').value,{credentials:'same-origin',cache:'no-store'});
  if(r.status===401){state('login');return;}
  const d=await r.json();if(!r.ok)throw Error(d.error||'Unable to load data');
  render(d);state('dashboard');$('dashboard-message').textContent='Updated '+new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'});
 }catch(e){const logged=!$('dashboard').hidden;if(!logged)state('login');$(logged?'dashboard-message':'login-message').textContent=e.message;}
 finally{$('refresh').disabled=false;}
}
$('login-form').addEventListener('submit',e=>{e.preventDefault();auth('login');});$('signup').onclick=()=>auth('signup');$('logout').onclick=()=>auth('logout');$('refresh').onclick=load;$('range').onchange=load;load();
