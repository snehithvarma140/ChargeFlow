// Legacy live PWA documents can outlive a deployment. Vercel's file-system-first
// rewrite reaches this endpoint only if that old versioned public asset is gone.
// Redirect to the stable *public* module URL so its relative imports resolve
// together. Never redirect to admin assets, private APIs, or a third party.
import {isRecoverableAsset} from "../public/module-loader.mjs";
export default function handler(req,res){
 res.setHeader("Cache-Control","private, no-store, max-age=0");
 res.setHeader("Vercel-CDN-Cache-Control","no-store");
 if(req.method!=="GET"&&req.method!=="HEAD"){res.setHeader("Allow","GET, HEAD");return res.status(405).json({error:"GET or HEAD only"});}
 const asset=req.query?.asset;
 if(!isRecoverableAsset(asset))return res.status(404).json({error:"Module unavailable"});
 res.setHeader("Location","/"+asset);
 res.statusCode=307;return res.end();
}
