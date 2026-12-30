'use strict';
// Downsample before clustering so a whole cell contributes to the colour.
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function sample(image,w,h){
 const c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
 ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,w,h);return c;
}
const MAX_CELLS=50000, COLOR_LIMIT=64;
function dimensions(ratio,target=15000){
 // Work in long/short sides so rotating the photo just swaps the result.
 const aspect=Math.max(ratio,1/ratio);
 const ideal=Math.min(4096/aspect,Math.sqrt(target/aspect));
 let best=Infinity,w=1,h=1;
 // Prefer an exact ratio near the requested count. Each side must contain
 // whole diamonds, so compare neighbouring rows instead of rounding twice.
 const radius=Math.max(1,Math.ceil(ideal*.025));
 for(let rows=Math.max(1,Math.floor(ideal)-radius);rows<=Math.ceil(ideal)+radius;rows++){
  const limit=Math.min(4096,Math.floor(MAX_CELLS/rows),target);
  if(rows>limit)break;
  const cols=Math.min(limit,Math.max(rows,Math.round(rows*aspect)));
  const countError=Math.abs(cols*rows-target)/target;
  const ratioError=Math.abs(cols/rows/aspect-1);
  const score=ratioError+countError*countError;
  if(score<best){best=score;w=cols;h=rows}
 }
 return ratio<1?{w:h,h:w}:{w,h};
}
function validGrid(w,h,palette){
 const channel=t=>Number.isInteger(t)&&t>=0&&t<256;
 return Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w*h<=MAX_CELLS&&
  w<=16384&&h<=16384&&Array.isArray(palette)&&palette.length>0&&palette.length<=COLOR_LIMIT&&
  palette.every(c=>Array.isArray(c)&&c.length===3&&c.every(channel));
}
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4);
function perceptual(r,g,b){
 const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b);
 const m=Math.cbrt(.2119035*r+.68069955*g+.10739696*b);
 const s=Math.cbrt(.08830246*r+.28171884*g+.6299787*b);
 return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.4285922*m+.4505937*s,.02590404*l+.78277177*m-.80867577*s];
}
function dist(a,b){
 return (a[0]-b[0])**2+1.5*((a[1]-b[1])**2+(a[2]-b[2])**2);
}
function toPattern(image,target=15000,colorCount=COLOR_LIMIT,ratio=image.width/image.height){
 // Zero uses the available resolution and keeps only naturally occurring shades.
 if(!target)target=Math.min(MAX_CELLS,image.width*image.height);
 const k=Math.min(colorCount||COLOR_LIMIT,COLOR_LIMIT);
 const {w,h}=dimensions(ratio,target);
 const data=sample(image,w,h).getContext('2d').getImageData(0,0,w,h).data;
 const n=w*h,pts=[],nearest=new Float64Array(n).fill(Infinity),centers=[],cells=new Uint8Array(n);
 for(let i=0;i<n;i++)pts.push(perceptual(linear[data[4*i]],linear[data[4*i+1]],linear[data[4*i+2]]));
 // Seed widely separated colours, then optimise for their frequency in the work.
 let next=0;
 while(centers.length<k){
  const c=pts[next];centers.push(c);let max=0;
  for(let i=0;i<n;i++){
   const d=nearest[i]=Math.min(nearest[i],dist(pts[i],c));
   if(d>max){max=d;next=i}
  }
  if(!max)break;
 }
 let groups;
 for(let round=0;round<12;round++){
  groups=centers.map(()=>[0,0,0,0,0,0,0]);let changed=0;
  for(let i=0;i<n;i++){
   let best=Infinity,idx=0;
   const p=pts[i];
   for(let j=0;j<centers.length;j++){const d=dist(p,centers[j]);if(d<best){best=d;idx=j}}
   if(idx!==cells[i])changed++;
   cells[i]=idx;
   const g=groups[idx];g[6]++;
   for(let j=0;j<3;j++){g[j]+=p[j];g[j+3]+=data[4*i+j]}
  }
  if(!changed)break;
  groups.forEach((g,j)=>{if(g[6])centers[j]=g.slice(0,3).map(v=>v/g[6])});
 }
 const palette=[],remap=[];
 groups.map((g,i)=>({i,count:g[6],rgb:g.slice(3,6).map(v=>Math.round(v/g[6]))}))
  .filter(c=>c.count).sort((a,b)=>b.count-a.count).forEach(({i,rgb})=>{
   let idx=palette.findIndex(p=>p.join()===rgb.join());
   if(idx<0)idx=palette.push(rgb)-1;
   remap[i]=idx;
  });
 const grid=cells.map(i=>remap[i]);
 // With an explicit count, even a flat photo can use the requested palette.
 // Subdivide broad areas into adjacent shades, keeping each symbol usable.
 if(colorCount&&palette.length<k){
  const used=new Set(palette.map(c=>c.join()));
  const groups=palette.map(()=>[]);
  grid.forEach((v,i)=>groups[v].push(i));
  while(palette.length<k){
   const largest=groups.reduce((a,b)=>a.length>=b.length?a:b);
   if(largest.length<2)break;
   const source=palette[grid[largest[0]]];
   // The 64 offsets below always include an unused shade.
   let shade;
   for(let i=1;i<64;i++){
    shade=source.map((v,j)=>v+((i>>(j*2))&3)*(v>127?-1:1));
    if(!used.has(shade.join()))break;
   }
   const part=largest.splice(Math.ceil(largest.length/2));
   part.forEach(i=>grid[i]=palette.length);
   groups.push(part);palette.push(shade);used.add(shade.join());
  }
 }
 return {w,h,palette,cells:grid,done:new Uint8Array(n),selected:0,undo:[]};
}
function patternPreview(p){
 const c=canvas(p.w,p.h),ctx=c.getContext('2d'),img=ctx.createImageData(p.w,p.h);
 p.cells.forEach((v,i)=>{img.data.set(p.palette[v],i*4);img.data[4*i+3]=255});
 ctx.putImageData(img,0,0);return c.toDataURL();
}
