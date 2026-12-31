import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {addedStations} from "../src/extra-stations.mjs";
import { routeBetween } from "./route.js";
import { CONNECTORS, makeTripPlan, validDetourRange } from "../public/trip-planner.mjs";

const snapshot=JSON.parse(gunzipSync(await readFile(new URL("../data/bee-stations.json.gz",import.meta.url))).toString("utf8"));
function numeric(q,k){if(typeof q[k]!=="string"&&typeof q[k]!=="number")return NaN;if(String(q[k]).trim()==="")return NaN;return Number(q[k]);}
function india(p){return p.lat>=6&&p.lat<=38&&p.lon>=67&&p.lon<=98;}
export function validateTripQuery(q) {
  const origin={lat:numeric(q,"aLat"),lon:numeric(q,"aLon")},destination={lat:numeric(q,"bLat"),lon:numeric(q,"bLon")};
  const currentRange=numeric(q,"currentRange"),chargedRange=numeric(q,"chargedRange"),connector=String(q.connector??"");
  if(!india(origin)||!india(destination)||origin.lat===destination.lat&&origin.lon===destination.lon)throw Error("Select two different locations within India.");
  if(!Number.isFinite(currentRange)||!Number.isFinite(chargedRange)||currentRange<5||chargedRange<5||currentRange>1000||chargedRange>1000)throw Error("Enter estimated driving ranges between 5 and 1,000 km.");
  if(!CONNECTORS.includes(connector))throw Error("Select your vehicle's connector type.");
  const detourRangeKm=q.detourRangeKm===undefined?undefined:numeric(q,"detourRangeKm");
  if(detourRangeKm!==undefined&&!validDetourRange(detourRangeKm))throw Error("Choose a detour range between 1 and 20 km.");
  return {origin,destination,currentRange,chargedRange,connector,...(detourRangeKm===undefined?{}:{detourRangeKm})};
}
export async function planTrip(query,{router=routeBetween,stations=[...snapshot.stations,...addedStations]}={}) {
  const params=validateTripQuery(query);
  const route=await router(params.origin,params.destination);
  if(route.distanceKm>3500)throw Error("Choose a shorter trip (up to 3,500 km).");
  return makeTripPlan(route,stations,params);
}
export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  if(req.method&&req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  try{validateTripQuery(req.query??{});}catch(e){return res.status(400).json({error:e.message});}
  try{return res.status(200).json(await planTrip(req.query));}
  catch(e){console.warn("Trip route unavailable:",e.message);return res.status(503).json({error:"Trip route unavailable. Please check your destination and try again."});}
}
