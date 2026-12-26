import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priorityTileLayer } from '../public/ev.mjs';

test('center-first tile loading is eager and first two requests are high priority before src',()=>{
 const requests=[],events={};
 const layer={options:{crossOrigin:false,referrerPolicy:false},on(name,handler){events[name]=handler;return this;},getTileUrl(c){return 'https://tile.openstreetmap.org/'+c.z+'/'+c.x+'/'+c.y+'.png';},_tileOnLoad(done,tile){done(null,tile);},_tileOnError(done,tile,error){done(error,tile);}};
 const L={tileLayer(){return layer;},DomEvent:{on(tile,name,handler){tile.handlers[name]=handler;}},Util:{bind(fn,obj,...args){return fn.bind(obj,...args);}}};
 const doc={createElement(tag){assert.equal(tag,'img');return {handlers:{},set src(url){requests.push({url,priority:this.fetchPriority,loading:this.loading});this.url=url;}};}};
 const result=priorityTileLayer(L,'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{},doc);
 assert.equal(result,layer);assert.equal(requests.length,0);
 events.loading();
 const done=[];
 const tiles=[1,2,3,4].map(x=>layer.createTile({x,y:4,z:5},(err,tile)=>done.push({err,tile})));
 assert.deepEqual(requests.map(x=>x.priority),['high','high','auto','auto']);
 assert.ok(requests.every(x=>x.loading==='eager'));
 assert.deepEqual(requests.map(x=>x.url),[1,2,3,4].map(x=>'https://tile.openstreetmap.org/5/'+x+'/4.png'));
 tiles[0].handlers.load();assert.equal(done[0].err,null);assert.equal(done[0].tile,tiles[0]);
 const error=new Error('tile unavailable');tiles[1].handlers.error(error);assert.equal(done[1].err,error);
 events.loading();layer.createTile({x:8,y:4,z:5},()=>{});assert.equal(requests.at(-1).priority,'high');
});
