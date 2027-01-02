'use strict';
const paths={
 undo:'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 6 6v3',
 play:'M6 4a1 1 0 0 1 1.5-.86l13 8a1 1 0 0 1 0 1.72l-13 8A1 1 0 0 1 6 20z',
 pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 again:'M3 11a9 9 0 1 1 2.2 7M3 4v7h7',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.7 2.5c-1.3.8-1.7 1.1-1.7 2.5M12 17h.01',
 settings:'M9.6 3.4a1.2 1.2 0 0 1 1.2-1.1h2.4a1.2 1.2 0 0 1 1.2 1.1l.3 1.3 2 1.2 1.3-.5a1.2 1.2 0 0 1 1.6.5l1.2 2.2a1.2 1.2 0 0 1-.3 1.6l-1.1.9v2.8l1.1.9a1.2 1.2 0 0 1 .3 1.6l-1.2 2.2a1.2 1.2 0 0 1-1.6.5l-1.3-.5-2 1.2-.3 1.3a1.2 1.2 0 0 1-1.2 1.1h-2.4a1.2 1.2 0 0 1-1.2-1.1l-.3-1.3-2-1.2-1.3.5a1.2 1.2 0 0 1-1.6-.5l-1.2-2.2a1.2 1.2 0 0 1 .3-1.6l1.1-.9v-2.8l-1.1-.9a1.2 1.2 0 0 1-.3-1.6l1.2-2.2A1.2 1.2 0 0 1 6 5.4l1.3.5 2-1.2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 full:'M3 9V4a1 1 0 0 1 1-1h5M15 3h5a1 1 0 0 1 1 1v5M21 15v5a1 1 0 0 1-1 1h-5M9 21H4a1 1 0 0 1-1-1v-5',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',more:'M5 12h.01M12 12h.01M19 12h.01',close:'M6 6l12 12M6 18 18 6',
 image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 17l5-5 4 4 5-6 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 left:'M14 5l-7 7 7 7',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5M12 18v5M1 12h5M18 12h5M12 11v2M11 12h2',
 fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6M8 8h8v8H8z'
};
function icon(key){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='more'?3.3:1.9)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.title=el.ariaLabel||''});
const originalNames=['Bloesem bij Fuji','Toffee in de bloemen','Dansende koi','Langs de kust','Het maanbos','Citroenen van Amalfi'];
const names=['Blossoms at Mount Fuji','Toffee in Bloom','Dancing Koi','Along the Coast','Moonlit Forest','Amalfi Lemons'];
const artTitle=p=>p.demo!==undefined&&p.name===originalNames[p.demo]?names[p.demo]:p.name;
const gallery=new Image();gallery.src='gallery.webp';
const defaults=names.map((name,j)=>({id:'demo'+j,demo:j,name,updated:0}));
const items=new Map();
let db,filter=0,busy=false,timer;
const modal=$('modal'),content=$('content');
const allowMotion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefs={leftHanded:false,finger:false,hardcore:true,modeVersion:2,square:false,fireworkSound:true,mark:true,sparkle:allowMotion,placementSparkle:allowMotion};
try{
 const saved=JSON.parse(localStorage.getItem('lumina-settings'));
 if(saved){
  // v19 stored its old default on every settings change.
  if(saved.modeVersion!==2){delete saved.hardcore;delete saved.modeVersion}
  Object.assign(prefs,saved);
 }
}catch{}
function notice(msg,ms=2500){
 clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;
 if(ms)timer=setTimeout(()=>$('toast').hidden=true,ms);
}
function show(title,html){
 $('modalTitle').textContent=title;content.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function action(text,handler,cls=''){
 const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=handler;content.append(b);return b;
}
$('close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal){
 const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
}};
function help(){
 show('How to use Lumina','<p><strong>Choose your artwork</strong><br>Tap Add artwork, set the diamond count and number of colors, then tap Choose image. Set either value to 0 to let Lumina choose it for you.</p><p><strong>Place a diamond</strong><br>Choose a color from the side panel or press its letter or number on your keyboard. Use the up and down arrow keys to select the previous or next available color. Tap a spot with your Apple Pencil to place one diamond. Turn on Square diamonds in Settings to switch shapes at any time.</p><p><strong>Move around</strong><br>Drag with one finger. Pinch or rotate with two. Hold the space bar on your Magic Keyboard and drag with Apple Pencil to move the canvas. Release the space bar to place diamonds again. Tap the button between minus and plus to fit the artwork on screen.</p><p><strong>Hardcore mode · Default</strong><br>Any color fits any empty spot. Double-tap a placed diamond to remove it. Undo removes the most recent diamond still on the canvas. A full board counts as complete, even with other colors.</p><p><strong>Easy mode</strong><br>Only matching colors fit. The palette shows remaining counts and check marks. Tap the target to find the next spot. Placed diamonds stay in place.</p><p><strong>Replay</strong><br>Complete a painting to unlock its 30-second replay in the gallery and on the canvas.</p><p><strong>Save your work</strong><br>Use My account to sync across devices. To save a backup, tap the three dots on an artwork in the gallery. To restore it, choose Settings → Open backup.</p><p><strong>On iPad</strong><br>Open Lumina in Safari and choose Share → Add to Home Screen.</p>');
}
function settings(){
 show('Settings','');
 let markSwitch;
 function refreshHints(){
  markSwitch.checked=highlightEnabled();
  markSwitch.disabled=prefs.hardcore;
  if(prefs.hardcore)flash=null;
  if(art)updateScores();
 }
 for(const [key,text] of [['leftHanded','Left-handed mode'],['placementSparkle','Sparkle on placement'],['sparkle','Sparkle while moving'],['square','Square diamonds'],['hardcore','Easy mode'],['mark','Highlight selected color'],['fireworkSound','Firework sounds'],['finger','Place diamonds with a finger']]){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=key==='hardcore'?!prefs.hardcore:prefs[key];input.setAttribute("role","switch");label.textContent=text;
  if(key==='mark')markSwitch=input;
  input.onchange=()=>{
   prefs[key]=key==='hardcore'?!input.checked:input.checked;
   if(key==='square')refreshDiamondShape();
   if(key==='hardcore'){lastDiamondTap=null;refreshHints()}
   if(key==='fireworkSound'&&!input.checked)finale.mute();
   if(!prefs.placementSparkle)bursts.replaceChildren();
   root.classList.toggle("leftHanded",prefs.leftHanded);try{localStorage.setItem('lumina-settings',JSON.stringify(prefs))}catch{}redraw()};
  label.append(input);content.append(label);
  if(key==='hardcore')content.insertAdjacentHTML('beforeend','<small class="hardInfo">Easy mode accepts matching colors only and shows counts, checks and a target. Leave it off for Hardcore mode, where you can use any color and double-tap a diamond to remove it.</small>');
 }
 refreshHints();
 content.insertAdjacentHTML('beforeend','<p>Left-handed mode puts the colors and zoom controls on the right and the target or Undo on the left. Turn it off to reverse the layout.</p>');
 if(art)action('My account',()=>{exitStudio();profiles.panel()});
 else{action('My account',profiles.panel);action('Open backup',()=>restore())}
 if(canExpand)action(expanded()?'Exit full screen':'Full screen',()=>{modal.close();$('full').onclick()});
 action('How to use Lumina',help);
}
$('settings').onclick=$('options').onclick=settings;$('help').onclick=help;
const root=document.documentElement;
root.classList.toggle("leftHanded",prefs.leftHanded);
const installed=!!navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const canExpand=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const expanded=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
let autoExpand=installed&&!!navigator.standalone;
root.classList.toggle('installed',installed);
if(installed){
 // Only correct a full-width window that is short by one known system
 // inset. Never stretch a split view or a resized window to screen size.
 function measureDisplay(){
  const {width,height}=screen;
  const h=width===innerWidth?height:height===innerWidth?width:0;
  const missing=h-innerHeight;
  const style=getComputedStyle(root);
  const insets=['--t','--b'].map(key=>parseFloat(style.getPropertyValue(key)));
  const matches=insets.some(n=>n>0&&Math.abs(n-missing)<=1);
  if(missing>0&&matches)root.style.setProperty('--installed-height',h+'px');
  else root.style.removeProperty('--installed-height');
 }
 let frame;
 function measureSoon(){cancelAnimationFrame(frame);frame=requestAnimationFrame(measureDisplay)}
 for(const event of ['resize','orientationchange','pageshow','fullscreenchange','webkitfullscreenchange'])
  window.addEventListener(event,measureSoon);
 window.visualViewport?.addEventListener('resize',measureSoon);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)measureSoon()});
 measureDisplay();
}
async function expand(){
 if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'});
 else await root.webkitRequestFullscreen();
}
$('full').hidden=!canExpand&&installed;
$('full').onclick=async()=>{
 try{
  if(expanded()){
   autoExpand=false;
   await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  }else await expand();
 }catch{
  show('Full screen',installed?'<p>Full screen is unavailable. You can keep painting.</p>':'<p>Open Lumina in Safari, tap <strong>Share</strong> and choose <strong>Add to Home Screen</strong>. Then tap the Lumina icon.</p>');
 }
};
function storageWarning(){notice('Could not save your work. Use the three dots in the gallery to save a backup.',0);renderGallery()}
function saveArt(p,update=true,changed=update){
 if(update)p.updated=Date.now();
 profiles.save(p,changed);
}
function changeFilter(i){
 filter=i;Array.from($('filter').children).forEach((el,j)=>el.setAttribute('aria-pressed',j===i));renderGallery();
}
Array.from($('filter').children).forEach((el,i)=>el.onclick=()=>changeFilter(i));
function renderGallery(){
 const grid=$('gallery');grid.querySelectorAll('.card').forEach(el=>el.remove());
 $('add').hidden=filter!==0;
 const ordered=Array.from(items.values()).sort((a,b)=>b.updated-a.updated);
 for(const p of ordered){
  const n=p.done?.length||15006,count=p.done?.reduce((a,b)=>a+b,0)||0;
  if((filter===1&&(!count||count===n))||(filter===2&&count!==n))continue;
  const card=document.createElement('article');card.className='card';
  card.innerHTML='<button class="open"><span class="cover"></span><span class="info"><b></b><span class="progress"><span class="track"><i></i></span><span></span></span></span></button><button class="more">'+icon('more')+'</button>';
  const cover=card.querySelector('.cover');
  if(count===n&&p.ink&&p.ink.some((v,i)=>v!==p.cells[i])){
   const img=new Image();img.alt='';img.src=patternPreview({...p,cells:p.ink});cover.append(img);
  }else if(p.demo!==undefined){
   cover.style.backgroundImage='url(gallery.webp)';
   // The demo sheet contains three columns and two rows of square covers.
   cover.style.backgroundPosition=(p.demo%3)*50+'% '+Math.floor(p.demo/3)*100+'%';
  }else{
   const img=new Image();
   img.alt='';img.src=p.thumb;cover.append(img);
  }
  if(count===n&&canReplay(p)){
   const play=document.createElement('button');
   play.className='playLabel galleryPlay';play.innerHTML=icon('play')+'Replay';
   play.setAttribute('aria-label','Replay '+artTitle(p));
   play.onclick=()=>replay.open(p);card.append(play);
  }
  card.querySelector('b').textContent=artTitle(p);
  card.querySelector('.track i').style.width=count*100/n+'%';
  card.querySelector('.progress>span:last-child').textContent=percent(count,n);
  card.querySelector('.open').onclick=()=>start(p);
  card.querySelector('.more').setAttribute('aria-label','Options for '+artTitle(p));
  card.querySelector('.more').onclick=()=>manage(p);
  grid.append(card);
 }
 $('empty').hidden=grid.querySelector('.card')!==null||!filter;
 $('empty').textContent=filter===1?'No artwork in progress yet.':'No completed artwork yet.';
}
async function start(p){
 if(busy)return;busy=true;
 // Use the tap on the artwork before any asynchronous image decoding.
 // If iPadOS declines, the edge-to-edge layout still works independently.
 if(autoExpand&&canExpand&&!expanded())expand().catch(()=>{});
 try{
  if(!p.cells){
   await gallery.decode();const c=canvas(506,506);
   c.getContext('2d').drawImage(gallery,512*(p.demo%3)+3,512*Math.floor(p.demo/3)+3,506,506,0,0,506,506);
   Object.assign(p,toPattern(c,15000,45));saveArt(p,false,true);
  }
  openStudio(p);
 }catch(e){console.error(e);notice('Could not open this artwork. Please try again.')}finally{busy=false}
}
function nameField(p){
 const input=document.createElement('input');input.type='text';input.maxLength=70;input.value=artTitle(p);input.setAttribute('aria-label','Artwork title');content.append(input);return input;
}
function manage(p){
 show('Edit artwork','');
 const field=nameField(p);
 action('Save title',()=>{p.name=field.value.trim()||p.name;saveArt(p,false,true);modal.close();renderGallery()},'primary');
 if(p.cells)action('Save backup',()=>backup(p));
 if(p.done?.some(Boolean))action('Start over',()=>{
  show('Start over?','<p>This removes all the diamonds you have placed on this artwork.</p>');
  action('Cancel',()=>modal.close());action('Remove all diamonds',()=>{p.done.fill(0);delete p.ink;p.undo=[];p.selected=0;p.camera=null;saveArt(p);modal.close();renderGallery()},'danger');
 },'danger');
 if(p.demo===undefined)action('Delete artwork',()=>{
  show('Delete artwork?',profiles.uid()?'<p>This deletes the pattern and your progress from your account and all synced devices.</p>':'<p>This deletes the pattern and your progress from this device.</p>');
  action('Cancel',()=>modal.close());action('Delete',()=>{
   modal.close();
   profiles.remove(p)
  },'danger');
 },'danger');
}
function newID(){return 'photo-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
const sampleColors=$('sampleColors').getContext('2d');
function refreshDiamondShape(){
 decoration($('jewels').querySelector('canvas'));
 sampleColors.clearRect(0,0,360,72);
 [[248,165,47],[249,94,125],[174,80,233],[104,80,238],[52,153,242],[26,189,173]].forEach((color,i)=>previewGem(sampleColors,31+59*i,36,28,color,i*.27));
 if(!art)return;
 art.palette.forEach((rgb,j)=>{
  const c=$('colors').children[j].querySelector('canvas'),g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  previewGem(g,56,56,54,rgb,j*.137);
 });
 atlas=null;
 redraw();
}
refreshDiamondShape();
function quantityValue(field,value=field.valueAsNumber){
 return Number.isFinite(value)?clamp(Math.round(value),0,Number(field.max)):Number(field.defaultValue);
}
function linkQuantity(group){
 const field=group.querySelector('input[type=number]'),range=group.querySelector('input[type=range]');
 const buttons=group.querySelectorAll('[data-step]');
 function update(value,commit=true){
  const n=quantityValue(field,value);
  if(commit)field.value=n;
  range.value=n;
  range.setAttribute('aria-valuetext',n?fmt(n):'Automatic');
  for(const b of buttons)b.disabled=Number(b.dataset.step)<0?n===0:n===Number(field.max);
 }
 range.oninput=()=>update(range.valueAsNumber);
 field.oninput=()=>update(field.valueAsNumber,false);
 field.onchange=()=>update(field.valueAsNumber);
 for(const b of buttons)b.onclick=()=>update(field.valueAsNumber+Number(b.dataset.step));
 update(Number(field.defaultValue));
 return ()=>update(Number(field.defaultValue));
}
const resetQuantities=Array.from(document.querySelectorAll('.quantity'),linkQuantity);
function closeAdd(){
 $('create').hidden=true;$('home').hidden=false;
 $('add').focus({preventScroll:true});
}
$('add').onclick=()=>{
 $('home').hidden=true;$('create').hidden=false;$('create').scrollTop=0;
 $('fileError').hidden=true;resetQuantities.forEach(reset=>reset());$('createTitle').focus({preventScroll:true});
};
$('cancelAdd').onclick=closeAdd;
// Leave capture unset so iPadOS offers the camera, photo library and Files.
$('chooseImage').onclick=()=>{$('fileError').hidden=true;$('photo').click()};
function addPattern(p){
 saveArt(p);
 if(modal.open)modal.close();
 if(!$('create').hidden)closeAdd();
 changeFilter(0);start(p);
}
$('photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 const target=quantityValue($('stones')),colors=quantityValue($('colorCount'));
 const url=URL.createObjectURL(file),img=new Image();img.src=url;
 $('chooseImage').disabled=true;
 try{
  await img.decode();
  if($('create').hidden)return;
  // Use the decoded, oriented photo dimensions before any canvas rounding.
  const width=img.naturalWidth,height=img.naturalHeight;
  if(!width||!height)throw Error('Missing photo dimensions');
  const factor=Math.min(1,1400/Math.max(width,height));
  const source=sample(img,Math.max(1,Math.round(width*factor)),Math.max(1,Math.round(height*factor)));
  const scale=Math.min(1,640/Math.max(width,height));
  const thumb=sample(source,Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))).toDataURL('image/jpeg',.91);
  const pattern=toPattern(source,target,colors,width/height);
  show('New artwork','<img class="image" alt="Pattern preview"><p id="spec"></p>');
  const field=nameField({name:file.name.replace(/\.[^.]+$/,'').slice(0,70)});
  const preview=content.querySelector('img');
  preview.style.setProperty('--ratio',pattern.w/pattern.h);
  preview.src=patternPreview(pattern);
  $('spec').textContent=pattern.w+' × '+pattern.h+'  ·  '+fmt(pattern.cells.length)+(pattern.cells.length===1?' diamond':' diamonds')+'  ·  '+pattern.palette.length+(pattern.palette.length===1?' color':' colors');
  action('Start painting',()=>{
   const p={...pattern,name:field.value.trim()||'My artwork',thumb,id:newID()};
   addPattern(p);
  },'primary');
 }catch(e){
  console.error(e);$('fileError').textContent='Could not open this photo. Choose another image.';$('fileError').hidden=false;
 }finally{URL.revokeObjectURL(url);$('chooseImage').disabled=false}
};
function backup(p){
 const data=JSON.stringify({version:1,name:p.name,w:p.w,h:p.h,palette:p.palette,cells:Array.from(p.cells),undo:p.undo,selected:p.selected,
  ink:p.ink?Array.from(p.ink):undefined});
 const share=window.webkit?.messageHandlers?.luminaBackup;
 if(share){share.postMessage(data);return}
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=p.name+'.lumina.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function importPattern(file){
 try{
  if(file.size>2e6)throw Error();
  const {version,name,w,h,palette,cells,undo,selected,ink}=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
  if(version!==1||!validGrid(w,h,palette)||typeof name!=='string'||
   !valid(selected,palette.length)||!Array.isArray(cells)||cells.length!==w*h||!cells.every(i=>valid(i,palette.length))||
   !Array.isArray(undo)||undo.length>cells.length||new Set(undo).size!==undo.length||!undo.every(i=>valid(i,w*h)))throw Error();
  const p={id:newID(),name:name.trim().slice(0,70)||'My artwork',w,h,selected,palette,undo,cells:new Uint8Array(cells),done:new Uint8Array(w*h)};
  undo.forEach(i=>p.done[i]=1);
  if(ink!==undefined){
   if(!Array.isArray(ink)||ink.length!==w*h||!ink.every(v=>valid(v,palette.length)))throw Error();
   p.ink=p.cells.slice();for(const i of undo)p.ink[i]=ink[i];
  }
  p.thumb=patternPreview(p);
  addPattern(p);
 }catch{
  show('Could not open file','<p>Choose a Lumina pattern or backup ending in .lumina.json.</p>');
 }
}
function restore(){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=()=>{if(input.files[0])importPattern(input.files[0])};
 input.click();
}
profiles.init().catch(storageWarning);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 const hadController=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(hadController)$('updateReady').hidden=false;
 });
 $('updateReady').onclick=()=>location.reload();
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  let lastCheck=Date.now();
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&navigator.onLine&&Date.now()-lastCheck>60000){
    lastCheck=Date.now();reg.update().catch(()=>{});
   }
  });
 }).catch(console.warn);
}
// Some touch engines skip a synthetic click immediately following a pinch.
// Recognise a short tap directly and discard only its duplicate click.
{
 const starts=new Map(),recent=new WeakMap();
 // Let the browser open Settings on click. Opening a dialog on pointerup
 // can redirect the following tap to its backdrop and close it immediately.
 const control=e=>e.target.closest('#studio button:not(#options)');
 document.addEventListener('pointerdown',e=>{
  const button=control(e);
  if(button&&e.pointerType!=='mouse')starts.set(e.pointerId,{button,x:e.clientX,y:e.clientY});
 },true);
 document.addEventListener('pointercancel',e=>starts.delete(e.pointerId),true);
 document.addEventListener('pointerup',e=>{
  const start=starts.get(e.pointerId);starts.delete(e.pointerId);
  if(!start||start.button.disabled||start.button!==control(e)||Math.hypot(start.x-e.clientX,start.y-e.clientY)>9)return;
  recent.set(start.button,performance.now());start.button.click();
 },true);
 document.addEventListener('click',e=>{
  const button=control(e);
  if(button&&e.isTrusted&&e.detail>0&&performance.now()-recent.get(button)<420){
   e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
}
