import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
test('first-load map dependencies use local verified Leaflet assets',()=>{
 const html=read('public/index.html');
 assert.doesNotMatch(html,/unpkg\.com/);
 for(const [name,sha] of [['leaflet.css','p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='],['leaflet.js','20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=']]){
  const p='public/vendor/leaflet-1.9.4/'+name;
  assert.equal(createHash('sha256').update(readFileSync(new URL(p,root))).digest('base64'),sha);
  assert.ok(html.includes('/vendor/leaflet-1.9.4/'+name));
  assert.ok(html.includes('sha256-'+sha));
 }
 assert.match(html,/rel="preconnect" href="https:\/\/tile\.openstreetmap\.org"/);
 for(const path of ['app.js','ev.mjs','booking.mjs'])assert.ok(html.includes('rel="modulepreload" href="/'+path+'"'));
});
test('immutable caching is confined to the pinned library version',()=>{
 const conf=JSON.parse(read('vercel.json'));
 const h=conf.headers.find(x=>x.source==='/vendor/leaflet-1.9.4/(.*)');
 assert.equal(h.headers.find(x=>x.key==='Cache-Control').value,'public, max-age=31536000, immutable');
 assert.equal(conf.headers.find(x=>x.source==='/admin.html').headers.find(x=>x.key==='Cache-Control').value,'no-store');
 assert.match(read('public/sw.js'),/Do not cache API responses/);
 assert.match(read('public/app.js'),/fadeAnimation:false/);
});

test('origin location is noninteractive and explicitly named; station controls have names',()=>{
 const js=read('public/app.js');
 assert.match(js,/interactive:false,keyboard:false,title:label/);
 assert.match(js,/markerEl\.setAttribute\("aria-label",label\)/);
 assert.match(js,/getElement\(\)\?\.setAttribute\("aria-label",s.name\)/);
});

test('production build fingerprints scripts, inlines first-paint CSS and keeps admin separate',async()=>{
 const {mkdtempSync,rmSync,existsSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {fileURLToPath}=await import('node:url');
 const {build}=await import('../scripts/build.mjs');
 const temp=mkdtempSync(join(tmpdir(),'cf-build-test-'));
 try{
  const result=build(fileURLToPath(new URL('public/',root)),temp);
  const page=readFileSync(join(temp,'index.html'),'utf8');
  assert.match(result.directory,/^assets\/cf-[0-9a-f]{16}$/);
  assert.match(page,/<style id="cf-first-paint-css">/);
  assert.doesNotMatch(page,/<link rel="stylesheet"/);
  assert.ok(page.indexOf('rel="modulepreload"')<page.indexOf('id="cf-first-paint-css"'));
  assert.ok(page.includes('/'+result.directory+'/app.js'));
  assert.doesNotMatch(page,/src="\/theme\.js"/);
  assert.doesNotMatch(page,/src="\/startup\.js"/);
  assert.match(page,/chargeflowInitialPosition/);
  assert.equal((page.match(/leaflet\.js"/g)||[]).length,1);
  for(const name of result.files)assert.ok(existsSync(join(temp,result.directory,name)));
  const css=readFileSync(join(temp,result.directory,'map.css'),'utf8');
  assert.match(css,/\/vendor\/leaflet-1\.9\.4\/images\/layers\.png/);
  assert.ok(page.includes(css));
  assert.match(readFileSync(join(temp,'admin.html'),'utf8'),/admin\.js/);
 }finally{rmSync(temp,{recursive:true,force:true})}
});

test('initial GPS startup waits for a fix or bounded fallback and one map initialization',()=>{
 const js=read('public/app.js');
 assert.match(js,/if\(initialMapStarted\)return/);
 assert.match(js,/if\(!initialMapStarted\)\{startInitialMap\(\);updateArea\(\);return;\}/);
 assert.match(js,/initialMapTimer=setTimeout\(startInitialMap,10000\)/);
 assert.match(js,/permission\.state==="granted"/);
});

test('GPS-first request uses a recent quick fix and then precise tracking without extra preload tiles',()=>{
 const startup=read('public/startup.js'),app=read('public/app.js');
 assert.match(startup,/enableHighAccuracy:false,maximumAge:10000,timeout:8000/);
 assert.match(startup,/setTimeout\(\(\)=>finish\(null\),10000\)/);
 assert.match(app,/reuseRecentFix\?10000:0,enableHighAccuracy:true/);
 assert.equal((startup.match(/link.href=centerTile/g)||[]).length,1);
});
test('feature reveal is slower and car menu hides extra commercial and ranking entry cards',()=>{
 const app=read('public/app.js'),css=read('public/flow.css'),menu=app.slice(app.indexOf('async function renderMenu'),app.indexOf('async function showFeature'));
 assert.match(css,/evflow-reveal 1\.65s/);
 assert.match(menu,/\["auto","bus","truck","bike"\]\.includes/);
 assert.doesNotMatch(menu,/featureBlock\("experience"/);
});
