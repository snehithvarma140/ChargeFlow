import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("map requests retain the website origin referer; admin remains private",()=>{
 const {headers}=JSON.parse(readFileSync(new URL("../vercel.json",import.meta.url),"utf8"));
 assert.equal(headers.find(x=>x.source==="/").headers.find(h=>h.key==="Referrer-Policy").value,"strict-origin-when-cross-origin");
 assert.equal(headers.find(x=>x.source==="/admin.html").headers.find(h=>h.key==="Referrer-Policy").value,"no-referrer");
});
