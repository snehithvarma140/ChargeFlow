import {getStationActivity,validStationId} from "../src/station-activity.mjs";
export default async function handler(req,res){
 res.setHeader("Cache-Control","private, no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"GET required"});}
 const batch=req.query?.stationIds;
 if(batch!==undefined){
  if(typeof batch!=="string"||req.query?.stationId!==undefined)return res.status(400).json({error:"Provide station IDs only"});
  const ids=[...new Set(batch.split(","))];
  if(!ids.length||ids.length>25||!ids.every(validStationId))return res.status(400).json({error:"Provide up to 25 station IDs"});
  return res.status(200).json({stations:await Promise.all(ids.map(id=>getStationActivity(id)))});
 }
 const id=req.query?.stationId;
 if(!validStationId(id))return res.status(400).json({error:"Station ID required"});
 return res.status(200).json(await getStationActivity(id));
}
