// EVFlow original 3D mesh, independently created. Inspired by a facelift compact
// electric crossover's silhouette; not MG CAD, an exact model, or a repair guide.
// Canvas perspective rendering avoids a WebGL dependency / multi-MB download.
const C={
 paint:[65,139,111],paintDark:[31,79,61],window:[28,48,54],roof:[63,100,92],rubber:[25,31,31],tyre:[35,44,42],rim:[167,183,178],rimDark:[54,67,66],trim:[25,36,34],silver:[170,188,181],light:[210,245,238],red:[175,35,49],battery:[48,107,83],cell:[99,187,149],motor:[100,122,117],copper:[175,107,60],cool:[59,139,143],floor:[38,56,51],orange:[224,123,43]
};
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const unit=a=>scale(a,1/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const groups={shell:[0,1.52,0],floor:[0,.10,0],wheels:[0,-.24,1],battery:[-.18,-.55,0],motor:[.85,.15,0],controller:[-.8,.1,0],thermal:[.38,.75,0]};
const make=()=>[];
function face(f,v,mat,group='shell'){if(v.length>2)f.push({v,mat,group,n:unit(cross(sub(v[1],v[0]),sub(v[2],v[0])))});}
function box(f,[x,y,z],[a,b,c],mat,g){
 const v=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>[x+p[0]*a/2,y+p[1]*b/2,z+p[2]*c/2]);
 for(const p of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])face(f,p.map(i=>v[i]),mat,g);
}
function cylinder(f,[x,y,z],r,depth,mat,g,n=40,axis=2,r2=r){
 const ring=(s,rr)=>Array.from({length:n},(_,i)=>{let a=i*Math.PI*2/n,u=rr*Math.cos(a),v=rr*Math.sin(a);return axis===2?[x+u,y+v,z+s]:axis===0?[x+s,y+u,z+v]:[x+u,y+s,z+v];});
 const a=ring(-depth/2,r),b=ring(depth/2,r2);
 for(let i=0;i<n;i++){let j=(i+1)%n;face(f,[a[i],a[j],b[j],b[i]],mat,g);}
 face(f,a.slice().reverse(),mat,g);face(f,b,mat,g);
}
function mixRows(rows,x){
 let i=rows.findIndex(r=>r[0]>=x);if(i<1)return rows[Math.max(i,0)].slice(1);
 const a=rows[i-1],b=rows[i],t=(x-a[0])/(b[0]-a[0]);
 const smooth=t*t*(3-2*t);
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*smooth);
}
function arch(x){let d=Math.min(Math.abs(x-1.29),Math.abs(x+1.27));return d<.395?.40+Math.sqrt(.395**2-d**2):.40;}
// Ring-based, flowing body panels: front and rear taper, bulging shoulders,
// inset rocker, wheel housings, bonnet and bumper sections.
function body(f){
 const sections=[[-2.09,.61,.82,.56],[-2.01,.72,1.08,.47],[-1.88,.80,1.18,.43],[-1.50,.86,1.23,.41],[-1.1,.87,1.23,.40],[-.30,.855,1.24,.40],[.5,.865,1.24,.40],[1.15,.865,1.20,.42],[1.6,.84,1.12,.45],[1.88,.79,1.02,.47],[2.1,.66,.82,.56]];
 const n=62,m=28,rings=[];
 for(let i=0;i<=n;i++){
  const x=-2.09+(4.19*i/n),[w,hi,lo]=mixRows(sections,x),base=Math.max(lo,arch(x));
  rings.push(Array.from({length:m},(_,j)=>{
   const theta=j*2*Math.PI/m,s=Math.sin(theta),c=Math.cos(theta),z=w*s*(c<-.25?.93:1);
   const y=base+(hi-base)*(c+1)/2;
   // A broad, flatter hood, and fuller vertical flanks.
   return [x,y+Math.max(0,c)*.035,z];
  }));
 }
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const k=(j+1)%m,mat=j>m*.37&&j<m*.63?'paintDark':'paint';face(f,[rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]],mat);
 }
 face(f,rings[0].slice().reverse(),'paintDark');face(f,rings[n],'paintDark');
 // black lower rockers and arches; door creases and flush handles
 for(const s of [-1,1]){
  box(f,[0,.485,s*.823],[1.78,.083,.034],'trim','shell');
  for(const cx of [-1.27,1.29]){
   for(let j=0;j<24;j++){let a=Math.PI*j/24,b=Math.PI*(j+1)/24;
    const p=(angle,r)=>[cx+r*Math.cos(angle),.40+r*Math.sin(angle),s*(.858+.009*Math.sin(angle))];
    face(f,[p(a,.398),p(a,.435),p(b,.435),p(b,.398)],'trim');
   }
  }
  for(const x of [-.56,.55])box(f,[x,.978,s*.834],[.165,.025,.022],'silver','shell');
  // door panel seam follows contour; no outlines on main painted material
  for(const x of [-.37,.73])box(f,[x,.89,s*.838],[.012,.49,.013],'paintDark','shell');
  box(f,[.02,1.14,s*.816],[2.44,.018,.027],'silver','shell');
 }
}
function cabin(f){
 // low SUV roof with rear hatch and angled windshield, distinctly separated from body
 const pts=[[-1.52,.73,1.21,1.32],[-1.32,.73,1.22,1.52],[-.98,.69,1.23,1.70],[-.38,.68,1.23,1.77],[.42,.66,1.23,1.75],[.75,.66,1.23,1.61],[1.08,.72,1.23,1.30]];
 const rings=pts.map(([x,w,l,h])=>[[x,l,-w],[x,l+(h-l)*.40,-w*.98],[x,h-.085,-w*.76],[x,h,-w*.51],[x,h+.012,0],[x,h,w*.51],[x,h-.085,w*.76],[x,l+(h-l)*.40,w*.98],[x,l,w]]);
 for(let i=0;i<rings.length-1;i++)for(let k=0;k<8;k++){
  const mat=k===0||k===1||k===6||k===7?'window':'roof';
  face(f,[rings[i][k],rings[i+1][k],rings[i+1][k+1],rings[i][k+1]],mat);
 }
 face(f,rings[0],'window');face(f,rings.at(-1).slice().reverse(),'window');
 for(const s of [-1,1]){
  // A/B/C pillars frame windows; roof rails and side mirrors
  for(const [x,w,l,h] of pts.filter((_,i)=>[1,3,5].includes(i))){
   face(f,[[x-.035,l,s*(w+.01)],[x+.035,l,s*(w+.01)],[x+.035,h-.065,s*(w*.76+.01)],[x-.035,h-.065,s*(w*.76+.01)]],'trim');
  }
  box(f,[-.17,1.78,s*.43],[1.52,.045,.075],'silver','shell');
  box(f,[.73,1.24,s*.84],[.22,.065,.20],'trim','shell');
  box(f,[.77,1.29,s*.97],[.26,.12,.18],'paint','shell');
 }
}
function lights(f){
 // closed EV nose, low intake, faceted sharp swept-back LED headlamps
 for(let s of [-1,1]){
  face(f,[[2.107,.825,s*.17],[2.06,.88,s*.58],[1.84,1.015,s*.762],[1.95,.92,s*.78],[2.09,.78,s*.53]],'trim');
  face(f,[[2.113,.835,s*.20],[2.066,.895,s*.58],[1.855,1.012,s*.758],[1.91,.978,s*.773],[2.1,.815,s*.56]],'light');
  face(f,[[-2.095,.94,s*.21],[-2.035,1.015,s*.60],[-1.88,1.08,s*.76],[-1.87,.99,s*.79],[-2.04,.90,s*.60]],'red');
  box(f,[2.03,.65,s*.56],[.08,.13,.23],'trim','shell');
 }
 box(f,[2.10,.65,0],[.05,.12,1.04],'trim','shell');
 for(let i=0;i<3;i++)box(f,[2.135,.61+i*.035,0],[.008,.012,.93],'rimDark','shell');
 box(f,[2.11,.49,0],[.07,.08,1.18],'silver','shell');
 box(f,[2.11,.83,0],[.03,.07,.065],'silver','shell');
 box(f,[-2.09,.58,0],[.07,.14,1.19],'trim','shell');
 box(f,[-2.11,.53,0],[.06,.035,1.05],'silver','shell');
}
function wheels(f){
 for(const x of [-1.27,1.29])for(const s of [-1,1]){
  const z=s*.77;
  cylinder(f,[x,.355,z],.348,.225,'rubber','wheels');
  cylinder(f,[x,.355,z+s*.116],.305,.021,'tyre','wheels');
  cylinder(f,[x,.355,z+s*.135],.236,.027,'rimDark','wheels');
  cylinder(f,[x,.355,z+s*.148],.21,.02,'rim','wheels');
  cylinder(f,[x,.355,z+s*.160],.184,.011,'rimDark','wheels');
  for(let i=0;i<5;i++){
   const a=i*Math.PI*2/5;
   const point=(r,t)=>[x+r*Math.cos(a+t),.355+r*Math.sin(a+t),z+s*.171];
   face(f,[point(.058,-.30),point(.185,-.12),point(.219,.105),point(.067,.32)],'rim','wheels');
  }
  cylinder(f,[x,.355,z+s*.18],.052,.018,'silver','wheels');
 }
}
function internals(f){
 box(f,[0,.45,0],[3.52,.12,1.36],'floor','floor');
 for(let x of [-1.28,1.28])cylinder(f,[x,.36,0],.058,1.55,'rimDark','floor',20);
 box(f,[-.12,.49,0],[1.85,.175,1.20],'battery','battery');
 for(let x of [-.82,-.50,-.18,.14,.46])for(let z of [-.38,0,.38])box(f,[x,.59,z],[.26,.08,.29],'cell','battery');
 for(let z of [-.57,.57])box(f,[-.12,.49,z],[1.88,.04,.04],'silver','battery');
 cylinder(f,[1.23,.58,0],.23,.52,'motor','motor',32,2);
 for(let z of [-.22,-.12,-.02,.08,.18])cylinder(f,[1.23,.58,z],.245,.027,'rimDark','motor',32,2);
 cylinder(f,[1.23,.58,.29],.085,.13,'silver','motor');
 box(f,[-.87,.73,0],[.57,.2,.55],'motor','controller');
 for(let i=0;i<7;i++)box(f,[-1.1+i*.075,.86,0],[.025,.045,.52],'rimDark','controller');
 box(f,[1.61,.75,0],[.135,.44,.69],'cool','thermal');
 for(let j=0;j<9;j++)box(f,[1.69,.58+j*.042,0],[.035,.012,.65],'silver','thermal');
 for(let z of [-.35,.35])box(f,[.85,.57,z],[.72,.044,.045],'orange','thermal');
}
function mesh(){let f=make();body(f);cabin(f);lights(f);internals(f);wheels(f);
 // Back-face normals may have arbitrary orientation due to ring direction;
 // choose the visible orientation when lighting each projected face.
 return f;
}
const model=mesh();
export function mountVehicleModel(host,{getProgress=()=>0,reduced=false}={}){
 const canvas=document.createElement("canvas");canvas.className="evf-model-canvas";
 canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Rotating three-dimensional MG ZS EV-inspired illustration, with illustrative separated battery, motor, power electronics and cooling system");
 host.append(canvas);const c=canvas.getContext("2d",{alpha:true});if(!c){canvas.remove();return null;}
 let width=640,height=450,dpr=1,frame=0,disposed=false,visible=true,last=0,start=performance.now(),displayP=0,yaw=.55,prevTime=0;
 function resize(){const r=host.getBoundingClientRect();width=Math.max(200,Math.round(r.width));height=Math.max(145,Math.round(r.height));dpr=Math.min(1.5,window.devicePixelRatio||1);canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.height=height+"px";c.setTransform(dpr,0,0,dpr,0,0);if(reduced)draw(performance.now());}
 function draw(t){
  if(disposed)return;
  const targetP=clamp(Number(getProgress()||0),0,1),dt=prevTime?Math.min(.05,(t-prevTime)/1000):0;prevTime=t;
  displayP=targetP;
  if(!reduced&&targetP<=.001)yaw+=dt*.30;
  const p=Math.min(1,displayP/.62),shellFade=clamp((displayP-.62)/.25,0,1),co=Math.cos(yaw),si=Math.sin(yaw);
  // Orbit around y from a slightly elevated, studio 3/4 perspective.
  const pitch=.33+p*.08,cp=Math.cos(pitch),sp=Math.sin(pitch);
  const targetY=.73+p*.22,zoom=Math.min(width/5.15,height/4.05)*(1-.31*p);
  const light=unit([-.6,1.7,1.2]),fill=unit([1,.9,-.8]);
  function rotate(v){const x=v[0]*co-v[2]*si,z=v[0]*si+v[2]*co,y=v[1];return [x,y*cp-z*sp,y*sp+z*cp];}
  function project(v){const factor=zoom*8/(8-v[2]);return [width/2+v[0]*factor,height*.52-(v[1]-targetY)*factor];}
  c.clearRect(0,0,width,height);
  const shadow=c.createRadialGradient(width/2,height*.78,0,width/2,height*.78,width*.44);shadow.addColorStop(0,"rgba(49,93,73,.28)");shadow.addColorStop(1,"rgba(49,93,73,0)");
  c.save();c.translate(width/2,height*.79);c.scale(1,.27);c.translate(-width/2,-height*.79);c.fillStyle=shadow;c.fillRect(0,0,width,height);c.restore();
  const faces=[];
  for(const f of model){
   if(f.group==="shell"&&shellFade>=1)continue;
   let delta=scale(groups[f.group]??[0,0,0],p);if(f.group==="shell")delta[1]+=.65*shellFade;
   // Wheels spread to their respective sides as chassis separates.
   if(f.group==="wheels")delta=[0,delta[1],Math.sign(f.v[0][2])*.48*p];
   const vs=f.v.map(v=>rotate(add(v,delta)));
   let n=rotate(f.n);const facing=n[2];if(Math.abs(facing)<.01)continue;if(facing<0)n=scale(n,-1);
   const z=vs.reduce((sum,v)=>sum+v[2],0)/vs.length;
   const mat=C[f.mat]??C.paint,shine=(f.mat==="paint"||f.mat==="roof"||f.mat==="window")?Math.pow(Math.max(0,n[1]*.66+n[2]*.74),13)*66:0;
   const lum=.50+.42*Math.max(0,dot(n,light))+.14*Math.max(0,dot(n,fill));
   const rgb=mat.map((x,i)=>Math.round(clamp(x*lum+shine+(i===2?3:0),0,255)));
   faces.push({vs,z,color:"rgb("+rgb.join(",")+")",shell:f.group==="shell"});
  }
  faces.sort((a,b)=>a.z-b.z);
  for(const f of faces){
   c.globalAlpha=f.shell?1-shellFade:1;
   const xy=f.vs.map(project);c.beginPath();c.moveTo(...xy[0]);for(let i=1;i<xy.length;i++)c.lineTo(...xy[i]);c.closePath();c.fillStyle=f.color;c.strokeStyle=f.color;c.lineWidth=.15;c.fill();c.stroke();
  }
  c.globalAlpha=1;
  if(displayP>=.87&&width>=530){
   const labels=[["Battery · 94%","battery",[-.12,.58,0],.08,.74],["Motor · 97%","motor",[1.23,.58,0],.76,.82],["Electronics · 96%","controller",[-.87,.80,0],.075,.35],["Cooling · 92%","thermal",[1.61,.75,0],.76,.39]];
   c.save();c.globalAlpha=1;
   c.font="600 11px system-ui,sans-serif";c.textBaseline="middle";
   for(const [name,g,point,tx,ty] of labels){
    const anchor=project(rotate(add(point,scale(groups[g],p)))),lx=width*tx,ly=height*ty,w=c.measureText(name).width;
    c.strokeStyle="rgba(104,194,156,.85)";c.lineWidth=1;c.beginPath();c.moveTo(anchor[0],anchor[1]);c.lineTo(lx+(tx>.5?0:w+14),ly);c.stroke();
    c.fillStyle="#82dcb1";c.beginPath();c.arc(anchor[0],anchor[1],3,0,Math.PI*2);c.fill();
    c.fillStyle="rgba(16,53,41,.94)";c.beginPath();c.roundRect(lx,ly-12,w+14,24,7);c.fill();
    c.fillStyle="#d5fae4";c.fillText(name,lx+7,ly);
   }
   c.restore();
  }

 }
 function animate(t){if(disposed)return;frame=requestAnimationFrame(animate);if(!visible||document.hidden||t-last<1000/25)return;last=t;draw(t);}
 const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;ro?.observe(host);
 const io=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(e=>{visible=e[0]?.isIntersecting!==false;}):null;io?.observe(host);
 resize();draw(performance.now());if(!reduced)frame=requestAnimationFrame(animate);
 return {draw:()=>draw(performance.now()),dispose:()=>{disposed=true;cancelAnimationFrame(frame);ro?.disconnect();io?.disconnect();canvas.remove();}};
}
