import {test} from "node:test";
import assert from "node:assert/strict";
import {walletLedger,walletTopup,walletPayBooking,performWalletPayment,performOnlinePayment,swapProviders,swapQuote,demoSwapReservation,updateDemoSwap,WALLET_KEY} from "../public/booking-extras.mjs";
import {createSession,bookingState,demoPay,stopDemoSession} from "../public/flow-tools.mjs";
const now=Date.now()-120000;
const session=createSession({id:"charge-1",from:now,to:now+1800000,tariff:16,demo:true,stationName:"Sample charger"},12,1,now);
test("top-ups store demo credits; wallet payment debits only via the settled booking receipt",()=>{
 const credits=walletTopup([],[],500,now,"topup-1");
 assert.equal(walletLedger(credits,[session]).balance,500);
 const paid=walletPayBooking(session,credits,[session],now+60000);
 assert.equal(paid.receipt.method,"wallet");
 assert.equal(paid.receipt.total,192);
 assert.equal(bookingState(paid),"paid");
 const ledger=walletLedger(credits,[paid,paid]);
 assert.equal(ledger.balance,308);
 assert.equal(ledger.rows.length,2);
 assert.throws(()=>walletPayBooking(session,credits,[paid],now+60000),/not awaiting/);
 assert.equal(walletLedger(credits,[demoPay(session,now+60000)]).balance,500);
});
test("wallet validates credit amount, duplicate top-up, insufficient balance, and incomplete booking",()=>{
 assert.throws(()=>walletTopup([],[],0),/demo amount/);
 assert.throws(()=>walletTopup([],[],100.111),/demo amount/);
 assert.throws(()=>walletTopup([],[],5001),/demo amount/);
 const credits=walletTopup([],[],100,now,"once");
 assert.throws(()=>walletTopup(credits,[],100,now,"once"),/already/);
 assert.throws(()=>walletPayBooking(session,credits,[session],now+60000),/Insufficient/);
 assert.throws(()=>walletPayBooking(session,credits,[session],now+59000),/not awaiting/);
});
test("payment re-reads storage and stale repeat cannot overwrite paid receipts (including online)",()=>{
 const topups=walletTopup([],[],500,now,"topup-1");
 let bookings=[session];
 const ctx={read:(key,fallback)=>key===WALLET_KEY?topups:key==="cf-demo-bookings-v1"?bookings:fallback,getBookings:()=>[session],changeBooking:(_,next)=>{bookings=[next];return true;}};
 performWalletPayment(ctx,session);assert.equal(walletLedger(topups,bookings).balance,308);
 assert.throws(()=>performWalletPayment(ctx,session),/not awaiting/);
 assert.throws(()=>performOnlinePayment(ctx,session),/completes/);
});
test("sample swapping is network/vehicle specific and requires confirmed compatibility",()=>{
 const at=Date.now(),slot=at+300000,mg={type:"car",brand:"MG",model:"ZS EV"},auto={type:"auto",brand:"Montra Electric",model:"Super Auto"};
 assert.deepEqual(swapProviders(mg.type),[]);
 assert.throws(()=>demoSwapReservation([],mg,"sun-mobility",1,slot,true,at,"a"),/compatible/);
 assert.throws(()=>demoSwapReservation([],auto,"indofast",2,slot,false,at,"a"),/compatible/);
 assert.throws(()=>demoSwapReservation([],auto,"indofast",0,slot,true,at,"a"),/battery setup/);
 const swaps=demoSwapReservation([],auto,"indofast",2,slot,true,at,"a");
 assert.equal(swaps[0].amount,swapQuote("auto",2));assert.equal(swaps[0].demo,true);
 assert.throws(()=>demoSwapReservation(swaps,auto,"indofast",2,slot,true,at,"b"),/already exists/);
 const completed=updateDemoSwap(swaps,"a","completed",at+60000);
 assert.equal(completed[0].status,"completed");assert.throws(()=>updateDemoSwap(completed,"a","completed",at+60001),/no longer active/);
});


test("wallet charges only the frozen early-stop bill; stale payment cannot charge twice",()=>{
 const start=Date.now()-120000;
 const b=createSession({id:"partial",from:start,to:start+1800000,tariff:20,demo:true},12,1,start);
 const stopped=stopDemoSession(b,start+15000);
 const credits=walletTopup([],[],100,start,"partial-funds");
 const paid=walletPayBooking(b,credits,[stopped],Date.now());
 assert.equal(paid.receipt.total,60);
 assert.equal(paid.receipt.energyKwh,3);
 assert.equal(paid.receipt.stoppedEarly,true);
 assert.equal(walletLedger(credits,[paid]).balance,40);
 assert.throws(()=>walletPayBooking(b,credits,[paid],Date.now()),/not awaiting/);
});
