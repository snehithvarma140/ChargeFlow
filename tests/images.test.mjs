import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root=new URL("../",import.meta.url);
const read=p=>readFileSync(new URL(p,root));
function webpSize(b){
 assert.equal(b.toString("ascii",0,4),"RIFF");
 assert.equal(b.toString("ascii",8,12),"WEBP");
 assert.equal(b.toString("ascii",12,16),"VP8L");assert.equal(b[20],0x2f);
 const n=b.readUInt32LE(21);return [(n&16383)+1,((n>>>14)&16383)+1];
}
test("WebP icon variants are lossless and sized for the actual display and PWA manifest",()=>{
 for(const n of [80,160,192,240,512])assert.deepEqual(webpSize(read("public/icons/v2/icon-"+n+".webp")),[n,n]);
 const m=JSON.parse(read("public/manifest.webmanifest"));
 for(const n of [192,512]){
  assert.ok(m.icons.some(x=>x.type==="image/webp"&&x.sizes===n+"x"+n&&x.src==="/icons/v2/icon-"+n+".webp"));
  const png=read("public/icons/v2/icon-"+n+".png");
  assert.equal(png.toString("ascii",1,4),"PNG");assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
  assert.ok(m.icons.some(x=>x.type==="image/png"&&x.sizes===n+"x"+n));
 }
 assert.equal(m.id,"/");assert.equal(m.display,"standalone");
});
test("offline image uses responsive WebP with compatible fallback and no large startup icons",()=>{
 const html=read("public/offline.html").toString();
 assert.match(html,/type="image\/webp" srcset="\/icons\/v2\/icon-80.webp 1x, \/icons\/v2\/icon-160.webp 2x, \/icons\/v2\/icon-240.webp 3x"/);
 assert.match(html,/src="\/icons\/v2\/icon-192.png" width="80" height="80"/);
 const sw=read("public/sw.js").toString();assert.match(sw,/chargeflow-offline-v33/);
 assert.doesNotMatch(sw.match(/const OFFLINE_ICONS=[^;]+/)[0],/512|192.webp/);
 assert.match(sw,/Do not cache API responses/);
 const config=JSON.parse(read("vercel.json"));assert.equal(config.headers.find(x=>x.source==="/icons/v2/(.*)").headers[0].value,"public, max-age=31536000, immutable");
});
