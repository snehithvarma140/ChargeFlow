// OpenStreetMap contributor tags describe mapped shops, not verified EV capability.
const cache=new Map(), TTL=15*60*1000;
export function normalizeRepair(el){
 const t=el.tags??{},lat=Number(el.lat??el.center?.lat),lon=Number(el.lon??el.center?.lon);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||!el.id||!["node","way","relation"].includes(el.type))return null;
 const types=new Set(),jobs=[];
 if(t.shop==="car_repair"||t["service:vehicle:repair"]==="yes"){types.add("car");jobs.push("General car repairs; ask which basic mechanical jobs they accept");}
 if(t.shop==="motorcycle_repair"||t["service:motorcycle:repair"]==="yes"){types.add("bike");jobs.push("Motorcycle/scooter repair; ask which basic jobs they accept");}
 if(t.shop==="tyres"||t["service:vehicle:tyres"]==="yes"){types.add("car");jobs.push("Tyre service; confirm vehicle and tyre size");}
 if(t["service:vehicle:truck_repair"]==="yes"||t["service:truck:repair"]==="yes"){types.add("truck");jobs.push("Commercial vehicle repair; confirm EV compatibility");}
 if(t["service:vehicle:bus_repair"]==="yes"){types.add("bus");jobs.push("Bus repair; confirm EV compatibility");}
 if(t["service:vehicle:rickshaw_repair"]==="yes"){types.add("auto");jobs.push("Auto repair; confirm EV compatibility");}
 // A named or branded repair facility is still not an official OEM EV service centre without verification.
 if(!types.size)return null;
 const phone=t["contact:phone"]||t.phone||"";
 return {id:"osm-care-"+el.type+"-"+el.id,name:t.name||t.operator||"Mapped "+(t.shop==="tyres"?"tyre service":"repair shop"),
  lat,lon,address:[t["addr:housenumber"],t["addr:street"],t["addr:city"]].filter(Boolean).join(", "),
  kind:"repair",vehicleTypes:[...types],brand:"",source:"OpenStreetMap community listing",
  sourceUrl:"https://www.openstreetmap.org/"+el.type+"/"+el.id,hoursNote:typeof t.opening_hours==="string"?t.opening_hours.slice(0,160):null,phone:typeof phone==="string"?phone.slice(0,60):"",jobs};
}
export async function getCommunityCare(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error("Invalid location.");
 // Rounded area only, not precise GPS. The browser applies the exact 25 km range.
 const a=lat.toFixed(2),b=lon.toFixed(2),key=a+","+b;
 let cached=cache.get(key);if(cached&&Date.now()-cached.time<TTL)return {...cached.data,cached:true};
 const range="(around:26000,"+a+","+b+")",query='[out:json][timeout:10];(nwr["shop"~"^(car_repair|motorcycle_repair|tyres)$"]'+range+';nwr["service:vehicle:repair"="yes"]'+range+';nwr["service:motorcycle:repair"="yes"]'+range+';nwr["service:vehicle:truck_repair"="yes"]'+range+';nwr["service:vehicle:bus_repair"="yes"]'+range+';nwr["service:vehicle:rickshaw_repair"="yes"]'+range+');out center tags 250;';
 const endpoint="https://overpass-api.de/api/interpreter";
 try{
  const resp=await fetch(endpoint+"?"+new URLSearchParams({data:query}),{headers:{"User-Agent":"ChargeFlow-StudentPrototype/0.1 (https://github.com/snehithvarma140/ChargeFlow)"},signal:AbortSignal.timeout(12000)});
  if(!resp.ok)throw Error("Source unavailable");
  const p=await resp.json();if(!Array.isArray(p.elements)||p.remark)throw Error("Incomplete response");
  const data={places:p.elements.map(normalizeRepair).filter(Boolean),source:"OpenStreetMap contributors",fetchedAt:new Date().toISOString(),available:true};
  if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{data,time:Date.now()});return data;
 }catch{
  if(cached)return {...cached.data,stale:true};
  return {places:[],available:false,source:"OpenStreetMap contributors"};
 }
}
