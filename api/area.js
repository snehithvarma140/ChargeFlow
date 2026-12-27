import {readFile} from "node:fs/promises";
import {gunzipSync} from "node:zlib";
import {distanceKm} from "../public/ev.mjs";
const data=JSON.parse(gunzipSync(await readFile(new URL("../data/places.json.gz",import.meta.url))).toString("utf8"));
export function nearestArea(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error("Invalid location");
 let best=null,distance=Infinity;const origin={lat,lon};
 for(const [name,lat,lon,pop] of data.places){
  if(Math.abs(lat-origin.lat)>.4||Math.abs(lon-origin.lon)>.4)continue;
  const d=distanceKm(origin,{lat,lon});if(d<distance){distance=d;best={name,distanceKm:Math.round(d*10)/10};}
 }
 return {area:distance<=25?best:null,source:"GeoNames • CC BY 4.0",sourceUrl:"https://www.geonames.org/export/"};
}
export default function handler(req,res){
 try{if(req.query.lat==null||req.query.lon==null)throw Error("Location required");res.setHeader("Cache-Control","private, no-store");return res.status(200).json(nearestArea(Number(req.query.lat),Number(req.query.lon)));}
 catch{return res.status(400).json({error:"Location unavailable"});}
}
