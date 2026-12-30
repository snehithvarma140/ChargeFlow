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
test('welcome is viewport-contained and vehicle selection uses dropdowns',()=>{
 const html=readFileSync(new URL('../public/onboarding.mjs',import.meta.url),'utf8'),css=readFileSync(new URL('../public/onboarding.css',import.meta.url),'utf8');
 assert.match(html,/box.dataset.stage=stage/);
 assert.match(html,/onboard-primary onboard-start/);
 assert.match(html,/typeSelect.setAttribute\('aria-label','Vehicle type'\)/);
 assert.match(html,/modelSelect.setAttribute\('aria-label','Vehicle model'\)/);
 assert.match(css,/data-stage=welcome\]\{overflow:hidden\}/);
 assert.match(css,/height:100dvh/);
});
