// Versioned UI modules keep their normal immutable cache. If the document
// survived a deployment and the old module disappeared, retry the current
// public module without touching any local user records.
export const RECOVERABLE_UI_ASSETS=Object.freeze([
 "ev.mjs","booking.mjs","station-activity.mjs","flow-score.mjs","station-filters.mjs","vehicle-plugs.mjs","care.mjs","appointments.mjs","flow-tools.mjs","journey.mjs",
 "facility-showcase.mjs","profile.mjs","vehicle-visual.mjs","vehicle-model.mjs","mg-story.mjs",
 "trip.mjs","trip-planner.mjs","assistance.mjs","assist-ai.mjs","ev-chat.mjs","onboarding.mjs",
 "vehicle-catalog.mjs","booking-extras.mjs","owner-care.mjs","explore.mjs","marketplace-photos.mjs","news.mjs",
 "charging-plan.mjs","commercial.mjs","operator.mjs","operator-company.mjs","operator-operations.mjs",
 "operator-energy-tools.mjs","owner-network.mjs","operator-business.mjs","operator-demand.mjs","operator-service.mjs","module-loader.mjs",
 "operator.css","operator-operations.css","operator-business.css","operator-demand.css","operator-service.css"
]);
export function isRecoverableAsset(file){return typeof file==="string"&&RECOVERABLE_UI_ASSETS.includes(file);}
export function isModuleNetworkFailure(error){
 return error?.name==="TypeError"&&/dynamically imported module|module script|load failed|networkerror|failed to fetch|importing a module/i.test(String(error.message||""));
}
export async function loadClientModule(file,{baseUrl=import.meta.url,importer=url=>import(url),now=Date.now}={}){
 if(!isRecoverableAsset(file)||!file.endsWith(".mjs"))throw Error("Unknown UI module");
 const original=new URL(file,baseUrl);
 try{return await importer(original.href);}
 catch(err){
  // Never hide ordinary module/runtime exceptions or try a different role.
  if(!isModuleNetworkFailure(err)||!/^\/assets\/cf-[a-f0-9]{16}\//.test(original.pathname))throw err;
  const fallback=new URL("/"+file,original);fallback.searchParams.set("evflow-refresh",String(now()));
  return importer(fallback.href);
 }
}
