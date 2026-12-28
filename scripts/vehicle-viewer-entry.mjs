import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const ASSET='/models/v1/';
const loader=()=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);return l;};
let modelCache;
async function fetchModelData(name,count){
 const chunks=await Promise.all(Array.from({length:count},(_,i)=>fetch(ASSET+name+'-'+i+'.bin').then(r=>{if(!r.ok)throw Error('Vehicle asset unavailable');return r.arrayBuffer();})));
 const total=chunks.reduce((n,b)=>n+b.byteLength,0),out=new Uint8Array(total);
 let offset=0;for(const b of chunks){out.set(new Uint8Array(b),offset);offset+=b.byteLength;}return out.buffer;
}
function data(){if(!modelCache){modelCache=Promise.all([fetchModelData('tesla',6),fetchModelData('chassis',2)]).catch(e=>{modelCache=null;throw e;});}return modelCache;}
const group=()=>new THREE.Group();
function floatAttr(attr){const n=attr.count,s=attr.itemSize,out=new Float32Array(n*s);for(let i=0;i<n;i++){out[i*s]=attr.getX(i);if(s>1)out[i*s+1]=attr.getY(i);if(s>2)out[i*s+2]=attr.getZ(i);if(s>3)out[i*s+3]=attr.getW(i);}return new THREE.BufferAttribute(out,s);}
function flatten(mesh,matrix){
 const g=mesh.geometry.clone();for(const k of ['position','normal','tangent']){const a=g.getAttribute(k);if(a)g.setAttribute(k,floatAttr(a));}
 g.applyMatrix4(matrix);return g;
}
function splitSide(g,side){
 const p=g.getAttribute('position'),idx=g.getIndex(),count=idx?idx.count:p.count,indices=[];
 for(let i=0;i<count;i+=3){const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;const x=(p.getX(a)+p.getX(b)+p.getX(c))/3;if(side*x>=0)indices.push(a,b,c);}
 if(!indices.length)return null;const out=g.clone();out.setIndex(indices);out.clearGroups();return out;
}
function belongs(o,regexp){for(let n=o;n;n=n.parent)if(regexp.test(n.name))return true;return false;}
function normalizer(gltf){
 gltf.scene.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(gltf.scene,true),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
 const scale=4.65/Math.max(size.x,size.z);
 return new THREE.Matrix4().makeScale(scale,scale,scale).multiply(new THREE.Matrix4().makeTranslation(-center.x,-b.min.y,-center.z));
}
function copyExterior(gltf,groups){
 const norm=normalizer(gltf);
 gltf.scene.traverse(obj=>{
  if(!obj.isMesh)return;
  const matrix=norm.clone().multiply(obj.matrixWorld),g=flatten(obj,matrix);
  if(belongs(obj,/^(wheel_rf_dummy|hub_[rl][bf]|wheels(?:\.\d+)?)/i)){
   for(const side of [-1,1]){const out=splitSide(g,side);if(out){const m=new THREE.Mesh(out,obj.material);(side<0?groups.left:groups.right).add(m);}}g.dispose();
  }else groups.body.add(new THREE.Mesh(g,obj.material));
 });
}
function copyChassis(gltf,groups){
 gltf.scene.updateMatrixWorld(true);
 gltf.scene.traverse(obj=>{
  if(!obj.isMesh)return;
  const mat=obj.material,name=mat.name||'';
  if(/^(Tyre|Alloy|Alloy_Dark)$/.test(name))return;
  const g=flatten(obj,obj.matrixWorld);const m=new THREE.Mesh(g,mat);
  if(/Battery_Case|Bolt/.test(name))groups.battery.add(m);
  else if(/Motor_Grey/.test(name))groups.motor.add(m);
  else if(/HV_Orange/.test(name))groups.cooling.add(m);
  else groups.platform.add(m);
 });
 // Illustrative inverter assembly rather than claiming OEM-exact electrical construction.
 const inverterMaterial=new THREE.MeshStandardMaterial({color:0x56616a,metalness:.74,roughness:.32});
 const finMaterial=new THREE.MeshStandardMaterial({color:0x7d9399,metalness:.65,roughness:.30});
 function box(w,h,d,mat,x,y,z){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);return mesh;}
 groups.inverter.add(box(.46,.18,.47,inverterMaterial,-.38,.58,1.25));
 for(let i=0;i<8;i++)groups.inverter.add(box(.03,.04,.38,finMaterial,-.565+i*.052,.685,1.25));
 const coolantMat=new THREE.MeshStandardMaterial({color:0x3b6370,metalness:.55,roughness:.38});
 groups.cooling.add(box(.47,.28,.09,coolantMat,0,.63,-1.91));
 for(let i=0;i<6;i++)groups.cooling.add(box(.45,.018,.10,finMaterial,0,.515+.04*i,-1.91));
}
function batchGroup(group){
 // Preserve the few semantic moving groups while merging material-identical meshes to reduce GPU draw calls.
 const buckets=new Map();for(const obj of group.children){if(!obj.isMesh||Array.isArray(obj.material))continue;const g=obj.geometry;const key=obj.material.uuid+"|"+Boolean(g.index)+"|"+Object.keys(g.attributes).sort().map(k=>{const a=g.attributes[k];return k+":"+a.itemSize+":"+a.array.constructor.name+":"+a.normalized;}).join(",");if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(obj);}
 for(const meshes of buckets.values()){if(meshes.length<2)continue;try{const geoms=meshes.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});const merged=mergeGeometries(geoms,false);for(const g of geoms)g.dispose();if(!merged)continue;
  for(const m of meshes){group.remove(m);m.geometry.dispose();}group.add(new THREE.Mesh(merged,meshes[0].material));
 }catch{}}
}
export async function mountImportedVehicle(host,{getProgress=()=>0,reduced=false,startsDisposed=()=>false,inspect=false}={}){
 let disposed=false,frame=0,visible=true,target=0,phase=0,angle=.15,last=0,renderer;
 const label=host.querySelector('.evf-vehicle-load');
 try{
  const buffers=await data();if(startsDisposed()||!host.isConnected)return null;
  renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:inspect});
  renderer.setPixelRatio(Math.min(1.25,window.devicePixelRatio||1));renderer.setClearColor(0,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.00;renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(35,1,.1,100),root=group();scene.add(root);
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.02);scene.environment=env.texture;pmrem.dispose();room.dispose();
  scene.add(new THREE.HemisphereLight(0xffffff,0x3f6654,1.25));
  const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(4,7,5);scene.add(key);
  const fill=new THREE.DirectionalLight(0xbcebd7,1.05);fill.position.set(-5,3,-4);scene.add(fill);
  const groups={body:group(),left:group(),right:group(),platform:group(),battery:group(),motor:group(),inverter:group(),cooling:group()};
  for(const g of Object.values(groups))root.add(g);
  const l=loader(),[car,chassis]=await Promise.all(buffers.map(b=>l.parseAsync(b,'')));
  if(startsDisposed()||!host.isConnected){renderer.dispose();env.dispose();return null;}
  copyExterior(car,groups);copyChassis(chassis,groups);for(const g of Object.values(groups))batchGroup(g);
  const internal=[groups.platform,groups.battery,groups.motor,groups.inverter,groups.cooling];
  // Clone only the outer shell materials: fading the roof/body must never fade
  // shared wheel or component materials.
  const shellMaterials=new Map();
  groups.body.traverse(o=>{if(o.isMesh){const orig=Array.isArray(o.material)?o.material:[o.material];const copies=orig.map(m=>{if(!shellMaterials.has(m)){const clone=m.clone();shellMaterials.set(m,{clone,opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite});}return shellMaterials.get(m).clone;});o.material=Array.isArray(o.material)?copies:copies[0];}});
  const anchors={};for(const k of ['battery','motor','inverter','cooling'])anchors[k]=new THREE.Box3().setFromObject(groups[k],true).getCenter(new THREE.Vector3());
  // The source motor material covers two separated drive units. Use a real
  // drive-unit surface region instead of their midpoint, which is empty space.
  const motorBoxes=[new THREE.Box3(),new THREE.Box3()];
  const vertex=new THREE.Vector3();
  groups.motor.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.getAttribute('position');o.updateMatrixWorld(true);for(let i=0;i<pos.count;i++){vertex.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);motorBoxes[vertex.z<anchors.motor.z?0:1].expandByPoint(vertex);}});
  const motorAnchors=motorBoxes.filter(b=>!b.isEmpty()).map(b=>b.getCenter(new THREE.Vector3()));
  // The cooling group also contains the routed HV cables. Point to the
  // illustrative heat exchanger, rather than the centre of the entire group.
  anchors.cooling.set(0,.63,-1.91);
  const smooth=(from,to,value)=>THREE.MathUtils.smoothstep(value,from,to);
  const canvas=renderer.domElement;canvas.className='evf-imported-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Rotating detailed Tesla Model 3 body with illustrative separated EV battery, drive motor, inverter and cooling components');
  const stage=document.createElement('div');stage.className='evf-imported-stage';stage.append(canvas);host.replaceChildren(stage);
  // Minimal readable labels, not a wiring/repair diagram.
  const annotation=document.createElement('div');annotation.className='evf-imported-annotations';annotation.hidden=true;
  const ns='http://www.w3.org/2000/svg',lines=document.createElementNS(ns,'svg');lines.setAttribute('class','evf-annotation-lines');lines.setAttribute('aria-hidden','true');annotation.append(lines);
  const marks={};
  for(const [k,t] of [['battery','Battery · 94%'],['motor','Drive motor · 97%'],['inverter','Inverter · 96%'],['cooling','Cooling · 92%']]){
   const span=document.createElement('span');span.dataset.part=k;span.textContent=t;annotation.append(span);
   const path=document.createElementNS(ns,'path'),dot=document.createElementNS(ns,'circle');dot.setAttribute('r','3.5');lines.append(path,dot);marks[k]={span,path,dot};
  }stage.append(annotation);
  function pointToParts(){
   const rect=stage.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
   lines.setAttribute('viewBox','0 0 '+w+' '+h);
   const points=Object.keys(marks).map(k=>{
    const project=a=>groups[k].localToWorld(a.clone()).project(camera);
    const point=k==='motor'&&motorAnchors.length?motorAnchors.map(project).sort((a,b)=>a.z-b.z)[0]:project(anchors[k]);
    return {k,x:(point.x+1)*w/2,y:(1-point.y)*h/2};
   });
   // Match callouts to the closest corners, minimizing leader-line crossings
   // for whatever stationary angle the user reached when they began scrolling.
   const corners=[[0,0],[w,0],[0,h],[w,h]],orders=[];
   function permute(rest,current=[]){if(!rest.length){orders.push(current);return;}for(const i of rest)permute(rest.filter(v=>v!==i),[...current,i]);}
   permute([0,1,2,3]);
   let best=orders[0],cost=Infinity;
   for(const order of orders){const sum=order.reduce((n,slot,i)=>n+Math.hypot(points[i].x-corners[slot][0],points[i].y-corners[slot][1]),0);if(sum<cost){cost=sum;best=order;}}
   points.forEach(({k},i)=>{const slot=best[i],span=marks[k].span;span.style.gridRow=String(1+Math.floor(slot/2));span.style.gridColumn=String(1+slot%2);span.style.justifySelf=slot%2?'end':'start';});
   for(const {k,x,y} of points){
    const mark=marks[k],b=mark.span.getBoundingClientRect(),endX=b.left-rect.left+b.width/2,endY=b.top-rect.top+b.height/2;
    mark.path.setAttribute('d','M '+x+' '+y+' L '+endX+' '+endY);
    mark.dot.setAttribute('cx',x);mark.dot.setAttribute('cy',y);
   }
  }
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.8,64),new THREE.MeshBasicMaterial({color:0x247650,opacity:.09,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.66;scene.add(shadow);
  function resize(){
   const w=stage.clientWidth||320,h=stage.clientHeight||Math.max(145,Math.min(540,Math.round(w*.70)));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw(performance.now(),true);
  }
  function draw(t,force=false){
   if(disposed)return;
   const dt=last?Math.min(.05,(t-last)/1000):.016;last=t;
   target=THREE.MathUtils.clamp(Number(getProgress()||0),0,1);
   if(!force&&target>.001&&target===phase)return;
   // Exact scroll progress keeps the pinned view synchronized even on a fast
   // swipe. Orbit only when fully assembled, and resume on reverse scroll.
   phase=target;const p=phase,spread=smooth(0,.62,p),shellExit=smooth(.62,.87,p);
   if(!reduced&&p<=.001)angle+=dt*.25;
   root.rotation.y=angle;groups.body.position.y=1.14*spread+.75*shellExit;
   groups.body.visible=shellExit<.999;
   for(const {clone,opacity,transparent,depthWrite} of shellMaterials.values()){
    const fading=shellExit>0;
    if(clone.transparent!==(transparent||fading)){clone.transparent=transparent||fading;clone.needsUpdate=true;}
    clone.depthWrite=depthWrite&&!fading;clone.opacity=opacity*(1-shellExit);
   }
   groups.left.position.x=-.63*spread;groups.right.position.x=.63*spread;
   groups.platform.position.y=-.10*spread;groups.battery.position.y=-.36*spread;
   groups.motor.position.y=.16*spread;groups.motor.position.z=-.15*spread;
   groups.inverter.position.y=.34*spread;groups.inverter.position.x=-.23*spread;
   groups.cooling.position.y=.28*spread;groups.cooling.position.z=.12*spread;
   for(const g of internal)g.visible=spread>.035;
   annotation.hidden=p<.87;
   const focus=.60+.36*spread-.34*shellExit,dist=(camera.aspect<1.1?7.7:6.25)+spread*1.20;
   camera.position.set(dist*.86,dist*.43+focus,-dist*.73);camera.lookAt(0,focus,0);
   root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   if(!annotation.hidden)pointToParts();
   renderer.render(scene,camera);
  }
  const ro=new ResizeObserver(resize);ro.observe(stage);const io=new IntersectionObserver(es=>{visible=es[0]?.isIntersecting!==false;});io.observe(stage);
  function loop(t){if(disposed)return;frame=requestAnimationFrame(loop);if(!visible||document.hidden){last=t;return;}if(t-last>=1000/24)draw(t);}
  resize();draw(performance.now(),true);if(!reduced)frame=requestAnimationFrame(loop);
  return {draw:()=>draw(performance.now(),true),dispose:()=>{disposed=true;cancelAnimationFrame(frame);ro.disconnect();io.disconnect();const seen=new Set();scene.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of [].concat(o.material||[])){if(seen.has(m))continue;seen.add(m);for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}}});env.dispose();renderer.dispose();stage.remove();}};
 }catch(err){renderer?.dispose();if(label)label.textContent='Detailed 3D could not load. Showing an illustrative fallback.';throw err;}
}
