'use strict';
const marks=Array.from('ABCDEFGHJKLMNPQRSTUVWXYZ123456789★♥◆▲✚●☀♦≡✿♫☾');
const tau=Math.PI*2;
function mix(rgb,amt){
 return 'rgb('+rgb.map(v=>Math.round(amt<0?v*(1+amt):v+(255-v)*amt)).join(',')+')';
}
function star(ctx,x,y,r,color='#fff'){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);
 ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-1);
 for(let j=0;j<4;j++){ctx.quadraticCurveTo(.12,-.12,1,0);ctx.rotate(Math.PI/2)}
 ctx.fill();ctx.restore();
}
// Round brilliant-cut resin drill. The three offset rings share vertices.
// Each lighting phase changes the incidence and specular response of the faces.
function gem(ctx,x,y,r,col,phase=0){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);
 const tilt=tau*phase,light=3.98+Math.sin(tilt)*.94;
 function disc(rad,fill){
  ctx.beginPath();ctx.arc(0,0,rad,0,tau);ctx.fillStyle=fill;ctx.fill();
 }
 const bevel=ctx.createLinearGradient(-.62,-.8,.58,.84);
 [ [0,.9],[.16,.22],[.52,-.17],[.8,-.52],[.96,-.27],[1,.08] ].forEach(([p,v])=>bevel.addColorStop(p,mix(col,v)));
 disc(1,bevel);disc(.92,mix(col,-.1));
 function face(points,fill){
  ctx.beginPath();for(const [a,b] of points)ctx.lineTo(a,b);ctx.closePath();
  ctx.fillStyle=ctx.strokeStyle=fill;ctx.lineWidth=.009;ctx.stroke();ctx.fill();
 }
 const count=12,step=tau/count,point=(r,i)=>[r*Math.cos(i*step),r*Math.sin(i*step)];
 for(let i=0;i<count;i++){
  const a=point(.931,i),b=point(.931,i+1),c=point(.68,i-.5),d=point(.68,i+.5),
        e=point(.456,i),f=point(.456,i+1);
  const ang=i*step-light,shine=Math.cos(ang),glint=Math.max(0,Math.cos(tilt+i*2.39))**12;
  const bright=v=>mix(col,Math.max(-.63,Math.min(.98,v)));
  face([a,b,d],bright(.32*Math.cos(ang+.25)-.13+.14*Math.sin(i*4+tilt)));
  face([c,a,d],bright(-.06+.29*shine+.16*Math.cos(i*4-tilt)+glint*.56));
  face([c,d,e],bright(.03+.18*shine+.25*Math.sin(i*3+tilt)));
  face([d,f,e],bright(.09-.18*shine+.23*Math.cos(i*4-tilt)+.36*glint));
 }
 const table=ctx.createLinearGradient(-.25,-.4,.32,.4);
 table.addColorStop(0,mix(col,.48+.14*Math.cos(tilt)));table.addColorStop(.46,mix(col,.12));
 table.addColorStop(.47,mix(col,.055));table.addColorStop(1,mix(col,-.05));
 face(Array.from({length:count},(_,i)=>point(.46,i)),table);
 ctx.rotate(light);
 const spec=ctx.createRadialGradient(.73,0,0,.73,0,.37);
 spec.addColorStop(0,'#fffffff2');spec.addColorStop(.4,'#ffffff77');spec.addColorStop(1,'#ffffff00');
 disc(.98,spec);
 ctx.lineCap='round';ctx.lineWidth=.044;ctx.beginPath();ctx.arc(0,0,.88,-.39,.19);ctx.strokeStyle='#ffffffd9';ctx.stroke();
 ctx.restore();
}
function decoration(c){
 const g=c.getContext('2d');g.scale(2,2);
 for(const [x,y,r,col] of [[48,30,12,[182,92,251]],[171,75,11,[255,95,160]],[63,86,8,[46,179,241]],[157,17,7,[255,170,16]],[197,40,5,[102,77,252]],[24,70,5,[247,98,173]]]){
  g.save();g.fillStyle='#6117b841';g.shadowColor='#522c9677';g.shadowBlur=8;g.shadowOffsetY=3;g.beginPath();g.arc(x,y,r,0,tau);g.fill();g.restore();
  gem(g,x,y,r,col);
 }
 star(g,43,61,9,'#ffb229');star(g,165,44,10,'#a479ff');star(g,79,11,6,'#a479ff');star(g,187,86,5,'#ffad17');star(g,27,19,4,'#b17cf5');
}
function spriteSheet(palette){
 // A single canvas atlas avoids drawing the facets separately at every zoom.
 const size=80,steps=16,c=canvas(size*(steps+3),size*palette.length),g=c.getContext('2d');
 palette.forEach((col,row)=>{
  let y=(row+.5)*size;
  for(let j=0;j<steps;j++)gem(g,(j+3.5)*size,y,.473*size,col,j/steps);
  for(let j=0;j<3;j++){
   const x=(j+.5)*size;
   g.fillStyle=mix(col,.26);g.fillRect(x-40,y-40,80,80);
   g.beginPath();g.arc(x,y,37.5,0,tau);g.fillStyle=j===2?'#fff':mix(col,.05);g.fill();
   const dark=col[0]*.299+col[1]*.587+col[2]*.114>152;
   g.lineWidth=j===2?6:2.4;g.strokeStyle=j===2?'#231342':dark?'#34264666':'#ffffff8c';g.stroke();
   if(j===2){g.beginPath();g.arc(x,y,30,0,tau);g.strokeStyle='#9955ff';g.lineWidth=4;g.stroke()}
   if(j){
    g.textAlign='center';g.textBaseline='middle';g.font='bold 38px Arial,sans-serif';
    g.fillStyle=j===2?'#2d1352':dark?'#242039':'white';g.fillText(marks[row],x,y+2,49);
   }
  }
 });
 return c;
}
