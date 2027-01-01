/* EVFlow owner marketplace. This is deliberately a device-local prototype.
   No public listing, booking, seller notification or financial transaction occurs. */
export const MARKET_KEY="cf-marketplace-v1";
const CITIES=["Rajahmundry","Kakinada","Visakhapatnam","Vijayawada","Other area"];
const TYPES=[["car","Car / SUV"],["bike","Bike / scooter"],["auto","Auto / e-rickshaw"],["bus","Bus"]];
import {MARKET_PHOTOS,EV_PARTS_REFERENCES} from "./marketplace-photos.mjs";
const sample=Object.freeze([
 {id:"new-zs",kind:"new",type:"car",photo:"mg-zs",title:"MG ZS EV",city:"Rajahmundry",price:1800000,features:["Electric SUV","Dealer inquiry","Ask about battery warranty"]},
 {id:"new-comet",kind:"new",type:"car",photo:"mg-comet",title:"MG Comet EV",city:"Kakinada",price:750000,features:["Compact city EV","Dealer inquiry","Check charging options"]},
 {id:"new-nexon",kind:"new",type:"car",photo:"tata-nexon",title:"Tata Nexon EV",city:"Visakhapatnam",price:1450000,features:["Electric compact SUV","Confirm battery variant","Ask about charging warranty"]},
 {id:"new-punch",kind:"new",type:"car",photo:"tata-punch",title:"Tata Punch EV",city:"Vijayawada",price:1100000,features:["Compact electric SUV","Ask about model variants","Check daily range needs"]},
 {id:"new-tiago",kind:"new",type:"car",photo:"tata-tiago",title:"Tata Tiago EV",city:"Rajahmundry",price:850000,features:["Electric hatchback","City commuting","Verify battery capacity"]},
 {id:"new-curvv",kind:"new",type:"car",photo:"tata-curvv",title:"Tata Curvv EV",city:"Kakinada",price:1800000,features:["Electric coupe SUV","Compare variants","Confirm charging capability"]},
 {id:"new-be6",kind:"new",type:"car",photo:"mahindra-be6",title:"Mahindra BE 6",city:"Vijayawada",price:2100000,features:["Electric SUV","Compare battery packs","Verify model availability"]},
 {id:"new-xuv400",kind:"new",type:"car",photo:"mahindra-xuv400",title:"Mahindra XUV400",city:"Visakhapatnam",price:1550000,features:["Electric SUV","Model inquiry","Verify current availability"]},
 {id:"new-atto3",kind:"new",type:"car",photo:"byd-atto3",title:"BYD Atto 3",city:"Rajahmundry",price:2800000,features:["Electric SUV","Dealer inquiry","Verify battery and warranty"]},
 {id:"new-seal",kind:"new",type:"car",photo:"byd-seal",title:"BYD Seal",city:"Visakhapatnam",price:4500000,features:["Electric sedan","Compare drivetrain variants","Ask about service coverage"]},
 {id:"new-ioniq5",kind:"new",type:"car",photo:"hyundai-ioniq5",title:"Hyundai IONIQ 5",city:"Vijayawada",price:4600000,features:["Electric crossover","Dealer inquiry","Confirm connector and range"]},
 {id:"new-ev6",kind:"new",type:"car",photo:"kia-ev6",title:"Kia EV6",city:"Kakinada",price:6200000,features:["Electric crossover","Compare model variants","Confirm current model availability"]},
 {id:"new-ev9",kind:"new",type:"car",photo:"kia-ev9",title:"Kia EV9",city:"Visakhapatnam",price:12000000,features:["Large electric SUV","Dealer inquiry","Verify seating configuration"]},
 {id:"new-harrier",kind:"new",type:"car",photo:"tata-harrier",title:"Tata Harrier EV",city:"Rajahmundry",price:2200000,features:["Electric SUV","Dealer inquiry","Verify current variant availability"]},
 {id:"new-xev",kind:"new",type:"car",photo:"mahindra-xev",title:"Mahindra XEV 9e",city:"Kakinada",price:2400000,features:["Electric coupe SUV","Compare battery packs","Check charging capability"]},
 {id:"new-creta",kind:"new",type:"car",photo:"hyundai-creta",title:"Hyundai Creta Electric",city:"Visakhapatnam",price:1900000,features:["Electric SUV","Compare model variants","Confirm range and warranty"]},
 {id:"new-cyberster",kind:"new",type:"car",photo:"mg-cyberster",title:"MG Cyberster",city:"Vijayawada",price:null,features:["Electric sports car","Dealer inquiry","Verify model and delivery availability"]},
 {id:"new-sealion",kind:"new",type:"car",photo:"byd-sealion",title:"BYD Sealion 7",city:"Rajahmundry",price:null,features:["Electric SUV","Compare drivetrain variants","Request current dealer quotation"]},
 {id:"new-xc40",kind:"new",type:"car",photo:"volvo-xc40",title:"Volvo XC40 Recharge / EX40",city:"Visakhapatnam",price:null,features:["Electric SUV model reference","Verify current naming and model year","Request dealer quotation"]},
 {id:"new-y",kind:"new",type:"car",photo:"tesla-model-y",title:"Tesla Model Y",city:"Vijayawada",price:null,features:["Electric crossover","International model reference","Confirm current India specification and availability"]},
 {id:"new-bike",kind:"new",type:"bike",photo:"bajaj-chetak",title:"Bajaj Chetak electric",city:"Visakhapatnam",price:120000,features:["Electric two-wheeler","City commuting","Verify battery terms"]},
 {id:"new-auto",kind:"new",type:"auto",photo:"auto-rickshaw",title:"Electric passenger rickshaw",city:"Vijayawada",price:null,features:["Commercial EV category","Passenger transport","Confirm model and charging inlet"]},
 {"id":"new-tvs-iqube","kind":"new","type":"bike","photo":"tvs-iqube","title":"TVS iQube Electric","city":"Rajahmundry","features":["Electric scooter","Compare actual battery capacity","Confirm current service and warranty"],"price":110000},
 {"id":"new-ola-s1","kind":"new","type":"bike","photo":"ola-s1","title":"Ola S1 Pro","city":"Kakinada","features":["Electric scooter","Compare actual battery capacity","Confirm current service and warranty"],"price":130000},
 {"id":"new-auto-gem","kind":"new","type":"auto","photo":"auto-gem","title":"Goenka GEM electric passenger rickshaw","city":"Visakhapatnam","features":["Electric three-wheeler","Confirm passenger permit and manufacturer","Ask for battery and charger documentation"],"price":null},
 {"id":"new-auto-howrah","kind":"new","type":"auto","photo":"auto-howrah","title":"Electric city passenger rickshaw","city":"Vijayawada","features":["Electric three-wheeler","Confirm passenger permit and manufacturer","Ask for battery and charger documentation"],"price":null},
 {"id":"new-bus-olectra","kind":"new","type":"bus","photo":"bus-olectra","title":"Olectra K9D electric bus","city":"Rajahmundry","features":["Commercial electric bus reference","Fleet specification and depot charging","Contact manufacturer for a vehicle-specific quote"],"price":null},
 {"id":"new-bus-jbm","kind":"new","type":"bus","photo":"bus-jbm","title":"JBM Eco-Life e12 electric bus","city":"Kakinada","features":["Commercial electric bus reference","Fleet specification and depot charging","Contact manufacturer for a vehicle-specific quote"],"price":null},
 {"id":"new-bus-byd","kind":"new","type":"bus","photo":"bus-byd","title":"Olectra-BYD electric airport bus","city":"Visakhapatnam","features":["Commercial electric bus reference","Fleet specification and depot charging","Contact manufacturer for a vehicle-specific quote"],"price":null},
 {"id":"new-bus-switch","kind":"new","type":"bus","photo":"bus-switch","title":"Switch electric double-decker bus","city":"Vijayawada","features":["Commercial electric bus reference","Fleet specification and depot charging","Contact manufacturer for a vehicle-specific quote"],"price":null},
 {id:"statiq-nectar",kind:"parts",type:"car",photo:"part-wallbox",title:"Statiq Nectar Home EV Charger · wallbox",city:"Online supplier",price:35999,features:["Type 2 AC · Night Black reference","7.4 / 11 / 22 kW variants","IP66 · app scheduling and monitoring","2-year manufacturer warranty (verify terms)","Professional site survey and installation required"],supplier:{url:"https://www.statiq.in/shop/nectar-home-ev-charger",specs:"https://www.statiq.in/nectar",image:"https://d3orevttu06iqr.cloudfront.net/website/home_solutions/comapreNectarimage.webp",checked:"31 Dec 2026",variants:[{label:"7.4 kW",price:35999,mrp:50000,detail:"230 V single-phase · verify vehicle and home electrical capacity."},{label:"11 kW",price:40999,mrp:65999,detail:"400 V three-phase · manufacturer listing marked out of stock at check."},{label:"22 kW",price:44999,mrp:75000,detail:"400 V three-phase · requires compatible EV and adequate supply."}]}},
 {id:"statiq-portable",kind:"parts",type:"car",photo:"part-portable",title:"Statiq Flow Portable EV Charger",city:"Online supplier",price:14999,features:["Type 2 AC · Blaze Black reference","3.3 kW / 7.4 kW options","LED display · IP66","2-year manufacturer warranty (verify terms)","Use only a correctly rated, earthed outlet; no extension boards or unverified adapters."],supplier:{url:"https://www.statiq.in/shop/flow-portable-ev-charger",specs:"https://www.statiq.in/3.3kw",image:"https://d3orevttu06iqr.cloudfront.net/website/home_solutions/comparePortableimage.webp",checked:"31 Dec 2026",variants:[{label:"3.3 kW",price:14999,mrp:28999,detail:"6–16 A · 5 m cable · suitable rated earthed outlet required."},{label:"7.4 kW",price:20999,mrp:32999,detail:"Dedicated, correctly rated supply required; verify plug and EV compatibility."},{label:"7.4 kW industrial plug",price:18999,mrp:30000,detail:"Compatible industrial outlet required; confirm site capacity and variant."}]}},
 {"id":"buy-part-wallbox","kind":"parts","type":"car","photo":"part-wallbox","title":"Home AC wallbox charger (EVSE)","city":"Rajahmundry","features":["Home charging equipment","Check connector, electrical supply and rating","Licensed electrician installation required"],"price":null},
 {"id":"buy-part-portable","kind":"parts","type":"car","photo":"part-portable","title":"Portable AC charger (EVSE)","city":"Kakinada","features":["Portable charging equipment, international reference","Match vehicle connector and local mains rating","Manufacturer-approved equipment only"],"price":null},
 {"id":"buy-part-dccharger","kind":"parts","type":"bus","photo":"part-dccharger","title":"Commercial DC fast charger","city":"Visakhapatnam","features":["Station equipment reference","Confirm power, connector and site requirements","Professional infrastructure installation only"],"price":null},
 {"id":"buy-part-bikecharger","kind":"parts","type":"bike","photo":"part-bikecharger","title":"Ather Type 7 charging connector","city":"Vijayawada","features":["Electric two-wheeler charging equipment","Reference connector; confirm model compatibility","Manufacturer-approved equipment only"],"price":null},
 {"id":"buy-part-swap-station","kind":"parts","type":"bike","photo":"part-swap-station","title":"Battery swap cabinets","city":"Rajahmundry","features":["Electric scooter swap infrastructure reference","Confirm approved pack and supplier network","Operator quote and safety checks required"],"price":null},
 {"id":"buy-part-inlet","kind":"parts","type":"car","photo":"part-inlet","title":"EV charge inlet assembly","city":"Kakinada","features":["Charging port assembly reference","Exact OEM model compatibility required","Qualified service only"],"price":null},
 {"id":"buy-part-chademo","kind":"parts","type":"car","photo":"part-chademo","title":"CHAdeMO DC charging connector","city":"Visakhapatnam","features":["DC charging equipment reference","CHAdeMO only, not universal compatibility","Qualified charging equipment service only"],"price":null},
 {"id":"buy-part-hubmotor","kind":"parts","type":"bike","photo":"part-hubmotor","title":"Electric scooter hub motor","city":"Vijayawada","features":["Electric two-wheeler drive motor","Confirm controller, wheel and rating","Qualified technician fitting required"],"price":null},
 {"id":"buy-part-bikebattery","kind":"parts","type":"bike","photo":"part-bikebattery","title":"Electric scooter traction battery assembly","city":"Rajahmundry","features":["Photo shows battery-pack manufacturing","Request OEM-compatible complete pack","Professional battery service only"],"price":null},
 {"id":"buy-part-powertrain","kind":"parts","type":"car","photo":"part-powertrain","title":"EV power delivery / inverter assembly","city":"Kakinada","features":["Nissan Leaf powertrain reference","OEM model and hardware match essential","Qualified high-voltage service only"],"price":null},
 {"id":"buy-part-inverter","kind":"parts","type":"auto","photo":"part-inverter","title":"Electric motor and inverter unit","city":"Visakhapatnam","features":["Electric drive system example","Match approved vehicle voltage and motor","Qualified service only"],"price":null},
 {"id":"buy-part-drive-unit","kind":"parts","type":"car","photo":"part-drive-unit","title":"Integrated EV e-axle and power electronics","city":"Vijayawada","features":["Multi-in-one electric drive reference","OEM model and cooling requirements","Qualified high-voltage service only"],"price":null},
 {id:"part-cable",kind:"parts",type:"car",photo:"part-cable",title:"Type 2 charging cable",city:"Visakhapatnam",price:8500,features:["Charging accessory","Verify connector and rating","Manufacturer-approved only"]},
 {id:"part-ccs",kind:"parts",type:"car",photo:"part-ccs",title:"CCS2 charging connector",city:"Visakhapatnam",price:null,features:["DC charging equipment reference","Verify connector and rating","Qualified service only"]},
 {id:"part-battery",kind:"parts",type:"car",photo:"part-battery",title:"EV traction battery pack",city:"Vijayawada",price:null,features:["High-voltage component","Manufacturer specification essential","Authorised technician assessment required"]},
 {id:"part-axle",kind:"parts",type:"car",photo:"part-axle",title:"Electric drive unit",city:"Rajahmundry",price:null,features:["Motor, inverter and reduction unit reference","OEM compatibility required","Qualified service only"]},
 {id:"part-mats",kind:"parts",type:"car",photo:"part-mats",title:"All-weather floor mats",city:"Rajahmundry",price:2600,features:["Accessory","Check model-specific fit","Professional fitting optional"]},
 {id:"part-tyre",kind:"parts",type:"car",photo:"part-tyres",title:"Replacement tyres",city:"Kakinada",price:6800,features:["Confirm EV-compatible size and load rating","Reference tyre photograph","Qualified fitting recommended"]},
 {id:"part-brakes",kind:"parts",type:"car",photo:"part-brakes",title:"Replacement brake components",city:"Vijayawada",price:null,features:["Replacement braking components","Match vehicle specification","Qualified fitting required"]},
 {id:"part-wipers",kind:"parts",type:"car",photo:"part-wiper",title:"Windshield wiper blades",city:"Rajahmundry",price:1200,features:["Visibility accessory","Check blade lengths and fittings","Verify model compatibility"]},
 {id:"part-dashcam",kind:"parts",type:"car",photo:"part-dashcam",title:"Vehicle dash camera",city:"Kakinada",price:4500,features:["Driving accessory","Check mount and power supply","Avoid blocking driver visibility"]},
 {id:"part-jack",kind:"parts",type:"car",photo:"part-jack",title:"Vehicle jack and spare wheel",city:"Kakinada",price:3500,features:["Emergency accessory","Verify approved lifting points and rating","Follow vehicle handbook"]},
 {id:"used-zs",kind:"used",type:"car",photo:"mg-zs",title:"MG ZS EV · 2022",city:"Rajahmundry",price:1250000,features:["Illustrative 32,000 km","Battery report required","Ownership check pending"]},
 {id:"used-nexon",kind:"used",type:"car",photo:"tata-nexon",title:"Tata Nexon EV",city:"Kakinada",price:880000,features:["Example second-hand inquiry","Verify year and odometer","Battery assessment pending"]},
 {id:"used-tiago",kind:"used",type:"car",photo:"tata-tiago",title:"Tata Tiago EV",city:"Visakhapatnam",price:650000,features:["Example second-hand inquiry","Inspect service records","Check ownership documents"]},
 {id:"used-xuv400",kind:"used",type:"car",photo:"mahindra-xuv400",title:"Mahindra XUV400",city:"Vijayawada",price:1050000,features:["Example second-hand inquiry","Verify battery and range","Ownership check required"]},
 {id:"used-bike",kind:"used",type:"bike",photo:"bajaj-chetak",title:"Bajaj Chetak electric",city:"Kakinada",price:65000,features:["Illustrative 9,000 km","Battery assessment pending","Service history to check"]},
 {"id":"used-mg-comet","kind":"used","type":"car","photo":"mg-comet","title":"MG Comet EV","city":"Visakhapatnam","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":550000},
 {"id":"used-tata-punch","kind":"used","type":"car","photo":"tata-punch","title":"Tata Punch EV","city":"Visakhapatnam","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":800000},
 {"id":"used-tata-curvv","kind":"used","type":"car","photo":"tata-curvv","title":"Tata Curvv EV","city":"Vijayawada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-byd-atto3","kind":"used","type":"car","photo":"byd-atto3","title":"BYD Atto 3","city":"Rajahmundry","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-hyundai-ioniq5","kind":"used","type":"car","photo":"hyundai-ioniq5","title":"Hyundai IONIQ 5","city":"Kakinada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-kia-ev6","kind":"used","type":"car","photo":"kia-ev6","title":"Kia EV6","city":"Visakhapatnam","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-volvo-xc40","kind":"used","type":"car","photo":"volvo-xc40","title":"Volvo XC40 Recharge","city":"Vijayawada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-auto-rickshaw","kind":"used","type":"auto","photo":"auto-rickshaw","title":"Electric passenger rickshaw","city":"Kakinada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-tvs-iqube","kind":"used","type":"bike","photo":"tvs-iqube","title":"TVS iQube Electric","city":"Visakhapatnam","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-ola-s1","kind":"used","type":"bike","photo":"ola-s1","title":"Ola S1 Pro","city":"Vijayawada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-auto-gem","kind":"used","type":"auto","photo":"auto-gem","title":"Goenka GEM electric passenger rickshaw","city":"Rajahmundry","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-auto-howrah","kind":"used","type":"auto","photo":"auto-howrah","title":"Electric city passenger rickshaw","city":"Kakinada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-bus-olectra","kind":"used","type":"bus","photo":"bus-olectra","title":"Olectra K9D electric bus","city":"Visakhapatnam","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {"id":"used-bus-jbm","kind":"used","type":"bus","photo":"bus-jbm","title":"JBM Eco-Life e12 electric bus","city":"Vijayawada","features":["Illustrative pre-owned vehicle inquiry","Check registration, service history and odometer","Independent battery health assessment required"],"price":null},
 {id:"rent-zs",kind:"rent",type:"car",photo:"mg-zs",title:"MG ZS EV · rental example",city:"Rajahmundry",hour:450,day:3500,features:["Self-drive example","Electric SUV","Charging extra · demo"]},
 {id:"rent-comet",kind:"rent",type:"car",photo:"mg-comet",title:"MG Comet EV · rental example",city:"Kakinada",hour:280,day:2000,features:["Urban rental example","Compact electric car","Verify rental terms"]},
 {id:"rent-nexon",kind:"rent",type:"car",photo:"tata-nexon",title:"Tata Nexon EV · rental example",city:"Visakhapatnam",hour:380,day:2900,features:["Self-drive example","Electric SUV","Verify insurance and charging policy"]},
 {id:"rent-bike",kind:"rent",type:"bike",photo:"bajaj-chetak",title:"Bajaj Chetak electric · rental example",city:"Visakhapatnam",hour:80,day:550,features:["City use example","Two-wheeler","Helmet availability to verify"]},
 {id:"rent-auto",kind:"rent",type:"auto",photo:"auto-rickshaw",title:"Electric rickshaw · rental example",city:"Vijayawada",hour:180,day:1200,features:["Commercial rental example","Verify permit and insurance","Confirm charger compatibility"]} ,
 {"id":"rent-tata-tiago","kind":"rent","type":"car","photo":"tata-tiago","title":"Tata Tiago EV · rental example","city":"Kakinada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":460,"day":3500},
 {"id":"rent-mahindra-xuv400","kind":"rent","type":"car","photo":"mahindra-xuv400","title":"Mahindra XUV400 · rental example","city":"Visakhapatnam","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":400,"day":3200},
 {"id":"rent-tata-punch","kind":"rent","type":"car","photo":"tata-punch","title":"Tata Punch EV · rental example","city":"Vijayawada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":420,"day":3300},
 {"id":"rent-tata-curvv","kind":"rent","type":"car","photo":"tata-curvv","title":"Tata Curvv EV · rental example","city":"Rajahmundry","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":440,"day":3400},
 {"id":"rent-byd-atto3","kind":"rent","type":"car","photo":"byd-atto3","title":"BYD Atto 3 · rental example","city":"Kakinada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":460,"day":3500},
 {"id":"rent-hyundai-ioniq5","kind":"rent","type":"car","photo":"hyundai-ioniq5","title":"Hyundai IONIQ 5 · rental example","city":"Visakhapatnam","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":400,"day":3200},
 {"id":"rent-tvs-iqube","kind":"rent","type":"bike","photo":"tvs-iqube","title":"TVS iQube Electric · rental example","city":"Vijayawada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":100,"day":650},
 {"id":"rent-ola-s1","kind":"rent","type":"bike","photo":"ola-s1","title":"Ola S1 Pro · rental example","city":"Rajahmundry","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":120,"day":750},
 {"id":"rent-auto-gem","kind":"rent","type":"auto","photo":"auto-gem","title":"Goenka GEM electric passenger rickshaw · rental example","city":"Kakinada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":240,"day":1500},
 {"id":"rent-bus-olectra","kind":"rent","type":"bus","photo":"bus-olectra","title":"Olectra K9D electric bus · rental example","city":"Vijayawada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":1720,"day":14100},
 {"id":"rent-bus-jbm","kind":"rent","type":"bus","photo":"bus-jbm","title":"JBM Eco-Life e12 electric bus · rental example","city":"Rajahmundry","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":1740,"day":14200},
 {"id":"rent-tata-harrier","kind":"rent","type":"car","photo":"tata-harrier","title":"Tata Harrier EV · rental example","city":"Vijayawada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":420,"day":3300},
 {"id":"rent-mahindra-be6","kind":"rent","type":"car","photo":"mahindra-be6","title":"Mahindra BE 6 · rental example","city":"Rajahmundry","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":440,"day":3400},
 {"id":"rent-byd-seal","kind":"rent","type":"car","photo":"byd-seal","title":"BYD Seal · rental example","city":"Kakinada","features":["Illustrative rental option","Confirm insurance and rental policy","Verify permits, battery charge and charging arrangements"],"hour":460,"day":3500}
]);
// Supplier-listed rest infrastructure, not EVFlow inventory. Photos are hosted by the suppliers.
export const REST_CUBE_REFERENCES=Object.freeze([{"id":"rest-gf-single","kind":"rest","type":"rest","title":"Global Fibrotech GF-SP · Single rest cube","city":"Online supplier","price":null,"features":["One-person capsule","Made in India","Designed for public rest spaces","230 V / 50 Hz site supply per supplier"],"restReference":{"supplier":"Global Fibrotech","url":"https://sleepingpodsindia.in/products","image":"https://assets.zyrosite.com/dJobPq84exfVn6zK/whatsapp-image-2025-05-28-at-11.44.24-am-mnlJblv0OvU1yPGB.jpeg","photoSource":"https://sleepingpodsindia.in/gallery","caption":"Supplier installation photo · capsule range","checked":"31 Dec 2026"}},{"id":"rest-gf-double","kind":"rest","type":"rest","title":"Global Fibrotech GF-DP · Double rest cube","city":"Online supplier","price":null,"features":["Two-person configuration","Suitable for family or lounge rest areas","Modular installation","Confirm exact double size and configuration"],"restReference":{"supplier":"Global Fibrotech","url":"https://sleepingpodsindia.in/products","image":"https://assets.zyrosite.com/dJobPq84exfVn6zK/3949afc4-3952-413c-81ea-2ffe88d70796-YD0wo0wDWjHKnv0Z.jpg","photoSource":"https://sleepingpodsindia.in/projects","caption":"Supplier installation photo · capsule range","checked":"31 Dec 2026"}},{"id":"rest-gf-custom","kind":"rest","type":"rest","title":"Global Fibrotech · Custom rest cube","city":"Online supplier","price":null,"features":["Custom sizes, finishes and features","Made-in-India capsule range","Ask for site-specific layout and quote","Confirm ventilation and emergency access"],"restReference":{"supplier":"Global Fibrotech","url":"https://sleepingpodsindia.in/products","image":"https://assets.zyrosite.com/dJobPq84exfVn6zK/whatsapp-image-2024-05-26-at-12.56.30-pm-m5KnkKq25XU423PL.jpeg","photoSource":"https://sleepingpodsindia.in/gallery","caption":"Supplier interior photo · design reference","checked":"31 Dec 2026"}},{"id":"rest-bidua-frp","kind":"rest","type":"rest","title":"BIDUA Made-in-India FRP · Single capsule","city":"Online supplier","price":80600,"features":["FRP shell with mild-steel frame","2,150 × 1,270 × 1,270 mm per pod","Mattress, reading light and charging panel","Adjustable air duct; confirm HVAC requirements"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/frp-india-single/","image":"https://biduapods.com/Pods_Images/Made%20in%20India%20T1/outer%20view.webp","photoSource":"https://biduapods.com/products/frp-india-single/","caption":"Supplier installed FRP series photo","checked":"31 Dec 2026"}},{"id":"rest-bidua-double","kind":"rest","type":"rest","title":"BIDUA Made-in-India FRP · Double capsule","city":"Online supplier","price":101400,"features":["Two-person horizontal capsule","2,150 × 1,700 × 1,270 mm per supplier","Wider mattress space","USB power and adjustable ventilation"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/frp-india-double/","image":"https://biduapods.com/Pods_Images/Made%20in%20India%20T1/Internal%20view.webp","photoSource":"https://biduapods.com/products/frp-india-double/","caption":"Supplier interior photo · FRP series","checked":"31 Dec 2026"}},{"id":"rest-bidua-cosmos","kind":"rest","type":"rest","title":"BIDUA COSMOS · Vertical single","city":"Online supplier","price":83200,"features":["Space-efficient vertical layout","Single occupancy per pod","Reading and ceiling lighting","Confirm stacking, access and final height"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/cosmos-vertical-single/","image":"https://biduapods.com/Pods_Images/COSMOS%20series/COSMOSseries%20-Horizontal-Verticalsingle%20bed%20more1.webp","photoSource":"https://biduapods.com/products/cosmos-vertical-single/","caption":"Supplier photo · COSMOS series","checked":"31 Dec 2026"}},{"id":"rest-bidua-wooden","kind":"rest","type":"rest","title":"BIDUA WOODEN · Horizontal single","city":"Online supplier","price":87400,"features":["Wood-grain board finish with metal frame","Single horizontal sleeping pod","Adjustable airflow and reading light","Confirm door size and material grade"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/wooden-single/","image":"https://biduapods.com/Pods_Images/wooden%20series/woodenseries%20-Horizontal%20single%20bed-Vertical%20single%20bed%20main.webp","photoSource":"https://biduapods.com/products/wooden-single/","caption":"Supplier product photo · WOODEN series","checked":"31 Dec 2026"}},{"id":"rest-bidua-galaxy","kind":"rest","type":"rest","title":"BIDUA GALAXY · Horizontal single","city":"Online supplier","price":83200,"features":["Imported ABS capsule","Single horizontal layout","Commercial sleep-pod configuration","Confirm material grade and site fit"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/galaxy-single/","image":"https://biduapods.com/Pods_Images/Galaxy%20Series/GALAXYseries%20-Horizontal%20single-double%20bed%20more%20images4.webp","photoSource":"https://biduapods.com/products/galaxy-single/","caption":"Supplier installed GALAXY series photo","checked":"31 Dec 2026"}},{"id":"rest-bidua-lounge-small","kind":"rest","type":"rest","title":"BIDUA Lounge / Studio · Small rest cube","city":"Online supplier","price":145000,"features":["Compact enclosed studio booth","Private short-break space","Confirm seating or bedding configuration","Request site layout and ventilation details"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/lounge-small/","image":"https://biduapods.com/Pods_Images/Online%20Red%20Studio%20-%20Small%20Room%20Lounge/Online%20Red%20Studio%20-%20Small%20Room%20Lounge%20main.webp","photoSource":"https://biduapods.com/products/lounge-small/","caption":"Supplier studio booth photo","checked":"31 Dec 2026"}},{"id":"rest-bidua-lounge-large","kind":"rest","type":"rest","title":"BIDUA Lounge / Studio · Large rest cube","city":"Online supplier","price":175000,"features":["Larger enclosed studio booth","Private rest room layout","Supplier photo shows a bed and desk","Confirm exact furnishings and installation"],"restReference":{"supplier":"BIDUA Pods","url":"https://biduapods.com/products/lounge-large/","image":"https://biduapods.com/Pods_Images/Online%20Red%20Studio%20-%20Small%20Room%20Lounge/Online%20Red%20Studio%20-%20Small%20Room%20Lounge%20more3.webp","photoSource":"https://biduapods.com/products/lounge-large/","caption":"Supplier lounge interior photo","checked":"31 Dec 2026"}}]);
export const marketSamples=()=>[...sample,...EV_PARTS_REFERENCES,...REST_CUBE_REFERENCES].map(x=>({...x,features:[...x.features]}));
// Marketplace browsing deliberately does not inherit the signed-in vehicle type.
export function filterMarket(kind,location="",query="",vehicle=""){
 return marketSamples().filter(x=>x.kind===kind&&(!location||x.city===location)&&(kind==="rest"||!vehicle||x.type===vehicle)&&(!query||[x.title,x.city,x.type,x.restReference?.supplier,...x.features].join(" ").toLowerCase().includes(query.trim().toLowerCase())));
}
// Only published model/connector evidence is used. A connector match is not a
// certification that a product, supply, voltage or installation fits this EV.
const MG_CONNECTOR_EVIDENCE={
 "ZS EV":{connectors:["Type 2","CCS2"],source:"https://www.mgmotor.co.in/vehicles/mgzsev-electric-car-in-india"},
 "ZS EV 2022":{connectors:["Type 2","CCS2"],source:"https://dealers.mgmotor.co.in/files/banner_images/349472/978_1734166394_zsev.pdf#page=23"},
 "Comet EV":{connectors:["Type 2"],source:"https://www.mgmotor.co.in/vehicles/comet-ev-electric-car-in-india/specifications"}
};
const PART_CONNECTOR={"statiq-nectar":"Type 2","statiq-portable":"Type 2","part-cable":"Type 2","part-ccs":"CCS2","buy-part-chademo":"CHAdeMO"};
export function partFit(item,profile){
 if(item?.kind!=="parts")return null;
 if(!profile?.type)return {match:false,label:"Model fit not established"};
 if(item.type!==profile.type)return {match:false,label:"Different vehicle category"};
 const brand=String(profile.brand||"").trim(),model=String(profile.model||"").trim();
 if(item.id==="buy-part-powertrain"&&((brand&&brand.toLowerCase()!=="nissan")||(model&&!/^leaf(?:$|[ -])/i.test(model))))return {match:false,label:"Nissan Leaf reference only"};
 if(item.id==="buy-part-bikecharger"&&brand&&brand.toLowerCase()!=="ather")return {match:false,label:"Ather connector reference only"};
 const evidence=brand.toLowerCase()==="mg"?MG_CONNECTOR_EVIDENCE[model]:null,connector=PART_CONNECTOR[item.id];
 if(connector&&evidence){
  if(!evidence.connectors.includes(connector))return {match:false,label:"Connector differs from published model specification",source:evidence.source};
  return {match:true,label:connector+" connector matches published model specification · exact product fit unverified",source:evidence.source};
 }
 return {match:true,label:"Category match only · exact model fit unverified"};
}
const blank=()=>({listings:[],requests:[]});
export function normalizeMarket(value){
 if(!value||typeof value!=="object")return blank();
 return {listings:Array.isArray(value.listings)?value.listings.filter(x=>x&&typeof x.id==="string").slice(0,100):[],requests:Array.isArray(value.requests)?value.requests.filter(x=>x&&typeof x.id==="string").slice(0,100):[]};
}
const str=(x,n=100)=>typeof x==="string"?x.trim().slice(0,n):"";
const finite=(v,min,max)=>{if(typeof v==="string"&&!v.trim()||v==null)return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null;};
export function validateListing(raw,now=new Date()){
 const type=str(raw?.type,10),mode=str(raw?.mode,10),brand=str(raw?.brand,60),model=str(raw?.model,80),city=str(raw?.city,40),condition=str(raw?.condition,100),details=str(raw?.details,500);
 const year=finite(raw?.year,1990,now.getFullYear()+1),odometer=finite(raw?.odometer,0,1000000),price=finite(raw?.price,1,100000000);
 const soh=raw?.soh===""||raw?.soh==null?null:finite(raw.soh,0,100);
 const unit=mode==="rent"?str(raw?.unit,10):"total";
 if(!TYPES.some(([k])=>k===type)||!["sale","rent"].includes(mode)||!brand||!model||!CITIES.includes(city)||!condition||!details||year==null||!Number.isInteger(year)||odometer==null||price==null||raw?.soh!==""&&raw?.soh!=null&&soh==null||!["hour","day","total"].includes(unit)||mode==="rent"&&unit==="total")return {ok:false,error:"Complete all required vehicle details with valid values."};
 return {ok:true,listing:{type,mode,brand,model,city,condition,details,year,odometer,price,unit,soh}};
}
export function rentalEstimate(item,unit,duration){
 const count=finite(duration,1,unit==="hour"?24:30);
 const rate=finite(item?.[unit],1,1000000);
 if(!["hour","day"].includes(unit)||count===null||!Number.isInteger(count)||rate===null)return null;
 return {rate,count,unit,total:Math.round(rate*count*100)/100};
}
const money=v=>"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:2});
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
function button(label,fn,cls="market-button"){const b=make("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;}
function intro(root,kicker,title,desc){root.append(make("p",kicker,"evflow-kicker"),make("h1",title,"evflow-title"),make("p",desc,"evflow-intro"));}
const save=(ctx,state)=>{if(ctx.save(MARKET_KEY,state)===false){ctx.toast("Could not save on this device.");return false;}return true;};
const load=ctx=>normalizeMarket(ctx.read(MARKET_KEY,blank()));
const uid=()=>globalThis.crypto?.randomUUID?.()||"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,9);
function field(label,control){const el=make("label",label,"evflow-field");el.append(control);return el;}
function input(name,value="",type="text",required=true){const el=make("input");el.name=name;el.type=type;el.value=value??"";el.required=required;return el;}
function select(name,pairs,value){const el=make("select");el.name=name;for(const item of pairs){const [key,label]=Array.isArray(item)?item:[item,item];const opt=make("option",label);opt.value=key;el.append(opt);}if(value!=null)el.value=value;return el;}
function status(text){return make("span",text,"market-badge");}
function currentCity(ctx){const o=ctx.getOrigin?.();const v=String(o?.name||"");return CITIES.find(c=>c!=="Other area"&&v.toLowerCase().includes(c.toLowerCase()))||"";}
// Each catalog card uses a licensed photograph of the named model or
// component category, never a generated illustration or a stock claim.
function image(item){
 const frame=make("figure",null,"market-image"),photo=MARKET_PHOTOS[item.photo];
 const fallback=()=>{frame.replaceChildren(make("p","Reference photo unavailable","market-photo-unavailable"));};
 if(item.restReference){
  const ref=item.restReference,img=make("img");img.src=ref.image;img.alt=ref.caption+": "+item.title;img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";img.addEventListener("error",fallback,{once:true});
  const caption=make("figcaption",null,"market-image-caption"),link=make("a",ref.caption);link.href=ref.photoSource;link.target="_blank";link.rel="noopener noreferrer";caption.append(link);frame.append(img,caption);return frame;
 }
 if(item.partReference){const img=make("img");img.src=item.partReference.image;img.alt="Supplied product reference photo: "+item.title;img.loading="lazy";img.decoding="async";img.addEventListener("error",fallback,{once:true});const caption=make("figcaption",null,"market-image-caption"),link=make("a","Supplier reference photograph");link.href=item.partReference.url;link.target="_blank";link.rel="noopener noreferrer";caption.append(link);frame.append(img,caption);return frame;}
 if(!photo){fallback();return frame;}
 const img=make("img");img.src="/assets/marketplace/"+photo.file;img.alt="Reference photograph: "+item.title;img.loading="lazy";img.decoding="async";img.addEventListener("error",fallback,{once:true});
 const caption=make("figcaption",null,"market-image-caption"),link=make("a","Photo credit · "+photo.license);link.href=photo.source;link.target="_blank";link.rel="noopener noreferrer";link.title=photo.author+" · "+photo.license;
 caption.append(link);frame.append(img,caption);
 if(item.supplier){
  // Supplier-hosted reference: only these published URLs, no user data or
  // referrer. If unavailable, keep a clearly labeled licensed category photo.
  const local=img.src,alt=img.alt;img.removeEventListener?.("error",fallback);
  img.alt="Manufacturer product image: "+item.title;img.referrerPolicy="no-referrer";img.src=item.supplier.image;
  link.textContent="Product image · Statiq";link.href=item.supplier.url;link.title="Official supplier product page";
  img.addEventListener("error",()=>{img.src=local;img.alt="Related equipment reference (not this product)";link.textContent="Related reference photo · "+photo.license;link.href=photo.source;link.title=photo.author+" · "+photo.license;img.addEventListener("error",fallback,{once:true});},{once:true});
 }
 return frame;
}
// Store only small, re-encoded image copies with existing local drafts.
export const LISTING_PHOTO_LIMIT=5;
export const LISTING_PHOTO_LENGTH=120000;
export function listingPhotos(value){
 return (Array.isArray(value)?value:[]).filter(x=>typeof x==="string"&&x.length<=LISTING_PHOTO_LENGTH&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x)).slice(0,LISTING_PHOTO_LIMIT);
}
export async function prepareListingPhoto(file){
 if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error("Choose a JPEG, PNG or WebP image up to 12 MB.");
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error("Photo dimensions are too large.");
  const c=document.createElement("canvas"),context=c.getContext("2d");
  for(const dimension of [960,720,540,400,280]){
   const factor=Math.min(1,dimension/Math.max(img.naturalWidth,img.naturalHeight));
   c.width=Math.max(1,Math.round(img.naturalWidth*factor));c.height=Math.max(1,Math.round(img.naturalHeight*factor));
   context.fillStyle="#fff";context.fillRect(0,0,c.width,c.height);context.drawImage(img,0,0,c.width,c.height);
   const encoded=c.toDataURL("image/jpeg",.72);
   if(listingPhotos([encoded]).length)return encoded;
  }
  throw Error("Photo could not be compressed. Choose a smaller image.");
 }finally{URL.revokeObjectURL(url);}
}
function listingPhotoGallery(photos,onRemove){
 const gallery=make("div",null,"market-listing-photos");
 for(const [index,photo] of listingPhotos(photos).entries()){
  const tile=make("figure",null,"market-listing-photo"),img=make("img");
  img.src=photo;img.alt="Vehicle photo "+(index+1);img.loading="lazy";img.decoding="async";tile.append(img);
  if(onRemove){const remove=button("Remove",()=>onRemove(index),"market-photo-remove");remove.setAttribute("aria-label","Remove vehicle photo "+(index+1));tile.append(remove);}
  gallery.append(tile);
 }
 return gallery;
}
function photoPicker(existing,submit){
 let photos=listingPhotos(existing?.photos),processing=false;
 const section=make("fieldset",null,"market-photo-picker"),legend=make("legend","Vehicle photos"),note=make("p","Add up to five photos of your own vehicle. JPEG, PNG or WebP, up to 12 MB each. Photos are compressed and saved privately on this device; avoid number plates or personal information if not needed.","evflow-secondary-note");
 const gallery=make("div"),message=make("p","","market-photo-status");message.setAttribute("role","status");
 const file=make("input");file.type="file";file.multiple=true;file.accept="image/jpeg,image/png,image/webp";file.setAttribute("aria-label","Add vehicle photos");
 const update=()=>{gallery.replaceChildren(listingPhotoGallery(photos,index=>{photos=photos.filter((_,i)=>i!==index);message.textContent="Photo removed.";update();}));file.disabled=processing||photos.length>=LISTING_PHOTO_LIMIT;submit.disabled=processing;};
 file.onchange=async()=>{
  const chosen=Array.from(file.files||[]);file.value="";if(!chosen.length||processing)return;
  processing=true;update();message.textContent="Preparing photos…";
  const available=LISTING_PHOTO_LIMIT-photos.length,errors=[];
  if(chosen.length>available)errors.push("Only "+available+" more photos can be added.");
  let added=0;
  for(const image of chosen.slice(0,available)){try{const photo=await prepareListingPhoto(image);photos.push(photo);added++;}catch(error){errors.push(error.message||"Unable to read photo.");}}
  processing=false;message.textContent=[added?added+" photo"+(added===1?"":"s")+" ready.":"",...new Set(errors)].filter(Boolean).join(" ");update();
 };
 section.append(legend,note,file,gallery,message);update();
 return {section,getPhotos:()=>photos.slice(),isProcessing:()=>processing};
}
function listingForm(root,ctx,onDone,existing=null){
 const p=ctx.getProfile?.()||{},form=make("form",null,"market-form");
 const mode=select("mode",[["sale","Offer vehicle for sale"],["rent","Offer vehicle for rent"]],existing?.mode||"sale");
 const type=select("type",TYPES,existing?.type||p.type||"car");
 const brand=input("brand",existing?.brand??p.brand??"");brand.maxLength=60;
 const model=input("model",existing?.model??p.model??"");model.maxLength=80;
 const year=input("year",existing?.year??new Date().getFullYear(),"number");year.min=1990;year.max=new Date().getFullYear()+1;year.step="1";
 const city=select("city",CITIES,existing?.city||currentCity(ctx)||CITIES[0]);
 const odometer=input("odometer",existing?.odometer??"","number");odometer.min=0;odometer.max=1000000;odometer.step="1";
 const price=input("price",existing?.price??"","number");price.min=1;price.max=100000000;price.step="1";
 const unit=select("unit",[["day","Per day"],["hour","Per hour"]],existing?.unit==="hour"?"hour":"day");
 const condition=select("condition",["Good","Fair","Needs repair","Not assessed"],existing?.condition||"Not assessed");
 const soh=input("soh",existing?.soh??"","number",false);soh.min=0;soh.max=100;soh.step=".1";
 const details=make("textarea");details.name="details";details.rows=4;details.required=true;details.maxLength=500;details.value=existing?.details??"";details.placeholder="Service history, known defects, charger type, document status. Do not add phone numbers, addresses or other private details.";
 const pricing=field("Expected price (₹)",price),units=field("Rent duration unit",unit);
 function refresh(){pricing.firstChild.textContent=mode.value==="rent"?"Rental rate (₹)":"Expected sale price (₹)";units.hidden=mode.value!=="rent";}
 mode.onchange=refresh;refresh();
 const grid=make("div",null,"market-form-grid");
 grid.append(field("Listing purpose",mode),field("Vehicle type",type),field("Brand",brand),field("Model / variant",model),field("Model year",year),field("City / area",city),field("Odometer (km)",odometer),pricing,units,field("Vehicle condition",condition),field("Battery SOH % (optional; only if independently known)",soh));
 const submit=make("button",existing?"Save draft changes":"Save local listing draft","market-button market-primary");submit.type="submit";
 const err=make("p","","market-error");err.setAttribute("role","alert");
 const picker=photoPicker(existing,submit);
 form.append(grid,field("Vehicle details and disclosures",details),picker.section,make("p","LOCAL ONLY · No real listing or contact details are published. Prices are owner-entered, not verified. Never claim battery health or warranty coverage without evidence.","market-action-note"),err,submit);
 form.onsubmit=event=>{event.preventDefault();if(picker.isProcessing())return;const data=Object.fromEntries(new FormData(form));data.unit=mode.value==="rent"?unit.value:"total";const result=validateListing(data);if(!result.ok){err.textContent=result.error;return;}
  const state=load(ctx);const next={...result.listing,photos:picker.getPhotos(),id:existing?.id||uid(),updatedAt:Date.now(),createdAt:existing?.createdAt||Date.now(),status:"draft"};
  if(!existing&&state.listings.length>=100){err.textContent="You have 100 saved drafts. Remove a draft before adding another.";return;}
  state.listings=existing?state.listings.map(x=>x.id===existing.id?next:x):[next,...state.listings];
  if(save(ctx,state)){ctx.toast("Vehicle listing draft saved locally.");onDone();}else{err.textContent="Device storage is full or unavailable. Remove some photos or unused drafts and try again."; }
 };
 root.append(form);
}
function officialProductContent(item,content){
 content.append(status("SUPPLIER REFERENCE · STATIQ"),make("h3",item.title),make("p","Online manufacturer listing · prices checked "+item.supplier.checked,"market-location"));
 const feats=make("ul",null,"market-specs");for(const f of item.features)feats.append(make("li",f));content.append(feats);
 const price=make("strong",null,"market-price"),detail=make("p",null,"market-location"),mrp=make("small",null,"market-location"),row=make("div",null,"market-actions market-variants");
 row.setAttribute("aria-label","Choose charger variant");
 const controls=[];
 const show=index=>{const v=item.supplier.variants[index];price.textContent=money(v.price);mrp.textContent="Listed MRP: "+money(v.mrp)+" · source snapshot, not an EVFlow quote.";detail.textContent=v.detail;controls.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));};
 item.supplier.variants.forEach((v,i)=>{const b=button(v.label,()=>show(i));controls.push(b);row.append(b);});
 const supplier=make("a","View supplier listing ↗","market-button market-primary market-supplier-link");supplier.href=item.supplier.url;supplier.target="_blank";supplier.rel="noopener noreferrer";
 const specs=make("a","Specifications & compatibility ↗","market-legal");specs.href=item.supplier.specs;specs.target="_blank";specs.rel="noopener noreferrer";
 content.append(make("strong","Power variant"),row,price,mrp,detail,make("p","SUPPLIER SNAPSHOT · Confirm current price, availability, installation and warranty directly with the supplier. EVFlow does not sell or reserve this equipment.","market-action-note"),supplier,specs);show(0);
}
function requestCard(item,ctx,root,onDone,fit=null){
 const box=make("article",null,"market-card");
 box.append(image(item));
 const content=make("div",null,"market-card-content");
 if(fit){const line=make("p",fit.label,"market-action-note");if(fit.source){const source=make("a","Model specifications ↗");source.href=fit.source;source.target="_blank";source.rel="noopener noreferrer";line.append(source);}content.append(line);}
 if(item.restReference){
  const ref=item.restReference;content.append(status("REST CUBE"),make("h3",item.title),make("p",ref.supplier+" · supplier catalogue · "+ref.checked,"market-location"));
  const feats=make("ul",null,"market-specs");for(const f of item.features)feats.append(make("li",f));content.append(feats,make("strong",Number.isFinite(item.price)?money(item.price)+" / pod":"Request supplier quote","market-price"));
  content.append(make("p",Number.isFinite(item.price)?"SUPPLIER SNAPSHOT · Listed base price; GST, freight, fitting and options may cost extra. Confirm final price and availability.":"SUPPLIER REFERENCE · Confirm model, price and delivery directly with the manufacturer.","market-action-note"));
  const link=make("a","View supplier listing ↗","market-button market-primary market-supplier-link");link.href=ref.url;link.target="_blank";link.rel="noopener noreferrer";content.append(link);box.append(content);root.append(box);return;
 }
 if(item.supplier){officialProductContent(item,content);box.append(content);root.append(box);return;}
 if(item.partReference){const ref=item.partReference;content.append(status("SUPPLIER REFERENCE"),make("h3",item.title),make("p",ref.source+" · checked "+ref.checked,"market-location"));const feats=make("ul",null,"market-specs");for(const f of item.features)feats.append(make("li",f));content.append(feats,make("strong",Number.isFinite(item.price)?money(item.price)+" listed":"Supplier quote required","market-price"),make("p","SUPPLIER SNAPSHOT · Confirm current price, minimum order, stock, approved fit and installation with the supplier. EVFlow does not sell or reserve these parts.","market-action-note"));const link=make("a","View supplier listing ↗","market-button market-primary market-supplier-link");link.href=ref.url;link.target="_blank";link.rel="noopener noreferrer";content.append(link);box.append(content);root.append(box);return;}
 content.append(status("REFERENCE LISTING"),make("h3",item.title),make("p",(TYPES.find(([key])=>key===item.type)?.[1]||"EV")+" · Area: "+item.city,"market-location"));
 const feats=make("ul",null,"market-specs");for(const f of item.features)feats.append(make("li",f));content.append(feats);
 let estimate=()=>null;
 if(item.kind==="rent"){
  content.append(make("strong",money(item.hour)+"/hr · "+money(item.day)+"/day","market-price"));
  const range=make("div",null,"market-rent-grid"),unit=select("unit",[["hour","Hours"],["day","Days"]],"day"),duration=input("duration","1","number");
  duration.min=1;duration.max=30;duration.step=1;
  const total=make("output");total.setAttribute("aria-live","polite");estimate=()=>rentalEstimate(item,unit.value,duration.value);
  const refresh=()=>{duration.max=unit.value==="hour"?24:30;const quote=estimate();total.textContent=quote?"Sample total: "+money(quote.total):"Enter a valid duration.";};unit.onchange=refresh;duration.oninput=refresh;refresh();
  range.append(field("Duration unit",unit),field("Duration",duration));content.append(range,total);
 }else content.append(make("strong",Number.isFinite(item.price)?money(item.price):"Quote required","market-price"),make("small",Number.isFinite(item.price)?"Sample price, not a dealer quotation.":"Ask a qualified provider for a model-specific quote."));
 const action=button(item.kind==="rent"?"Save rental request":"Save inquiry",()=>{
   let quote=null;if(item.kind==="rent"&&(quote=estimate())===null){ctx.toast("Choose a valid rental duration.");return;}
   const state=load(ctx);if(state.requests.length>=100){ctx.toast("Remove an old request before saving another.");return;}
   const itemRequest={id:uid(),itemId:item.id,title:item.title,kind:item.kind,city:item.city,status:"draft",createdAt:Date.now(),quote:quote||{total:item.price}};
   state.requests=[itemRequest,...state.requests];if(save(ctx,state)){ctx.toast("Saved locally. No seller or rental operator was contacted.");action.textContent="✓ Request saved";action.disabled=true;onDone?.();}
 },"market-button market-primary");
 content.append(make("p","DEMO · Local-only inquiry. Price and availability are unverified; no seller is contacted and no money is charged.","market-action-note"),action);box.append(content);root.append(box);
}
export function renderExplore(container,ctx,selection={}){
 const root=make("section",null,"market-module"),body=make("div"),tabs=make("div",null,"market-tabs");
 const groups=[["buy","Buy"],["used","2nd hand"],["rent","Rent"],["sale","Sale"]];
 let tab=groups.some(([k])=>k===selection.tab)?selection.tab:"buy",buyKind=["parts","rest"].includes(selection.buyKind)?selection.buyKind:"new",location="",query=typeof selection.query==="string"?selection.query.trim().slice(0,100):"",vehicle=TYPES.some(([key])=>key===selection.vehicle)?selection.vehicle:"";
 const profile=ctx.getProfile?.()||{},profileType=TYPES.some(([key])=>key===profile.type)?profile.type:"";
 let ownParts=Boolean(profileType&&(!selection.vehicle||selection.vehicle===profileType)),partsVehicle=ownParts?profileType:vehicle;
 const stack=[],scroller=container.closest?.("#evflow-view");
 const navigate=(nextTab,nextKind=buyKind)=>{if(nextTab===tab&&nextKind===buyKind)return;stack.push({tab,buyKind,scroll:scroller?.scrollTop||0});ctx.pushLocalNavigation?.();tab=nextTab;buyKind=nextKind;update();};
 ctx.registerBack?.(()=>{if(!stack.length)return false;const previous=stack.pop();tab=previous.tab;buyKind=previous.buyKind;update();if(scroller)scroller.scrollTop=previous.scroll;return true;});
 intro(root,"EVFLOW · MARKETPLACE","Explore EVs","Reference vehicles, accessories and rest cubes. Prices, rentals and areas are examples; named suppliers show dated listings. Requests stay private.");
 const tools=make("div",null,"market-toolbar"),vehicleSelect=select("market-vehicle",[["","All vehicle types"],...TYPES],vehicle),city=select("market-city",[["","All example areas"],...CITIES.filter(x=>x!=="Other area"),"Online supplier"],""),search=input("market-query",query,"search",false);search.placeholder="Search vehicles, accessories or rest cubes";search.setAttribute("aria-label","Search marketplace");
 city.setAttribute("aria-label","Filter by example area");vehicleSelect.setAttribute("aria-label","Filter by vehicle type");location=city.value;
 tools.append(search,vehicleSelect,city,button("My requests & drafts ↗",()=>ctx.showFeature("market-management"),"market-button"));
 const update=()=>{body.replaceChildren();
  const isRest=tab==="buy"&&buyKind==="rest",isParts=tab==="buy"&&buyKind==="parts";vehicleSelect.hidden=city.hidden=isRest;vehicleSelect.value=isParts?partsVehicle:vehicle;for(const b of tabs.children)b.setAttribute("aria-pressed",String(b.dataset.tab===tab));
  tools.hidden=tab==="sale";
  if(tab==="sale"){body.append(make("h2","Offer your vehicle","market-heading"),make("p","Create a local sale or rental draft. Other users cannot see it yet.","market-note"));listingForm(body,ctx,()=>ctx.showFeature("market-management"));return;}
  if(tab==="buy"){
   const toggles=make("div",null,"market-switch");
   [["new","New EV vehicles"],["parts","Spares & accessories"],["rest","Rest cubes"]].forEach(([key,label])=>{const b=button(label,()=>navigate(tab,key),"market-button");b.setAttribute("aria-pressed",String(key===buyKind));toggles.append(b);});body.append(toggles);
  }
  const kind=tab==="buy"?buyKind:tab;const grid=make("div",null,"market-grid");
  if(kind==="parts"){
   const recommendation=make("div",null,"market-preview-link");
   const copy=make("div",null,"market-fit-copy");
   copy.append(make("strong",ownParts?"Parts for "+([profile.brand,profile.model].filter(Boolean).join(" ")||TYPES.find(([key])=>key===profileType)?.[1]||"my EV"):"All parts browsing"),make("p",ownParts?"Filtered by vehicle category and published connector/model evidence where available. Exact part fit must be confirmed.":"Use the category filter to browse the shared catalog. No item is guaranteed compatible.","market-note"));
   const controls=make("div",null,"market-actions");
   if(profileType){
    const mine=button("For my EV",()=>{ownParts=true;partsVehicle=profileType;update();},"market-button");
    mine.setAttribute("aria-pressed",String(ownParts));
    const all=button("Browse all parts",()=>{ownParts=false;partsVehicle="";update();},"market-button");
    all.setAttribute("aria-pressed",String(!ownParts));controls.append(mine,all);
   }
   controls.append(button("View accessory preview ↗",()=>ctx.showFeature("care",{tab:"parts"}),"market-button"));
   recommendation.append(copy,controls);body.append(recommendation);
  }
  if(kind==="rest"){
   const head=make("div",null,"market-preview-link");
   const copy=make("div");copy.append(make("h2","Rest cubes","market-heading"),make("p","Private sleeping capsules and enclosed rest booths for charging hubs, driver lounges and transit facilities.","market-note"));
   head.append(copy);body.append(head,make("p","Confirm commercial site suitability, ventilation, fire safety, emergency exit and professional installation. These are supplier references, not EVFlow stock or room bookings.","market-note"));
  }
  const visible=filterMarket(kind,kind==="rest"?"":location,query,isParts?partsVehicle:vehicle).filter(item=>!isParts||!ownParts||partFit(item,profile)?.match);
  body.append(make("p",visible.length+" catalog "+(visible.length===1?"result":"results")+(kind==="rest"?" · supplier photographs; prices are snapshots. ":" · reference photographs, not confirmed local stock or offers. ")+(kind==="parts"?"Vehicle filters are example categories, not compatibility guarantees.":"") + "","market-note"));
  for(const item of visible)requestCard(item,ctx,grid,null,isParts&&profileType?partFit(item,profile):null);
  if(!visible.length){const empty=make("div","No matches. Explore all areas or change your search.","evflow-empty");empty.append(button("Show all results",()=>{location="";city.value="";query="";search.value="";if(isParts){partsVehicle="";ownParts=false;}else vehicle="";vehicleSelect.value="";update();}));body.append(empty);}
  else body.append(grid);
 };
 for(const [key,label] of groups){const b=button(label,()=>navigate(key),"market-tab");b.dataset.tab=key;tabs.append(b);}
 city.onchange=()=>{location=city.value;update();};vehicleSelect.onchange=()=>{if(tab==="buy"&&buyKind==="parts"){partsVehicle=vehicleSelect.value;ownParts=Boolean(profileType&&partsVehicle===profileType);}else vehicle=vehicleSelect.value;update();};search.oninput=()=>{query=search.value.trim().toLowerCase();update();};
 const legal=make("a","Photo credits & licenses","market-legal");legal.href="/marketplace-photo-credits.html";legal.target="_blank";legal.rel="noopener noreferrer";root.append(tabs,tools,body,legal);container.append(root);update();
}
export function renderMarketManagement(container,ctx){
 const root=make("section",null,"market-module"),content=make("div");
 intro(root,"EVFLOW · PROFILE","Rent & sale management","Manage private offers and inquiries. Nothing is sent to sellers.");
 root.append(button("Explore EVs ↗",()=>ctx.showFeature("explore"),"market-button"),content);container.append(root);
 const draw=()=>{content.replaceChildren();const state=load(ctx);
  const summary=make("div",null,"evflow-summary-grid");for(const [label,value]of [["Vehicle drafts",state.listings.length],["Saved inquiries",state.requests.filter(x=>x.status==="draft").length],["Archived inquiries",state.requests.filter(x=>x.status==="cancelled").length]]){const c=make("div");c.append(make("small",label),make("strong",String(value)));summary.append(c);}content.append(summary,make("h2","My vehicle offers","market-heading"));
  content.append(button("Create new offer",()=>{content.replaceChildren();listingForm(content,ctx,draw);},"market-button market-primary"));
  if(!state.listings.length)content.append(make("div","No offers saved yet. Create a vehicle sale or rental draft.","evflow-empty"));
  for(const listing of state.listings){const card=make("article",null,"market-record");card.append(status("PRIVATE DRAFT · "+(listing.mode==="rent"?"RENT":"SALE")),make("h3",String(listing.brand||"")+" "+String(listing.model||"")),make("p",String(listing.city||"")+" · "+String(listing.year||"")+" · "+String(listing.odometer??"")+" km"),make("strong",money(listing.price)+(listing.mode==="rent"?"/"+listing.unit:"")));
   if(listingPhotos(listing.photos).length)card.append(listingPhotoGallery(listing.photos));
   const row=make("div",null,"market-actions");row.append(button("Edit draft",()=>{content.replaceChildren();listingForm(content,ctx,draw,listing);}),button("Remove draft",()=>{if(!window.confirm("Remove this local vehicle offer?"))return;const latest=load(ctx);latest.listings=latest.listings.filter(x=>x.id!==listing.id);if(save(ctx,latest))draw();}));card.append(row);content.append(card);}
  content.append(make("h2","My saved inquiries & rental requests","market-heading"));
  if(!state.requests.length)content.append(make("div","No inquiries or rental requests saved. Browse Explore EVs to try the workflow.","evflow-empty"));
  for(const request of state.requests){const card=make("article",null,"market-record");card.append(status(request.status==="cancelled"?"ARCHIVED":"LOCAL DRAFT · NOT SENT"),make("h3",String(request.title||"Vehicle inquiry")),make("p",String(request.city||"")+" · "+(request.kind==="rent"?"Rental request":"Purchase inquiry")),make("strong",Number.isFinite(request.quote?.total)?money(request.quote.total)+" sample total":"Quote required"));if(request.kind==="rent"&&request.quote)card.append(make("p",String(request.quote.count)+" "+String(request.quote.unit)+"(s) · illustrative rate"));
   const row=make("div",null,"market-actions");if(request.status!=="cancelled")row.append(button("Archive request",()=>{const latest=load(ctx);latest.requests=latest.requests.map(x=>x.id===request.id?{...x,status:"cancelled"}:x);if(save(ctx,latest))draw();}));
   row.append(button("Delete request",()=>{if(!window.confirm("Delete this local request?"))return;const latest=load(ctx);latest.requests=latest.requests.filter(x=>x.id!==request.id);if(save(ctx,latest))draw();}));card.append(row);content.append(card);
  }
 };draw();
}
