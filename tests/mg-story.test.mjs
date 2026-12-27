import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getMGStoryCards} from "../public/mg-story.mjs";
test("editorial story retains three EVFlow sections and adds three MG references",()=>{
 const cards=getMGStoryCards();
 assert.equal(cards.length,6);
 assert.deepEqual(cards.slice(0,3).map(c=>c.route),["trip","bookings","assistance"]);
 assert.equal(new Set(cards.map(c=>c.id)).size,6);
 for(const card of cards.slice(3)){
  assert.match(card.kind,/MG ZS EV/);
  assert.ok(card.links.length>=2);
  for(const [href] of card.links)assert.match(href,/^https:\/\/(www|dealers)\.mgmotor\.co\.in\//);
 }
});
test("story images are all local optimized WebP, with no exact-vehicle photo claim",()=>{
 for(const card of getMGStoryCards()){
  assert.match(card.image,/\.webp$/);
  assert.match(card.alt,/Conceptual|Illustrative/);
  const data=readFileSync(new URL("../public/assets/evflow-story/"+card.image,import.meta.url));
  assert.equal(data.toString("ascii",0,4),"RIFF");
  assert.equal(data.toString("ascii",8,12),"WEBP");
  assert.ok(data.length<100_000);
 }
});
test("MG technical and driver assistance details are qualified",()=>{
 const cards=getMGStoryCards();
 assert.equal(cards.at(-1).stats[0][0],"50.3 kWh");
 assert.match(cards.at(-1).facts.at(-1)[1],/Essence/);
 assert.match(cards.at(-1).note,/not a live health assessment/);
 assert.match(cards[3].note,/no live connection/);
});
