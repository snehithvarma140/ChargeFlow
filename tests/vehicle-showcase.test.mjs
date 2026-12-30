import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=p=>readFileSync(new URL('../'+p,import.meta.url));
test('imported 3D vehicle assets reconstruct valid attributed glTF and stay off map startup',()=>{
 for(const [name,count] of [['tesla',6],['chassis',2]]){
  const data=Buffer.concat(Array.from({length:count},(_,i)=>r('public/models/v1/'+name+'-'+i+'.bin')));
  assert.equal(data.toString('ascii',0,4),'glTF');assert.equal(data.readUInt32LE(8),data.length);
  const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  assert.match(String(gltf.asset.extras.license),/CC.BY.4.0/i);
  assert.ok(gltf.meshes.length>=1);
 }
 const html=r('public/index.html').toString(),startup=r('public/startup.js').toString();
 assert.doesNotMatch(html+startup,/models\/v1\/|vendor\/evflow-3d/);
 const js=r('public/vehicle-visual.mjs').toString();
 assert.match(js,/IntersectionObserver/);assert.match(js,/import\("\/vendor\/evflow-3d\/v2\/viewer\.mjs"\)/);
});
test('demo payment appears only after completion, with no real payment API',()=>{
 const js=r('public/journey.mjs').toString();
 assert.match(js,/state==="reserved"[\s\S]*Continue demo charging/);
 assert.match(js,/state==="completed"[\s\S]*Demo payment[\s\S]*performOnlinePayment\(ctx,b\)/);
});
test('map resume does not force recenter or discard current view',()=>{
 const js=r('public/app.js').toString();
 assert.match(js,/visibilitychange[\s\S]*requestLocation\(\{reuseRecentFix:true,preserveFollow:true\}\)/);
 assert.match(js,/if\(!preserveFollow\)following=true/);
});
test('vehicle animation contains no credits UI; required attribution is accessible through Privacy',()=>{
 const js=r('public/vehicle-visual.mjs').toString(),html=r('public/index.html').toString(),credits=r('public/credits.html').toString();
 assert.doesNotMatch(js,/evf-model-credits|3D model credits|sketchfab\.com|vinish\.dev/);
 assert.match(html,/id="analytics-consent"[\s\S]*href="\/credits\.html"/);
 assert.match(credits,/Ameer Studio/); assert.match(credits,/Vinish/); assert.match(credits,/creativecommons\.org\/licenses\/by\/4\.0/);
});

test('car scroll track pins the visual and reveals health only after shell exit',()=>{
 const visual=r('public/vehicle-visual.mjs').toString(),style=r('public/profile.css').toString(),viewer=r('scripts/vehicle-viewer-entry.mjs').toString();
 assert.match(visual,/evf-vehicle-scroll/);assert.match(visual,/scene.offsetHeight\+travel/);assert.match(style,/evf-vehicle-scroll>\.evf-vehicle-scene\{position:sticky/);
 assert.match(viewer,/p<=\.001\)angle/);assert.match(viewer,/groups.body.visible=shellExit<\.999/);assert.match(viewer,/annotation.hidden=p<\.87/);assert.match(viewer,/localToWorld\(a.clone/);
});
