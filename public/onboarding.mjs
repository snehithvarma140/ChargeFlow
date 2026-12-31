import {companyIdentity} from "./operator-company.mjs";
import {brandsFor,modelsFor,catalogImage} from './vehicle-catalog.mjs';
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
const button=(text,fn,cls='onboard-primary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const PREF='cf-onboarding-v2',PENDING='cf-onboarding-pending-v2';
const modes=[['car','Car','◇'],['bike','Bike / scooter','◒'],['auto','Auto / rickshaw','▱'],['bus','Bus','▣'],['operator','Operator','⌘']];
const categoryPaths={
 bike:'M5 17h3l3-6h6l3 6h3M9 11H5l-2 6M16 11l-2-4h-3M7 18a3 3 0 1 0 0 .01M20 18a3 3 0 1 0 0 .01',
 auto:'M3 17h19v-5l-4-5H8a5 5 0 0 0-5 5zM8 7v10M13 7v10M16 7v6h6M7 18a2.4 2.4 0 1 0 0 .01M19 18a2.4 2.4 0 1 0 0 .01',
 car:'M3 16v-4l3-2 3-5h9l4 5 3 2v4H3zM8 10h12M13 5v5M7 17a2.5 2.5 0 1 0 0 .01M21 17a2.5 2.5 0 1 0 0 .01',
 bus:'M3 4h23v13H3zM3 12h23M8 4v8M14 4v8M20 4v8M8 18a2.5 2.5 0 1 0 0 .01M22 18a2.5 2.5 0 1 0 0 .01',
 operator:'M5 20V4h14v16M3 20h18M9 8h6v5H9zM19 9h3v6h3V7'
};
function categoryIcon(type){
 const icon=el('span',null,'onboard-category-icon');
 icon.innerHTML='<svg viewBox="0 0 29 25" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+categoryPaths[type]+'"/></svg>';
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
   const typeField=el('div',null,'onboard-select-field');typeField.append(el('span','Select vehicle category'));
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
    card.append(categoryIcon(value),el('strong',label),el('span','✓','onboard-category-check'));cards.push([value,card]);typeGrid.append(card);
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
