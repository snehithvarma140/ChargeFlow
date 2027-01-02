import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const files=['app.js','module-loader.mjs','ev.mjs','booking.mjs','station-activity.mjs','flow-score.mjs','station-filters.mjs','vehicle-plugs.mjs','care.mjs','appointments.mjs','install.js','analytics.js','flow-tools.mjs','journey.mjs','facility-showcase.mjs','profile.mjs','vehicle-visual.mjs','vehicle-model.mjs','mg-story.mjs','trip.mjs','trip-planner.mjs','assistance.mjs','assist-ai.mjs','ev-chat.mjs','onboarding.mjs','vehicle-catalog.mjs','booking-extras.mjs','owner-care.mjs','explore.mjs','marketplace-photos.mjs','news.mjs','charging-plan.mjs','commercial.mjs','operator.mjs','operator-company.mjs','operator-operations.mjs','operator-energy-tools.mjs','owner-network.mjs','operator-business.mjs','operator-demand.mjs','operator-service.mjs','operator.css','operator-operations.css','operator-business.css','operator-demand.css','operator-service.css'];
export function build(source=join(root,'public'),output=join(root,'dist')){
 const read=(path)=>readFileSync(join(source,path),'utf8');
 const startup=read('startup.js'),theme=read('theme.js'),leafletCSS=read('vendor/leaflet-1.9.4/leaflet.css'),style=['style.css','flow.css','profile.css','trip.css','assistance.css','facility-showcase.css','mg-story.css','onboarding.css','booking-extras.css','owner-care.css','explore.css','news.css','owner-profile-extra.css'].map(read).join('\n');
 // Keep Leaflet's CSS images on their original versioned URLs. No map-tile proxy or prefetch.
 const css=leafletCSS.replace(/url\((['"]?)images\//g,'url($1/vendor/leaflet-1.9.4/images/')+'\n'+style;
 const assets=Object.fromEntries(files.map(name=>[name,read(name)]));assets['map.css']=css;
 const hash=createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,16);
 const directory='assets/cf-'+hash;
 cpSync(source,output,{recursive:true});
 mkdirSync(join(output,directory),{recursive:true});
 for(const [name,value] of Object.entries(assets))writeFileSync(join(output,directory,name),value);
 let html=read('index.html')
  .replace(/<script src="\/startup\.js"([^>]*)><\/script>/,(_,attrs)=>'<script'+attrs+'>'+startup.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace('<script src="/theme.js"></script>','<script>'+theme.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link rel="stylesheet" href="\/vendor\/leaflet-1\.9\.4\/leaflet\.css"[^>]*>\s*/,'')
  .replace('<link rel="stylesheet" href="/style.css">',()=>'<style id="cf-first-paint-css">'+css.replace(/<\/style/gi,'<\\/style')+'</style>');
 html=html.replace(/<link rel="stylesheet" href="\/(flow|profile|trip|assistance|facility-showcase|mg-story|onboarding|booking-extras|owner-care|explore|news|owner-profile-extra)\.css">\s*/g,'');
 for(const name of files)html=html.replaceAll('"/'+name+'"','"/'+directory+'/'+name+'"');
 writeFileSync(join(output,'index.html'),html);
 writeFileSync(join(output,'build-version.json'),JSON.stringify({version:hash}));
 return {directory,files:Object.keys(assets)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log('ChargeFlow build:',build());
