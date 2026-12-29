'use strict';
const paths={
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.7 2.5c-1.3.8-1.7 1.1-1.7 2.5M12 17h.01',
 settings:'M9.6 3.4a1.2 1.2 0 0 1 1.2-1.1h2.4a1.2 1.2 0 0 1 1.2 1.1l.3 1.3 2 1.2 1.3-.5a1.2 1.2 0 0 1 1.6.5l1.2 2.2a1.2 1.2 0 0 1-.3 1.6l-1.1.9v2.8l1.1.9a1.2 1.2 0 0 1 .3 1.6l-1.2 2.2a1.2 1.2 0 0 1-1.6.5l-1.3-.5-2 1.2-.3 1.3a1.2 1.2 0 0 1-1.2 1.1h-2.4a1.2 1.2 0 0 1-1.2-1.1l-.3-1.3-2-1.2-1.3.5a1.2 1.2 0 0 1-1.6-.5l-1.2-2.2a1.2 1.2 0 0 1 .3-1.6l1.1-.9v-2.8l-1.1-.9a1.2 1.2 0 0 1-.3-1.6l1.2-2.2A1.2 1.2 0 0 1 6 5.4l1.3.5 2-1.2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 full:'M3 9V4a1 1 0 0 1 1-1h5M15 3h5a1 1 0 0 1 1 1v5M21 15v5a1 1 0 0 1-1 1h-5M9 21H4a1 1 0 0 1-1-1v-5',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',more:'M5 12h.01M12 12h.01M19 12h.01',close:'M6 6l12 12M6 18 18 6',
 undo:'M3 10h11a6 6 0 0 1 0 12h-2M9 4l-6 6 6 6',
 left:'M14 5l-7 7 7 7',
 eye:'M2 12Q12-4 22 12Q12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5M12 18v5M1 12h5M18 12h5M12 11v2M11 12h2',
 fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M3 15v6h6M8 8h8v8H8z'
};
function icon(key){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='more'?3.3:1.9)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);el.title=el.ariaLabel||''});
decoration($('jewels').querySelector('canvas'));
const names=['Bloesem bij Fuji','Toffee in de bloemen','Dansende koi','Langs de kust','Het maanbos','Citroenen van Amalfi'];
const gallery=new Image();gallery.src='gallery.webp';
const defaults=names.map((name,j)=>({id:'demo'+j,demo:j,name,updated:0}));
const items=new Map();
let db,filter=0,busy=false,timer;
const modal=$('modal'),content=$('content');
const prefs={finger:false,mark:true,sparkle:!matchMedia('(prefers-reduced-motion: reduce)').matches};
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
 show('Zo werkt Lumina','<p><strong>Kies een kunstwerk</strong><br>Tik op een afbeelding of voeg je eigen foto toe. De app maakt een patroon van circa 15.000 rondjes.</p><p><strong>Leg één diamantje</strong><br>Kies rechts een kleur. Het getal onder het teken geeft aan hoeveel je er nog moet leggen. Tik met je Apple Pencil op een gemarkeerd rondje met hetzelfde teken. De steen klikt op zijn plek.</p><p><strong>Vind je volgende rondje</strong><br>Het vizier rechtsonder zoekt de dichtstbijzijnde vrije plek voor je kleur. Met één vinger verschuif je het werk. Gebruik twee vingers om te zoomen en te draaien.</p><p><strong>Bekijk het resultaat</strong><br>Tik op het oog voor een glinsterend voorbeeld. De knop tussen min en plus zet je werk recht en past het in beeld.</p><p><strong>Op je iPad</strong><br>Open de site in Safari, tik op Deel en kies Zet op beginscherm. Open Lumina via het icoon. Gebruik Mijn account in je overzicht om je werk aan je account te koppelen. Maak via de drie puntjes een reservekopie voordat je de app of websitegegevens verwijdert.</p>');
}
function settings(){
 show('Instellingen','');
 for(const [key,text] of [['sparkle','Glinstering bij beweging'],['mark','Gekozen kleur markeren'],['finger','Ook met je vinger leggen']]){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=prefs[key];label.textContent=text;
  input.onchange=()=>{prefs[key]=input.checked;try{localStorage.setItem('lumina-settings',JSON.stringify(prefs))}catch{}redraw()};
  label.append(input);content.append(label);
 }
 content.insertAdjacentHTML('beforeend','<p>Iedere tik legt maximaal één steentje. Met de vingeroptie uit kun je je hand op het scherm laten rusten.</p>');
 if(art)action('Mijn account',()=>{exitStudio();profiles.panel()});
 else{action('Mijn account',profiles.panel);action('Reservekopie openen',()=>restore())}
 if(canExpand)action(expanded()?'Volledig scherm verlaten':'Volledig scherm',()=>{modal.close();$('full').onclick()});
 action('Hoe werkt Lumina?',help);
}
$('settings').onclick=$('options').onclick=settings;$('help').onclick=help;
const root=document.documentElement;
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
  show('Volledig scherm',installed?'<p>iPadOS heeft volledig scherm niet toegestaan. Je kunt gewoon verder schilderen.</p>':'<p>Open Lumina in Safari, tik op <strong>Deel</strong> en kies <strong>Zet op beginscherm</strong>. Open de webapp daarna met het Lumina-icoon.</p>');
 }
};
function storageWarning(){notice('Opslaan lukt niet. Bewaar via de drie puntjes een reservekopie van je werk.',0);renderGallery()}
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
  card.querySelector('b').textContent=p.name;
  card.querySelector('.track i').style.width=count*100/n+'%';
  card.querySelector('.progress>span:last-child').textContent=percent(count,n);
  card.querySelector('.open').onclick=()=>start(p);
  card.querySelector('.more').setAttribute('aria-label','Opties voor '+p.name);
  card.querySelector('.more').onclick=()=>manage(p);
  grid.append(card);
 }
 $('empty').hidden=grid.querySelector('.card')!==null||!filter;
 $('empty').textContent=filter===1?'Je hebt nog geen kunstwerken in bewerking.':'Je hebt nog geen kunstwerken voltooid.';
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
 }catch(e){console.error(e);notice('Het kunstwerk kon niet worden geopend. Probeer het opnieuw.')}finally{busy=false}
}
function nameField(p){
 const input=document.createElement('input');input.type='text';input.maxLength=70;input.value=p.name;input.setAttribute('aria-label','Naam van het kunstwerk');content.append(input);return input;
}
function manage(p){
 show('Kunstwerk bewerken','');
 const field=nameField(p);
 action('Naam opslaan',()=>{p.name=field.value.trim()||p.name;saveArt(p,false,true);modal.close();renderGallery()},'primary');
 if(p.cells)action('Reservekopie bewaren',()=>backup(p));
 if(p.done?.some(Boolean))action('Opnieuw beginnen',()=>{
  show('Opnieuw beginnen?','<p>Alle gelegde diamantjes op dit kunstwerk worden weggehaald.</p>');
  action('Annuleren',()=>modal.close());action('Alle steentjes weghalen',()=>{p.done.fill(0);p.undo=[];p.selected=0;p.camera=null;saveArt(p);modal.close();renderGallery()},'danger');
 },'danger');
 if(p.demo===undefined)action('Kunstwerk verwijderen',()=>{
  show('Kunstwerk verwijderen?',profiles.uid()?'<p>Je verwijdert het patroon en de voortgang uit je account en van je gekoppelde apparaten.</p>':'<p>Je verwijdert het patroon en de voortgang van dit kunstwerk van dit apparaat.</p>');
  action('Annuleren',()=>modal.close());action('Verwijderen',()=>{
   modal.close();
   profiles.remove(p)
  },'danger');
 },'danger');
}
function newID(){return 'photo-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
$('add').onclick=()=>{$('photo').click()};
$('photo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 const url=URL.createObjectURL(file),img=new Image();img.src=url;
 try{
  await img.decode();
  const factor=Math.min(1,1400/Math.max(img.width,img.height));
  const source=sample(img,Math.max(1,Math.round(img.width*factor)),Math.max(1,Math.round(img.height*factor)));
  const scale=Math.min(1,640/Math.max(source.width,source.height));
  const thumb=sample(source,Math.max(1,Math.round(source.width*scale)),Math.max(1,Math.round(source.height*scale))).toDataURL('image/jpeg',.91);
  show('Nieuw kunstwerk','<img class="image" alt="Voorbeeld van het patroon"><p id="spec"></p>');
  const field=nameField({name:file.name.replace(/\.[^.]+$/,'').slice(0,70)});
  content.insertAdjacentHTML('beforeend','<label for="amount">Aantal kleuren <span id="amountText">36</span></label><input id="amount" type="range" min="25" max="45" value="36" style="width:100%;accent-color:#7445eb">');
  let pattern;
  function refresh(){
   pattern=toPattern(source,Number($('amount').value));content.querySelector('img').src=patternPreview(pattern);
   $('spec').textContent=pattern.w+' × '+pattern.h+'  ·  '+fmt(pattern.cells.length)+' steentjes  ·  '+pattern.palette.length+' kleuren';
  }
  $('amount').oninput=()=>$('amountText').textContent=$('amount').value;
  $('amount').onchange=refresh;refresh();
  action('Beginnen',()=>{
   const p={...pattern,name:field.value.trim()||'Mijn kunstwerk',thumb,id:newID()};
   saveArt(p);modal.close();changeFilter(0);start(p);
  },'primary');
 }catch(e){console.error(e);notice('Deze foto kon niet worden gelezen. Kies een andere afbeelding.')}finally{URL.revokeObjectURL(url)}
};
function backup(p){
 const data=JSON.stringify({version:1,name:p.name,w:p.w,h:p.h,palette:p.palette,cells:Array.from(p.cells),undo:p.undo,selected:p.selected});
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=p.name+'.lumina.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function restore(){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  try{
   if(file.size>2e6)throw Error();
   const {version,name,w,h,palette,cells,undo,selected}=JSON.parse(await file.text());
   const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
   if(version!==1||!valid(w,16000)||!valid(h,16000)||!w||!h||w*h>16000||typeof name!=='string'||
    !Array.isArray(palette)||!palette.length||palette.length>45||!palette.every(c=>Array.isArray(c)&&c.length===3&&c.every(t=>valid(t,256)))||
    !valid(selected,palette.length)||!Array.isArray(cells)||cells.length!==w*h||!cells.every(i=>valid(i,palette.length))||
    !Array.isArray(undo)||new Set(undo).size!==undo.length||!undo.every(i=>valid(i,w*h)))throw Error();
   const p={id:newID(),name:name.slice(0,70),w,h,selected,palette,undo,cells:new Uint8Array(cells),done:new Uint8Array(w*h)};
   undo.forEach(i=>p.done[i]=1);p.thumb=patternPreview(p);saveArt(p);modal.close();changeFilter(0);start(p);
  }catch{show('Ongeldige reservekopie','<p>Kies een bestand dat eindigt op .lumina.json.</p>')}
 };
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
