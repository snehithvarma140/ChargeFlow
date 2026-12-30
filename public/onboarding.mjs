import {companyIdentity} from "./operator-company.mjs";
import {brandsFor,modelsFor,catalogImage} from './vehicle-catalog.mjs';
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='onboard-primary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const PREF='cf-onboarding-v2',PENDING='cf-onboarding-pending-v2';
const modes=[['car','Car','◇'],['bike','Bike / scooter','◒'],['auto','Auto / rickshaw','▱'],['bus','Bus','▣'],['operator','Operator','⌘']];
const slides=[
 ['01 / CHARGE','One network. More freedom.','Discover nearby compatible chargers. Compare sample prices and plan your next stop.','/assets/evflow-story/charge.webp'],
 ['02 / CARE','Know your EV better.','Find brand-specific service and repair points. Explore battery health and care options.','/assets/evflow-story/care.webp'],
 ['03 / JOURNEY','Every kilometre, planned.','Plan charging breaks, manage demo bookings and discover facilities along the journey.','/assets/evflow-story/drive.webp'],
 ['04 / CONNECT','More than charging.','Explore electric vehicles, charging budgets, marketplace and assistance in one place.','/assets/evflow-story/v2/cockpit.webp']
];
export function beginOnboarding({initial,read,save,finish,onOperator,toast,edit=false}){
 const box=document.getElementById('owner-onboarding'),map=document.querySelector('.map-app');
 let stage=edit?'models':'welcome',slide=0,type=initial?.type||'car',brand=initial?.brand||'MG',model=initial?.model||'',mode='demo';
 const prior=edit?null:read(PENDING,null);if(prior&&['car','bike','auto','bus','operator','truck'].includes(prior.type)){type=prior.type;brand=prior.brand||'';}
 box.hidden=false;map.inert=true;box.setAttribute('aria-modal','true');
 const logo=()=>{const brand=el('div',null,'onboard-logo');brand.append(el('span','ϟ','onboard-logo-mark'),el('strong','EVFlow'),el('small','EV NETWORK'));return brand;};
 const heading=(kicker,title,desc)=>{const d=el('div',null,'onboard-heading');d.append(el('p',kicker,'onboard-kicker'),el('h1',title),el('p',desc,'onboard-copy'));return d;};
 function dismiss(){box.hidden=true;box.replaceChildren();map.inert=false;}
 function complete(){
  if(!model.trim()||!brand.trim())return;
  save(PREF,{mode,completed:true});save(PENDING,null);dismiss();finish({type,brand,model},mode);
 }
 function operator(company){save(PREF,{mode:'demo',completed:false,workspace:'operator'});save(PENDING,null);dismiss();onOperator?.(company.name);}
 function render(){
  box.replaceChildren();
  box.dataset.stage=stage;
  const shell=el('div',null,'onboard-shell');
  const nav=el('header',null,'onboard-nav');nav.append(logo(),el('span',stage==='welcome'?'CHARGE. CARE. CONNECT.':stage==='login'?'01 / YOUR ACCOUNT':stage==='models'?'02 / YOUR VEHICLE':'OPERATOR / PREVIEW','onboard-nav-tag'));shell.append(nav);box.append(shell);
  if(stage==='welcome'){
   const area=el('div',null,'onboard-welcome');let touchX=0;
   const info=slides[slide],card=el('article',null,'onboard-slide');
   const art=el('div',null,'onboard-slide-visual'),image=el('img');image.src=info[3];image.alt='EVFlow feature illustration';art.append(image);const words=heading(info[0],info[1],info[2]);card.append(art,words);
   const dots=el('div',null,'onboard-dots');slides.forEach((_,i)=>{const dot=button(String(i+1),()=>{slide=i;render();},'onboard-dot');dot.setAttribute('aria-label','Feature '+(i+1));dot.setAttribute('aria-current',String(i===slide));dots.append(dot);});
   const controls=el('div',null,'onboard-slide-controls');controls.append(button('←',()=>{slide=(slide+slides.length-1)%slides.length;render();},'onboard-icon'),dots,button('→',()=>{slide=(slide+1)%slides.length;render();},'onboard-icon'));
   card.addEventListener('touchstart',ev=>{touchX=ev.changedTouches[0].clientX;},{passive:true});card.addEventListener('touchend',ev=>{const dx=ev.changedTouches[0].clientX-touchX;if(Math.abs(dx)>40){slide=(slide+(dx<0?1:slides.length-1))%slides.length;render();}},{passive:true});
   const bottom=el('div',null,'onboard-bottom');bottom.append(button('Start  →',()=>{stage='login';render();},'onboard-primary onboard-start'));
   area.append(card,controls,bottom);shell.append(area);return;
  }
  if(stage==='login'){
   const layout=el('div',null,'onboard-login');
   const hero=el('div',null,'onboard-hero');hero.append(el('span','THE ELECTRIC JOURNEY','onboard-kicker'));
   const hImg=el('img',null,'onboard-hero-car');hImg.src='/assets/evflow-catalog/hero-car.webp';hImg.alt='White electric SUV arriving at a charging journey';hero.append(hImg,el('div','Charge. Care. Connect.','onboard-hero-caption'));
   const panel=el('div',null,'onboard-login-controls');panel.append(heading('WELCOME TO EVFLOW','Your journey begins here.','Choose your vehicle type or operator workspace to continue.'));
   const typeField=el('label',null,'onboard-select-field');typeField.append(el('span','Vehicle type'));
   const typeSelect=el('select');typeSelect.setAttribute('aria-label','Vehicle type');
   for(const [value,label] of modes){const option=el('option',label);option.value=value;typeSelect.append(option);}
   typeSelect.value=modes.some(m=>m[0]===type)?type:'car';type=typeSelect.value;
   const companyField=el('label',null,'onboard-select-field onboard-company-field');companyField.hidden=type!=='operator';
   companyField.append(el('span','Enter your company name'));
   const companyInput=el('input');companyInput.type='text';companyInput.placeholder='e.g. Tata Power';companyInput.maxLength=80;companyInput.autocomplete='organization';companyInput.setAttribute('aria-label','Company name');companyInput.required=type==='operator';companyField.append(companyInput);
   const companyError=el('p','','onboard-auth-state onboard-company-error');companyError.setAttribute('role','status');companyField.append(companyError);
   typeSelect.onchange=()=>{type=typeSelect.value;brand=brandsFor(type)[0]||'';model='';companyField.hidden=type!=='operator';companyInput.required=type==='operator';companyError.textContent='';};
   typeField.append(typeSelect);panel.append(typeField,companyField);
   const sign=button('Continue with Google',()=>{mode='demo';save(PENDING,null);if(type==='operator'){const company=companyIdentity(companyInput.value);if(!company){companyError.textContent='Please enter your company name.';companyInput.focus?.();return;}operator(company);return;}stage='models';brand=brandsFor(type).includes(brand)?brand:brandsFor(type)[0];render();},'onboard-google');const g=el('span','G','onboard-google-g');sign.prepend(g);
   const status=el('p','Demo sign-in only · no Google account data is accessed or authenticated.','onboard-auth-state');
   panel.append(sign,status,button('← Back to introduction',()=>{stage='welcome';render();},'onboard-text'));
   layout.append(hero,panel);shell.append(layout);return;
  }
  const section=el('section',null,'onboard-models');section.append(heading('MAKE EVFLOW YOURS','Select your vehicle','Choose a brand, then select a model. Vehicle data varies by region and model year.'));
  const filters=el('div',null,'onboard-filters');
  if(edit){const ts=el('select');for(const [v,l] of modes.filter(m=>m[0]!=='operator')){const o=el('option',l);o.value=v;ts.append(o);}ts.value=type;ts.setAttribute('aria-label','Vehicle type');ts.onchange=()=>{type=ts.value;brand=brandsFor(type)[0];model='';render();};filters.append(ts);}
  const bs=el('select');for(const b of brandsFor(type)){const o=el('option',b);o.value=b;bs.append(o);}const other=el('option','Other brand');other.value='__other';bs.append(other);if(!brandsFor(type).includes(brand))bs.value='__other';else bs.value=brand;bs.setAttribute('aria-label','Vehicle brand');bs.onchange=()=>{brand=bs.value==='__other'?'':bs.value;model='';render();};filters.append(bs);
  const search=el('input');search.type='search';search.placeholder='Search for vehicle model';search.setAttribute('aria-label','Search vehicle models');filters.append(search);section.append(filters);
  const grid=el('div',null,'onboard-model-grid');
  const footer=el('div',null,'onboard-model-footer');const selection=el('span',model?brand+' '+model:'Select a model to continue','onboard-copy');
  const add=button('Add vehicle  →',complete);add.disabled=!(model&&brand);
  const selected=()=>{selection.textContent=model?brand+' '+model:'Select a model to continue';add.disabled=!(model&&brand);};
  function drawGrid(){
   grid.replaceChildren();
   for(const name of modelsFor(type,brand).filter(x=>x.toLowerCase().includes(search.value.trim().toLowerCase()))){
    const b=button('',()=>{model=name;cm.value='';for(const child of grid.children)child.setAttribute('aria-pressed',String(child.dataset.model===model));selected();},'onboard-model-card');b.dataset.model=name;b.setAttribute('aria-pressed',String(model===name));
    const pic=el('img');pic.src=catalogImage(type,brand,name);pic.alt=brand+' '+name+' representative illustration';pic.loading='lazy';pic.decoding='async';pic.onerror=()=>{pic.hidden=true;};b.append(pic,el('strong',brand+' '+name),el('small',brand==='MG'&&/ZS EV/.test(name)?'Featured demo model':'Reference model'));
    grid.append(b);
   }
   if(!grid.children.length&&brand)grid.append(el('p','No matching model. Use the custom model option below.','onboard-copy'));
  }
  search.oninput=drawGrid;
  const customDetails=el('details',null,'onboard-custom');customDetails.append(el('summary','My model is not listed'));if(bs.value==='__other')customDetails.open=true;
  const cb=el('input');cb.placeholder='Brand';cb.value=brand;cb.maxLength=60;cb.disabled=bs.value!=='__other';cb.setAttribute('aria-label','Other brand');
  const cm=el('input');cm.placeholder='Model / variant';cm.maxLength=80;cm.setAttribute('aria-label','Other model');cm.value=(!modelsFor(type,brand).includes(model)?model:'');
  cb.oninput=()=>{brand=cb.value.trim();model=cm.value.trim();selected();};cm.oninput=()=>{model=cm.value.trim();selected();for(const child of grid.children)child.setAttribute('aria-pressed','false');};
  customDetails.append(cb,cm);section.append(grid,customDetails,el('p','Vehicle pictures are prototype illustrations. Compatibility, model specifications and current availability must be verified before using a charger.','onboard-model-note'));
  footer.append(button(edit?'Cancel':'← Back',()=>{if(edit){dismiss();return;}stage='login';render();},'onboard-secondary'),selection,add);section.append(footer);shell.append(section);drawGrid();
 }
 render();
 return dismiss;
}
