import {config,noStore,upstream,adminCookie,verifiedOwner,cookie} from '../src/analytics.mjs';
export default async function handler(req,res){
 noStore(res);
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 const cfg=config();if(!cfg)return res.status(503).json({error:'Analytics temporarily unavailable'});
 const token=adminCookie(req);if(!token)return res.status(401).json({error:'Sign in required'});
 try{
  const userRes=await upstream(cfg,'/auth/v1/user',{token});
  if(!userRes.ok||!verifiedOwner(await userRes.json(),cfg)){res.setHeader('Set-Cookie',cookie());return res.status(401).json({error:'Sign in required'});}
  const days=String(req.query?.days)==='7'?7:30;
  const r=await upstream(cfg,'/rest/v1/rpc/cf_usage_summary',{method:'POST',token,body:{p_days:days}});
  if(!r.ok)return res.status(503).json({error:'Could not load statistics'});
  return res.status(200).json(await r.json());
 }catch{return res.status(503).json({error:'Could not load statistics'});}
}
