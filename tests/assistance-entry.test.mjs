import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderAssistance} from '../public/assistance.mjs';

// Minimal DOM doubles for renderer/event regression on every owner category.
// Browser layout and platform speech/OCR APIs are covered separately.
class El {
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.hidden=false;this.textContent='';this.value='';}
 get childNodes(){return this.children;}
 get firstElementChild(){return this.children[0];}
 get isConnected(){return !this.removed;}
 append(...items){for(const el of items){el.parent=this;this.children.push(el);}}
 prepend(...items){for(const el of items)el.parent=this;this.children.unshift(...items);}
 replaceChildren(...items){this.children=[];this.append(...items);}
 remove(){this.removed=true;if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 insertBefore(el,before){el.parent=this;this.children.splice(this.children.indexOf(before),0,el);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){this['on'+k]=fn;}
 focus(){this.focused=true;}
 scrollIntoView(){}
 querySelectorAll(sel){return this.all().filter(x=>sel.startsWith('.')?x.className?.split(' ').includes(sel.slice(1)):sel.startsWith('#')?x.id===sel.slice(1):x.tag===sel);}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 all(){return this.children.flatMap(x=>[x,...x.all()]);}
}
const event={preventDefault(){},stopPropagation(){}};

test('Assistance renders and answers without an online key for every owner category',async()=>{
 const previous={document:globalThis.document,fetch:globalThis.fetch};
 globalThis.document={createElement:t=>new El(t),createElementNS:(_,t)=>new El(t)};
 const requests=[];
 globalThis.fetch=async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({onlineAvailable:false})};};
 try{
  for(const profile of [{type:'car',brand:'MG',model:'MG ZS EV'},{type:'bike',brand:'Ather',model:'450X'},{type:'auto',brand:'Mahindra',model:'Treo'},{type:'bus',brand:'Olectra',model:'e-Bus'},null]){
   const container=new El('main'),actions=[];
   const cleanup=renderAssistance(container,{getProfile:()=>profile,getOrigin:()=>({lat:17,lon:82,actual:false}),getCare:()=>[],showFeature:name=>actions.push(name)});
   const launcher=container.querySelector('#ev-chat-launcher'),panel=container.querySelector('#ev-chat-panel');
   assert.ok(launcher&&panel,profile?.type||'no profile');assert.equal(panel.hidden,true);
   launcher.onclick();assert.equal(panel.hidden,false);assert.equal(launcher.hidden,true);
   const input=panel.querySelector('#ev-chat-input');input.value='What is battery SOH?';
   panel.querySelector('form').onsubmit(event);
   assert.ok(panel.all().some(x=>x.textContent==='Battery health'));
   panel.querySelector('.ef-chat-action').onclick();assert.deepEqual(actions,['care']);
   input.value='Smoke while charging';panel.querySelector('form').onsubmit(event);
   assert.ok(panel.all().some(x=>x.textContent==='Call 112 · India'));
   panel.querySelector('.ef-chat-close').onclick();assert.equal(panel.hidden,true);
   const form=container.querySelector('.ef-assist-form');form.querySelector('textarea').value='Charging fault';form.querySelector('select').value='unknown';form.onsubmit(event);
   assert.ok(container.all().some(x=>x.textContent==='Charging issue'));
   await new Promise(resolve=>setImmediate(resolve));
   assert.ok(container.all().some(x=>x.textContent.includes('Online AI is not connected')));
   cleanup();assert.equal(container.querySelector('#ev-chat-panel'),null);
  }
  assert.equal(requests.length,10);assert.ok(requests.every(r=>r.url==='/api/assist'&&!r.options.method&&!r.options.body));
 }finally{Object.assign(globalThis,previous);}
});
