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
function dimensions(ratio) {
 let w=Math.max(1,Math.round(Math.sqrt(15000*ratio)));
 let h=Math.max(1,Math.round(Math.sqrt(15000/ratio)));
 if(w>h)w=Math.round(15000/h);else h=Math.round(15000/w);
 return {w,h};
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
function toPattern(image,k=36){
 const {w,h}=dimensions(image.width/image.height);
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
 return {w,h,palette,cells:cells.map(i=>remap[i]),done:new Uint8Array(n),selected:0,undo:[]};
}
function patternPreview(p){
 const c=canvas(p.w,p.h),ctx=c.getContext('2d'),img=ctx.createImageData(p.w,p.h);
 p.cells.forEach((v,i)=>{img.data.set(p.palette[v],i*4);img.data[4*i+3]=255});
 ctx.putImageData(img,0,0);return c.toDataURL();
}
