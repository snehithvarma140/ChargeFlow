/* Start the single center tile of the initial, actually displayed viewport.
   Permission prompts are left to the existing map UI. Nothing is stored. */
(()=>{
 const fallback={lat:Number(document.currentScript?.dataset.lat),lon:Number(document.currentScript?.dataset.lon)};
 const valid=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
 const centerTile=(lat,lon,zoom)=>{
  const n=2**zoom,rad=Math.max(-85.0511287798,Math.min(85.0511287798,lat))*Math.PI/180;
  const x=Math.floor((((lon+180)%360+360)%360)/360*n);
  const y=Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(rad))/Math.PI)/2*n)));
  return "https://tile.openstreetmap.org/"+zoom+"/"+x+"/"+y+".png";
 };
 window.chargeflowInitialPosition=new Promise(resolve=>{
  let settled=false,timer;
  const finish=fix=>{
   if(settled)return;settled=true;clearTimeout(timer);
   const coords=fix?.coords;
   if(!coords||!valid(coords.latitude,coords.longitude)||!Number.isFinite(coords.accuracy))fix=null;
   const lat=fix?fix.coords.latitude:fallback.lat,lon=fix?fix.coords.longitude:fallback.lon,zoom=fix?14:13;
   // No speculative city/zoom prefetch. The app consumes this exact starting decision.
   if(valid(lat,lon)){
    const link=document.createElement("link");
    link.id="cf-initial-tile";link.rel="preload";link.as="image";link.fetchPriority="high";
    link.href=centerTile(lat,lon,zoom);document.head.append(link);
   }
   resolve(fix);
  };
  const geo=navigator.geolocation,permissions=navigator.permissions;
  if(!geo||!permissions?.query){finish(null);return;}
  timer=setTimeout(()=>finish(null),100);
  try{
   permissions.query({name:"geolocation"}).then(permission=>{
    if(settled)return;clearTimeout(timer);
    if(permission.state!=="granted"){finish(null);return;}
    timer=setTimeout(()=>finish(null),250);
    try{geo.getCurrentPosition(finish,()=>finish(null),{enableHighAccuracy:true,maximumAge:0,timeout:250});}catch{finish(null);}
   }).catch(()=>finish(null));
  }catch{finish(null);}
 });
})();
