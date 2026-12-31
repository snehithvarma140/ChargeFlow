import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {brandsFor,modelsFor,catalogImage} from '../public/vehicle-catalog.mjs';
test('MG is first and the MG ZS demo and model variants are selectable',()=>{
 assert.equal(brandsFor('car')[0],'MG'); assert.ok(modelsFor('car','MG').includes('ZS EV'));
 assert.ok(modelsFor('car','Tata').includes('Nexon EV'));assert.ok(modelsFor('bike','Ather').includes('450X'));assert.equal(brandsFor('operator').length,0);
 for(const type of ['car','bike','auto','bus'])for(const brand of brandsFor(type))for(const model of modelsFor(type,brand)){
  const img=catalogImage(type,brand,model);assert.ok(existsSync(new URL('../public'+img,import.meta.url)),img);
 }
});
test('demo Google button does not collect credentials and opens model selection',()=>{
 const s=readFileSync(new URL('../public/onboarding.mjs',import.meta.url),'utf8');
 assert.match(s,/Continue with Google/); assert.match(s,/Demo sign-in only/);
 assert.match(s,/stage='models'/);assert.doesNotMatch(s,/api\/owner-auth|location\.assign/);
});
test('owner onboarding and floating assistance do not expose operator privileges or replace map',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(html,/id="owner-onboarding"/);assert.match(html,/id="assist-open"/);assert.doesNotMatch(html,/id="theme-toggle"/);
 assert.match(app,/featureBlock\("care"/);assert.match(app,/featureBlock\("explore"/);assert.match(app,/renderCommercialDrivers/);assert.doesNotMatch(app,/featureBlock\("assistance"/);
 assert.match(html,/id="map"/);
});
test('fresh users land directly on Google sign-in; category cards, dropdown brand and clickable models',()=>{
 const html=readFileSync(new URL('../public/onboarding.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('../public/onboarding.css',import.meta.url),'utf8');
 assert.match(html,/box.dataset.stage=stage/);
 assert.match(html,/stage=edit\?'models':'login'/);
 assert.doesNotMatch(html,/Start  →|Back to introduction|stage==='welcome'/);
 assert.match(html,/onboard-category-grid/);assert.match(css,/onboard-category\[aria-pressed=true\]/);
 assert.match(html,/bs.setAttribute\('aria-label','Vehicle brand'\)/);
 assert.match(html,/onboard-model-grid/);assert.match(html,/b.dataset.model=name/);assert.match(html,/model=name;cm.value=''/);assert.match(html,/aria-pressed/);assert.doesNotMatch(html,/modelSelect/);
});

test('model cards select vehicle by click; search and brand changes preserve selection behavior', async()=>{
 const {beginOnboarding}=await import('../public/onboarding.mjs');
 class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';this.hidden=false;}
  append(...children){this.children.push(...children);}
  prepend(...children){this.children.unshift(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(){}
  query(predicate){return predicate(this)?this:this.children.map(n=>n.query?.(predicate)).find(Boolean);}
  all(predicate){return [...(predicate(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(predicate)||[])];}
 }
 const box=new Element('div'),map=new Element('div');
 const prior=globalThis.document;globalThis.document={createElement:t=>new Element(t),getElementById:()=>box,querySelector:()=>map};
 try{
  let result;beginOnboarding({initial:{type:'car',brand:'MG',model:''},read:(_,d)=>d,save:()=>{},finish:v=>{result=v;},edit:true});
  const cards=()=>box.all(n=>n.className==='onboard-model-card');
  assert.equal(cards().length,7);
  const add=box.query(n=>n.tag==='button'&&n.textContent?.startsWith('Add vehicle'));
  assert.equal(add.disabled,true);
  const mg=cards().find(n=>n.dataset.model==='ZS EV 2022');mg.onclick();
  assert.equal(mg.attrs['aria-pressed'],'true');assert.equal(add.disabled,false);
  const brand=box.query(n=>n.attrs['aria-label']==='Vehicle brand');brand.value='Tata';brand.onchange();
  const search=box.query(n=>n.attrs['aria-label']==='Search vehicle models');search.value='Nexon';search.oninput();
  assert.ok(cards().length>=4);assert.ok(cards().every(n=>n.dataset.model.includes('Nexon')));
  cards().find(n=>n.dataset.model==='Nexon EV').onclick();
  box.query(n=>n.tag==='button'&&n.textContent?.startsWith('Add vehicle')).onclick();
  assert.deepEqual(result,{type:'car',brand:'Tata',model:'Nexon EV'});assert.equal(box.hidden,true);assert.equal(map.inert,false);
 }finally{globalThis.document=prior;}
});

test('operator login enters dedicated demo without completing owner vehicle profile',async()=>{
 const {beginOnboarding}=await import('../public/onboarding.mjs');
 class N {
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';}
  append(...x){this.children.push(...x);}prepend(...x){this.children.unshift(...x);}replaceChildren(...x){this.children=x;}setAttribute(k,v){this.attrs[k]=v;}addEventListener(){}
  query(fn){return fn(this)?this:this.children.map(n=>n.query(fn)).find(Boolean);}
 }
 const box=new N('section'),map=new N('main'),old=globalThis.document,saved={};let enters=0,owner=0,companyEntered='';
 globalThis.document={createElement:t=>new N(t),getElementById:()=>box,querySelector:()=>map};
 try{
  beginOnboarding({read:(_,d)=>d,save:(k,v)=>{saved[k]=v;},finish:()=>owner++,onOperator:name=>{enters++;companyEntered=name;}});
  assert.equal(box.dataset.stage,'login');
  const options=['bike','auto','car','bus'].map(type=>box.query(n=>n.dataset.type===type));
  assert.ok(options.every(card=>card&&card.children[0].innerHTML.includes('<svg viewBox="0 0 44 28"')&&card.children[0].innerHTML.includes('<circle')));
  assert.equal(new Set(options.map(card=>card.children[0].innerHTML)).size,4);
  assert.equal(options[2].attrs['aria-pressed'],'true');options[0].onclick();assert.equal(options[0].attrs['aria-pressed'],'true');assert.equal(options[2].attrs['aria-pressed'],'false');
  const role=box.query(n=>n.dataset.type==='operator');role.onclick();assert.equal(role.attrs['aria-pressed'],'true');
  const sign=box.query(n=>n.tag==='button'&&n.textContent==='Continue with Google');sign.onclick();assert.equal(enters,0);
  const company=box.query(n=>n.attrs['aria-label']==='Company name');company.value='Tata Power';sign.onclick();
  assert.equal(companyEntered,'Tata Power');assert.equal(enters,1);assert.equal(owner,0);assert.equal(box.hidden,true);
  assert.deepEqual(saved['cf-onboarding-v2'],{mode:'demo',completed:false,workspace:'operator'});
 }finally{globalThis.document=old;}
});
