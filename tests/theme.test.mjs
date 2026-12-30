import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
test("fixed light map palette with no theme control",()=>{
 const root={dataset:{}},meta={setAttribute(k,v){this[k]=v;}};
 vm.runInNewContext(readFileSync(new URL("../public/theme.js",import.meta.url),"utf8"),{document:{documentElement:root,querySelector:()=>meta}});
 assert.equal(root.dataset.theme,"light"); assert.equal(meta.content,"#f0f8f2");
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 assert.doesNotMatch(html,/id="theme-toggle"/);assert.match(html,/id="profile-open"[^>]*profile-toggle/);
});
