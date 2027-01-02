'use strict';
// Replay uses an independent canvas. Never modify the live grid, history or camera.
const replay=(()=>{
 const dialog=$('movie'),sheet=$('movieCanvas'),toggle=$('moviePlay'),timeline=$('timeline');
 const duration=30000;
 let frame=0,elapsed=0,startTime=0,running=false,session=null;
 function fitMovie(){
  if(!session)return;
  const {w,h}=session,box=sheet.parentElement;
  const scale=Math.min(box.clientWidth/w,box.clientHeight/h);
  sheet.style.width=w*scale+'px';sheet.style.height=h*scale+'px';
 }
 new ResizeObserver(fitMovie).observe(sheet.parentElement);
 function makeSheet(p){
  // Paint tiny pre-rendered facets once per color and lighting angle.
  const {w,h,palette}=p,cells=(p.ink||p.cells).slice(),order=p.undo.slice();
  const tile=Math.max(1,Math.min(64,Math.floor(2048/Math.max(w,h))));
  // Cache only small pixel tiles, never a frame for each placement.
  const stamp=canvas(tile,tile),g=stamp.getContext('2d',{willReadFrequently:true});
  const tiles=palette.map(rgb=>Array.from({length:4},(_,k)=>{
   g.fillStyle=tile<4||prefs.square?'rgb('+rgb.join(',')+')':mix(rgb,-.26);g.fillRect(0,0,tile,tile);
   if(tile>=4)previewGem(g,tile/2,tile/2,(prefs.square ? .5 : .473)*tile,rgb,k/4);
   return g.getImageData(0,0,tile,tile);
  }));
  sheet.width=w*tile;sheet.height=h*tile;
  const ctx=sheet.getContext('2d',{alpha:false,willReadFrequently:true});
  let drawn=0;
  function clear(){
   drawn=0;ctx.fillStyle='#f6f5f9';ctx.fillRect(0,0,sheet.width,sheet.height);
   if(tile>=4){
    const dot=canvas(tile,tile),d=dot.getContext('2d');
    d.beginPath();if(prefs.square)d.rect(.5,.5,tile-1,tile-1);else d.arc(tile/2,tile/2,tile*.435,0,tau);
    d.fillStyle='#e7e5ed';d.fill();ctx.fillStyle=ctx.createPattern(dot,'repeat');
    ctx.fillRect(0,0,sheet.width,sheet.height);
   }
  }
  function reveal(count){
   while(drawn<count){
    const i=order[drawn++],phase=(Math.imul(i,2654435761)>>>30);
    ctx.putImageData(tiles[cells[i]][phase],(i%w)*tile,Math.floor(i/w)*tile);
   }
  }
  clear();
  return {w,h,clear,reveal,total:order.length};
 }
 function button(){
  const ended=elapsed>=duration;
  toggle.innerHTML=icon(ended?'again':running?'pause':'play');
  toggle.setAttribute('aria-label',ended?'Replay again':running?'Pause':'Resume');
 }
 function tick(now){
  if(!session||!running)return;
  elapsed=clamp(now-startTime,0,duration);
  const n=session.total;
  session.reveal(elapsed===duration?n:Math.min(n-1,Math.floor(n*elapsed/duration)+1));
  timeline.value=elapsed;
  const time='0:'+String(Math.floor(elapsed/1000)).padStart(2,'0')+' / 0:30';
  if($('movieTime').textContent!==time)$('movieTime').textContent=time;
  if(elapsed<duration)frame=requestAnimationFrame(tick);
  else{running=false;button()}
 }
 function pause(){
  cancelAnimationFrame(frame);running=false;button();
 }
 function play(){
  if(elapsed>=duration){session.clear();elapsed=0}
  startTime=performance.now()-elapsed;running=true;button();tick(startTime+elapsed);
 }
 function close(){
  pause();session=null;sheet.width=sheet.height=1;
  if(dialog.open)dialog.close();
 }
 toggle.onclick=()=>{if(session){if(running)pause();else play()}};
 $('movieClose').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause()});
 window.addEventListener('pagehide',close);
 function open(p){
  if(dialog.open||!canReplay(p))return;
  finale.stop();touches.clear();resetPen();
  $('movieName').textContent=artTitle(p);
  elapsed=0;session=makeSheet(p);dialog.showModal();fitMovie();play();
 }
 return {open,close};
})();

