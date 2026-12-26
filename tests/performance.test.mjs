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
