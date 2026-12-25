import {getStations} from "../src/stations.mjs";
export default async function handler(req,res) {
  try {
    const {lat,lon,radius}=req.query;
    if(lat==null||lon==null) return res.status(400).json({error:"Location required"});
    const data=await getStations(Number(lat),Number(lon),radius==null?15000:Number(radius));
    res.setHeader("Cache-Control","s-maxage=600, stale-while-revalidate=60");
    return res.status(200).json(data);
  }catch(err){return res.status(503).json({error:err.message});}
}
