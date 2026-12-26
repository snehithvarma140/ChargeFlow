import {config,allowedOrigin,bodyOf,noStore,validateEvent,upstream} from '../src/analytics.mjs';
export default async function handler(req,res){
 noStore(res);
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const cfg=config();if(!cfg)return res.status(503).json({error:'Analytics unavailable'});
 if(!allowedOrigin(req,cfg))return res.status(403).json({error:'Forbidden'});
 const event=validateEvent(bodyOf(req));if(!event)return res.status(400).json({error:'Invalid event'});
 try{
  const r=await upstream(cfg,'/rest/v1/cf_usage_events',{method:'POST',body:event,prefer:'return=minimal'});
  if(r.ok||r.status===409)return res.status(200).json({ok:true});
  return res.status(503).json({error:'Analytics temporarily unavailable'});
 }catch{return res.status(503).json({error:'Analytics temporarily unavailable'});}
}
