import http from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {getStations} from "./src/stations.mjs";
import stationActivity from "./api/station-activity.js";
import operatorDirectory from "./api/operator-directory.js";
import recoverModule from "./api/recover-module.js";
import {routeBetween} from "./api/route.js";
import area from "./api/area.js";
import trip from "./api/trip.js";
import care from "./api/care.js";
import telemetry from "./api/telemetry.js";
import adminAuth from "./api/admin-auth.js";
import adminStats from "./api/admin-stats.js";
import assist from "./api/assist.js";
const analyticRoutes={"/api/station-activity":stationActivity,"/api/operator-directory":operatorDirectory,"/api/recover-module":recoverModule,"/api/area":area,"/api/trip":trip,"/api/care":care,"/api/telemetry":telemetry,"/api/admin-auth":adminAuth,"/api/admin-stats":adminStats,"/api/assist":assist};
const root=resolve("public");
const contentTypes={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".webp":"image/webp"};
function json(res,code,data){res.writeHead(code,{"Content-Type":"application/json; charset=utf-8"});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,"http://localhost");
 if(analyticRoutes[url.pathname]){
  req.query=Object.fromEntries(url.searchParams);
  if(req.method==="POST"){
   let raw="";
   for await(const chunk of req){raw+=chunk;if(raw.length>4096)return json(res,413,{error:"Request too large"});}
   req.body=raw;
  }
  res.status=code=>{res.statusCode=code;return res;};
  res.json=data=>json(res,res.statusCode,data);
  return await analyticRoutes[url.pathname](req,res);
 }

 if(url.pathname==="/api/stations"){const q=url.searchParams;if(!q.has("lat")||!q.has("lon"))return json(res,400,{error:"Location required"});return json(res,200,await getStations(Number(q.get("lat")),Number(q.get("lon")),Number(q.get("radius")||15000)));}
 if(url.pathname==="/api/route"){const q=url.searchParams;return json(res,200,await routeBetween({lat:Number(q.get("aLat")),lon:Number(q.get("aLon"))},{lat:Number(q.get("bLat")),lon:Number(q.get("bLon"))}));}
 const path=resolve(root,"."+ (url.pathname==="/" ? "/index.html":url.pathname));
 if(!path.startsWith(root+"/"))return json(res,403,{error:"Forbidden"});
 const data=await readFile(path);res.writeHead(200,{"Content-Type":contentTypes[extname(path)]||"application/octet-stream"});res.end(data);
 }catch(e){json(res,e.code==="ENOENT"?404:503,{error:e.code==="ENOENT"?"Not found":e.message});}
});server.listen(Number(process.env.PORT)||3000,"0.0.0.0",()=>console.log("EVFlow ready"));
