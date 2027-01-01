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


test('feature hub displays Explore EVs as a peer with inline 3D and news; Profile retains its own 3D view',async()=>{
 const slice=source.slice(source.indexOf('function featureBlock('),source.indexOf('async function showFeature('));
 class N{constructor(tag,text,cls){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];}append(...x){this.children.push(...x);}setAttribute(){}}
 const calls=[],node=new N('section'),frame={node};let cleaned=0;
 const context=vm.createContext({e:(tag,text,cls)=>new N(tag,text,cls),profile:{type:'car'},showFeature:name=>calls.push(name),frame,loadClientModule:async name=>name==='vehicle-visual.mjs'?{renderVehicleVisual:(target,profile,options)=>{assert.equal(options.mode,'features');target.append(new N('div','3D showcase'));return ()=>cleaned++;},renderFeatureStory:target=>{target.append(new N('div','Feature story'));return ()=>cleaned++;}}:{renderNewsPreview:target=>target.append(new N('div','EV news'))}});
 // VM script cannot use import.meta; replace only the base URL in the isolated fixture.
 vm.runInContext(slice.replaceAll('import.meta.url','"https://example.test/app.js"'),context);
 await vm.runInContext('renderMenu(frame)',context);
 const primary=node.children.find(x=>x.className==='evflow-feature-grid'),labels=primary.children.map(x=>x.children[1].textContent);
 assert.deepEqual(labels,['Planning trip','Bookings','Facilities','EV Care','Explore EVs','Commercial Drivers']);
 primary.children[4].onclick();assert.deepEqual(calls,['explore']);
 const sections=node.children.filter(x=>x.tag==='section');assert.deepEqual(sections.map(x=>x.children[0].textContent),['3D showcase','EV news','Feature story']);
 frame.cleanup();assert.equal(cleaned,2);
 assert.match(readFileSync(new URL('../public/profile.mjs',import.meta.url),'utf8'),/cleanScene=renderVehicleVisual\(page,profile,\{mode:"profile"\}\)/);
});
