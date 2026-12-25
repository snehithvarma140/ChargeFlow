export async function routeBetween(a,b) {
  if(![a.lat,a.lon,b.lat,b.lon].every(Number.isFinite)||Math.abs(a.lat)>90||Math.abs(b.lat)>90||Math.abs(a.lon)>180||Math.abs(b.lon)>180) throw Error("Invalid coordinates");
  const url=`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson&steps=false&alternatives=false`;
  const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error("Routing service unavailable");
  const j=await r.json();
  if(j.code!=="Ok"||!j.routes?.length)throw Error("No driving route found");
  const x=j.routes[0];
  return {distanceKm:x.distance/1000,durationMinutes:x.duration/60,geometry:x.geometry,source:"OSRM / OpenStreetMap", traffic:"No live traffic data"};
}
export default async function handler(req,res){
  try{const q=req.query; const data=await routeBetween({lat:Number(q.aLat),lon:Number(q.aLon)},{lat:Number(q.bLat),lon:Number(q.bLon)});return res.status(200).json(data);}
  catch(e){return res.status(503).json({error:e.message});}
}
