let pendingInstall=null;
const button=document.getElementById("install-app");
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();pendingInstall=event;if(button&&!window.matchMedia("(display-mode: standalone)").matches)button.hidden=false;});
button?.addEventListener("click",async()=>{if(!pendingInstall)return;const p=pendingInstall;pendingInstall=null;button.hidden=true;try{await p.prompt();await p.userChoice;}catch(err){console.warn("Install prompt unavailable",err);}});
window.addEventListener("appinstalled",()=>{pendingInstall=null;if(button)button.hidden=true;});
if("serviceWorker" in navigator&&window.isSecureContext){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(err=>console.warn("Offline shell unavailable",err)));}

// Installed PWAs can keep the same document alive through several deployments.
// Offer a safe refresh on resume rather than forcing a reload during a form.
(()=>{
 const script=document.querySelector('script[type="module"][src*="/assets/cf-"]');
 const version=script?.getAttribute("src")?.match(/\/assets\/cf-([a-f0-9]{16})\//)?.[1];
 if(!version)return;
 let lastCheck=0,pending=false;
 async function checkUpdate(){
  if(document.hidden||pending||Date.now()-lastCheck<30000)return;
  lastCheck=Date.now();pending=true;
  try{
   const response=await fetch("/build-version.json",{cache:"no-store",signal:AbortSignal.timeout(4000)});
   if(!response.ok)return;const info=await response.json();
   if(!/^[a-f0-9]{16}$/.test(info.version||"")||info.version===version||document.getElementById("cf-update-available"))return;
   const notice=document.createElement("button");notice.id="cf-update-available";notice.type="button";notice.textContent="↻ Update EVFlow";notice.setAttribute("aria-label","Update EVFlow to the latest version; saved data stays on this device");
   notice.onclick=()=>window.location.reload();document.body.append(notice);
  }catch{}finally{pending=false;}
 }
 window.addEventListener("focus",checkUpdate);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkUpdate();});
 window.addEventListener("pageshow",checkUpdate);
})();
