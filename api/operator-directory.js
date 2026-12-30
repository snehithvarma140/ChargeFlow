import {operatorDirectory} from "../src/stations.mjs";
export default function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"GET only"});}
 const company=req.query?.company;
 try{const data=operatorDirectory(company);res.setHeader("Cache-Control","private, no-store");return res.status(200).json(data);}
 catch{return res.status(400).json({error:"Enter a valid company name."});}
}
