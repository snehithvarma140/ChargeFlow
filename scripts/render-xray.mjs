// Reproduce the illustrative diagnostic cutaway directly from EVFlow's original model.
// It contains no manufacturer geometry or measurements and is not a repair diagram.
import {readFile,writeFile} from 'node:fs/promises';
const modelSource=await readFile(new URL('../public/vehicle-model.mjs',import.meta.url),'utf8');
const {model}=await import('data:text/javascript;base64,'+Buffer.from(modelSource+'\nexport {model};').toString('base64'));
const width=640,height=380,yaw=-2.48,pitch=.44,zoom=96;
const co=Math.cos(yaw),si=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
const rotate=([x,y,z])=>{const a=x*co-z*si,b=x*si+z*co;return[a,y*cp-b*sp,y*sp+b*cp]};
const project=([x,y,z])=>{const factor=zoom*8/(8-z);return[width/2+x*factor,215-(y-.72)*factor]};
const number=v=>Math.round(v*10)/10;
const pt=(p)=>project(rotate(p)).map(number);
const faces=model.map(f=>{const v=f.v.map(rotate);return {...f,v,z:v.reduce((sum,x)=>sum+x[2],0)/v.length,n:rotate(f.n)}}).sort((a,b)=>a.z-b.z);
const path=f=>'M'+f.v.map(p=>project(p).map(number).join(',')).join('L')+'Z';
const shades={floor:'#416357',battery:'#318163',motor:'#56a5a0',controller:'#6b9d9d',thermal:'#488e83',wheels:'#3a5150'};
const wire=f=>`<path d="${path(f)}" fill="none" stroke="#8bcbb8" stroke-opacity=".22" stroke-width=".48"/>`;
const inner=f=>`<path d="${path(f)}" fill="${f.mat==='cell'?'#6dad94':f.mat==='rim'||f.mat==='silver'?'#adcbbe':shades[f.group]||'#567c70'}" fill-opacity="${f.group==='floor'?'.85':'.94'}" stroke="#d0f9e8" stroke-opacity=".62" stroke-width=".52"/>`;
// Transparent body and cabin envelope: both sides visible; actual separate systems stay assembled.
const car=faces.filter(f=>f.group==='shell').map(wire).join('')+faces.filter(f=>f.group!=='shell').map(inner).join('')+faces.filter(f=>f.group==='shell'&&f.z>0).map(f=>`<path d="${path(f)}" fill="${f.mat==='window'?'#67a7a3':'#b0e1cc'}" fill-opacity=".045" stroke="#c5ecde" stroke-opacity=".28" stroke-width=".6"/>`).join('');
const labels=[
 ['Battery pack','SOH · not measured',[-.12,.62,0],19,30,163],
 ['Electric motor','Status · not linked',[1.23,.58,0],444,30,176],
 ['Inverter','Status · not linked',[-.87,.81,0],444,316,176],
 ['Cooling system','Status · not linked',[1.66,.75,0],19,316,171]
];
let connectors='',boxes='';
for(const [title,sub,anchor,x,y,w] of labels){const [a,b]=pt(anchor);const tx=x<320?x+w*.80:x+w*.20,ty=y<100?y+40:y;
 connectors+=`<path d="M${a} ${b} L${tx} ${ty}" fill="none" stroke="#b8efdd" stroke-opacity=".79" stroke-width="1.4"/><circle cx="${a}" cy="${b}" r="8" fill="#8bfad3" opacity=".17"/><circle cx="${a}" cy="${b}" r="3.2" fill="#a2ffe0" stroke="#e1fff3" stroke-width="1.3"/>`;
 boxes+=`<rect x="${x}" y="${y}" width="${w}" height="40" rx="8" fill="#172f2c" stroke="#548578" stroke-width="1"/><text x="${x+9}" y="${y+16}" fill="#e4f8ee" font-family="system-ui,sans-serif" font-weight="650" font-size="14">${title}</text><text x="${x+9}" y="${y+31}" fill="#a0d9c6" font-family="system-ui,sans-serif" font-size="12">${sub}</text>`;
}
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc"><title id="title">EVFlow electric vehicle cutaway</title><desc id="desc">Illustrative transparent SUV showing battery pack, electric motor, inverter and cooling system. No diagnostic readings connected.</desc><defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#75ad9e" stroke-opacity=".12" stroke-width="1"/></pattern><radialGradient id="glow"><stop stop-color="#325c50"/><stop offset="1" stop-color="#102522"/></radialGradient></defs><rect width="640" height="380" fill="url(#glow)"/><rect width="640" height="380" fill="url(#grid)"/><ellipse cx="320" cy="287" rx="224" ry="38" fill="#061d19" opacity=".42"/><g>${car}</g><g>${connectors}${boxes}</g><text x="320" y="15" text-anchor="middle" font-family="system-ui,sans-serif" font-size="8" letter-spacing="1.6" fill="#92c4b0">ILLUSTRATIVE SYSTEMS VIEW</text></svg>`;
await writeFile(process.argv[2]||'/tmp/evflow-xray.svg',svg+'\n');
// For the checked-in WebP: render the SVG at 900px width and encode WebP quality 87.
