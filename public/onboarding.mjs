import {companyIdentity} from "./operator-company.mjs";
import {brandsFor,modelsFor,catalogImage} from './vehicle-catalog.mjs';
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='onboard-primary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const PREF='cf-onboarding-v2',PENDING='cf-onboarding-pending-v2';
const modes=[['car','Car','◇'],['bike','Bike / scooter','◒'],['auto','Auto / rickshaw','▱'],['bus','Bus','▣'],['operator','Operator','⌘']];
// Original, compact side-view vehicle line art matching the category selector style.
const categoryDrawings={
 bike:`<circle cx="9.5" cy="20.5" r="4.2"/><circle cx="33.5" cy="20.5" r="4.2"/><circle cx="9.5" cy="20.5" r="1"/><circle cx="33.5" cy="20.5" r="1"/><path d="M3.7 18.8c.7-4 4.2-6.5 8.7-6.5h6.7l2.5 3.1-2.4 4.9h6.7l4.2-8.7-2.2-5.4h3.2l4.7 11.4M3.7 18.8h4.6m5.5 1.7H19m18.7-1.8h2M6 12.3l1.1-2.2h11.2l2.1 2.2M28.5 6.2l-1.9-1.5h-2.4m6.9 1.1.8-2.1-2.1-1.3M31.9 11.2h3.2l1.5 2.4m-8.7 7.1h1.4"/>`,
 auto:`<circle cx="11" cy="21.4" r="3.5"/><circle cx="34.2" cy="21.4" r="3.2"/><circle cx="11" cy="21.4" r=".9"/><circle cx="34.2" cy="21.4" r=".9"/><path d="M4.2 17.9V8.2c0-3 2-4.7 5.4-4.7h15.3c3 0 4.5 1.2 6.2 3.8l5.1 8.1c2.1 0 3.7 1.9 3.7 4v1.6h-2.5m-6.4 0H14.5m-7 0H3v-3.1h4M8.1 7.4h10.3v6.5H8.1zm13.3 0h4.1c1 0 1.7.5 2.2 1.3l3.1 5.1h-9.4zm-1 6.7v6.8m5-6.8v6.8m3.3-5h3m-21 2.1h5.4m15.6-.2 1.5-3.8"/>`,
 car:`<circle cx="12" cy="20.5" r="3.8"/><circle cx="33" cy="20.5" r="3.8"/><circle cx="12" cy="20.5" r="1"/><circle cx="33" cy="20.5" r="1"/><path d="M3.7 19.6H2.5v-4c0-1.1.7-2 1.7-2.3l4.9-1.7 4.2-5.3c.8-.8 1.9-1.3 3-1.3h10.2c1.3 0 2.4.4 3.3 1.3l4.3 4.4 5.2 2c1.2.5 1.8 1.5 1.8 2.8v4.1h-4.3M15.8 20.5h13.4m-21-1H3.7m6.7-7.8h22.3M14.5 8l-3 3.7M21 6v5.5m5.9-5.1 4 5m-8.9 2.7v5.3m-4.8-5.2h3.3m5.2 0h2.5M3.2 15.7h4m29.7-.2h3.7"/>`,
 bus:`<circle cx="10.8" cy="22" r="3.5"/><circle cx="33.6" cy="22" r="3.5"/><circle cx="10.8" cy="22" r=".9"/><circle cx="33.6" cy="22" r=".9"/><path d="M3.5 20.6V7.8c0-2.3 1.6-3.9 4-3.9h27.1c3.2 0 5.1 2.1 5.4 4.9l1 7.3v4.5h-4m-7 0H14.2m-6.9 0H3.5M4 15.4h30.8l-1.4-8.7H4m6.3 0v8.7m7.6-8.7v8.7m7.5-8.7v8.7M36.3 6.7l1.6 8.7h2.8M28 16.3v4.1m-8.5-2.7h4.2m14.7-.1h2.5M3.7 17.7H7"/>`,
 operator:`<path d="M10 25V3h17v22H10zm-3 0h23M13.8 6.2h9.6v7.2h-9.6zM27 9.7h2.4c4 0 4.8 2.4 4.8 5.5v3.5c0 1.4 1.1 2.4 2.5 2.4s2.5-1 2.5-2.4V9.9m-1.7-2.4v3.4h3.4V7.5m-2.3 0V5.2m-9.5 19.8h3m-1.7-10.1-3 3.2h3l-2.7 4"/>`
};
function categoryIcon(type){
 const icon=el('span',null,'onboard-category-icon');
 icon.innerHTML='<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+categoryDrawings[type]+'</svg>';
 return icon;
}
export function beginOnboarding({initial,read,save,finish,onOperator,toast,edit=false}){
 const box=document.getElementById('owner-onboarding'),map=document.querySelector('.map-app');
 let stage=edit?'models':'login',type=initial?.type||'car',brand=initial?.brand||'MG',model=initial?.model||'',mode='demo';
 const prior=edit?null:read(PENDING,null);if(prior&&['car','bike','auto','bus','operator','truck'].includes(prior.type)){type=prior.type;brand=prior.brand||'';}
 box.hidden=false;map.inert=true;box.setAttribute('aria-modal','true');
 const navId=globalThis.crypto?.randomUUID?.()||String(Date.now());
 const browserHistory=globalThis.history,canNavigate=!!browserHistory?.pushState&&typeof globalThis.window?.addEventListener==='function';
 let modelEntry=false;
 function backToLogin(){stage='login';render();}
 function onPop(){if(modelEntry&&stage==='models'){modelEntry=false;backToLogin();}}
 if(canNavigate)window.addEventListener('popstate',onPop);
 const logo=()=>{const brand=el('div',null,'onboard-logo');brand.append(el('span','ϟ','onboard-logo-mark'),el('strong','EVFlow'),el('small','EV NETWORK'));return brand;};
 const heading=(kicker,title,desc)=>{const d=el('div',null,'onboard-heading');d.append(el('p',kicker,'onboard-kicker'),el('h1',title),el('p',desc,'onboard-copy'));return d;};
 function dismiss(){if(canNavigate){window.removeEventListener('popstate',onPop);if(modelEntry&&browserHistory.state?.evflowOnboarding===navId){modelEntry=false;browserHistory.back();}}box.hidden=true;box.replaceChildren();map.inert=false;}
 function complete(){
  if(!model.trim()||!brand.trim())return;
  save(PREF,{mode,completed:true});save(PENDING,null);dismiss();finish({type,brand,model},mode);
 }
 function operator(company){save(PREF,{mode:'demo',completed:false,workspace:'operator'});save(PENDING,null);dismiss();onOperator?.(company.name);}
 function render(){
  box.replaceChildren();
  box.dataset.stage=stage;
  const shell=el('div',null,'onboard-shell');
  const nav=el('header',null,'onboard-nav');nav.append(logo(),el('span',stage==='login'?'01 / YOUR ACCOUNT':stage==='models'?'02 / YOUR VEHICLE':'OPERATOR / PREVIEW','onboard-nav-tag'));shell.append(nav);box.append(shell);
  if(stage==='login'){
   const layout=el('div',null,'onboard-login');
   const hero=el('div',null,'onboard-hero');hero.append(el('span','THE ELECTRIC JOURNEY','onboard-kicker'));
   const hImg=el('img',null,'onboard-hero-car');hImg.src='/assets/evflow-catalog/hero-car.webp';hImg.alt='White electric SUV arriving at a charging journey';hero.append(hImg,el('div','Charge. Care. Connect.','onboard-hero-caption'));
   const panel=el('div',null,'onboard-login-controls');panel.append(heading('WELCOME TO EVFLOW','Your journey begins here.','Choose your vehicle type or operator workspace to continue.'));
   const typeField=el('div',null,'onboard-select-field onboard-category-field');typeField.append(el('span','Select Vehicle Category'));
   const typeGrid=el('div',null,'onboard-types onboard-category-grid');typeGrid.setAttribute('role','group');typeGrid.setAttribute('aria-label','Vehicle category');
   const ordered=[['bike','Scooter'],['auto','E-Auto'],['car','Car'],['bus','Bus'],['operator','Operator']];
   if(!ordered.some(m=>m[0]===type))type='car';
   const cards=[];
   const companyField=el('label',null,'onboard-select-field onboard-company-field');companyField.hidden=type!=='operator';
   companyField.append(el('span','Enter your company name'));
   const companyInput=el('input');companyInput.type='text';companyInput.placeholder='e.g. Tata Power';companyInput.maxLength=80;companyInput.autocomplete='organization';companyInput.setAttribute('aria-label','Company name');companyInput.required=type==='operator';companyField.append(companyInput);
   const companyError=el('p','','onboard-auth-state onboard-company-error');companyError.setAttribute('role','status');companyField.append(companyError);
   function selectType(value){
    if(type!==value){type=value;brand=brandsFor(type)[0]||'';model='';}
    companyField.hidden=type!=='operator';companyInput.required=type==='operator';companyError.textContent='';
    for(const [value,card] of cards)card.setAttribute('aria-pressed',String(type===value));
   }
   for(const [value,label] of ordered){
    const card=button('',()=>selectType(value),'onboard-type onboard-category');card.setAttribute('aria-label',label);card.dataset.type=value;card.setAttribute('aria-pressed',String(type===value));
    const check=el('span','✓','onboard-category-check');check.setAttribute('aria-hidden','true');card.append(categoryIcon(value),el('strong',label),check);cards.push([value,card]);typeGrid.append(card);
   }
   typeField.append(typeGrid);panel.append(typeField,companyField);
   const sign=button('Continue with Google',()=>{mode='demo';save(PENDING,null);if(type==='operator'){const company=companyIdentity(companyInput.value);if(!company){companyError.textContent='Please enter your company name.';companyInput.focus?.();return;}operator(company);return;}stage='models';brand=brandsFor(type).includes(brand)?brand:brandsFor(type)[0];if(canNavigate){browserHistory.pushState({...browserHistory.state,evflowOnboarding:navId},'');modelEntry=true;}render();},'onboard-google');const g=el('span','G','onboard-google-g');sign.prepend(g);
   const status=el('p','Demo sign-in only · no Google account data is accessed or authenticated.','onboard-auth-state');
   panel.append(sign,status);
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
  footer.append(button(edit?'Cancel':'← Back',()=>{if(edit){dismiss();return;}if(canNavigate&&modelEntry){browserHistory.back();return;}backToLogin();},'onboard-secondary'),selection,add);section.append(footer);shell.append(section);drawGrid();
 }
 render();
 return dismiss;
}
