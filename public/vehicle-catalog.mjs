// Prototype vehicle selection catalog. Model names are selectable, not a promise of
// official availability, connector compatibility, live telemetry or dealership inventory.
export const MODEL_CATALOG={
 car:{
 MG:['ZS EV','ZS EV 2022','Comet EV','Windsor EV','Windsor EV Pro','M9','Cyberster'],
 Tata:['Nexon EV','Xpres-T EV','Tigor Ziptron EV','Nexon EV Max','Tiago EV','Tiago EV LR','Nexon EV 2023 MR','Nexon EV 2023 LR','Tigor EV (GBT)','Nexon EV45','Punch EV MR','Punch EV LR','Curvv EV','Curvv EV LR','Harrier EV','Harrier EV Max','Tigor EV','Tigor EV LR','Punch EV 2026','Punch EV 2026 LR','Sierra EV','Sierra EV LR','Ace EV'],
 Hyundai:['Kona Electric','IONIQ 5','Creta EV','Creta EV LR'],
 Mahindra:['e2oPlus','e-Verito','XUV400 EC','XUV400 EL','BE 6','BE 6 LR','XEV 9e','XEV 9e LR'],
 BYD:['E6','Atto 3','Seal','eMax 7 Premium','eMax 7 Superior','Sealion 7 RWD','Sealion 7 AWD'],
 Kia:['EV6','EV9','Carens Clavis EV','Carens Clavis EV LR'],
 BMW:['i4','iX xDrive40','iX xDrive50','iX1 xDrive30','i5 M60 xDrive','i7 eDrive 50 M Sport','iX1 LWB','i7 xDrive60 M Sport'],
 'Mercedes-Benz':['EQB','EQE','AMG EQS','EQA','EQS SUV','EQS SUV Maybach','G 580 EV','CLA 250 Plus Electric'],
 Audi:['e-tron','Q8 e-tron','e-tron GT'],Volvo:['XC40 Recharge','C40','EX30','EX30 ER'],Tesla:['Model 3','Model Y'],
 'Maruti Suzuki':['e Vitara'],VinFast:['VF 6','VF 7'],Jaguar:['I-PACE']
 },
 bike:{Ather:['450X','450S','Rizta'],'Ola Electric':['S1 Pro','S1 X','Roadster'],TVS:['iQube','iQube ST'],'Bajaj Chetak':['Chetak 3001','Chetak 3501'],'Hero VIDA':['V2','V1'],Ampere:['Nexus','Magnus'],Bgauss:['RUV350','C12i'],River:['Indie'],Ultraviolette:['F77 MACH 2'],Revolt:['RV400','RV1'],Oben:['Rorr','Rorr EZ'],Honda:['Activa e:','QC1'],Okinawa:['PraisePro','iPraise+'],'Simple Energy':['One','Dot One']},
 auto:{Mahindra:['Treo','Treo Plus','Zor Grand'],'Montra Electric':['Super Auto'],Piaggio:['Ape E-City','Ape E-Xtra'],Bajaj:['RE E-TEC 9.0'],'Euler Motors':['HiLoad EV'],Altigreen:['neEV'],'Kinetic Green':['Safar Smart','Safar Jumbo'],'YC Electric':['Yatri Super']},
 bus:{Tata:['Starbus EV'],Olectra:['K9','CX2'],JBM:['Ecolife'], 'Switch Mobility':['EiV 12','EiV 22'],'Ashok Leyland':['Electric bus (model pending)'],EKA:['EKA 9','EKA 12'],BYD:['K9'], 'PMI Electro Mobility':['Electric bus (model pending)']},
 truck:{Tata:['Ace EV'],Mahindra:['Zor Grand']}
};
export function brandsFor(type){return Object.keys(MODEL_CATALOG[type]||{});}
export function modelsFor(type,brand){return (MODEL_CATALOG[type]?.[brand]||[]).slice();}
const imgBase='/assets/evflow-catalog/';
export function catalogImage(type,brand,model){
 if(type==='bike')return imgBase+(/Roadster|F77|Rorr|RV/.test(model)?'motorcycle':'scooter')+'.webp';
 if(type==='auto')return imgBase+'auto.webp';if(type==='bus')return imgBase+'bus.webp';
 if(brand==='MG'){if(/ZS EV 2022/.test(model))return imgBase+'mg-zs-2022.webp';if(/Comet/.test(model))return imgBase+'mg-comet.webp';if(/Windsor/.test(model))return imgBase+'mg-windsor.webp';if(/M9/.test(model))return imgBase+'mg-m9.webp';if(/Cyberster/.test(model))return imgBase+'mg-cyberster.webp';return imgBase+'mg-zs.webp';}

 if(brand==='Tata'){if(/Ace/.test(model))return imgBase+'tata-ace.webp';if(/Tiago/.test(model))return imgBase+'tata-tiago.webp';if(/Tigor|Xpres/.test(model))return imgBase+'tata-tigor.webp';if(/Curvv/.test(model))return imgBase+'tata-curvv.webp';if(/Punch/.test(model))return imgBase+'tata-punch.webp';if(/Harrier|Sierra/.test(model))return imgBase+'tata-harrier.webp';return imgBase+'tata-nexon.webp';}
 if(brand==='Hyundai')return imgBase+(/Kona/.test(model)?'hyundai-kona':/IONIQ/.test(model)?'hyundai-ioniq':'hyundai-creta')+'.webp';
 if(brand==='BMW')return imgBase+(/iX/.test(model)?'bmw-suv':'bmw-sedan')+'.webp';
 if(brand==='Mercedes-Benz')return imgBase+(/SUV|EQA|EQB|EQE|G 580/.test(model)?'mercedes-suv':'mercedes-sedan')+'.webp';
 if(brand==='Audi')return imgBase+'audi-etron.webp';if(brand==='Volvo')return imgBase+'volvo-xc40.webp';if(brand==='Tesla')return imgBase+'tesla-y.webp';
 if(brand==='Kia')return imgBase+'kia-ev6.webp';if(brand==='BYD')return imgBase+'byd-seal.webp';if(brand==='Mahindra')return imgBase+(/XUV400/.test(model)?'mahindra-xuv400':/XEV/.test(model)?'mahindra-xev':'mahindra-be6')+'.webp';
 return imgBase+'hero-car.webp';
}
