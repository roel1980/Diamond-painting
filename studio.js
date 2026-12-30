'use strict';
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
function percent(placed,total){
 if(!placed)return '0%';
 if(placed===total)return '100%';
 const value=placed*100/total;
 return value<.1?'< 0,1%':(Math.floor(value*10)/10).toLocaleString('en-US')+'%';
}
const board=$('board'),ctx=board.getContext('2d');
const view={x:0,y:0,s:1,a:0,W:0,H:0,d:1};
let baseColors=[];
let art=null,remaining=[],placed=0,atlas,paper,seeds,scheduled=false,flash=null;
const touches=new Map();
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function fitScale(){
 return Math.min((view.W-36)/art.w,Math.max(100,view.H-174)/art.h);
}
function fit(){
 Object.assign(view,{s:fitScale(),a:0,x:view.W/2,y:view.H/2});redraw();
}
function resize(first=false){
 if(!art)return;
 const W=board.clientWidth,H=board.clientHeight,d=Math.min(devicePixelRatio||1,2);
 if(!W||!H)return;
 const fitBefore=view.W>0&&Math.abs(view.s-fitScale())<.01&&Math.abs(view.a)<.001;
 view.x+=(W-view.W)/2;view.y+=(H-view.H)/2;
 Object.assign(view,{W,H,d});board.width=Math.round(W*d);board.height=Math.round(H*d);
 if(first||fitBefore)fit();else{constrain();redraw()}
}
new ResizeObserver(()=>resize()).observe(board);
function local(x,y){
 const c=Math.cos(view.a),s=Math.sin(view.a),dx=(x-view.x)/view.s,dy=(y-view.y)/view.s;
 return {x:c*dx+s*dy+art.w/2,y:-s*dx+c*dy+art.h/2};
}
function anchor(point,x,y,scale,angle){
 const c=Math.cos(angle),s=Math.sin(angle),k=clamp(scale,fitScale()*.65,96);
 const u=point.x-art.w/2,v=point.y-art.h/2;
 Object.assign(view,{x:x-k*(u*c-v*s),y:y-k*(u*s+v*c),s:k,a:angle});
 constrain();redraw();
}
function constrain(){
 // Keep at least one reachable part of the rotated sheet on screen.
 const mid=local(view.W/2,view.H/2),pad=Math.min(view.W,view.H)*.32/view.s;
 const dx=mid.x-clamp(mid.x,-pad,art.w+pad),dy=mid.y-clamp(mid.y,-pad,art.h+pad);
 const c=Math.cos(view.a),s=Math.sin(view.a);
 view.x+=view.s*(dx*c-dy*s);view.y+=view.s*(dx*s+dy*c);
}
function zoom(factor,x=view.W/2,y=view.H/2){
 anchor(local(x,y),x,y,view.s*factor,view.a);
}
function redraw(){
 if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
}
// Only the white glints fade. The facet lighting stays at its final angle.
const fadeDuration=160;
let lastPose=null,lastMovement=-Infinity;
function glintOpacity(now){
 const t=clamp((now-lastMovement)/fadeDuration,0,1);
 return 1-t*t*(3-2*t);
}
function draw(now){
 scheduled=false;if(!art)return;
 const {W,H,d,x,y,s,a}=view,{w,h,palette,cells,selected,done}=art;
 const pose=[x,y,s,a];
 if(lastPose&&pose.some((v,i)=>v!==lastPose[i])){
  for(const cluster of bursts.children)positionBurst(cluster);
  if(prefs.sparkle&&placed)lastMovement=now;
 }
 lastPose=pose;
 const glint=prefs.sparkle&&placed?glintOpacity(now):0;
 if(glint>0)redraw();
 const fast=gpu?.paint(glint)||false;
 $('surface').hidden=$('frame').hidden=!fast;
 if(fast&&!flash){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,board.width,board.height);return}
 const corners=[[0,0],[0,H],[W,0],[W,H]].map(p=>local(...p));
 const bounds=(key,fn)=>fn(...corners.map(p=>p[key]));
 const left=Math.max(0,Math.floor(bounds('x',Math.min))-2),right=Math.min(w,Math.ceil(bounds('x',Math.max))+2);
 const top=Math.max(0,Math.floor(bounds('y',Math.min))-2),bottom=Math.min(h,Math.ceil(bounds('y',Math.max))+2);
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);
 ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(s,s);ctx.translate(-w/2,-h/2);
 const animation=flash?clamp((now-flash.start)/340,0,1):1;
 if(!fast){
 ctx.fillStyle='white';const rim=clamp(9/s,.12,2.4);
 ctx.shadowColor='#2211393d';ctx.shadowBlur=15*d;ctx.shadowOffsetY=4*d;ctx.fillRect(-rim,-rim,w+2*rim,h+2*rim);ctx.shadowColor='transparent';
 ctx.imageSmoothingEnabled=false;ctx.drawImage(paper,0,0,w,h);
 ctx.imageSmoothingEnabled=true;
 const moving=prefs.sparkle?(x*.004+y*.002+Math.log(s)*1.44+a*1.1):0;
 const glints=[],normal=s<13?0:1;
 for(let row=top;row<bottom;row++){
  for(let col=left;col<right;col++){
   const i=row*w+col,v=(art.ink||cells)[i],filled=done[i];
   let tile=v===selected&&highlightEnabled()?2:normal;
   if(filled){
    ctx.fillStyle=baseColors[v];ctx.fillRect(col,row,1,1);
    const t=seeds[i]+moving*(.8+seeds[i]*.5)+.07*Math.sin(col*.12+row*.16);
    const phase=t-Math.floor(t);
    tile=3+Math.floor(phase*16);
    if(glint&&phase<.055&&seeds[i]<.45){
     const glow=Math.sin(phase*Math.PI/.055)**3;
     if(glow>.1)glints.push([col+.29,row+.26,glow]);
    }
    }
   ctx.drawImage(atlas,tile*80,v*80,80,80,col,row,1,1);
  }
 }
 for(const [gx,gy,intensity] of glints){
  ctx.globalAlpha=intensity*glint;const r=clamp(9/s,.32,1.15)*(.75+.5*intensity);
  star(ctx,gx,gy,r*1.6,'#ffffff50');star(ctx,gx,gy,r);
 }
 }
 ctx.globalAlpha=1;
 if(flash){
  const cx=flash.i%w+.5,cy=Math.floor(flash.i/w)+.5;
  ctx.globalAlpha=1-animation;
  ctx.beginPath();ctx.arc(cx,cy,.55+animation,0,tau);ctx.strokeStyle='#7b3af1';ctx.lineWidth=.11;ctx.stroke();
  if(animation<1)redraw();else flash=null;
 }
 ctx.restore();
}
function highlightEnabled(){return prefs.mark&&!prefs.hardcore}
function canReplay(p){return !!p?.cells?.length&&p.undo?.length===p.cells.length&&p.done?.length===p.cells.length&&p.done.every(Boolean)}
function updateTools(){
 const finished=placed===art.cells.length;
 $('undoPill').hidden=!prefs.hardcore;
 $('undo').disabled=!art.undo.length;
 $('locator').hidden=prefs.hardcore||finished;
 $('locate').disabled=prefs.hardcore||!remaining[art.selected];
 $('replayPill').hidden=!finished||!canReplay(art);
}
function updateScores(changed){
 $('score').textContent=percent(placed,art.cells.length)+'  ·  '+fmt(placed)+' / '+fmt(art.cells.length);
 updateTools();
 const buttons=$('colors').children;
 function updateColor(j){
  const b=buttons[j];
  const complete=!prefs.hardcore&&remaining[j]===0;
  b.classList.toggle('complete',complete);
  b.setAttribute('aria-disabled',complete);
  b.setAttribute('aria-pressed',!complete&&j===art.selected);
  const count=b.querySelector('small');
  count.hidden=prefs.hardcore;
  count.textContent=prefs.hardcore?'':complete?'✓':fmt(remaining[j]);
  b.setAttribute('aria-label','Color '+marks[j]+(prefs.hardcore?'':complete?', completed':', '+fmt(remaining[j])+' left'));
 }
 if(changed!==undefined)updateColor(changed);
 else for(let j=0;j<buttons.length;j++)updateColor(j);
}
function select(idx,reveal=false){
 art.selected=idx;
 updateScores();redraw();
 if(reveal)$('colors').children[idx].scrollIntoView({block:'nearest'});
}
function locate(){
 if(!art||prefs.hardcore)return;
 const center=local(view.W/2,view.H/2);
 let target=-1,best=Infinity;
 art.cells.forEach((v,i)=>{
  if(v!==art.selected||art.done[i])return;
  const dd=(i%art.w+.5-center.x)**2+(Math.floor(i/art.w)+.5-center.y)**2;
  if(dd<best){best=dd;target=i}
 });
 if(target<0)return;
 anchor({x:target%art.w+.5,y:Math.floor(target/art.w)+.5},view.W/2,view.H/2,Math.max(36,view.s),view.a);
 flash={i:target,start:performance.now()};
}
// Cache one small sprite. Only its opacity and position animate, independently
// of the canvas and WebGL renderers. Only the newest six taps need a burst.
const bursts=$('bursts');
function setupTwinkle(){
 const c=canvas(80,80),g=c.getContext('2d');
 g.shadowColor='#ffce61';g.shadowBlur=8;
 star(g,40,40,32,'#fff6d8');star(g,40,40,25);
 bursts.style.setProperty('--twinkle','url('+c.toDataURL()+')');
}
setupTwinkle();
function positionBurst(cluster){
 const {x,y,s,a}=view,dx=cluster.u*s,dy=cluster.v*s;
 const px=x+dx*Math.cos(a)-dy*Math.sin(a),py=y+dx*Math.sin(a)+dy*Math.cos(a);
 cluster.style.transform='translate('+px+'px,'+py+'px)';
}
function placementBurst(col,row,index){
 if(!prefs.placementSparkle)return;
 const {s}=view,cluster=document.createElement('div');
 cluster.className='burst';
 cluster.u=col+.5-art.w/2;cluster.v=row+.5-art.h/2;
 positionBurst(cluster);
 const size=clamp(s*.8,13,35);
 for(let j=0;j<5;j++){
  const ray=document.createElement('i'),angle=tau*(j/5+seeds[index]);
  const r=clamp(s*.95,14,64)*(j%2?.82:1.12);
  const x=r*Math.cos(angle),y=r*Math.sin(angle);
  ray.style.setProperty('--size',(size*(j%2?.7:1))+'px');
  ray.style.setProperty('--midX',x*.47+'px');
  ray.style.setProperty('--midY',y*.47+'px');
  ray.style.setProperty('--dx',x+'px');
  ray.style.setProperty('--dy',y+'px');
  cluster.append(ray);
 }
 cluster.onanimationend=()=>cluster.remove();
 if(bursts.childElementCount>=6)bursts.firstElementChild.remove();
 bursts.append(cluster);
}
function spotAt(x,y){
 const pt=local(x,y),col=Math.floor(pt.x),row=Math.floor(pt.y);
 return col<0||row<0||col>=art.w||row>=art.h?-1:row*art.w+col;
}
function place(x,y){
 if(!art||panHeld()||(!prefs.hardcore&&!remaining[art.selected]))return;
 const i=spotAt(x,y);
 if(i<0)return;
 const {w,cells,done,selected}=art;
 if(done[i]){if(prefs.hardcore)removePlacement(i);return}
 const col=i%w,row=Math.floor(i/w);
 const target=cells[i];
 if(!prefs.hardcore&&target!==selected){
  if(view.s<13)notice('Zoom in or tap the target to find color '+marks[selected]+'.');
  return;
 }
 // Only allocate the extra grid on the first non-matching placement.
 // Its empty cells always carry the original symbol for both renderers.
 if(target!==selected&&!art.ink)art.ink=cells.slice();
 if(art.ink)art.ink[i]=selected;
 done[i]=1;gpu?.change(i);art.undo.push(i);placed++;remaining[target]--;
 flash=null;
 placementBurst(col,row,i);
 if(placed===cells.length){notice('Complete! All '+fmt(placed)+' diamonds are in place.');fit()}
 else if(!prefs.hardcore&&!remaining[selected])notice('Color '+marks[selected]+' complete. Choose another color.');
 updateScores(target);redraw();saveArt(art);
 if(placed===cells.length)finale.start();
}
function removePlacement(i){
 if(!art||!prefs.hardcore||!art.done[i]||panHeld())return;
 // Keep the remaining moves in their original order for Undo and Replay.
 const at=art.undo.lastIndexOf(i);
 if(at<0)return;
 art.undo.splice(at,1);
 const target=art.cells[i];
 if(placed===art.cells.length){finale.stop();$('toast').hidden=true}
 art.done[i]=0;placed--;remaining[target]++;
 if(art.ink)art.ink[i]=target;
 if(!placed)delete art.ink;
 gpu?.change(i);bursts.replaceChildren();flash=null;
 updateScores(target);redraw();saveArt(art);
}
function undoPlacement(){
 if(art?.undo.length)removePlacement(art.undo[art.undo.length-1]);
}
$('undo').onclick=undoPlacement;
function setStudioMode(value){
 resetPen();
 if(!value)finale.stop();
 bursts.replaceChildren();
 document.documentElement.classList.toggle('painting',value);
 document.querySelector('meta[name=theme-color]').content=value?'#eceaf4':'#faf9fe';
}
function openStudio(p){
 lastPose=null;lastMovement=-Infinity;penContact=null;
 art=p;placed=0;flash=null;touches.clear();
 remaining=p.palette.map(()=>0);
 const colors=$('colors');colors.replaceChildren();
 baseColors=p.palette.map(rgb=>mix(rgb,-.26));
 atlas=spriteSheet(p.palette);
 paper=canvas(p.w,p.h);const g=paper.getContext('2d'),img=g.createImageData(p.w,p.h);
 seeds=new Float32Array(p.cells.length);
 let rnd=14231;
 p.cells.forEach((v,i)=>{
  if(p.done[i])placed++;else remaining[v]++;
  rnd=Math.imul(rnd,1664525)+1013904223>>>0;seeds[i]=rnd/4294967296;
  img.data.set([245,245,245],i*4);img.data[4*i+3]=255;
 });
 g.putImageData(img,0,0);
 if(!gpu)setupRenderer();gpu?.load();
 p.palette.forEach((rgb,j)=>{
  const b=document.createElement('button');b.className='swatch';
  const c=canvas(112,112);gem(c.getContext('2d'),56,56,54,rgb,j*.137);
  const label=document.createElement('span');label.textContent=marks[j];label.append(document.createElement('small'));
  b.append(c,label);b.onclick=()=>{if(prefs.hardcore||remaining[j]){select(j);saveArt(p,false)}};colors.append(b);
 });
 setStudioMode(true);
 $('artName').textContent=artTitle(p);$('home').hidden=true;$('studio').hidden=false;
 resize(true);colors.scrollTop=0;select(p.selected,true);
 if(p.camera){
  const {u,v,scale,angle}=p.camera;anchor({x:u,y:v},view.W/2,view.H/2,scale,angle);
 }
}
function rememberView(){
 if(!art)return;
 const mid=local(view.W/2,view.H/2);
 art.camera=Math.abs(view.s-fitScale())<.001&&Math.abs(view.a)<.001?null:{u:mid.x,v:mid.y,scale:view.s,angle:view.a};
 saveArt(art,false);
}
function exitStudio(){
 rememberView();touches.clear();art=atlas=paper=seeds=flash=null;
 setStudioMode(false);
 $('studio').hidden=true;$('home').hidden=false;renderGallery();
 if(profiles.uid())profiles.sync(true);
}
function point(e){
 const r=board.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};
}
function pair(){
 const [p,q]=touches.values();
 return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,len:Math.max(1,Math.hypot(q.x-p.x,q.y-p.y)),a:Math.atan2(q.y-p.y,q.x-p.x)};
}
// A Pencil contact can arrive as a pointer, a stylus touch, or both.
// Pair only the two reports of the same active contact, never successive
// taps by time or distance. Moving or lifting the pen never places a stone.
let penContact=null,penTime=-Infinity,spaceHeld=false,squeezed=false;
const hand=$('panHold');
let handPointer=null,handTouch=null;
let armed=false,pressTime=0,usedHand=false;
let nativeHand=false;
function holdingHand(){return handPointer!==null||handTouch!==null||nativeHand}
function panHeld(){
 return squeezed||spaceHeld||holdingHand()||armed;
}
function refreshPan(){
 const active=panHeld();
 hand.setAttribute('aria-pressed',String(active));
 hand.setAttribute('aria-label',armed?'Cancel next Pencil drag':prefs.tapPan?'Tap or hold to pan with Pencil':'Hold to pan with Pencil');
 hand.setAttribute('data-pan',!active?'off':penContact?'drag':armed?'once':'held');
 if(active){
  if(penContact)penContact.remove=null;
  touches.clear();
 }
}
function resetPen(){
 penContact=null;handPointer=handTouch=null;
 nativeHand=spaceHeld=squeezed=armed=usedHand=false;refreshPan();
}
function beginHand(){
 if(holdingHand())return;
 pressTime=performance.now();
 // A second tap cancels the pending drag. A press during an actual
 // stroke must never arm the next stroke as well.
 usedHand=armed||!!penContact;
 armed=false;
}
function endHand(cancelled){
 handTouch=handPointer=null;
 const now=performance.now();
 armed=!!prefs.tapPan&&!spaceHeld&&!cancelled&&!usedHand&&now-pressTime<350;
 refreshPan();
}
function cancelArmed(){
 if(armed){armed=false;refreshPan()}
}
function capture(el,id){
 // Failed or lost capture must not discard a live touch.
 try{el.setPointerCapture(id)}catch{}
}
// The native iPad host forwards continuous UIPencilInteraction phases.
// Safari has no supported Pencil squeeze callback. Its controls are momentary too.
window.luminaPencilSqueeze=held=>{
 squeezed=held===true&&!!art&&!document.hidden&&!document.querySelector('dialog[open]');
 refreshPan();
};
// The optional iPad host handles the finger on a sibling view, outside
// WebKit. Only the Pencil touches the web view during this gesture.
window.luminaHandHold=held=>{
 nativeHand=held===true&&!!art&&!document.hidden&&!document.querySelector('dialog[open]');
 armed=false;
 refreshPan();
};
hand.onpointerdown=e=>{
 if(!art||e.button!==0||handPointer!==null)return;
 // Keep the modifier independent of the canvas input stream. Native
 // touch-action handles scrolling here. Never capture the finger on the button.
 beginHand();handPointer=e.pointerId;refreshPan();
};
function finishHandPointer(e){
 if(handPointer!==e.pointerId)return;
 handPointer=null;
 if(e.type==='pointercancel'&&handTouch!==null)return;
 endHand(e.type==='pointercancel');
}
hand.onpointerup=hand.onpointercancel=finishHandPointer;
// Listen outside the button as well if capture is lost during multi-touch.
window.addEventListener('pointerup',finishHandPointer,true);
window.addEventListener('pointercancel',finishHandPointer,true);
hand.oncontextmenu=e=>e.preventDefault();
hand.onclick=e=>{
 // Keyboard and accessibility activation without a pointer sequence.
 if(prefs.tapPan&&e.detail===0&&!e.pointerType&&!holdingHand()){armed=!armed;refreshPan()}
};
document.addEventListener('pointerdown',e=>{
 if(armed&&e.target!==board&&e.target!==hand&&!overSheet(e))cancelArmed();
},true);
document.addEventListener('click',e=>{
 if(e.target!==board&&e.target!==hand)cancelArmed();
},true);
window.addEventListener('click',e=>{
 if((spaceHeld||holdingHand())&&e.target!==hand&&e.target!==board&&e.target.closest?.('#studio')){
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);
// Capture Space before a focused palette or toolbar button can activate.
// Keep one modifier across repeated keydowns and any number of Pencil lifts.
function isSpace(e){
 return e.code==='Space'||e.key===' '||e.key==='Spacebar'||e.keyCode===32;
}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape')cancelArmed();
 if(!isSpace(e)||!art||document.hidden||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(document.querySelector('dialog[open]')||e.target?.isContentEditable||e.target?.matches?.('input,textarea,select'))return;
 e.preventDefault();
 if(spaceHeld||e.repeat)return;
 armed=false;
 spaceHeld=true;
 refreshPan();
},true);
window.addEventListener('keyup',e=>{
 if(!spaceHeld||!isSpace(e))return;
 e.preventDefault();
 spaceHeld=false;
 refreshPan();
},true);
window.addEventListener('blur',resetPen);
window.addEventListener('pagehide',resetPen);
function penDown(source,id,event){
 if(!art)return;
 if(penContact?.[source]===id&&panHeld())return;
 if(penContact&&penContact[source]===undefined){
  penContact[source]=id;
  return;
 }
 const p=point(event);
 penTime=performance.now();
 penContact={[source]:id,last:p,start:p,remove:null};
 touches.clear();
 if(panHeld()){
  if(holdingHand())usedHand=true;
  refreshPan();
 }else{
  // Defer removal until lift so dragging over an existing stone never erases it.
  const i=prefs.hardcore?spotAt(p.x,p.y):-1;
  if(art.done[i])penContact.remove=i;
  else place(p.x,p.y);
 }
}
function penMove(source,id,event){
 if(!art||penContact?.[source]!==id)return;
 // Pointer and stylus moves can arrive independently. Share the last
 // absolute position so two reports of the same move never add up.
 const p=point(event),previous=penContact.last;
 if(p.x===previous.x&&p.y===previous.y)return;
 penContact.last=p;
 if(penContact.remove!==null&&Math.hypot(p.x-penContact.start.x,p.y-penContact.start.y)>7)penContact.remove=null;
 if(!panHeld())return;
 view.x+=p.x-previous.x;view.y+=p.y-previous.y;
 constrain();redraw();
}
function penEnd(source,id,cancelled=false,event){
 if(penContact?.[source]!==id)return;
 if(cancelled)penContact.remove=null;
 if(event&&penContact.remove!==null)penMove(source,id,event);
 if(cancelled&&penContact[source==='pointer'?'touch':'pointer']!==undefined){
  delete penContact[source];return;
 }
 const wasPanning=panHeld(),remove=penContact.remove;
 penContact=null;
 if(wasPanning){armed=false;refreshPan()}
 else if(remove!==null)removePlacement(remove);
}
// Only recover a missing down from actual pressure/contact, never hover.
// Keep movement in window capture so a retargeted Pencil can still drag.
function overSheet(e){
 const p=point(e);
 if(p.x<0||p.x>=view.W||p.y<0||p.y>=view.H)return false;
 return e.target===board||document.elementFromPoint(e.clientX,e.clientY)===board;
}
function dragSample(source,id,e){
 if(!art||!panHeld())return;
 if(!penContact){
  if(!overSheet(e))return;
  penDown(source,id,e);
 }else if(penContact[source]===undefined)penContact[source]=id;
 penMove(source,id,e);
}
window.addEventListener('pointermove',e=>{
 if(!panHeld()||e.pointerId===handPointer)return;
 if(e.pointerType!=='pen'&&!(holdingHand()&&e.target===board&&!(e.width>65)))return;
 if(e.target===board&&penContact?.pointer===e.pointerId)return;
 if(penContact?.pointer===e.pointerId||(e.buttons&1)||e.pressure>0)dragSample('pointer',e.pointerId,e);
},true);
window.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='pen'||e.target===board||!panHeld()||!art)return;
 // A grouped input stream can target the first finger's element.
 if(overSheet(e))penDown('pointer',e.pointerId,e);
},true);
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
 if(e.target!==board&&penContact?.pointer===e.pointerId)penEnd('pointer',e.pointerId,type==='pointercancel',e);
},true);
function handleTouch(e){
 if(!art)return;
 const start=e.type==='touchstart',move=e.type==='touchmove',cancel=e.type==='touchcancel';
 for(const t of e.changedTouches){
  if(t.target===board&&e.cancelable)e.preventDefault();
  if(t.target!==hand||t.touchType==='stylus')continue;
  if(start&&handTouch===null){
   beginHand();handTouch=t.identifier;refreshPan();
  }else if(!start&&!move&&handTouch===t.identifier){
   handTouch=null;
   if(!cancel||handPointer===null)endHand(cancel);
  }
 }
 // Some multitouch moves update the live touch list but report only the
 // first contact in changedTouches. Read the Pencil from either list.
 const samples=move&&panHeld()&&e.touches?.length?e.touches:e.changedTouches;
 for(const t of samples){
  const id=t.identifier;
  // A second canvas contact may lack a stylus type while a finger is down.
  // Route it only through the drag handler, never through painting.
  if(t.touchType!=='stylus'&&penContact?.touch!==id){
   if(!holdingHand()||t.target!==board||id===handTouch||t.radiusX>32||t.radiusY>32)continue;
   if(penContact?.touch!==undefined||(!start&&!move))continue;
  }
  if(start){
   if(t.target===board||(panHeld()&&overSheet(t)))
    penDown('touch',id,t);
  }else if(move){
   if(panHeld())dragSample('touch',id,t);
   else penMove('touch',id,t);
  }else penEnd('touch',id,cancel,t);
 }
}
for(const type of ['touchstart','touchmove','touchend','touchcancel'])
 window.addEventListener(type,handleTouch,{capture:true,passive:false});
