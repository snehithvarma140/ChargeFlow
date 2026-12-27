import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bookingState,createSession,demoPay} from "../public/flow-tools.mjs";
test("demo checkout advances only after the simulation ends and receipt matches sample bill",()=>{
 const now=Date.now(),b={id:"test-booking",from:now,to:now+1800000,tariff:18,demo:true};
 const session=createSession(b,12,1,now);
 assert.equal(bookingState(session,now+59_000),"charging");
 assert.throws(()=>demoPay(session,now+59_999),/completes/);
 assert.equal(bookingState(session,now+60_000),"completed");
 const paid=demoPay(session,now+60_000);
 assert.equal(bookingState(paid,now+60_000),"paid");
 assert.equal(paid.receipt.total,216);
 assert.equal(paid.receipt.energyKwh,12);
 assert.equal(paid.receipt.demo,true);
});
test("checkout shows the four demo stages, timer, sample invoice and receipt without redundant trip link",()=>{
 const js=readFileSync(new URL("../public/journey.mjs",import.meta.url),"utf8");
 const booking=js.slice(js.indexOf("export function renderBookings"),js.indexOf("export function renderFacilities"));
 assert.match(js,/Slot confirmed","Charging","Payment","Receipt"/);
 assert.match(booking,/evflow-live-countdown/);
 assert.match(booking,/evflow-charge-percent/);
 assert.match(booking,/Demo payment receipt/);
 assert.match(booking,/No actual money moves/);
 assert.doesNotMatch(booking,/action\("Plan a trip"/);
});
