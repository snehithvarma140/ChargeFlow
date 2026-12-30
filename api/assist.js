import {AI_SYSTEM_PROMPT,aiCategory,classificationPrompt,scrubIssue} from '../public/assist-ai.mjs';

const FREE_MODEL='gemini-3.5-flash-lite';
const COLORS=new Set(['unknown','red','amber','other']);
const quota={minuteStart:0,minuteCount:0,dayStart:0,dayCount:0};
function available(env){return env.EVFLOW_AI_FREE_TIER_CONFIRMED==='true'&&!!env.EVFLOW_GEMINI_API_KEY;}
function sameOrigin(req){
 const origin=req.headers?.origin,host=req.headers?.host;
 if(!origin||!host||req.headers?.['sec-fetch-site']==='cross-site')return false;
 try{return new URL(origin).host===host&&['https:','http:'].includes(new URL(origin).protocol);}catch{return false;}
}
export function validateAssistRequest(body){
 if(!body||typeof body!=='object'||Array.isArray(body))return null;
 if(Object.keys(body).some(key=>!['issue','color','consent'].includes(key)))return null;
 if(body.consent!==true||typeof body.issue!=='string'||!COLORS.has(body.color)||body.issue.length>500)return null;
 const issue=scrubIssue(body.issue);
 return issue.length>=3?{issue,color:body.color}:null;
}
function takeQuota(now){
 if(now-quota.minuteStart>=60_000){quota.minuteStart=now;quota.minuteCount=0;}
 if(now-quota.dayStart>=86_400_000){quota.dayStart=now;quota.dayCount=0;}
 if(quota.minuteCount>=8||quota.dayCount>=80)return false;
 quota.minuteCount++;quota.dayCount++;return true;
}
export function createAssistHandler({env=process.env,fetcher=globalThis.fetch,now=Date.now}={}){
 return async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method==='GET')return res.status(200).json({onlineAvailable:available(env)});
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  if(!sameOrigin(req))return res.status(403).json({error:'Forbidden'});
  if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))return res.status(415).json({error:'JSON required'});
  if(!available(env))return res.status(503).json({error:'Online AI is not configured. Local guidance remains available.'});
  let body;
  try{
   if(typeof req.body==='string'){if(req.body.length>4096)return res.status(413).json({error:'Request too large'});body=JSON.parse(req.body);}
   else{body=req.body;if(JSON.stringify(body).length>4096)return res.status(413).json({error:'Request too large'});}
  }catch{return res.status(400).json({error:'Invalid request'});}
  const data=validateAssistRequest(body);
  if(!data)return res.status(400).json({error:'A reviewed issue and consent are required'});
  if(!takeQuota(now()))return res.status(429).json({error:'AI is at capacity. Use local guidance.'});
  try{
   const reply=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+FREE_MODEL+':generateContent',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.EVFLOW_GEMINI_API_KEY},
    signal:AbortSignal.timeout(10000),body:JSON.stringify({
     systemInstruction:{parts:[{text:AI_SYSTEM_PROMPT}]},
     contents:[{role:'user',parts:[{text:classificationPrompt(data.issue,data.color)}]}],
     generationConfig:{temperature:0,maxOutputTokens:128,thinkingConfig:{thinkingLevel:'MINIMAL'}}
    })
   });
   if(!reply.ok)return res.status(reply.status===429?429:503).json({error:'Online AI temporarily unavailable. Use local guidance.'});
   const output=await reply.json(),candidate=output?.candidates?.[0];
   if(candidate?.finishReason!=='STOP')return res.status(503).json({error:'AI did not return guidance. Use the local result.'});
   const value=aiCategory(candidate.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join(''));
   if(!value)return res.status(503).json({error:'The AI classification was not usable. Use the local result.'});
   return res.status(200).json({category:value,provider:'Gemini 3.5 Flash-Lite'});
  }catch{return res.status(503).json({error:'Online AI temporarily unavailable. Use local guidance.'});}
 };
}
export default createAssistHandler();
