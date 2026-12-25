export const SLOT_MS=30*60*1000;
export function nextSlots(now,bookings,connector,occupiedUntil=0,count=8){
 if(!Number.isFinite(now)||!connector||!Number.isInteger(count)||count<1||count>48)throw Error("Invalid slot request");
 const start=Math.ceil(Math.max(now,occupiedUntil)/SLOT_MS)*SLOT_MS;
 return Array.from({length:count},(_,i)=>{const from=start+i*SLOT_MS,to=from+SLOT_MS;return {from,to,connector,free:!bookings.some(b=>b.connector===connector&&b.from<to&&b.to>from)};});
}
export function reserveSlot(bookings,slot,now,occupiedUntil=0){
 if(!slot||!slot.connector||!Number.isFinite(slot.from)||!Number.isFinite(slot.to)||slot.from<Math.max(now,occupiedUntil)||slot.from%SLOT_MS!==0||slot.to-slot.from!==SLOT_MS)throw Error("Choose a future 30-minute slot.");
 if(bookings.some(b=>b.connector===slot.connector&&b.from<slot.to&&b.to>slot.from))throw Error("That slot is already reserved. Choose another.");
 return {...slot,id:globalThis.crypto.randomUUID(),createdAt:now,demo:true};
}
