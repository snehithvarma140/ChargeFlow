import test from "node:test";import assert from "node:assert/strict";
import {nextSlots,reserveSlot,SLOT_MS} from "../public/booking.mjs";
test("bookings do not overlap one test port",()=>{const now=Date.UTC(2026,11,25,10,0);const slot=nextSlots(now,[],"port1")[0];const b=reserveSlot([],slot,now);assert.equal(b.demo,true);assert.throws(()=>reserveSlot([b],slot,now));assert.equal(nextSlots(now,[b],"port1")[0].free,false);assert.equal(nextSlots(now,[b],"port2")[0].free,true);});
test("busy port offers slots only after occupied interval",()=>{const t=Date.UTC(2026,11,25,10,0),occupied=t+10*60000;assert.equal(nextSlots(t,[],"port1",occupied)[0].from,t+SLOT_MS);assert.throws(()=>reserveSlot([],{connector:"port1",from:t,to:t+SLOT_MS},t,occupied));});
