import {distanceKm} from "./ev.mjs";
// Publicly listed operators; no partnership, access, occupancy or prices asserted.
export const addedStations=[
 {id:"operator-voltran-rajanagaram",name:"Voltran Rajanagaram Charge Hub",operator:"Voltran",lat:17.0709403,lon:81.8917002,address:"Opp. Samalkota Road Junction, Rajanagaram, Andhra Pradesh",connectors:[{type:"CCS2"}],source:"Voltran operator site and public PlugShare listing (coordinates)",sourceUrl:"https://www.voltran.in/",facilitySource:"https://www.plugshare.com/location/565323",amenities:["Food / cafeteria","Restrooms","Parking","Wi-Fi"],phone:"+917800174001"},
 {id:"operator-chargex-raja-1",name:"ChargeX Rajahmundry Unit 1",operator:"ChargeX",lat:17.039631,lon:81.615838,address:"RS 231-2, NH16, beside HP petrol pump, Gowripatnam",connectors:[{type:"CCS2"}],source:"ChargeX official station page",sourceUrl:"https://chargexindia.com/stations/rajahmundry/",phone:"+919849842268"},
 {id:"operator-chargex-kakinada-1",name:"ChargeX Kakinada Unit 1",operator:"ChargeX",lat:16.982049,lon:82.246026,address:"70-14-8, Stadium Road, Siddartha Nagar, Kakinada",connectors:[{type:"CCS2",power:"60 kW"}],source:"ChargeX official station page",sourceUrl:"https://chargexindia.com/stations/kakinada/",phone:"+919849842268"},
 {id:"listed-renev-morampudi",name:"RenEV IndraRaju Sreenagar Morampudi",operator:"RenEV",lat:16.99907,lon:81.80368,address:"Door No 85-35-9, Rajahmundry",connectors:[{type:"CCS2",power:"60 kW"}],source:"VoltRoute public station listing",sourceUrl:"https://voltroute.in/charger/voltroute-renev-indraraju-sreenagar-morampudi-20028"},
 {id:"listed-renev-manjeera",name:"RenEV Manjeera Sarovar EV Charging Station",operator:"RenEV",lat:17.01981494,lon:81.78908907,address:"Hotel Manjeera Sarovar Premiere, Central Jail Road, Rajahmundry",connectors:[{type:"CCS2",power:"30 kW"},{type:"Type 2",power:"7.4 kW"}],source:"PlugShare public station listing",sourceUrl:"https://www.plugshare.com/location/2421931",phone:"+919989701735"},
 // BEE Tuni/Nagari pins failed coordinate verification. These are separately
 // named outlets from HPCL's official EV list, not guessed relocations.
 {id:"operator-hpcl-41044608",name:"HPCL Sri Krishna Agency · Tuni",operator:"HPCL",lat:17.35293,lon:82.53144,address:"Survey No. 202, 203, Main Road (Old GNT Road), Tuni Municipality, Kakinada, Andhra Pradesh 533401",connectors:[{type:"Unknown — confirm connector",power:"60 kW"}],source:"HPCL official EV Charging List · SAP 41044608",sourceUrl:"https://www.hindustanpetroleum.com/pages/ev-charging",deploymentStatus:"operator_listed_not_live_verified"},
 {id:"operator-hpcl-41043181",name:"HPCL Sri Padmanabha Fuels · Tuni",operator:"HPCL",lat:17.3232529,lon:82.48093096,address:"S. No. 274/1A, Thetagunta Village, Tuni Mandal, Kakinada, Andhra Pradesh 533406",connectors:[{type:"Unknown — confirm connector",power:"60 kW"}],source:"HPCL official EV Charging List · SAP 41043181",sourceUrl:"https://www.hindustanpetroleum.com/pages/ev-charging",deploymentStatus:"operator_listed_not_live_verified"},
 {id:"operator-hpcl-41008726",name:"HPCL Laya Fuel Filling Station · Nagari",operator:"HPCL",lat:13.38764952,lon:79.56814484,address:"Nagari, Chittoor, Andhra Pradesh 517422",connectors:[{type:"Unknown — confirm connector",power:"60 kW"}],source:"HPCL official EV Charging List · SAP 41008726",sourceUrl:"https://www.hindustanpetroleum.com/pages/ev-charging",deploymentStatus:"operator_listed_not_live_verified"}
].map(s=>({...s,status:"unknown",access:"listed public access — confirm before travel",updatedAt:s.operator==="HPCL"?"2026-12-30":"2026-12-27",independent:s.operator!=="HPCL"}));
export function mergeExtra(stations,origin,radiusKm){
 const result=[...stations];
 for(const s of addedStations){
  if(distanceKm(origin,s)>radiusKm)continue;
  const duplicate=result.find(p=>String(p.operator||"").toLowerCase()===s.operator.toLowerCase()&&distanceKm(p,s)<.2);
  if(!duplicate)result.push(s);
 }
 return result;
}
