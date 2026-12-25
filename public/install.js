let pendingInstall=null;
const button=document.getElementById("install-app");
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();pendingInstall=event;if(button&&!window.matchMedia("(display-mode: standalone)").matches)button.hidden=false;});
button?.addEventListener("click",async()=>{if(!pendingInstall)return;const p=pendingInstall;pendingInstall=null;button.hidden=true;try{await p.prompt();await p.userChoice;}catch(err){console.warn("Install prompt unavailable",err);}});
window.addEventListener("appinstalled",()=>{pendingInstall=null;if(button)button.hidden=true;});
if("serviceWorker" in navigator&&window.isSecureContext){window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(err=>console.warn("Offline shell unavailable",err)));}
