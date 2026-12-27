// Independent editorial pages. Manufacturer specifications are reference material,
// not EVFlow vehicle data, and do not imply an OEM partnership.
const brochure="https://dealers.mgmotor.co.in/files/banner_images/349472/978_1734166394_zsev.pdf";
const product="https://www.mgmotor.co.in/vehicles/mgzsev-electric-car-in-india";
const manual="https://www.mgmotor.co.in/emanual-download";
const adas="https://www.mgmotor.co.in/blogs/what-is-adas-in-cars";
const root="/assets/evflow-story/";
const text=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;};
const cards=[
 {
  id:"journey",kicker:"01 / JOURNEY",kind:"EVFlow feature",title:"Go further. Plan smarter.",image:"drive.webp",alt:"Conceptual photograph of an electric crossover travelling on a scenic Indian highway",
  intro:"Start with your destination, not a guess about where to charge. EVFlow uses the journey and your selected vehicle to suggest possible charging stops along the way.",
  facts:[
   ["Plan around your vehicle","Compare journeys and estimated charging needs using the available route and charging information."],
   ["Find an alternative","See another nearby mapped station, so a detour can be considered before your next stop."],
   ["Verify before departure","Mapped locations are real listings; confirm connector compatibility, current access, availability and pricing with the operator."]
  ],cta:"Plan a trip",route:"trip"
 },
 {
  id:"charging",kicker:"02 / CHARGING",kind:"EVFlow feature",title:"Make every charging stop count.",image:"charge.webp",alt:"Conceptual photograph of a modern electric vehicle charging pavilion",
  intro:"Discover charging points, understand what a visit might cost, and organise your time while you wait. The current prototype lets you try the entire workflow without creating an actual reservation or payment.",
  facts:[
   ["Compare the charging options","Select a mapped station, review the information and demonstration charging bays, and choose a sample slot."],
   ["Track a demonstration session","A local timer can show a simulated charging session ending and produce a sample payment receipt for your profile."],
   ["Use your waiting time","Explore the facilities section for available published amenities. Actual facilities, charging availability and booking commitments need operator confirmation."]
  ],cta:"Explore bookings",route:"bookings"
 },
 {
  id:"care",kicker:"03 / CARE",kind:"EVFlow feature",title:"Confidence beyond the road.",image:"care.webp",alt:"Conceptual photograph of an electric SUV at a service workshop",
  intro:"An EV journey is more than charging. EVFlow brings brand-based service discovery, general repair listings and charging locations together on one map.",
  facts:[
   ["Find relevant service points","Use your selected vehicle make and type to identify listed brand service centres; consult nearby general repair shops for conventional jobs."],
   ["Get practical assistance","Review warning explanations and guidance to seek appropriate professional help. High-voltage systems must be handled by qualified technicians."],
   ["Keep service activity together","Save a local demonstration appointment, then mark the example visit completed. Profile history records only what you save on this device."]
  ],cta:"Explore assistance",route:"assistance"
 },
 {
  id:"cockpit",kicker:"04 / DRIVER TECHNOLOGY",kind:"MG ZS EV · India reference",title:"Information where the driver needs it.",image:"v2/cockpit.webp",alt:"Conceptual right-hand-drive electric SUV dashboard; not the actual MG ZS EV interior",
  intro:"The published MG ZS EV India brochure describes a cockpit built around two screens: a driver display for vehicle information and an infotainment screen for navigation and media.",
  facts:[
   ["10.1-inch infotainment and 7-inch driver display","MG lists both screen sizes on Executive, Excite Pro, Exclusive Plus and Essence. The media system supports Bluetooth and steering-wheel controls; the brochure also lists five USB connections, two of them Type-C."],
   ["Phone integration by trim","Executive lists wired Android Auto and Apple CarPlay; Excite Pro, Exclusive Plus and Essence list wireless versions. Wireless phone charging is separately listed for Exclusive Plus and Essence."],
   ["MG i-SMART connected functions","The brochure lists connected-car capabilities such as vehicle status checks, locating the car, remote cabin climate and charging notifications. Those belong to MG's own service and depend on its setup, connectivity and terms."]
  ],note:"EVFlow has no live connection to MG i-SMART, dashboard sensors, the digital key, or the vehicle controls. It does not replicate or control the vehicle display.",links:[[product,"MG India vehicle page"],[brochure+"#page=26","MG brochure · infotainment"],[brochure+"#page=27","MG brochure · connected car"]]
 },
 {
  id:"cabin",kicker:"05 / INTERIOR & TRAVEL",kind:"MG ZS EV · India reference",title:"Comfort for everyone on board.",image:"v2/cabin.webp",alt:"Conceptual higher-trim electric SUV passenger cabin with ivory seating and panoramic glass roof; not actual MG photography",
  intro:"The MG ZS EV is a five-seat electric crossover. Its India-market brochure describes different front- and rear-passenger amenities according to the variant.",
  facts:[
   ["Room to travel","Every listed variant gets a rear seat that folds in a 60:40 ratio, a rear centre armrest with storage, adjustable headrests and rear climate vents. The split seat gives flexibility between luggage and passengers."],
   ["Front seat and cabin climate","Automatic air conditioning and a fine-particle filter are listed across the range. Exclusive Plus and Essence add six-way power adjustment for the driver's seat and wireless phone charging."],
   ["Trim-specific materials and storage","Executive and Excite Pro are listed with fabric seats. Exclusive Plus and Essence offer the brochure's leather-trimmed seating description and the dual-tone ivory interior theme. Panoramic roof, parcel shelf and luggage net are listed from Excite Pro upward."]
  ],note:"Interior illustration shows a higher-trim-inspired design, not a photograph of a specific MG variant. The brochure's equipment list and the exact car's model year determine actual fitment.",links:[[brochure+"#page=24","MG brochure · interior"],[brochure+"#page=25","MG brochure · comfort"],[product,"MG India vehicle page"]]
 },
 {
  id:"systems",kicker:"06 / ELECTRIC SYSTEMS & SAFETY",kind:"MG ZS EV · India reference",title:"Understand the electric foundations.",image:"v2/systems.webp",alt:"Illustrative EV battery and motor in an automotive engineering studio; not actual MG service parts or repair data",
  intro:"The India-market MG ZS EV uses a 50.3 kWh high-voltage battery and permanent-magnet synchronous motor according to the published MG technical brochure. It is a useful reference for understanding why electric-vehicle service is different from conventional vehicle maintenance.",
  stats:[["50.3 kWh","Published battery capacity"],["461 km","MG-certified range"],["280 Nm","Published peak torque"]],
  facts:[
   ["Power and charging","MG specifies 176.75 PS peak output, Type 2 / CCS charging and supports AC and DC charging. Certified range is a test figure, not the distance your car will necessarily achieve. Speed, terrain, traffic, temperature and battery condition matter."],
   ["Base safety equipment","The brochure lists six airbags, electronic stability control, tyre-pressure monitoring, disc brakes on both axles and ISOFIX child-seat anchors across all four variants. Exclusive Plus and Essence add a 360-degree camera."],
   ["Driver assistance on Essence","MG's India information identifies its Level 2 ADAS suite on Essence, including adaptive cruise control, lane assistance and automatic emergency braking. The driver must continuously supervise; this is not autonomous driving."]
  ],note:"These are manufacturer-published specifications, not a live health assessment or an exact parts diagram. Never open or work on a high-voltage battery. Use the owner's manual and qualified MG service centre for faults.",links:[[brochure+"#page=23","MG brochure · specifications"],[brochure+"#page=26","MG brochure · safety"],[adas,"MG India · ADAS by model"],[manual,"MG owner's manuals"]]
 }
];
export function getMGStoryCards(){return cards.map(c=>({...c,facts:c.facts.map(x=>x.slice()),links:c.links?.map(x=>x.slice()),stats:c.stats?.map(x=>x.slice())}));}
export function renderMGStory(container,profile,{openFeature}={}){
 const article=text("section","mgstory");
 article.setAttribute("aria-label","EVFlow features and MG ZS EV reference");
 const head=text("header","mgstory-intro");
 head.append(text("span","mgstory-kicker","EVFLOW / EVERY JOURNEY"),text("h2","mgstory-main-title","Beyond the charging point."),text("p","mgstory-lead","Explore the EVFlow journey, then get to know the MG ZS EV through its official India-market specifications."));
 const status=text("p","mgstory-disclaimer","The last three sections describe MG ZS EV reference information, not the visual 3D demo’s exact model or your selected vehicle’s live systems. Specifications and features vary by variant and model year. No OEM integration or partnership is implied.");
 head.append(status);article.append(head);
 const contents=text("nav","mgstory-nav");contents.setAttribute("aria-label","Story sections");
 for(const c of cards){const a=text("a","mgstory-anchor",c.kicker.replace(/^\d+ \/ /,""));a.href="#mgstory-"+c.id;contents.append(a);}article.append(contents);
 for(const c of cards){
  const section=text("article","mgstory-panel");section.id="mgstory-"+c.id;section.setAttribute("aria-labelledby","mgstory-title-"+c.id);
  const media=text("figure","mgstory-media"),im=document.createElement("img");
  im.src=root+c.image;im.alt=c.alt;im.width=c.image.startsWith("v2/")?680:520;im.height=c.image.startsWith("v2/")?680:782;im.loading="lazy";im.decoding="async";media.append(im,text("figcaption","mgstory-caption","Original conceptual illustration · not an official vehicle or location photograph"));
  const copy=text("div","mgstory-copy"),top=text("div","mgstory-top");top.append(text("span","mgstory-kicker",c.kicker),text("span","mgstory-tag",c.kind));copy.append(top);
  const title=text("h3","mgstory-title",c.title);title.id="mgstory-title-"+c.id;copy.append(title,text("p","mgstory-body",c.intro));
  if(c.stats){
   const stats=text("dl","mgstory-stats");
   for(const [value,label] of c.stats){const tile=text("div","mgstory-stat");tile.append(text("dt",null,label),text("dd",null,value));stats.append(tile);}copy.append(stats);
  }
  const facts=text("ul","mgstory-facts");
  for(const [label,body] of c.facts){const li=text("li");li.append(text("strong","mgstory-fact-label",label),text("p","mgstory-fact-body",body));facts.append(li);}copy.append(facts);
  if(c.note)copy.append(text("p","mgstory-note",c.note));
  if(c.cta&&typeof openFeature==="function"){
   const button=text("button","mgstory-button",c.cta+" ↗");button.type="button";button.onclick=()=>openFeature(c.route);copy.append(button);
  }
  if(c.links){const links=text("div","mgstory-links");links.append(text("span",null,"Official sources:"));for(const [href,label] of c.links){const a=text("a",null,label+" ↗");a.href=href;a.target="_blank";a.rel="noopener noreferrer";links.append(a);}copy.append(links);}
  section.append(media,copy);article.append(section);
 }
 article.append(text("p","mgstory-footer","Specifications reference MG Motor India’s published product page and brochure checked on 27 December 2026; confirm your exact car’s trim and model year with MG. All visual imagery is independently created for EVFlow."));
 container.append(article);
}
