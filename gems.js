'use strict';
const marks=Array.from('ABCDEFGHJKLMNPQRSTUVWXYZ123456789★♥◆▲✚●☀♦≡✿♫☾■☂♣♠∞ΩΣπ@#%&?÷£§ΨЖ€').map(s=>/[☀♥♦☂♣♠]/.test(s)?s+'\uFE0E':s);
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
// The same square table and twelve facets as the WebGL cut.
// Used by palette previews, Replay and the Canvas 2D fallback.
function squareGem(ctx,x,y,r,col,phase=0){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r);
 ctx.beginPath();ctx.rect(-1,-1,2,2);ctx.clip();
 const theta=tau*phase,lamp=3.98+.94*Math.sin(theta);
 const lx=Math.cos(lamp),ly=Math.sin(lamp);
 const a=[.53,-.53],b=[.53,.53],tip=[.94,0],lo=[.94,-.94],hi=[.94,.94];
 const facets=[[a,b,tip],[a,tip,lo],[b,tip,hi]];
 function face(points,fill){
  ctx.beginPath();for(const [u,v] of points)ctx.lineTo(u,v);
  ctx.closePath();ctx.fillStyle=ctx.strokeStyle=fill;ctx.lineWidth=.009;
  ctx.stroke();ctx.fill();
 }
 ctx.fillStyle=mix(col,0);ctx.fillRect(-1,-1,2,2);
 for(let side=0;side<4;side++){
  const normal=side*tau/4;
  const offset=1.7*Math.cos(normal)+3.8*Math.sin(normal);
  ctx.save();ctx.rotate(normal);
  face([lo,[1,-1],[1,1],hi],mix(col,-.1+.46*Math.cos(normal-lamp)+.11*Math.sin(theta+offset)));
  facets.forEach((pts,j)=>{
   const sign=j===0?0:j===1?-1:1;
   const orientation=offset+sign*(2.1*Math.cos(normal)-.91*Math.sin(normal));
   const facet=Math.abs(sign);
   const shift=theta+2.39*facet+orientation,flash=Math.max(0,Math.cos(shift))**18;
   const response=Math.cos(normal+sign*.51-lamp);
   const value=-.08+.32*response+.18*Math.cos(facet*3.13+orientation*1.3)+.15*Math.sin(shift*2)+.48*flash;
   face(pts,mix(col,Math.max(-.61,Math.min(.95,value))));
  });
  ctx.restore();
 }
 const table=ctx.createLinearGradient(-.38,-.57,.38,.57);
 table.addColorStop(0,mix(col,.42+.11*Math.cos(theta)));
 table.addColorStop(.46,mix(col,.13));table.addColorStop(.47,mix(col,.05));table.addColorStop(1,mix(col,-.085));
 const top=[[-.53,-.53],a,b,[-.53,.53]];
 face(top,table);
 const sheen=ctx.createLinearGradient(-.56,-.83,.56,.83),at=.5+.38*Math.sin(theta);
 sheen.addColorStop(at-.12,'#effaff00');sheen.addColorStop(at,'#effaff20');sheen.addColorStop(at+.12,'#effaff00');
 face(top,sheen);
 const radius=.77/Math.max(Math.abs(lx),Math.abs(ly)),u=lx*radius,v=ly*radius;
 const glow=ctx.createRadialGradient(u,v,0,u,v,.43);
 glow.addColorStop(0,'#ffffffe2');glow.addColorStop(.4,'#ffffff77');glow.addColorStop(1,'#ffffff00');
 ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);
 ctx.strokeStyle='#ffffff2e';ctx.lineWidth=.022;ctx.strokeRect(-.945,-.945,1.89,1.89);
 ctx.restore();
}
function previewGem(ctx,x,y,r,col,phase){
 if(prefs.square)squareGem(ctx,x,y,r,col,phase);
 else gem(ctx,x,y,r,col,phase);
}
function decoration(c){
 const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.save();g.scale(2,2);
 for(const [x,y,r,col] of [[48,30,12,[182,92,251]],[171,75,11,[255,95,160]],[63,86,8,[46,179,241]],[157,17,7,[255,170,16]],[197,40,5,[102,77,252]],[24,70,5,[247,98,173]]]){
  g.save();g.fillStyle='#6117b841';g.shadowColor='#522c9677';g.shadowBlur=8;g.shadowOffsetY=3;g.beginPath();if(prefs.square)g.rect(x-r,y-r,2*r,2*r);else g.arc(x,y,r,0,tau);g.fill();g.restore();
  previewGem(g,x,y,r,col);
 }
 star(g,43,61,9,'#ffb229');star(g,165,44,10,'#a479ff');star(g,79,11,6,'#a479ff');star(g,187,86,5,'#ffad17');star(g,27,19,4,'#b17cf5');
 g.restore();
}
function spriteSheet(palette){
 // A single canvas atlas avoids drawing the facets separately at every zoom.
 const size=80,steps=16,c=canvas(size*(steps+3),size*palette.length),g=c.getContext('2d');
 palette.forEach((col,row)=>{
  let y=(row+.5)*size;
  for(let j=0;j<steps;j++)previewGem(g,(j+3.5)*size,y,(prefs.square ? .5 : .473)*size,col,j/steps);
  for(let j=0;j<3;j++){
   const x=(j+.5)*size;
   g.fillStyle='#f8f8f8';g.fillRect(x-40,y-40,80,80);
   g.beginPath();if(prefs.square)g.rect(x-37,y-37,74,74);else g.arc(x,y,37.5,0,tau);
   g.fillStyle=j===2?'#fff':'#eeeeee';g.fill();

   g.lineWidth=j===2?6:2.4;g.strokeStyle=j===2?'#231342':'#c3c3c3';g.stroke();
   if(j===2){g.beginPath();if(prefs.square)g.rect(x-30,y-30,60,60);else g.arc(x,y,30,0,tau);g.strokeStyle='#9955ff';g.lineWidth=4;g.stroke()}
   if(j){
    g.textAlign='center';g.textBaseline='middle';g.font='bold 38px Arial,"Apple Symbols","DejaVu Sans",sans-serif';
    g.fillStyle=j===2?'#2d1352':'#595959';g.fillText(marks[row],x,y+2,49);
   }
  }
 });
 return c;
}
