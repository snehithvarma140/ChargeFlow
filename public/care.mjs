import {distanceKm} from "./ev.mjs";

export const VEHICLES = {
 car:{label:"Car / SUV",brands:["MG","Tata","Mahindra","Hyundai","BYD","Kia","BMW","Mercedes-Benz","Tesla","Audi","Volvo","Jaguar","Maruti Suzuki","VinFast"]},
 bike:{label:"Bike / scooter",brands:["Ather","Ola Electric","TVS","Bajaj Chetak","Hero VIDA","Ampere","Bgauss","River","Ultraviolette","Revolt","Oben","Honda","Okinawa","Simple Energy"]},
 auto:{label:"Auto / e-rickshaw",brands:["Mahindra","Montra Electric","Piaggio","Bajaj","Euler Motors","Altigreen","Kinetic Green","YC Electric"]},
 bus:{label:"Bus",brands:["Tata","Olectra","JBM","Switch Mobility","Ashok Leyland","EKA","BYD","PMI Electro Mobility"]},
 truck:{label:"Truck / commercial EV",brands:["Tata","Mahindra","Ashok Leyland","Eicher","Montra Electric","Euler Motors","Switch Mobility","EKA","Omega Seiki"]}
};
export function brandKey(value){return String(value??"").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");}
export function validProfile(value){
 return !!value&&Object.hasOwn(VEHICLES,value.type)&&typeof value.brand==="string"&&value.brand.trim().length>0&&value.brand.length<=60;
}
export function careMatches(place,profile){
 if(!validProfile(profile)||!Array.isArray(place.vehicleTypes)||!place.vehicleTypes.includes(profile.type))return false;
 return place.kind==="repair" || (place.kind==="service"&&brandKey(place.brand)===brandKey(profile.brand));
}
export function nearbyCare(places,origin,profile,radiusKm=25){
 return places.filter(p=>careMatches(p,profile)&&Number.isFinite(p.lat)&&Number.isFinite(p.lon))
 .map(p=>({...p,distanceKm:distanceKm(origin,p)})).filter(p=>p.distanceKm<=radiusKm)
 .sort((a,b)=>a.distanceKm-b.distanceKm);
}
export function mergeCare(snapshot,community){
 const list=[...snapshot];
 for(const place of community){
  if(!list.some(p=>p.id===place.id||(
   p.kind===place.kind&&brandKey(p.name)===brandKey(place.name)&&distanceKm(p,place)<.15
  )))list.push(place);
 }
 return list;
}
export const WRENCH_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a5.1 5.1 0 0 0-6.6 6.5l-5.1 5.1a2 2 0 0 0 2.8 2.8l5.1-5.1a5.1 5.1 0 0 0 6.6-6.5l-3.3 3.3-2.8-2.8z"/></svg>';
