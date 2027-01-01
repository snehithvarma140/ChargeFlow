import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
function fixture(){
 const nodes=new Map(),pending=[],lines=[],fits=[],messages=[];
 const make=(tag,text,cls)=>({tag,textContent:text,className:cls,children:[],hidden:false,append(...children){this.children.push(...children)},setAttribute(){},replaceWith(n){nodes.set(this.id,n)}});
 const $=id=>{if(!nodes.has(id))nodes.set(id,make('div'));return nodes.get(id)};
 const station={id:'charge:one',name:'One',lat:17.02,lon:81.8},other={id:'charge:two',name:'Two',lat:17.03,lon:81.8};
 const context=vm.createContext({station,other,pointRoute:null,selected:station,selectedCare:null,selectedPort:null,selectedSlot:null,following:true,origin:{lat:17,lon:81.8},innerWidth:390,innerHeight:844,$,e:make,document:{querySelector:()=>({classList:{remove(){}}}),addEventListener(){}},map:{fitBounds:(...args)=>fits.push(args),setView(){},getZoom:()=>13,panBy(){}},routeLayer:{clearLayers:()=>lines.splice(0)},L:{geoJSON:geometry=>({getBounds:()=>geometry,addTo(){lines.push(geometry);return this}})},AbortController,URLSearchParams,fetch:(url,opts)=>new Promise(resolve=>pending.push({url,signal:opts.signal,resolve})),window:{},renderResults(){},renderDetails(){nodes.set('point-route-actions',vm.runInContext('pointRouteControls(selected,"Route to station ↗")',context));},renderAlternative(){},toast:message=>messages.push(message)});
 vm.runInContext(source.slice(source.indexOf('function closePanel()'),source.indexOf('function heading(text)')),context);
 vm.runInContext(source.slice(source.indexOf('function openStation(station)'),source.indexOf('function renderDetails()')),context);
 vm.runInContext(source.slice(source.indexOf('function isPointRoute(s)'),source.indexOf('document.addEventListener("storage"')),context);
 const run=code=>vm.runInContext(code,context);
 const finish=i=>pending[i].resolve({ok:true,json:async()=>({geometry:{type:'LineString',coordinates:[[81.8,17],[81.8,17.02]]},distanceKm:2.5,durationMinutes:7})});
 return {run,$,pending,lines,fits,messages,finish};
}
test('closing the details sheet keeps the route, re-opening the destination offers Cancel Route',async()=>{
 const f=fixture();
 f.run('openStation(station)');
 const request=f.run('drawRoute(station)');
 f.finish(0);await request;
 assert.equal(f.lines.length,1);
 assert.equal(f.$('point-route-actions').children[1].textContent,'Cancel Route');
 f.$('close-panel').onclick();
 assert.equal(f.$('detail-panel').hidden,true);
 assert.equal(f.lines.length,1);
 assert.equal(f.run('pointRoute.destination.id'),'charge:one');
 f.run('openStation(other)');assert.equal(f.lines.length,1);
 assert.equal(f.$('point-route-actions').children[0].textContent,'Route to station ↗');
 f.run('openStation(station)');assert.equal(f.lines.length,1);
 f.$('point-route-actions').children[1].onclick();
 assert.equal(f.lines.length,0);assert.equal(f.run('pointRoute'),null);
 assert.equal(f.$('point-route-actions').children[0].textContent,'Route to station ↗');
});
test('a route finishing after panel dismissal still appears; cancelled pending results cannot reappear',async()=>{
 const f=fixture();
 f.run('openStation(station)');
 let request=f.run('drawRoute(station)');f.$('close-panel').onclick();
 f.finish(0);await request;assert.equal(f.lines.length,1);
 f.run('openStation(station)');f.$('point-route-actions').children[1].onclick();
 request=f.run('drawRoute(station)');
 f.$('point-route-actions').children[1].onclick();
 assert.equal(f.pending[1].signal.aborted,true);
 f.finish(1);await request;assert.equal(f.lines.length,0);
 assert.equal(f.run('pointRoute'),null);
});
test('explicitly requesting a different destination replaces the route; stale responses are ignored',async()=>{
 const f=fixture();f.run('openStation(station)');
 const first=f.run('drawRoute(station)');
 f.run('openStation(other)');const second=f.run('drawRoute(other)');
 assert.equal(f.pending[0].signal.aborted,true);
 f.finish(1);await second;f.finish(0);await first;
 assert.equal(f.lines.length,1);
 assert.equal(f.run('pointRoute.destination.id'),'charge:two');
 assert.match(source,/if\(target&&!visible.some\(x=>x.id===target.id\)\)visible.push\(target\)/);
});