// Synthesize a rising hiss, a low report and scattered crackles locally.
// The audio context and particles exist only during the finale.
function fireworkAudio(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return null;
 const ctx=new Audio(),rate=ctx.sampleRate;
 const resume=()=>{if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{})};
 resume();
 // On iPad a stylus may place the final stone before audio is unlocked.
 for(const type of ['pointerup','touchend'])document.addEventListener(type,resume,true);
 const make=seconds=>ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
 const hiss=make(.59),boom=make(1.7);
 const a=hiss.getChannelData(0),b=boom.getChannelData(0);
 let low=0,mid=0;
 for(let i=0;i<a.length;i++){
  const t=i/rate,n=Math.random()*2-1;
  mid+=.36*(n-mid);
  a[i]=Math.sin(Math.PI*i/a.length)*(.17*mid+.035*Math.sin(tau*(620*t+760*t*t)));
 }
 for(let i=0;i<b.length;i++){
  const t=i/rate,n=Math.random()*2-1;
  low+=.032*(n-low);mid+=.2*(n-mid);
  b[i]=Math.min(1,t*900)*(low*2.7*Math.exp(-3.4*t)+mid*.46*Math.exp(-12*t)+
   .36*Math.sin(tau*(47*t+3.8*(1-Math.exp(-35*t))))*Math.exp(-8*t));
 }
 for(let k=0;k<95;k++){
  const at=Math.floor((.1+Math.random()*1.23)*rate),volume=.19*Math.random()*(1-at/b.length);
  for(let i=0;i<rate*.025;i++)b[at+i]+=(Math.random()*2-1)*volume*Math.exp(-210*i/rate);
 }
 function sound(buffer,volume){
  if(ctx.state!=='running')return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();
  src.buffer=buffer;src.playbackRate.value=.9+Math.random()*.22;
  gain.gain.value=volume;src.connect(gain);gain.connect(ctx.destination);src.start();
 }
 return {
  launch:()=>sound(hiss,.31),burst:()=>sound(boom,.39),
  close(){
   for(const type of ['pointerup','touchend'])document.removeEventListener(type,resume,true);
   ctx.close().catch(()=>{});
  }
 };
}
const finale=(()=>{
 const layer=$('fireworks');
 let sound=null,frame=0;
 function mute(){sound?.close();sound=null}
 function stop(){
  if(layer.hidden)return;
  cancelAnimationFrame(frame);mute();layer.hidden=true;layer.width=layer.height=1;
 }
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 function start(){
  stop();
  if(prefs.fireworkSound)try{sound=fireworkAudio()}catch{mute()}
  const g=layer.getContext('2d'),rand=Math.random;
  const colors=['#ffc251','#ff6da5','#7beaff','#c39bff','#ffec99','#72ffda'];
  // Times, burst centres, color, size. Final shells bloom together.
  const cues=[
   [0,.48,.27,0,1.1],[.39,.18,.4,2,.86],[.77,.8,.33,1,.95],
   [1.32,.37,.52,3,.8],[1.68,.64,.18,4,1],[2.1,.09,.26,1,.77],
   [2.41,.88,.57,5,.9],[2.86,.24,.46,0,.98],[3,.72,.39,3,1.05],[3.18,.5,.24,4,1.3]
  ].map(([time,x,y,color,size])=>({time,x,y,color,size,drift:(rand()-.5)*.24}));
  const sparks=[];
  let width,height,unit;
  layer.hidden=false;
  function sizeLayer(){
   width=layer.clientWidth;height=layer.clientHeight;
   unit=Math.min(width,height);
   const ratio=Math.min(devicePixelRatio||1,1.5,2048/Math.max(1,width,height));
   layer.width=Math.round(width*ratio);layer.height=Math.round(height*ratio);
   g.setTransform(ratio,0,0,ratio,0,0);g.lineCap='round';
  }
  sizeLayer();
  function burst(c){
   sound?.burst();
   for(let j=0;j<110;j++){
    const angle=j*tau/110+rand()*.035;
    const velocity=(j%3 ? .34+.13*rand() : .08+.22*rand())*c.size;
    sparks.push({x:c.x*width,y:c.y*height,vx:Math.cos(angle)*velocity*unit,
     vy:Math.sin(angle)*velocity*unit,life:1.04+rand()*.94,age:0,
     color:j%6?colors[c.color]:'#fffbd0',size:1+rand()*1.9,phase:rand()*tau});
   }
  }
  function line(x,y,endX,endY,color,weight,opacity){
   g.globalAlpha=clamp(opacity,0,1);g.strokeStyle=color;g.lineWidth=weight;
   g.beginPath();g.moveTo(x,y);g.lineTo(endX,endY);g.stroke();
  }
  function glow(x,y,r,color,opacity){
   const grad=g.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,'#ffffff');grad.addColorStop(.18,color);grad.addColorStop(1,color+'00');
   g.globalAlpha=opacity;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
  }
  const begin=performance.now();
  let last=0;
  function paint(now){
   const t=Math.max(0,(now-begin)/1000);
   if(t>5.95){stop();return}
   if(width!==layer.clientWidth||height!==layer.clientHeight)sizeLayer();
   const dt=Math.min(.06,t-last),drag=Math.exp(-1.65*dt);last=t;
   g.clearRect(0,0,width,height);
   g.globalAlpha=.61*clamp(Math.min(t*2.9,(5.95-t)*1.25),0,1);
   g.fillStyle='#13092e';g.fillRect(0,0,width,height);
   g.globalCompositeOperation='lighter';
   for(const c of cues){
    const age=t-c.time;
    if(age<0)continue;
    if(!c.fired){c.fired=true;sound?.launch()}
    if(age<.58){
     const u=age/.58,tx=c.x*width,ty=c.y*height;
     const x=tx+c.drift*width*(1-u),y=ty+(height-ty)*(1-u)**1.5;
     line(x,y,x+c.drift*width*.1,y+(height-ty)*.11*(1-u),'#ffb850',2,.95);
     glow(x,y,13,'#fff5b0',.85);
     for(let j=0;j<14;j++){
      const d=rand()*.18;
      g.globalAlpha=1-d*5;g.fillStyle='#ffde81';
      g.fillRect(x+c.drift*width*d+rand()*6-3,y+d*(height-ty)*(1-u),2,2);
     }
    }else{
     if(!c.burst){c.burst=true;burst(c)}
     if(age<.94)glow(c.x*width,c.y*height,unit*.12,colors[c.color],(.94-age)*1.8);
    }
   }
   for(let i=sparks.length-1;i>=0;i--){
    const s=sparks[i];s.age+=dt;
    if(s.age>=s.life){sparks.splice(i,1);continue}
    s.vx*=drag;s.vy=s.vy*drag+unit*.19*dt;
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    const a=1-s.age/s.life,shine=.5+.5*Math.sin(s.phase+26*s.age);
    const tail=.045+.095*a;
    line(s.x,s.y,s.x-s.vx*tail*2.7,s.y-s.vy*tail*2.7,s.color,s.size*.62,a*.43);
    line(s.x,s.y,s.x-s.vx*tail*1.1,s.y-s.vy*tail*1.1,s.color,s.size*2.6,a*.16);
    line(s.x,s.y,s.x-s.vx*tail,s.y-s.vy*tail,s.color,s.size,a*(.48+.52*shine));
    g.globalAlpha=clamp(a*1.8*shine,0,1);g.fillStyle='#fff9e8';
    g.fillRect(s.x-1,s.y-1,2.4,2.4);
    if(shine>.85){
     glow(s.x,s.y,5+8*a,s.color,a*.56);
     g.globalAlpha=a;star(g,s.x,s.y,2+5*a);
    }
   }
   g.globalCompositeOperation='source-over';g.globalAlpha=1;
   frame=requestAnimationFrame(paint);
  }
  if(allowMotion)frame=requestAnimationFrame(paint);
  else{
   // A stationary constellation for people who have reduced motion enabled.
   sound?.burst();
   for(let j=0;j<50;j++)star(g,rand()*width,rand()*height,3+rand()*9,colors[j%6]);
   function hold(now){if(now-begin>2000)stop();else frame=requestAnimationFrame(hold)}
   frame=requestAnimationFrame(hold);
  }
 }
 return {start,stop,mute};
})();
