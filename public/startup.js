/* Start the single center tile of the initial, actually displayed viewport.
   Wait for a first GPS fix or explicit denial before displaying a city reference. Nothing is stored. */
(()=>{
 const fallback={lat:Number(document.currentScript?.dataset.lat),lon:Number(document.currentScript?.dataset.lon)};
 const valid=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
 const centerTile=(lat,lon,zoom)=>{
  const n=2**zoom,rad=Math.max(-85.0511287798,Math.min(85.0511287798,lat))*Math.PI/180;
  const x=Math.floor((((lon+180)%360+360)%360)/360*n);
  const y=Math.max(0,Math.min(n-1,Math.floor((1-Math.asinh(Math.tan(rad))/Math.PI)/2*n)));
  return "https://tile.openstreetmap.org/"+zoom+"/"+x+"/"+y+".png";
 };
 const start=()=>window.chargeflowInitialPosition=new Promise(resolve=>{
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
  if(!geo){finish(null);return;}
  // Request a recent browser-provided fix first; app.js then starts precise tracking.
 const getFix=()=>{if(settled)return;try{geo.getCurrentPosition(finish,()=>finish(null),{enableHighAccuracy:false,maximumAge:10000,timeout:8000});}catch{finish(null);}};
  timer=setTimeout(()=>finish(null),10000);
  if(permissions?.query){
   permissions.query({name:"geolocation"}).then(permission=>{
    if(settled)return;
    if(permission.state==="denied")finish(null);else getFix();
   }).catch(getFix);
  }else getFix();
 });
 window.chargeflowStartPosition=start;
 let defer=false;
 try{if(typeof localStorage!=="undefined")defer=!JSON.parse(localStorage.getItem("cf-onboarding-v2")||"null")?.completed;}catch{defer=true;}
 if(!defer)start();
})();
