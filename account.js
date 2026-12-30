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
  if(!user)return 'Your artwork is saved on this device.';
  if(error)return error;
  if(!navigator.onLine)return 'Offline. Your work is saved on this device and will sync when you reconnect.';
  if(loading)return 'Syncing…';
  if(pending().length)return 'Saved on this device. Changes are waiting to sync.';
  return lastSync?'Last synced at '+new Date(lastSync).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})+'.':'Not synced yet.';
 }
 function header(){
  const b=$('account');b.disabled=!ready||signing;
  if(user)$('avatar').textContent=(user.displayName||user.email||'G').slice(0,1).toUpperCase();
  else $('avatar').innerHTML=icon('person');
  b.classList.toggle('connected',!!user);
  b.classList.toggle('pending',!!user&&!!(error||pending().length||loading||!lastSync));
  b.title='My account · '+status();b.setAttribute('aria-label',b.title);
  if($('syncInfo'))$('syncInfo').textContent=status();
 }
 function message(e){
  return ({
   'auth/popup-blocked':'Allow pop-ups for Lumina in Safari and try again.',
   'auth/popup-closed-by-user':'Sign-in canceled.',
   'auth/unauthorized-domain':'Add roel1980.github.io to the authorized domains in Firebase Authentication.',
   'auth/operation-not-allowed':'Enable Google in Firebase Authentication.',
   'auth/configuration-not-found':'Enable Firebase Authentication for Lumina.',
   'permission-denied':'Firestore denied access. Check the rules for Lumina. Your local work is safe.',
   'not-found':'Check that the default Firestore database exists.',
   'invalid-pattern':'Unable to open the saved pattern. Your local copy is safe.'
  })[e?.code]||'Sync failed. Your work is safe on this device. Please try again.';
 }
 // The immutable pattern includes the gallery image. Only the compact
 // placement order, custom colors, name and revision are sent on subsequent writes.
 function encode(bytes){
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
 }
 function history(p){
  const bytes=new Uint8Array((p.undo?.length||0)*2);
  p.undo?.forEach((v,i)=>{bytes[i*2]=v&255;bytes[i*2+1]=v>>8});
  return encode(bytes);
 }
 function invalid(){throw Object.assign(Error('Invalid pattern'),{code:'invalid-pattern'})}
 function decode(str){
  if(typeof str!=='string'||str.length>4*Math.ceil(MAX_CELLS*2/3))invalid();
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
  if(thumb.length>650000)thumb=patternPreview(p);
  return JSON.stringify({w:p.w,h:p.h,palette:p.palette,cells:encode(p.cells),thumb});
 }
 // The model never changes. A separate optional color layer travels with moves.
 function colorsOf(p){return p.ink?encode(p.ink):''}
 function readColors(data,p){
  if(!data)return null;
  const ink=decode(data);
  if(ink.length!==p.cells.length||ink.some(c=>c>=p.palette.length))invalid();
  return ink;
 }
 function unpack(id,d){
  if(!/^(demo[0-5]|photo-[a-zA-Z0-9-]+)$/.test(id)||typeof d.rev!=='string')invalid();
  if(d.deleted)return {id,deleted:true,rev:d.rev};
  if(typeof d.name!=='string'||!Number.isFinite(d.updated))invalid();
  const p={id,name:d.name.slice(0,70),updated:d.updated,rev:d.rev,base:d.moves,baseInk:d.ink||'',baseName:d.name};
  if(id.startsWith('demo'))p.demo=Number(id[4]);
  if(!d.model&&p.demo!==undefined)return p;
  const {w,h,palette,cells,thumb}=JSON.parse(d.model);
  if(!validGrid(w,h,palette))invalid();
  const grid=decode(cells);
  if(grid.length!==w*h||grid.some(v=>v>=palette.length))invalid();
  const undo=moves(d.moves,w*h),done=new Uint8Array(w*h);undo.forEach(i=>done[i]=1);
  Object.assign(p,{w,h,palette,cells:grid,done,undo,selected:0});
  p.ink=readColors(d.ink,p);
  if(p.ink)grid.forEach((v,i)=>{if(!done[i])p.ink[i]=v});
  if(p.demo===undefined)p.thumb=typeof thumb==='string'&&/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(thumb)?thumb:patternPreview(p);
  return p;
 }
 function compatible(p,q){
  return p.w===q.w&&p.h===q.h&&JSON.stringify(p.palette)===JSON.stringify(q.palette)&&p.cells?.every((v,i)=>q.cells[i]===v);
 }
 function combine(p,other){
  if(!other.cells)return p;
  if(!p.cells)return {...other,name:p.name};
  if(!compatible(p,other))return null;
  // Merge against the last synced moves and colors. If two edits disagree
  // on the same spot, keep both paintings via the existing conflict path.
  const before=new Set(moves(p.base||'',p.cells.length));
  const base=readColors(p.baseInk,p)||p.cells;
  const mine=p.ink||p.cells,theirs=other.ink||other.cells;
  const done=new Uint8Array(p.cells.length),ink=p.cells.slice();
  let custom=false;
  for(let i=0;i<done.length;i++){
   const a=p.done[i]?mine[i]:-1,b=other.done[i]?theirs[i]:-1,old=before.has(i)?base[i]:-1;
   if(a!==b&&a!==old&&b!==old)return null;
   const color=a!==old?a:b;
   if(color<0)continue;
   done[i]=1;ink[i]=color;
   if(color!==p.cells[i])custom=true;
  }
  // Keep the side that edited a color last in undo order.
  const local=new Set(p.undo.filter(i=>done[i]&&(!other.done[i]||mine[i]!==theirs[i]&&mine[i]!==base[i])));
  const undo=other.undo.filter(i=>done[i]&&!local.has(i));
  for(const i of local)undo.push(i);
  return {...p,done,undo,ink:custom?ink:null,name:p.name===p.baseName?other.name:p.name,updated:Math.max(p.updated,other.updated)};
 }
 function sibling(p){
  const copy={...p,id:newID(),name:p.name.slice(0,60)+' (copy)',thumb:p.thumb||patternPreview(p)};
  for(const key of ['demo','rev','base','baseInk','baseName','dirty'])delete copy[key];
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
   const order=history(next),ink=colorsOf(next);
   const fields={name:next.name,moves:order,ink,rev:revision,updated:next.updated||0,deleted:false};
   if(!data||!data.model)tx.set(ref,{...fields,model:model(next)});
   else tx.update(ref,fields);
   return {...next,rev:revision,base:order,baseInk:ink,baseName:next.name,dirty:null};
  });
  if(!active(token))return;
  const current=items.get(p.id)||deleted.get(p.id);
  if(current!==p||current.dirty!==snapshot.dirty){again=true;return}
  if(result.conflict){
   if(p.cells)sibling(p);
   install(result.conflict);
   if(art===p)exitChanged();
   notice('Both versions are saved in your gallery.',5000);
   return;
  }
  if(art===p){
   const changed=history(p)!==result.base||colorsOf(p)!==result.baseInk;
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
  const scroll=$('colors').scrollTop;
  openStudio(p);$('colors').scrollTop=scroll;anchor(middle,view.W/2,view.H/2,s,a);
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
    if(compatible(p,other)&&p.undo.every(i=>other.done[i]&&(p.ink||p.cells)[i]===(other.ink||other.cells)[i]))continue;
    sibling(p);
   }else if(deleted.has(p.id))sibling(p);
   else saveArt(p);
  }
  importable=[];modal.close();changeFilter(0);sync();
 }
 function offer(){
  show('Copy your artwork?','<p id="transfer"></p><p>Your local copies will stay on this device. If the same pattern has different progress in your account, Lumina keeps both versions.</p>');
  const n=importable.reduce((total,p)=>total+p.undo.length,0);
  $('transfer').textContent='Copy '+importable.length+(importable.length===1?' artwork':' artworks')+' with '+fmt(n)+' placed diamonds to '+(user.email||'your Google account')+'?';
  action('Copy artwork',copyLocal,'primary');action('Not now',()=>modal.close());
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
   show('Sign-in failed','<p id="authError"></p>');
   $('authError').textContent=e.code?.startsWith('auth/')?message(e):'Check your internet connection and try again.';
   action('Try again',login,'primary');
  }finally{signing=false;header()}
 }
 async function logout(){
  if(signing)return;
  signing=true;header();
  try{
   if(navigator.onLine&&pending().length)await sync();
   await sdk.signOut(auth);await switchProfile(null);
   notice('Signed out. You can now see your local artwork.');
  }catch{notice('Could not sign out. Please try again.')}
  finally{signing=false;header()}
 }
 function panel(){
  if(user){
   show('My account','<p class="identity"></p><p id="syncInfo" role="status"></p>');
   content.querySelector('.identity').textContent=user.email||user.displayName||'Google';
   action('Sync now',()=>sync(true),'primary');
   if(importable.length)action('Copy local artwork',offer);
   action('Sign out',logout);header();
  }else{
   show('My account','<p>Sign in with Google to access your artwork and progress on your other devices. Lumina creates your account the first time you sign in.</p><p>You decide whether to copy your local artwork to your account. Lumina saves your patterns, thumbnails and progress.</p>');
   if(auth){
    const b=action('Sign in with Google',login,'google');
    b.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5 5 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76A6.6 6.6 0 0 1 5.8 14.1H2.1v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.1a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.9 6.06L5.8 9.9A6.57 6.57 0 0 1 12 5.38z"/></svg>');
   }else content.insertAdjacentHTML('beforeend','<p id="syncInfo">Google sign-in is unavailable. You can keep working on this device.</p>');
   action('Continue on this device',()=>modal.close());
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
   if(!$('create').hidden)closeAdd();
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