board.onpointerdown=e=>{
 if(!art||(e.button!==0&&e.pointerType!=='pen'))return;
 e.preventDefault();
 if(spaceHeld&&e.pointerType==='touch')return;
 if(e.pointerType==='pen'||(holdingHand()&&!(e.width>65))){
  if(e.pointerType!=='pen'&&penContact?.pointer!==undefined)return;
  penDown('pointer',e.pointerId,e);capture(board,e.pointerId);return;
 }
 // Palm rejection only applies to fingers.
 if(e.pointerType==='touch'&&(e.width>65||performance.now()-penTime<100))return;
 const p=point(e);
 capture(board,e.pointerId);
 touches.set(e.pointerId,{...p,initial:p,tap:!panHeld()&&(e.pointerType!=='touch'||prefs.finger)});
 if(touches.size>1)for(const t of touches.values())t.tap=false;
};
board.onpointermove=e=>{
 if(e.pointerType==='pen'||penContact?.pointer===e.pointerId){penMove('pointer',e.pointerId,e);return}
 const t=touches.get(e.pointerId);if(!art||!t)return;
 const p=point(e);
 if(touches.size>=2){
  const before=pair(),pivot=local(before.x,before.y);Object.assign(t,p);const after=pair();
  let da=after.a-before.a;
  da=Math.atan2(Math.sin(da),Math.cos(da));
  anchor(pivot,after.x,after.y,view.s*after.len/before.len,view.a+da);
 }else{
  if(t.tap&&Math.hypot(p.x-t.initial.x,p.y-t.initial.y)<5)return;
  t.tap=false;view.x+=p.x-t.x;view.y+=p.y-t.y;Object.assign(t,p);constrain();redraw();
 }
};
board.onpointerup=e=>{
 if(e.pointerType==='pen'||penContact?.pointer===e.pointerId){penEnd('pointer',e.pointerId,false,e);return}
 const t=touches.get(e.pointerId);if(t?.tap&&art&&!panHeld())place(t.initial.x,t.initial.y);touches.delete(e.pointerId);
};
board.onpointercancel=e=>{
 if(e.pointerType==='pen'||penContact?.pointer===e.pointerId)penEnd('pointer',e.pointerId,true);
 touches.delete(e.pointerId);
};
board.onlostpointercapture=e=>{
 if(e.pointerType!=='pen')touches.delete(e.pointerId);
};
board.oncontextmenu=e=>e.preventDefault();
board.addEventListener('wheel',e=>{e.preventDefault();const p=point(e);zoom(Math.exp(-e.deltaY*.003),p.x,p.y)},{passive:false});
for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>e.preventDefault(),{passive:false});
$('fit').onclick=fit;$('locate').onclick=locate;
$('in').onclick=()=>zoom(1.6);$('out').onclick=()=>zoom(1/1.6);
$('back').onclick=exitStudio;
$('replay').onclick=()=>replay.open(art);
window.addEventListener('pagehide',rememberView);
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetPen();touches.clear();rememberView()}});
