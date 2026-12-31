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
 assert.equal(view.scrollTop,0);history.back();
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
