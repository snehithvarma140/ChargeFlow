import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');

test('owner back restores the exact detached page and scroll, then returns to map',()=>{
 const slice=source.slice(source.indexOf('let activeView=null,lastTrigger=null;'),source.indexOf('function showRoute(route)'));
 const node=()=>({scrollTop:0,children:[],hidden:true,focus(){},replaceChildren(...n){this.children=n},remove(){this.removed=true},setAttribute(){},classList:{add(){},remove(){}}});
 const view=node(),content=node(),mapRoot=node(),back=node();let pop,depth=0;
 const states=[{}];const history={get state(){return states[depth]},replaceState(x){states[depth]=x},pushState(x){states.splice(depth+1);states.push(x);depth++},back(){this.go(-1)},go(n){depth+=n;pop({state:states[depth]})}};
 const context=vm.createContext({history,document:{activeElement:node(),querySelector:()=>mapRoot},window:{addEventListener:(name,fn)=>{if(name==='popstate')pop=fn}},$:(id)=>({'evflow-view':view,'evflow-content':content,'evflow-back':back}[id]),map:{invalidateSize(){}},operatorActive:false,requestAnimationFrame:fn=>fn(),crypto:{randomUUID:()=> 'test-owner'},node});
 vm.runInContext(slice,context);
 vm.runInContext(`
 syncOwnerBase();
 const menu={name:'features',node:node(),localDepth:0,scroll:0};
 viewFrames.push(menu);history.pushState(ownerState(),'');presentFrame(menu);
 menu.node.selectedTab='saved';view.scrollTop=1175;captureFrame();
 const news={name:'news',node:node(),localDepth:0,scroll:0,cleanup:()=>{news.cleaned=true}};
 viewFrames.push(news);history.pushState(ownerState(),'');presentFrame(news);
 `,context);
 assert.equal(view.scrollTop,0);assert.equal(back.textContent,"← Back");history.back();
 assert.equal(view.scrollTop,1175);assert.equal(content.children[0].selectedTab,'saved');
 assert.equal(vm.runInContext('news.cleaned',context),true);assert.equal(back.textContent,'← Map');
 history.back();assert.equal(view.hidden,true);assert.equal(mapRoot.inert,false);
});

test('browser Back is scoped to the owner and internal tab history uses the same stack',()=>{
 assert.match(source,/window.addEventListener\("popstate",event=>\{\s*if\(operatorActive\)return/);
 assert.match(source,/frame.localDepth\+\+;history.pushState\(ownerState\(\),''\)/);
 assert.match(source,/while\(frame.localDepth>next\)\{frame.localDepth--;frame.onLocalBack\?\.\(\);\}/);
 assert.match(source,/\$\("evflow-back"\).onclick=backView/);
 assert.match(source,/openCareMap:kind=>\{closeView\(\);closePanel\(\);setCareLayers\(kind\);\}/);
});

test('feature hub keeps core tasks primary and moves showcase and marketplace to secondary navigation',async()=>{
 const slice=source.slice(source.indexOf('function featureBlock('),source.indexOf('async function renderShowcase('));
 class N{constructor(tag,text,cls){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];}append(...x){this.children.push(...x);}setAttribute(){}}
 const calls=[],node=new N('section'),context=vm.createContext({e:(tag,text,cls)=>new N(tag,text,cls),profile:{type:'car'},showFeature:name=>calls.push(name),node});
 vm.runInContext(slice,context);
 await vm.runInContext('renderMenu({node})',context);
 const primary=node.children.find(x=>x.className==='evflow-feature-grid');
 const secondary=node.children.find(x=>x.className==='evflow-secondary-nav').children.find(x=>x.className==='evflow-secondary-grid');
 assert.deepEqual(primary.children.map(x=>x.children[1].textContent),['Planning trip','Bookings','Facilities','EV Care','Commercial Drivers']);
 assert.deepEqual(secondary.children.map(x=>x.children[1].textContent),['Explore EVs','3D vehicle showcase','EV News']);
 secondary.children.forEach(b=>b.onclick());
 assert.deepEqual(calls,['explore','showcase','news']);
 assert.match(source,/if\(name==="showcase"\)\{await renderShowcase\(frame\);return;\}/);
});
