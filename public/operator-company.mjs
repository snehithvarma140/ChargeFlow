// Company names are scope selectors in the demonstration, never proof of affiliation.
const compact=s=>String(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const ALIASES=new Map([
 ["atherenergy","ather"],["atherenergylimited","ather"],["atherenergyprivatelimited","ather"],
 ["tatapowercompanylimited","tatapower"],["tatapowercompany","tatapower"],["tatapowerezcharge","tatapower"],
 ["bharatpetroleum","bpcl"],["bharatpetroleumcorporation","bpcl"],["bharatpetroleumcorporationlimited","bpcl"],
 ["indianoil","iocl"],["indianoilcorporation","iocl"],["indianoilcorporationlimited","iocl"],
 ["hindustanpetroleum","hpcl"],["hindustanpetroleumcorporationlimited","hpcl"],["hindustanpetroleumcorporation","hpcl"],
 ["olaelectric","ola"],["olaelectricmobility","ola"],["jio bp","reliancebp"],["jiobp","reliancebp"],["ntpclimited","ntpc"],
 ["renevenergy","renev"],["chargexindia","chargex"]
]);
const BLOCKED=new Set(["all","allproviders","allcompanies","allandhrapradeshproviders","any","unknown","admin","prototype","constructor"]);
export function companyIdentity(value){
 if(typeof value!=="string")return null;
 const name=value.trim().replace(/\s+/g," ");
 if(name.length<2||name.length>80||/[<>\x00-\x1f\x7f]/.test(name))return null;
 const normalized=compact(name);
 if(normalized.length<2||BLOCKED.has(normalized))return null;
 const key=ALIASES.get(normalized)||normalized;
 return {name,key};
}
export function companyMatches(station,company){
 const wanted=typeof company==="string"?companyIdentity(company):company;
 return Boolean(wanted?.key&&companyIdentity(station?.operator)?.key===wanted.key);
}
