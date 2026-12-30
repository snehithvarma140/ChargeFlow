import {operatorDirectory} from "../src/stations.mjs";
export default function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"GET only"});}
 res.setHeader("Cache-Control","public, max-age=900, s-maxage=3600");
 return res.status(200).json(operatorDirectory());
}
