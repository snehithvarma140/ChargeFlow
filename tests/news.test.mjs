import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {EV_NEWS,NEWS_CHECKED,NEWS_CATEGORIES,filterNews,renderNews,renderNewsPreview} from "../public/news.mjs";
import {MARKET_PHOTOS} from "../public/marketplace-photos.mjs";
import {isRecoverableAsset} from "../public/module-loader.mjs";
class El{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value="";}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 all(p){return [...(p(this)?[this]:[]),...this.children.flatMap(n=>n.all?.(p)||[])];}
 one(p){return this.all(p)[0];}
}
test("news is dated and attributed, with real local reference photos and direct original sources",()=>{
 assert.ok(EV_NEWS.length>=20);assert.equal(new Set(EV_NEWS.map(a=>a.id)).size,EV_NEWS.length);
 for(const a of EV_NEWS){assert.match(a.date,/^2026-\d\d-\d\d$/);assert.ok(a.date<=NEWS_CHECKED);assert.ok(a.publisher&&a.summary&&a.caption);assert.match(a.url,/^https:\/\//);assert.ok(NEWS_CATEGORIES.includes(a.category));assert.ok(existsSync(new URL("../public/assets/marketplace/"+MARKET_PHOTOS[a.photo].file,import.meta.url)));}
 assert.ok(filterNews("Andhra Pradesh").length>=4);assert.ok(filterNews("Charging","Vijayawada").some(a=>a.id==="bolt"));assert.ok(filterNews("Batteries").every(a=>a.category==="Batteries"));assert.deepEqual(filterNews("All","definitely not a real matching query"),[]);
 const sorted=filterNews();assert.ok(sorted.every((a,i)=>!i||sorted[i-1].date>=a.date));
});
test("feature preview opens EV News; feed filters and preserves source attribution",()=>{
 const doc=globalThis.document;globalThis.document={createElement:t=>new El(t)};
 try{
  const preview=new El("main"),actions=[];renderNewsPreview(preview,{showFeature:x=>actions.push(x)});
  preview.one(n=>n.textContent==="Explore EV News →").onclick();assert.deepEqual(actions,["news"]);
  const page=new El("main");renderNews(page);
  const cards=()=>page.all(n=>n.className==="ev-news-card");
  assert.equal(cards().length,EV_NEWS.length);assert.equal(page.all(n=>n.textContent==="Read original news ↗").length,EV_NEWS.length);
  page.one(n=>n.dataset.category==="Andhra Pradesh").onclick();assert.equal(cards().length,filterNews("Andhra Pradesh").length);
  page.one(n=>n.dataset.category==="All").onclick();
  const search=page.one(n=>n.attrs["aria-label"]==="Search EV news");search.value="Vijayawada";search.oninput();assert.equal(cards().length,filterNews("All","Vijayawada").length);
  for(const link of page.all(n=>n.textContent==="Read original news ↗"))assert.equal(link.rel,"noopener noreferrer");
 }finally{globalThis.document=doc;}
});
test("news is an owner-only lazy module placed after the interactive vehicle showcase",()=>{
 const app=readFileSync(new URL("../public/app.js",import.meta.url),"utf8");assert.ok(app.indexOf('const newsPreview=e("section")')>app.indexOf('module.renderVehicleVisual(visual,profile,{mode:"features"})'));assert.match(app,/else if\(name==="news"\)/);assert.equal(isRecoverableAsset("news.mjs"),true);assert.match(app,/if\(!featureNames\[name\]\|\|operatorActive\)return/);
});
