'use strict';
const paths={
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.7 2.5c-1.3.8-1.7 1.1-1.7 2.5M12 17h.01',
 settings:'M9.6 3.4a1.2 1.2 0 0 1 1.2-1.1h2.4a1.2 1.2 0 0 1 1.2 1.1l.3 1.3 2 1.2 1.3-.5a1.2 1.2 0 0 1 1.6.5l1.2 2.2a1.2 1.2 0 0 1-.3 1.6l-1.1.9v2.8l1.1.9a1.2 1.2 0 0 1 .3 1.6l-1.2 2.2a1.2 1.2 0 0 1-1.6.5l-1.3-.5-2 1.2-.3 1.3a1.2 1.2 0 0 1-1.2 1.1h-2.4a1.2 1.2 0 0 1-1.2-1.1l-.3-1.3-2-1.2-1.3.5a1.2 1.2 0 0 1-1.6-.5l-1.2-2.2a1.2 1.2 0 0 1 .3-1.6l1.1-.9v-2.8l-1.1-.9a1.2 1.2 0 0 1-.3-1.6l1.2-2.2A1.2 1.2 0 0 1 6 5.4l1.3.5 2-1.2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 full:'M3 9V4a1 1 0 0 1 1-1h5M15 3h5a1 1 0 0 1 1 1v5M21 15v5a1 1 0 0 1-1 1h-5M9 21H4a1 1 0 0 1-1-1v-5',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',more:'M5 12h.01M12 12h.01M19 12h.01',close:'M6 6l12 12M6 18 18 6',
 copy:'M9 9h12v12H9zM15 5V3H3v12h2',
 folder:'M3 19V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM3 10h18',
 left:'M14 5l-7 7 7 7',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5M12 18v5M1 12h5M18 12h5M12 11v2M11 12h2',
 fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6M8 8h8v8H8z'
};
function icon(key){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='more'?3.3:1.9)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.title=el.ariaLabel||''});
decoration($('jewels').querySelector('canvas'));
const originalNames=['Bloesem bij Fuji','Toffee in de bloemen','Dansende koi','Langs de kust','Het maanbos','Citroenen van Amalfi'];
const names=['Blossoms at Mount Fuji','Toffee in Bloom','Dancing Koi','Along the Coast','Moonlit Forest','Amalfi Lemons'];
const artTitle=p=>p.demo!==undefined&&p.name===originalNames[p.demo]?names[p.demo]:p.name;
const gallery=new Image();gallery.src='gallery.webp';
const defaults=names.map((name,j)=>({id:'demo'+j,demo:j,name,updated:0}));
const items=new Map();
let db,filter=0,busy=false,timer;
const modal=$('modal'),content=$('content');
const allowMotion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefs={leftHanded:false,finger:false,mark:true,sparkle:allowMotion,placementSparkle:allowMotion};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('lumina-settings')))}catch{}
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
 show('How to use Lumina','<p><strong>Choose your artwork</strong><br>Open a picture or tap Add artwork to load a Lumina file or turn a photo into a pattern.</p><p><strong>Place a diamond</strong><br>Choose a color from the side panel. Tap a matching circle with your Apple Pencil. The number below the symbol shows how many are left. When you see a check mark, choose the next color.</p><p><strong>Move around</strong><br>Drag with one finger. Pinch or rotate with two. Tap the target to find a spot or the button between minus and plus to fit the artwork on screen.</p><p><strong>Save your work</strong><br>Use My account to sync across devices. To save a backup, tap the three dots on an artwork in the gallery.</p><p><strong>On iPad</strong><br>Open Lumina in Safari and choose Share → Add to Home Screen.</p>');
}
function settings(){
 show('Settings','');
 for(const [key,text] of [['leftHanded','Left-handed mode'],['placementSparkle','Sparkle on placement'],['sparkle','Sparkle while moving'],['mark','Highlight selected color'],['finger','Place diamonds with a finger']]){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=prefs[key];input.setAttribute("role","switch");label.textContent=text;
  input.onchange=()=>{prefs[key]=input.checked;if(!prefs.placementSparkle)bursts.replaceChildren();root.classList.toggle("leftHanded",prefs.leftHanded);try{localStorage.setItem('lumina-settings',JSON.stringify(prefs))}catch{}redraw()};
  label.append(input);content.append(label);
 }
 content.insertAdjacentHTML('beforeend','<p>Left-handed mode puts the colors on the right. Turn it off to keep them on the left.</p>');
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
function coverShine(el,id){
 const c=canvas(720,520),g=c.getContext('2d');el.append(c);let seed=id.charCodeAt(id.length-1)+23;
 const rnd=()=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296};
 for(let i=0;i<36;i++){
  const x=rnd()*720,y=rnd()*520,r=i<5?9+rnd()*11:2+rnd()*5;
  g.globalAlpha=.6+rnd()*.4;g.shadowColor='white';g.shadowBlur=r*.9;star(g,x,y,r);
 }
}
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
  if(p.demo!==undefined){
   cover.style.backgroundImage='url(gallery.webp)';
   // Each square in the 3 x 2 sheet is centred in a cropped landscape frame.
   cover.style.backgroundSize='302% auto';
   cover.style.backgroundPositionX=['.16%','50%','99.84%'][p.demo%3];
   const offset=()=>{cover.style.backgroundPositionY=(cover.clientHeight/2-(Math.floor(p.demo/3)+.5)*cover.clientWidth*3.02/3)+'px'};
   const observer=new ResizeObserver(()=>{if(!cover.isConnected)observer.disconnect();else offset()});observer.observe(cover);
  }else{
   cover.style.background='center / cover no-repeat url('+p.thumb+')';
  }
  coverShine(cover,p.id);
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
   Object.assign(p,toPattern(c));saveArt(p,false,true);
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
  action('Cancel',()=>modal.close());action('Remove all diamonds',()=>{p.done.fill(0);p.undo=[];p.selected=0;p.camera=null;saveArt(p);modal.close();renderGallery()},'danger');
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
[[248,165,47],[249,94,125],[174,80,233],[104,80,238],[52,153,242],[26,189,173]].forEach((color,i)=>gem(sampleColors,31+59*i,36,28,color,i*.27));
const stones=$('stones');
let copiedTimer;
function showPrompt(expanded){
 $('promptText').hidden=!expanded;
 $('showPrompt').setAttribute('aria-expanded',expanded);
 $('showPrompt').textContent=expanded?'Hide full prompt':'Show full prompt';
}
$('showPrompt').onclick=()=>showPrompt($('promptText').hidden);
function diamondCount(){
 const value=stones.valueAsNumber;
 return Number.isFinite(value)?clamp(Math.round(value),Number(stones.min),MAX_CELLS):15000;
}
function updatePrompt(){
 const target=diamondCount();
 clearTimeout(copiedTimer);
 $('copyLabel').textContent='Copy full prompt';
 $('promptSummary').textContent='About '+fmt(target)+' diamonds · 45 colors';
 $('promptText').value=`Convert the attached photo into a downloadable artwork.lumina.json file for Lumina, an iPad diamond painting app. Aim for about ${target} diamonds and exactly 45 colors. One square grid cell represents one diamond. Everything needed to make the file is below.

Use code to read the actual photo and write the file. If no photo is attached, ask me for it. If you cannot process photos or provide a downloadable file, say so instead of inventing data or a link.

1. Apply the photo’s orientation, flatten transparency onto white and convert to sRGB. Keep the whole picture. Choose positive integer dimensions w (columns) and h (rows) that preserve the aspect ratio and give about ${target} cells. Start with w = round(sqrt(${target} * image_width / image_height)) and h = round(${target} / w). Adjust so both sides are between 1 and 4096 and 45 <= w*h <= ${MAX_CELLS}.
2. Resample to w by h using area averaging or Lanczos. Quantize to 45 distinct RGB colors, preferably in a perceptual color space. Avoid dithering. Preserve edges and small details. For a photo with very few colors, introduce closely related shades. Sort the palette from most to least used and remap every cell to the sorted palette.
3. Save a single UTF-8 JSON object under 2,000,000 bytes with these exact case-sensitive keys:
- "version" is the integer 1.
- "name" is a short English title for the photo, at most 70 characters.
- "w" and "h" are the integer grid dimensions.
- "palette" is an array of exactly 45 distinct RGB triples. Each triple is [red,green,blue] with three integer values from 0 to 255. No hex strings or alpha channel.
- "cells" is one flat array of exactly w*h integers. Each integer is a zero-based index from 0 to 44 into "palette". Start at the top left, go left to right, then top to bottom. The cell at column x and row y is cells[y*w+x].
- "undo" is [] and "selected" is 0. This starts the artwork at 0% progress.

Tiny illustration of the format only (3 columns, 2 rows, 2 colors):
{"version":1,"name":"Example","w":3,"h":2,"palette":[[25,80,170],[255,205,80]],"cells":[0,1,0,1,0,0],"undo":[],"selected":0}
Use the photo, requested size and all 45 colors for the actual file.

4. Reopen the file with a JSON parser. Check all keys, types, lengths, limits and index values. Confirm that all 45 colors are used. Reconstruct the image from the saved cells and palette to verify the orientation and colors. Correct any errors before delivery.
5. Give me the downloadable artwork.lumina.json file and state the actual dimensions, diamond count and color count. The file must contain the complete data without comments, Markdown, omitted cells or placeholders. Do not paste the large array into chat.`;
 $('promptText').scrollTop=0;
 for(const b of document.querySelectorAll('[data-step]'))b.disabled=Number(b.dataset.step)<0?target<=Number(stones.min):target>=MAX_CELLS;
}
stones.oninput=updatePrompt;
stones.onchange=()=>{stones.value=diamondCount();updatePrompt()};
for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>{
 stones.value=diamondCount()+Number(b.dataset.step);stones.onchange();
};
$('copyPrompt').onclick=async()=>{
 const field=$('promptText');
 try{await navigator.clipboard.writeText(field.value)}
 catch{
  showPrompt(true);field.focus();field.select();field.setSelectionRange(0,field.value.length);
  let copied=false;
  try{copied=document.execCommand('copy')}catch{}
  if(!copied){notice('Select the prompt and tap Copy.');return}
  field.blur();
 }
 $('copyLabel').textContent='Copied ✓';
 clearTimeout(copiedTimer);copiedTimer=setTimeout(()=>$('copyLabel').textContent='Copy full prompt',2200);
};
function closeAdd(){
 $('create').hidden=true;$('home').hidden=false;
 $('add').focus({preventScroll:true});
}
$('add').onclick=()=>{
 $('home').hidden=true;$('create').hidden=false;$('create').scrollTop=0;
 $('fileError').hidden=true;showPrompt(false);updatePrompt();$('createTitle').focus({preventScroll:true});
};
$('cancelAdd').onclick=closeAdd;
$('fromPhoto').onclick=()=>{$('fileError').hidden=true;$('photo').click()};
$('chooseImage').onclick=()=>{$('fileError').hidden=true;$('patternFile').click()};
$('patternFile').onchange=e=>{
 const file=e.target.files[0];e.target.value='';
 if(file)importPattern(file);
};
function addPattern(p){
 saveArt(p);
 if(modal.open)modal.close();
 if(!$('create').hidden)closeAdd();
 changeFilter(0);start(p);
}
$('photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 const url=URL.createObjectURL(file),img=new Image();img.src=url;
 try{
  await img.decode();
  const factor=Math.min(1,1400/Math.max(img.width,img.height));
  const source=sample(img,Math.max(1,Math.round(img.width*factor)),Math.max(1,Math.round(img.height*factor)));
  const scale=Math.min(1,640/Math.max(source.width,source.height));
  const thumb=sample(source,Math.max(1,Math.round(source.width*scale)),Math.max(1,Math.round(source.height*scale))).toDataURL('image/jpeg',.91);
  show('New artwork','<img class="image" alt="Pattern preview"><p id="spec"></p>');
  const field=nameField({name:file.name.replace(/\.[^.]+$/,'').slice(0,70)});
  const pattern=toPattern(source,diamondCount());
  content.querySelector('img').src=patternPreview(pattern);
  $('spec').textContent=pattern.w+' × '+pattern.h+'  ·  '+fmt(pattern.cells.length)+' diamonds  ·  '+pattern.palette.length+' colors';
  action('Start painting',()=>{
   const p={...pattern,name:field.value.trim()||'My artwork',thumb,id:newID()};
   addPattern(p);
  },'primary');
 }catch(e){console.error(e);notice('Could not open this photo. Choose another image.')}finally{URL.revokeObjectURL(url)}
};
function backup(p){
 const data=JSON.stringify({version:1,name:p.name,w:p.w,h:p.h,palette:p.palette,cells:Array.from(p.cells),undo:p.undo,selected:p.selected});
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=p.name+'.lumina.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function importPattern(file){
 try{
  if(file.size>2e6)throw Error();
  const {version,name,w,h,palette,cells,undo,selected}=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
  if(version!==1||!validGrid(w,h,palette)||typeof name!=='string'||
   !valid(selected,palette.length)||!Array.isArray(cells)||cells.length!==w*h||!cells.every(i=>valid(i,palette.length))||
   !Array.isArray(undo)||undo.length>cells.length||new Set(undo).size!==undo.length||!undo.every(i=>valid(i,w*h)))throw Error();
  const p={id:newID(),name:name.trim().slice(0,70)||'My artwork',w,h,selected,palette,undo,cells:new Uint8Array(cells),done:new Uint8Array(w*h)};
  undo.forEach(i=>p.done[i]=1);p.thumb=patternPreview(p);
  addPattern(p);
 }catch{
  const msg='Choose a Lumina pattern or backup ending in .lumina.json. If an AI made this file, ask it to check the file against the prompt and try again.';
  if($('create').hidden)show('Could not open file','<p>'+msg+'</p>');
  else{$('fileError').textContent=msg;$('fileError').hidden=false;$('fileError').scrollIntoView({block:'nearest'})}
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
