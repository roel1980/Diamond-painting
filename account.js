'use strict';
// Guest data stays in the original database. Never switch the backing store
// of an open painting. A signed-in profile has its own persistent local queue.
const profiles=(()=>{
 const localName='Lumina-Diamond-Painting';
 let sdk,auth,store,user=null,scope,ready=false,loading=false,error='',lastSync=0;
 let pushTimer,retryTimer,firstWrite=0,running=null,again=false,refresh=false;
 let session=0,signing=false,importable=[];
 const deleted=new Map();
 const uid=()=>user?.uid;
 const active=token=>token===session&&user&&auth.currentUser?.uid===uid();
 const pending=()=>[...items.values(),...deleted.values()].filter(p=>p.dirty);
 const stamp=()=>Date.now()+'-'+Math.random().toString(36).slice(2);
 function localStore(name){
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open(name,1);
   request.onupgradeneeded=()=>request.result.createObjectStore('works',{keyPath:'id'});
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const handle=request.result;handle.onversionchange=()=>handle.close();
    const read=handle.transaction('works').objectStore('works').getAll();
    read.onerror=()=>reject(read.error);
    read.onsuccess=()=>resolve({handle,records:read.result});
   };
  });
 }
 function persist(p){
  try{
   const tx=db.transaction('works','readwrite');
   tx.objectStore('works').put(p);tx.onabort=storageWarning;
  }catch{storageWarning()}
 }
 function status(){
  if(!user)return 'Je kunstwerken staan op dit apparaat.';
  if(error)return error;
  if(!navigator.onLine)return 'Offline. Je werk blijft op dit apparaat en wordt later bijgewerkt.';
  if(loading)return 'Bezig met synchroniseren…';
  if(pending().length)return 'Lokaal bewaard. Er staan wijzigingen klaar om te synchroniseren.';
  return lastSync?'Gesynchroniseerd om '+new Date(lastSync).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'})+'.':'Nog niet gesynchroniseerd.';
 }
 function header(){
  const b=$('account');b.disabled=!ready||signing;
  if(user)$('avatar').textContent=(user.displayName||user.email||'G').slice(0,1).toUpperCase();
  else $('avatar').innerHTML=icon('person');
  b.classList.toggle('connected',!!user);
  b.classList.toggle('pending',!!user&&!!(error||pending().length||loading||!lastSync));
  b.title='Mijn account · '+status();b.setAttribute('aria-label',b.title);
  if($('syncInfo'))$('syncInfo').textContent=status();
 }
 function message(e){
  return ({
   'auth/popup-blocked':'Sta pop-ups voor Lumina toe in Safari en probeer het opnieuw.',
   'auth/popup-closed-by-user':'Aanmelden geannuleerd.',
   'auth/unauthorized-domain':'Voeg roel1980.github.io toe aan de toegestane domeinen in Firebase Authentication.',
   'auth/operation-not-allowed':'Activeer Google in Firebase Authentication.',
   'auth/configuration-not-found':'Activeer Firebase Authentication voor Lumina.',
   'permission-denied':'Firestore geeft geen toegang. Controleer de Lumina-regels. Je lokale werk blijft bewaard.',
   'not-found':'Controleer of de standaarddatabase van Firestore bestaat.',
   'invalid-pattern':'Dit opgeslagen patroon kon niet veilig worden geopend. De lokale kopie blijft bewaard.'
  })[e?.code]||'Synchronisatie is niet gelukt. Je werk blijft op dit apparaat. Probeer het opnieuw.';
 }
 // The immutable pattern includes the gallery image. Only the compact
 // placement order, name and revision are sent on subsequent writes.
 function encode(bytes){return btoa(String.fromCharCode(...bytes))}
 function history(p){
  const bytes=new Uint8Array((p.undo?.length||0)*2);
  p.undo?.forEach((v,i)=>{bytes[i*2]=v&255;bytes[i*2+1]=v>>8});
  return encode(bytes);
 }
 function invalid(){throw Object.assign(Error('Invalid pattern'),{code:'invalid-pattern'})}
 function decode(str){
  if(typeof str!=='string'||str.length>44000)invalid();
  return Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
 }
 function moves(str,n){
  const data=decode(str),list=[],seen=new Set();
  if(data.length%2)invalid();
  for(let i=0;i<data.length;i+=2){
   const v=data[i]+256*data[i+1];if(v>=n||seen.has(v))invalid();
   seen.add(v);list.push(v);
  }
  return list;
 }
 function model(p){
  if(!p.cells)return null;
  let thumb=p.thumb||'';
  if(thumb.length>780000)thumb=patternPreview(p);
  return JSON.stringify({w:p.w,h:p.h,palette:p.palette,cells:encode(p.cells),thumb});
 }
 function unpack(id,d){
  if(!/^(demo[0-5]|photo-[a-zA-Z0-9-]+)$/.test(id)||typeof d.rev!=='string')invalid();
  if(d.deleted)return {id,deleted:true,rev:d.rev};
  if(typeof d.name!=='string'||!Number.isFinite(d.updated))invalid();
  const p={id,name:d.name.slice(0,70),updated:d.updated,rev:d.rev,base:d.moves,baseName:d.name};
  if(id.startsWith('demo'))p.demo=Number(id[4]);
  if(!d.model&&p.demo!==undefined)return p;
  const {w,h,palette,cells,thumb}=JSON.parse(d.model);
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>16000||
    !Array.isArray(palette)||palette.length<1||palette.length>45||!palette.every(c=>Array.isArray(c)&&c.length===3&&c.every(t=>Number.isInteger(t)&&t>=0&&t<256)))invalid();
  const grid=decode(cells);
  if(grid.length!==w*h||grid.some(v=>v>=palette.length))invalid();
  const undo=moves(d.moves,w*h),done=new Uint8Array(w*h);undo.forEach(i=>done[i]=1);
  Object.assign(p,{w,h,palette,cells:grid,done,undo,selected:0});
  if(p.demo===undefined)p.thumb=typeof thumb==='string'&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(thumb)?thumb:patternPreview(p);
  return p;
 }
 function withProgress(p,list){
  const done=new Uint8Array(p.cells.length);list.forEach(i=>done[i]=1);
  return {...p,done,undo:list};
 }
 function compatible(p,q){
  return p.w===q.w&&p.h===q.h&&JSON.stringify(p.palette)===JSON.stringify(q.palette)&&p.cells?.every((v,i)=>q.cells[i]===v);
 }
 function combine(p,other){
  if(!other.cells)return p;
  if(!p.cells)return {...other,name:p.name};
  if(!compatible(p,other))return null;
  // Three-way merge. Explicit undo removes a stone from the common base.
  // Concurrent additions from either device survive, retaining undo order.
  const before=new Set(moves(p.base||'',p.cells.length));
  const order=other.undo.filter(i=>!before.has(i)||p.done[i]);
  for(const i of p.undo)if(!other.done[i]&&!before.has(i))order.push(i);
  return withProgress({...p,name:p.name===p.baseName?other.name:p.name,updated:Math.max(p.updated,other.updated)},order);
 }
 function sibling(p){
  const copy={...p,id:newID(),name:p.name.slice(0,60)+' (kopie)',thumb:p.thumb||patternPreview(p)};
  for(const key of ['demo','rev','base','baseName','dirty'])delete copy[key];
  saveArt(copy);
 }
 function install(p){
  if(p.deleted){items.delete(p.id);deleted.set(p.id,p)}
  else{deleted.delete(p.id);items.set(p.id,p)}
  persist(p);
 }
 async function push(p,token){
  const snapshot=structuredClone(p),revision=stamp(),ref=sdk.doc(scope,p.id);
  const result=await sdk.runTransaction(store,async tx=>{
   if(!active(token))throw Error('session');
   const remote=await tx.get(ref),data=remote.exists()?remote.data():null;
   if(!active(token))throw Error('session');
   if(snapshot.deleted){
    tx.set(ref,{deleted:true,rev:revision});return {id:p.id,deleted:true,rev:revision};
   }
   let next=snapshot;
   if(data&&data.rev!==snapshot.rev){
    const fromCloud=unpack(p.id,data);
    next=fromCloud.deleted?null:combine(snapshot,fromCloud);
    if(!next)return {conflict:fromCloud};
   }
   const order=history(next);
   const fields={name:next.name,moves:order,rev:revision,updated:next.updated||0,deleted:false};
   if(!data||!data.model)tx.set(ref,{...fields,model:model(next)});
   else tx.update(ref,fields);
   return {...next,rev:revision,base:order,baseName:next.name,dirty:null};
  });
  if(!active(token))return;
  const current=items.get(p.id)||deleted.get(p.id);
  if(current!==p||current.dirty!==snapshot.dirty){again=true;return}
  if(result.conflict){
   if(p.cells)sibling(p);
   install(result.conflict);
   if(art===p)exitChanged();
   notice('De andere versie is apart bewaard. Bekijk je kunstwerken.',5000);
   return;
  }
  if(art===p){
   const changed=history(p)!==result.base;
   Object.assign(p,result);
   if(changed)reopen(p);
   persist(p);
  }else install(result);
 }
 function exitChanged(){
  art=null;touches.clear();$('studio').hidden=true;$('home').hidden=false;setStudioMode(false);renderGallery();
 }
 function reopen(p){
  const middle=local(view.W/2,view.H/2),s=view.s,a=view.a;
  p.selected=Math.min(art.selected,p.palette.length-1);
  openStudio(p);anchor(middle,view.W/2,view.H/2,s,a);
 }
 async function pull(token){
  const docs=await sdk.getDocs(scope);
  if(!active(token))return;
  for(const record of docs.docs){
   const p=items.get(record.id)||deleted.get(record.id),data=record.data();
   if(p?.dirty||p?.rev===data.rev)continue;
   const remote=unpack(record.id,data);
   if(p?.camera)remote.camera=p.camera;
   if(p?.selected!==undefined&&p.selected<remote.palette?.length)remote.selected=p.selected;
   install(remote);
   if(p&&art===p){if(remote.deleted)exitChanged();else if(remote.cells)reopen(remote)}
  }
 }
 function sync(fetchAll=false){
  if(!user||!ready||!navigator.onLine){header();return Promise.resolve()}
  refresh||=fetchAll;
  if(running){again=true;return running}
  const token=session;
  clearTimeout(pushTimer);clearTimeout(retryTimer);firstWrite=0;
  loading=true;error='';header();
  running=(async()=>{
   await Promise.resolve();
   try{
    do{
     again=false;
     if(refresh){refresh=false;await pull(token)}
     if(!active(token))return;
     for(const p of pending()){
      if(!active(token))return;
      if(p.dirty&&(items.get(p.id)===p||deleted.get(p.id)===p))await push(p,token);
     }
    }while(again&&active(token)&&!art);
    if(active(token))lastSync=Date.now();
   }catch(e){
    if(!active(token))return;
    error=message(e);
    if(!modal.open)notice(error,5500);
    if(e.code!=='permission-denied')retryTimer=setTimeout(()=>sync(true),60000);
   }finally{
    if(token===session){
     running=null;loading=false;header();
     if(!art)renderGallery();
     if(!error&&(pending().length||refresh))schedule();
    }
   }
  })();
  return running;
 }
 function schedule(){
  if(!user)return;
  header();clearTimeout(pushTimer);firstWrite||=Date.now();
  pushTimer=setTimeout(()=>sync(),Math.max(0,Math.min(3500,15000-(Date.now()-firstWrite))));
 }
 function save(p,changed){
  items.set(p.id,p);
  if(user&&changed){p.dirty=stamp();schedule()}
  persist(p);
 }
 function remove(p){
  if(user){install({id:p.id,deleted:true,dirty:stamp()});schedule();renderGallery();sync();return}
  try{
   const tx=db.transaction('works','readwrite');tx.objectStore('works').delete(p.id);
   tx.oncomplete=()=>{items.delete(p.id);renderGallery()};tx.onabort=storageWarning;
  }catch{storageWarning()}
 }
 function copyLocal(){
  for(const entry of importable){
   const p=structuredClone(entry),other=items.get(p.id);
   if(other?.cells){
    if(compatible(p,other)&&p.undo.every(i=>other.done[i]))continue;
    sibling(p);
   }else if(deleted.has(p.id))sibling(p);
   else saveArt(p);
  }
  importable=[];modal.close();changeFilter(0);sync();
 }
 function offer(){
  show('Werk meenemen?','<p id="transfer"></p><p>Je lokale kopieën blijven bewaard. Als een patroon al in je account staat met andere voortgang, bewaart Lumina beide versies.</p>');
  const n=importable.reduce((total,p)=>total+p.undo.length,0);
  $('transfer').textContent='Kopieer '+importable.length+' '+(importable.length===1?'kunstwerk':'kunstwerken')+' met '+fmt(n)+' gelegde steentjes naar '+(user.email||'je Google-account')+'?';
  action('Meenemen',copyLocal,'primary');action('Nu niet',()=>modal.close());
 }
 async function switchProfile(next,ask=false){
  const token=++session;clearTimeout(pushTimer);clearTimeout(retryTimer);
  running=null;loading=false;again=refresh=false;error='';lastSync=0;firstWrite=0;
  ready=false;header();$('home').inert=true;
  const target=next?localName+'-'+firebaseConfig.projectId+'-'+next.uid:localName;
  const local=await localStore(target);
  if(token!==session){local.handle.close();return}
  if(art)exitStudio();if(modal.open)modal.close();db?.close();
  db=local.handle;user=next;scope=user?sdk.collection(store,'lumina',uid(),'works'):null;
  deleted.clear();items.clear();importable=[];
  for(const p of defaults)items.set(p.id,{...p});
  for(const p of local.records)(p.deleted?deleted:items).set(p.id,p);
  ready=true;$('home').inert=false;changeFilter(0);header();
  if(!user)return;
  const guest=await localStore(localName);guest.handle.close();
  if(!active(token))return;
  importable=guest.records.filter(p=>p.cells&&(p.demo===undefined||p.undo.length));
  await sync(true);
  if(!active(token)||art||modal.open)return;
  if(ask&&importable.length)offer();
  else if(ask)panel();
 }
 async function login(){
  if(!auth||signing)return;
  signing=true;header();
  try{
   const provider=new sdk.GoogleAuthProvider();
   provider.setCustomParameters({prompt:'select_account'});
   const result=await sdk.signInWithPopup(auth,provider);
   await switchProfile(result.user,true);
  }catch(e){
   show('Aanmelden niet voltooid','<p id="authError"></p>');
   $('authError').textContent=e.code?.startsWith('auth/')?message(e):'Aanmelden is niet gelukt. Controleer je verbinding.';
   action('Opnieuw proberen',login,'primary');
  }finally{signing=false;header()}
 }
 async function logout(){
  if(signing)return;
  signing=true;header();
  try{
   if(navigator.onLine&&pending().length)await sync();
   await sdk.signOut(auth);await switchProfile(null);
   notice('Uitgelogd. Je ziet nu je lokale kunstwerken.');
  }catch{notice('Uitloggen is niet gelukt. Probeer het opnieuw.')}
  finally{signing=false;header()}
 }
 function panel(){
  if(user){
   show('Mijn account','<p class="identity"></p><p id="syncInfo" role="status"></p>');
   content.querySelector('.identity').textContent=user.email||user.displayName||'Google';
   action('Nu synchroniseren',()=>sync(true),'primary');
   if(importable.length)action('Lokaal werk meenemen',offer);
   action('Uitloggen',logout);header();
  }else{
   show('Mijn account','<p>Log in met Google om je kunstwerken en voortgang op je andere apparaten te openen. De eerste keer maakt Lumina een account voor je aan.</p><p>Je kiest zelf of je bestaande werk meegaat. Lumina bewaart het patroon, de voorbeeldafbeelding en je voortgang.</p>');
   if(auth){
    const b=action('Inloggen met Google',login,'google');
    b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5 5 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76A6.6 6.6 0 0 1 5.8 14.1H2.1v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.1a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.9 6.06L5.8 9.9A6.57 6.57 0 0 1 12 5.38z"/></svg>');
   }else content.insertAdjacentHTML('beforeend','<p id="syncInfo">Google-login is nog niet beschikbaar. Je kunt lokaal verder werken.</p>');
   action('Lokaal verdergaan',()=>modal.close());
  }
 }
 async function init(){
  $('account').onclick=panel;
  if(firebaseConfig?.projectId){
   try{
    sdk=await import('./firebase.js');
    const app=sdk.initializeApp(firebaseConfig,'lumina');
    auth=sdk.getAuth(app);store=sdk.getFirestore(app);await auth.authStateReady();
   }catch{auth=null}
  }
  await switchProfile(auth?.currentUser||null);
  function openRequestedAccount(){
   if(location.hash!=='#account'||!ready)return;
   window.history.replaceState(null,'',location.pathname+location.search);
   if(art)exitStudio();
   panel();
  }
  openRequestedAccount();
  window.addEventListener('hashchange',openRequestedAccount);
  if(auth)sdk.onAuthStateChanged(auth,next=>{
   if(!signing&&ready&&(next?.uid||null)!==(uid()||null))switchProfile(next).catch(storageWarning);
  });
 }
 window.addEventListener('online',()=>sync(true));
 window.addEventListener('offline',header);
 window.addEventListener('pagehide',()=>{if(pending().length)sync()});
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)sync(true);else if(pending().length)sync();
 });
 return {init,save,remove,uid,panel,sync};
})();
