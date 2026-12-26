import {config,allowedOrigin,bodyOf,noStore,upstream,adminCookie,cookie,verifiedOwner} from '../src/analytics.mjs';
export default async function handler(req,res){
 noStore(res);
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const cfg=config();if(!cfg)return res.status(503).json({error:'Admin temporarily unavailable'});
 if(!allowedOrigin(req,cfg))return res.status(403).json({error:'Forbidden'});
 const b=bodyOf(req);if(!b)return res.status(400).json({error:'Invalid request'});
 try{
  if(b.action==='logout'){
   const t=adminCookie(req);
   res.setHeader('Set-Cookie',cookie());
   if(t)try{await upstream(cfg,'/auth/v1/logout',{method:'POST',token:t});}catch{}
   return res.status(200).json({ok:true});
  }
  if(!['login','signup'].includes(b.action)||typeof b.email!=='string'||b.email.trim().toLowerCase()!==cfg.email||typeof b.password!=='string'||b.password.length<12||b.password.length>256)
    return res.status(401).json({error:'Use the authorized admin email and a password of at least 12 characters.'});
  const body={email:cfg.email,password:b.password};
  if(b.action==='signup'){
   const r=await upstream(cfg,'/auth/v1/signup?redirect_to='+encodeURIComponent(cfg.origin+'/admin.html'),{method:'POST',body});
   if(!r.ok)return res.status(400).json({error:'Could not create admin account. If you already registered, sign in or verify your inbox.'});
   return res.status(200).json({ok:true,verification:true});
  }
  const r=await upstream(cfg,'/auth/v1/token?grant_type=password',{method:'POST',body});
  if(!r.ok)return res.status(401).json({error:'Incorrect credentials or email not verified.'});
  const data=await r.json();
  if(!verifiedOwner(data.user,cfg)||!data.access_token)return res.status(403).json({error:'Admin email must be verified.'});
  res.setHeader('Set-Cookie',cookie(data.access_token,Math.min(3600,Math.max(1,Number(data.expires_in)||3600))));
  return res.status(200).json({ok:true});
 }catch{return res.status(503).json({error:'Sign-in temporarily unavailable'});}
}
