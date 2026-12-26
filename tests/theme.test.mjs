import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../public/theme.js',import.meta.url),'utf8');
function setup({light=false,saved=null,unavailable=false}={}){
 const store=new Map(saved===null?[]:[['cf-color-theme-v1',saved]]);
 const root={dataset:{}},meta={content:null,setAttribute(k,v){this[k]=v;}};
 const button={setAttribute(k,v){this[k]=v;},addEventListener(type,fn){this[type]=fn;}};
 const listeners={};
 const media={matches:light,addEventListener(type,fn){this[type]=fn;}};
 const document={documentElement:root,querySelector:()=>meta,getElementById:()=>button,addEventListener:(t,fn)=>listeners[t]=fn};
 const localStorage={getItem:k=>{if(unavailable)throw Error('disabled');return store.get(k)??null;},setItem:(k,v)=>{if(unavailable)throw Error('disabled');store.set(k,v);}};
 vm.runInNewContext(script,{document,localStorage,window:{matchMedia:()=>media}});
 listeners.DOMContentLoaded();
 return {store,root,button,meta,media};
}
test('uses device preference until the user selects a theme',()=>{
 const x=setup({light:true});
 assert.equal(x.root.dataset.theme,'light');
 assert.equal(x.meta.content,'#f0f8f2');
 assert.equal(x.button['aria-label'],'Switch to dark mode');
 x.media.matches=false;x.media.change();
 assert.equal(x.root.dataset.theme,'dark');
 x.button.click();
 assert.equal(x.root.dataset.theme,'light');
 assert.equal(x.store.get('cf-color-theme-v1'),'light');
 x.media.matches=false;x.media.change();
 assert.equal(x.root.dataset.theme,'light');
});
test('restores saved preference and allows toggling both ways',()=>{
 const x=setup({light:false,saved:'light'});
 assert.equal(x.root.dataset.theme,'light');
 x.button.click();
 assert.equal(x.root.dataset.theme,'dark');
 assert.equal(x.meta.content,'#102f25');
 assert.equal(x.button['aria-label'],'Switch to light mode');
 assert.equal(x.store.get('cf-color-theme-v1'),'dark');
 x.button.click();
 assert.equal(x.root.dataset.theme,'light');
});
test('theme switch still works when local storage is blocked',()=>{
 const x=setup({unavailable:true});
 assert.equal(x.root.dataset.theme,'dark');
 x.button.click();
 assert.equal(x.root.dataset.theme,'light');
});
