export const EVENT_TYPES = new Set(['open','install','station_search','route','demo_booking']);
export const MODES = new Set(['browser','app']);
const uuid=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
export function validateEvent(body) {
 if (!body || typeof body!=='object' || Array.isArray(body)) return null;
 if (!EVENT_TYPES.has(body.event_type)||!MODES.has(body.mode)||!uuid.test(body.event_id)||!uuid.test(body.visitor_id)) return null;
 return {event_id:body.event_id,visitor_id:body.visitor_id,event_type:body.event_type,mode:body.mode};
}
export function config() {
 const {CF_SUPABASE_URL:url,CF_SUPABASE_KEY:key,CF_ADMIN_EMAIL:email,CF_ORIGIN:origin}=process.env;
 return url&&key&&email&&origin?{url,key,email:email.toLowerCase(),origin}:null;
}
export function allowedOrigin(req,cfg) { return req.headers.origin===cfg.origin; }
export function bodyOf(req) {
 if(Number(req.headers['content-length']||0)>4096)return null;
 try {const b=typeof req.body==='string'?JSON.parse(req.body):req.body;return b&&JSON.stringify(b).length<=4096?b:null;}catch{return null;}
}
export function noStore(res){res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');}
export async function upstream(cfg,path,{method='GET',body,token,prefer}={}) {
 return fetch(cfg.url+path,{method,headers:{apikey:cfg.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(prefer?{Prefer:prefer}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
}
export function adminCookie(req) {
 const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-cf-admin='));
 const val=token?.slice('__Host-cf-admin='.length);
 return val&&/^[A-Za-z0-9_.-]{20,5000}$/.test(val)?val:null;
}
export function cookie(token='',maxAge=0) {return '__Host-cf-admin='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+maxAge;}
export function verifiedOwner(u,cfg) { return !!u?.email_confirmed_at&&typeof u.email==='string'&&u.email.toLowerCase()===cfg.email; }
