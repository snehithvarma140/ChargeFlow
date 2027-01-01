// Match the selected Indian-market model, not just the vehicle category.
// No connector is inferred from brand name, battery size, or power rating.
export const VEHICLE_PLUG_KEY="cf-vehicle-plugs-v1";
export const PLUG_LABELS=Object.freeze({
 "ccs2":"CCS2 (DC)","type 2":"Type 2 (AC)","leccs":"LECCS (light EV)","ola hypercharger":"Ola Hypercharger",
 "bharat dc001":"Bharat DC001","bharat ac001":"Bharat AC001","chademo":"CHAdeMO","gb/t dc":"GB/T DC",
 "type 6":"Type 6 (light EV DC)","type 1":"Type 1 (AC)","ccs1":"CCS1 (DC)","nacs":"NACS",
 "15a socket":"15A/16A rated socket + own charger","5a socket":"5A/6A rated socket + own charger","pantograph":"Pantograph (bus depot)"
});
const key=v=>String(v??"").trim().toLowerCase();
const compact=v=>key(v).replace(/[^a-z0-9]/g,"");
const lookup=new Map();
function add(type,brand,models,plugs,source,note="",optional=[]){
 for(const model of models)lookup.set([type,key(brand),key(model)].join("|"),Object.freeze({plugs,source,note,optional}));
}
const AC_DC=["ccs2","type 2"];
add("car","MG",["ZS EV","ZS EV 2022"],AC_DC,"https://www.mgmotor.co.in/vehicles/mgzsev-electric-car-in-india.html");
add("car","MG",["Comet EV"],["type 2"],"https://www.mgmotor.co.in/vehicles/comet-ev-electric-car-in-india/specifications","AC only; no CCS2 DC fast charging.");
add("car","MG",["Windsor EV","Windsor EV Pro"],AC_DC,"https://www.mgmotor.co.in/vehicles/windsor-ev-electric-car-in-india/specifications");
add("car","Tata",["Nexon EV","Nexon EV 2023 MR","Nexon EV 2023 LR"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/products/nexon/year-2024/ev/promoting-vc/brochure/nexon-ev-mr-and-lr-brochure.pdf");
add("car","Tata",["Nexon EV45"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/products/nexon/year-2023/ev/promoting-vc/brochure/nexon-ev-45-brochure.pdf");
add("car","Tata",["Tiago EV","Tiago EV LR"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/products/tiago/year-2025/ev/promoting-vc/brochure/tigao-ev-brochure.pdf");
add("car","Tata",["Tigor Ziptron EV"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/pdf/owners-manual/tigor-ev-owner-manual.pdf");
add("car","Tata",["Punch EV MR","Punch EV LR"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/products/punch/year-2023/ev/promoting-vc/brochure/punch-ev-brochure.pdf");
add("car","Tata",["Curvv EV","Curvv EV LR"],AC_DC,"https://ev.tatamotors.com/content/dam/tml/ev/products/curvv/year-2024/ev/promoting-vc/brochure/curvv-ev-brochure.pdf");
add("car","Tata",["Xpres-T EV"],["type 2"],"https://xprest.tatamotors.com/electric/specification","DC plug differs by Xpres-T variant; verify the actual model before adding DC.",["ccs2","bharat dc001"]);
add("car","Hyundai",["Creta EV","Creta EV LR"],AC_DC,"https://www.hyundai.com/in/en/find-a-car/creta-electric/specification");
add("car","Hyundai",["Kona Electric"],AC_DC,"https://www.hyundai.com/content/dam/hyundai/in/en/data/brochure/konabrochure.pdf");
add("car","Mahindra",["XUV400 EC","XUV400 EL"],AC_DC,"https://mvault-cloudfront.mahindra.com/2025/08/26/Owners-Manuals/XUV400/xuv400-owners-manual.html");
add("car","Mahindra",["BE 6","BE 6 LR"],AC_DC,"https://www.mahindraelectricsuv.com/on/demandware.static/-/Library-Sites-eSUVSharedLibrary/default/dw72b6cf72/OwnerManual/BE_6_HTML/BE6_OM.html");
add("car","Mahindra",["XEV 9e","XEV 9e LR"],AC_DC,"https://www.mahindraelectricsuv.com/on/demandware.static/-/Library-Sites-eSUVSharedLibrary/default/dwb3fe0209/OwnerManual/XEV_9e_HTML/XEV9e-OM.html");
add("car","BYD",["Seal"],AC_DC,"https://bydautoindia.com/bydseal");
add("car","Kia",["Carens Clavis EV","Carens Clavis EV LR"],AC_DC,"https://www.kia.com/content/dam/kia2/in/en/our-vehicles/kia-carens-clavis-ev/showroom/KiaCarensClavisEV2026Mobile.pdf");
add("bike","Ather",["450X","450S","Rizta"],["leccs","5a socket"],"https://www.atherenergy.com/blog/ather-grid-fast-charging-electric-scooters-india","For sockets, bring the manufacturer-approved portable charger. Ather Grid LECCS protocol is a network reference, not site verification.");
add("bike","Ola Electric",["S1 Pro"],["ola hypercharger"],"https://www.olaelectric.com/support/vehicle-charging?group=Hypercharger","Confirm your generation and MoveOS support before using Ola Hypercharger.");
add("bike","Ola Electric",["S1 X"],[],"https://cdn.olaelectric.com/brochure/s1-x.pdf","Hypercharging depends on S1 X generation and variant. Confirm OEM support.",["ola hypercharger"]);
add("bike","Ultraviolette",["F77 MACH 2"],[],"https://www.ultraviolette.com/docs/specs/F77-Mach-2-Specsheet","Type 2 AC requires the optional manufacturer-approved UVLYNC interface. Select it only if you have it.",["type 2"]);
add("auto","Mahindra",["Treo","Treo Plus"],["15a socket"],"https://mahindralastmilemobility.com/assets/pdf/treo-yaari-passenger.pdf","Requires the vehicle's approved off-board charger and a suitable rated socket; not a direct DC plug.");
add("bus","Tata",["Starbus EV"],["ccs2"],"https://busesandvans.tatamotors.com/product/starbus-9-12-ev","Reference for listed current Starbus variants; confirm bus access, voltage, power and depot restrictions.");
add("bus","EKA",["EKA 9"],["ccs2"],"https://ekamobility.com/wp-content/uploads/2023/10/Eka-9-2.pdf","Confirm bus access, voltage and power at the operator.");
export function vehiclePlugKey(profile){return JSON.stringify([key(profile?.type),key(profile?.brand),key(profile?.model)]);}
export function vehiclePlugProfile(profile,preferences={}){
 const ref=lookup.get([key(profile?.type),key(profile?.brand),key(profile?.model)].join("|"));
 const chosen=preferences?.[vehiclePlugKey(profile)];
 const manual=typeof chosen==="string"&&Object.hasOwn(PLUG_LABELS,chosen)&&(!ref||ref.optional.includes(chosen))?chosen:"";
 const plugs=[...new Set([...(ref?.plugs||[]),...(manual?[manual]:[])])];
 return {plugs,source:ref?.source||null,note:ref?.note||"",manual,canConfirm:!ref||ref.optional.length>0,choices:ref?ref.optional:Object.keys(PLUG_LABELS),basis:ref?(manual?"OEM reference + owner-confirmed option":"OEM reference"):(manual?"Owner-confirmed plug":"Not confirmed")};
}
export function storeVehiclePlug(preferences,profile,plug){
 const ref=vehiclePlugProfile(profile,{});
 if(plug&&!ref.choices.includes(plug))throw Error("Choose a plug documented for your exact vehicle.");
 return {...(preferences&&typeof preferences==="object"&&!Array.isArray(preferences)?preferences:{}),[vehiclePlugKey(profile)]:plug||""};
}
// Deliberately reject ambiguous directory strings (unspecified CCS, LEV DC,
// Bharat AC or domestic). Only clear standard names can be matched.
export function stationPlugCode(station,connector){
 const n=compact(connector?.type??connector),op=compact(station?.operator);
 const aliases={ccs2:"ccs2",ccstype2:"ccs2",combination2:"ccs2",combo2:"ccs2",type2:"type 2",mennekes:"type 2",iec621962:"type 2",leccs:"leccs",lightelectriccombinedchargingsystem:"leccs",olahypercharger:"ola hypercharger",bharatdc001:"bharat dc001",bevcdc001:"bharat dc001",bharatac001:"bharat ac001",chademo:"chademo",gbtdc:"gb/t dc",type6:"type 6",type1:"type 1",j1772:"type 1",ccs1:"ccs1",ccstype1:"ccs1",nacs:"nacs",socket15a:"15a socket",socket16a:"15a socket","15asocket":"15a socket","16asocket":"15a socket","15a":"15a socket","16a":"15a socket","5asocket":"5a socket","6asocket":"5a socket",socket5a:"5a socket",socket6a:"5a socket","5a":"5a socket","6a":"5a socket",pantograph:"pantograph"};
 if(n==="levdc"&&(op==="ather"||op==="atherenergy"))return "leccs";
 if(n==="levdc"&&(op==="ola"||op==="olaelectric"))return "ola hypercharger";
 return Object.hasOwn(aliases,n)?aliases[n]:null;
}
export function matchingStationConnectors(station,spec,requested=""){
 return (Array.isArray(station?.connectors)?station.connectors:[]).filter(c=>{const plug=stationPlugCode(station,c);return plug&&spec?.plugs?.includes(plug)&&(!requested||plug===requested);});
}
export const matchesVehicleStation=(station,spec,requested="")=>matchingStationConnectors(station,spec,requested).length>0;
export function examplePower(plug,index=0){
 const values=({"ccs2":[30,60,120],"type 2":[7.4,11,22],"leccs":[1.5,3.3],"ola hypercharger":[3],"15a socket":[2.5],"5a socket":[0.9],"bharat dc001":[15],"bharat ac001":[3.3],"chademo":[50],"gb/t dc":[30],"ccs1":[30],"type 1":[7.4],"type 6":[3.3],"nacs":[30],"pantograph":[120]})[plug]||[3];
 return values[index%values.length];
}
