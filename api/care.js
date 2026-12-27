import {getCommunityCare} from "../src/care.mjs";
export default async function handler(req,res){
 if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
 const {lat,lon}=req.query;
 if(lat==null||lon==null||typeof lat!=="string"||typeof lon!=="string"||!lat.trim()||!lon.trim())return res.status(400).json({error:"Location required"});
 try{
  const data=await getCommunityCare(Number(lat),Number(lon));
  res.setHeader("Cache-Control",data.available?"public, s-maxage=900, stale-while-revalidate=60":"no-store");
  return res.status(200).json(data);
 }catch{return res.status(400).json({error:"Invalid location"});}
}
