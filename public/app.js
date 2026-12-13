function hasFamilyPlan(){return current?.me?.features?.sosAudio===true;}
function requireFamilyPlan(){if(!hasFamilyPlan()){showView('settings');openProfileSettings('premium');throw Error('Per questa funzione serve l’abbonamento ZYRO 360.');}}
// Avoid text-node replacement and observer/layout work on unchanged live UI.
function setZyroTextIfChanged(node,value){
 if(!node)return;
 const text=String(value??'');
 if(node.textContent!==text)node.textContent=text;
}
function updateMarkupIfChanged(node,html){
 if(node._zyroMarkup===html)return;
 node._zyroMarkup=html;node.innerHTML=html;
}
'use strict';
function currentDeviceInfo(){
 const d=window.ZyroDeviceInfo;
 return d?.source==='android-app'?d:{source:'browser'};
}
let deviceSyncKey='';
async function syncDeviceInfo(){
 if(!current?.me?.id)return;
 const id=current.me.id,device=currentDeviceInfo(),key=id+JSON.stringify(device);
 if(key===deviceSyncKey)return;deviceSyncKey=key;
 try{await post('/api/settings/device',{device});}catch{if(deviceSyncKey===key)deviceSyncKey='';}
}
function adminDeviceLabel(d){
 if(!d)return 'Non ancora rilevato';
 const phone=[d.manufacturer,d.model].filter(Boolean).join(' ');
 return [phone||'Marca e modello non disponibili',[d.platform,d.osVersion].filter(Boolean).join(' ')].join(' · ');
}
window.addEventListener('zyro:android-ready',()=>{void syncDeviceInfo();});
const $ = id => document.getElementById(id);
let current = null;
let zyroGroupCodeLastCircleId='';
let adminUsersCache = [];
let creatorIpBans2161=[],adminUserRenderKey2163='',adminOrphanIpKey2163='';
let adminReportsCache=[];
let adminRecoveryRequests=[];
let adminTab='reports';
let adminLoadPromise=null;
let adminArchivedView=false;
let adminLoaded = false;
let adminLoadPending = false;
let adminLastAttemptAt = 0;
let socket = null;
let wsRetry = null;
let wsConnectedAt = 0;
let wsLastMessageAt = 0;
let wsLastProbeAt = 0;
let wsConnectStartedAt = 0;
let wsReconnectAttempts = 0;
let watchId = null;
let lastCoords = null;
let homeGpsLiveFixAt=0, homeGpsImmediate=null, homeGpsNativeImmediate=null;
// Restore only the map camera, never a live fix or a location used for SOS/dispatch.
// Device-local, account-bound, short-lived and deliberately rounded (~100 m).
const HOME_GPS_CAMERA_KEY='zyro.home.gps.camera.v1', HOME_GPS_CAMERA_AGE=30*60*1000;
let homeGpsHint=null, homeGpsSavedAt=0, homeGpsFastSequence=0;
let homeGpsCameraMap=null, homeGpsCameraOwner=null, homeGpsCameraSource='',homeNativeCameraBoot=null;
function clearHomeGpsCamera(){
 ++homeGpsFastSequence;homeGpsHint=null;homeGpsSavedAt=0;homeNativeCameraBoot=null;
 homeGpsLiveFixAt=0;homeGpsImmediate=null;homeGpsNativeImmediate=null;
 homeGpsCameraMap=null;homeGpsCameraOwner=null;homeGpsCameraSource='';
 try{localStorage.removeItem(HOME_GPS_CAMERA_KEY);}catch{}
}
function restoreHomeGpsCamera(){
 homeGpsHint=null;homeGpsSavedAt=0;
 if(current?.me?.sharing!==true||window.ZyroAndroidLocationEnabled===false){clearHomeGpsCamera();return;}
 try{
  const c=JSON.parse(localStorage.getItem(HOME_GPS_CAMERA_KEY)||'null'),age=Date.now()-c?.at;
  if(c?.owner===current.me.id&&Number.isFinite(age)&&age>=0&&age<=HOME_GPS_CAMERA_AGE&&
     Number.isFinite(c.lat)&&Number.isFinite(c.lon)&&Math.abs(c.lat)<=85&&Math.abs(c.lon)<=180&&
     Number.isInteger(c.zoom)&&c.zoom>=12&&c.zoom<=18){homeGpsHint=c;return;}
 }catch{}
 clearHomeGpsCamera();
}
function rememberHomeGpsCamera(p,zoom){
 const now=Date.now(),at=Number(p.timestamp),c=p.coords;
 if(current?.me?.sharing!==true||!validDeviceFix(c)||!Number.isFinite(c.accuracy)||c.accuracy>200||
    !Number.isFinite(at)||at>now+1000||now-at>15000)return;
 if(homeGpsSavedAt&&now-homeGpsSavedAt<10000)return;
 const hint={owner:current.me.id,lat:Math.round(c.latitude*1000)/1000,lon:Math.round(c.longitude*1000)/1000,
  zoom:16,at:Math.min(at,now)};
 homeGpsHint=hint;homeGpsSavedAt=now;
 try{localStorage.setItem(HOME_GPS_CAMERA_KEY,JSON.stringify(hint));}catch{}
}
// A cached OS fix is a camera hint only, never a live position or safety payload.
function requestFastHomeGpsCamera(){
 if(current?.me?.sharing!==true||window.ZyroAndroidLocationEnabled===false||
    geoPermissionBlocked||!navigator.geolocation||mapValidPoint(lastCoords)||homeGpsHint)return;
 const owner=current.me.id,sequence=++homeGpsFastSequence;
 navigator.geolocation.getCurrentPosition(p=>{
  const c=p.coords,at=Number(p.timestamp),age=Date.now()-at;
  if(sequence!==homeGpsFastSequence||current?.me?.id!==owner||current.me.sharing!==true||
     geoPermissionBlocked||window.ZyroAndroidLocationEnabled===false||mapValidPoint(lastCoords)||homeGpsHint||
     !validDeviceFix(c)||!Number.isFinite(c.accuracy)||c.accuracy>200||
     !Number.isFinite(age)||age<0||age>HOME_GPS_CAMERA_AGE)return;
  homeGpsHint={owner,lat:Math.round(c.latitude*1000)/1000,lon:Math.round(c.longitude*1000)/1000,zoom:16,at};
  ownCentered=false;renderHomeGpsOnly();
 },()=>{}, {enableHighAccuracy:true,maximumAge:HOME_GPS_CAMERA_AGE,timeout:1800});
}
// On resume the WebView watch can still exist but wait for its next callback.
// Request one fresh local fix in parallel; never publish this extra read or
// reuse an old camera hint as a live position. Native background delivery stays independent.
function requestImmediateHomeGpsFix(){
 if(document.hidden||current?.me?.sharing!==true||geoPermissionBlocked||
    window.ZyroAndroidLocationEnabled===false||!navigator.geolocation)return;
 const now=Date.now(),owner=current.me.id;
 if(mapValidPoint(lastCoords)&&homeGpsLiveFixAt>0&&now-homeGpsLiveFixAt>=0&&now-homeGpsLiveFixAt<=2000)return;
 if(homeGpsImmediate?.owner===owner&&now-homeGpsImmediate.startedAt<8500)return;
 const request={owner,startedAt:now},before=lastCoords;
 homeGpsImmediate=request;
 const finish=()=>{if(homeGpsImmediate===request)homeGpsImmediate=null;};
 try{navigator.geolocation.getCurrentPosition(p=>{
  if(homeGpsImmediate!==request)return;
  finish();
  const c=p.coords,at=Number(p.timestamp),age=Date.now()-at;
  if(document.hidden||current?.me?.id!==owner||current.me.sharing!==true||
     geoPermissionBlocked||window.ZyroAndroidLocationEnabled===false||lastCoords!==before||
     !validDeviceFix(c)||!Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>200||
     !Number.isFinite(age)||age<0||age>3000||at<homeGpsLiveFixAt)return;
  homeGpsLiveFixAt=at;
  lastCoords={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,
   heading:Number.isFinite(headingMotion.display)?headingMotion.display:null};
  rememberHomeGpsCamera(p,16);geolocationError='';ownCentered=false;renderHomeGpsOnly();
 },finish,{enableHighAccuracy:true,maximumAge:1000,timeout:8000});}catch{finish();}
}
// Android's existing foreground navigation bridge reads a recent physical fix
// directly from LocationManager, independently of a paused WebView watch.
// This read is local-only, bounded and never changes sharing or background service state.
async function requestNativeHomeGpsFast(){
 if(document.hidden||current?.me?.sharing!==true||geoPermissionBlocked||
    window.ZyroAndroidLocationEnabled===false||!hasZyroNativeBridge())return;
 const owner=current.me.id,now=Date.now();
 if(mapValidPoint(lastCoords)&&homeGpsLiveFixAt>0&&now-homeGpsLiveFixAt>=0&&now-homeGpsLiveFixAt<=2000)return;
 if(homeGpsNativeImmediate?.owner===owner&&now-homeGpsNativeImmediate.startedAt<8000)return;
 const request={owner,startedAt:now};homeGpsNativeImmediate=request;
 try{
  const p=await zyroNativeRequest('navigation-gps-2092');
  if(homeGpsNativeImmediate!==request||document.hidden||current?.me?.id!==owner||current.me.sharing!==true||
     geoPermissionBlocked||window.ZyroAndroidLocationEnabled===false)return;
  if(p?.status!=='fix'||!Number.isFinite(p.ageMs)||p.ageMs<0||p.ageMs>5000||
     !Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>85||Math.abs(p.lon)>180||
     !Number.isFinite(p.accuracy)||p.accuracy<0||p.accuracy>110)return;
  const at=Date.now()-p.ageMs;
  if(homeGpsLiveFixAt>0&&at<=homeGpsLiveFixAt)return;
  // Avoid replacing a recent, substantially more precise WebView fix.
  if(mapValidPoint(lastCoords)&&Date.now()-homeGpsLiveFixAt<=5000&&p.accuracy>Math.max(45,lastCoords.accuracy*2))return;
  const first=!mapValidPoint(lastCoords);
  homeGpsLiveFixAt=at;lastCoords={lat:p.lat,lon:p.lon,accuracy:p.accuracy,
    heading:Number.isFinite(p.heading)?p.heading:(Number.isFinite(headingMotion.display)?headingMotion.display:null)};
  rememberHomeGpsCamera({timestamp:at,coords:{latitude:p.lat,longitude:p.lon,accuracy:p.accuracy}},16);
  if(first)ownCentered=false;
  geolocationError='';renderHomeGpsOnly();
 }catch{/* Older APKs without this bridge retain the WebView fix path. */}
 finally{if(homeGpsNativeImmediate===request)homeGpsNativeImmediate=null;}
}
function resumeHomeGpsFast(){
 if(document.hidden||current?.me?.sharing!==true||geoPermissionBlocked||window.ZyroAndroidLocationEnabled===false)return;
 if(!homeGpsHint&&!mapValidPoint(lastCoords))restoreHomeGpsCamera();
 requestFastHomeGpsCamera();
 if(watchId===null){clearTimeout(geoRetryTimer);geoRetryTimer=null;geoRetryDelay=5000;updateGeo(null,true);}
 requestImmediateHomeGpsFix();void requestNativeHomeGpsFast();
 if(!$('homeView')?.classList.contains('hidden')){ownCentered=false;renderHomeGpsOnly();}
}
window.addEventListener('zyro:android-resume',resumeHomeGpsFast);
window.addEventListener('zyro:visual-resume-2131',resumeHomeGpsFast);
document.addEventListener('visibilitychange',()=>{if(document.hidden){homeGpsImmediate=null;homeGpsNativeImmediate=null;}else resumeHomeGpsFast();});
function homeGpsWaitingStatus(){
 return geolocationError||(geoTrackingWanted()?'Ricerca GPS Ultra in corso…':'Attiva il GPS per localizzarti');
}
let mapLocateRequested=false;
let mapLocateNextAt=0, mapLocateSequence=0;
let geoWatchSequence=0, geoRetryTimer=null, geoRetryDelay=5000, geoPermissionBlocked=false;
function geoTrackingWanted(){return !!(current?.me && (current.me.sharing||current.me.sos||mapTracking||pickArmed));}
function validDeviceFix(c){return !!c&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&Math.abs(c.latitude)<=85&&Math.abs(c.longitude)<=180;}
function clearGeoWatch(){
  ++geoWatchSequence;
  if(watchId!==null)navigator.geolocation?.clearWatch(watchId);
  watchId=null;clearTimeout(geoRetryTimer);geoRetryTimer=null;
}
function restartGeoAfterPermission(){
  if(!current)return;
  geoPermissionBlocked=false;mapLocateNextAt=0;
  if(geoTrackingWanted()){if(watchId===null){clearTimeout(geoRetryTimer);geoRetryTimer=null;updateGeo(null,true);}}
  else if(!mapValidPoint(lastCoords))requestHomeMapLocationOnce();
}

// Center the home map from a one-time device fix. This read stays on-device;
// it does not enable sharing or start a background location watch.
function requestHomeMapLocationOnce(){
 if(!current||mapLocateRequested||geoTrackingWanted()||geoPermissionBlocked||Date.now()<mapLocateNextAt||mapValidPoint(lastCoords)||!navigator.geolocation)return;
 const owner=current.me.id, sequence=++mapLocateSequence;
 mapLocateRequested=true;
 navigator.geolocation.getCurrentPosition(pos=>{
  if(sequence!==mapLocateSequence||current?.me?.id!==owner)return;
  mapLocateRequested=false;
  const c=pos.coords;
  if(!validDeviceFix(c)){mapLocateNextAt=Date.now()+15000;return;}
  if(geoTrackingWanted()&&mapValidPoint(lastCoords))return;
  lastCoords={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,heading:null};
  geolocationError='';ownCentered=false;
  renderMap();
 },err=>{
  if(sequence!==mapLocateSequence||current?.me?.id!==owner)return;
  mapLocateRequested=false;mapLocateNextAt=Date.now()+15000;
  if(err?.code===1)geoPermissionBlocked=true;
  geolocationError=err?.code===1
   ? 'Consenti a Zyro 360 l’accesso alla posizione nelle impostazioni Android.'
   : err?.code===2
    ? 'Attiva la posizione/GPS del telefono per localizzarti.'
    : 'Ricerca GPS in corso. Tocca Trova la mia posizione per riprovare.';
  renderHome();
 }, {enableHighAccuracy:true,maximumAge:5000,timeout:15000});
}
let sentAt = 0;
let localStream = null;
let zyroSosCaptureContext=null;
let zyroSosCaptureLevel=null;
function primeSosCapture(){
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  if(!zyroSosCaptureContext||zyroSosCaptureContext.state==='closed')zyroSosCaptureContext=new AC({latencyHint:'interactive'});
  const ctx=zyroSosCaptureContext;void ctx.resume().catch(()=>{});return ctx;
 }catch{return null;}
}
function releaseSosCapture(){const ctx=zyroSosCaptureContext;zyroSosCaptureContext=null;zyroSosCaptureLevel=null;if(ctx)void ctx.close().catch(()=>{});}
let micBusy = false;
let sosAudioError = '';
let activeView = 'home';
// The map Home is intentionally title-free; the wordmark stays in other sections.
document.body.classList.add('zyro-home-no-brand');
let authMode = 'login';
let toastTimer;
let refreshTimer;
const peers = new Map();
const pendingIce = new Map();
let listeningTo = null;
let geolocationError = '';
let lastAlertKey = '';
const inviteCodes = new Map();
let chatRoom=null, chatPhotoData=null;
let sosPending=null;
// Android shortcut requests are short-lived and consumed once after authentication.
let zyroQuickSOSRequestedAt=0;
function zyroQuickSOSStorageKey(){return current?.me?.id?'zyro-quick-sos-optin-v1:'+current.me.id:'';}
function zyroQuickSOSEnabled(){
 const key=zyroQuickSOSStorageKey();
 try{return !!key&&localStorage.getItem(key)==='yes';}catch{return false;}
}
function renderQuickSOSSettings(){
 const controls=[...document.querySelectorAll('.zyro-quick-sos-optin')];
 const statuses=[$('zyroQuickSosStatus'),$('zyroQuickSosStatusMode')].filter(Boolean);
 const entitled=!!(current?.me?.premiumActive || current?.me?.creatorPremium);
 const nativeReady=window.ZyroAndroidQuickSOSSupported===true;
 const checked=entitled&&nativeReady&&zyroQuickSOSEnabled();
 const disabled=!current||!entitled||!nativeReady;
 for(const control of controls){if(control.checked!==checked)control.checked=checked;if(control.disabled!==disabled)control.disabled=disabled;}
 for(const button of document.querySelectorAll('[data-zyro-add-tile]')){
  if(button.disabled!==disabled)button.disabled=disabled;
  setZyroTextIfChanged(button,checked?'Aggiungi ZYRO SOS alla tendina':'Attiva e aggiungi ZYRO SOS alla tendina');
 }
 const message=!current?'Accedi al tuo account per attivare SOS rapido.'
   :!nativeReady?'Installa la nuova versione Android di ZYRO 360 per attivare il comando nelle Impostazioni rapide.'
   :!entitled?'Serve un piano ZYRO 360 attivo da 2,99 €/mese. Il creatore autorizzato accede gratis.'
   :checked?(current.me.creatorPremium
       ?'Attivo per il creatore, senza abbonamento. Aggiungi ZYRO SOS alla tendina e verifica l’invio con un contatto.'
       :'Attivo: il piano è verificato. Aggiungi ZYRO SOS alla tendina e prova l’invio.')
   :'SOS rapido non ancora autorizzato nell’app. Attiva l’interruttore oppure premi «Attiva e aggiungi ZYRO SOS alla tendina». Avere il pulsante Android non basta da solo.';
 for(const status of statuses)setZyroTextIfChanged(status,message);
}
async function requestZyroQuickSosTile(){
 if(!current?.me?.id)throw Error('Accedi prima al tuo account.');
 if(!current.me.premiumActive && !current.me.creatorPremium)throw Error('Per attivare SOS rapido serve un piano attivo o un account creatore autorizzato.');
 if(window.ZyroAndroidQuickSOSSupported!==true)throw Error('Serve l’APK Android aggiornato con il pulsante ZYRO SOS.');
 if(!zyroQuickSOSEnabled()){
  // This button explicitly activates the shortcut; never triggers an emergency.
  const key=zyroQuickSOSStorageKey();
  try{localStorage.setItem(key,'yes');}
  catch{throw Error('Impossibile salvare il consenso SOS su questo telefono.');}
  if(!zyroQuickSOSEnabled())throw Error('Attivazione SOS non salvata.');
  renderQuickSOSSettings();
 }
 if(typeof window.ZyroNative?.postMessage!=='function'){
    toast('Apri il Centro di controllo Android → Modifica → aggiungi ZYRO SOS.',true);
    return;
 }
 const result=await zyroNativeRequest('quick-sos-add-tile');
 if(result.result==='manual')toast('Apri la tendina Android → Modifica e trascina ZYRO SOS tra i pulsanti.');
 else toast('Conferma la richiesta di Android per aggiungere ZYRO SOS alla tendina.');
}
window.addEventListener('zyro:quick-sos-tile-result',event=>{
 const code=event.detail?.code;
 if(code===2 || code===1)toast('ZYRO SOS è disponibile nella tendina Android. Prova il pulsante con un contatto.');
 else if(code===0)toast('Aggiunta annullata. Puoi riprovare da «Aggiungi ZYRO SOS alla tendina».',true);
 else toast('Android non ha aggiunto il pulsante. Apri la tendina → Modifica e cerca ZYRO SOS.',true);
});
function runRequestedQuickSOS(){
 const requested=zyroQuickSOSRequestedAt;
 if(!requested||!current?.me?.id)return;
 zyroQuickSOSRequestedAt=0;
 if(Date.now()-requested>45000)return; // Never trigger a stale SOS on a later login.
 if(window.ZyroAndroidQuickSOSSupported!==true)return;
 if(!zyroQuickSOSEnabled()){
   showView('settings');openProfileSettings('quickSos');
   toast('Abilita prima SOS rapido in Profilo → Impostazioni aggiuntive → SOS rapido.',true);return;
 }
 if(!current.me.premiumActive && !current.me.creatorPremium){
   showView('settings');openProfileSettings('premium');
   toast('Serve l’abbonamento ZYRO 360 da 2,99 €/mese per inviare SOS.',true);return;
 }
 if(current.me.sos){showView('home');toast('SOS già attivo.');return;}
 showView('home'); // Immediately expose the SOS status and stop control.
 void action(()=>startSOS({quick:true}));
}
window.ZyroQuickSOSHandlerReady=true;
window.addEventListener('zyro:android-ready',renderQuickSOSSettings);
window.addEventListener('zyro:quick-sos-request',()=>{
 zyroQuickSOSRequestedAt=Date.now();
 runRequestedQuickSOS();
});
const journeySelected=new Set(),checkinSelected=new Set();
let journeyTarget=null;
let journeyAddressResults=[],journeyAddressChoice=null,journeyMapCandidate=null;
let journeyPreviewPositionLocked=false;
let journeyPreviewMapFocused=false;
let inviteFromLink=null;
// Map: GPS stays on this device unless the user explicitly enables sharing or an alert.
let mapTracking=false, ownCentered=false;
// One 2D map engine; no WebGL or external JavaScript.
let stableMap=null, stableMapState='idle', stableLoadTimer=null, stableRetryTimer=null;
let stableAttempts=0, stableBootId=0, stableResizeObserver=null;
const stableMarkers=new Map();
let compassHeading = null;
let gpsCourseActive = false;
// V14.5 - A single filtered heading controller. Every displayed rotation is animated
// through the shortest angle, without duplicating or redrawing map tiles.
const headingMotion = {
  compass: null, compassAt: 0, gps: null, gpsAt: 0,
  target: null, display: null, source: null, frame: null, previousFrame: 0,
  lastSensorAt: 0, lastAccepted: 0, pendingJump: null
};
function normalizeHeading(deg){return Number.isFinite(deg)?((deg%360)+360)%360:null;}
function headingDelta(a,b){return ((b-a+540)%360)-180;}
function clearHeadingMotion(){
  if(headingMotion.frame!==null)cancelAnimationFrame(headingMotion.frame);
  Object.assign(headingMotion,{compass:null,compassAt:0,gps:null,gpsAt:0,target:null,display:null,
    source:null,frame:null,previousFrame:0,lastSensorAt:0,lastAccepted:0,pendingJump:null});
  compassHeading=null;gpsCourseActive=false;
}
function renderHeadingOnly(){
  if(!lastCoords || activeView!=='home' || document.hidden)return;
  const shown=Number.isFinite(headingMotion.display)?headingMotion.display:null;
  lastCoords.heading=shown;
  const pin=stableMap?.pinNodes?.get('me');
  if(pin)updateGlassHeading(pin,shown);
  else stableMap?.schedule();
}
function selectHeadingSource(now=Date.now()){
  // Orientation of the PHONE comes first; GPS course is not phone orientation.
  if(Number.isFinite(headingMotion.compass)&&now-headingMotion.compassAt<4000)
    return {angle:headingMotion.compass,source:'compass'};
  if(Number.isFinite(headingMotion.gps)&&now-headingMotion.gpsAt<8000)
    return {angle:headingMotion.gps,source:'gps'};
  return null;
}
function animateHeading(time){
  headingMotion.frame=null;
  if(!lastCoords||!Number.isFinite(headingMotion.target)){headingMotion.previousFrame=0;return;}
  const dt=headingMotion.previousFrame?Math.min(.06,Math.max(.001,(time-headingMotion.previousFrame)/1000)):1/60;
  headingMotion.previousFrame=time;
  if(!Number.isFinite(headingMotion.display))headingMotion.display=headingMotion.target;
  const diff=headingDelta(headingMotion.display,headingMotion.target);
  // Angular low-pass with a maximum speed: smooth yet responsive to a real turn.
  const easing=1-Math.exp(-dt*(Math.abs(diff)>35?11:8));
  const turn=Math.sign(diff)*Math.min(Math.abs(diff*easing),dt*240);
  if(Math.abs(diff)<.65)headingMotion.display+=diff;
  else headingMotion.display+=turn;
  renderHeadingOnly();
  if(Math.abs(headingDelta(headingMotion.display,headingMotion.target))>.65)
    headingMotion.frame=requestAnimationFrame(animateHeading);
  else headingMotion.previousFrame=0;
}
function aimHeading(){
  const choice=selectHeadingSource();
  if(!choice){
    headingMotion.target=null;headingMotion.source=null;
    if(headingMotion.frame!==null){cancelAnimationFrame(headingMotion.frame);headingMotion.frame=null;}
    headingMotion.previousFrame=0;headingMotion.display=null;renderHeadingOnly();return;
  }
  if(document.hidden || activeView!=='home'){
    headingMotion.target=choice.angle;headingMotion.display=choice.angle;
    headingMotion.source=choice.source;return;
  }
  const current=headingMotion.target;
  // Ignore tiny compass noise, but allow accumulated real rotation to pass.
  if(Number.isFinite(current)&&headingMotion.source===choice.source&&
      Math.abs(headingDelta(current,choice.angle))<1.5)return;
  headingMotion.target=choice.angle;headingMotion.source=choice.source;
  if(!Number.isFinite(headingMotion.display)){
    headingMotion.display=choice.angle;renderHeadingOnly();return;
  }
  if(headingMotion.frame===null)headingMotion.frame=requestAnimationFrame(animateHeading);
}
function acceptCompassReading(raw,now=Date.now()){
  const angle=normalizeHeading(raw);if(angle===null)return;
  // Reject isolated jumps typical of magnetic interference; a sustained turn is accepted.
  const old=headingMotion.compass;
  if(Number.isFinite(old)&&now-headingMotion.lastAccepted<300&&
      Math.abs(headingDelta(old,angle))>75){
    const pending=headingMotion.pendingJump;
    if(!pending||now-pending.at>900||Math.abs(headingDelta(pending.angle,angle))>25){
      headingMotion.pendingJump={angle,at:now};return;
    }
  }
  headingMotion.pendingJump=null;
  headingMotion.lastAccepted=now;
  if(!Number.isFinite(old))headingMotion.compass=angle;
  else {
    const delta=headingDelta(old,angle);
    // Circular smoothing avoids the 359°->0° jump and filters sensor jitter.
    if(Math.abs(delta)>=1.5)
      headingMotion.compass=normalizeHeading(old+delta*(Math.abs(delta)>25?.65:.40));
  }
  headingMotion.compassAt=now;
  compassHeading=headingMotion.compass;
  aimHeading();
}
const ZYRO_THEME_KEY='zyro360-appearance-v8';
let zyroTheme='light';
// Pick Pocket is a foreground browser experiment, not an Android system lock.
let pickArmed=false, theftTriggered=false, lastMotionAt=0, motionPeaks=0, motionSamples=0, armTime=0;
const pickSelected = new Set();
function restorePick2118(id){
 pickSelected.clear();const notify=$('pickNotify');if(!notify)return;notify.checked=false;
 try{const saved=JSON.parse(localStorage.getItem('zyro.pick2118.'+encodeURIComponent(id))||'null');if(saved){for(const x of (Array.isArray(saved.ids)?saved.ids:[]).slice(0,60))if(typeof x==='string')pickSelected.add(x);notify.checked=saved.notify===true;}}catch{}
}
function savePick2118(){
 const id=current?.me?.id;if(!id)return;try{localStorage.setItem('zyro.pick2118.'+encodeURIComponent(id),JSON.stringify({notify:!!$('pickNotify')?.checked,ids:[...pickSelected]}));}catch{}
}
let sirenContext=null, sirenOscillator=null, sirenGain=null, sirenTimer=null, theftIsPending=false;

function escapeHtml(t) { return String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])); }
function initials(s) {return String(s||'?').trim().charAt(0).toUpperCase();}
function toast(message,error=false) {const el=$('toast');el.textContent=message;el.classList.toggle('error',error);el.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.add('hidden'),5200);}
async function api(route, options={}) {
  let res;
  try {res=await fetch(route,{credentials:'same-origin',headers:{'Content-Type':'application/json'},...options});}
  catch {throw Error('Connessione Internet assente. Riprova quando sei online.');}
  let body;try{body=await res.json();}catch{body={};}
  if(!res.ok) {const err=Error(body.error || `Errore di connessione (${res.status}).`);err.status=res.status;throw err;}
  return body;
}
const post = (path,data={})=>api(path,{method:'POST',body:JSON.stringify(data)});
async function action(fn){try{await fn();}catch(e){toast(e.message,true);}}
function connectSocket(){
  if(!current || socket?.readyState===WebSocket.OPEN || socket?.readyState===WebSocket.CONNECTING) return;
  if(wsRetry){clearTimeout(wsRetry);wsRetry=null;}
  const proto=location.protocol==='https:'?'wss':'ws';
  wsConnectStartedAt=Date.now();
  let ws;
  try{ws=new WebSocket(`${proto}://${location.host}/ws`);}
  catch(error){connection(false);wsRetry=setTimeout(connectSocket,5000);return;}
  socket=ws;
  connection(false);
  ws.onopen=()=>{
    if(socket!==ws)return;
    wsConnectedAt=Date.now();
    wsLastMessageAt=wsConnectedAt;
    wsLastProbeAt=0;
    wsReconnectAttempts=0;
    connection(true);
    probeSocketPresence();
    if(current?.me?.isAdmin)scheduleAdminUsersRefresh();
    if(localStream)ws.send(JSON.stringify({type:'audio-ready',ready:true}));
    if(listeningTo)retryListenAfterReconnect();
    if(chatRoom)void loadChat().catch(()=>{});
  };
  ws.onmessage=async(event)=>{
    if(socket!==ws)return;
    wsLastMessageAt=Date.now();
    let m;try{m=JSON.parse(event.data);}catch{return;}
    if(m.type==='presence-pong')return;
    if(m.type==='state'){setState(m.data,true);if(current?.me?.isAdmin && !adminLoaded)scheduleAdminUsersRefresh();}
    if(m.type==='listen-request') await action(()=>sendOffer(m.from));
    if(m.type==='rtc') await action(()=>handleRTC(m.from,m.signal));
    if(m.type==='audio-relay-start') await action(startAudioRelaySender);
    if(m.type==='audio-relay-stop') stopAudioRelaySender();
    if(m.type==='audio-relay-status') handleAudioRelayStatus(m);
    if(m.type==='audio-relay-data') handleAudioRelayPacket(m);
    if(m.type==='account-banned'){alert(m.notice||'Account sospeso.');location.reload();return;}
    if(m.type==='admin-users-changed' && current?.me?.isAdmin)scheduleAdminUsersRefresh();
    if(m.type==='admin-recovery-request' && current?.me?.isAdmin){toast('Nuova richiesta di recupero credenziali.');void action(adminLoad);}
    if(m.type==='admin-new-report' && current?.me?.isAdmin){toast('Nuova segnalazione ricevuta nel Centro amministratore.');void action(adminLoad);}
    if(m.type==='admin-report-reply' && current?.me?.isAdmin){toast('Nuova risposta a una segnalazione.');void action(adminLoad);}
    if(m.type==='support-message'||m.type==='support-new')ZyroSupport2100.notify(m.type);
    if(m.type==='report-message') { if(current?.me?.isAdmin)void action(adminLoad); else void window.ZyroModeration?.loadInbox(true); }
    if(m.type==='chat-new' && chatRoom) { if(m.chatType===chatRoom.type && (chatRoom.type==='circle' ? m.target===chatRoom.id : m.from===chatRoom.id || m.from===current?.me?.id))void loadChat().catch(()=>{}); }
    if(m.type==='chat-new'){
      window.dispatchEvent(new CustomEvent('zyro:chat-new',{detail:m}));
      if(activeView==='chats'&&!chatRoom)void refreshChatDirectory().catch(()=>{});
    }
    if(m.type==='sos-ended') {if(m.userId===listeningTo)stopListening();if(m.userId===current?.me?.id)stopAudio();}
  };
  ws.onclose=()=>{
    if(socket!==ws)return;
    socket=null;
    connection(false);
    stopAudioRelaySender();
    if(current){
      const delay=Math.min(30000,3000*Math.pow(2,Math.min(wsReconnectAttempts++,3)));
      wsRetry=setTimeout(connectSocket,delay);
    }
  };
  ws.onerror=()=>{if(socket===ws)connection(false);};
}
// WebView may suspend JavaScript while Android is locked or in another app.
// Recheck a stalled connection when the app resumes, without marking it green
// until the WebSocket has genuinely opened and answered.
function probeSocketPresence(){
  if(socket?.readyState!==WebSocket.OPEN)return;
  try{
    socket.send(JSON.stringify({type:'presence-ping'}));
    wsLastProbeAt=Date.now();
  }catch(error){
    try{socket.close();}catch{}
  }
}
function verifySocketPresence(){
  if(!current || document.hidden)return;
  const now=Date.now();
  if(socket?.readyState===WebSocket.CONNECTING){
    if(now-wsConnectStartedAt>18000){
      try{socket.close();}catch{}
    }
    return;
  }
  if(socket?.readyState===WebSocket.OPEN){
    if(now-wsLastMessageAt>65000){
      connection(false);
      try{socket.close();}catch{}
      return;
    }
    if(now-wsLastProbeAt>20000)probeSocketPresence();
    return;
  }
  if(!wsRetry)connectSocket();
}
function wsSend(message){if(socket?.readyState!==WebSocket.OPEN)return false;socket.send(JSON.stringify(message));return true;}
function connection(up){setZyroTextIfChanged($('connectionText'),up?'Collegato':'Non collegato');$('connectionDot').classList.toggle('connected',up);}
// WebSocket snapshots can arrive while a finger is scrolling or tapping.
 // Keep safety, permissions and the visible screen synchronous; render only
 // offscreen lists after a paint, using the latest account state.
const zyroOffscreenJobs=new Map();
let zyroOffscreenScheduled=false,zyroLastUiInput=0;
// Only defer already-offscreen list rendering. Never delay actual state,
// permission revocations, alerts, GPS publication, or visible controls.
function noteZyroUiInput(){zyroLastUiInput=Date.now();}
for(const event of ['pointerdown','pointerup','touchmove','scroll','wheel'])
 document.addEventListener(event,noteZyroUiInput,{capture:true,passive:true});
function zyroOffscreenWait(job,now=Date.now()){
 if(activeView===job.view)return 0;
 // Do not starve a list under continuous input or frequent state snapshots.
 const remaining=1200-(now-job.queuedAt);
 if(remaining<=0)return 0;
 return Math.max(0,Math.min(remaining,160-(now-zyroLastUiInput)));
}
function flushZyroOffscreen(){
 zyroOffscreenScheduled=false;
 if(document.hidden)return;
 const next=zyroOffscreenJobs.entries().next();
 if(next.done)return;
 const [name,job]=next.value;
 const wait=zyroOffscreenWait(job);
 if(wait>0){zyroOffscreenScheduled=true;setTimeout(flushZyroOffscreen,wait);return;}
 zyroOffscreenJobs.delete(name);
 if(current?.me?.id===job.owner){
  try{job.render();}catch(error){console.warn('Offscreen UI:',name,error.message);}
 }
 scheduleZyroOffscreen();
}
function scheduleZyroOffscreen(){
 if(document.hidden||zyroOffscreenScheduled||!zyroOffscreenJobs.size)return;
 zyroOffscreenScheduled=true;
 if(typeof requestIdleCallback==='function')requestIdleCallback(flushZyroOffscreen,{timeout:350});
 else requestAnimationFrame(()=>setTimeout(flushZyroOffscreen,32));
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){noteZyroUiInput();scheduleZyroOffscreen();}});
function renderZyroList(name,view,render,defer){
 const previous=zyroOffscreenJobs.get(name);
 if(defer&&activeView!==view){
  zyroOffscreenJobs.set(name,{owner:current.me.id,view,render,queuedAt:previous?.owner===current.me.id?previous.queuedAt:Date.now()});
  scheduleZyroOffscreen();
 }else{zyroOffscreenJobs.delete(name);render();}
}
function flushZyroVisibleLists(view){
 for(const [name,job] of zyroOffscreenJobs){
  if((view==='circles'&&name==='circles')||
     (view==='settings'&&['invites','reports','invitees'].includes(name))||
     (view==='chats'&&name==='chats')){
   zyroOffscreenJobs.delete(name);
   if(current?.me?.id===job.owner)job.render();
  }
 }
}
function setState(data,fromSocket=false){
  if(!data?.me)return;
  const prev = current;
  current=data;
  if(prev?.me?.id!==data.me.id){zyroOffscreenJobs.clear();resetChatMemory();if(prev?.me?.id&&chatRoom)closeChat();}
  // Same-account REST refreshes can also arrive during a touch or navigation.
  // The visible list stays synchronous; other tabs use the existing idle queue.
  const deferLists=prev?.me?.id===data.me.id;
  // Never reuse the authenticated chat directory after a profile switch.
  if(prev?.me?.id!==data.me.id){window.ZyroVoice2119?.cancel();restorePick2118(data.me.id);++journeySearchSequence2110;journeyCandidate2115=null;journeyTarget=null;journeyAddressChoice=null;journeyAddressResults=[];journeySelected.clear();for(const id of ['journeyDestination','journeyStreet','journeyCity','journeyPostal','journeyDueAt']){const field=$(id);if(field)field.value='';}const info=$('journeyTargetInfo');if(info)info.textContent='Nessuna destinazione confermata';const results=$('journeyAddressResults');if(results){results.hidden=true;results.replaceChildren();}syncJourneyChoice2115();updateZyroDueTrigger();for(const id of ['journeyFindAddress','journeyUseCurrent2109'])if($(id))$(id).disabled=false;clearGeoWatch();++mapLocateSequence;mapLocateRequested=false;mapLocateNextAt=0;geoPermissionBlocked=false;geoRetryDelay=5000;lastCoords=null;ownCentered=false;sentAt=0;restoreHomeGpsCamera();verifiedChatRooms=null;verifiedChatOwner='';chatDirectorySequence++;}
  if(data.billingReady&&window.ZyroBillingSupported&&prev?.me?.id!==data.me.id)void zyroNativeRequest('billing-sync').catch(()=>{});
  void syncDeviceInfo();
  // Revoking explicit opt-in stops ongoing live audio locally as well.
  if((data.me.sosAudioConsent!==true || data.me.features?.sosAudio!==true) && (localStream||zyroSosCaptureContext))stopAudio();
  if(prev?.me?.id&&prev.me.id!==data.me.id){stopListening();stopAudio();}
  if(prev?.me?.sos&&!data.me.sos&&(localStream||zyroSosCaptureContext))stopAudio();
  // A contact who leaves a circle or loses SOS microphone permission cannot
  // keep an existing P2P audio connection alive after the server update.
  if(listeningTo && !data.alerts?.some(a=>a.userId===listeningTo &&
      a.kind==='sos' && a.hasAudio===true))stopListening();
  if(localStream && peers instanceof Map){
    const allowed=new Set(data.me.sosAudioRecipients||[]);
    for(const [id,peer] of peers)if(!allowed.has(id)){
      peer.close();peers.delete(id);pendingIce.delete(id);
    }
  }
  if(window.ZyroAndroidSafetySupported && window.ZyroNativeSafety?.pick===true && !theftTriggered)
    pickArmed=true;
  if($('appScreen').classList.contains('hidden')) { $('authScreen').classList.add('hidden');$('appScreen').classList.remove('hidden'); }
  if(prev?.me?.sharing===true&&data.me.sharing!==true)clearHomeGpsCamera();
  if(data.me.sharing===true&&(prev?.me?.id!==data.me.id||prev?.me?.sharing!==true))requestFastHomeGpsCamera();
  updateGeo(null, data.me.sharing || !!data.me.sos || mapTracking || pickArmed);
  if(data.me.sharing===true&&(prev?.me?.id!==data.me.id||prev?.me?.sharing!==true)){requestImmediateHomeGpsFix();void requestNativeHomeGpsFast();}
  if(prev?.me?.id!==data.me.id || prev?.me?.sharing!==data.me.sharing)queueGpsBackgroundRecovery2181();
  queueMicrotask(showZyroTour2079);
 queueMicrotask(showSubscriptionThanks2095);
  renderHome();renderSettings();renderQuickSOSSettings();renderPickControls();renderSOSRecipients();renderV15();renderAdminAccess();
  renderZyroList('circles','circles',renderCircles,deferLists);
  renderZyroList('invites','settings',renderProfileInvites,deferLists);
  renderZyroList('chats','chats',renderChatRooms,deferLists);
  renderZyroList('reports','settings',renderReportContacts,deferLists);
  renderZyroList('invitees','settings',renderInvitedPeople,deferLists);
  window.ZyroModeration?.onState(data.me);window.dispatchEvent(new Event('zyro:presence-state'));
  if (data.me.alertKind === 'pickpocket' && !theftTriggered) { theftTriggered=true; pickArmed=false; showTheftOverlay('È presente un allarme antifurto. Puoi fermarlo con la password.'); startSiren(); }
  if (data.me.alertKind !== 'pickpocket' && theftTriggered && !theftIsPending) {
    theftTriggered=false; hideTheftOverlay(); stopSiren();
    if(hasZyroNativeBridge())void zyroNativeRequest('theft-alarm-stop').catch(error=>console.warn('Android alarm stop:',error.message));
  }

  if(data.me.alertKind==='pickpocket'&&data.me.theftDelivery&&$('theftNetwork')){
   const d=data.me.theftDelivery,p=d.push;
   $('theftNetwork').textContent=!d.recipients?'Sirena locale. Nessun destinatario selezionato.':!p?'Allarme registrato. Invio notifiche in corso…':p.accepted>0?'Allarme registrato · notifiche accettate dal servizio push: '+p.accepted+'. Ricezione sul telefono da verificare.':p.attempted?'Allarme registrato · invio push non confermato.':'Allarme registrato · nessun dispositivo notificabile. Controlla i permessi e il collegamento dei destinatari.';
  }
  const key = data.alerts.filter(a=>a.userId!==data.me.id).map(a=>a.id).sort().join(',');
  if(prev && key && key !== lastAlertKey){
   const old=new Set((lastAlertKey||'').split(','));const added=data.alerts.filter(a=>a.userId!==data.me.id&&!old.has(a.id));
   if(added.length)toast(added.some(a=>a.kind==='pickpocket')?'🚨 Possibile furto nella tua cerchia.':'🆘 Nuovo SOS nella tua cerchia.',true);
  }
  lastAlertKey=key;
  if(zyroQuickSOSRequestedAt)runRequestedQuickSOS();
}
// Admin UI is only an interface. Every admin endpoint separately verifies the owner's server-side user ID.
function renderAdminAccess(){
 const admin=Boolean(current?.me?.isAdmin), owner=current?.me?.isOwner===true || current?.me?.creatorPremium===true;
 const panel=$('zyroAdminPanel'),adminRole=owner?'owner':admin?'delegate':'user';if(panel.dataset.adminRole!==adminRole)panel.dataset.adminRole=adminRole;
 if(current?.me?.isOwner!==true||zyroSubscriptionOwner2095&&zyroSubscriptionOwner2095!==current.me.id)clearCreatorSubscriptions2095();
 const role=$('zyroAdminRole');if(role){setZyroTextIfChanged(role,owner?'CREATORE · ADMIN':'ADMIN DELEGATO');if(role.hidden===admin)role.hidden=!admin;}
 const access=$('zyroAdminAccess');setZyroTextIfChanged(access,owner?'Gestione completa · nomina e revoca ADMIN · regali Premium':'Moderazione e dati account · ruoli e regali Premium riservati al creatore');
 $('zyroAdminPanel').classList.toggle('hidden',!admin);
 setZyroTextIfChanged($('myAccountId'),current?.me?.profileId||'');
 const adminMenu=$('reportMenuItem');
 if(adminMenu){adminMenu.classList.remove('hidden');const target=admin?'admin':'reports';if(adminMenu.dataset.settingsTarget!==target)adminMenu.dataset.settingsTarget=target;const label=adminMenu.querySelector('span:nth-child(2)'),markup=admin?'Centro amministratore<small>Segnalazioni e utenti registrati</small>':'Segnala un utente<small>Invia una segnalazione privata</small>';if(label&&label.innerHTML!==markup)label.innerHTML=markup;}

 $('premiumPanel')?.classList.toggle('zyro-premium-owner',owner);
 // The owner's diagnostics should load even if the WebSocket never connects.
 if(admin && !adminLoaded && !adminLoadPending && Date.now()-adminLastAttemptAt>10000)scheduleAdminUsersRefresh();
 if(!admin){if(activeSettingsPane==='admin')showProfileSettingsMenu();adminArchivedView=false;if($('adminArchiveToggle')){$('adminArchiveToggle').textContent='Casi archiviati';$('adminArchiveToggle').setAttribute('aria-pressed','false');}adminLoaded=false;adminUsersCache=[];creatorIpBans2161=[];adminUserRenderKey2163=adminOrphanIpKey2163='';$('creatorOrphanIps2163')?.remove();adminReportsCache=[];adminRecoveryRequests=[];renderAdminRecoveryRequests();adminTab='reports';if($('adminRecoveryCount'))$('adminRecoveryCount').textContent='0';if($('adminUsers').hasChildNodes())$('adminUsers').replaceChildren();if($('adminReports').hasChildNodes())$('adminReports').replaceChildren();if($('adminAudit').hasChildNodes())$('adminAudit').replaceChildren();}
}
function renderReportContacts(){
 const select=$('reportUser');if(!select)return;
 const contacts=uniqueContacts(),v=select.value;
 const signature=contacts.map(u=>`${u.id}:${u.name}`).sort().join('|');
 if(select.dataset.signature===signature)return;
 select.dataset.signature=signature;
 select.innerHTML='<option value="">Seleziona un contatto</option>'+contacts.map(u=>`<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}</option>`).join('');
 select.value=contacts.some(u=>u.id===v)?v:'';
}
async function submitReport(){
 const userId=$('reportUser').value,reason=$('reportReason').value.trim();
 if(!userId)throw Error('Seleziona il contatto da segnalare.');
 if(reason.length<12)throw Error('Descrivi il motivo in almeno 12 caratteri.');
 if(!confirm('Inviare una segnalazione privata all’amministratore?'))return;
 const result=await post('/api/report',{userId,reason});
 $('reportReason').value='';toast(result.message||'Segnalazione inviata.');void window.ZyroModeration?.loadInbox(true);
}
function fmtAdminDate(n){return n?new Date(n).toLocaleString('it-IT'):'Non disponibile';}
const zyroAdminIcons1120={"person":"<circle cx=\"12\" cy=\"8\" r=\"3\"/><path d=\"M5 20v-2a7 7 0 0 1 14 0v2\"/>","id":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><circle cx=\"8\" cy=\"11\" r=\"2\"/><path d=\"M5 16h6m3-6h4m-4 4h4\"/>","pin":"<path d=\"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.5\"/>","calendar":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 3v4m10-4v4M3 10h18\"/>","wifi":"<path d=\"M3 9a15 15 0 0 1 18 0M6 13a10 10 0 0 1 12 0m-9 4a5 5 0 0 1 6 0\"/><circle cx=\"12\" cy=\"20\" r=\".7\"/>","phone":"<rect x=\"7\" y=\"2\" width=\"10\" height=\"20\" rx=\"2\"/><path d=\"M11 18h2\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>","layers":"<path d=\"m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 18l9 5 9-5\"/>","login":"<path d=\"M11 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7M3 12h12m-4-4 4 4-4 4\"/>","crown":"<path d=\"m3 7 5 4 4-6 4 6 5-4-2 12H5L3 7Z\"/>","shield":"<path d=\"m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z\"/><path d=\"m9 12 2 2 4-4\"/>"};
function zyroAdminIcon1120(key){return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(zyroAdminIcons1120[key]||'')+'</svg>';}
function zyroAdminMeta1120(label,value,key,code=false){return '<div class="zyro-admin-data-row"><span class="zyro-admin-data-icon">'+zyroAdminIcon1120(key)+'</span><small>'+escapeHtml(label)+'</small><'+(code?'code':'span')+' class="zyro-admin-data-value">'+escapeHtml(value||'Non disponibile')+'</'+(code?'code':'span')+'></div>';}
function adminNetworkAreaLabel(area){
 if(!area)return 'Non disponibile';
 return [area.city||'Città non disponibile',area.region?'Regione '+area.region:null,area.country].filter(Boolean).join(' · ');
}
function renderAdminUsers(){
 const term=$('adminFilter').value.trim().toLowerCase();
 const users=adminUsersCache.filter(u=>Boolean(u.adminArchivedAt)===adminArchivedView).filter(u=>[u.name,u.email,u.id,u.profileId,u.lastLoginIp,u.registrationIp,u.lastDevice?.manufacturer,u.lastDevice?.model].some(v=>String(v||'').toLowerCase().includes(term)));
 renderOrphanIpBans2163();
 const key=JSON.stringify([current.me.id,current.me.isOwner,accountPinEnabled,adminArchivedView,users,creatorIpBans2161]);
 if(key===adminUserRenderKey2163&&$('adminUsers').childElementCount)return;
 adminUserRenderKey2163=key;
 $('adminUsers').innerHTML=users.length?users.map(u=>`<article class="zyro-admin-user">
 <div class="zyro-admin-user-title"><span class="zyro-admin-user-icon">${zyroAdminIcon1120('person')}</span><div class="zyro-admin-user-identity"><b>${escapeHtml(u.name)}</b><p>${escapeHtml(u.email)}</p>${u.adminRole==='owner'?'<span class="zyro-role-chip">CREATORE · ADMIN</span>':u.adminRole==='delegate'?'<span class="zyro-role-chip">ADMIN</span>':''}</div><span class="zyro-admin-chip ${u.bannedAt?'is-banned':u.premiumGiftLifetime?'is-gift':''}">${u.bannedAt?'Sospeso':u.premiumGiftLifetime?'Accesso a vita':u.premiumActive?'Piano attivo':'Standard'}</span></div>
 <div class="zyro-admin-meta">
 ${zyroAdminMeta1120('ID profilo',u.profileId,'person',true)}
 ${zyroAdminMeta1120('ID interno',u.id,'id',true)}
 ${zyroAdminMeta1120('IP alla registrazione',u.registrationIp,'pin',true)}
 ${current.me.isOwner===true?zyroAdminMeta1120('Città registrazione (stima IP)',adminNetworkAreaLabel(u.registrationArea),'pin'):''}
 ${zyroAdminMeta1120('Registrato il',fmtAdminDate(u.createdAt),'calendar')}
 ${zyroAdminMeta1120('Ultimo IP rilevato',u.lastLoginIp,'wifi',true)}
 ${current.me.isOwner===true?zyroAdminMeta1120('Città ultimo accesso (stima IP)',adminNetworkAreaLabel(u.lastLoginArea),'pin'):''}
 ${zyroAdminMeta1120('Dispositivo alla registrazione',adminDeviceLabel(u.registrationDevice),'phone')}
 ${zyroAdminMeta1120('Ultimo dispositivo',adminDeviceLabel(u.lastDevice),'phone')}
 ${zyroAdminMeta1120('Rilevato il',fmtAdminDate(u.lastDevice?.at),'clock')}
 ${zyroAdminMeta1120('Origine dati',u.lastDevice?.source==='android-app'?'App Android · dati del sistema dichiarati dall’app':'Browser · informazioni limitate','layers')}
 ${zyroAdminMeta1120('Ultimo accesso',fmtAdminDate(u.lastLoginAt),'login')}
 </div>
 ${u.sameIpBannedAccounts?.length?`<p class="zyro-admin-ip-match">IP condiviso con ${u.sameIpBannedAccounts.length} account sospesi. Verifica gli account: una rete condivisa non dimostra la stessa identità.</p><small>ID: ${u.sameIpBannedAccounts.map(escapeHtml).join(', ')}</small>`:''}
 ${u.isOwner||u.id===current.me.id?'<small>Account protetto — non sospendibile.</small>':`<div class="zyro-admin-actions">${(!u.isDelegated||current.me.isOwner)?`<button type="button" data-admin-ban="${escapeHtml(u.id)}">${u.bannedAt?'Riattiva account':'Sospendi account'}</button>`:''}${current.me.isOwner?`<button type="button" data-admin-gift="${escapeHtml(u.id)}">${u.premiumGiftLifetime?'Revoca accesso gratuito':'Regala accesso a vita'}</button>${(!u.bannedAt||u.isDelegated)?`<button type="button" class="zyro-admin-role-action" data-admin-role="${escapeHtml(u.id)}">${zyroAdminIcon1120('crown')}${u.isDelegated?'Revoca ADMIN':'Nomina ADMIN'}</button>`:''}`:''}</div>`}
 ${accountPinEnabled&&current.me.isAdmin&&!u.isOwner&&u.id!==current.me.id&&!u.bannedAt&&(current.me.isOwner||!u.isDelegated)?`<div class="zyro-admin-actions"><button type="button" data-reset-password="${escapeHtml(u.id)}">Reimposta password</button><button type="button" data-reset-pin="${escapeHtml(u.id)}">Reimposta PIN</button></div>`:'' }
 ${current.me.isOwner&&!u.isOwner?renderCreatorIpButtons2163(u):''}
 <button type="button" class="zyro-admin-archive" data-archive-user="${escapeHtml(u.id)}">${adminArchivedView?'Ripristina scheda':'Chiudi e archivia scheda'}</button>
 </article>`).join(''):'<p class="setting-description">Nessun account corrispondente alla ricerca.</p>';
 $('adminUsers').querySelectorAll('[data-creator-ip-action]').forEach(b=>b.addEventListener('click',()=>action(()=>selectCreatorIp2163(b.dataset.creatorIpUser,b.dataset.creatorIpAction==='ban'))));
 $('adminUsers').querySelectorAll('[data-archive-user]').forEach(b=>b.addEventListener('click',()=>action(()=>adminArchive('user',b.dataset.archiveUser))));
 $('adminUsers').querySelectorAll('[data-admin-ban]').forEach(b=>b.addEventListener('click',()=>action(()=>adminChangeBan(b.dataset.adminBan))));
 $('adminUsers').querySelectorAll('[data-admin-role]').forEach(b=>b.addEventListener('click',()=>action(()=>adminChangeRole(b.dataset.adminRole))));
 $('adminUsers').querySelectorAll('[data-admin-gift]').forEach(b=>b.addEventListener('click',()=>action(()=>adminChangeGift(b.dataset.adminGift))));
 $('adminUsers').querySelectorAll('[data-reset-password]').forEach(b=>b.addEventListener('click',()=>action(()=>adminRecoverCredential(b.dataset.resetPassword,'password'))));
 $('adminUsers').querySelectorAll('[data-reset-pin]').forEach(b=>b.addEventListener('click',()=>action(()=>adminRecoverCredential(b.dataset.resetPin,'pin'))));
}
function showAdminTab(tab){
 if(!current?.me?.isAdmin||!['reports','users','recovery','support'].includes(tab))return;
 if(adminTab!==tab)adminArchivedView=false;
 adminTab=tab;
 $('adminReportsSection').hidden=tab!=='reports';$('adminUsersSection').hidden=tab!=='users';
 document.querySelectorAll('[data-admin-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.adminTab===tab)));
 renderAdminLists();if(tab==='support')ZyroSupport2100.renderStaff(true);
}
let adminRefreshTimer=null;
function scheduleAdminUsersRefresh(){if(adminRefreshTimer)return;adminRefreshTimer=setTimeout(()=>{adminRefreshTimer=null;if(current?.me?.isAdmin){if(adminLoadPending){scheduleAdminUsersRefresh();return;}void action(adminLoad);}},350);}
let zyroSubscriptionOwner2095='',zyroSubscriptionList2095=null,zyroSubscriptionOpen2095=false,zyroSubscriptionRequest2095=0;
function clearCreatorSubscriptions2095(){
 zyroSubscriptionOwner2095='';zyroSubscriptionList2095=null;zyroSubscriptionOpen2095=false;zyroSubscriptionRequest2095++;
 $('zyroCreatorSubscriptions2095')?.remove();
}
function renderCreatorSubscriptions2095(){
 const root=$('zyroAdminOverview'),me=current?.me;
 if(!root||me?.isOwner!==true){clearCreatorSubscriptions2095();return;}
 if(zyroSubscriptionOwner2095!==me.id){clearCreatorSubscriptions2095();zyroSubscriptionOwner2095=me.id;}
 let section=$('zyroCreatorSubscriptions2095');
 if(!section){section=document.createElement('section');section.id='zyroCreatorSubscriptions2095';section.className='zyro-creator-subs';root.append(section);}
 const data=zyroSubscriptionList2095;
 // Keep the existing buttons, IP status and layout when the displayed data has not changed.
 const renderKey=JSON.stringify([me.id,zyroSubscriptionOpen2095,zyroSubscriptionOpen2095?data:data?.count??null]);
 if(section._zyroAdminRenderKey===renderKey&&section.childElementCount)return;
 section._zyroAdminRenderKey=renderKey;
 section.replaceChildren();
 const button=document.createElement('button');button.type='button';button.className='zyro-creator-subs-toggle';
 button.setAttribute('aria-expanded',String(zyroSubscriptionOpen2095));
 button.innerHTML='<span>Abbonamenti Google Play</span><strong>'+ (data?.count!=null?escapeHtml(data.count):'—')+'</strong>';
 button.onclick=()=>{zyroSubscriptionOpen2095=!zyroSubscriptionOpen2095;renderCreatorSubscriptions2095();if(zyroSubscriptionOpen2095&&!data)void loadCreatorSubscriptions2095();};
 section.append(button);
 const ipButton=document.createElement('button');ipButton.type='button';ipButton.className='btn btn-outline';ipButton.textContent='Verifica IP della mia connessione';
 const ipStatus=document.createElement('p');ipStatus.className='setting-description';ipStatus.hidden=true;
 ipButton.onclick=async()=>{
  ipButton.disabled=true;ipStatus.hidden=false;ipStatus.textContent='Verifica in corso…';
  try{const x=await api('/api/admin/connection-ip',{cache:'no-store'});if(current?.me?.isOwner!==true||current.me.id!==me.id)return;ipStatus.textContent=x.ip?'IP pubblico rilevato: '+x.ip:'IP pubblico non disponibile per questa connessione.';}
  catch{ipStatus.textContent='Verifica non disponibile.';}
  finally{ipButton.disabled=false;}
 };
 section.append(ipButton,ipStatus);
 if(!zyroSubscriptionOpen2095)return;
 const info=document.createElement('p');info.className='setting-description';info.textContent='Abbonamenti attivi verificati da Google Play, distinti dagli accessi gratuiti a vita. Eventuali acquisti di prova possono essere inclusi.';section.append(info);
 if(!data){const p=document.createElement('p');p.textContent='Caricamento…';section.append(p);return;}
 if(data.error){const p=document.createElement('p');p.textContent=data.error;section.append(p);}
 else if(!data.users.length){const p=document.createElement('p');p.textContent='Nessun abbonamento attivo verificato.';section.append(p);}
 else for(const u of data.users){
  const row=document.createElement('article');row.className='zyro-creator-sub-row';
  const name=document.createElement('strong');name.textContent=u.name;
  const detail=document.createElement('small');detail.textContent='ID '+u.profileId+' · Scadenza '+fmtAdminDate(u.expiresAt)+' · '+(u.autoRenew?'Rinnovo automatico':'Rinnovo non attivo');
  row.append(name,detail);section.append(row);
 }
 const refresh=document.createElement('button');refresh.type='button';refresh.className='btn btn-outline';refresh.textContent='Aggiorna abbonamenti';refresh.onclick=()=>void loadCreatorSubscriptions2095();section.append(refresh);
}
async function loadCreatorSubscriptions2095(){
 const owner=current?.me?.isOwner===true?current.me.id:null;if(!owner)return;
 const seq=++zyroSubscriptionRequest2095;
 try{
  const data=await api('/api/admin/subscriptions',{cache:'no-store'});
  if(current?.me?.isOwner!==true||current.me.id!==owner||seq!==zyroSubscriptionRequest2095)return;
  zyroSubscriptionList2095=data;
 }catch(error){
  if(current?.me?.isOwner!==true||current.me.id!==owner||seq!==zyroSubscriptionRequest2095)return;
  zyroSubscriptionList2095={error:error.message||'Abbonamenti non disponibili'};
 }
 renderCreatorSubscriptions2095();
}
function renderAdminOverview(data){
 const root=$('zyroAdminOverview');if(!root||!current?.me?.isAdmin)return;
 const metrics=[
  ['Account',data.registered],['Collegati',data.connected],['SOS attivi',data.activeSos],
  ['Cerchie',data.circles],['Gruppi chat',data.chatGroups],['Inviti pendenti',data.pendingInvites],
  ['Segnalazioni aperte',data.reportsToReview],['Account sospesi',data.suspended],
  ['Accesso a vita',data.lifetimeGifts]
 ];
 // Keep the dashboard DOM stable during live refreshes and scrolling.
 let grid=root.querySelector(':scope > .zyro-admin-overview-grid');
 if(!grid||grid.children.length!==metrics.length){
  root.innerHTML='<h3>Centro di controllo</h3><div class="zyro-admin-overview-grid">'+
   metrics.map(([label,value])=>'<div class="zyro-admin-stat"><strong>'+escapeHtml(value)+'</strong><small>'+escapeHtml(label)+'</small></div>').join('')+'</div>';
 }else{
  metrics.forEach(([label,value],i)=>{const card=grid.children[i];setZyroTextIfChanged(card.querySelector('strong'),value??'');setZyroTextIfChanged(card.querySelector('small'),label);});
 }
 renderCreatorSubscriptions2095();
 if(current.me.isOwner===true)void loadCreatorSubscriptions2095();
}
function renderAdminArchiveControls(){
 if(!current?.me?.isAdmin)return;
 const count=(items,archived)=>items.filter(x=>Boolean(x.adminArchivedAt)===archived).length;
 setZyroTextIfChanged($('adminReportCount'),count(adminReportsCache,false));
 setZyroTextIfChanged($('adminUserCount'),count(adminUsersCache,false));
 setZyroTextIfChanged($('adminRecoveryCount'),adminRecoveryRequests.filter(r=>r.status==='pending').length);
 const recovery=adminTab==='recovery',support=adminTab==='support';
 const supportSection=$('zyroSupportStaff2100'),supportList=$('zyroSupportStaffList2100');
 if(supportSection)supportSection.hidden=!support;if(supportList)supportList.hidden=!support;
 if(support){$('adminArchiveToggle').hidden=false;$('adminArchiveToggle').setAttribute('aria-pressed',String(adminArchivedView));setZyroTextIfChanged($('adminArchiveToggle'),adminArchivedView?'Torna alle richieste aperte':'Assistenza archiviata ('+ZyroSupport2100.archiveCount()+')');$('adminArchiveAll').hidden=true;$('adminArchiveAll').disabled=true;$('adminReportsSection').hidden=true;$('adminUsersSection').hidden=true;$('adminRecoveryRequests').hidden=true;setZyroTextIfChanged($('adminListHeading'),adminArchivedView?'Assistenza · Casi conclusi':'Assistenza · Richieste aperte');return;}
 $('adminReportsSection').hidden=adminTab!=='reports';$('adminUsersSection').hidden=adminTab!=='users';
 $('adminArchiveToggle').hidden=recovery;
 $('adminArchiveAll').hidden=recovery||adminArchivedView;
 if(recovery){
  setZyroTextIfChanged($('adminListHeading'),'Richieste di recupero credenziali');
  $('adminArchiveAll').disabled=true;
  return;
 }
 const selected=adminTab==='reports'?adminReportsCache:adminUsersCache;
 $('adminArchiveToggle').setAttribute('aria-pressed',String(adminArchivedView));
 setZyroTextIfChanged($('adminArchiveToggle'),adminArchivedView?'Torna ai casi aperti':'Casi archiviati ('+count(selected,true)+')');
 setZyroTextIfChanged($('adminListHeading'),(adminArchivedView?'Casi archiviati':'Da esaminare')+' · '+(adminTab==='reports'?'Segnalazioni':'Account registrati'));
 $('adminArchiveAll').hidden=adminArchivedView;
 $('adminArchiveAll').disabled=!adminLoaded||count(selected,false)===0;
 setZyroTextIfChanged($('adminArchiveAll'),adminTab==='reports'?'Chiudi e archivia tutte le segnalazioni':'Archivia tutte le schede account');
}
function renderAdminReports(){
 if(!current?.me?.isAdmin)return;
 const reports=adminReportsCache.filter(r=>Boolean(r.adminArchivedAt)===adminArchivedView);
 if(window.ZyroModeration?.renderAdmin(reports,adminLoad,{archive:adminArchive,resolve:adminReview,ban:adminChangeBan,dialog:zyroOwnerDialog}))return;
 $('adminReports').innerHTML=reports.length?reports.map(r=>{
  const u=r.user,reporter=r.reporter;
  return `<article class="zyro-admin-report"><div class="zyro-admin-report-top"><b>${escapeHtml(u?.name||'Account non disponibile')}</b><span>${r.status==='open'?'Da esaminare':'Esaminata'}</span></div>
  <dl class="zyro-admin-report-data"><dt>Email</dt><dd>${escapeHtml(u?.email||'Non disponibile')}</dd><dt>ID utente</dt><dd>${escapeHtml(r.userId)}</dd><dt>IP registrazione</dt><dd>${escapeHtml(u?.registrationIp||'Non disponibile')}</dd><dt>Ultimo IP rilevato</dt><dd>${escapeHtml(u?.lastLoginIp||'Non disponibile')}</dd><dt>Ultimo accesso</dt><dd>${escapeHtml(fmtAdminDate(u?.lastLoginAt))}</dd><dt>Dispositivo utente</dt><dd>${escapeHtml(adminDeviceLabel(u?.lastDevice))}</dd><dt>Ricevuta il</dt><dd>${escapeHtml(fmtAdminDate(r.at))}</dd></dl>
  <p class="zyro-admin-report-label">Messaggio della segnalazione</p><blockquote class="zyro-admin-message">${escapeHtml(r.reason)}</blockquote>
  <small>Inviata da ${escapeHtml(reporter?.name||r.reporterId)} · ID ${escapeHtml(r.reporterId)}</small>
  <div class="zyro-admin-actions">${r.status==='open'?`<button type="button" data-admin-review="${escapeHtml(r.id)}">Segna come esaminata</button>`:''}${u && u.id!==current.me.id && !u.isOwner && (!u.isDelegated||current.me.isOwner)?`<button type="button" data-report-ban="${escapeHtml(u.id)}">${u.bannedAt?'Riattiva account':'Sospendi account'}</button>`:''}</div><button type="button" class="zyro-admin-archive" data-archive-report="${escapeHtml(r.id)}">${adminArchivedView?'Riapri segnalazione':'Chiudi e archivia'}</button></article>`;
 }).join(''):'<div class="zyro-admin-empty">Nessuna pratica in questa sezione.</div>';
 $('adminReports').querySelectorAll('[data-archive-report]').forEach(b=>b.addEventListener('click',()=>action(()=>adminArchive('report',b.dataset.archiveReport))));
 $('adminReports').querySelectorAll('[data-admin-review]').forEach(b=>b.addEventListener('click',()=>action(()=>adminReview(b.dataset.adminReview))));
 $('adminReports').querySelectorAll('[data-report-ban]').forEach(b=>b.addEventListener('click',()=>action(()=>adminChangeBan(b.dataset.reportBan))));

}
function renderAdminRecoveryRequests(){
 const panel=$('adminRecoveryRequests');if(!panel)return;
 if(!current?.me?.isAdmin){if(panel.hasChildNodes())panel.replaceChildren();panel._zyroRecoveryRenderKey=null;panel.hidden=true;return;}
 panel.hidden=adminTab!=='recovery';
 if(panel.hidden){if(panel.hasChildNodes())panel.replaceChildren();panel._zyroRecoveryRenderKey=null;return;}
 const list=adminRecoveryRequests;
 const renderKey=JSON.stringify([current.me.id,current.me.isOwner,list]);
 if(panel._zyroRecoveryRenderKey===renderKey&&panel.childElementCount)return;
 panel.innerHTML='<p class="setting-description">Richieste non verificate. Contatta esclusivamente il recapito registrato e verifica l’identità prima di generare un codice. Non chiedere mai password o PIN.</p>'+
 (list.length?list.map(r=>'<article class="zyro-admin-report"><div class="zyro-admin-report-top"><b>'+escapeHtml(r.name)+'</b><span>'+ (r.status==='code-issued'?'Codice emesso':'Da verificare')+'</span></div><p>'+escapeHtml(r.email)+'</p><p><strong>'+ (r.kind==='pin'?'Reimpostazione PIN':'Reimpostazione password')+'</strong> · '+escapeHtml(fmtAdminDate(r.at))+'</p>'+(r.status==='code-issued'?'<p>Scadenza codice: '+escapeHtml(fmtAdminDate(r.expiresAt))+'</p>':'<button type="button" class="btn btn-outline" data-recovery-user="'+escapeHtml(r.userId)+'" data-recovery-kind="'+escapeHtml(r.kind)+'">Verifica identità e genera codice</button>')+'</article>').join(''):'<p class="setting-description">Nessuna richiesta di recupero.</p>');
 panel._zyroRecoveryRenderKey=renderKey;
 panel.querySelectorAll('[data-recovery-user]').forEach(b=>b.addEventListener('click',()=>action(async()=>{await adminRecoverCredential(b.dataset.recoveryUser,b.dataset.recoveryKind);await adminLoad();})));
}
function renderAdminLists(){renderAdminArchiveControls();renderAdminRecoveryRequests();if(adminTab==='reports')renderAdminReports();else if(adminTab==='users')renderAdminUsers();else if(adminTab==='support')ZyroSupport2100.renderStaff();}
async function adminLoad(){
 if(!current?.me?.isAdmin)return;
 if(adminLoadPromise){await adminLoadPromise;return adminLoad();}
 adminLoadPending=true;
 const job=adminLoadOnce();adminLoadPromise=job;
 try{return await job;}finally{if(adminLoadPromise===job){adminLoadPromise=null;adminLoadPending=false;}}
}
async function adminLoadOnce(){
 adminLastAttemptAt=Date.now();
 const expectedAdminId=current.me.id;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 $('adminStatus').textContent='Caricamento account e segnalazioni…';
 try{
  const data=await api('/api/admin/users',{signal:controller.signal});
  if(!current?.me?.isAdmin||current.me.id!==expectedAdminId)return;
  creatorIpBans2161=current.me.isOwner===true?(data.registrationIpBans||[]):[];
  adminUsersCache=data.users||[];adminReportsCache=data.reports||[];adminRecoveryRequests=data.recoveryRequests||[];adminLoaded=true;
  renderAdminLists();
  const auditMarkup=(data.audit||[]).map(a=>`<p><b>${escapeHtml(a.kind)}</b> · ${escapeHtml(a.for||'')} · ${escapeHtml(fmtAdminDate(a.at))}</p>`).join('')||'<p>Nessuna azione registrata.</p>';
  const audit=$('adminAudit');if(audit.innerHTML!==auditMarkup)audit.innerHTML=auditMarkup;
  $('adminStatus').textContent=`${adminUsersCache.length} account registrati. Dati aggiornati alle ${new Date().toLocaleTimeString('it-IT')}. Accesso riservato agli amministratori autorizzati.`;
  try{
   const summary=await api('/api/admin/overview',{signal:controller.signal});
   if(current?.me?.isAdmin&&current.me.id===expectedAdminId)renderAdminOverview(summary);
  }catch{if(current?.me?.isAdmin&&current.me.id===expectedAdminId)$('zyroAdminOverview').textContent='Contatori temporaneamente non disponibili.';}
 }catch(error){
  if(current?.me?.isAdmin&&current.me.id===expectedAdminId){
   const reason=controller.signal.aborted?'Il server non ha risposto entro 15 secondi':error.message;
   $('adminStatus').textContent='Caricamento non riuscito: '+reason+'. Premi «Aggiorna elenco» per riprovare.';
   adminLoaded=false;renderAdminArchiveControls();
  }
 }finally{clearTimeout(timeout);}
}
/* V17.1: native browser confirm()/prompt() may be cancelled by Android WebView.
   Use accessible DOM dialogs; all privileged actions still require server-side
   account ownership AND owner password verification. */
function zyroOwnerDialog({title,description='',kind='confirm',submitLabel='Conferma',defaultValue='',danger=false,eyebrow='',choices=[]}) {
 return new Promise(resolve=>{
  const veil=document.createElement('div');veil.className='zyro-owner-dialog-backdrop';
  const form=document.createElement('form');form.className='zyro-owner-dialog';
  form.setAttribute('role','dialog');form.setAttribute('aria-modal','true');
  const heading=document.createElement('h3');heading.textContent=title;
  const explanation=document.createElement('p');explanation.className='zyro-owner-dialog-description';explanation.textContent=description;
  form.setAttribute('aria-label',title);
  if(eyebrow){const label=document.createElement('p');label.textContent=eyebrow;label.style.cssText='font-size:11px;letter-spacing:.12em;color:#326fc1;margin:0 0 8px;';form.append(label);}
  if(danger)explanation.style.whiteSpace='pre-line';
  form.append(heading,explanation);
  let field=null;
  if(kind==='choice'){
   const label=document.createElement('label');label.textContent='Indirizzo IP';
   field=document.createElement('select');field.className='zyro-owner-dialog-input';field.required=true;
   for(const choice of choices){const option=document.createElement('option');option.value=choice.value;option.textContent=choice.label;field.append(option);}
   label.append(field);form.append(label);
  }else if(kind==='reason'||kind==='password'){
   const label=document.createElement('label');label.textContent=kind==='password'?'Password del proprietario':'Motivazione della sospensione';
   field=document.createElement(kind==='reason'?'textarea':'input');
   field.className='zyro-owner-dialog-input';field.required=true;
   if(kind==='password'){
    field.type='password';field.autocomplete='current-password';field.maxLength=200;
   }else{
    field.rows=3;field.minLength=8;field.maxLength=300;
   }
   field.value=defaultValue;
   label.append(field);form.append(label);
  }
  const actions=document.createElement('div');actions.className='zyro-owner-dialog-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Annulla';
  const submit=document.createElement('button');submit.type='submit';submit.className='zyro-owner-dialog-ok';submit.textContent=submitLabel;
  if(danger){submit.style.background='linear-gradient(90deg,#d83d68,#eb7196)';submit.style.color='#fff';(cancel).autofocus=true;}
  actions.append(cancel,submit);form.append(actions);veil.append(form);
  const previousFocus=document.activeElement;
  let done=false;
  const onKey=(event)=>{if(event.key==='Escape'){event.preventDefault();finish(null);}else if(event.key==='Tab'){
    const allowed=[...(field?[field]:[]),cancel,submit];
    if(event.shiftKey&&document.activeElement===allowed[0]){event.preventDefault();allowed[allowed.length-1].focus();}
    else if(!event.shiftKey&&document.activeElement===allowed[allowed.length-1]){event.preventDefault();allowed[0].focus();}
  }};
  const finish=(value)=>{if(done)return;done=true;document.removeEventListener('keydown',onKey,true);veil.remove();try{previousFocus?.focus?.();}catch{}resolve(value);};
  cancel.addEventListener('click',()=>finish(null));
  veil.addEventListener('click',e=>{if(e.target===veil)finish(null);});
  form.addEventListener('submit',e=>{e.preventDefault();if(field){const value=field.value.trim();if(!value||kind==='reason'&&value.length<8){field.focus();field.setCustomValidity(kind==='reason'?'Scrivi almeno 8 caratteri.':'Inserisci la password.');field.reportValidity();return;}finish(value);}else finish(true);});
  field?.addEventListener('input',()=>field.setCustomValidity(''));
  document.body.append(veil);document.addEventListener('keydown',onKey,true);
  (field||(danger?cancel:submit)).focus();
 });
}
function creatorIpChoices2163(u,blocked){
 const known=[...new Set([u.registrationIp,u.lastLoginIp].filter(Boolean))];
 if(!blocked)for(const b of creatorIpBans2161)if(b.userId===u.id&&!known.includes(b.ip))known.push(b.ip);
 return known.filter(ip=>blocked?(!creatorIpBans2161.some(b=>b.ip===ip)||!u.bannedAt):creatorIpBans2161.some(b=>b.ip===ip));
}
function renderCreatorIpButtons2163(u){
 const ban=creatorIpChoices2163(u,true),unban=creatorIpChoices2163(u,false);
 const id=escapeHtml(u.id);
 return '<div class="zyro-admin-actions"><button type="button" class="zyro-ip-ban2163" data-creator-ip-action="ban" data-creator-ip-user="'+id+'" '+(ban.length?'':'disabled')+'>Banna IP</button><button type="button" class="zyro-ip-unban2163" data-creator-ip-action="unban" data-creator-ip-user="'+id+'" '+(unban.length?'':'disabled')+'>Sbanna IP</button></div>';
}
async function selectCreatorIp2163(id,blocked){
 if(current?.me?.isOwner!==true)return;
 const u=adminUsersCache.find(x=>x.id===id);if(!u||u.isOwner)return;
 const ips=creatorIpChoices2163(u,blocked);if(!ips.length)return;
 const ip=ips.length===1?ips[0]:await zyroOwnerDialog({title:blocked?'Banna IP':'Sbanna IP',description:'Seleziona l’indirizzo IP da gestire.',kind:'choice',choices:ips.map(ip=>({value:ip,label:ip+(ip===u.registrationIp?' · Registrazione':ip===u.lastLoginIp?' · Ultimo accesso':' · IP bloccato')})),submitLabel:'Continua'});
 if(ip)await changeCreatorIpBan2161(ip,id,blocked);
}
function renderOrphanIpBans2163(){
 let panel=$('creatorOrphanIps2163');
 if(current?.me?.isOwner!==true){panel?.remove();return;}
 const visible=creatorIpBans2161.filter(b=>!adminUsersCache.some(u=>!u.isOwner&&(u.id===b.userId||u.registrationIp===b.ip||u.lastLoginIp===b.ip)));
 if(!visible.length){panel?.remove();adminOrphanIpKey2163='';return;}
 if(!panel){panel=document.createElement('div');panel.id='creatorOrphanIps2163';$('adminUsers').after(panel);}
 const key=JSON.stringify(visible);if(key===adminOrphanIpKey2163&&panel.childElementCount)return;adminOrphanIpKey2163=key;
 panel.innerHTML=visible.map(b=>'<article class="zyro-admin-user">'+zyroAdminMeta1120('IP bloccato',b.ip,'wifi',true)+'<div class="zyro-admin-actions"><button type="button" class="zyro-ip-unban2163" data-creator-orphan-ip="'+escapeHtml(b.ip)+'">Sbanna IP</button></div></article>').join('');
 panel.querySelectorAll('[data-creator-orphan-ip]').forEach(b=>b.addEventListener('click',()=>action(()=>changeCreatorIpBan2161(b.dataset.creatorOrphanIp,null,false))));
}
async function changeCreatorIpBan2161(ip,userId,blocked){
 if(current?.me?.isOwner!==true)return;
 const u=adminUsersCache.find(x=>x.id===userId);
 if(blocked&&(!u||u.isOwner))return;
 const reason=blocked?await zyroOwnerDialog({title:'Banna IP e account',description:'Motivo della sospensione di '+u.name+' e del blocco di nuove registrazioni da '+ip+'.',kind:'reason',submitLabel:'Continua'}):'';
 if(reason===null)return;
 const confirmed=await zyroOwnerDialog({title:blocked?'Conferma blocco IP':'Sbanna IP',description:blocked?'Sospendi '+u.name+' e impedisci nuove registrazioni da '+ip+'. Una rete condivisa può coinvolgere altre persone, anche se è la tua. Il tuo account Creator già esistente non verrà sospeso.':'Consenti di nuovo registrazioni da '+ip+'. Gli account sospesi resteranno sospesi finché non li riattivi separatamente.',submitLabel:blocked?'Banna IP e account':'Sbanna IP',danger:blocked});
 if(!confirmed)return;
 const password=await zyroOwnerDialog({title:'Conferma Zyro Creator',description:'Inserisci la password del tuo account Creator.',kind:'password',submitLabel:'Conferma'});
 if(!password)return;
 const result=await post('/api/admin/registration-ip-ban',{ip,userId,blocked,reason,password});
 await adminLoad();
 if(blocked&&(result.blocked!==true||!creatorIpBans2161.some(b=>b.ip===result.ip)))throw Error('Blocco IP non confermato dal server. Aggiorna la lista e verifica.');
 toast(blocked?'IP bloccato: nuove registrazioni vietate. Account sospeso.':'IP sbloccato. Gli account sospesi non sono stati riattivati.');
}
async function adminChangeBan(id){
 const u=adminUsersCache.find(x=>x.id===id);if(!u)return;
 const ban=!u.bannedAt;
 const reason=ban?await zyroOwnerDialog({title:`Sospendi ${u.name}`,description:'Scrivi la motivazione che giustifica la sospensione di questo account.',kind:'reason',submitLabel:'Continua'}):'Rimozione della sospensione';
 if(reason===null)return;
 const confirmed=await zyroOwnerDialog({title:ban?'Sospensione account':'Riattivazione account',description:`Vuoi davvero ${ban?'sospendere':'riattivare'} ${u.name}?`,submitLabel:ban?'Sospendi account':'Riattiva account'});
 if(!confirmed)return;
 const password=await zyroOwnerDialog({title:'Conferma amministratore',description:'Per sicurezza, inserisci la password del tuo account amministratore.',kind:'password',submitLabel:'Conferma'});
 if(!password)return;
 await post('/api/admin/ban',{userId:id,banned:ban,reason,password});
 await adminLoad();toast(ban?'Account sospeso. Accesso revocato.':'Account riattivato.');
}
async function adminChangeRole(id){
 if(current?.me?.isOwner!==true)return;
 const u=adminUsersCache.find(x=>x.id===id);if(!u||u.isOwner)return;
 const enabled=!u.isDelegated;
 const confirmed=await zyroOwnerDialog({title:enabled?'Nomina ADMIN':'Revoca ADMIN',description:enabled?'Autorizzare '+u.name+' a moderare e consultare i dati amministrativi degli utenti? Non potrà assegnare ruoli o Premium gratuito.':'Revocare immediatamente tutti i permessi amministrativi di '+u.name+'?',submitLabel:enabled?'Nomina ADMIN':'Revoca ADMIN'});
 if(!confirmed)return;
 const password=await zyroOwnerDialog({title:'Conferma creatore',description:'Inserisci la password del tuo account creatore.',kind:'password',submitLabel:'Conferma'});
 if(!password)return;
 await post('/api/admin/role',{userId:id,enabled,password});
 await adminLoad();toast(enabled?'Amministratore nominato.':'Permessi amministrativi revocati.');
}
async function adminChangeGift(id){
 if(current?.me?.isOwner!==true)return;
 const u=adminUsersCache.find(x=>x.id===id);if(!u)return;
 const enabled=!u.premiumGiftLifetime;
 const confirmed=await zyroOwnerDialog({title:enabled?'Regala accesso a vita':'Revoca Premium a vita',description:`${enabled?'Assegnare Premium gratuito a vita a':'Revocare il regalo Premium a'} ${u.name}?`,submitLabel:enabled?'Regala Premium':'Revoca Premium'});
 if(!confirmed)return;
 const password=await zyroOwnerDialog({title:'Conferma amministratore',description:'Inserisci la password del tuo account creatore per autorizzare il cambiamento.',kind:'password',submitLabel:'Conferma'});
 if(!password)return;
 await post('/api/admin/premium-gift',{userId:id,enabled,password});
 await adminLoad();toast(enabled?'Premium a vita concesso.':'Regalo Premium revocato.');
}
function adminApplyArchive(kind,ids,archived){
 if(!current?.me?.isAdmin)return;
 const items=kind==='report'?adminReportsCache:adminUsersCache;
 for(const item of items)if(ids.includes(item.id)){
  if(archived)item.adminArchivedAt=Date.now();else delete item.adminArchivedAt;
  if(kind==='report')item.status=archived?(['open','in_review'].includes(item.status)?'reviewed':item.status):'in_review';
 }
 renderAdminLists();
}
async function adminArchive(kind,id,archived){
 if(!current?.me?.isAdmin)return;
 const item=(kind==='report'?adminReportsCache:adminUsersCache).find(x=>x.id===id);
 if(!item)return;
 if(typeof archived!=='boolean')archived=!Boolean(item.adminArchivedAt);
 const result=await post('/api/admin/archive',{kind,id,archived});
 adminApplyArchive(kind,result.changedIds||[id],archived);
 await adminLoad();toast(archived?'Esaminazione chiusa. Spostata nei casi archiviati.':'Scheda ripristinata nell’elenco principale.');
}
async function adminArchiveAll(){
 if(!current?.me?.isAdmin||!['reports','users'].includes(adminTab)||adminArchivedView||!adminLoaded)return;
 const kind=adminTab==='reports'?'report':'user';
 const total=(kind==='report'?adminReportsCache:adminUsersCache).filter(x=>!x.adminArchivedAt).length;
 if(!total)return;
 const confirmed=await zyroOwnerDialog({title:'Archivia tutte le schede',description:kind==='report'?'Concludere e archiviare tutte le '+total+' segnalazioni aperte? I segnalanti riceveranno il normale aggiornamento di chiusura.':'Archiviare tutte le '+total+' schede account, anche quelle non visibili nella ricerca? Gli account resteranno attivi e recuperabili.',submitLabel:'Conferma archiviazione'});
 if(!confirmed)return;
 const result=await post('/api/admin/archive',{kind,all:true,archived:true});
 adminApplyArchive(kind,result.changedIds||[],true);
 await adminLoad();toast((result.count||0)+' schede archiviate.');
}
async function adminReview(reportId){
 const password=await zyroOwnerDialog({title:'Conferma amministratore',description:'Autorizza la revisione della segnalazione con la tua password.',kind:'password',submitLabel:'Segna come esaminata'});
 if(!password)return;
 await post('/api/admin/report-resolve',{reportId,password,status:'reviewed'});
 adminApplyArchive('report',[reportId],true);
 await adminLoad();toast('Segnalazione conclusa e archiviata.');
}
function uniqueContacts(){const contacts=new Map();for(const c of current?.circles||[])for(const m of c.members)if(m.id!==current.me.id)contacts.set(m.id,m);return [...contacts.values()];}
function when(ts){if(!ts)return 'Nessuna posizione';const diff=Date.now()-ts;if(diff<60000)return 'Aggiornata ora';if(diff<3600000)return `${Math.round(diff/60000)} min fa`;return `${Math.round(diff/3600000)} ore fa`;}
function locationUrl(p){return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(p.lat)}&mlon=${encodeURIComponent(p.lon)}#map=16/${encodeURIComponent(p.lat)}/${encodeURIComponent(p.lon)}`;}
// GPS callbacks must not rebuild contact cards, alert markup or event listeners.
// Server state changes still run the complete Home renderer.
function renderHomeGpsText(){
 if(!current)return;
 const me=current.me,pick=me.alertKind==='pickpocket',sos=!!me.sos&&!pick;
 const liveGPS=me.sharing||(pick&&me.theftShare);
  setZyroTextIfChanged($('myLocationText'), sos?'SOS attivo. Posizione condivisa solo se già autorizzata.':(liveGPS ? (geolocationError || (lastCoords?`GPS attivo · ${lastCoords.lat.toFixed(4)}, ${lastCoords.lon.toFixed(4)}`:'Ricerca posizione GPS...')):'Condivisione disattivata'));
}
function renderHomeGpsOnly(){
 if(!current)return;
 renderHomeGpsText();
 renderMap();
}
function renderHome(){
  if(!current)return;
  const me=current.me, contacts=uniqueContacts(), pick=me.alertKind==='pickpocket', sos=!!me.sos&&!pick;
  setZyroTextIfChanged($('greetingName'),me.name.split(' ')[0]);setAvatar($('myAvatar'),me); 
  setZyroTextIfChanged($('totalMembers'),contacts.length);setZyroTextIfChanged($('totalCircles'),current.circles.length);
  if($('shareToggle').checked!==!!me.sharing)$('shareToggle').checked=!!me.sharing;if($('shareToggle').disabled!==!!me.sos)$('shareToggle').disabled=!!me.sos;
  $('shareToggle').closest('.zyro-command-share')?.classList.toggle('is-sharing',!!me.sharing);
  setZyroTextIfChanged($('shareState'),me.sharing?'LIVE':'OFF');
  renderHomeGpsText();
  $('sosCard').classList.toggle('is-active',!!me.sos);
  setZyroTextIfChanged($('sosTitle'),pick?'Protezione antifurto attiva':sos?'SOS attivo · allarme registrato':'Hai bisogno di aiuto?');
  setZyroTextIfChanged($('sosDescription'),pick?'La modalità Pick Pocket è scattata. Puoi interromperla con la password nella schermata antifurto.':sos?(contacts.length?'Allarme SOS registrato. L’app attiva l’invio degli avvisi ai destinatari autorizzati; controlla la ricezione sui loro dispositivi, perché rete e permessi possono influire.':'Nessun destinatario SOS autorizzato: l’avviso non raggiunge altri telefoni. Chiama il 112 in emergenza.'):'SOS rapido disponibile con l’abbonamento unico ZYRO 360 da 2,99 €/mese; accesso gratuito per l’account creatore autorizzato. In emergenza chiama il 112.');
  $('sosButton').disabled=!!me.sos;
  const sosLabel=me.sos?'Allarme già attivo':'Invia SOS rapido ai contatti autorizzati';if($('sosButton').getAttribute('aria-label')!==sosLabel)$('sosButton').setAttribute('aria-label',sosLabel);
  $('sosActiveActions').classList.toggle('hidden',!sos);
  $('sosInactiveNote').classList.toggle('hidden',!!me.sos);
  const micState=$('sosAudioState');
  if(micState){
    const consent=me.sosAudioConsent===true;
    micState.dataset.status=!consent?'off':localStream?'on':sosAudioError?'error':'pending';
    micState.textContent=!consent?'Audio ambientale disattivato nelle impostazioni.'
      :localStream?'🎙 Microfono acceso · un destinatario autorizzato deve premere «Ascolta» per ricevere l’audio.'
      :sosAudioError?'⚠ Audio non disponibile: '+sosAudioError
      :'Audio autorizzato · microfono non ancora disponibile.';
    if(consent&&localStream&&zyroSosCaptureLevel!==null)micState.textContent='🎙 Microfono acceso · '+(zyroSosCaptureLevel?'segnale sonoro rilevato':'in attesa di suono');
    $('zyroSOSMicResume')?.remove();
  }
  const contactsRoot=$('contactsList');
  const contactHtml=contacts.length?contacts.map((u,i)=>{
    const status=u.sos?(u.sos.kind==='pickpocket'?'🚨 POSSIBILE FURTO':'🆘 SOS ATTIVO'):u.online?(u.sharing?'Posizione attiva':'Online'):'Offline';
    const loc=u.location, time=loc?when(loc.updatedAt):(u.sharing?'Posizione in attesa':'Posizione non condivisa');
    return `<div class="contact-card"><div class="contact-avatar ${i%2?'alt':''}">${avatarHTML(u)}</div><div class="contact-info"><b>${escapeHtml(u.name)}</b><small>${escapeHtml(time)}</small></div><div class="contact-actions"><span class="status-chip ${u.sos?'alert':!u.online?'off':''}">${escapeHtml(status)}</span>${loc?`<a class="mini-btn" target="_blank" rel="noopener noreferrer" href="${locationUrl(loc)}">📍 Mappa</a>`:''}${u.sos?.hasAudio?`<button type="button" class="mini-btn audio" data-listen="${escapeHtml(u.id)}">🎧 Ascolta</button>`:u.sos?.kind==='sos'?'<span class="status-chip off" title="La persona deve attivare il microfono SOS sul suo telefono">🎙 Audio in attesa</span>':''}</div></div>`;
  }).join(''):`<div class="empty-state"><div class="empty-symbol">♧</div><strong>La tua cerchia inizia da qui</strong>Aggiungi le persone di cui ti fidi per condividere la posizione e ricevere SOS.</div>`;
  if(contactsRoot._zyroHtml!==contactHtml){contactsRoot.innerHTML=contactHtml;contactsRoot._zyroHtml=contactHtml;}
  const otherAlerts=current.alerts.filter(a=>a.userId!==me.id);
  // V33: show the SOS audio action on Home, at the moment the authorized
  // recipient receives the server state. It is enabled ONLY when server says
  // hasAudio=true; a push/map location alone is not an audio connection.
  const incomingSOS=otherAlerts.find(a=>(a.kind||'sos')==='sos');
  const homeSOSListen=$('homeSOSListen');
  if(homeSOSListen){
    homeSOSListen.classList.toggle('hidden',!incomingSOS);
    if(incomingSOS){
      const ready=incomingSOS.hasAudio===true;
      const name=escapeHtml(incomingSOS.name||'Una persona fidata');
      const nextHtml=`<div class="zyro-home-sos-text"><b>🆘 SOS ricevuto da ${name}</b>`+
        `<small>${ready?'🎙 Microfono segnalato pronto. Tocca Ascolta per collegarti.':'🎙 Audio non ancora disponibile. Il mittente deve autorizzare e accendere il microfono SOS.'}</small></div>`+
        `<div class="zyro-home-sos-actions">`+
        (ready?`<button type="button" data-listen="${escapeHtml(incomingSOS.userId)}" class="zyro-home-listen-button">🎧 Ascolta microfono</button>`:
          `<button type="button" class="zyro-home-listen-button" disabled aria-disabled="true">🎧 In attesa del microfono</button>`)+
        `<button type="button" data-sos-detail="1" class="zyro-home-sos-details">Dettagli SOS</button></div>`;
      if(homeSOSListen._zyroHtml!==nextHtml){
        homeSOSListen.innerHTML=nextHtml;
        homeSOSListen._zyroHtml=nextHtml;
        homeSOSListen.querySelector('[data-sos-detail]')?.addEventListener('click',()=>showView('modes'));
      }
    }else{
      if(homeSOSListen.hasChildNodes())homeSOSListen.replaceChildren();
      homeSOSListen._zyroHtml='';
    }
  }
  $('activeAlerts').classList.toggle('hidden',!otherAlerts.length);
  const alertsRoot=$('activeAlerts');
  const alertsHtml=otherAlerts.map(a=>`<div class="alert-box"><h3>${a.kind==='pickpocket'?'🚨 Possibile furto:':'🆘'} ${escapeHtml(a.name)} ${a.kind==='pickpocket'?'potrebbe aver subito uno scippo':'chiede aiuto'}</h3><p>Allarme attivo · ${new Date(a.startedAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}. Contatta i soccorsi se necessario.</p>${a.kind!=='pickpocket'&&!a.hasAudio?'<p role="status">🎙 Audio non ancora disponibile. Chi invia SOS deve abilitare il consenso microfono e verificare che compaia “Microfono acceso”.</p>':''}<div class="action-row">${a.address?`<p>📍 ${escapeHtml(a.address)}</p>`:''}${a.location?`<a target="_blank" rel="noopener noreferrer" href="${locationUrl(a.location)}">📍 Apri posizione</a>`:''}${a.kind!=='pickpocket'?(a.hasAudio?`<button type="button" data-listen="${escapeHtml(a.userId)}">🎧 Ascolta microfono</button>`:'<button type="button" disabled title="Attendi che il telefono che invia il SOS abbia attivato il microfono">🎧 In attesa del microfono</button>'):''}<a href="tel:112">Chiama 112</a></div></div>`).join('');
  if(alertsRoot._zyroHtml!==alertsHtml){alertsRoot.innerHTML=alertsHtml;alertsRoot._zyroHtml=alertsHtml;}
  document.querySelectorAll('[data-listen]:not([data-zyro-wired])').forEach(btn=>{
    btn.dataset.zyroWired='1';
    btn.addEventListener('click',()=>action(()=>listenTo(btn.dataset.listen)));
  });
  renderHomeJourneyRequests();
  renderMap();
}
// Accompagnami invites must also be actionable on Home, not just Android notifications.
function renderHomeJourneyRequests(){
 const root=$('homeJourneyRequests');if(!root||!current)return;
 const requests=(current.journeys||[]).filter(x=>x.userId!==current.me.id&&
   x.response==='pending'&&!x.chatInvite&&['active','late'].includes(x.status));
 root.classList.toggle('hidden',!requests.length);
 const html=requests.map(x=>
  '<article class="zyro-home-journey-card"><strong>'+escapeHtml(x.name)+
  ' richiede di potergli fare compagnia nel suo viaggio</strong><p>Destinazione: '+
  escapeHtml(x.destination)+'</p><div class="zyro-journey-request-actions">'+
  '<button type="button" data-journey-answer="yes" data-journey-user="'+escapeHtml(x.userId)+
  '" data-journey-id="'+escapeHtml(x.id)+'">Accompagna</button>'+
  '<button type="button" data-journey-answer="no" data-journey-user="'+escapeHtml(x.userId)+
  '" data-journey-id="'+escapeHtml(x.id)+'">Non accompagnare</button></div></article>').join('');
 updateMarkupIfChanged(root,html);
 if(!root.dataset.zyroWired){
   root.dataset.zyroWired='1';
   root.addEventListener('click',event=>{
     const reply=event.target.closest('[data-journey-answer]');if(!reply)return;
     reply.disabled=true;
     void action(async()=>{try{await answerJourney(reply);}finally{reply.disabled=false;}});
   });
 }
}
// ID-based invitations keep the approved Zyro 360 card styling; circle
// membership is granted by the server ONLY after the recipient accepts.
function renderGroupInvitePicker(){
 const form=$('createCircleForm');if(!form||!current?.me)return;
 let picker=$('zyroGroupInvitePicker2009');
 if(!picker){
  picker=document.createElement('fieldset');picker.id='zyroGroupInvitePicker2009';picker.style.cssText='border:1px solid #c1d5ed;border-radius:16px;padding:12px;min-width:0;background:#f4f9ff;margin:8px 0';
  form.append(picker);
 }
 picker.hidden=$('circleType').value!=='group';
 const contacts=uniqueContacts().sort((a,b)=>String(a.name).localeCompare(String(b.name),'it'));
 const signature=JSON.stringify([current.me.id,contacts.map(u=>[u.id,u.name])]);
 if(picker._sig===signature)return;
 const selected=picker._owner===current.me.id?new Set([...picker.querySelectorAll('input:checked')].map(e=>e.value)):new Set();
 picker._owner=current.me.id;picker._sig=signature;picker.replaceChildren();
 const legend=document.createElement('legend');legend.textContent='Invita i contatti della tua cerchia';picker.append(legend);
 const hint=document.createElement('small');hint.textContent='Facoltativo · seleziona fino a 19 persone. Riceveranno un invito da accettare o rifiutare.';picker.append(hint);
 const list=document.createElement('div');list.style.cssText='display:grid;gap:6px;max-height:230px;overflow:auto;margin-top:8px';
 for(const u of contacts){
  const row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:10px;padding:9px;border-radius:10px;background:white';
  const input=document.createElement('input');input.type='checkbox';input.value=u.id;input.checked=selected.has(u.id);input.style.cssText='width:20px;height:20px;flex:none';
  const name=document.createElement('span');name.textContent=u.name||'Contatto';row.append(input,name);list.append(row);
  input.addEventListener('change',()=>{if(picker.querySelectorAll('input:checked').length>19){input.checked=false;toast('Massimo 19 invitati.',true);}});
 }
 if(!contacts.length){const empty=document.createElement('p');empty.textContent='Non hai ancora contatti da invitare.';list.append(empty);}
 picker.append(list);
}
function renderCircles(){
 if(!current)return;
 renderGroupInvitePicker();
 const list=$('circlesList');
 const sig=JSON.stringify([current.me.id,$('profileInviteMode')?.value,(current.circles||[]).map(c=>[c.id,c.name,c.kind,c.mine,c.memberLimit,(c.members||[]).map(m=>[m.id,m.name])])]);
 if(list._zyroSig===sig&&list.children.length)return;
 list._zyroSig=sig;
 const mode=$('profileInviteMode')?.value||'group';
 const isDirect=mode==='direct';
 const eligible=current.circles.filter(c=>c.kind!=='chat'&&c.kind!=='direct'&&
   c.members.length<(c.memberLimit||20));
 const inviteForm=$('sendProfileInviteForm');
 if(inviteForm)inviteForm.classList.toggle('zyro-direct-invite',isDirect);
 const picker=$('profileInviteCircle');
 if(picker){
   const previous=picker.value;
   picker.innerHTML=eligible.length
     ?eligible.map(c=>'<option value="'+escapeHtml(c.id)+'">'+escapeHtml(c.name)+' · '+(c.kind==='direct'?'Singola persona':'Gruppo')+' ('+c.members.length+'/'+(c.memberLimit||(c.kind==='direct'?2:20))+')</option>').join('')
     :'<option value="">Nessuna cerchia disponibile</option>';
   if(eligible.some(c=>c.id===previous))picker.value=previous;
   picker.disabled=isDirect||!eligible.length;
   const submit=$('sendProfileInviteForm')?.querySelector('button[type="submit"]');
   if(submit)submit.disabled=!isDirect&&!eligible.length;
   const hint=$('profileInviteInfo');
   if(hint)hint.textContent=isDirect
     ?'Inserisci l’ID: la cerchia privata tra voi due nasce soltanto se l’altra persona accetta.'
     :eligible.length?'Scegli una cerchia di gruppo. I nuovi membri entrano soltanto dopo aver accettato. GPS e SOS restano autorizzazioni individuali.'
     :'Crea prima una cerchia di gruppo con posti disponibili.';
 }
 list.innerHTML=current.circles.length?current.circles.map(c=>
  '<div class="circle-card" data-circle="'+escapeHtml(c.id)+'"><div class="circle-top"><div><strong>◎ '+escapeHtml(c.name)+'</strong><small>'+
  (c.kind==='direct'?'Cerchia privata':c.kind==='chat'?'Gruppo chat precedente':'Cerchia di gruppo')+' · '+c.members.length+'/'+(c.memberLimit||(c.kind==='direct'?2:20))+' membri · '+(c.mine?'Creata da te':'Cerchia condivisa')+
  '</small></div><span class="status-chip">Privata</span></div><div class="circle-members">'+
  c.members.map(m=>'<span class="member-pill">'+escapeHtml(m.name)+(m.id===current.me.id?' (tu)':'')+'</span>').join('')+
  '</div><div class="circle-actions">'+
  // Every accepted direct relationship has an immediate 1:1 chat; every group circle has the same group chat.
  (c.kind==='direct'
    ?(c.members.some(m=>m.id!==current.me.id)?'<button type="button" data-chatdirect="'+escapeHtml(c.members.find(m=>m.id!==current.me.id).id)+'">💬 Chat privata</button>':'')
    :'<button type="button" data-chatcircle="'+escapeHtml(c.id)+'">💬 Chat di gruppo</button>')+
  (c.kind==='chat'?'':c.members.length >= (c.memberLimit||(c.kind==='direct'?2:20))
      ?'<button type="button" disabled aria-disabled="true">Limite membri raggiunto</button>'
      :'<button type="button" data-profile-invite="'+escapeHtml(c.id)+'">✚ Invita tramite ID</button>')+
  (c.kind==='group'&&c.members.length>1?'<button type="button" data-group-gps2009="'+escapeHtml(c.id)+'">Condividi GPS con i membri</button>':'')+
  (c.kind==='group'&&c.mine&&c.members.length<20?'<button type="button" class="zyro-circle-code-generate" data-group-code="'+escapeHtml(c.id)+'">🔑 Genera codice cerchia</button>':'')+
  (c.mine?'<button type="button" class="danger" data-delete="'+escapeHtml(c.id)+'">Elimina cerchia</button>':
    '<button type="button" class="danger" data-leave="'+escapeHtml(c.id)+'">Esci dalla cerchia</button>')+
  '</div></div>').join(''):'<div class="empty-state"><div class="empty-symbol">◎</div><strong>Ancora nessuna cerchia</strong>Crea una cerchia e invita persone tramite il loro ID profilo.</div>';
 list.querySelectorAll('[data-profile-invite]').forEach(b=>b.addEventListener('click',()=>{
  const selected=current.circles.find(circle=>circle.id===b.dataset.profileInvite);
  const modePicker=$('profileInviteMode');
  if(modePicker){modePicker.value='group';renderCircles();}
  if(picker)picker.value=b.dataset.profileInvite;
  $('sendProfileInviteForm')?.scrollIntoView({behavior:'smooth',block:'center'});
  $('profileInviteId')?.focus();
 }));
 list.querySelectorAll('[data-group-code]').forEach(b=>b.addEventListener('click',()=>void action(async()=>{
   const circleId=b.dataset.groupCode;
   const circle=current.circles.find(c=>c.id===circleId&&c.kind==='group'&&c.mine);
   if(!circle)throw Error('Questa cerchia non è disponibile.');
   const response=await post('/api/circles/group-code',{circleId});
   zyroGroupCodeLastCircleId=circleId;
   $('zyroGroupCodeIssuedName').textContent='Codice: '+circle.name;
   $('zyroGroupCodeIssuedValue').textContent=response.code;
   $('zyroGroupCodeIssued').hidden=false;
   $('zyroGroupCodeIssued').scrollIntoView({behavior:'smooth',block:'nearest'});
   toast('Codice privato pronto: condividilo con i familiari. Valido 24 ore.');
 })));
 list.querySelectorAll('[data-chatcircle]').forEach(b=>b.addEventListener('click',()=>openChat('circle',b.dataset.chatcircle)));
 list.querySelectorAll('[data-chatdirect]').forEach(b=>b.addEventListener('click',()=>openChat('direct',b.dataset.chatdirect)));
 list.querySelectorAll('[data-leave]').forEach(b=>b.addEventListener('click',()=>action(async()=>{
  if(!confirm('Vuoi davvero uscire da questa cerchia?'))return;
  await post('/api/circles/leave',{circleId:b.dataset.leave});await refresh();toast('Hai lasciato la cerchia.');
 })));
 list.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>action(async()=>{
  if(!confirm('Eliminare definitivamente questa cerchia per tutti i membri?'))return;
  await post('/api/circles/delete',{circleId:b.dataset.delete});await refresh();toast('Cerchia eliminata.');
 })));
}
document.addEventListener('click',e=>{
 const button=e.target.closest?.('[data-group-gps2009]');if(!button)return;
 void action(async()=>{
  const circle=current?.circles?.find(c=>c.id===button.dataset.groupGps2009);
  if(!circle||circle.kind!=='group')throw Error('Gruppo non disponibile.');
  const members=circle.members.filter(u=>u.id!==current.me.id);
  if(!confirm('Autorizzare '+members.map(u=>u.name).join(', ')+' a vedere la tua posizione quando GPS LIVE è attivo? I futuri membri non saranno autorizzati automaticamente.'))return;
  await post('/api/circles/share-gps',{circleId:circle.id,memberIds:members.map(u=>u.id)});
  await refresh();toast('GPS autorizzato per i membri attuali. Attiva Condividi nella Home per mostrarti sulla mappa.');
 });
});
function renderProfileInvites(){
 if(!current)return;
 const incoming=$('profileIncomingInvites'),outgoing=$('profileOutgoingInvites');
 if(!incoming||!outgoing)return;
 const invites=current.profileInvites||[];
 const pending=invites.filter(x=>x.direction==='received'&&x.status==='pending');
 const sent=invites.filter(x=>x.direction==='sent');
 const sig=JSON.stringify(invites);
 if(incoming._sig===sig && outgoing._sig===sig)return;
 incoming._sig=sig;outgoing._sig=sig;
 incoming.innerHTML='<h3>Richieste ricevute</h3>'+(pending.length?pending.map(x=>
   '<article class="zyro-id-invite-card"><strong>'+escapeHtml(x.peerName)+'</strong>'+
   '<p>'+(x.joinRequest?'Chiede di entrare nel gruppo «'+escapeHtml(x.circleName)+'». Vuoi accettare?':'Invito '+(x.circleKind==='direct'?'singolo':'di gruppo')+' per «'+escapeHtml(x.circleName)+'». Vuoi accettare?')+'</p>'+ 
   '<div class="zyro-id-invite-actions">'+
   '<button type="button" data-profile-accept="'+escapeHtml(x.id)+'">Accetta</button>'+
   '<button type="button" data-profile-decline="'+escapeHtml(x.id)+'">Rifiuta</button>'+
   '<button type="button" data-profile-block="'+escapeHtml(x.id)+'">Rifiuta e blocca inviti</button>'+
   '</div></article>').join(''):'<p class="setting-description">Nessuna richiesta in attesa.</p>');
 outgoing.innerHTML='<h3>Richieste inviate</h3>'+(sent.length?sent.map(x=>
   '<article class="zyro-id-invite-card"><strong>'+escapeHtml(x.peerName)+'</strong>'+
   '<p>'+(x.circleKind==='direct'?'Singola persona':'Gruppo')+' · '+escapeHtml(x.circleName)+' · '+(x.status==='pending'?'In attesa di risposta':x.status==='declined'?'Invito rifiutato':x.status==='accepted'?'Invito accettato':'Richiesta annullata')+'</p>'+
   (x.status==='pending'?'<button type="button" data-profile-cancel="'+escapeHtml(x.id)+'">Annulla invito</button>':'')+
   '</article>').join(''):'<p class="setting-description">Non hai richieste inviate.</p>');
 for(const type of ['accept','decline','block']){
  incoming.querySelectorAll('[data-profile-'+type+']').forEach(btn=>btn.addEventListener('click',()=>action(async()=>{
   const inviteId=btn.dataset['profile'+type[0].toUpperCase()+type.slice(1)];
   const choice=type==='accept'?'accept':'decline';
   if(type==='block'&&!confirm('Bloccare altre richieste di invito da questo utente?'))return;
   if(type==='accept'&&!confirm((current.profileInvites||[]).find(x=>x.id===inviteId)?.joinRequest?'Ammettere questa persona nel gruppo? GPS, microfono e controllo remoto non vengono autorizzati automaticamente.':'Entrare nella cerchia? GPS, microfono e controllo remoto non vengono autorizzati automaticamente.'))return;
   await post('/api/profile-invites/respond',{inviteId,decision:choice,blockSender:type==='block'});
   await refresh();toast(type==='accept'?'Invito accettato. Chat e cerchia aggiornate.':'Invito rifiutato.');
  })));
 }
 outgoing.querySelectorAll('[data-profile-cancel]').forEach(btn=>btn.addEventListener('click',()=>action(async()=>{
  await post('/api/profile-invites/cancel',{inviteId:btn.dataset.profileCancel});
  await refresh();toast('Richiesta annullata.');
 })));
}
async function copyInvite(value,message){
 if(typeof value!=='string'||!value){toast('Genera un nuovo invito e riprova.',true);return;}
 try{await navigator.clipboard.writeText(value);toast(message);return;}catch{}
 const field=document.createElement('textarea'),previous=document.activeElement;
 field.value=value;field.readOnly=true;field.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
 document.body.append(field);field.focus();field.select();field.setSelectionRange(0,value.length);
 let copied=false;try{copied=document.execCommand('copy');}catch{}
 field.remove();previous?.focus?.({preventScroll:true});
 toast(copied?message:'Copia non disponibile. Usa Condividi oppure riprova.',!copied);
}
const renderedProfileAvatars = new WeakMap();
function setAvatar(el,user){
  const image=user.avatar?.startsWith('data:image/jpeg;base64,')?user.avatar:null;
  const label=image?'':initials(user.name);
  const previous=renderedProfileAvatars.get(el);
  if(previous?.id===user.id && previous.image===image && previous.label===label &&
      el.classList.contains('has-photo')===Boolean(image) &&
      (image?Boolean(el.style.backgroundImage)&&el.textContent==='':!el.style.backgroundImage&&el.textContent===label))return;
  if(image){
    if(el.textContent!=='')el.textContent='';
    el.style.backgroundImage=`url("${image}")`;
    el.classList.add('has-photo');
  }else{
    if(el.style.backgroundImage)el.style.backgroundImage='';
    if(el.textContent!==label)el.textContent=label;
    el.classList.remove('has-photo');
  }
  renderedProfileAvatars.set(el,{id:user.id,image,label});
}
function avatarHTML(user){return user.avatar?.startsWith('data:image/jpeg;base64,') ? `<img src="${user.avatar}" alt="" class="avatar-image">` : escapeHtml(initials(user.name));}
function sameZyroRecipientSnapshot(a,b){
  if(!a||a[2]!==b[2]||a[3]!==b[3]||a[0].length!==b[0].length||a[1].length!==b[1].length)return false;
  return a[0].every((row,i)=>row.every((value,j)=>value===b[0][i][j]))&&a[1].every((value,i)=>value===b[1][i]);
}
function renderSOSRecipients(){
  if(!current)return;
  const contacts=uniqueContacts(), selected=new Set(sosPending===null ? (current.me.sosRecipients||[]) : sosPending);
  const node=$('sosRecipientList');
  // Compare primitive fields without serializing potentially large base64 avatars on each live snapshot.
  const sig=[contacts.map(u=>[u.id,u.name,u.avatar||'']),[...selected],current.me.premiumActive,current.pushEnabled];
  if(sameZyroRecipientSnapshot(node._zyroRecipientSnapshot,sig)&&node.children.length)return;
  node._zyroRecipientSnapshot=sig;
  node.innerHTML=contacts.length?contacts.map(u=>`<label class="recipient-line"><input type="checkbox" data-sos-to="${escapeHtml(u.id)}" ${selected.has(u.id)?'checked':''}><span>${avatarHTML(u)} ${escapeHtml(u.name)}</span></label>`).join(''):'<p class="setting-description">Invita prima una persona nella cerchia.</p>';
  $('sosPushNote').textContent=(current.me.premiumActive||current.me.creatorPremium?'Piano unico ZYRO 360 attivo. ':'Piano unico ZYRO 360 non attivo: SOS non inviabile. ')+(current.pushEnabled?'Notifiche SOS configurate e verificate nei test. La ricezione richiede rete, permessi e un dispositivo raggiungibile.':'Notifiche SOS non configurate sul server.');
}
async function imageData(file,maxPx=520,maxBytes=105000){
  if(!file?.type?.startsWith('image/'))throw Error('Seleziona una fotografia.');
  if(file.size>12*1024*1024)throw Error('La foto originale è troppo grande (massimo 12 MB).');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,maxPx/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    for(const q of [.9,.83,.76,.68,.60,.50,.40,.30]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<=maxBytes*1.33)return data;}
    throw Error('Foto ancora troppo grande. Scegline una più piccola.');
  }finally{URL.revokeObjectURL(url);}
}
async function saveAvatar(file){const avatar=await imageData(file,640,105000);await post('/api/profile/avatar',{avatar});await refresh();toast('Foto profilo aggiornata.');}
// Each chat group is a private circle with its own multi-use invitation code.
// Joining does not opt anyone in to location, SOS, or microphone sharing.
function showChatGroupInviteCode(code){
 if(!/^G[A-F0-9]{18}$/.test(code))throw Error('Codice gruppo non valido.');
 $('chatGroupInviteCode').textContent=code;
 $('chatGroupInviteResult').hidden=false;
}
async function makeChatGroupInvite(){
 if(!chatRoom||chatRoom.type!=='circle')throw Error('Apri prima un gruppo chat.');
 const group=current.circles.find(c=>c.id===chatRoom.id);
 if(!group||!['chat','group'].includes(group.kind)||!group.mine)throw Error('Solo chi ha creato la cerchia può invitare.');
 const response=await post('/api/chat/groups/invite',{groupId:group.id});
 showChatGroupInviteCode(response.code);
 toast('Codice gruppo creato: può essere usato da più persone per 24 ore.');
}
let chatCategory='all';
let chatSearch='';
let verifiedChatRooms=null,verifiedChatOwner='',chatDirectorySequence=0;
// Membership authorization comes from the backend summary; client state is a fallback.
async function refreshChatDirectory(){
  const owner=current?.me?.id;
  if(!owner)return;
  const sequence=++chatDirectorySequence;
  const result=await api('/api/chat/summary');
  if(sequence!==chatDirectorySequence||current?.me?.id!==owner)return;
  if(!Array.isArray(result?.rooms))throw Error('Elenco chat non valido.');
  verifiedChatOwner=owner;
  verifiedChatRooms=result.rooms.filter(room=>
    (room?.type==='direct'||room?.type==='circle')&&
    typeof room.id==='string'&&room.id.length>0
  );
  validateChatMemoryDirectory(verifiedChatRooms);
  renderChatRooms();
}
const roomArrow=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
const roomGroupIcon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19v-2.1A4.9 4.9 0 0 1 8.4 12h1.2a4.9 4.9 0 0 1 4.9 4.9V19H3.5Z"/><path d="M16 5a3 3 0 0 1 0 6M18 13c2.1.5 3 1.9 3 4v2h-4"/></svg>`;
const roomChatIcon=`<svg class="zyro-chat-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.4a8.7 8.7 0 0 1-9.2 8.5 9.5 9.5 0 0 1-3.3-.65L3 21l1.8-5.12a8.4 8.4 0 0 1-1.8-4.48A8.8 8.8 0 0 1 12 3a8.7 8.7 0 0 1 9 8.4Z"/><path d="M8 11.8h.01M12 11.8h.01M16 11.8h.01"/></svg>`;
function renderChatRooms(){
  if(!current)return;
  // A direct circle has a 1:1 chat only; group circles and dedicated chat groups share a multi-member room.
  const circles=current.circles||[], contacts=uniqueContacts();
  const confirmed=verifiedChatOwner===current.me.id?(verifiedChatRooms||[]):[];
  // Index once per render rather than scanning the entire directory for each contact.
  const roomKey=(type,id)=>type+':'+id;
  const summariesByKey=new Map(),hiddenRooms=new Set();
  for(const room of confirmed){
    const key=roomKey(room.type,room.id);
    if(!summariesByKey.has(key))summariesByKey.set(key,room);
    if(room.hidden===true)hiddenRooms.add(key);
  }
  const hiddenRoom=(type,id)=>hiddenRooms.has(roomKey(type,id));
  const groups=circles.filter(c=>c.kind!=='direct'&&!hiddenRoom('circle',c.id));
  const directUsers=[...contacts].filter(u=>!hiddenRoom('direct',u.id));
  const knownGroups=new Set(groups.map(c=>c.id)), knownContacts=new Set(contacts.map(u=>u.id));
  // A stale /api/state response must not hide a room authorized by /api/chat/summary.
  for(const room of confirmed){
    if(room.type==='circle'&&!room.hidden&&!knownGroups.has(room.id)){
      groups.push({id:room.id,name:room.title||'Cerchia di gruppo',kind:room.kind||'group',
        members:Array(Math.max(1,Math.min(20,Number(room.memberCount)||1))),
        memberLimit:Number(room.memberLimit)||20});
      knownGroups.add(room.id);
    }else if(room.type==='direct'&&!room.hidden&&!knownContacts.has(room.id)){
      directUsers.push({id:room.id,name:room.title||'Contatto',avatar:null});
      knownContacts.add(room.id);
    }
  }
  const list=$('chatRooms');
  const sig=JSON.stringify([chatCategory,chatSearch,groups.map(c=>[c.id,c.name,c.kind,c.mine,c.members.length]),directUsers.map(u=>[u.id,u.name,u.avatar||'']),confirmed.map(r=>[r.type,r.id,r.hidden,r.preview,r.lastAt,r.unread])]);
  if(list._zyroSig===sig&&list.children.length)return;
  list._zyroSig=sig;
  const normalizedSearch=chatSearch.toLocaleLowerCase('it');
  const matching=(name)=>String(name).toLocaleLowerCase('it').includes(normalizedSearch);
  const rooms=[];
  const showCircle=(group)=>group.kind!=='direct'&&(chatCategory==='all'||chatCategory==='group'||chatCategory==='circle');
  const summaryFor=(type,id)=>summariesByKey.get(roomKey(type,id));
  const roomCard=(type,id,name,icon,fallback)=>{
    const summary=summaryFor(type,id);
    const at=summary?.lastAt?new Date(summary.lastAt):null;
    const timeLabel=at&&!Number.isNaN(at.getTime())?at.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}):'';
    const unread=Math.max(0,Number(summary?.unread)||0);
    const timeMarkup=timeLabel?'<time datetime="'+at.toISOString()+'">'+timeLabel+'</time>':'';
    const unreadMarkup=unread?'<span class="chat-room-dot" role="img" aria-label="'+unread+' messaggi non letti"></span>':'';
    return `<button type="button" class="chat-room" data-typ="${type}" data-id="${escapeHtml(id)}"><span class="chat-room-icon ${type==='circle'?'family-room-icon':'person-room-icon'}">${icon}</span><span class="chat-room-text"><b>${escapeHtml(name)}</b><small data-chat-fallback="${escapeHtml(fallback)}">${escapeHtml(fallback)}</small></span><span class="chat-room-meta">${timeMarkup}${unreadMarkup}<span class="chat-room-chevron">${roomArrow}</span></span></button>`;
  };
  if(chatCategory!=='direct')for(const group of groups.filter(group=>showCircle(group)&&matching(group.name)))rooms.push(roomCard('circle',group.id,group.name,roomGroupIcon,`${group.kind==='chat'?'Chat di gruppo':'Cerchia'} · ${group.members.length} partecipanti`));
  if(chatCategory==='all'||chatCategory==='direct')for(const u of directUsers.filter(u=>matching(u.name)))rooms.push(roomCard('direct',u.id,u.name,avatarHTML(u),'Chat singola · solo voi due'));
  const hasAny = groups.length||directUsers.length;
  $('chatRooms').innerHTML=rooms.length?rooms.join(''):chatSearch?`<div class="chat-empty-view"><span class="chat-empty-symbol">${roomChatIcon}</span><h3>Nessun risultato</h3><p>Prova a cercare un altro nome.</p></div>`:hasAny?`<div class="chat-empty-view"><span class="chat-empty-symbol">${roomChatIcon}</span><h3>Non ci sono chat qui</h3><p>Seleziona un'altra categoria.</p></div>`:`<div class="chat-empty-view"><span class="chat-empty-symbol">${roomChatIcon}</span><h3>Ogni legame inizia da qui</h3><p>Crea una cerchia o invita una persona fidata per iniziare una conversazione.</p><button type="button" class="btn btn-primary" id="chatInviteNow">Vai alle Cerchie <span aria-hidden="true">→</span></button></div>`;
  $('chatRooms').querySelectorAll('.chat-room').forEach(b=>b.addEventListener('click',()=>openChat(b.dataset.typ,b.dataset.id)));
  $('chatInviteNow')?.addEventListener('click',()=>showView('circles'));
}
// ZYRO 360 V15.3: full-screen chat and paginated history without deleting older messages.
let chatHistory={room:'',messages:[],nextBefore:null};
const chatRecentMemory=new Map();
let chatMemoryOwner='',chatRequest=null;
function resetChatMemory(){
  chatRecentMemory.clear();chatMemoryOwner='';
  chatRequest?.controller?.abort();chatRequest=null;
}
function chatMemoryAccount(){
  const owner=current?.me?.id||'';
  if(owner!==chatMemoryOwner){chatRecentMemory.clear();chatMemoryOwner=owner;}
  return owner;
}
function forgetChatMemory(type,id){chatRecentMemory.delete(type+':'+id);}
function validateChatMemoryDirectory(rooms){
  const owner=chatMemoryAccount();if(!owner)return;
  const allowed=new Map(rooms.filter(r=>!r.hidden).map(r=>[r.type+':'+r.id,r]));
  for(const [key,value] of chatRecentMemory){
    const room=allowed.get(key);
    if(!room || (room.lastAt!=null && value.lastAt!==room.lastAt))chatRecentMemory.delete(key);
  }
}
function rememberChatPage(key,response){
  if(!chatMemoryAccount())return;
  // Session-only, short-lived, bounded cache; no browser storage or audio bytes.
  const messages=response.messages;
  if(JSON.stringify(messages).length>600000){chatRecentMemory.delete(key);return;}
  chatRecentMemory.delete(key);
  chatRecentMemory.set(key,{messages:structuredClone(messages),nextBefore:response.nextBefore,lastAt:messages.at(-1)?.at??null,expires:Date.now()+45000});
  while(chatRecentMemory.size>6)chatRecentMemory.delete(chatRecentMemory.keys().next().value);
}
function getRecentChatPage(type,id){
  if(!chatMemoryAccount())return null;
  const key=type+':'+id,entry=chatRecentMemory.get(key);
  if(!entry)return null;
  const authorized=type==='circle'?(current.circles||[]).some(c=>c.id===id):uniqueContacts().some(u=>u.id===id);
  if(!authorized||entry.expires<=Date.now()){chatRecentMemory.delete(key);return null;}
  if(verifiedChatOwner===current.me.id&&verifiedChatRooms?.some(r=>r.type===type&&r.id===id&&r.hidden)){chatRecentMemory.delete(key);return null;}
  return {room:key,messages:structuredClone(entry.messages),nextBefore:entry.nextBefore,cached:true};
}
function showChatLoadFailure(error,room,owner){
  if(chatRoom!==room||current?.me?.id!==owner)return;
  if([401,403,404].includes(error.status)){
    forgetChatMemory(room.type,room.id);
    chatHistory={room:room.type+':'+room.id,messages:[],nextBefore:null};
  }else if(chatHistory.messages.length&&!chatHistory.cached){
    toast('Sincronizzazione messaggi non riuscita. Riprova tra poco.',true);return;
  }
  // Do not continue displaying unverified cached messages after a failed request.
  chatHistory={room:room.type+':'+room.id,messages:[],nextBefore:null};
  const node=$('chatMessages');node.replaceChildren();
  const status=document.createElement('p');status.className='chat-empty';status.textContent=error.message||'Impossibile caricare i messaggi.';
  const retry=document.createElement('button');retry.type='button';retry.className='chat-older';retry.textContent='Riprova';
  retry.addEventListener('click',()=>{if(chatRoom===room){node.innerHTML='<p class="chat-empty">Caricamento messaggi…</p>';void loadChat().catch(()=>{});}});
  node.append(status,retry);
}
async function requestChatPage(route,request){
  for(let attempt=0;attempt<2;attempt++){
    if(request.cancelled||chatRequest!==request)throw Error('Richiesta annullata.');
    const controller=new AbortController();request.controller=controller;
    const timeout=setTimeout(()=>controller.abort(),6500);
    try{
      const data=await api(route,{signal:controller.signal,cache:'no-store'});
      if(!Array.isArray(data.messages)||!(data.nextBefore===null||Number.isInteger(data.nextBefore)))throw Error('Risposta messaggi non valida.');
      return data;
    }catch(error){
      if(request.cancelled||chatRequest!==request||[401,403,404,400].includes(error.status)||attempt===1)throw error;
      await new Promise(resolve=>setTimeout(resolve,350));
    }finally{clearTimeout(timeout);}
  }
}
function closeChat(){
  cancelZyroScreenMotion($('chatConversation'));
  window.ZyroVoice2119?.cancel();
  window.ZyroMediaComposer?.reset();
  if(chatRequest){chatRequest.cancelled=true;chatRequest.controller?.abort();chatRequest=null;}
  chatRoom=null;
  chatHistory={room:'',messages:[],nextBefore:null};
  $('chatMessages').replaceChildren();$('chatMessages')._zyroChatNodes=null;$('chatMessages')._zyroChatRenderedRoom=null;
  $('chatConversation').classList.add('hidden');
  $('chatGroupInviteButton')?.classList.add('hidden');
  if($('chatGroupInviteResult'))$('chatGroupInviteResult').hidden=true;
  $('chatsView').classList.remove('is-conversation');
  document.body.classList.remove('zyro-chat-full');
}
function openChat(type,id){
  closeChat();
  chatRoom={type,id};
  chatHistory={room:`${type}:${id}`,messages:[],nextBefore:null};
  showView('chats');
  $('chatsView').classList.add('is-conversation');
  $('chatConversation').classList.remove('hidden');
  document.body.classList.add('zyro-chat-full');
  const circle=current.circles.find(c=>c.id===id),user=uniqueContacts().find(u=>u.id===id);
  const fallbackTitle=verifiedChatOwner===current.me.id?verifiedChatRooms?.find(room=>room.type===type&&room.id===id)?.title:'';
  $('chatTitle').textContent=type==='circle' ? circle?.name||fallbackTitle||'Gruppo':user?.name||fallbackTitle||'Amico';
  $('chatSubtitle').textContent=type==='circle'?'Chat di gruppo · accesso riservato':'Chat riservata ai partecipanti';
  // The current group-circle codes are managed exclusively from Cerchie. Keep legacy G-code invitations for existing chat-only groups.
  $('chatGroupInviteButton')?.classList.toggle('hidden',!(type==='circle'&&circle?.kind==='chat'&&circle?.mine));
  const cached=getRecentChatPage(type,id);
  $('chatMessages').innerHTML='<p class="chat-empty">Caricamento messaggi…</p>';
  if(cached){
   chatHistory=cached;
   const room=chatRoom,owner=current.me.id;
   afterZyroPaint(()=>renderChatHistory({stickToBottom:true}),()=>chatRoom===room&&current?.me?.id===owner&&chatHistory===cached&&cached.cached&&!document.hidden);
  }
  void loadChat().catch(()=>{});
}
const journeyChatBusy2113=new Set();
function journeyChatCard2113(m){
 const i=m.journeyInvite;if(!i)return '';
 const live=(current?.journeys||[]).find(j=>j.id===i.id&&j.userId===i.ownerId);const phase=live?.status||i.phase;
 const mine=m.from===current?.me?.id,pending=i.status==='pending',accepted=i.status==='accepted';
 const status=pending?(mine?'In attesa di risposta':'Risposta richiesta'):accepted?'Accompagnamento accettato':i.status==='declined'?'Richiesta rifiutata':i.status==='arrived'?'Arrivo confermato':i.status==='cancelled'?'Percorso terminato':'Richiesta non più disponibile';
 const btn=(label,choice,cls)=>'<button type="button" class="zp-invite-btn '+cls+'" data-journey-chat-id="'+escapeHtml(m.id)+'" data-journey-chat-choice="'+choice+'"'+(journeyChatBusy2113.has(i.id)?' disabled aria-busy="true"':'')+'>'+label+'</button>';
 return '<section class="zp-invite zp-invite-2110" data-state="'+(pending?'pending':accepted?'accepted':'unavailable')+'"><div class="zp-invite-head"><span class="zp-invite-symbol" aria-hidden="true">↗</span><strong>Accompagnami</strong></div><span class="zp-invite-state" role="status">'+status+'</span>'+(pending&&!mine?'<p>Accetta la richiesta. Il viaggio inizierà quando il mittente premerà Avvia accompagnami.</p><div class="zp-invite-actions">'+btn('Accompagna','yes','yes')+btn('Non accompagnare','no','no')+'</div>':accepted&&!mine?(phase==='requested'?'<p>In attesa della partenza del mittente.</p>':'<p>Puoi vedere il percorso nella modalità Accompagnami.</p>')+btn('Smetti di seguire','no','revoke'):'')+'</section>';
}
// Preserve unchanged message DOM (including decoded photos and audio players).
// Update changed messages and remove revoked/deleted messages immediately.
function reconcileZyroChatNodes(node,room,items){
 const sameRoom=node._zyroChatRenderedRoom===room;
 const previous=sameRoom?node._zyroChatNodes||new Map():new Map();
 if(!sameRoom)node.replaceChildren();
 const next=new Map(),keep=new Set();
 for(const item of items){
  let entry=previous.get(item.key);
  if(!entry||entry.html!==item.html||entry.node.parentNode!==node){
   const template=document.createElement('template');template.innerHTML=item.html;
   const el=template.content.firstElementChild;
   if(!el)continue;
   if(item.key==='older')el.addEventListener('click',()=>loadChat(true).catch(e=>toast(e.message,true)));
   entry={html:item.html,node:el};
  }
  next.set(item.key,entry);keep.add(entry.node);
 }
 let changed=false;
 for(const el of Array.from(node.children)){if(!keep.has(el)){el.remove();changed=true;}}
 let cursor=node.firstElementChild;
 for(const entry of next.values()){
  if(entry.node===cursor){cursor=cursor.nextElementSibling;continue;}
  node.insertBefore(entry.node,cursor);changed=true;
 }
 node._zyroChatRenderedRoom=room;node._zyroChatNodes=next;
 return changed;
}
function renderChatHistory({stickToBottom=false,preserveTop=false}={}){
 const node=$('chatMessages');
  const bubbles=chatHistory.messages.map(m=>({key:String(m.id),html:`<article class="chat-bubble ${m.from===current.me.id?'mine':''}"><small>${escapeHtml(m.name)} · ${new Date(m.at).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small>${m.text?`<p>${escapeHtml(m.text)}</p>`:''}${m.image?`<img loading="lazy" decoding="async" src="${m.image}" alt="Foto nella conversazione">`:''}${m.media?window.ZyroMediaComposer?.bubble(m)||'':''}${m.voice?voiceBubble2119(m):''}${m.placeInvite&&window.ZyroPlaces?window.ZyroPlaces.inviteHtml(m):''}${journeyChatCard2113(m)}${checkinChatCard2125(m)}${recoveryChatCard2175(m)}</article>`}));
 const items=[];
 if(chatHistory.nextBefore!==null)items.push({key:'older',html:'<button type="button" id="chatOlder" class="chat-older">↑ Carica messaggi precedenti</button>'});
 if(bubbles.length)for(const item of bubbles)items.push({key:'message:'+item.key,html:item.html});
 else items.push({key:'empty',html:'<p class="chat-empty">Nessun messaggio. Inizia tu la conversazione!</p>'});
 const oldTop=node.scrollTop,oldHeight=preserveTop?node.scrollHeight:0;
 const changed=reconcileZyroChatNodes(node,current.me.id+':'+chatHistory.room,items);
 if(!changed)return;
 if(stickToBottom)node.scrollTop=node.scrollHeight;
 else if(preserveTop)node.scrollTop=oldTop+node.scrollHeight-oldHeight;
 else node.scrollTop=oldTop;
}
async function loadChat(older=false){
  const r=chatRoom,owner=current?.me?.id;if(!r||!owner)return;
  const roomKey=r.type+':'+r.id;
  if(older&&(chatHistory.room!==roomKey||chatHistory.nextBefore===null||chatHistory.cached))return;
  // Coalesce overlapping refreshes, but run a fresh request after the current
  // one if a new message arrives while it is in flight.
  if(chatRequest?.room===r&&chatRequest.owner===owner){
    const pending=chatRequest;
    if(older===pending.older){
      if(!older)pending.refreshAgain=true;
      return pending.promise;
    }
    await pending.promise.catch(()=>{});
    if(chatRoom!==r||current?.me?.id!==owner)return;
    return loadChat(older);
  }
  const before=older?'?before='+chatHistory.nextBefore:'';
  const node=$('chatMessages');
  const wasNearBottom=!older&&(node.scrollHeight-node.scrollTop-node.clientHeight<105||chatHistory.messages.length===0);
  const request={room:r,owner,older,controller:null,cancelled:false,refreshAgain:false,promise:null};
  chatRequest=request;
  request.promise=(async()=>{
    try{
      const response=await requestChatPage('/api/chat/'+encodeURIComponent(r.type)+'/'+encodeURIComponent(r.id)+before,request);
      if(chatRoom!==r||current?.me?.id!==owner||chatHistory.room!==roomKey||request.cancelled)return;
      // The first verified page replaces cached history, including any messages
      // cleared by the same account on another device.
      const wasCached=chatHistory.cached;
      const byId=new Map((wasCached?[]:chatHistory.messages).map(m=>[m.id,m]));
      for(const m of response.messages)byId.set(m.id,m);
      chatHistory.messages=[...byId.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
      chatHistory.cached=false;
      if(older||wasCached||chatHistory.messages.length===response.messages.length)chatHistory.nextBefore=response.nextBefore;
      if(!older)rememberChatPage(roomKey,response);
      renderChatHistory({stickToBottom:wasNearBottom&&!older,preserveTop:older});
      if(!older)window.dispatchEvent(new Event('zyro:chat-read'));
    }catch(error){
      if(!request.cancelled&&chatRoom===r&&current?.me?.id===owner)showChatLoadFailure(error,r,owner);
      throw error;
    }finally{
      if(chatRequest===request){
        chatRequest=null;
        if(request.refreshAgain&&!request.cancelled&&chatRoom===r&&current?.me?.id===owner)void loadChat().catch(()=>{});
      }
    }
  })();
  return request.promise;
}
async function sendChat(text,image,quick=false){
 if(!chatRoom)return;const room=chatRoom,who=current?.me?.id;
 const result=await post(`/api/chat/${encodeURIComponent(room.type)}/${encodeURIComponent(room.id)}`,{text,image,quick});
 if(who!==current?.me?.id)return;
 if(result.message?.quick&&chatRoom===room)window.ZyroVoice2119?.animate({...result.message,messageId:result.message.id,chatType:room.type,target:room.id});
 if(chatRoom!==room)return;
 if(!quick){chatPhotoData=null;$('chatPendingPhoto').textContent='';$('chatPhoto').value='';$('chatText').value='';$('chatText').dispatchEvent(new Event('input'));}
 await loadChat();
}
function voiceBubble2119(m){
 if(!chatRoom||typeof m.id!=='string')return '';
 const src='/api/chat/'+encodeURIComponent(chatRoom.type)+'/'+encodeURIComponent(chatRoom.id)+'/voice/'+encodeURIComponent(m.id);
 const bars=Array.from({length:32},(_,i)=>'<i style="--amp:'+ (0.25+((i*17+7)%31)/42).toFixed(2)+';--i:'+i+'"></i>').join('');
 return '<div class="zv2119-bubble zv2121-player zv2122-player"><button type="button" class="zv2121-play" aria-label="Riproduci vocale"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l12-7z" fill="currentColor"/></svg></button><div class="zv2121-track"><div class="zv2122-wave"><div class="zv2122-bars" aria-hidden="true">'+bars+'</div><input class="zv2121-seek" type="range" min="0" max="1000" value="0" aria-label="Posizione riproduzione" disabled></div><div class="zv2121-time"><span>0:00</span><span>—</span></div></div><audio preload="metadata" src="'+escapeHtml(src)+'"></audio></div>';
}

function renderSettings(){if(!current)return;const profileName=$('profileName');const nameRole=current.me.isOwner===true||current.me.creatorPremium===true?'owner':current.me.isAdmin===true?'delegate':'';const nameIcon=profileName.firstElementChild;if(profileName.textContent!==current.me.name||profileName.childElementCount!==(nameRole?1:0)||(nameRole&&!nameIcon?.classList.contains('zyro-name-role-'+nameRole))){profileName.textContent=current.me.name;if(nameRole){const symbol=document.createElement('span');symbol.className='zyro-name-role2048 zyro-name-role-'+nameRole;symbol.setAttribute('role','img');symbol.setAttribute('aria-label',nameRole==='owner'?'Creatore Zyro 360':'Admin · Staff Zyro 360');symbol.title=nameRole==='owner'?'Creatore Zyro 360':'Staff Zyro 360';symbol.innerHTML=zyroAdminIcon1120(nameRole==='owner'?'crown':'shield');profileName.append(symbol);}}setZyroTextIfChanged($('profileEmail'),current.me.email);const accessLabel=$('profileAccessLabel'),accessText=current.me.isOwner||current.me.creatorPremium?'CREATORE · ADMIN':current.me.isAdmin?'ADMIN':'Account personale',accessRole=current.me.isAdmin===true?(current.me.isOwner===true?'owner':'delegate'):'user';if(accessLabel.textContent!==accessText||accessLabel.dataset.role!==accessRole||accessLabel.childElementCount!==(current.me.isAdmin===true?1:0)){accessLabel.textContent=accessText;if(current.me.isAdmin===true){accessLabel.insertAdjacentHTML('afterbegin',zyroAdminIcon1120(current.me.isOwner===true?'crown':'shield'));}}accessLabel.classList.toggle('zyro-role-chip',current.me.isAdmin===true);if(accessLabel.dataset.role!==accessRole)accessLabel.dataset.role=accessRole;$('profileAccessLabel').closest('.profile-identity-card')?.classList.toggle('zyro-admin-identity1120',current.me.isAdmin===true);setAvatar($('profileAvatar'),current.me);if($('avatarRemove').disabled!==!current.me.avatar)$('avatarRemove').disabled=!current.me.avatar;$('avatarRemove').classList.toggle('is-disabled',!current.me.avatar);if($('pushButton').disabled!==!current.pushEnabled)$('pushButton').disabled=!current.pushEnabled;setZyroTextIfChanged($('pushButton'),current.pushEnabled?'Attiva notifiche SOS':'Notifiche push non configurate');const status=$('profileStorageStatus');if(status){setZyroTextIfChanged(status,current.persistentStorage?'✓ Profilo salvato.':'Salvataggio del profilo non disponibile: i dati potrebbero non essere conservati. Riprova più tardi.');const borderColor=current.persistentStorage?'rgb(134, 203, 184)':'rgb(233, 179, 164)';if(status.style.borderColor!==borderColor)status.style.borderColor=borderColor;}renderPushTestContacts();renderGoogleProfile2096();}
function renderPushTestContacts(){
  const select=$('pushTestRecipient'), button=$('pushTestButton');
  if(!select||!button)return;
  const previous=select.value, contacts=uniqueContacts();
  const signature=contacts.map(x=>x.id+'|'+x.name).join(';');
  if(select.dataset.signature!==signature){
    select.dataset.signature=signature;
    select.replaceChildren();
    if(!contacts.length){const option=document.createElement('option');option.value='';option.textContent='Nessun contatto nella cerchia';select.append(option);}
    else for(const u of contacts){const option=document.createElement('option');option.value=u.id;option.textContent=u.name;select.append(option);}
    if(contacts.some(c=>c.id===previous))select.value=previous;
  }
  const disabled=!contacts.length||!current?.pushEnabled;
  if(select.disabled!==disabled)select.disabled=disabled;
  if(button.disabled!==disabled)button.disabled=disabled;
}
async function sendPushTest(){
  const recipientId=$('pushTestRecipient').value;
  if(!recipientId)throw Error('Scegli prima un contatto nella tua cerchia.');
  const button=$('pushTestButton');button.disabled=true;
  try{
    const result=await post('/api/push/test',{recipientId});
    $('pushTestStatus').textContent=result.notice||'Invio di prova completato.';
    toast(result.notice||'Test inviato.',result.accepted===0);
  }finally{button.disabled=false;}
}
// One short, interruptible visual transition; never delay screen actions or map updates.
let sectionAnimation=null;
function cancelZyroScreenMotion(node){
  if(!sectionAnimation||node&&sectionAnimation.node!==node)return;
  sectionAnimation.animation.cancel();
  sectionAnimation=null;
}
function animateZyroScreen(node,direction=0){
  cancelZyroScreenMotion();
  if(!node?.animate||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  // Reveal the view immediately instead of compositing the whole scrolling surface.
  const heading=node.querySelector(':scope > .aurora-heading, :scope > .profile-heading, :scope > .zyro-drawer-top');
  if(!heading?.animate)return;
  const frames=[{transform:'translate3d('+(direction*3)+'px,2px,0)'},{transform:'translate3d(0,0,0)'}];
  try{
    const animation=heading.animate(frames,{duration:100,easing:'cubic-bezier(.2,.8,.2,1)'});
    sectionAnimation={node,animation};
    animation.onfinish=()=>{if(sectionAnimation?.animation===animation)sectionAnimation=null;};
  }catch{/* Navigation remains immediate if animation is unavailable. */}
}
// Let the browser paint the newly selected screen before nonessential work.
let zyroNavGeneration=0;
function afterZyroPaint(work,valid=()=>true){
 requestAnimationFrame(()=>{if(valid())requestAnimationFrame(()=>{if(valid())work();});});
}
function showView(view){
  const order=['home','circles','modes','chats','settings'];
  if(!order.includes(view))return;
  const previousView=activeView;
  const changed=previousView!==view;
  const generation=++zyroNavGeneration,owner=current?.me?.id;
  const stillHere=()=>generation===zyroNavGeneration&&activeView===view&&current?.me?.id===owner&&!document.hidden;
  const warmHome=view==='home'&&!!stableMap&&stableMapState==='ready';
  if(view!=='settings')closeProfileSettings();
  if(view!=='chats'&&chatRoom)closeChat();
  activeView=view;
  document.body.classList.toggle('zyro-home-no-brand',view==='home');
  for(const id of order){
    const panel=$(`${id}View`),hide=id!==view;
    if(panel.classList.contains('hidden')!==hide)panel.classList.toggle('hidden',hide);
  }
  // Retain the fixed map layout while another tab is open. Keep the hidden
  // class for all existing view guards; inert also removes focus and input.
  const homePanel=$('homeView');
  const retainHome=view!=='home'&&!!current&&!!stableMap&&stableMapState==='ready';
  if(retainHome&&homePanel.getAttribute('aria-hidden')!=='true'){
    homePanel.style.setProperty('display','block','important');
    homePanel.style.setProperty('visibility','hidden','important');
    homePanel.style.setProperty('opacity','0','important');
    homePanel.style.setProperty('pointer-events','none','important');
    homePanel.setAttribute('inert','');
    homePanel.setAttribute('aria-hidden','true');
  }else if(!retainHome&&homePanel.getAttribute('aria-hidden')==='true'){
    for(const prop of ['display','visibility','opacity','pointer-events'])homePanel.style.removeProperty(prop);
    homePanel.removeAttribute('inert');
    homePanel.removeAttribute('aria-hidden');
  }
  document.querySelectorAll('.bottom-nav .nav-item').forEach(button=>{const on=button.dataset.view===view;if(button.classList.contains('active')!==on)button.classList.toggle('active',on);});
  if(changed)window.scrollTo({top:0,left:0,behavior:'instant'});
  if(changed){
    cancelZyroScreenMotion();
    // A live map and fixed conversation must not be moved or rescaled.
    // Reveal the selected view at once; no heading animation on navigation.
  }
  if(changed&&current)afterZyroPaint(()=>flushZyroVisibleLists(view),stillHere);
  if(view==='settings'&&current?.me?.isAdmin&&!adminLoaded)afterZyroPaint(()=>{if(current?.me?.isAdmin&&!adminLoaded)void action(adminLoad);},stillHere);
  if(view==='chats'&&!chatRoom&&current){
    // Always rebuild from accepted circle memberships. Android can resume with a
    // previous search, category or cached DOM that hides otherwise valid chats.
    if(changed){
      chatCategory='all';
      chatSearch='';
      if($('chatSearch'))$('chatSearch').value='';
      document.querySelectorAll('[data-chat-filter]').forEach(t=>{
        const on=t.dataset.chatFilter==='all';
        t.classList.toggle('active',on);
        t.setAttribute('aria-pressed',String(on));
      });
    }
    const roomList=$('chatRooms');
    // Keep an unchanged list on ordinary navigation; an explicit second tap
    // still forces the existing cached-DOM repair and server revalidation.
    if(!changed&&roomList)roomList._zyroSig='';
    afterZyroPaint(()=>{if(!chatRoom)renderChatRooms();},stillHere);
    // Also recheck server membership when the tab is tapped again, not only
    // after switching tabs. This repairs stale WebView/WS state without logout.
    afterZyroPaint(()=>{
      if(chatRoom)return;
      void refresh().catch(error=>console.warn('Impossibile aggiornare le chat:',error.message)).finally(()=>{
        if(stillHere()&&!chatRoom){
          renderChatRooms();
          void refreshChatDirectory().catch(error=>console.warn('Elenco chat temporaneamente non disponibile:',error.message));
          window.ZyroChatRefreshBadges?.();
        }
      });
    },stillHere);
  }

  // A warm Home is revealed immediately; update live markers in the existing
  // renderer without a second resize or a second animation-frame delay.
  if(view==='home'&&(changed||!stableMap)){
    if(warmHome)renderMap();
    else requestAnimationFrame(()=>{if(activeView==='home')renderMap();});
  }
}
// Native Android V21 runs GPS and sensors independently of the paused WebView.
// The owner always activates it via an explicit first-party on-screen action.

const zyroBridgePending=new Map();
let zyroBridgeRequestNumber=0;
function hasZyroNativeBridge(){
 return typeof window.ZyroNative?.postMessage==='function';
}
function isZyroNativeAvailable(){
 return hasZyroNativeBridge()||window.ZyroAndroidSafetySupported===true;
}
// The native Mapbox renderer may start before the hidden controller's zoom
// command arrives. During startup explicitly request street zoom until native
// camera acknowledgement. Do not alter the GPS samples or route payload.
function prepareHomeNativeCamera(action,payload){
 if(action==='mapbox2049-hide'){homeNativeCameraBoot=null;return null;}
 if(action!=='mapbox2049-state')return null;
 const me=current?.me;
 if(!me||!payload.visible||document.hidden||activeView!=='home'||!me.sharing||
    geoPermissionBlocked||window.ZyroAndroidLocationEnabled===false){homeNativeCameraBoot=null;return null;}
 const m=stableMap;
 if(payload.route?.length||m?.nav?.target||m?.planner?.guiding||m?.planner?.choosing||m?.planner?.route||m?.route||
    !$('journeyMapOverlay')?.classList.contains('hidden')){
   homeNativeCameraBoot={owner:me.id,done:true,source:'route'};return null;
 }
 const live=mapValidPoint(lastCoords)&&Number.isFinite(lastCoords.accuracy)&&lastCoords.accuracy<=110;
 const age=Date.now()-Number(homeGpsHint?.at);
 const cached=homeGpsHint?.owner===me.id&&mapValidPoint(homeGpsHint)&&Number.isFinite(age)&&age>=0&&age<=HOME_GPS_CAMERA_AGE;
 const point=live?lastCoords:cached?homeGpsHint:null;
 if(!point)return null;
 const source=live?'live':'hint';
 let boot=homeNativeCameraBoot;
 if(!boot||boot.owner!==me.id){
   boot=homeNativeCameraBoot={owner:me.id,source,done:false,attempts:0,gesture:null};
 }else if(boot.source==='hint'&&source==='live'&&!boot.manual){
   boot=homeNativeCameraBoot={owner:me.id,source,done:false,attempts:0,gesture:boot.gesture};
 }
 if(boot.done||boot.manual||boot.attempts>=24)return {boot,payload};
 const target={lat:Number(point.lat),lon:Number(point.lon)};
 boot.attempts++;
 const camera={...target,zoom:16,bearing:0,pitch:0};
 return {boot,target,payload:{...payload,center:target,zoom:16,gpsFollow:false,camera}};
}
function confirmHomeNativeCamera(context,response){
 if(!context||context.boot!==homeNativeCameraBoot)return;
 const {boot,target}=context;
 const gesture=Number(response?.gesture);
 if(Number.isFinite(gesture)){
   if(boot.gesture!==null&&boot.gesture!==undefined&&gesture!==boot.gesture){boot.manual=true;boot.done=true;return;}
   boot.gesture=gesture;
 }
 const c=response?.camera;
 if(target&&response?.ready===true&&mapValidPoint(c)&&Number(c.zoom)>=14.5&&
    Math.hypot(Number(c.lat)-target.lat,Number(c.lon)-target.lon)<.003)boot.done=true;
}
window.addEventListener('zyro:android-resume',()=>{homeNativeCameraBoot=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden)homeNativeCameraBoot=null;});
function zyroNativeRequest(action,payload={}){
 if(!hasZyroNativeBridge())return Promise.reject(Error('Non risulta un collegamento Android: apri l’APK, non il sito.'));
 if(!window.ZyroNative.__zyroBound){
   window.ZyroNative.onmessage=event=>{
     let msg;try{msg=JSON.parse(event.data);}catch{return;}
     const entry=zyroBridgePending.get(msg?.requestId);if(!entry)return;
     clearTimeout(entry.timeout);zyroBridgePending.delete(msg.requestId);
     msg.ok?entry.resolve(msg):entry.reject(Error(msg.result||'Comando Android non riuscito.'));
   };
   window.ZyroNative.__zyroBound=true;
 }
 const cameraBoot=prepareHomeNativeCamera(action,payload);
 if(cameraBoot)payload=cameraBoot.payload;
 return new Promise((resolve,reject)=>{
   const requestId='zyro'+(++zyroBridgeRequestNumber);
   const timeout=setTimeout(()=>{zyroBridgePending.delete(requestId);reject(Error('Android non risponde al controllo nativo.'));},7000);
   zyroBridgePending.set(requestId,{resolve:response=>{confirmHomeNativeCamera(cameraBoot,response);resolve(response);},reject,timeout});
   try{window.ZyroNative.postMessage(JSON.stringify({requestId,action,payload}));}
   catch(err){clearTimeout(timeout);zyroBridgePending.delete(requestId);reject(err);}
 });
}
function nativeSyncError(code){
 if(code==='zyro-needs-location')return 'Consenti la posizione Android e riprova.';
 if(code==='zyro-needs-login')return 'Accedi dall’app Android, non dal browser.';
 if(code==='zyro-denied')return 'Il sistema non autorizza il monitoraggio.';
 if(code==='zyro-invalid-recipients')return 'Contatti selezionati non validi.';
 return 'Servizio Android non avviato: controlla autorizzazioni e batteria.';
}
async function nativeBackgroundSync(options={}){
 if(!isZyroNativeAvailable())return false;
 const sharing=options.sharing===undefined?Boolean(current?.me?.sharing||current?.me?.sos):!!options.sharing;
 const pick=options.pick===undefined?!!(pickArmed&&!theftTriggered):!!options.pick;
 const recipients=$('pickNotify')?.checked?[...pickSelected]:[];
 const selectedSensitivity=$('pickSensitivity')?.value;
 const sensitivity=['normal','high','ultra'].includes(selectedSensitivity)?selectedSensitivity:'normal';
 const payload={sharing,pick,recipients,sensitivity};
 let result;
 if(hasZyroNativeBridge()){
   const response=await zyroNativeRequest('sync',payload);
   result=response.result;
   window.ZyroAndroidSafetySupported=true;
   window.ZyroAndroidSafetyBuild=Math.max(24,Number(window.ZyroAndroidSafetyBuild||0));
 }else result=window.prompt('ZYRO360_BG_SYNC',JSON.stringify(payload));
 if(result==='zyro-native')return true;
 throw Error(nativeSyncError(result));
}

let ultraSharingPending=false;
async function setGpsSharingUltra(enabled){
 if(ultraSharingPending)throw Error('Aggiornamento GPS in corso.');
 ultraSharingPending=true;
 const toggle=$('shareToggle');if(toggle)toggle.disabled=true;
 try{
   // Server authorization must succeed before starting background sharing.
   await post('/api/sharing',{enabled});
   if(enabled)sentAt=0;
   // A successful HTTP sharing preference is not proof of a running Android service.
   try{
     if(isZyroNativeAvailable()){
       await nativeBackgroundSync({sharing:enabled||!!current?.me?.sos});
       if(enabled&&hasZyroNativeBridge())await verifyGpsNativeStarted2198();
     }
   }finally{await refresh();}
 }finally{
   ultraSharingPending=false;if(toggle)toggle.disabled=false;
   if(enabled)queueGpsBackgroundRecovery2181();
 }
}

function zyroNativeAge(ms){
 if(!Number.isFinite(ms) || ms<=0)return 'mai verificato';
 const seconds=Math.max(0,Math.round((Date.now()-ms)/1000));
 if(seconds<60)return seconds+' s fa';
 if(seconds<3600)return Math.round(seconds/60)+' min fa';
 return Math.round(seconds/3600)+' h fa';
}

function nativeDiagnosticText(state){
 if(!isZyroNativeAvailable())
   return '⚠ Collegamento Android assente. Potresti aver aperto il sito o un collegamento del browser. Controlla in Impostazioni Android → App → Zyro 360 la versione 1.0.0-rc3, poi apri l’app dalla sua icona.';
 if(!state || !['v23-android','v24-android','v25-android'].includes(state.build))
   return '⚠ Collegamento non ancora verificato. Premi «Verifica servizio Android»: controlliamo la risposta diretta del telefono.';
 if(!state.running)
   return '○ Servizio Android non attivo. Attiva GPS LIVE oppure Pick Pocket, poi verifica di nuovo.';
 const parts=['● Servizio Android in esecuzione · notifica persistente richiesta'];
 if(state.sharing){
   parts.push('GPS: ultimo rilevamento '+zyroNativeAge(state.lastLocationAt));
   const fresh=Date.now()-Number(state.lastServerAcceptedAt||0)<120000;
   parts.push((fresh?'✓':'⚠')+' GPS accettato dal server: '+zyroNativeAge(state.lastServerAcceptedAt));
 }else parts.push('GPS LIVE: non condiviso');
 if(state.pick){
   const recent=Date.now()-Number(state.lastSensorAt||0)<90000;
   parts.push((state.sensorReady&&state.sensorSamplingActive&&recent?'✓':'⚠')+
     ' Sensori Android: '+(state.sensorReady?'registrati':'non disponibili')+
     ' · campione '+zyroNativeAge(state.lastSensorAt));
 }else parts.push('Pick Pocket: sensori non armati');
 if(state.batteryUnrestricted===false)
   parts.push('⚠ Risparmio energetico: il sistema potrebbe interrompere il monitoraggio.');
 if(state.problem)parts.push('⚠ '+String(state.problem).slice(0,150));
 parts.push('Non garantito dopo arresto forzato, revoca permessi o spegnimento.');
 return parts.join('\n');
}
function renderNativeDiagnostic(){
 const panel=$('zyroNativeMonitor');if(!panel)return;
 panel.hidden=!current;
 if(!current)return;
 setZyroTextIfChanged($('zyroNativeMonitorText'),nativeDiagnosticText(window.ZyroNativeSafety));
 // A disabled button hides diagnostics. Keep it clickable even if the APK is outdated.
 $('zyroNativeCheck').disabled=false;
 $('zyroNativeBattery').disabled=!isZyroNativeAvailable();
}
let gpsNativeStatusOwner2199='',gpsNativeStatusReadAt2199=0;
async function readNativeSafetyStatus(){
 const statusOwner2199=current?.me?.id||'';
 let status;
 if(hasZyroNativeBridge()){
   const response=await zyroNativeRequest('status');
   status=response.status;
   if(!['v24-android','v25-android'].includes(status?.build))throw Error('APK Android non aggiornata alla V24.');
   window.ZyroAndroidSafetySupported=true;
   window.ZyroAndroidSafetyBuild=Math.max(24,Number(window.ZyroAndroidSafetyBuild||0));
 }else if(window.ZyroAndroidSafetyBuild===23){
   const answer=window.prompt('ZYRO360_BG_STATUS','');
   try{status=JSON.parse(answer||'null');}
   catch{throw Error('Android V23 non ha risposto correttamente.');}
   if(status?.build!=='v23-android')throw Error('Servizio Android V23 non raggiungibile.');
 }else{
   const error='Servizio nativo non rilevato. Controlla in Impostazioni Android → App → Zyro 360 che sia installata la V24 (1.0.0-rc3); apri la sua icona e non un collegamento del browser.';
   $('zyroNativeMonitorText').textContent='⚠ '+error;
   throw Error(error);
 }
 if(statusOwner2199!==current?.me?.id)throw Error('Sessione cambiata durante la verifica GPS.');
 window.ZyroNativeSafety=status;
 gpsNativeStatusOwner2199=statusOwner2199;gpsNativeStatusReadAt2199=Date.now();
 renderNativeDiagnostic();renderPickControls();
 return status;
}
// Restore the native service after an APK upgrade or process loss, only from
// the visible app and only after explicit confirmation by the account owner.
// Server sharing alone is never sufficient to silently restart a stopped phone.
let gpsRecoveryTimer2181=null,gpsRecoveryBusy2181=false,gpsRecoveryAsked2181='';
let gpsNativeStarted2198=0,gpsNativeCheck2198=0;
async function verifyGpsNativeStarted2198(){
 const id=current?.me?.id;
 for(let attempt=0;attempt<3;attempt++){
  await new Promise(resolve=>setTimeout(resolve,700));
  if(!id||current?.me?.id!==id||document.hidden)throw Error('Riapri Zyro per verificare il servizio GPS Android.');
  const status=await readNativeSafetyStatus();
  if(status?.running===true&&status.sharing===true){
   gpsNativeStarted2198=Date.now();gpsRecoveryAsked2181='';return status;
  }
 }
 throw Error('GPS Android non avviato: controlla posizione e autorizzazioni. Non lasciare ancora l’app.');
}
function gpsNativeHealthy2198(status,now=Date.now()){
 if(status?.running!==true||status.sharing!==true)return false;
 const accepted=Number(status.lastServerAcceptedAt||0);
 return (accepted>0&&now-accepted<45000)||(gpsNativeStarted2198>0&&now-gpsNativeStarted2198<45000);
}
// The opted-in Android service owns publication while running. The WebView
// still renders local GPS, but only publishes as a foreground fallback.
function gpsNativeOwnsDelivery2199(now=Date.now()){
 if(!hasZyroNativeBridge())return false;
 if(ultraSharingPending)return true;
 const state=window.ZyroNativeSafety;
 return !!current?.me?.id&&gpsNativeStatusOwner2199===current.me.id&&
   now-gpsNativeStatusReadAt2199<35000&&state?.running===true&&state.sharing===true&&
   // A running native service is not proof of delivery. Preserve native priority
   // while healthy (or during startup), but permit the visible WebView fallback
   // when server acknowledgements have stalled. Background remains native-owned.
   (document.hidden||gpsNativeHealthy2198(state,now));
}
function queueGpsBackgroundRecovery2181(){
 clearTimeout(gpsRecoveryTimer2181);
 if(current?.me?.sharing!==true){gpsRecoveryAsked2181='';gpsNativeStarted2198=0;return;}
 if(document.hidden||!hasZyroNativeBridge())return;
 gpsRecoveryTimer2181=setTimeout(()=>void checkGpsBackgroundRecovery2181(),1800);
}
async function checkGpsBackgroundRecovery2181(){
 if(gpsRecoveryBusy2181||document.hidden||!hasZyroNativeBridge()||current?.me?.sharing!==true||ultraSharingPending)return;
 const owner=current.me.id;
 const valid=()=>!document.hidden&&current?.me?.id===owner&&current.me.sharing===true&&!ultraSharingPending;
 gpsRecoveryBusy2181=true;
 try{
  const status=await readNativeSafetyStatus();
  if(!valid())return;
  if(gpsNativeHealthy2198(status)){gpsRecoveryAsked2181='';return;}
  if(gpsRecoveryAsked2181===owner)return;
  // Do not open a second dialog over an SOS, onboarding or another decision.
  if(document.querySelector('[aria-modal="true"]:not([hidden])')&&Array.from(document.querySelectorAll('[aria-modal="true"]:not([hidden])')).some(e=>e.getClientRects().length)){gpsRecoveryTimer2181=setTimeout(()=>void checkGpsBackgroundRecovery2181(),4000);return;}
  const fresh=await api('/api/state');
  if(!valid()||fresh?.me?.id!==owner||fresh.me.sharing!==true)return;
  gpsRecoveryAsked2181=owner;
  const accepted=await zyroOwnerDialog({title:'Ripristina GPS Ultra Live',description:'La condivisione è attiva, ma il servizio Android non ha confermato aggiornamenti GPS recenti. Riattivalo su questo telefono per aggiornare posizione, velocità e Accompagnami anche con lo schermo spento.',submitLabel:'Riattiva GPS LIVE'});
  if(!accepted||!valid())return;
  const latest=await api('/api/state');
  if(!valid()||latest?.me?.id!==owner||latest.me.sharing!==true)return;
  const before=await readNativeSafetyStatus();
  if(!valid())return;
  if(gpsNativeHealthy2198(before))return;
  // Preserve Pick Pocket exactly as reported by Android, not a stale web flag.
  await nativeBackgroundSync({sharing:true,pick:before?.running===true&&before?.pick===true});
  await verifyGpsNativeStarted2198();
  if(!valid())return;
  toast('Servizio GPS Android avviato. Verifica la ricezione della posizione a schermo spento.');
 }catch(error){if(valid())toast('GPS in background: '+error.message,true);}
 finally{gpsRecoveryBusy2181=false;}
}
window.addEventListener('zyro:android-resume',queueGpsBackgroundRecovery2181);
// Check only the foreground app, never silently rearm an explicitly stopped monitor.
setInterval(()=>{
 if(document.hidden||current?.me?.sharing!==true||current?.me?.sos||!hasZyroNativeBridge()||ultraSharingPending||gpsRecoveryBusy2181)return;
 if(Date.now()-gpsNativeCheck2198<15000)return;
 gpsNativeCheck2198=Date.now();
 void checkGpsBackgroundRecovery2181();
},15000);
async function openNativeBatterySettings(){
 if(hasZyroNativeBridge())await zyroNativeRequest('settings');
 else if(window.ZyroAndroidSafetyBuild===23){
   const answer=window.prompt('ZYRO360_BG_SETTINGS','');
   if(answer!=='zyro-native')throw Error('Impostazioni Android non disponibili.');
 }else throw Error('Apri l’APK Android aggiornata, non il browser.');
 toast('Apri Batteria e, se disponibile, scegli Nessuna restrizione.');
}

let ultraGeoPostPending=false;
function updateGeo(oldOn,newOn){
   if(!newOn){
     if(watchId!==null||geoRetryTimer!==null){clearGeoWatch();lastCoords=null;clearHeadingMotion();geolocationError='';ownCentered=false;renderMap();}
     geoRetryDelay=5000;return;
   }
   if(!current||watchId!==null||geoRetryTimer!==null||geoPermissionBlocked)return;
   if(!navigator.geolocation){geolocationError='GPS non disponibile su questo dispositivo';return;}
   ++mapLocateSequence;mapLocateRequested=false;
   const owner=current.me.id, sequence=++geoWatchSequence;
   const active=()=>sequence===geoWatchSequence&&current?.me?.id===owner&&geoTrackingWanted();
   geolocationError='';
   const failed=err=>{
     if(!active())return;
     clearGeoWatch();
     if(err?.code===1){
       geoPermissionBlocked=true;clearHomeGpsCamera();
       geolocationError='Consenti la posizione a Zyro 360 nelle impostazioni Android.';
     }else{
       geolocationError='Ricerca GPS in corso. Nuovo tentativo automatico…';
       const delay=geoRetryDelay;geoRetryDelay=Math.min(30000,delay*2);
       geoRetryTimer=setTimeout(()=>{geoRetryTimer=null;if(current?.me?.id===owner&&geoTrackingWanted())updateGeo(null,true);},delay);
     }
     renderHomeGpsOnly();
   };
   try{
     watchId=navigator.geolocation.watchPosition(async(p)=>{
       if(!active()||!validDeviceFix(p.coords))return;
       const fixAt=Number(p.timestamp),fixNow=Date.now();
       if(Number.isFinite(fixAt)&&homeGpsLiveFixAt>0&&fixNow-homeGpsLiveFixAt>=0&&fixNow-homeGpsLiveFixAt<=15000&&fixAt<homeGpsLiveFixAt)return;
       if(Number.isFinite(fixAt)&&fixNow-fixAt>=0&&fixNow-fixAt<=15000)homeGpsLiveFixAt=fixAt;
       geoRetryDelay=5000;
       const first=!mapValidPoint(lastCoords);
       const speed=p.coords.speed;
       const gpsBearing=normalizeHeading(p.coords.heading);
       gpsCourseActive=gpsBearing!==null&&Number.isFinite(speed)&&speed>=1.5&&
         Number.isFinite(p.coords.accuracy)&&p.coords.accuracy<=50;
       headingMotion.gps=gpsCourseActive?gpsBearing:null;
       headingMotion.gpsAt=gpsCourseActive?Date.now():0;
       lastCoords={lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy,
         heading:Number.isFinite(headingMotion.display)?headingMotion.display:null};
       if(first)ownCentered=false;
       rememberHomeGpsCamera(p,16);
       aimHeading();geolocationError='';
       renderHomeGpsOnly();
       const canShare=!!current?.me?.sharing || !!current?.me?.sos;
       if(canShare && !ultraGeoPostPending && !gpsNativeOwnsDelivery2199()
           && Date.now()-sentAt >= 1800 && Number.isFinite(fixAt) && Date.now()-fixAt<=15000 && fixAt<=Date.now()+1000){
         sentAt=Date.now();ultraGeoPostPending=true;
         try{await post('/api/position',{...lastCoords,fixAt,speedMps:Object.keys(current?.me?.speedGrants||{}).length&&Number.isFinite(speed)?speed:null});}catch(e){if(e.message!=='Condivisione non attiva.')console.warn(e.message);}finally{ultraGeoPostPending=false;}
       }
     },failed,{enableHighAccuracy:true,maximumAge:1000,timeout:20000});
   }catch(err){failed(err);}
 }
async function refresh(){if(!current)return;const data=await api('/api/state');setState(data);}
// The user opted-in in Profilo > Persone invitate. Begin requesting
// microphone access in the physical SOS button gesture (before GPS/network
// awaits), but publish a stream ONLY after the server accepts SOS.
async function openZyroMicrophone(){
 if(!navigator.mediaDevices?.getUserMedia)
   throw Error('Il microfono non è supportato da Android System WebView.');
 try{
   return await navigator.mediaDevices.getUserMedia({audio:true,video:false});
 }catch(firstError){
   // Android WebView can fail to open the default voice-processing route
   // even when runtime permission is already granted. One alternative route
   // without optional processing is worth trying; neither path ever stores audio.
   if(firstError?.name!=='NotReadableError' &&
      !/Could not start audio source/i.test(firstError?.message||''))throw firstError;
   try{
     return await navigator.mediaDevices.getUserMedia({
       audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},
       video:false
     });
   }catch(secondError){throw secondError;}
 }
}
function acquireSOSEmergencyAudio(){
 return openZyroMicrophone().then(stream=>({stream}),error=>({error}));
}
async function startSOS({quick=false}={}){
 if(!(current?.me?.premiumActive || current?.me?.creatorPremium)){showView('settings');openProfileSettings('premium');toast('SOS non disponibile: occorre un piano ZYRO 360 attivo o un account creatore autorizzato, e almeno un destinatario autorizzato. In emergenza chiama il 112.',true);return;}
 const optedIn=hasFamilyPlan()&&current.me.sosAudioConsent===true;
 sosAudioError='';
 // Normal SOS keeps its existing gesture-bound microphone path.
 // Quick SOS starts capture separately after its alert is recorded and the app is visible.
 const mayCapture=optedIn&&!quick;
 if(mayCapture)primeSosCapture();
 const preparedAudio=mayCapture?acquireSOSEmergencyAudio():null;
 const sosAccount=current.me.id;
 let serverStarted=false;
 try{
   // Request a fresh GPS fix, but never delay an SOS indefinitely.
   if(!lastCoords && navigator.geolocation)try{
     const pos=await Promise.race([new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:10000,timeout:2400})),new Promise((_,reject)=>setTimeout(()=>reject(Error('GPS non disponibile')),2600))]);
     lastCoords={lat:pos.coords.latitude,lon:pos.coords.longitude,accuracy:pos.coords.accuracy,heading:null};
   }catch{/* GPS may be unavailable; SOS should still continue. */}
   const result=await post('/api/sos/start',{location:lastCoords?{lat:lastCoords.lat,lon:lastCoords.lon,accuracy:lastCoords.accuracy}:null});
   serverStarted=true;
   await refresh();mapTracking=true;updateGeo(null,true);
   if(preparedAudio){
     try{if(current?.me?.id!==sosAccount||(quick&&document.hidden)){void preparedAudio.then(r=>r.stream?.getTracks().forEach(t=>t.stop()));if(!localStream)releaseSosCapture();}else await startAudio(preparedAudio);}
     catch(error){
       sosAudioError=sosMicErrorMessage(error);
       if(!localStream)releaseSosCapture();
       renderHome();
       toast('SOS attivo, ma microfono non disponibile: '+sosAudioError,true);
     }
   }
   if(quick&&optedIn&&current?.me?.id===sosAccount&&current.me.sos&&current.me.alertKind==='sos'){
     scheduleQuickSosForegroundAudio(sosAccount,current.me.sos);
   }
   if(isZyroNativeAvailable()){
     try{await nativeBackgroundSync({sharing:true});}
     catch(err){toast('SOS attivo, ma GPS in background non avviato: '+err.message,true);}
   }
   if(result.serverRecorded){
     const pushCount=Number(result.pushAccepted||0);
     if(!result.pushConfigured)toast('SOS registrato, ma il servizio notifiche non è disponibile. In emergenza chiama il 112.',true);
     else if(Number(result.recipientCount||0)===0)toast('SOS attivo, ma non hai selezionato destinatari. Apri Persone invitate.',true);
     else if(Number(result.pushAttempted||0)===0)toast('SOS sulla mappa, ma nessun telefono dei destinatari risulta registrato alle notifiche.',true);
     else if(!pushCount)toast('SOS registrato, ma il servizio notifiche non ha accettato l’invio.',true);
     else toast('SOS attivato. '+pushCount+' invii accettati dal provider; ricezione non garantita.');
   }
 }catch(error){
   // No microphone should remain active if an SOS was not recorded.
   if(!serverStarted && preparedAudio){if(!localStream)releaseSosCapture();void preparedAudio.then(result=>{
     if(result.stream)result.stream.getTracks().forEach(track=>track.stop());
   });}
   throw error;
 }
}
// A one-shot foreground request tied to the exact Quick SOS and account.
// No background capture, no new consent, and no restart after cancellation.
let quickSosAudioRequest=null;
function scheduleQuickSosForegroundAudio(account,alertId){
 const previous=quickSosAudioRequest;if(previous)previous.cancel();
 const deadline=Date.now()+20000;
 let timer=null,attempts=0,busy=false,cancelled=false;
 const visible=()=>document.visibilityState==='visible'&&!document.hidden;
 const valid=()=>!cancelled&&Date.now()<deadline&&current?.me?.id===account&&
  current.me.sos===alertId&&current.me.alertKind==='sos'&&hasFamilyPlan()&&
  current.me.sosAudioConsent===true;
 function cleanup(){
  cancelled=true;clearTimeout(timer);window.removeEventListener('focus',wake);
  window.removeEventListener('zyro:android-resume',wake);document.removeEventListener('visibilitychange',wake);
  if(quickSosAudioRequest===request)quickSosAudioRequest=null;
 }
 function queue(delay){clearTimeout(timer);timer=setTimeout(attempt,delay);}
 function wake(){if(!busy&&!cancelled)queue(200);}
 function fail(error){
  if(!valid()){cleanup();return;}
  sosAudioError=sosMicErrorMessage(error);if(!localStream)releaseSosCapture();renderHome();
  cleanup();
 }
 async function attempt(){
  if(!valid()||localStream){cleanup();return;}
  if(busy)return;
  // Android WebView can report hasFocus=false even while the Activity is visible.
  // Never start from a hidden document; wait for the real foreground transition.
  if(!visible()||micBusy){queue(400);return;}
  busy=true;attempts++;
  try{
   primeSosCapture();
   const acquired=await acquireSOSEmergencyAudio();
   if(!valid()||!visible()){
    acquired.stream?.getTracks().forEach(t=>t.stop());
    if(!localStream)releaseSosCapture();
    if(valid())queue(400);else cleanup();
    return;
   }
   if(acquired.error)throw acquired.error;
   if(!acquired.stream?.getAudioTracks().some(t=>t.readyState==='live')){
    acquired.stream?.getTracks().forEach(t=>t.stop());
    throw Error('Nessuna traccia microfono attiva.');
   }
   await startAudio(Promise.resolve(acquired),{account,alertId,foreground:true});
   if(localStream){cleanup();return;}
   if(valid()&&attempts<3){queue(650);return;}
   fail(Error('Il microfono non si è avviato.'));
  }catch(error){
   if(!valid()){cleanup();return;}
   // Do not retry denied permissions. A short Activity transition or a busy
   // hardware source can recover; limit retries to the original SOS request.
   if(!['NotAllowedError','PermissionDeniedError','SecurityError','NotFoundError','DevicesNotFoundError'].includes(error?.name)&&attempts<3){
    if(!localStream)releaseSosCapture();queue(800);
   }else fail(error);
  }finally{busy=false;}
 }
 const request={cancel:cleanup};quickSosAudioRequest=request;
 window.addEventListener('focus',wake);window.addEventListener('zyro:android-resume',wake);
 document.addEventListener('visibilitychange',wake);queue(350);
}
async function stopSOS(){
  const confirmed=await zyroOwnerDialog({
    title:'Termina allarme SOS',
    description:'Vuoi davvero interrompere la richiesta di aiuto? Le persone selezionate non vedranno più l’allarme attivo.',
    submitLabel:'Termina SOS'
  });
  if(!confirmed)return;
  await post('/api/sos/stop');
  stopAudio();
  await refresh();
  if(isZyroNativeAvailable()){
    try{await nativeBackgroundSync({sharing:!!current?.me?.sharing});}
    catch(err){toast('Controllo servizio GPS: '+err.message,true);}
  }
  toast('Allarme SOS terminato.');
}
function sosMicErrorMessage(error){
 if(['NotAllowedError','PermissionDeniedError','SecurityError'].includes(error?.name))
   return 'Permesso microfono negato. Apri Impostazioni Android → App → Zyro 360 → Autorizzazioni → Microfono.';
 if(error?.name==='NotReadableError'||/Could not start audio source/i.test(error?.message||''))
   return 'Android non riesce ad aprire il microfono. Controlla la privacy del microfono e chiudi le altre app che lo utilizzano.';
 if(['NotFoundError','DevicesNotFoundError'].includes(error?.name))
   return 'Nessun microfono rilevato su questo dispositivo.';
 return error?.message||'Verifica il permesso microfono e Android System WebView.';
}
async function testSOSMicrophone(){
 // TEST requested on Settings page, not an SOS stream. Nothing is stored
 // and the OS microphone is released immediately.
 const stream=await openZyroMicrophone();
 stream.getTracks().forEach(track=>track.stop());
 return true;
}
async function testZyroNativeMicrophone(){
 if(!hasZyroNativeBridge())
   throw Error('Per questo test serve la nuova APK Android V26, non il browser.');
 let response;
 try{response=await zyroNativeRequest('mic-diagnostic');}
 catch(error){
   if(/zyro-unknown-action/i.test(error.message))
     throw Error('L’APK installata non contiene la diagnostica Android V26. Aggiorna prima la versione Android.');
   throw error;
 }
 const result=response.result||{};
 if(result.permission!==true)
   throw Error('Android non concede il permesso microfono.');
 if(result.microphoneMuted===true)
   throw Error('L’accesso globale al microfono è disattivato sul telefono.');
 if(result.passed===true)
   return '✓ Microfono hardware Android funzionante ('+Number(result.capturedSamples||0)+
     ' campioni letti). Se il test WebView fallisce ancora, il problema è nel collegamento WebView/WebRTC, non nel permesso.';
 throw Error('Anche Android nativo non riesce ad aprire il microfono: '+
   String(result.problem||'sorgente audio non disponibile')+
   '. Controlla chiamate e altre app che usano l’audio.');
}
async function startAudio(preparedAudio,scope=null){
 if(!hasFamilyPlan()||localStream||micBusy || !current?.me?.sos || current?.me?.sosAudioConsent!==true){
   if(preparedAudio)void preparedAudio.then(r=>r.stream?.getTracks().forEach(t=>t.stop()));
   return;
 }
 micBusy=true;
 try{
   // No second consent dialog: the user explicitly enabled this feature in
   // Persone invitate. Android still requests OS microphone permission.
   const acquired=preparedAudio?await preparedAudio:await acquireSOSEmergencyAudio();
   if(acquired.error)throw acquired.error;
   const stream=acquired.stream;
   if(!stream)throw Error('Nessun flusso audio disponibile.');
   if(!current?.me?.sos || !hasFamilyPlan() || current.me.sosAudioConsent!==true || (scope&&(current.me.id!==scope.account||current.me.sos!==scope.alertId||current.me.alertKind!=='sos'||(scope.foreground&&document.hidden)))){
     stream.getTracks().forEach(track=>track.stop());if(!localStream)releaseSosCapture();return;
   }
   localStream=stream;
   sosAudioError='';
   localStream.getAudioTracks().forEach(track=>track.addEventListener('ended',()=>{
     if(localStream && localStream.getAudioTracks().includes(track)){
       sosAudioError='Android ha interrotto il microfono.';
       stopAudio();
     }
   }));
   wsSend({type:'audio-ready',ready:true});
   renderHome();
 }finally{micBusy=false;}
}
function stopAudio(){quickSosAudioRequest?.cancel();stopAudioRelaySender();releaseSosCapture();if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null;}for(const p of peers.values())p.close();peers.clear();pendingIce.clear();wsSend({type:'audio-ready',ready:false});renderHome();}
function makePeer(remoteId,send){
  let peer=peers.get(remoteId);if(peer)return peer;
  peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]});
  peer.onicecandidate=e=>{if(e.candidate)wsSend({type:'rtc',to:remoteId,signal:{kind:'candidate',candidate:e.candidate.toJSON()}});};
  peer.onconnectionstatechange=()=>{
    if(peer.connectionState==='connected' && listeningTo===remoteId){
      if(zyroRelayRequested||peers.get(remoteId)!==peer)return;
      const received=peer._zyroIncomingStream;
      if(received){
        const audio=$('remoteAudio');audio.srcObject=received;
        audio.play().catch(()=>toast('Tocca ▶ nel lettore per ascoltare l’audio.'));
      }
      setAudioListenState('🎧 Collegamento WebRTC · verifica ricezione audio…');
      scheduleAudioRelayFallback(remoteId);
    }else if(peer.connectionState==='failed' && listeningTo===remoteId && peers.get(remoteId)===peer){
      requestAudioRelayFallback(remoteId);
    }
    if(['failed','closed'].includes(peer.connectionState)&&peers.get(remoteId)===peer){peers.delete(remoteId);peer.close();}
  };
  peer.ontrack=ev=>{
    if(listeningTo!==remoteId||zyroRelayRequested||peers.get(remoteId)!==peer)return;
    // ontrack fires at SDP negotiation, sometimes before ICE has a network
    // connection. Keep the fallback timer alive until connectionState=connected.
    peer._zyroIncomingStream=ev.streams[0]||new MediaStream([ev.track]);
    $('audioDock').classList.remove('hidden');
    if(peer.connectionState==='connected'){
      const audio=$('remoteAudio');audio.srcObject=peer._zyroIncomingStream;
      audio.play().catch(()=>toast('Tocca ▶ nel lettore per ascoltare l’audio.'));
      setAudioListenState('🎧 Collegamento WebRTC · verifica ricezione audio…');
      scheduleAudioRelayFallback(remoteId);
    }else{
      setAudioListenState('🎧 Traccia rilevata · attendo connessione o alternativa server...');
    }
  };
  if(send&&localStream)for(const track of localStream.getTracks())peer.addTrack(track,localStream);
  peers.set(remoteId,peer);return peer;
}
async function sendOffer(remoteId){if(!localStream||!current?.me?.sos)return;const prior=peers.get(remoteId);if(prior){prior.close();peers.delete(remoteId);}const p=makePeer(remoteId,true);const offer=await p.createOffer();await p.setLocalDescription(offer);wsSend({type:'rtc',to:remoteId,signal:{kind:'offer',sdp:p.localDescription.toJSON()}});}
async function listenTo(remoteId){
  if(!current?.alerts.some(a=>a.userId===remoteId&&a.hasAudio)){toast('Microfono non disponibile in questo momento.',true);return;}
  if(!socket||socket.readyState!==WebSocket.OPEN){toast('Server audio non connesso: riapri l’app e riprova.',true);return;}
  stopListening();listeningTo=remoteId;
  const player=$('remoteAudio');player.style.display='';player.controls=true;player.muted=false;player.volume=1;ensureSOSAudioRetry();
  $('audioDock').classList.remove('hidden');
  // Prime the fallback AudioContext while the receiver's tap gesture is still
  // active. Android WebView may otherwise suspend context creation later.
  try{ensureAudioRelayPlayback();}catch(error){console.warn('Audio playback unavailable:',error?.name||'unknown');}
  setAudioListenState('🎧 Connessione audio in corso...');
  // WebRTC is attempted first; the authenticated live relay is the fallback.
  if('RTCPeerConnection' in window){
    wsSend({type:'listen-request',to:remoteId});
    scheduleAudioRelayFallback(remoteId);
  }else requestAudioRelayFallback(remoteId);
  toast('Ascolto richiesto. Se il lettore rimane in pausa, premi ▶.');
}
async function handleRTC(remoteId,signal){
  if(!signal || !['offer','answer','candidate'].includes(signal.kind))return;
  if(signal.kind==='offer'){
    if(listeningTo!==remoteId||zyroRelayRequested)return;
    let p=peers.get(remoteId);if(p){p.close();peers.delete(remoteId);}p=makePeer(remoteId,false);
    await p.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    const answer=await p.createAnswer();await p.setLocalDescription(answer);
    wsSend({type:'rtc',to:remoteId,signal:{kind:'answer',sdp:p.localDescription.toJSON()}});
    await flushIce(remoteId);
  }else if(signal.kind==='answer'){
    const p=peers.get(remoteId);if(!p)return;await p.setRemoteDescription(new RTCSessionDescription(signal.sdp));await flushIce(remoteId);
  }else if(signal.kind==='candidate'){
    const p=peers.get(remoteId);
    if(p?.remoteDescription){await p.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(()=>{});}
    else {let list=pendingIce.get(remoteId)||[];if(list.length<30)list.push(signal.candidate);pendingIce.set(remoteId,list);}
  }
}
async function flushIce(remoteId){const p=peers.get(remoteId);for(const item of pendingIce.get(remoteId)||[])await p?.addIceCandidate(new RTCIceCandidate(item)).catch(()=>{});pendingIce.delete(remoteId);}
function stopListening(){cancelAudioRelayFallback();closeAudioRelayPlayback(true);if(listeningTo){const p=peers.get(listeningTo);if(p){p.close();peers.delete(listeningTo);}pendingIce.delete(listeningTo);}listeningTo=null;const a=$('remoteAudio');a.pause();a.srcObject=null;a.style.display='';a.muted=false;const b=$('zyroSOSAudioRetry');if(b)b.textContent='Riproduci audio';$('audioDock').classList.add('hidden');}
// V29: End-to-end audio connection feedback and a consent-gated WebSocket PCM
// fallback. PCM packets are forwarded only to authorized active SOS recipients
// by the server, in RAM, and are not stored or logged. Audio is NOT E2EE.
let zyroRelaySender=null,zyroRelayListener=null,zyroRelayTimer=null,zyroRelaySubscribed=false;
let zyroRelaySequence=0;
let zyroRelayRequested=false;
let zyroAudioCheckGeneration=0;
let zyroRelayPacketWatch=null;
function clearRelayPacketWatch(){if(zyroRelayPacketWatch!==null)clearTimeout(zyroRelayPacketWatch);zyroRelayPacketWatch=null;}
function armRelayPacketWatch(owner){clearRelayPacketWatch();zyroRelayPacketWatch=setTimeout(()=>{if(listeningTo===owner&&zyroRelaySubscribed&&!zyroRelayListener?.started)setAudioListenState('⚠ Nessun campione audio ricevuto. Verifica il microfono dell’altro telefono e riprova.');},8500);}
function ensureSOSAudioRetry(){
 const dock=$('audioDock');if(!dock||$('zyroSOSAudioRetry'))return;
 const b=document.createElement('button');b.type='button';b.id='zyroSOSAudioRetry';b.textContent='Riproduci audio';b.setAttribute('aria-label','Riprova riproduzione audio SOS');b.style.cssText='font-size:12px;min-height:36px;width:auto;padding:6px 10px;';
 b.addEventListener('click',()=>{
  const owner=listeningTo;if(!owner||!current?.alerts.some(a=>a.userId===owner&&a.hasAudio))return;
  const r=zyroRelayListener;
  if(r?.direct){
   r.paused=!r.paused;r.directGain.gain.value=r.paused?0:1;
   b.textContent=r.paused?'Riprendi audio':'Pausa audio';
   if(!r.paused)void r.ctx.resume().catch(()=>{});
   return;
  }
  const stream=peers.get(owner)?._zyroIncomingStream;
  if(zyroRelayRequested||zyroRelaySubscribed||stream){void activateSOSDirectOutput(owner,zyroRelayRequested||zyroRelaySubscribed?null:stream);}
  else requestAudioRelayFallback(owner);
 });
 dock.append(b);
}
async function activateSOSDirectOutput(owner,stream){
 if(listeningTo!==owner||!current?.alerts.some(a=>a.userId===owner&&a.hasAudio))return;
 try{
  const r=ensureAudioRelayPlayback(),player=$('remoteAudio');
  await r.ctx.resume();
  if(listeningTo!==owner||zyroRelayListener!==r||!current?.alerts.some(a=>a.userId===owner&&a.hasAudio))return;
  if(r.ctx.state!=='running')throw Error('AudioContext non attivo');
  if(stream&&(zyroRelayRequested||peers.get(owner)?._zyroIncomingStream!==stream))return;
  if(!stream&&!zyroRelayRequested&&!zyroRelaySubscribed)return;
  if(r.directSource){try{r.directSource.disconnect();}catch{}r.directSource=null;}
  if(stream){r.directSource=r.ctx.createMediaStreamSource(stream);r.directSource.connect(r.directGain);}
  r.direct=true;r.paused=false;r.directGain.gain.value=1;
  player.pause();player.muted=true;player.style.display='none';
  const b=$('zyroSOSAudioRetry');if(b)b.textContent='Pausa audio';
  setAudioListenState(stream?'🎧 Uscita audio diretta attiva · WebRTC':'🎧 Uscita audio diretta · collegamento server (non E2EE)');
 }catch{
  if(listeningTo!==owner)return;
  const r=zyroRelayListener;if(r){r.direct=false;r.directGain.gain.value=0;}
  const player=$('remoteAudio');player.style.display='';player.muted=false;player.volume=1;
  const b=$('zyroSOSAudioRetry');if(b)b.textContent='Riproduci audio';
  void player.play().catch(()=>setAudioListenState('⚠ Uscita audio non disponibile. Riprova con il lettore.'));
 }
}
function sosReceivedAudioPackets(report){
  let count=0,known=false;
  report?.forEach(item=>{
    if(item.type==='inbound-rtp'&&(item.kind==='audio'||item.mediaType==='audio')){
      if(Number.isFinite(item.packetsReceived)){count+=item.packetsReceived;known=true;}
      else if(Number.isFinite(item.bytesReceived)){count+=item.bytesReceived;known=true;}
    }
  });
  return known?count:null;
}
function setAudioListenState(text){
  const label=$('audioDock')?.querySelector('span');
  if(label)label.textContent=text;
}
function cancelAudioRelayFallback(){
  if(zyroRelayTimer!==null)clearTimeout(zyroRelayTimer);
  zyroRelayTimer=null;
  ++zyroAudioCheckGeneration;
}
function scheduleAudioRelayFallback(owner){
  cancelAudioRelayFallback();
  const generation=zyroAudioCheckGeneration;
  zyroRelayTimer=setTimeout(async()=>{
    zyroRelayTimer=null;
    if(listeningTo!==owner||zyroRelayRequested||generation!==zyroAudioCheckGeneration)return;
    const p=peers.get(owner);
    if(p?.connectionState==='connected'&&p._zyroIncomingStream){
      let packets=null;
      try{packets=sosReceivedAudioPackets(await p.getStats());}catch{}
      if(listeningTo!==owner||zyroRelayRequested||generation!==zyroAudioCheckGeneration||peers.get(owner)!==p)return;
      const player=$('remoteAudio');
      if(packets>0 && (zyroRelayListener?.direct||(!player.paused&&!player.muted&&player.volume>0)) && p._zyroIncomingStream.getAudioTracks().some(t=>t.readyState==='live'&&!t.muted)){
        setAudioListenState('🎧 Audio WebRTC ricevuto · se non senti, usa Riproduci audio');
        return;
      }
    }
    requestAudioRelayFallback(owner);
  },6500);
}
function requestAudioRelayFallback(owner){
  if(listeningTo!==owner||zyroRelaySubscribed||zyroRelayRequested)return;
  if(!wsSend({type:'audio-relay-subscribe',to:owner})){
    setAudioListenState('⚠ Server scollegato. Riprova quando Internet torna disponibile.');
    return;
  }
  zyroRelayRequested=true;
  cancelAudioRelayFallback();
  const p=peers.get(owner);
  if(p){peers.delete(owner);p.close();}
  pendingIce.delete(owner);
  try{
    const r=ensureAudioRelayPlayback(),player=$('remoteAudio');
    if(r.directSource){try{r.directSource.disconnect();}catch{}r.directSource=null;}
    if(player.srcObject!==r.sink.stream)player.srcObject=r.sink.stream;
    if(!r.direct){void r.ctx.resume().catch(()=>{});void player.play().catch(()=>{});}
    void activateSOSDirectOutput(owner,null);
  }catch{}
  setAudioListenState('🎧 Collegamento alternativo al server in corso...');
}
function handleAudioRelayStatus(m){
  if(listeningTo!==m.owner||!zyroRelayRequested)return;
  if(m.active!==true){
    clearRelayPacketWatch();closeAudioRelayPlayback(false);const player=$('remoteAudio');player.pause();player.srcObject=null;player.style.display='';player.muted=false;const b=$('zyroSOSAudioRetry');if(b)b.textContent='Riproduci audio';
    setAudioListenState('⚠ Audio non raggiungibile: '+String(m.reason||'connessione non disponibile').slice(0,125));
    toast('L’audio SOS non è ancora collegato. Verifica il microfono dell’altro telefono.',true);
    return;
  }
  zyroRelaySubscribed=true;
  armRelayPacketWatch(m.owner);
  setAudioListenState('🎧 Connessione server attiva · attendo i campioni audio (non E2EE)');
}
function retryListenAfterReconnect(){
  if(!listeningTo)return;
  zyroRelaySubscribed=false;zyroRelayRequested=false;
  setAudioListenState('🎧 Riconnessione al server in corso...');
  requestAudioRelayFallback(listeningTo);
}
function closeAudioRelayPlayback(notifyServer=false){
  clearRelayPacketWatch();cancelAudioRelayFallback();
  if(notifyServer && listeningTo && (zyroRelaySubscribed||zyroRelayRequested))
    wsSend({type:'audio-relay-unsubscribe',to:listeningTo});
  zyroRelaySubscribed=false;zyroRelayRequested=false;
  const r=zyroRelayListener;zyroRelayListener=null;
  if(r){r.directGain.gain.value=0;try{r.directSource?.disconnect();}catch{}void r.ctx.close().catch(()=>{});}
}
function ensureAudioRelayPlayback(){
  if(zyroRelayListener)return zyroRelayListener;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)throw Error('Audio in tempo reale non supportato su questo telefono.');
  const ctx=new AC({latencyHint:'interactive'});
  const sink=ctx.createMediaStreamDestination();
  const directGain=ctx.createGain();directGain.gain.value=0;directGain.connect(ctx.destination);
  const player=$('remoteAudio');player.srcObject=sink.stream;
  zyroRelayListener={ctx,sink,directGain,directSource:null,direct:false,paused:false,nextTime:0,started:false};
  void ctx.resume().catch(()=>{});
  void player.play().catch(()=>setAudioListenState('🎧 Audio disponibile · premi ▶ sul lettore per sentirlo'));
  return zyroRelayListener;
}
function handleAudioRelayPacket(m){
  if(!zyroRelaySubscribed||m.from!==listeningTo||typeof m.pcm!=='string')return;
  try{
    const raw=atob(m.pcm),frames=raw.length/2;
    if(!Number.isInteger(frames)||frames<50||frames>4096)return;
    const r=ensureAudioRelayPlayback();
    const buffer=r.ctx.createBuffer(1,frames,16000);
    const out=buffer.getChannelData(0);
    for(let i=0;i<frames;i++){
      const lo=raw.charCodeAt(i*2),hi=raw.charCodeAt(i*2+1);
      const signed=(hi<<8)|lo;out[i]=(signed>32767?signed-65536:signed)/32768;
    }
    const source=r.ctx.createBufferSource();source.buffer=buffer;source.connect(r.sink);source.connect(r.directGain);source.onended=()=>{try{source.disconnect();}catch{}};
    const now=r.ctx.currentTime;
    if(r.nextTime<now+.12||r.nextTime>now+1)r.nextTime=now+.17;
    source.start(r.nextTime);r.nextTime+=buffer.duration;
    if(!r.started){r.started=true;clearRelayPacketWatch();}
    if(!r.lastMeter||Date.now()-r.lastMeter>1200){r.lastMeter=Date.now();let energy=0;for(let i=0;i<out.length;i++)energy+=out[i]*out[i];const audible=Math.sqrt(energy/out.length)>.002;const player=$('remoteAudio');if(r.ctx.state==='running'&&(r.direct||!player.paused))setAudioListenState(audible?'🎧 Segnale sonoro ricevuto (non E2EE)':'🎧 Campioni ricevuti · segnale molto basso o silenzioso (non E2EE)');else setAudioListenState('🎧 Campioni ricevuti · tocca Riproduci audio (non E2EE)');}
  }catch(error){
    console.warn('Audio relay playback issue:',error?.name||'unknown');
  }
}
async function startAudioRelaySender(){
  if(zyroRelaySender||!localStream||!current?.me?.sos||current.me.sosAudioConsent!==true)return;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  let ctx;
  try{
    ctx=zyroSosCaptureContext||primeSosCapture();
    if(!ctx)throw Error('Contesto audio indisponibile');
    const source=ctx.createMediaStreamSource(localStream);
    // ScriptProcessor only runs when a recipient explicitly requests fallback.
    // Supported in Android WebView; no recording is retained.
    const processor=ctx.createScriptProcessor(4096,1,1);
    const silent=ctx.createGain();silent.gain.value=0;
    source.connect(processor);processor.connect(silent);silent.connect(ctx.destination);
    const sender={ctx,source,processor,silent,lastMeter:0};zyroRelaySender=sender;
    processor.onaudioprocess=e=>{
      if(zyroRelaySender!==sender||!localStream||!current?.me?.sos||
         current.me.sosAudioConsent!==true||socket?.readyState!==WebSocket.OPEN)return;
      // Skip data if the socket is congested: latency matters more than backlog.
      if(socket.bufferedAmount>96*1024)return;
      const input=e.inputBuffer.getChannelData(0),rate=e.inputBuffer.sampleRate;
      const now=Date.now();if(now-sender.lastMeter>1000){sender.lastMeter=now;let energy=0;for(let i=0;i<input.length;i++)energy+=input[i]*input[i];zyroSosCaptureLevel=Math.sqrt(energy/input.length)>.002;const label=$('sosAudioState');if(label)label.textContent='🎙 Microfono acceso · '+(zyroSosCaptureLevel?'segnale sonoro rilevato':'in attesa di suono');}
      const sampleCount=Math.floor(input.length*16000/rate);
      if(sampleCount<50||sampleCount>4096)return;
      const bytes=new Uint8Array(sampleCount*2);
      for(let i=0;i<sampleCount;i++){
        const v=Math.max(-1,Math.min(1,input[Math.min(input.length-1,Math.floor(i*rate/16000))]||0));
        const p=v<0?Math.round(v*32768):Math.round(v*32767);
        bytes[i*2]=p&255;bytes[i*2+1]=(p>>8)&255;
      }
      let binary='';for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
      wsSend({type:'audio-relay-data',pcm:btoa(binary),seq:zyroRelaySequence++});
    };
    void ctx.resume().catch(()=>{});
    if(ctx.state!=='running'){const label=$('sosAudioState');if(label)label.textContent='⚠ Audio microfono in attesa di connessione.';}
  }catch(error){
    console.warn('SOS audio relay not supported:',error?.name||'unknown');
    stopAudioRelaySender();
  }
}
function stopAudioRelaySender(){
  const r=zyroRelaySender;zyroRelaySender=null;
  if(!r)return;
  r.processor.onaudioprocess=null;
  try{r.source.disconnect();r.processor.disconnect();r.silent.disconnect();}catch{}
  zyroSosCaptureLevel=null;
  if(r.ctx!==zyroSosCaptureContext)void r.ctx.close().catch(()=>{});
}
async function enablePush(){
  if(!current?.pushEnabled)throw Error('Le notifiche Web Push non sono ancora configurate sul server.');
  if(!('serviceWorker'in navigator) || !('PushManager'in window)) {
    const nativeAndroid=/\bwv\b|; wv\)/i.test(navigator.userAgent);
    throw Error(nativeAndroid?'Le notifiche Android non sono ancora disponibili. Verifica di avere l’app aggiornata.':'Il browser non supporta Web Push. Verifica i requisiti del browser e della connessione sicura.');
  }
  if(Notification.permission==='denied')throw Error('Notifiche bloccate nelle impostazioni del dispositivo.');
  const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Consenso alle notifiche non concesso.');
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64ToBytes(current.vapidPublicKey)});
  await post('/api/push/subscribe',{subscription:sub.toJSON()});
  $('pushStatus').textContent='Notifiche abilitate su questo dispositivo (compatibilità e consegna non garantite).';toast('Notifiche SOS abilitate.');
}
function base64ToBytes(base64){const padding='='.repeat((4-base64.length%4)%4);const binary=atob((base64+padding).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(binary,x=>x.charCodeAt(0));}
// PIN forms deliberately keep secrets in transient input elements only.
let accountPinEnabled=false;
const accountCredentialNotice='Password e PIN sono personali e riservati. Conservali in un luogo sicuro, preferibilmente in un gestore di password affidabile. Non condividerli con nessuno, nemmeno con lo staff di ZYRO 360. Scegli un PIN difficile da indovinare ed evita date di nascita o sequenze semplici. In caso di smarrimento, usa le opzioni di recupero ufficiali.';
function clearRegistrationPin(){
 for(const id of ['zyroRegistrationPin','zyroRegistrationPinConfirm']){const field=$(id);if(field)field.value='';}
}
function syncRegistrationPin(){
 const panel=$('zyroRegistrationSecurity');
 if(!panel)return;
 const visible=authMode==='register'&&accountPinEnabled;
 panel.hidden=!visible;
 for(const id of ['zyroRegistrationPin','zyroRegistrationPinConfirm']){
  const field=$(id);field.disabled=!visible;field.required=visible;
  if(!visible)field.value='';
 }
}
function createRegistrationPinFields(){
 if($('zyroRegistrationSecurity'))return;
 const panel=document.createElement('section');panel.id='zyroRegistrationSecurity';panel.hidden=true;panel.setAttribute('aria-label','Sicurezza account');
 const heading=document.createElement('h3');heading.textContent='Protezione del tuo account';panel.append(heading);
 for(const [id,title] of [['zyroRegistrationPin','PIN di sicurezza (4 cifre)'],['zyroRegistrationPinConfirm','Conferma PIN']]){
  const label=document.createElement('label');label.className='field';
  const span=document.createElement('span');span.textContent=title;
  const input=document.createElement('input');input.id=id;input.type='password';input.inputMode='numeric';input.pattern='[0-9]{4}';input.minLength=4;input.maxLength=4;input.autocomplete='off';input.placeholder='••••';input.disabled=true;input.setAttribute('aria-describedby','zyroCredentialNotice');
  label.append(span,input);panel.append(label);
 }
 const notice=document.createElement('aside');notice.id='zyroCredentialNotice';
 const title=document.createElement('strong');title.textContent='🔒 Custodisci le tue credenziali';
 const body=document.createElement('p');body.textContent=accountCredentialNotice;
 notice.append(title,body);panel.append(notice);
 $('authSubmit').before(panel);syncRegistrationPin();
}
function readRegistrationPin(){
 const pin=$('zyroRegistrationPin')?.value||'',pinConfirm=$('zyroRegistrationPinConfirm')?.value||'';
 if(!/^[0-9]{4}$/.test(pin))throw Error('Scegli un PIN numerico di esattamente 4 cifre.');
 if(pin!==pinConfirm)throw Error('I PIN inseriti non coincidono.');
 return {pin,pinConfirm};
}
function pinDialog(title,description,fields,submitText='Continua',requestAction=null){
 return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='zyro-account-pin-dialog';
  d.setAttribute('aria-label',title);
  const form=document.createElement('form');form.method='dialog';
  const h=document.createElement('h2');h.textContent=title;
  const p=document.createElement('p');p.textContent=description;form.append(h,p);
  const values={};
  for(const field of fields){
   const label=document.createElement('label'),input=document.createElement('input');
   label.textContent=field.label;input.type=field.type||'password';input.autocomplete=field.type==='email'?'username':field.new?'new-password':'off';
   if(field.pin){input.type='password';input.inputMode='numeric';input.pattern='[0-9]{4}';input.minLength=4;input.maxLength=4;}
   else{input.maxLength=field.max||128;if(field.new&&field.type!=='text')input.minLength=10;}
   if(field.value)input.value=field.value;
   input.required=true;label.append(input);form.append(label);values[field.key]=input;
  }
  const msg=document.createElement('p');msg.setAttribute('role','alert');form.append(msg);
  const controls=document.createElement('div');controls.className='zyro-account-pin-actions';
  const ok=document.createElement('button');ok.type='submit';ok.textContent=submitText;
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Annulla';
  if(requestAction){
   const request=document.createElement('button');request.type='button';request.textContent='Richiedi codice allo staff';request.onclick=()=>{
    const email=values.email;
    if(!email?.reportValidity())return;
    finish({requestEmail:email.value});
   };controls.append(request);
  }
  controls.append(ok,cancel);form.append(controls);d.append(form);document.body.append(d);
  let settled=false;function finish(result){if(settled)return;settled=true;for(const input of Object.values(values))input.value='';d.close();d.remove();resolve(result);}
  cancel.onclick=()=>finish(null);d.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
  form.onsubmit=e=>{e.preventDefault();const result=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value]));
   if(result.confirmValue!==undefined&&result.newValue!==result.confirmValue){msg.textContent='Le credenziali non coincidono.';return;}
   if(result.pinConfirm!==undefined&&result.pin!==result.pinConfirm){msg.textContent='I PIN non coincidono.';return;}
   finish(result);
  };
  try{d.showModal();}catch{d.remove();resolve(null);}
 });
}
const newPinFields=()=>[{key:'pin',label:'Scegli un PIN a 4 cifre',pin:true,new:true},{key:'pinConfirm',label:'Conferma PIN',pin:true,new:true}];
function reservedRegistrationEmail(value){
 const local=String(value??'').trim().split('@',1)[0].normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 return /^(zyro|domino)/.test(local);
}
async function loginWithAccountPin(mode,payload){
 if(mode==='register'){
  if(reservedRegistrationEmail(payload.email))throw Error('Tipo di email non valida.');
  const config=await api('/api/account-pin/config');accountPinEnabled=config.enabled===true;
  if(accountPinEnabled){
   // If configuration became available only after submit, reveal the fields
   // and require a second explicit submit; never silently create an account.
   const wasVisible=$('zyroRegistrationSecurity')&&!$('zyroRegistrationSecurity').hidden;
   syncRegistrationPin();
   if(!wasVisible){$('zyroRegistrationPin')?.focus();throw Error('Completa i due campi PIN per registrarti.');}
   Object.assign(payload,readRegistrationPin());
  }
  const result=await post('/api/register',payload);return result.ok===true;
 }
 let result=await post('/api/login',payload);
 if(result.pinRequired){
  const values=await pinDialog(result.pinSetup?'Crea il tuo PIN':'Verifica di sicurezza',result.pinSetup?'Al primo accesso imposta il tuo PIN personale. '+accountCredentialNotice:'Inserisci il PIN associato al tuo account.',result.pinSetup?newPinFields():[{key:'pin',label:'PIN personale',pin:true}],'Accedi');
  if(!values)return false;
  result=await post('/api/login',{...payload,...values});
 }
 if(result.ok!==true)throw Error('Accesso non confermato.');
 return true;
}
async function recoverAccountCredential(kind){
 const data=await pinDialog(kind==='pin'?'Reimposta PIN':'Reimposta password','Inserisci la tua email registrata e premi «Richiedi codice allo staff» se non hai ancora ricevuto un codice. Lo staff verificherà la tua identità e ti contatterà. Quando ricevi il codice (valido 15 minuti), completa gli altri campi.',[
  {key:'email',label:'Email account',type:'email',value:$('email')?.value,max:160},
  {key:'code',label:'Codice di recupero',type:'text'},
  kind==='pin'?{key:'password',label:'Password attuale'}:{key:'pin',label:'PIN attuale',pin:true},
  {key:'newValue',label:kind==='pin'?'Nuovo PIN':'Nuova password',pin:kind==='pin',new:true},
  {key:'confirmValue',label:kind==='pin'?'Conferma nuovo PIN':'Conferma nuova password',pin:kind==='pin',new:true}
 ],'Reimposta',true);
 if(!data)return;
 if(data.requestEmail){
  const result=await post('/api/account/recovery-request',{email:data.requestEmail,kind});
  if(result.ok!==true)throw Error('Richiesta non confermata.');
  await pinDialog('Richiesta inviata',result.message||'Se l’account è idoneo, lo staff riceverà la richiesta. Controlla la tua email registrata.',[],'Ho capito');
  return;
 }
 const r=await post('/api/account/credential-recovery',{...data,kind});
 if(r.ok!==true)throw Error('Recupero non confermato.');
 toast('Credenziale aggiornata. Accedi con le nuove credenziali.');
}
async function adminRecoverCredential(userId,kind){
 const v=await pinDialog(kind==='pin'?'Reimposta PIN utente':'Reimposta password utente','Procedi soltanto dopo aver verificato personalmente l’identità del richiedente tramite un recapito già verificato. Il codice non permette di conoscere o scegliere la nuova credenziale.',[
  {key:'password',label:'La tua password amministratore'},
  {key:'adminPin',label:'Il tuo PIN amministratore',pin:true}
 ],'Identità verificata · genera codice');
 if(!v)return;
 const result=await post('/api/admin/credential-recovery',{...v,userId,kind,identityVerified:true});
 if(result.ok!==true||!result.code)throw Error('Codice non generato.');
 const d=document.createElement('dialog');d.className='zyro-account-pin-dialog';d.setAttribute('aria-label','Codice di recupero');
 const h=document.createElement('h2');h.textContent='Codice monouso';
 const p=document.createElement('p');p.textContent='Consegna questo codice esclusivamente al titolare verificato. Scade dopo 15 minuti. Non è una password né un PIN.';
 const input=document.createElement('input');input.type='text';input.readOnly=true;input.value=result.code;input.setAttribute('aria-label','Codice di recupero');
 const close=document.createElement('button');close.type='button';close.textContent='Chiudi';close.onclick=()=>d.close();
 d.append(h,p,input,close);document.body.append(d);d.addEventListener('close',()=>{input.value='';d.remove();},{once:true});d.showModal();input.select();
}
function setupAccountPin(){
 const style=document.createElement('style');style.textContent='.zyro-account-pin-dialog{box-sizing:border-box;width:min(92vw,420px);max-height:85dvh;overflow:auto;background:linear-gradient(145deg,#fff,#eaf0ff);color:#244166;border:1px solid #cad7ee;border-radius:22px;padding:20px;box-shadow:0 12px 40px #18395b35;}.zyro-account-pin-dialog::backdrop{background:#18365880}.zyro-account-pin-dialog h2{color:#254b8b!important;margin:0 0 10px}.zyro-account-pin-dialog p{line-height:1.45;margin:8px 0}.zyro-account-pin-dialog label{display:grid;gap:6px;margin:12px 0;font-weight:650}.zyro-account-pin-dialog input{box-sizing:border-box;width:100%;min-height:48px;padding:10px;border:1px solid #b7c9e6;border-radius:12px;background:white;color:#1e355c;font:inherit}.zyro-account-pin-dialog input[inputmode=numeric]{letter-spacing:.55em;text-align:center;font-size:23px}.zyro-account-pin-actions{display:grid;gap:8px;margin-top:12px}.zyro-account-pin-dialog button,.zyro-pin-recovery button{min-height:44px;border-radius:12px;padding:10px;font-weight:700;border:1px solid #bfd0ec;background:#e6eeff;color:#254778}.zyro-account-pin-dialog button[type=submit]{background:#305fae;color:white}.zyro-pin-recovery{display:grid;gap:7px;margin-top:10px}.zyro-pin-recovery[hidden]{display:none!important}';style.textContent+='#zyroRegistrationSecurity[hidden]{display:none!important}#zyroRegistrationSecurity{display:grid;gap:10px;text-align:left;min-width:0;margin:6px 0}#zyroRegistrationSecurity h3{margin:0;color:#315b9b!important;font-size:15px}#zyroRegistrationSecurity .field{margin:0}#zyroRegistrationSecurity input{letter-spacing:.28em}#zyroCredentialNotice{padding:12px;border:1px solid #b9d1ef;border-radius:14px;background:linear-gradient(140deg,#f7fbff,#e6eeff);color:#254166!important;text-align:left}#zyroCredentialNotice strong{font-size:13px;color:#24518c!important}#zyroCredentialNotice p{font-size:12px;line-height:1.55;margin:6px 0 0;color:#304d72!important}';document.head.append(style);
 createRegistrationPinFields();
 const box=document.createElement('div');box.className='zyro-pin-recovery';box.hidden=true;
 for(const [kind,label] of [['pin','Hai dimenticato il PIN?'],['password','Hai dimenticato la password?']]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>void action(()=>recoverAccountCredential(kind));box.append(b);
 }
 $('authForm').after(box);
 void api('/api/account-pin/config').then(r=>{accountPinEnabled=r.enabled===true;syncRegistrationPin();box.hidden=!accountPinEnabled;if(current?.me?.isAdmin&&adminLoaded)renderAdminUsers();}).catch(()=>{});
}
let zyroGoogleEnabled2096=false,zyroGoogleBusy2096=false;
function renderGoogleProfile2096(){
 const me=current?.me,name=$('profileName');if(!me||!name)return;
 let edit=$('zyroEditName2096');
 if(!edit){edit=document.createElement('button');edit.id='zyroEditName2096';edit.type='button';edit.className='zyro-profile-action2096';edit.textContent='Modifica nome';name.after(edit);
  edit.onclick=()=>void action(async()=>{
   const account=current?.me;if(!account)return;
   if(account.nameChangedAt&&Date.now()-account.nameChangedAt<7*86400e3)throw Error('Puoi modificare il nome dal '+new Date(account.nameChangedAt+7*86400e3).toLocaleDateString('it-IT')+'.');
   const values=await pinDialog('Modifica nome utente','Il tuo ID personale, le cerchie e l’abbonamento restano invariati. Puoi cambiare il nome una volta ogni 7 giorni.',[{key:'name',label:'Nuovo nome',type:'text',value:account.name,max:36}],'Salva modifiche');
   if(!values||current?.me?.id!==account.id)return;
   await post('/api/profile/name',{name:values.name});await refresh();toast('Nome aggiornato.');
  });
 }
 let google=$('zyroLinkGoogle2096');
 if(!google){google=document.createElement('button');google.id='zyroLinkGoogle2096';google.type='button';google.className='zyro-profile-action2096';$('profileEmail').after(google);google.onclick=()=>void action(()=>googleAccess2096('link'));}
 google.hidden=!zyroGoogleEnabled2096;google.disabled=!!me.googleLinked;
 google.textContent=me.googleLinked?'Google collegato ✓':'Collega account Google';
}
async function setupGoogleAccess2096(){
 const button=document.createElement('button');button.id='zyroGoogleAuth2096';button.type='button';button.className='zyro-google-action2096';button.hidden=true;
 button.innerHTML='<span aria-hidden="true">G</span> Continua con Google';
 $('authForm').after(button);button.onclick=()=>void action(()=>googleAccess2096('access'));
 try{const c=await api('/api/auth/google/config');zyroGoogleEnabled2096=c.enabled===true;button.hidden=!zyroGoogleEnabled2096;renderGoogleProfile2096();}catch{}
}
async function googleAccess2096(mode){
 if(zyroGoogleBusy2096||!zyroGoogleEnabled2096)return;
 zyroGoogleBusy2096=true;
 let ticket='',d=null,cancelled=false;
 const account=current?.me?.id;
 const close=()=>{if(d){if(d.open)d.close();d.remove();d=null;}};
 try{
  let payload={mode};
  if(mode==='link'){
   const fields=[{key:'password',label:'Password del tuo account'},...(current?.me?.accountPinConfigured?[{key:'pin',label:'PIN di sicurezza',pin:true}]:newPinFields())];
   const creds=await pinDialog('Collega Google','Conferma le credenziali del tuo account Zyro 360. Scegli su Google la stessa email del profilo.',fields,'Verifica');
   if(!creds||current?.me?.id!==account)return;
   payload={mode,...creds};
  }
  let started;
  try{started=await post('/api/auth/google/start',payload);}
  finally{delete payload.password;delete payload.pin;delete payload.pinConfirm;}
  ticket=started.ticket;
  const url=new URL(started.url);
  if(url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth')throw Error('Collegamento Google non valido.');
  d=document.createElement('dialog');d.className='zyro-account-pin-dialog';
  d.setAttribute('aria-label','Continua con Google');
  d.innerHTML='<h2>Continua con Google</h2><p>Apri Google nel browser, scegli il tuo account e torna qui per completare la procedura con il PIN.</p><a class="zyro-google-action2096" data-open-google rel="noopener noreferrer">Apri Google</a><p data-google-status role="status">In attesa della verifica…</p><button class="zyro-profile-action2096" type="button" data-cancel-google>Annulla</button>';
  const anchor=d.querySelector('[data-open-google]');anchor.href=url.href;
  // Android already opens non-Zyro URLs in the system browser. Never embed Google in WebView.
  anchor.target=hasZyroNativeBridge()?'_self':'_blank';
  const cancel=()=>{cancelled=true;close();};
  d.querySelector('[data-cancel-google]').onclick=cancel;
  d.addEventListener('cancel',e=>{e.preventDefault();cancel();});document.body.append(d);d.showModal();
  const deadline=Date.now()+Math.min(Number(started.expiresIn)||600000,600000);
  let result;
  while(!cancelled&&Date.now()<deadline){
   if(document.hidden){await new Promise(r=>setTimeout(r,1500));continue;}
   if(mode==='link'&&current?.me?.id!==account||mode==='access'&&current?.me)throw Error('Account cambiato. Riprova.');
   result=await post('/api/auth/google/status',{ticket});
   if(result.status==='verified')break;
   if(result.status==='failed')throw Error('Verifica Google annullata o non riuscita.');
   await new Promise(r=>setTimeout(r,2200));
  }
  if(cancelled)return;
  if(result?.status!=='verified')throw Error('Sessione Google scaduta. Riprova.');
  close();
  if(result.kind==='existing')throw Error('Email già registrata: accedi con password e PIN, poi collega Google dal profilo.');
  let credentials;
  if(result.kind==='register'){
   if(reservedRegistrationEmail(result.email))throw Error('Tipo di email non valida.');
   credentials=await pinDialog('Crea il tuo account Zyro 360','Email verificata: '+result.email+'. Imposta una password di sicurezza per il recupero e lo sblocco antifurto, e il PIN obbligatorio.',[
    {key:'name',label:'Nome visualizzato',type:'text',value:result.name,max:36},
    {key:'newValue',label:'Password di sicurezza (min. 10 caratteri)',new:true},
    {key:'confirmValue',label:'Conferma password',new:true},...newPinFields()
   ],'Registrati');
  }else{
   credentials=await pinDialog(result.kind==='link'?'Conferma collegamento Google':'Accedi con Google','Account Google verificato: '+result.email+'. Inserisci il PIN del tuo account Zyro 360.',[{key:'pin',label:'PIN di sicurezza (4 cifre)',pin:true}],'Conferma');
  }
  if(!credentials)return;
  if(result.kind==='register'){credentials.password=credentials.newValue;credentials.passwordConfirm=credentials.confirmValue;delete credentials.newValue;delete credentials.confirmValue;}
  try{await post('/api/auth/google/finish',{ticket,...credentials,device:currentDeviceInfo()});}
  finally{for(const key of Object.keys(credentials))delete credentials[key];}
  ticket='';
  if(mode==='link'){await refresh();toast('Google collegato al tuo account.');}
  else{const data=await api('/api/state');setState(data);connectSocket();closeProfileSettings();showView('home');showZyroTour2079();}
 }finally{
  close();if(ticket)void post('/api/auth/google/cancel',{ticket}).catch(()=>{});
  zyroGoogleBusy2096=false;
 }
}

function setMode(m){authMode=m;syncRegistrationPin();document.querySelectorAll('.auth-tab').forEach(b=>{const yes=b.dataset.mode===m;b.classList.toggle('active',yes);b.setAttribute('aria-selected',String(yes));});$('nameField').classList.toggle('hidden',m==='login');$('name').required=m==='register';$('password').autocomplete=m==='register'?'new-password':'current-password';$('authSubmit').innerHTML=m==='login'?'Entra nella tua cerchia <span>→</span>':'Crea il mio account <span>→</span>';}
// ZYRO 360 V14.2 — simple 2D cartography for browsers without WebGL or external JS libraries.
// Real raster tiles, requested via the existing authenticated /api/map-tile route.
// Map location is read from GPS; it is only sent to the server when the user opts into sharing.
const TILE_SIZE=256, DEFAULT_CENTER={lat:41.9,lon:12.5};
const ZYRO_MAP_MAX_ZOOM=18;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mapValidPoint=p=>p&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))&&Math.abs(Number(p.lat))<=85&&Math.abs(Number(p.lon))<=180;
const mapSafePoint=p=>[Number(p.lon),Number(p.lat)];
const worldWidth=z=>TILE_SIZE*2**z;
function toWorld(lat,lon,z){
  const safeLat=clamp(Number(lat),-85.051128,85.051128),f=Math.PI/180,s=Math.sin(safeLat*f);
  return {x:(Number(lon)+180)/360*worldWidth(z),y:(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*worldWidth(z)};
}
function fromWorld(x,y,z){const w=worldWidth(z);return {lat:Math.atan(Math.sinh(Math.PI*(1-2*clamp(y,0,w)/w)))*180/Math.PI,lon:(((x/w)%1+1)%1)*360-180};}
function mapStatus(message){setZyroTextIfChanged($('mapStatus'),message);}
function mapLink(){const link=$('mapOpenGoogle');if(!link)return;link.href=mapValidPoint(lastCoords)?`https://www.openstreetmap.org/?mlat=${encodeURIComponent(lastCoords.lat)}&mlon=${encodeURIComponent(lastCoords.lon)}#map=16/${encodeURIComponent(lastCoords.lat)}/${encodeURIComponent(lastCoords.lon)}`:'https://www.openstreetmap.org/';}
function mapShowFailure(message){$('mapUnavailable')?.classList.remove('hidden');if($('mapFailureText'))$('mapFailureText').textContent=message;mapStatus('Cartografia non raggiungibile. Il GPS continua a funzionare.');mapLink();}
function mapHideFailure(){$('mapUnavailable')?.classList.add('hidden');}
function clearMapTimers(){clearTimeout(stableLoadTimer);clearTimeout(stableRetryTimer);stableLoadTimer=null;stableRetryTimer=null;}
function removeStableMap(){stableBootId++;clearMapTimers();try{stableMap?.remove();}catch{}stableMap=null;stableMapState='idle';stableMarkers.clear();$('zyroVectorMap')?.replaceChildren();}
// One translucent glass arrow represents the actual GPS/course or permitted compass bearing.
// The translucent ring remains visible when heading is not supported by the device.
function updateGlassHeading(pin,heading){
 const arrow=pin.querySelector('.zyro-gl-arrow');if(!arrow)return;
 const valid=typeof heading==='number'&&Number.isFinite(heading);
 pin.classList.toggle('zyro-heading-unknown',!valid);
 // The angle is intentionally NOT wrapped: a 359°->1° turn must move only 2°.
 if(valid)arrow.style.transform=`rotate(${heading}deg)`;
}
// V15.1: the public profile photo is shown only for authenticated users and
// contacts whose locations the server has authorized in /api/state.
function usableMapAvatar(user){
 const s=user?.avatar;
 return typeof s==='string'&&s.length<=150000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)?s:null;
}
function updateMapAvatar(pin,user,isSelf){
 const src=usableMapAvatar(user),name=String(user?.name||'Contatto');
 const holder=pin.querySelector(isSelf?'.zyro-gl-core':'.zyro-atlas-initial');
 if(!holder)return;
 // Moving the map must not rebuild the photo; update only after profile changes.
 if(pin._zyroAvatar===src && pin._zyroAvatarName===name)return;
 pin._zyroAvatar=src;pin._zyroAvatarName=name;
 holder.replaceChildren();
 holder.classList.toggle('zyro-map-has-avatar',!!src);
 if(src){
  const img=document.createElement('img');img.className='zyro-map-profile-photo';
  img.src=src;img.alt='';img.draggable=false;img.decoding='async';
  holder.append(img);
 }else{
  const initial=document.createElement('b');initial.className='zyro-map-profile-initial';
  initial.textContent=initials(name);holder.append(initial);
 }
 pin.title=isSelf?`${name} — il tuo GPS`:`${name} — posizione condivisa`;
 pin.setAttribute('aria-label',pin.title);
}
// Keep the original name bubble and avatar; speed is a separate, non-interactive badge.
function updateContactSpeedBadge(pin,user,fixAt){
 const name=String(user.name||'Contatto').slice(0,22),tag=pin.querySelector('.zyro-atlas-contact-name');
 if(tag&&tag.textContent!==name)tag.textContent=name;
 let badge=pin.querySelector('.zyro-contact-speed-badge');
 if(user.speedAuthorized!==true){if(badge)badge.remove();return;}
 const k=user.speedKmh,valid=Number.isFinite(k)&&k>=0&&Number.isFinite(fixAt)&&Date.now()-fixAt<=15000;
 const value=valid?String(Math.round(k)):'—';
 if(!badge){
  badge=document.createElement('span');badge.className='zyro-contact-speed-badge';
  badge.style.cssText='position:absolute!important;left:calc(50% + 23px)!important;top:22px;transform:translateY(-50%)!important;width:34px!important;height:34px!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:0!important;border-radius:50%!important;border:2px solid #42f56b!important;background:radial-gradient(circle at 35% 20%,#263d35,#101b20 75%)!important;box-shadow:0 0 0 1px #e5ffe9,0 0 9px #27e95d8c!important;color:white!important;line-height:1!important;pointer-events:none!important;z-index:5!important;';
  const number=document.createElement('strong'),unit=document.createElement('small');
  number.className='zyro-contact-speed-value';number.style.cssText='font-size:13px!important;font-weight:800!important;line-height:1!important;color:#fff!important;';
  unit.textContent='km/h';unit.style.cssText='font-size:8px!important;font-weight:600!important;line-height:1.15!important;color:#e3f9e9!important;';
  badge.append(number,unit);pin.append(badge);
 }
 const avatar=pin.querySelector('.zyro-atlas-initial');
 if(avatar&&avatar.offsetHeight>0&&badge.dataset.anchor!=='set'){
  badge.style.setProperty('top',avatar.offsetTop+avatar.offsetHeight/2+'px','important');
  badge.style.setProperty('left',avatar.offsetLeft+avatar.offsetWidth+2+'px','important');
  badge.dataset.anchor='set';
 }
 if(badge.dataset.speedValue!==value){
  badge.dataset.speedValue=value;badge.querySelector('.zyro-contact-speed-value').textContent=value;
  badge.setAttribute('aria-label',valid?value+' km/h':'Velocità non disponibile');
 }
}
function stableMarker(isSelf,heading,user,alert=false){
 const name=String(user?.name|| (isSelf?'Tu':'Contatto'));
 const el=document.createElement('div');el.className=isSelf?'zyro-gl-location':'zyro-gl-contact';
 if(alert)el.classList.add('zyro-contact-alert');
 if(isSelf){
  const ring=document.createElement('span'),arrow=document.createElement('span'),core=document.createElement('span');
  ring.className='zyro-gl-ring';arrow.className='zyro-gl-arrow';core.className='zyro-gl-core';
  arrow.setAttribute('aria-hidden','true');
  arrow.innerHTML=`<svg viewBox="0 0 72 72" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="zyroGlassNavFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6ffff" stop-opacity=".72"/><stop offset=".48" stop-color="#5cd8ff" stop-opacity=".32"/><stop offset="1" stop-color="#098acc" stop-opacity=".17"/></linearGradient>
   <linearGradient id="zyroGlassNavFacet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff8ff" stop-opacity=".65"/><stop offset="1" stop-color="#24b8ff" stop-opacity=".08"/></linearGradient>
  </defs>
  <path d="M36 3 L55 56 Q56 60 52 58 L36 49 L20 58 Q16 60 17 56 Z" fill="url(#zyroGlassNavFill)" stroke="#e2ffff" stroke-opacity=".86" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M36 7 L36 48 L20 55 Z" fill="url(#zyroGlassNavFacet)"/>
  <path d="M36 8 L50 51" stroke="#ccfbff" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;
  el.append(ring,arrow,core);updateGlassHeading(el,heading);
 }else{
  const badge=document.createElement('span'),tag=document.createElement('span');
  badge.className='zyro-atlas-initial';tag.className='zyro-atlas-contact-name';
  tag.textContent=name.slice(0,22);el.append(badge,tag);
 }
 updateMapAvatar(el,user,isSelf);
 return el;
}
class ZyroRasterMap{
 constructor(container,center,zoom,onTile,onError){
  this.el=container;this.zoom=zoom;this.center={...center};this.tiles=new Map();this.onTile=onTile;this.onError=onError;
  this.failed=0;this.loaded=0;this.removed=false;this.pending=null;this.panPending=null;this.panDX=0;this.panDY=0;this.panOffsetX=0;this.panOffsetY=0;this.pointers=new Map();this.pinNodes=new Map();this.pinchStart=0;
  this.layer=document.createElement('div');this.layer.className='zyro-raster-tiles';this.panLayer=document.createElement('div');this.panLayer.className='zyro-map-pan-layer';Object.assign(this.panLayer.style,{position:'absolute',inset:'0',pointerEvents:'none',willChange:'transform'});
  this.pinLayer=document.createElement('div');this.pinLayer.className='zyro-raster-markers';
  this.routeLayer=document.createElementNS('http://www.w3.org/2000/svg','svg');
  this.routeLayer.setAttribute('aria-hidden','true');
  this.routeLayer.classList.add('zyro-journey-map-line');
  this.routeLine=document.createElementNS('http://www.w3.org/2000/svg','line');
  this.routeStart=document.createElementNS('http://www.w3.org/2000/svg','circle');
  this.routeEnd=document.createElementNS('http://www.w3.org/2000/svg','circle');
  this.routeStart.setAttribute('r','8');this.routeEnd.setAttribute('r','9');
  this.routeLayer.append(this.routeLine,this.routeStart,this.routeEnd);
  // Dedicated SVG overlay avoids Android WebView visibility/stacking problems
  // caused by moving the old HTML marker between map containers.
  const ns='http://www.w3.org/2000/svg';
  this.previewSvg=document.createElementNS(ns,'svg');
  this.previewSvg.setAttribute('aria-label','Destinazione selezionata');
  this.previewSvg.setAttribute('role','img');
  this.previewSvg.classList.add('zyro-destination-svg-layer');
  Object.assign(this.previewSvg.style,{
   position:'absolute',left:'0',top:'0',width:'100%',height:'100%',
   display:'none',overflow:'visible',pointerEvents:'none',zIndex:'50'
  });
  this.previewGroup=document.createElementNS(ns,'g');
  this.previewGroup.setAttribute('id','journeyDestinationSvgPin');
  const node=(tag,attrs)=>{
   const element=document.createElementNS(ns,tag);
   for(const [key,value] of Object.entries(attrs))element.setAttribute(key,String(value));
   return element;
  };
  this.previewGroup.append(
   node('circle',{cx:0,cy:0,r:27,fill:'#8a57e8','fill-opacity':'.19'}),
   node('circle',{cx:0,cy:0,r:17,fill:'#7850d9',stroke:'#fff','stroke-width':5}),
   node('circle',{cx:0,cy:0,r:8,fill:'#c7a2ff'}),
   node('rect',{x:-57,y:33,width:114,height:29,rx:15,fill:'#faf7ff',stroke:'#bea6ed','stroke-width':1}),
  );
  const caption=node('text',{x:0,y:52,'text-anchor':'middle',fill:'#452882','font-family':'Arial, sans-serif','font-size':13,'font-weight':700});
  caption.textContent='Destinazione';
  this.previewGroup.append(caption);
  this.previewSvg.append(this.previewGroup);
  this.panLayer.append(this.layer,this.routeLayer,this.pinLayer,this.previewSvg);this.el.replaceChildren(this.panLayer);
  // Render the confirmation pin in the outer map stacking context on Android.
  // Nested SVG layers can disappear behind WebView-composited map tiles.
  this.previewPin=null;
  const previewHost=this.el.closest('#liveMap');
  if(previewHost){
   const pin=document.createElement('div');
   pin.className='zyro-journey-preview-pin';
   pin.setAttribute('role','img');
   pin.setAttribute('aria-label','Destinazione selezionata');
   const dot=document.createElement('span');
   dot.className='zyro-journey-preview-pin-center';
   dot.setAttribute('aria-hidden','true');
   const label=document.createElement('span');
   label.className='zyro-journey-preview-pin-label';
   label.textContent='Destinazione';
   pin.append(dot,label);
   pin.style.display='none';
   pin.style.zIndex='90';
   previewHost.appendChild(pin);
   this.previewPin=pin;
  }
  this.onDown=e=>{if(e.pointerType==='mouse'&&e.button!==0)return;if(this.pointers.size===1)this.commitPan();this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pointers.size===2)this.pinchStart=0;try{this.el.setPointerCapture(e.pointerId);}catch{}e.preventDefault();};
  this.onMove=e=>{
   if(!this.pointers.has(e.pointerId))return;
   const prev=this.pointers.get(e.pointerId),next={x:e.clientX,y:e.clientY};this.pointers.set(e.pointerId,next);
   if(this.pointers.size===1){this.queuePan(next.x-prev.x,next.y-prev.y);}
   else if(this.pointers.size===2){
    const arr=[...this.pointers.values()],dist=Math.hypot(arr[0].x-arr[1].x,arr[0].y-arr[1].y);
    if(!this.pinchStart){this.pinchStart=dist;return;}
    if(dist>this.pinchStart*1.4){this.zoomTo(this.zoom+1);this.pinchStart=dist;}
    else if(dist<this.pinchStart/1.4){this.zoomTo(this.zoom-1);this.pinchStart=dist;}
   }
   e.preventDefault();
  };
  this.onUp=e=>{this.pointers.delete(e.pointerId);if(this.pointers.size<2)this.pinchStart=0;if(!this.pointers.size)this.commitPan();};
  this.onWheel=e=>{e.preventDefault();this.zoomTo(this.zoom+(e.deltaY<0?1:-1));};
  this.el.addEventListener('pointerdown',this.onDown);
  this.el.addEventListener('pointermove',this.onMove);
  this.el.addEventListener('pointerup',this.onUp);this.el.addEventListener('pointercancel',this.onUp);
  this.el.addEventListener('wheel',this.onWheel,{passive:false});
  this.resize();
  if(typeof ResizeObserver!=='undefined'){this.sizeObserver=new ResizeObserver(()=>this.resize());this.sizeObserver.observe(this.el);}
 }
 getZoom(){return this.zoom;}
 zoomTo(newZoom){
  this.commitPan();
  const z=clamp(Math.round(newZoom),2,ZYRO_MAP_MAX_ZOOM);
  if(z===this.zoom)return;
  this.zoom=z;
  // Keep the preceding tiles until the new zoom level is ready.
  // Clearing them immediately caused the white flashes visible on Android.
  this.schedule();
 }
 easeTo(opts){
  this.commitPan();
  if(opts.center&&opts.center.length===2)this.center={lon:Number(opts.center[0]),lat:Number(opts.center[1])};
  if(Number.isFinite(opts.zoom))this.zoom=clamp(Math.round(opts.zoom),2,ZYRO_MAP_MAX_ZOOM);
  this.schedule();
 }
 setStyle(){this.schedule();}
 shift(dx,dy){
  const p=toWorld(this.center.lat,this.center.lon,this.zoom),n=fromWorld(p.x-dx,p.y-dy,this.zoom);
  this.center=n;this.schedule();
 }
 queuePan(dx,dy){
  this.panDX+=dx;this.panDY+=dy;
  if(this.panPending!==null)return;
  this.panPending=requestAnimationFrame(()=>{
   this.panPending=null;if(this.removed)return;
   this.applyPendingPan();
   if(Math.abs(this.panOffsetX)>=128||Math.abs(this.panOffsetY)>=128)this.commitPan();
  });
 }
 applyPendingPan(){
  const moveX=this.panDX,moveY=this.panDY;this.panDX=0;this.panDY=0;
  if(!moveX&&!moveY)return;
  const p=toWorld(this.center.lat,this.center.lon,this.zoom);
  this.center=fromWorld(p.x-moveX,p.y-moveY,this.zoom);
  this.panOffsetX+=moveX;this.panOffsetY+=moveY;
  this.panLayer.style.transform='translate3d('+this.panOffsetX+'px,'+this.panOffsetY+'px,0)';
  if(this.previewPin){this.previewPin.style.marginLeft=this.panOffsetX+'px';this.previewPin.style.marginTop=this.panOffsetY+'px';}
 }
 commitPan(){
  if(this.panPending!==null){cancelAnimationFrame(this.panPending);this.panPending=null;}
  this.applyPendingPan();
  const moved=!!(this.panOffsetX||this.panOffsetY);
  if(!moved&&!this.panNeedsDraw)return;
  this.panOffsetX=0;this.panOffsetY=0;this.panLayer.style.transform='';
  if(this.previewPin){this.previewPin.style.marginLeft='';this.previewPin.style.marginTop='';}
  if(this.pending!==null){cancelAnimationFrame(this.pending);this.pending=null;}
  this.panNeedsDraw=false;this.draw();
 }
 resize(){
  const w=this.el.clientWidth,h=this.el.clientHeight;
  if(w<20||h<20)return; // Never replace a valid map viewport with hidden dimensions.
  this.viewportWidth=w;this.viewportHeight=h;this.schedule();
 }
 schedule(){
  if(this.removed||document.hidden||activeView!=='home')return;
  if((this.pointers&&this.pointers.size)||this.panOffsetX||this.panOffsetY){this.panNeedsDraw=true;return;}
  if(this.pending!==null)return;
  this.pending=requestAnimationFrame(()=>{this.pending=null;if(this.removed||document.hidden||activeView!=='home')return;if((this.pointers&&this.pointers.size)||this.panOffsetX||this.panOffsetY){this.panNeedsDraw=true;return;}this.panNeedsDraw=false;this.draw();});
 }
 clearTiles(){for(const img of this.tiles.values())img.remove();this.tiles.clear();}
 positionTile(img,left,top,w,h){
  const tileZoom=Number(img.dataset.zyroZ),scale=2**(this.zoom-tileZoom);
  if(scale<.25||scale>4)return false;
  const size=TILE_SIZE*scale;
  const world=worldWidth(this.zoom);
  let wx=Number(img.dataset.zyroX)*size;
  // Keep the projection close to the viewport across the date line.
  wx+=Math.round(((left+w/2)-(wx+size/2))/world)*world;
  const px=Math.round(wx-left),py=Math.round(Number(img.dataset.zyroY)*size-top);
  if(img._zyroSize!==size){img._zyroSize=size;img.style.width=`${size}px`;img.style.height=`${size}px`;}
  if(img._zyroLeft!==px){img._zyroLeft=px;img.style.left=`${px}px`;}
  if(img._zyroTop!==py){img._zyroTop=py;img.style.top=`${py}px`;}
  return px+size>-256&&px<w+256&&py+size>-256&&py<h+256;
 }
 draw(){
  if(this.removed)return;
  if(this.panOffsetX||this.panOffsetY){
   this.panOffsetX=0;this.panOffsetY=0;this.panLayer.style.transform='';
   if(this.previewPin){this.previewPin.style.marginLeft='';this.previewPin.style.marginTop='';}
  }
  const w=this.viewportWidth,h=this.viewportHeight;if(w<20||h<20)return;
  const center=toWorld(this.center.lat,this.center.lon,this.zoom),count=2**this.zoom;
  const left=center.x-w/2,top=center.y-h/2;
  const startX=Math.floor(left/TILE_SIZE)-1,endX=Math.floor((left+w)/TILE_SIZE)+1;
  const startY=Math.max(0,Math.floor(top/TILE_SIZE)-1),endY=Math.min(count-1,Math.floor((top+h)/TILE_SIZE)+1);
  const currentKeys=new Set();
  let required=0,ready=0;
  for(let yy=startY;yy<=endY;yy++)for(let xx=startX;xx<=endX;xx++){
   const key=`${this.zoom}/${xx}/${yy}`;currentKeys.add(key);
   let img=this.tiles.get(key);
   if(!img){
    img=document.createElement('img');img.className='zyro-raster-tile';img.alt='';img.draggable=false;img.decoding='async';
    img.dataset.zyroZ=String(this.zoom);img.dataset.zyroX=String(xx);img.dataset.zyroY=String(yy);
    img.dataset.zyroReady='0';img.style.visibility='hidden';
    img.onload=()=>{
     if(this.removed||!this.tiles.has(key))return;
     img.dataset.zyroReady='1';img.style.visibility='visible';
     this.loaded++;this.schedule();
    };
    img.onerror=()=>{
     if(this.removed||!this.tiles.has(key))return;
     img.dataset.zyroReady='error';img.style.visibility='hidden';
     this.failed++;
     if(this.loaded===0&&this.failed>=3)this.onError?.('Le immagini della mappa non arrivano dal server. Riprova o verifica la connessione.');
    };
    this.tiles.set(key,img);this.layer.appendChild(img);
    img.src=`/api/map-tile/${this.zoom}/${((xx%count)+count)%count}/${yy}.png`;
   }
   required++;
   if(img.dataset.zyroReady==='1')ready++;
   this.positionTile(img,left,top,w,h);
  }
  // Mark the initial map ready only after every visible tile is painted.
  if(required>0&&ready===required)this.onTile?.();
  // Previous level remains underneath until the replacement is ready.
  // Remove only off-screen/out-of-scale images while the new ones load.
  const canPrune=required>0&&ready===required;
  for(const [key,img] of this.tiles){
   if(currentKeys.has(key))continue;
   const inRange=this.positionTile(img,left,top,w,h);
   if(canPrune||!inRange||this.tiles.size>180){img.remove();this.tiles.delete(key);}
  }
  this.drawJourneyRoute(w,h,center);
  this.drawPins(w,h,center);
  this.drawPreviewDestination(w,h,center);
 }
 drawJourneyRoute(w,h,center){
  const approved=(current?.journeys||[]).find(j=>j.userId!==current.me.id &&
   j.response==='accepted' && ['active','late'].includes(j.status) &&
   mapValidPoint(j.currentPoint) && mapValidPoint(j.destinationPoint));
  const preview=$('journeyMapOverlay')&&!$('journeyMapOverlay').classList.contains('hidden');
  // During destination editing the dedicated purple center pin takes priority.
  if(preview||!approved){this.routeLayer.style.display='none';return;}
  this.routeLayer.style.display='';
  this.routeLayer.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const project=p=>{
   const pos=toWorld(p.lat,p.lon,this.zoom),world=worldWidth(this.zoom);
   let dx=pos.x-center.x;
   if(dx>world/2)dx-=world;
   if(dx< -world/2)dx+=world;
   return {x:w/2+dx,y:h/2+pos.y-center.y};
  };
  const from=project(approved.currentPoint),to=project(approved.destinationPoint);
  this.routeLine.style.display='';this.routeStart.style.display='';this.routeEnd.style.display='';
  this.routeLine.setAttribute('x1',String(from.x));this.routeLine.setAttribute('y1',String(from.y));
  this.routeLine.setAttribute('x2',String(to.x));this.routeLine.setAttribute('y2',String(to.y));
  this.routeStart.setAttribute('cx',String(from.x));this.routeStart.setAttribute('cy',String(from.y));
  this.routeEnd.setAttribute('cx',String(to.x));this.routeEnd.setAttribute('cy',String(to.y));
 }
 drawPreviewDestination(w,h,center){
  const previewOpen=!$('journeyMapOverlay').classList.contains('hidden');
  if(!previewOpen||!mapValidPoint(journeyMapCandidate)){
   this.previewSvg.style.display='none';
   if(this.previewPin)this.previewPin.style.display='none';
   return;
  }
  let x=w/2,y=h/2;
  // The searched place is a geographic marker, not a screen-space crosshair.
  // Users can pan/zoom without changing the accepted destination.
  if(journeyPreviewPositionLocked){
   const pos=toWorld(journeyMapCandidate.lat,journeyMapCandidate.lon,this.zoom);
   const world=worldWidth(this.zoom);
   let dx=pos.x-center.x;
   if(dx>world/2)dx-=world;
   if(dx< -world/2)dx+=world;
   x+=dx;y+=pos.y-center.y;
  }
  this.previewSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const visible=Number.isFinite(x)&&Number.isFinite(y)&&
   x>=-60&&x<=w+60&&y>=-60&&y<=h+60;
  if(this.previewPin){
   // HTML marker is painted above the whole map, never under Android tiles.
   this.previewPin.style.display=visible?'flex':'none';
   if(visible){
    this.previewPin.style.left=`${Math.round(x)}px`;
    this.previewPin.style.top=`${Math.round(y)}px`;
   }
   this.previewSvg.style.display='none';
  }else{
   // SVG fallback for standalone map instances, tests and older layouts.
   this.previewSvg.style.display=visible?'block':'none';
   if(visible)this.previewGroup.setAttribute('transform',`translate(${Math.round(x)} ${Math.round(y)})`);
  }
 }

 drawPins(w,h,center){
  if(!current)return;
  const places=[];for(const c of uniqueContacts())if(mapValidPoint(c.location))places.push({id:'contact:'+c.id,p:c.location,user:c,alert:!!c.sos,own:false});
  if(mapValidPoint(lastCoords))places.push({id:'me',p:lastCoords,user:current.me,own:true});
  const present=new Set();
  for(const p of places){
   const pos=toWorld(p.p.lat,p.p.lon,this.zoom);let dx=pos.x-center.x;const world=worldWidth(this.zoom);
   if(dx>world/2)dx-=world;if(dx< -world/2)dx+=world;
   const x=w/2+dx,y=h/2+pos.y-center.y;present.add(p.id);
   let pin=this.pinNodes.get(p.id);if(!pin){pin=stableMarker(p.own,p.p.heading,p.user,p.alert);pin.classList.add('zyro-raster-pin');this.pinNodes.set(p.id,pin);this.pinLayer.appendChild(pin);}
   const transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0) ${p.own?'translate(-50%,-50%)':'translate(-50%,-22px)'}`;
   const display=(x< -70||x>w+70||y< -70||y>h+70)?'none':'';
   if(pin._zyroMapTransform!==transform){pin._zyroMapTransform=transform;pin.style.transform=transform;}
   if(pin._zyroMapDisplay!==display){pin._zyroMapDisplay=display;pin.style.display=display;}
   if(pin.classList.contains('zyro-contact-alert')!==!!p.alert)pin.classList.toggle('zyro-contact-alert',!!p.alert);
   updateMapAvatar(pin,p.user,p.own);
   if(!p.own)updateContactSpeedBadge(pin,p.user,p.p.updatedAt);
   if(p.own)updateGlassHeading(pin,p.p.heading);
  }
  for(const [id,pin]of this.pinNodes)if(!present.has(id)){pin.remove();this.pinNodes.delete(id);}
 }
 remove(){
  this.removed=true;this.previewPin?.remove();this.sizeObserver?.disconnect();if(this.pending!==null)cancelAnimationFrame(this.pending);if(this.panPending!==null)cancelAnimationFrame(this.panPending);this.el.removeEventListener('pointerdown',this.onDown);this.el.removeEventListener('pointermove',this.onMove);this.el.removeEventListener('pointerup',this.onUp);this.el.removeEventListener('pointercancel',this.onUp);this.el.removeEventListener('wheel',this.onWheel);this.el.replaceChildren();this.tiles.clear();this.pinNodes.clear();this.pointers.clear();}
}
function syncStableMarkers(){stableMap?.schedule();}
function focusStableMap(lat,lon,zoom=16){if(!stableMap||!mapValidPoint({lat,lon}))return;stableMap.easeTo({center:[Number(lon),Number(lat)],zoom});}
function applyZyroTheme(next,persist=true){
 zyroTheme='light';document.documentElement.dataset.theme='light';
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#f6f9ff');
 for(const btn of document.querySelectorAll('[data-theme-choice]')){const selected=btn.dataset.themeChoice===zyroTheme;btn.classList.toggle('is-selected',selected);btn.setAttribute('aria-pressed',String(selected));}
 if(persist)try{localStorage.setItem(ZYRO_THEME_KEY,'light');}catch{}
 stableMap?.setStyle(zyroTheme);
}
function ensureStableMap(){
 if(!current||$('homeView').classList.contains('hidden'))return;
 requestHomeMapLocationOnce();
 if(stableMap){if(!stableMap.sizeObserver)stableMap.resize();return;}
 const el=$('zyroVectorMap');if(!el||el.clientWidth<20||el.clientHeight<20)return;
 const hint=current.me.sharing===true?homeGpsHint:null;
 const previewOpen=!$('journeyMapOverlay').classList.contains('hidden');
 // Avoid loading the country-wide fallback while an opted-in GPS acquires its first fix.
 if(current.me.sharing===true&&!hint&&!mapValidPoint(lastCoords)&&!geoPermissionBlocked&&window.ZyroAndroidLocationEnabled!==false&&!previewOpen&&!mapTracking){
  mapStatus(homeGpsWaitingStatus());return;
 }
 stableMapState='loading';mapHideFailure();mapStatus('Caricamento strade...');
 const initial=mapValidPoint(lastCoords)?{lat:lastCoords.lat,lon:lastCoords.lon}:(hint||DEFAULT_CENTER);
 const boot=++stableBootId;
 stableMap=new ZyroRasterMap(el,initial,(mapValidPoint(lastCoords)||hint)?16:5,()=>{
  if(boot!==stableBootId)return;
  if(stableMapState!=='ready'){stableMapState='ready';mapHideFailure();mapStatus(homeGpsWaitingStatus());renderMap();}
 },message=>{if(boot===stableBootId)mapShowFailure(message);});
 stableLoadTimer=setTimeout(()=>{if(stableMapState!=='ready'&&boot===stableBootId)mapShowFailure('Non arrivano le strade. Controlla la connessione e riprova.');},14000);
}
function renderMap(){
 if(!current||$('homeView').classList.contains('hidden'))return;
 mapLink();ensureStableMap();if(!stableMap)return;
 // Android installs its own Mapbox camera controller asynchronously and may
 // replace the previous map. A boolean from the previous renderer cannot
 // certify that the new renderer was centred.
 if(homeGpsCameraMap!==stableMap||homeGpsCameraOwner!==current.me.id){
  homeGpsCameraMap=stableMap;homeGpsCameraOwner=current.me.id;
  homeGpsCameraSource='';ownCentered=false;
 }
 syncStableMarkers();
 // Preview has priority over automatic GPS recentering. Otherwise a delayed
 // GPS update/tile reload can move the map away from the searched address,
 // leaving the geo-anchored violet marker outside the viewport.
 const previewOpen=!$('journeyMapOverlay').classList.contains('hidden');
 if(previewOpen&&mapValidPoint(journeyMapCandidate)){
  if(!journeyPreviewMapFocused){
   focusStableMap(journeyMapCandidate.lat,journeyMapCandidate.lon,16);
   journeyPreviewMapFocused=true;
  }
  return;
 }
 // Navigation and route planning retain exclusive camera control.
 const routeCameraBusy=!!(stableMap.nav?.target||stableMap.planner?.guiding||stableMap.planner?.choosing||stableMap.planner?.route||stableMap.route);
 if(mapValidPoint(lastCoords)){
  if(!routeCameraBusy&&(!ownCentered||homeGpsCameraSource!=='live')){
   focusStableMap(lastCoords.lat,lastCoords.lon,16);ownCentered=true;homeGpsCameraSource='live';
  }
  if(stableMapState==='ready')mapStatus(`GPS · precisione ±${Math.round(lastCoords.accuracy||0)} m`);
 }else if(current.me.sharing===true&&homeGpsHint&&!geoPermissionBlocked&&window.ZyroAndroidLocationEnabled!==false){
  // A cached camera is not a live GPS marker. Apply it separately to every
  // new renderer; the first real device fix replaces it, not the other way round.
  if(!routeCameraBusy&&(!ownCentered||homeGpsCameraSource!=='hint')){
   focusStableMap(homeGpsHint.lat,homeGpsHint.lon,16);ownCentered=true;homeGpsCameraSource='hint';
  }
  if(stableMapState==='ready')mapStatus(geolocationError||'Ultima posizione nota · GPS Ultra in aggiornamento…');
 }else if(current.me.sharing===true&&!geoPermissionBlocked){
  // Do not steal the initial self camera with a contact's location while GPS is acquiring.
  if(stableMapState==='ready')mapStatus(homeGpsWaitingStatus());
 }else if(!ownCentered){const c=uniqueContacts().find(u=>mapValidPoint(u.location));if(c&&!routeCameraBusy){focusStableMap(c.location.lat,c.location.lon,14);ownCentered=true;}if(stableMapState==='ready')mapStatus(homeGpsWaitingStatus());}
 else if(stableMapState==='ready')mapStatus(geoTrackingWanted()?homeGpsWaitingStatus():(geolocationError||'Posizione non attiva'));
}
function onOrientation(e){
  // Do not use relative alpha as magnetic north: Android often reports it as unstable.
  let raw=null;
  if(Number.isFinite(e.webkitCompassHeading)){
    if(Number.isFinite(e.webkitCompassAccuracy)&&e.webkitCompassAccuracy>45)return;
    raw=e.webkitCompassHeading;
  }else if((e.absolute===true||e.type==='deviceorientationabsolute')&&Number.isFinite(e.alpha)){
    // Account for screen rotation (portrait/landscape), if exposed by the browser.
    raw=360-e.alpha+(Number.isFinite(screen?.orientation?.angle)?screen.orientation.angle:0);
  }
  if(raw===null)return;
  const now=Date.now();
  if(now-headingMotion.lastSensorAt<45)return; // Cap incoming sensor updates (~22 Hz).
  headingMotion.lastSensorAt=now;
  acceptCompassReading(raw,now);
}
async function orientationPermission(){
  try{
    if(typeof window.DeviceOrientationEvent?.requestPermission==='function'){
      const granted=await window.DeviceOrientationEvent.requestPermission();if(granted!=='granted')return;
    }
    window.removeEventListener('deviceorientation',onOrientation);
    window.removeEventListener('deviceorientationabsolute',onOrientation);
    window.addEventListener('deviceorientation',onOrientation);
    window.addEventListener('deviceorientationabsolute',onOrientation);
  }catch{ /* Compass is optional. */ }
}
function renderPickControls(){
  if(!current)return;
  const contacts=uniqueContacts(), validIds=new Set(contacts.map(c=>c.id));
  for(const id of [...pickSelected])if(!validIds.has(id))pickSelected.delete(id);
  const pickRoot=$('pickRecipientsList');
  const pickHtml=contacts.length?contacts.map(c=>`<label><input type="checkbox" data-pickcontact="${escapeHtml(c.id)}" ${pickSelected.has(c.id)?'checked':''}><span>${escapeHtml(c.name)}</span></label>`).join(''):'<span class="empty-contacts">Prima aggiungi qualcuno a una cerchia.</span>';
  // User-selectable Pick Pocket recipients remain in place during unrelated
  // live-location and FCM updates; delegated change handler still works.
  if(pickRoot._zyroHtml!==pickHtml){pickRoot.innerHTML=pickHtml;pickRoot._zyroHtml=pickHtml;}
  $('pickRecipients').classList.toggle('hidden',!$('pickNotify').checked);
  $('pickPanel').classList.toggle('armed',pickArmed);
  $('pickPanel').classList.toggle('alarming',theftTriggered);
  setZyroTextIfChanged($('pickArm'),pickArmed?'Disattiva Pick Pocket':'Attiva Pick Pocket');
  $('pickArm').disabled=theftTriggered;
  $('pickSensitivity').disabled=pickArmed;
  $('pickNotify').disabled=pickArmed;
  pickRoot.querySelectorAll('input').forEach(el=>{if(el.disabled!==pickArmed)el.disabled=pickArmed;});
  const nativeStatus=window.ZyroNativeSafety;
  setZyroTextIfChanged($('pickStatus'),theftTriggered
    ?'🚨 Movimento sospetto rilevato. Inserisci la password nella schermata di allarme.'
    :pickArmed && isZyroNativeAvailable()
      ?nativeStatus?.running && nativeStatus?.pick
        ?'Protezione attiva anche in background e a schermo spento. Monitoraggio Android in esecuzione.'
        :'Attivazione non confermata. Controlla le autorizzazioni e le impostazioni batteria.'
      :pickArmed?'Protezione attiva con l’app aperta. Il monitoraggio può interrompersi quando l’app è in background.'
      :'Protezione disattivata. Attiva solo quando serve: il monitoraggio usa batteria e sensori.');
  renderNativeDiagnostic();
}
async function motionPermission(){
  if(!('DeviceMotionEvent' in window))throw Error('Questo telefono/browser non espone i sensori di movimento.');
  if(typeof window.DeviceMotionEvent.requestPermission==='function'){
    const p=await window.DeviceMotionEvent.requestPermission();
    if(p!=='granted')throw Error('Permesso sensori di movimento negato.');
  }
}
function motionListener(e){
  if(!pickArmed || theftTriggered || Date.now()-armTime<3500)return;
  motionSamples++;
  const a=e.acceleration; if(!a)return;
  const force=Math.hypot(a.x||0,a.y||0,a.z||0);
  const r=e.rotationRate;
  const turn=r?Math.max(Math.abs(r.alpha||0),Math.abs(r.beta||0),Math.abs(r.gamma||0)):0;
  const sensitivity=$('pickSensitivity').value;
  const high=sensitivity==='high'||sensitivity==='ultra';
  const ultra=sensitivity==='ultra';
  const strong=force>(ultra?11:(high?13:18)) &&
   (turn>(ultra?46:(high?60:100)) || force>(ultra?18:(high?20:27)));
  if(!strong)return;
  const now=Date.now();
  const gap=now-lastMotionAt;
  if(gap>1350)motionPeaks=0;
  if(gap>180){motionPeaks++;lastMotionAt=now;}
  if(force>(ultra?23:(high?25:31)) || (motionPeaks>=2 && turn>(ultra?46:(high?60:100))))void triggerTheft();
}
function startSiren(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    if(!sirenContext)sirenContext=new AC();
    sirenContext.resume().catch(()=>{});
    if(sirenOscillator)return;
    sirenOscillator=sirenContext.createOscillator();sirenGain=sirenContext.createGain();
    sirenOscillator.type='sawtooth';sirenOscillator.frequency.value=720;sirenGain.gain.value=.17;
    sirenOscillator.connect(sirenGain).connect(sirenContext.destination);sirenOscillator.start();
    let high=false;sirenTimer=setInterval(()=>{if(!sirenContext||!sirenOscillator)return;high=!high;sirenOscillator.frequency.setTargetAtTime(high?1230:670,sirenContext.currentTime,.045);navigator.vibrate?.(180);},340);
  }catch{toast('Sirena non disponibile nel browser.',true);}
}
function stopSiren(){
  clearInterval(sirenTimer);sirenTimer=null;
  if(sirenOscillator){try{sirenOscillator.stop();sirenOscillator.disconnect();}catch{}sirenOscillator=null;}
  if(sirenGain){try{sirenGain.disconnect();}catch{}sirenGain=null;}
  navigator.vibrate?.(0);
}
function showTheftOverlay(message){$('theftOverlay').classList.remove('hidden');$('theftMessage').textContent=message;}
function hideTheftOverlay(){$('theftOverlay').classList.add('hidden');$('theftPassword').value='';}
async function armPick(){
  if(theftTriggered)return;
  if(pickArmed){
    if(isZyroNativeAvailable())await nativeBackgroundSync({pick:false});
    pickArmed=false;window.removeEventListener('devicemotion',motionListener);
    updateGeo(null,current?.me?.sharing||!!current?.me?.sos||mapTracking);
    renderPickControls();toast('Pick Pocket disattivata.');return;
  }
  if(!current?.me?.premiumActive){showView('settings');openProfileSettings('premium');throw Error('Pick Pocket richiede un abbonamento ZYRO 360 attivo.');}
  if($('pickNotify').checked && !pickSelected.size)throw Error('Seleziona almeno un familiare o un amico da avvisare.');
  if(isZyroNativeAvailable()){
    const confirmed=confirm('Attiva Pick Pocket: il monitoraggio continuerà a schermo bloccato tramite una notifica Android. Movimenti bruschi possono creare falsi allarmi. Vuoi attivarlo?');
    if(!confirmed)return;
    savePick2118();await nativeBackgroundSync({pick:true});
    pickArmed=true;armTime=Date.now();renderPickControls();
    toast('Monitoraggio nativo richiesto. Controlla la notifica permanente di Zyro 360.');
    return;
  }
  // Safety mode must never claim armed protection from browser-only sensors.
  // Native FGS is required: browser motion events stop when Android suspends it.
  throw Error('Pick Pocket in background richiede l’app Android Zyro 360. Apri l’app installata dalla sua icona, non il sito nel browser.');
  // Autoplay permission is tied to this user gesture; still not guaranteed by every browser.
  try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){sirenContext ||= new AC();await sirenContext.resume();}}catch{}
  void orientationPermission();
  pickArmed=true;armTime=Date.now();motionSamples=0;motionPeaks=0;lastMotionAt=0;
  window.addEventListener('devicemotion',motionListener);
  updateGeo(null,true);renderPickControls();toast('Pick Pocket attivata. Muovi il telefono con prudenza: può generare falsi allarmi.');
  setTimeout(()=>{if(pickArmed && !theftTriggered && motionSamples===0)toast('Verifica se il browser concede l’accesso ai sensori; a schermo spento potrebbero non funzionare.',true);},7000);
}
async function triggerTheft(){
  if(!pickArmed || theftTriggered)return;
  theftTriggered=true;theftIsPending=true;pickArmed=false;
  window.removeEventListener('devicemotion',motionListener);
  showTheftOverlay('Movimento molto brusco rilevato. Potrebbe essere uno scippo (possibili falsi allarmi).');
  $('theftNetwork').textContent='Invio segnalazione in corso…';
  startSiren();renderPickControls();
  try{
    const recipients=$('pickNotify').checked?[...pickSelected]:[];
    const result=await post('/api/pickpocket/start',{recipients});
    $('theftNetwork').textContent=recipients.length?`Allarme inviato al server. Destinatari scelti: ${result.notifiedUsers}. Notifiche push non garantite.`:'Sirena locale attiva. Nessun contatto selezionato per l’avviso.';
    await refresh();
  }catch(e){$('theftNetwork').textContent='⚠ Invio non riuscito: '+e.message+'. Sirena locale attiva, i contatti potrebbero NON essere avvisati.';}
  finally{theftIsPending=false;}
}
async function stopTheft(){
  const password=$('theftPassword').value;
  if(!password)throw Error('Inserisci la password del tuo account per fermare l’allarme.');
  $('theftStop').disabled=true;
  try{
    await post('/api/pickpocket/stop',{password});
    // Server password verification must succeed BEFORE asking Android to stop the siren.
    if(hasZyroNativeBridge()){
      try{await zyroNativeRequest('theft-alarm-stop');}
      catch(error){console.warn('Impossibile fermare subito la sirena Android:',error.message);}
    }else if(window.ZyroAndroidSafetyBuild>=25){
      window.prompt('ZYRO360_THEFT_ALARM_STOP','');
    }
    theftTriggered=false;theftIsPending=false;stopSiren();hideTheftOverlay();
    await refresh();
    if(isZyroNativeAvailable())await nativeBackgroundSync({pick:false});
    renderPickControls();toast('Allarme antifurto terminato dal proprietario.');
  }finally{$('theftStop').disabled=false;}
}
async function previewSiren(){
  if(theftTriggered)return;
  startSiren();toast('Sirena attiva per 2 secondi. Nessun avviso inviato.');
  setTimeout(()=>{if(!theftTriggered)stopSiren();},2000);
}

function v15ContactsHtml(selected,tag){const contacts=uniqueContacts();
 return contacts.length?contacts.map(u=>`<label class="zyro-v15-contact"><input data-${tag}="${escapeHtml(u.id)}" type="checkbox" ${selected.has(u.id)?'checked':''}><span>${escapeHtml(u.name)}</span></label>`).join(''):'<p class="zyro-v15-note">Invita prima almeno una persona nella sezione Cerchie.</p>';
}
function v15Time(time){return Number.isFinite(time)?new Date(time).toLocaleString('it-IT',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}):'—';}
function renderV15(){if(!current)return;
 const me=current.me;
 const writeText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 writeText($('premiumStatus'),me.creatorPremium?'👑 Zyro Creator · Accesso completo a tutte le funzioni.':me.premiumActive?(me.premiumGiftLifetime?'Accesso gratuito a vita · tutte le funzioni attive.':`Abbonamento attivo fino al ${v15Time(me.premiumUntil)}.`):(current.billingReady?'Pagamento e rinnovo gestiti da Google Play.':'Acquisti al momento non disponibili.'));
 $('premiumStatus').classList.toggle('ok',!!me.premiumActive);
 renderBillingActions();
 for(const [container,selected,tag] of [['journeyRecipients',journeySelected,'journey-to'],['checkinRecipients',checkinSelected,'checkin-to']]){
  const root=$(container);const members=uniqueContacts();const signature=members.map(x=>x.id).join(',');
  if(root.dataset.members!==signature){root.dataset.members=signature;root.innerHTML=v15ContactsHtml(selected,tag);}
 }
 const j=me.journey,waitingJ=j?.status==='requested',onJ=!!(j&&['requested','active','late'].includes(j.status));
 const journeyOptions=$('zyroJourneyOptions');
 // While a trip is active, show its two stop actions immediately below the
 // section title. Do not leave them beneath the long destination form.
 if(journeyOptions.hidden!==onJ)journeyOptions.hidden=onJ;
 if(onJ&&journeyOptions.open)journeyOptions.open=false;
 $('journeyInactive').classList.toggle('hidden',onJ);
 $('journeyActive').classList.toggle('hidden',!onJ);
 // The owner's confirmed arrival remains visible after the active controls close.
 let arrivedBanner=$('journeyArrivedBanner2160');
 if(!arrivedBanner){arrivedBanner=document.createElement('div');arrivedBanner.id='journeyArrivedBanner2160';arrivedBanner.setAttribute('role','status');arrivedBanner.style.cssText='padding:15px;margin:12px 0;border-radius:17px;border:1px solid #b6e2d2;background:linear-gradient(135deg,#f3fff9,#d6f1e7);color:#176447;font-weight:700;line-height:1.5';$('journeyActive').insertAdjacentElement('afterend',arrivedBanner);}
 const arrived=j?.status==='arrived';if(arrivedBanner.hidden===arrived)arrivedBanner.hidden=!arrived;const arrivedDisplay=arrived?'block':'none';if(arrivedBanner.style.display!==arrivedDisplay)arrivedBanner.style.display=arrivedDisplay;
 writeText(arrivedBanner,arrived?'✓ Destinazione raggiunta · '+(j.arrivalSource==='gps'?'Arrivo rilevato automaticamente dal GPS':'Arrivo confermato')+(j.arrivedAt?' · '+v15Time(j.arrivedAt):''):'');
 const begin=$('journeyActivate2115');
 if(begin){begin.hidden=!waitingJ||!j.responseCounts?.accepted;begin.disabled=!waitingJ||!j.responseCounts?.accepted||journeyActionBusy2115;}
 $('journeyArrived').hidden=!!waitingJ;
 if(onJ){$('journeyStatus').textContent=waitingJ?(j.responseCounts?.accepted?'Richiesta accettata · puoi partire':j.responseCounts?.pending?'Richiesta inviata · in attesa di risposta':'Nessun destinatario ha accettato · annulla e riprova'):j.status==='late'?(j.autoSosTriggeredAt?'Orario scaduto · SOS creato':'Orario scaduto · SOS non attivato'):'Accompagnami attivo';$('journeyDetail').textContent=`Meta: ${j.destination}${j.dueAt?' · Arrivo previsto: '+new Date(j.dueAt).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}):''}${j.autoSosTriggeredAt?' · SOS creato per mancato arrivo'+(j.autoSosPushAccepted>0?' · Notifica accettata dal servizio, recapito non confermato':' · Notifica non confermata'):''}`;}
 const c=me.checkin,onC=c&&['requested','pending','late'].includes(c.status);
 $('checkinInactive').classList.toggle('hidden',!!onC);$('checkinActive').classList.toggle('hidden',!onC);
 $('checkinConfirm').hidden=c?.status==='requested';
 if(onC){$('checkinStatus').textContent=c.status==='requested'?'Richiesta inviata · in attesa di risposta':c.status==='late'?(c.autoSosTriggeredAt?'Check-in scaduto · SOS automatico attivato':'Check-in scaduto · SOS non attivato'):'Check-in attivo';$('checkinDetail').textContent=c.status==='requested'?'Il controllo di '+c.minutes+' min inizierà dopo la prima accettazione.':`Conferma prevista entro ${v15Time(c.dueAt)}.`;}
 const others=(current.journeys||[]).filter(x=>x.userId!==me.id);
 updateMarkupIfChanged($('journeyContactsStatus'),others.map(x=>{
  const pending=x.response==='pending' && ['requested','active','late'].includes(x.status);
  const accepted=x.response==='accepted' && ['requested','active','late'].includes(x.status);
  const route=accepted&&mapValidPoint(x.currentPoint)&&mapValidPoint(x.destinationPoint);
  const distance=route?Math.round(zyroJourneyMeters(x.currentPoint,x.destinationPoint)):null;
  const finished=['arrived','cancelled'].includes(x.status);
  return `<article class="zyro-journey-request"><div class="zyro-mode-feed-heading"><strong>🚶 ${escapeHtml(x.name)}: ${escapeHtml(x.destination)}</strong>${finished?`<button type="button" class="zyro-mode-dismiss" data-dismiss-mode="journey" data-dismiss-id="${escapeHtml(x.id)}" aria-label="Rimuovi accompagnamento concluso di ${escapeHtml(x.name)}">×</button>`:''}</div>
   <p>${pending?'Ti chiede di seguire il suo percorso. Accetta o rifiuta prima di vedere la posizione.':x.status==='arrived'?'Arrivo confermato':x.status==='cancelled'?'Percorso terminato':x.status==='requested'?'In attesa che il mittente avvii il viaggio':'In viaggio verso la destinazione'}</p>
   ${x.dueAt?`<p>Arrivo previsto: ${v15Time(x.dueAt)}. Se non conferma, il server tenterà un SOS automatico.</p>`:''}
   ${pending?`<div class="zyro-journey-request-actions"><button type="button" data-journey-answer="yes" data-journey-user="${escapeHtml(x.userId)}" data-journey-id="${escapeHtml(x.id)}">Accetta</button><button type="button" data-journey-answer="no" data-journey-user="${escapeHtml(x.userId)}" data-journey-id="${escapeHtml(x.id)}">Rifiuta</button></div>`:''}
   ${accepted?`<p>Accompagnamento accettato${distance!==null?' · Distanza in linea d’aria: '+(distance>=1000?(distance/1000).toFixed(1)+' km':distance+' m'):''}.</p><div class="zyro-journey-request-actions"><button type="button" data-journey-answer="no" data-journey-user="${escapeHtml(x.userId)}" data-journey-id="${escapeHtml(x.id)}">Smetti di seguire</button></div>`:''}
   ${route?`<div class="zyro-journey-request-actions"><button type="button" data-journey-map="${escapeHtml(x.userId)}">Guarda sulla mappa</button><a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(x.destinationPoint.lat+','+x.destinationPoint.lon)}" target="_blank" rel="noopener noreferrer">Apri navigazione stradale</a></div>`:''}
  </article>`;
 }).join(''));
 const checks=(current.checkins||[]).filter(x=>x.userId!==me.id);
 updateMarkupIfChanged($('checkinContactsStatus'),checks.map(x=>{
  const finished=['confirmed','cancelled'].includes(x.status);
  const status=x.status==='requested'?'In attesa di accettazione':x.status==='late'?(x.autoSosTriggeredAt?'Check-in scaduto · SOS automatico':'Check-in scaduto'):x.status==='confirmed'?'Confermato':x.status==='cancelled'?'Annullato':'Atteso '+v15Time(x.dueAt);
  return '<article class="zyro-v15-contact-status zyro-mode-feed-heading"><span>⌛ '+escapeHtml(x.name)+': '+escapeHtml(status)+'</span>'+
    (canAnswerCheckin2125(x)?checkinActions2125(x.userId,x.id):'')+(finished?'<button type="button" class="zyro-mode-dismiss" data-dismiss-mode="checkin" data-dismiss-id="'+escapeHtml(x.id)+'" aria-label="Rimuovi check-in concluso di '+escapeHtml(x.name)+'">×</button>':'')+'</article>';
 }).join(''));
}
function zyroJourneyMeters(a,b){
 const r=Math.PI/180,dlat=(b.lat-a.lat)*r,dlon=(b.lon-a.lon)*r;
 const q=Math.sin(dlat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dlon/2)**2;
 return 12742000*Math.atan2(Math.sqrt(q),Math.sqrt(1-q));
}
async function dismissCompletedMode(button){
 const type=button.dataset.dismissMode,id=button.dataset.dismissId;
 if(!['journey','checkin'].includes(type)||!id)throw Error('Elemento non valido.');
 await post('/api/modes/dismiss',{type,id});
 await refresh();
 toast('Elemento concluso rimosso dalla tua schermata.');
}
async function answerJourney(button){
 const yes=button.dataset.journeyAnswer==='yes';
 await post('/api/journey/respond',{userId:button.dataset.journeyUser,
  journeyId:button.dataset.journeyId,accept:yes});
 await refresh();
 toast(yes?'Richiesta accettata. Attendi l’avvio del viaggio.':'Accompagnamento non condiviso. Nessuna posizione del percorso visibile.');
}
let journeySearchSequence2110=0,journeyCandidate2115=null,journeyActionBusy2115=false;
function syncJourneyChoice2115(){const c=journeyCandidate2115,a=$('journeyConfirmAddress2115'),g=$('journeyConfirmGps2115');if(a)a.disabled=c?.kind!=='address';if(g)g.disabled=c?.kind!=='gps';}
function stageJourney2115(item,kind){if(!mapValidPoint(item))return;journeyCandidate2115={item,kind,owner:current?.me?.id};journeyTarget=null;journeyAddressChoice=null;$('journeyDestination').value='';$('journeyTargetInfo').textContent='Selezionato: '+String(item.label||'Posizione GPS')+' · conferma per continuare.';syncJourneyChoice2115();}
function commitJourney2115(kind){const c=journeyCandidate2115;if(!c||c.kind!==kind||c.owner!==current?.me?.id)throw Error('Cerca prima la destinazione.');if(kind==='gps'){const a=c.item.address||{};for(const [id,value] of [['journeyStreet',a.street],['journeyCity',a.city],['journeyPostal',a.postcode]])$(id).value=value||'';}confirmJourneyAddress2110(c.item);journeyCandidate2115=null;syncJourneyChoice2115();$('journeyAddressResults').hidden=true;}
async function journeyGps2115(){requireFamilyPlan();const seq=++journeySearchSequence2110,who=current?.me?.id,button=$('journeyUseCurrent2109');journeyCandidate2115=null;journeyTarget=null;journeyAddressChoice=null;$('journeyDestination').value='';$('journeyAddressResults').hidden=true;syncJourneyChoice2115();button.disabled=true;$('journeyFindAddress').disabled=true;$('journeyTargetInfo').textContent='Ricerca posizione GPS…';try{const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,()=>no(Error('GPS non disponibile. Controlla i permessi.')),{enableHighAccuracy:true,maximumAge:0,timeout:15000}));if(seq!==journeySearchSequence2110||who!==current?.me?.id)return;if(!Number.isFinite(p.coords.accuracy)||p.coords.accuracy>50)throw Error('Posizione poco precisa. Riprova all’aperto.');const item={lat:p.coords.latitude,lon:p.coords.longitude,label:'Posizione GPS · indirizzo non disponibile'};try{const a=await zyroNativeRequest('position-reverse-2109',item);if(a?.ok&&a.address){item.address=a.address;item.label=[a.address.street,a.address.city,a.address.postcode].filter(Boolean).join(', ')||item.label;}}catch{}if(seq===journeySearchSequence2110&&who===current?.me?.id)stageJourney2115(item,'gps');}catch(e){if(seq===journeySearchSequence2110){$('journeyTargetInfo').textContent=e.message;throw e;}}finally{if(seq===journeySearchSequence2110){button.disabled=false;$('journeyFindAddress').disabled=false;}}}
async function activateJourney2115(){const j=current?.me?.journey;if(j?.status!=='requested'||!j.responseCounts?.accepted||journeyActionBusy2115)return;journeyActionBusy2115=true;$('journeyActivate2115').disabled=true;try{await post('/api/journey/activate',{journeyId:j.id});await refresh();toast('Accompagnami avviato.');}finally{journeyActionBusy2115=false;renderV15();}}
function confirmJourneyAddress2110(item){
 if(!mapValidPoint(item))return;
 journeyAddressChoice=item;journeyTarget={lat:Number(item.lat),lon:Number(item.lon)};
 $('journeyTargetInfo').textContent='Destinazione confermata: '+String(item.label||'Indirizzo selezionato');
 $('journeyDestination').value=String(item.label||[$('journeyStreet').value.trim(),$('journeyCity').value.trim()].join(', ')).slice(0,70);
 $('journeyViewMap').disabled=false;
}
async function searchJourneyAddress(){
 const street=$('journeyStreet').value.trim(),city=$('journeyCity').value.trim(),postal=$('journeyPostal').value.trim();
 if(street.length<4||city.length<2)throw Error('Inserisci via, numero civico e città prima della ricerca.');
 const seq=++journeySearchSequence2110,owner=current?.me?.id,button=$('journeyFindAddress'),root=$('journeyAddressResults');
 button.disabled=true;$('journeyUseCurrent2109').disabled=true;journeyCandidate2115=null;syncJourneyChoice2115();button.textContent='Ricerca in corso…';root.hidden=false;root.textContent='Ricerca indirizzo…';
 journeyAddressChoice=null;journeyTarget=null;$('journeyViewMap').disabled=true;$('journeyTargetInfo').textContent='Scegli un indirizzo dai risultati.';
 try{
 let result=null;
 // Android's on-device geocoder is available from the trusted, origin-bound
 // bridge. It avoids requiring a separate hosted geocoding subscription.
 if(typeof hasZyroNativeBridge==='function' && hasZyroNativeBridge() &&
    typeof zyroNativeRequest==='function'){
  try {
   const native=await zyroNativeRequest('journey-geocode',{street,city,postcode:postal});
   if(native?.ok && Array.isArray(native.results) && native.results.length)
    result={items:native.results};
  } catch {}
 }
 if(!result)result=await post('/api/journey/geocode',{street,city,postal});
 if(seq!==journeySearchSequence2110||current?.me?.id!==owner||street!==$('journeyStreet').value.trim()||city!==$('journeyCity').value.trim()||postal!==$('journeyPostal').value.trim())return;
 journeyAddressResults=(Array.isArray(result.items)?result.items:[]).filter(p=>mapValidPoint(p)).slice(0,5);
 // Search results are never confirmed until the user explicitly selects one.
 $('journeyTargetInfo').textContent='Scegli la destinazione.';
 root.innerHTML=journeyAddressResults.length
  ?'<strong>Risultati · seleziona e premi Conferma percorso</strong>'+journeyAddressResults.map((item,index)=>`<button type="button" data-journey-address-index="${index}" aria-pressed="false">${escapeHtml(item.label||'Indirizzo trovato')}</button>`).join('')
  :'<p>Indirizzo non trovato. Controlla i dati o usa la posizione attuale.</p>';
 }catch(error){if(seq===journeySearchSequence2110){root.textContent='Ricerca non riuscita. Riprova oppure usa la posizione attuale.';throw error;}}
 finally{if(seq===journeySearchSequence2110){button.disabled=false;$('journeyUseCurrent2109').disabled=false;button.textContent='Cerca percorso';}}
}

function positionJourneyPreviewDialog(){
 const panel=$('journeyMapOverlay');
 if(!panel||panel.classList.contains('hidden'))return;
 const sosActions=document.querySelector('#homeView .zyro-command-row');
 if(!sosActions)return;
 const top=sosActions.getBoundingClientRect().top;
 if(!Number.isFinite(top)||top<=0)return;
 // Keep this small confirmation directly ABOVE the GPS/SOS button row.
 const bottom=Math.ceil(window.innerHeight-top+12);
 panel.style.setProperty('--zyro-journey-panel-bottom',`${Math.max(110,bottom)}px`);
}
function openJourneyMapPreview(point,locked=true){
 if(!mapValidPoint(point)){toast('Scegli una destinazione valida prima di aprire la mappa.',true);return;}
 journeyMapCandidate={lat:Number(point.lat),lon:Number(point.lon)};
 journeyPreviewPositionLocked=locked;
 journeyPreviewMapFocused=false;
 $('journeyMapTitle').textContent='Scegli la destinazione';
 $('journeyMapHint').textContent=locked?'Controlla il punto indicato e premi Conferma.':'Sposta la mappa: il puntatore indica il centro. Premi Conferma quando è corretto.';
 showView('home');
 const overlay=$('journeyMapOverlay');overlay.classList.remove('hidden');overlay.setAttribute('aria-hidden','false');
 // Render the violet destination using a dedicated SVG layer above the tiles,
 // never reparent a CSS-hidden HTML element.
 positionJourneyPreviewDialog();
 requestAnimationFrame(()=>{
  // The Home view becomes measurable on the next frame.
  renderMap();
  stableMap?.drawPreviewDestination?.(
   stableMap.viewportWidth,stableMap.viewportHeight,
   stableMap&&toWorld(stableMap.center.lat,stableMap.center.lon,stableMap.zoom)
  );
  positionJourneyPreviewDialog();
 });
 $('journeyPreviewCancel').focus();
 stableMap?.schedule();
}
function closeJourneyMapPreview(savePoint){
 const point=journeyPreviewPositionLocked ? journeyMapCandidate : (stableMap?.center||journeyMapCandidate);
 const overlay=$('journeyMapOverlay');overlay.classList.add('hidden');overlay.setAttribute('aria-hidden','true');
 if(stableMap?.previewSvg)stableMap.previewSvg.style.display='none';
 if(stableMap?.previewPin)stableMap.previewPin.style.display='none';
 if(savePoint){
  if(!mapValidPoint(point))throw Error('La mappa non ha un punto valido. Riprova.');
  journeyTarget={lat:Number(point.lat),lon:Number(point.lon)};
  $('journeyTargetInfo').textContent='✓ Destinazione confermata'+(journeyPreviewPositionLocked&&journeyAddressChoice?.label?' · '+journeyAddressChoice.label:' sulla mappa');
  if(journeyPreviewPositionLocked&&journeyAddressChoice){$('journeyDestination').value=String(journeyAddressChoice.label||[$('journeyStreet').value.trim(),$('journeyCity').value.trim()].join(', ')).slice(0,70);}
  else{$('journeyDestination').value='Destinazione sulla mappa';journeyAddressChoice=null;}
  toast('Punto sulla mappa confermato. Ora scegli un contatto e invia la richiesta.');
 }
 journeyMapCandidate=null;
 journeyPreviewPositionLocked=false;
 journeyPreviewMapFocused=false;
 stableMap?.schedule();
 showView('modes');
 $('zyroJourneyOptions').open=true;
 requestAnimationFrame(()=>$('journeyPanel').scrollIntoView({block:'start',behavior:'auto'}));
}
const journeyTransportChoices2159=[['foot','A piedi','🚶'],['car','In auto','🚗'],['bike','Bicicletta','🚲'],['bus','Autobus','🚌'],['train','Treno','🚆'],['plane','Aereo','✈']];
let journeyTransportOwner2159='',journeyTransportMode2159='';
function installJourneyTransport2159(){
 const host=$('journeyInactive'),anchor=$('journeyDestination');if(!host||!anchor)return;
 let box=$('zyroJourneyTransport2159');if(!box){box=document.createElement('section');box.id='zyroJourneyTransport2159';box.innerHTML='<strong>Con quale mezzo viaggi?</strong><small>Il contatto vedrà la tua scelta nella chat.</small><div class="zjt2159-grid" role="group" aria-label="Mezzo di trasporto"></div>';anchor.insertAdjacentElement('afterend',box);const grid=box.querySelector('.zjt2159-grid');for(const [v,label,icon] of journeyTransportChoices2159){const b=document.createElement('button');b.type='button';b.dataset.mode=v;b.setAttribute('aria-pressed','false');const ico=document.createElement('span');ico.setAttribute('aria-hidden','true');ico.textContent=icon;const copy=document.createElement('span');copy.textContent=label;b.append(ico,copy);b.addEventListener('click',()=>{if(current?.me?.id!==journeyTransportOwner2159)return;journeyTransportMode2159=v;installJourneyTransport2159();});grid.append(b);}}
 const owner=current?.me?.id||'';if(owner!==journeyTransportOwner2159){journeyTransportOwner2159=owner;journeyTransportMode2159='';}
 for(const b of box.querySelectorAll('button[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===journeyTransportMode2159));
 if(!$('zjt2159-css')){const style=document.createElement('style');style.id='zjt2159-css';style.textContent='#journeyPanel #zyroJourneyTransport2159{display:grid;gap:8px;margin:12px 0;padding:13px;border:1px solid #d5d9ef;border-radius:17px;background:linear-gradient(140deg,#f6f9ff,#ece9fa);color:#354879}#zyroJourneyTransport2159 small{font-size:12px;color:#53658e}#zyroJourneyTransport2159 .zjt2159-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}html[data-theme] body #appScreen #zyroJourneyTransport2159 button[data-mode]{display:flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;padding:9px 5px!important;min-height:44px!important;margin:0!important;border-radius:12px!important;font-size:13px!important;font-weight:700!important;background:#fff!important;color:#425184!important;-webkit-text-fill-color:#425184!important;border:1px solid #d5d9ed!important;box-shadow:none!important}html[data-theme] body #appScreen #zyroJourneyTransport2159 button[aria-pressed=true]{background:linear-gradient(125deg,#526cc7,#805ac9)!important;color:white!important;-webkit-text-fill-color:white!important;border-color:transparent!important}#zyroJourneyTransport2159 button span{color:inherit!important;-webkit-text-fill-color:inherit!important}';document.head.append(style);}
}
window.addEventListener('zyro:presence-state',installJourneyTransport2159);
async function v15JourneyStart(){
 requireFamilyPlan();
 installJourneyTransport2159();
 const transportMode=journeyTransportMode2159;if(!journeyTransportChoices2159.some(x=>x[0]===transportMode))throw Error('Scegli il mezzo con cui viaggerai.');
 const destination=$('journeyDestination').value.trim(),recipients=[...journeySelected];if(!recipients.length)throw Error('Scegli almeno un contatto.');
 const etaInput=$('journeyDueAt');
 const dueAt=etaInput.value?new Date(etaInput.value).getTime():null;
 if(dueAt!==null&&(!Number.isSafeInteger(dueAt)||dueAt<Date.now()+5*60000||dueAt>253402300799999))
  throw Error('Scegli una data e un orario di arrivo validi, almeno 5 minuti da adesso.');
 if(!journeyTarget||!destination)throw Error('Prima cerca e conferma il percorso oppure la posizione attuale.');
 if(journeyActionBusy2115)return;journeyActionBusy2115=true;$('journeyStart').disabled=true;
 try{const result=await post('/api/journey/start',{destination,recipients,transportMode,destinationPoint:journeyTarget,...(dueAt===null?{}:{dueAt})});
 await refresh();
 if(result.ok){journeyTransportMode2159='';installJourneyTransport2159();}
 if(result.ok&&current?.me?.journey&&['requested','active','late'].includes(current.me.journey.status)){
  $('journeyActive').scrollIntoView({block:'start',behavior:'smooth'});
 }
 toast(result.ok?'Richiesta inviata in chat. Attendi l’accettazione, poi premi Avvia accompagnami.':'Richiesta non inviata.');}finally{journeyActionBusy2115=false;$('journeyStart').disabled=false;renderV15();}
}
async function v15JourneyEnd(arrived){if(!confirm(arrived?'Confermi di essere arrivato a destinazione?':'Vuoi annullare il percorso? I contatti che lo seguono saranno avvisati.'))return;const id=current?.me?.journey?.id;await post('/api/journey/end',{arrived,journeyId:id});++journeySearchSequence2110;journeyCandidate2115=null;syncJourneyChoice2115();journeyTarget=null;journeyAddressChoice=null;journeyAddressResults=[];$('journeyAddressResults').hidden=true;$('journeyAddressResults').replaceChildren();$('journeyViewMap').disabled=true;['journeyStreet','journeyCity','journeyPostal'].forEach(id=>$(id).value='');$('journeyDueAt').value='';updateZyroDueTrigger();$('journeyTargetInfo').textContent='Nessuna meta GPS impostata';$('journeyDestination').value='';journeySelected.clear();$('journeyRecipients').querySelectorAll('input').forEach(input=>input.checked=false);await refresh();toast(arrived?'Arrivo confermato nel server.':'Percorso terminato. Per ripartire crea una nuova richiesta.');}
async function v15CheckinStart(){requireFamilyPlan();if(!checkinSelected.size)throw Error('Scegli almeno un destinatario.');await post('/api/checkin/start',{minutes:Number($('checkinMinutes').value),recipients:[...checkinSelected]});await refresh();toast('Richiesta Check-in inviata in chat. Il controllo inizierà alla prima accettazione.');}
async function v15CheckinEnd(confirmed){await post('/api/checkin/end',{confirmed});await refresh();toast(confirmed?'Check-in confermato.':'Check-in annullato.');}

// ZYRO V16: one right-side settings drawer for every account. Existing controls
// are MOVED (not cloned), preserving all event handlers and behavior.
let activeSettingsPane=null;
let profileMenuLastFocus=null;
function setupProfileSettings(){
 const host=$('zyroSettingsPanels');
 const permissionPanel=document.createElement('section');
 permissionPanel.className='zyro-permission-panel';
 permissionPanel.innerHTML=`
 <p class="zyro-permission-lead">Scegli quali funzioni autorizzare sul tuo telefono. I permessi non attivano automaticamente la condivisione della posizione o del microfono.</p>
 <div class="zyro-permission-stack">
  <section class="zyro-permission-card" aria-label="Notifiche">
   <div class="zyro-permission-top"><span class="zyro-permission-icon" aria-hidden="true">🔔</span><div class="zyro-permission-head"><h4>Notifiche</h4><p>Messaggi, richieste SOS e avvisi importanti.</p></div></div>
   <p id="zyroNotifState" class="zyro-permission-state" data-state="pending" role="status">Controllo delle notifiche…</p>
   <button type="button" class="zyro-permission-action" data-zyro-permission="notifications">Verifica notifiche</button>
   <button type="button" class="zyro-permission-secondary" data-zyro-permission="reconnect">Riprova collegamento</button>
   <button type="button" class="zyro-permission-secondary" data-zyro-permission="testpush">🔔 Invia notifica di prova a questo telefono</button>
  </section>
  <section class="zyro-permission-card" aria-label="Posizione GPS">
   <div class="zyro-permission-top"><span class="zyro-permission-icon" aria-hidden="true">📍</span><div class="zyro-permission-head"><h4>Posizione GPS</h4><p>Trova la tua posizione e condividila solo quando decidi tu.</p></div></div>
   <p id="zyroGpsState" class="zyro-permission-state" data-state="pending" role="status">Permesso GPS da verificare.</p>
   <button type="button" class="zyro-permission-action" data-zyro-permission="location">Verifica posizione</button>
  </section>
  <section class="zyro-permission-card" aria-label="Microfono SOS">
   <div class="zyro-permission-top"><span class="zyro-permission-icon" aria-hidden="true">🎙️</span><div class="zyro-permission-head"><h4>Microfono SOS</h4><p>Autorizza il microfono. L’audio si avvia solo durante un SOS, con una tua conferma.</p></div></div>
   <p id="zyroMicState" class="zyro-permission-state" data-state="pending" role="status">Autorizzazione da verificare.</p>
   <button type="button" class="zyro-permission-action" data-zyro-permission="microphone">Verifica microfono</button>
  </section>
  <section class="zyro-permission-card" aria-label="Sensori Pick Pocket">
   <div class="zyro-permission-top"><span class="zyro-permission-icon" aria-hidden="true">🛡️</span><div class="zyro-permission-head"><h4>Sensori Pick Pocket</h4><p>Nell’app Android Pick Pocket rileva movimenti sospetti anche in background e a schermo spento, con il servizio di protezione attivo e i permessi necessari. Controlla che le impostazioni batteria consentano il funzionamento in background.</p></div></div>
   <p id="zyroSensorState" class="zyro-permission-state" data-state="pending" role="status">Autorizza i sensori per attivare la funzione.</p>
   <button type="button" class="zyro-permission-action" data-zyro-permission="sensors">Verifica sensori</button>
  </section>
 </div>
 <p class="zyro-permission-footer">Le autorizzazioni sono gestite da Android. Se hai negato un permesso, puoi riattivarlo dalle impostazioni del telefono. Zyro 360 non sostituisce i servizi di emergenza.</p>`;
 const candidates={
  permissions:permissionPanel,
  quickSos:$('zyroQuickSosSettings'),
  help:$('zyroHelp'), premium:$('premiumPanel'),
  emergency:[...document.querySelectorAll('#settingsView .panel')].find(x=>x.querySelector('h2')?.textContent.trim()==='Numeri di emergenza'),
  notifications:$('pushButton')?.closest('.panel'),
  privacy:[...document.querySelectorAll('#settingsView .panel')].find(x=>x.querySelector('h2')?.textContent.trim()==='La tua privacy'),
  reports:document.querySelector('#settingsView .zyro-report-panel'),
  admin:$('zyroAdminPanel'),
  deletion:$('deleteAccountPanel'),
  logout:$('logoutButton')?.closest('.panel')
 };
 const titles={inviteFriend:'Invita un amico',quickSos:'SOS rapido',help:'Come funziona ZYRO 360',premium:'Abbonamenti',emergency:'Numeri di emergenza',invitees:'Persone invitate',permissions:'Abilita permessi',notifications:'Notifiche SOS',privacy:'Privacy',reports:'Segnala un utente',admin:'Centro amministratore',deletion:'Elimina account',logout:'Esci dall’account'};
 for(const [key,title] of Object.entries(titles)){
   const pane=document.createElement('section');pane.className='zyro-settings-pane';pane.dataset.pane=key;pane.hidden=true;
   if(key==='invitees'){
      const info=document.createElement('p');info.className='setting-description';
      info.textContent='Da qui puoi decidere chi e cosa vuoi abilitare della tua cerchia.';
      pane.append(info);
      const list=document.createElement('div');list.id='savedInvitees';list.className='zyro-saved-invitees';pane.append(list);
   } else if(key==='inviteFriend'){buildInviteFriend2164(pane);}
   else if(candidates[key])pane.append(candidates[key]);
   host.append(pane);
 }
 // The personal ID is a central part of the profile, not buried in settings.
 const idCard=$('copyMyId')?.closest('.panel');
 const photoEditor=document.querySelector('#settingsView .profile-photo-editor');
 if(idCard && photoEditor)photoEditor.after(idCard);
 $('profileMore').addEventListener('click',()=>openProfileSettings());
 $('profileSettingsClose').addEventListener('click',closeProfileSettings);
 $('profileSettingsBackdrop').addEventListener('click',closeProfileSettings);
 $('settingsDrawerBack').addEventListener('click',()=>showProfileSettingsMenu());
 document.querySelectorAll('[data-settings-target]:not([data-settings-target="inviteFriend"])').forEach(button=>button.addEventListener('click',()=>showProfileSettingsPane(button.dataset.settingsTarget)));
 positionInviteFriend2164();
 // Older Android layouts move their fixed menu items after page startup.
 // Reinsert the invitation immediately after the subscription card if that happens.
 const inviteMenu=$('zyroSettingsMenu');
 if(inviteMenu){new MutationObserver(()=>{positionInviteFriend2164();}).observe(inviteMenu,{childList:true});}
 window.addEventListener('zyro:android-resume',positionInviteFriend2164);
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape' && $('profileSettingsDrawer').classList.contains('is-open')){e.preventDefault();closeProfileSettings();}
   if(e.key==='Tab' && $('profileSettingsDrawer').classList.contains('is-open')){
      const focusables=[...$('profileSettingsDrawer').querySelectorAll('button:not([disabled]):not(.hidden),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x=>x.getClientRects().length);
      if(!focusables.length)return;
      const first=focusables[0],last=focusables[focusables.length-1];
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
   }
 });
}
function openProfileSettings(pane){
 if(!current)return;
 if(activeView!=='settings')showView('settings');
 profileMenuLastFocus=document.activeElement;
 const d=$('profileSettingsDrawer');d.inert=false;d.classList.add('is-open');d.setAttribute('aria-hidden','false');
 $('profileSettingsBackdrop').classList.add('is-open');$('profileMore').setAttribute('aria-expanded','true');
 document.body.classList.add('zyro-settings-open');
 if(pane)showProfileSettingsPane(pane);else showProfileSettingsMenu();
 $('profileSettingsClose').focus({preventScroll:true});
}
function showProfileSettingsMenu(){
 const wasDetail=activeSettingsPane!==null&&!$('zyroSettingsDetail').hidden;
 positionInviteFriend2164();
 activeSettingsPane=null;delete $('profileSettingsDrawer').dataset.section;$('zyroSettingsMenu').hidden=false;$('zyroSettingsDetail').hidden=true;
 document.querySelectorAll('.zyro-settings-pane').forEach(x=>{if(!x.hidden)x.hidden=true;});
 if(wasDetail)cancelZyroScreenMotion();
}

function permissionState(id,value,state='pending'){
 const node=$(id);if(node){setZyroTextIfChanged(node,value);if(node.dataset.state!==state)node.dataset.state=state;}
}
// WebView's navigator.permissions.query('geolocation') may say "prompt"
// despite Android having granted location. Keep native permission and a
// real GPS fix as separate signals; never overwrite verified success.
let zyroLocationFix=null;
function isNativeZyro(){
 return window.ZyroAndroidPush?.platform==='android';
}
async function refreshPermissionStates(){
 const hasNative=isNativeZyro();
 if(hasNative){
   const granted=window.ZyroAndroidNotificationEnabled===true;
   const status=window.ZyroFCMStatus||{};
   const tokenOk=typeof window.ZyroAndroidPush?.token==='string' && window.ZyroAndroidPush.token.length>60;
   let info=granted?'Android: notifiche abilitate ✓':'Android: notifiche disattivate';
   if(granted){
     info+=status.connected?' · Collegato ✓':' · Non collegato';
   }
   permissionState('zyroNotifState',info,granted&&status.connected?'on':granted?'pending':'off');
   const b=document.querySelector('[data-zyro-permission="notifications"]');
   if(b)b.textContent=granted?'Notifiche Android attive ✓':'Abilita notifiche';
   const re=document.querySelector('[data-zyro-permission="reconnect"]');
   if(re){re.hidden=!granted || !!status.connected || !!status.registering || !tokenOk;re.disabled=!tokenOk;}
   const test=document.querySelector('[data-zyro-permission="testpush"]');
   if(test){test.hidden=!granted;test.disabled=!granted || !status.connected;}
   const mic=window.ZyroAndroidMicrophoneEnabled;
   permissionState('zyroMicState',mic===true?'Permesso microfono concesso ✓':mic===false?'Permesso microfono non concesso':'Verifica il permesso microfono',mic===true?'on':mic===false?'off':'pending');
 }else{
   const permission=typeof Notification!=='undefined'?Notification.permission:'unsupported';
   permissionState('zyroNotifState',permission==='granted'?'Notifiche browser autorizzate ✓':'Notifiche browser non ancora attive',permission==='granted'?'on':'off');
   permissionState('zyroMicState','Autorizzazione microfono da verificare','pending');
   document.querySelector('[data-zyro-permission="reconnect"]')?.setAttribute('hidden','');
   document.querySelector('[data-zyro-permission="testpush"]')?.setAttribute('hidden','');
 }
 if(hasNative){
   const allowed=window.ZyroAndroidLocationEnabled;
   const precise=window.ZyroAndroidLocationFineEnabled===true;
   const gpsButton=document.querySelector('[data-zyro-permission="location"]');
   if(allowed===true){
     permissionState('zyroGpsState',
       zyroLocationFix
         ? 'GPS autorizzato ✓ · Posizione verificata ✓ (circa '+Math.round(zyroLocationFix.accuracy)+' m).'
         : 'GPS Android autorizzato ✓'+(precise?' · Posizione precisa':' · Posizione approssimativa')+'. Premi per verificare il rilevamento.',
       'on');
     if(gpsButton)gpsButton.textContent='Verifica posizione GPS';
   }else if(allowed===false){
     zyroLocationFix=null;
     permissionState('zyroGpsState','Permesso posizione non concesso. Tocca per autorizzarlo su Android.','off');
     if(gpsButton)gpsButton.textContent='Abilita posizione';
   }else{
     // The updated web app may load inside an older APK before its native
     // permission bridge is installed. Never trap users on "in corso".
     permissionState('zyroGpsState',
       zyroLocationFix
         ?'GPS verificato ✓ · Posizione rilevata e non condivisa automaticamente.'
         :'Tocca «Verifica posizione» per controllare GPS e autorizzazione Android.',
       zyroLocationFix?'on':'pending');
   }
 }else if(navigator.permissions?.query){
   try{
     const location=await navigator.permissions.query({name:'geolocation'});
     const granted=location.state==='granted'||Boolean(zyroLocationFix);
     permissionState('zyroGpsState',granted
       ?zyroLocationFix?'GPS verificato ✓ · Posizione rilevata.':'Posizione autorizzata ✓'
       :location.state==='denied'?'Posizione negata: modifica le autorizzazioni del browser.':'Posizione da autorizzare.',
       granted?'on':location.state==='denied'?'off':'pending');
   }catch{
     permissionState('zyroGpsState',zyroLocationFix?'GPS verificato ✓':'Tocca Verifica posizione per controllare il permesso.',zyroLocationFix?'on':'pending');
   }
 }else{
   permissionState('zyroGpsState',zyroLocationFix?'GPS verificato ✓':'Tocca Verifica posizione per controllare il permesso.',zyroLocationFix?'on':'pending');
 }
}
async function handleZyroPermission(type){
 if(type==='notifications'){
   if(isNativeZyro()){
     window.prompt('ZYRO360_REQUEST_NOTIFICATIONS_NATIVE','');
     await new Promise(resolve=>setTimeout(resolve,400));
     window.dispatchEvent(new Event('zyro:force-fcm-register'));
   }else{
     await enablePush();
   }
 }else if(type==='reconnect'){
   if(!isNativeZyro())return;
   window.dispatchEvent(new Event('zyro:force-fcm-register'));
   toast('Verifica del collegamento richiesta.');
 }else if(type==='testpush'){
   if(!isNativeZyro())throw Error('Questa prova è disponibile nell’app Android.');
   const result=await post('/api/push/android/test-self',{});
   if(Number(result.accepted||0)>0)
     toast('Test inviato. Controlla la notifica e il suono sul telefono.');
   else throw Error('La notifica di prova non è stata accettata. Verifica il collegamento.');
 }else if(type==='location'){
   if(!navigator.geolocation)throw Error('GPS non disponibile su questo dispositivo.');
   const button=document.querySelector('[data-zyro-permission="location"]');
   if(button){button.disabled=true;button.textContent='Controllo GPS in corso…';}
   try{
     const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(
       resolve,reject,{enableHighAccuracy:false,timeout:15000,maximumAge:0}));
     zyroLocationFix={accuracy:Number.isFinite(pos.coords.accuracy)?pos.coords.accuracy:0,at:Date.now()};
     permissionState('zyroGpsState','Posizione rilevata ✓ · non condivisa automaticamente.','on');
   }catch(e){
     zyroLocationFix=null;
     if(e?.code===1)throw Error('Posizione non autorizzata. Abilitala in Android → Impostazioni → App → Zyro 360 → Autorizzazioni → Posizione.');
     if(e?.code===3)throw Error('GPS: tempo scaduto. Attiva la posizione del telefono, prova all’aperto e ripeti.');
     throw Error('Impossibile rilevare la posizione. Controlla il GPS del telefono e riprova.');
   }finally{
     if(button){button.disabled=false;button.textContent='Verifica posizione GPS';}
   }
 }else if(type==='microphone'){
   if(isNativeZyro()){
     const reply=window.prompt('ZYRO360_REQUEST_MIC_PERMISSION_NATIVE','');
     if(reply!=='zyro-native')throw Error('Aggiorna l’APK per gestire il permesso microfono.');
     toast('Controlla la richiesta del microfono mostrata da Android.');
   }else{
     if(!navigator.mediaDevices?.getUserMedia)throw Error('Microfono non supportato dal browser.');
     const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
     stream.getTracks().forEach(t=>t.stop());
     permissionState('zyroMicState','Microfono autorizzato ✓ — audio SOS non avviato.','on');
   }
 }else if(type==='sensors'){
   if(typeof DeviceMotionEvent==='undefined'){
     permissionState('zyroSensorState','Sensori movimento non disponibili su questo dispositivo.','off');
     return;
   }
   if(typeof DeviceMotionEvent.requestPermission==='function'){
     const response=await DeviceMotionEvent.requestPermission();
     if(response!=='granted'){
       permissionState('zyroSensorState','Sensori movimento non autorizzati.','off');return;
     }
   }
   permissionState('zyroSensorState','Controllo dei sensori in corso…','pending');
   const sensorButton=document.querySelector('[data-zyro-permission="sensors"]');
   if(sensorButton)sensorButton.disabled=true;
   await new Promise(resolve=>{
     let finished=false;
     const onMotion=e=>{
       if(finished)return;
       if(e.accelerationIncludingGravity || e.acceleration){
         finished=true;
         permissionState('zyroSensorState',isZyroNativeAvailable()?'Sensori disponibili ✓ — nell’app Android Pick Pocket funziona anche in background e a schermo spento, con la protezione attiva.':'Sensori disponibili ✓ — per Pick Pocket in background e a schermo spento usa l’app Android.','on');
         window.removeEventListener('devicemotion',onMotion);
         clearTimeout(timer);
         resolve();
       }
     };
     window.addEventListener('devicemotion',onMotion);
     const timer=setTimeout(()=>{
       if(finished)return;
       finished=true;window.removeEventListener('devicemotion',onMotion);
       permissionState('zyroSensorState','Nessun dato ricevuto: muovi delicatamente il telefono e riprova.','off');
       resolve();
     },4500);
   });
   if(sensorButton)sensorButton.disabled=false;
 }
 await refreshPermissionStates();
}

const zyroInvitePlay2164='https://play.google.com/store/apps/details?id=com.zyro360.app';
function positionInviteFriend2164(){
 const menu=$('zyroSettingsMenu'),host=$('zyroSettingsPanels');
 if(!menu||!host)return false;
 const premium=menu.querySelector('[data-settings-target="premium"]');
 let card=menu.querySelector('[data-settings-target="inviteFriend"]');
 if(!card){
  card=document.createElement('button');card.type='button';card.dataset.settingsTarget='inviteFriend';
  card.innerHTML='<span class="zyro-settings-glyph"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M19 8v8m-4-4h8"/></svg></span><span>Invita un amico<small>Condividi Zyro 360 con chi vuoi</small></span><b>›</b>';
  menu.append(card);
 }
 if(!card.dataset.inviteBound2165){card.dataset.inviteBound2165='1';card.addEventListener('click',()=>showProfileSettingsPane('inviteFriend'));}
 if(card.hidden)card.hidden=false;if(card.classList.contains('hidden'))card.classList.remove('hidden');if(card.hasAttribute('aria-hidden'))card.removeAttribute('aria-hidden');
 if(card.style.display==='none')card.style.removeProperty('display');
 if(premium&&premium.nextElementSibling!==card)premium.after(card);
 if(!host.querySelector('[data-pane="inviteFriend"]')){
  const pane=document.createElement('section');pane.className='zyro-settings-pane';pane.dataset.pane='inviteFriend';pane.hidden=true;buildInviteFriend2164(pane);host.append(pane);
 }
 return true;
}
function inviteFriendMessage2164(){
 return 'Scopri Zyro 360: resta in contatto con le persone a cui tieni e scopri le funzioni di sicurezza.\nGoogle Play: '+zyroInvitePlay2164;
}
async function shareInviteFriend2164(){
 const message=inviteFriendMessage2164();
 if(hasZyroNativeBridge()){
  try{const response=await zyroNativeRequest('share-text',{text:message});if(response.result==='chooser-opened')return;}catch{}
 }
 if(typeof navigator.share==='function'){
  try{await navigator.share({title:'Invita un amico · Zyro 360',text:message});return;}catch(error){if(error?.name==='AbortError')return;}
 }
 await copyInvite(message,'Invito copiato. Incollalo nella chat o nel social che preferisci.');
}
function buildInviteFriend2164(pane){
 const icons={
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M19 9v8m-4-4h8"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4m-6.6 7 6.6 4"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>',
  play:'<path d="M5 4v16l14-8Z"/>',
  shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m9 12 2 2 4-4"/>'
 };
 const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
 const root=document.createElement('div');root.className='zyro-invite2166';
 const hero=document.createElement('section');hero.className='zyro-invite-hero2166';
 hero.innerHTML='<div class="zyro-invite-art2168" aria-hidden="true"><svg width="224" height="96" viewBox="0 0 224 96" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="zyroInviteHalo2168" x1="20" y1="0" x2="204" y2="96" gradientUnits="userSpaceOnUse"><stop stop-color="#C9F0F6"/><stop offset="1" stop-color="#DCD4FF"/></linearGradient><linearGradient id="zyroInvitePerson2168" x1="28" y1="30" x2="192" y2="85" gradientUnits="userSpaceOnUse"><stop stop-color="#37A7C9"/><stop offset="1" stop-color="#7563CB"/></linearGradient><linearGradient id="zyroInviteShield2168" x1="90" y1="32" x2="136" y2="82" gradientUnits="userSpaceOnUse"><stop stop-color="#7064D4"/><stop offset="1" stop-color="#147C9F"/></linearGradient></defs><ellipse cx="112" cy="49" rx="91" ry="43" fill="url(#zyroInviteHalo2168)" opacity=".68"/><ellipse cx="112" cy="85" rx="70" ry="5" fill="#6F82BE" opacity=".12"/><g class="zyro-invite-friend2168"><circle cx="65" cy="30" r="13" fill="#F9FDFF" stroke="#4299BF" stroke-width="2.5"/><path d="M37 73V64C37 50 48 44 65 44S93 50 93 64V73Q65 83 37 73Z" fill="url(#zyroInvitePerson2168)" stroke="#fff" stroke-width="2"/><path d="M76 58L93 62" stroke="#F7FCFF" stroke-width="4" stroke-linecap="round"/></g><g class="zyro-invite-friend2168 zyro-invite-friend-right2168"><circle cx="159" cy="30" r="13" fill="#F9FDFF" stroke="#7766C5" stroke-width="2.5"/><path d="M131 73V64C131 50 142 44 159 44S187 50 187 64V73Q159 83 131 73Z" fill="url(#zyroInvitePerson2168)" stroke="#fff" stroke-width="2"/><path d="M148 58L131 62" stroke="#F7FCFF" stroke-width="4" stroke-linecap="round"/></g><g class="zyro-invite-shield2168"><path d="M112 32L137 41V57C137 71 124 80 112 86C100 80 87 71 87 57V41L112 32Z" fill="url(#zyroInviteShield2168)" stroke="#fff" stroke-width="2.5"/><path d="M101 58L109 66L124 50" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><g class="zyro-invite-spark2168" stroke="#6F67C8" stroke-width="2" stroke-linecap="round"><path d="M108 12V24M102 18H114M28 34V42M24 38H32M195 18V28M190 23H200"/></g></svg></div><span class="zyro-invite-eyebrow2166">ZYRO 360</span><h2>Più vicini, più protetti.</h2><p>Invita le persone a cui tieni a scoprire Zyro 360.</p>';
 const share=document.createElement('button');share.type='button';share.className='zyro-invite-primary2166';share.innerHTML=icon('share')+'<span>Condividi invito</span><span class="zyro-invite-arrow2166" aria-hidden="true">›</span>';for(const el of [share,...share.querySelectorAll('span,svg')]){el.style.setProperty('color','#ffffff','important');el.style.setProperty('-webkit-text-fill-color','#ffffff','important');}share.querySelector('svg')?.style.setProperty('stroke','#ffffff','important');share.addEventListener('click',()=>void action(shareInviteFriend2164));hero.append(share);
 const social=document.createElement('p');social.className='zyro-invite-social2166';social.textContent='WhatsApp · Telegram · Social · SMS';hero.append(social);
 const links=document.createElement('section');links.className='zyro-invite-links2166';
 const title=document.createElement('h3');title.textContent='Link da condividere';links.append(title);
 function linkRow({kind,label,url,subtitle,buttonLabel,feedback}){
  const row=document.createElement('div');row.className='zyro-invite-link2166';
  const glyph=document.createElement('span');glyph.className='zyro-invite-linkicon2166';glyph.innerHTML=icon(kind);
  const info=document.createElement('div');info.className='zyro-invite-linktext2166';
  const name=document.createElement('strong');name.textContent=label;
  const text=document.createElement('small');text.textContent=subtitle;
  const address=document.createElement('small');address.className='zyro-invite-url2166';address.textContent=url;
  info.append(name,text,address);
  const copy=document.createElement('button');copy.type='button';copy.className='zyro-invite-copy2166';copy.setAttribute('aria-label',buttonLabel);copy.innerHTML=icon('copy')+'<span>Copia</span>';copy.addEventListener('click',()=>void action(()=>copyInvite(url,feedback)));
  row.append(glyph,info,copy);return row;
 }
 links.append(linkRow({kind:'play',label:'Google Play',url:zyroInvitePlay2164,subtitle:'Scarica l’app Android',buttonLabel:'Copia link',feedback:'Link Google Play copiato.'}));
 const note=document.createElement('div');note.className='zyro-invite-note2166';note.innerHTML=icon('shield')+'<div><strong>La tua privacy è protetta</strong><p>Condividere l’invito non condivide la tua posizione e non aggiunge automaticamente contatti alla cerchia.</p><small>La disponibilità su Google Play dipende dalla pubblicazione dell’app.</small></div>';
 root.append(hero,links,note);pane.append(root);
}
// Single subscription entry: the installed Android app owns the Play purchase UI.
function prepareSubscriptionView2195(){
 const panel=$('premiumPanel');if(!panel||panel.dataset.single2195)return;
 const details=$('zyroPlanOptions'),button=panel.querySelector('[data-billing-open]'),status=$('premiumStatus'),help=$('premiumDetails'),helpBody=$('zyroPlanHelp'),emergency=panel.querySelector('a[href="tel:112"]');
 if(!details||!button||!status||!help||!helpBody||!emergency)return;
 panel.dataset.single2195='1';
 panel.classList.remove('zyro-v15-panel','zyro-plans');
 details.className='zyro-sub-content2196';details.open=true;
 const summary=details.querySelector('summary');summary.hidden=true;
 // Retain original purchase, help and status nodes and their event handlers.
 button.className='zyro-sub-action2196';status.className='zyro-sub-status2196';
 help.className='zyro-sub-help2196';help.replaceChildren(document.createTextNode('Informazioni sul piano '));
 const sign=document.createElement('span');sign.setAttribute('aria-hidden','true');sign.textContent='＋';help.append(sign);
 helpBody.className='zyro-sub-helpbody2196';helpBody.textContent='Un unico piano mensile include tutte le modalità indicate. Gli acquisti e i rinnovi sono gestiti da Google Play; puoi annullare il rinnovo in qualsiasi momento. Le protezioni richiedono i permessi Android e il consenso previsti. L’audio SOS richiede il permesso microfono. Zyro 360 non sostituisce i servizi di emergenza.';
 emergency.className='zyro-sub-emergency2196';emergency.textContent='Emergenza? Chiama il 112';
 const hero=document.createElement('div');hero.className='zyro-sub-hero2196';
 hero.innerHTML='<div class="zyro-sub-herohead2196"><div><small>PIANO UNICO · TUTTO INCLUSO</small><h2>Proteggi chi ami.</h2><p>Più sicurezza per te e la tua cerchia.</p></div><div class="zyro-sub-shield2196" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 21 7v5c0 5-5 8-9 10-4-2-9-5-9-10V7l9-4Z"/><path d="m8 12 3 3 5-6"/></svg></div></div><div class="zyro-sub-price2196"><strong>2,99 €</strong><span> / mese</span></div>';
 const title=document.createElement('h3');title.className='zyro-sub-heading2196';title.textContent='Tutto quello che include';
 const rows=[
 ['sos','<path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>','Protezione SOS','Manuale, rapido, Shake in background, Back Tap compatibile, navigazione e audio con consenso.'],
 ['theft','<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 18h4m-5-8 2 2 4-4"/>','Pick Pocket avanzata','Antifurto, blocco locale, squillo e blocco remoto autorizzato.'],
 ['places','<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>','I miei luoghi','Avvisi di entrata e uscita dai luoghi salvati.'],
 ['journey','<circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 19h8a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h8"/>','Accompagnami','Condividi il viaggio e gli avvisi di arrivo.'],
 ['check','<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>','Check-in','Conferma di stare bene; SOS in caso di mancata conferma.']
 ];
 const list=document.createElement('div');list.className='zyro-sub-list2196';
 for(const [kind,svg,name,desc] of rows){
   const row=document.createElement('div');row.className='zyro-sub-row2196';
   row.innerHTML='<span class="zyro-sub-icon2196 zyro-sub-'+kind+'2196" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+svg+'</svg></span><div class="zyro-sub-copy2196"><strong>'+name+'</strong><p>'+desc+'</p></div>';
   list.append(row);
 }
 const free=document.createElement('div');free.className='zyro-sub-free2196';free.innerHTML='<strong>✓ Sempre gratuite</strong><p>Mappa, posizione condivisa, cerchie e chat.</p>';
 const footer=document.createElement('div');footer.className='zyro-sub-footer2196';
 const payment=document.createElement('p');payment.className='zyro-sub-payment2196';payment.textContent='Pagamento tramite Google Play · Rinnovo automatico fino alla disdetta.';
 footer.append(button,payment,help,helpBody,emergency);
 details.replaceChildren(summary,hero,status,title,list,free,footer);
 panel.replaceChildren(details);
 const style=document.createElement('style');style.id='zyro-subscription-flat2196';style.textContent=`
 html[data-theme] body #profileSettingsDrawer[data-section="premium"]{background:linear-gradient(155deg,#f9fcff,#f0edff)!important;padding:14px!important;box-sizing:border-box!important;overflow-y:auto!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] :is(#zyroSettingsDetail,#zyroSettingsPanels,.zyro-settings-pane[data-pane="premium"]){padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;width:100%!important;max-width:none!important;min-width:0!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] .zyro-drawer-top{margin:0 0 6px!important;padding:0!important;background:transparent!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] #zyroSettingsTitle{font-size:20px!important;color:#293d70!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] #settingsDrawerBack{padding:7px 0!important;margin:0!important;color:#42669c!important;background:transparent!important;border:0!important;box-shadow:none!important;font-size:12px!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] #settingsDrawerHeading{font-size:18px!important;line-height:1.2!important;margin:9px 0 13px!important;color:#293d70!important}
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] #premiumPanel[data-single2195],
 html[data-theme] body #profileSettingsDrawer[data-section="premium"] #premiumPanel[data-single2195] #zyroPlanOptions{display:block!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;width:100%!important;max-width:none!important;min-width:0!important;box-sizing:border-box!important;color:#263c70!important}
 html body #premiumPanel[data-single2195] #zyroPlanOptions>summary{display:none!important}
 #premiumPanel[data-single2195] *{box-sizing:border-box}
 html[data-theme] body #premiumPanel[data-single2195] .zyro-sub-hero2196{padding:16px!important;margin:0 0 12px!important;border-radius:20px!important;border:1px solid #c8d9f4!important;background:linear-gradient(125deg,#d9f3ff 0%,#e0dbff 100%)!important;box-shadow:none!important;color:#293e77!important}
 #premiumPanel[data-single2195] .zyro-sub-herohead2196{display:flex;align-items:center;gap:8px;justify-content:space-between}
 #premiumPanel[data-single2195] .zyro-sub-herohead2196>div:first-child{min-width:0;flex:1}
 #premiumPanel[data-single2195] .zyro-sub-herohead2196 small{display:block;font-size:9px!important;letter-spacing:.8px;font-weight:700;color:#4d66a1!important;margin-bottom:6px}
 #premiumPanel[data-single2195] .zyro-sub-herohead2196 h2{font-size:21px!important;line-height:1.16!important;font-weight:750!important;letter-spacing:-.5px;margin:0!important;color:#263d77!important}
 #premiumPanel[data-single2195] .zyro-sub-herohead2196 p{font-size:12px!important;line-height:1.4!important;margin:5px 0 0!important;color:#50658f!important}
 #premiumPanel[data-single2195] .zyro-sub-shield2196{flex:0 0 49px;width:49px;height:49px;display:grid;place-items:center;border-radius:15px;background:linear-gradient(145deg,#2aa3e0,#8d70e7);color:white;box-shadow:0 4px 12px #647bd330}
 #premiumPanel[data-single2195] .zyro-sub-shield2196 svg{width:29px;height:29px}
 #premiumPanel[data-single2195] .zyro-sub-price2196{display:flex;align-items:baseline;gap:5px;border-top:1px solid #b5c8e8;margin-top:12px;padding-top:10px;color:#263d77!important}
 #premiumPanel[data-single2195] .zyro-sub-price2196 strong{font-size:32px!important;line-height:1.05;font-weight:800!important;letter-spacing:-1px;color:#263d77!important}
 #premiumPanel[data-single2195] .zyro-sub-price2196 span{font-size:13px!important;color:#4d638f!important}
 html[data-theme] body #premiumPanel[data-single2195] #premiumStatus{display:block!important;background:#e8f4ec!important;border:1px solid #bedbc9!important;border-radius:13px!important;color:#24633f!important;-webkit-text-fill-color:#24633f!important;padding:10px 12px!important;margin:0 0 15px!important;font-size:12px!important;line-height:1.4!important;font-weight:650!important;box-shadow:none!important}
 html[data-theme] body #premiumPanel[data-single2195][data-sub-role2196="creator"] #premiumStatus{background:linear-gradient(110deg,#fff1ce,#fff9e8)!important;border-color:#e4c47f!important;color:#76500c!important;-webkit-text-fill-color:#76500c!important}
 html[data-theme] body #premiumPanel[data-single2195][data-sub-role2196="regular"] #premiumStatus{background:#e8effb!important;border-color:#c8d7ef!important;color:#3e5886!important;-webkit-text-fill-color:#3e5886!important}
 #premiumPanel[data-single2195] .zyro-sub-heading2196{font-size:15px!important;font-weight:750!important;margin:0 0 5px!important;color:#293e75!important}
 #premiumPanel[data-single2195] .zyro-sub-list2196{display:block!important;margin:0!important;padding:0!important;background:none!important;border:0!important}
 #premiumPanel[data-single2195] .zyro-sub-row2196{display:flex!important;align-items:flex-start!important;gap:11px;padding:10px 0!important;border-bottom:1px solid #d5def0!important;margin:0!important;background:none!important;box-shadow:none!important}
 #premiumPanel[data-single2195] .zyro-sub-row2196:last-child{border-bottom:0!important}
 #premiumPanel[data-single2195] .zyro-sub-icon2196{flex:0 0 36px;width:36px;height:36px;border-radius:11px;display:grid;place-items:center}
 #premiumPanel[data-single2195] .zyro-sub-icon2196 svg{width:21px;height:21px}
 #premiumPanel[data-single2195] .zyro-sub-sos2196{background:#fce5ee;color:#ba365b}
 #premiumPanel[data-single2195] .zyro-sub-theft2196{background:#dceeff;color:#166bb0}
 #premiumPanel[data-single2195] .zyro-sub-places2196{background:#e8e0ff;color:#6b4bbd}
 #premiumPanel[data-single2195] .zyro-sub-journey2196{background:#d9f3f1;color:#147d83}
 #premiumPanel[data-single2195] .zyro-sub-check2196{background:#e1f4e9;color:#28784e}
 #premiumPanel[data-single2195] .zyro-sub-copy2196{flex:1;min-width:0}
 #premiumPanel[data-single2195] .zyro-sub-copy2196 strong{display:block;font-size:14px!important;line-height:1.3!important;font-weight:700!important;color:#293e75!important}
 #premiumPanel[data-single2195] .zyro-sub-copy2196 p{font-size:12px!important;line-height:1.4!important;margin:3px 0 0!important;color:#526789!important}
 #premiumPanel[data-single2195] .zyro-sub-free2196{background:#e5f1fc!important;border:1px solid #c8ddf3!important;border-radius:13px!important;padding:10px 12px!important;margin:10px 0 0!important;color:#345888!important}
 #premiumPanel[data-single2195] .zyro-sub-free2196 strong{font-size:12px!important;color:#345888!important}
 #premiumPanel[data-single2195] .zyro-sub-free2196 p{font-size:12px!important;line-height:1.4!important;color:#526789!important;margin:3px 0 0!important}
 #premiumPanel[data-single2195] .zyro-sub-footer2196{margin-top:12px!important}
 html[data-theme] body #premiumPanel[data-single2195] button[data-billing-open]{display:block!important;width:100%!important;background:linear-gradient(110deg,#168ee0,#8267df)!important;color:white!important;-webkit-text-fill-color:white!important;border:0!important;border-radius:14px!important;min-height:48px!important;font-weight:700!important;font-size:14px!important;margin:0!important;padding:12px!important}
 html[data-theme] body #premiumPanel[data-single2195] button[data-billing-open][hidden],
 html[data-theme] body #premiumPanel[data-single2195]:is([data-sub-role2196="creator"],[data-sub-role2196="gift"]) .zyro-sub-payment2196{display:none!important}
 #premiumPanel[data-single2195] .zyro-sub-payment2196{font-size:10px!important;line-height:1.4!important;text-align:center;margin:8px 0!important;color:#526789!important}
 html[data-theme] body #premiumPanel[data-single2195] #premiumDetails{display:flex!important;justify-content:space-between;align-items:center;width:100%!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:10px 0!important;margin:0!important;font-size:12px!important;color:#42669c!important;-webkit-text-fill-color:#42669c!important}
 #premiumPanel[data-single2195] #zyroPlanHelp{font-size:12px!important;line-height:1.5!important;color:#526789!important;padding:6px 0!important}
 #premiumPanel[data-single2195] #zyroPlanHelp[hidden]{display:none!important}
 #premiumPanel[data-single2195] .zyro-sub-emergency2196{display:block!important;text-align:center;font-size:11px!important;color:#92515d!important;margin:5px 0 0!important;padding:8px 0!important;background:none!important;border:0!important;text-decoration:none}
 `;document.head.append(style);
}
function showProfileSettingsPane(name){
 if(name==='premium'){
   const me=current?.me;
   // A creator/gift account is already entitled by the server, not a Play customer.
   // Android users with a regular account go straight to the existing native purchase sheet.
   if(me&&!me.creatorPremium&&!me.premiumGiftLifetime&&current.billingReady&&window.ZyroBillingSupported===true&&hasZyroNativeBridge()){
     closeProfileSettings();void action(openPlayBilling);return;
   }
   prepareSubscriptionView2195();renderBillingActions();
 }
 if(name==='admin' && !current?.me?.isAdmin)return;
 if(name==='reports' && current?.me?.isAdmin)name='admin';
 if(name==='admin'){adminArchivedView=false;showAdminTab('reports');}
 const pane=document.querySelector('.zyro-settings-pane[data-pane="'+name+'"]');if(!pane)return;
 const paneChanged=activeSettingsPane!==name||$('zyroSettingsDetail').hidden;
 $('profileSettingsDrawer').dataset.section=name;activeSettingsPane=name;$('zyroSettingsMenu').hidden=true;$('zyroSettingsDetail').hidden=false;
 document.querySelectorAll('.zyro-settings-pane').forEach(x=>{const hide=x!==pane;if(x.hidden!==hide)x.hidden=hide;});
 const selected=document.querySelector('[data-settings-target="'+name+'"]');
 setZyroTextIfChanged($('settingsDrawerHeading'),selected?.querySelector('span:nth-child(2)')?.firstChild?.textContent?.trim()||'Impostazioni');
 $('profileSettingsDrawer').scrollTop=0;
 if(paneChanged)cancelZyroScreenMotion();
 if(name==='admin')afterZyroPaint(()=>{if(current?.me?.isAdmin&&activeSettingsPane==='admin')void action(adminLoad);},()=>activeSettingsPane==='admin'&&$('profileSettingsDrawer').classList.contains('is-open'));
 if(name==='premium')requestAnimationFrame(()=>{if(activeSettingsPane==='premium'){$('profileSettingsDrawer').scrollTop=0;$('zyroSettingsDetail').scrollTop=0;const p=$('premiumPanel');if(p)p.scrollTop=0;}});
 if(name==='permissions'){
    void refreshPermissionStates();
    // Refresh the FCM token on opening this pane only if it is missing.
    window.dispatchEvent(new Event('zyro:request-fcm-status'));
 }
}
function closeProfileSettings(){
 const d=$('profileSettingsDrawer');if(!d?.classList.contains('is-open'))return;
 cancelZyroScreenMotion($('zyroSettingsMenu'));cancelZyroScreenMotion($('zyroSettingsDetail'));
 d.classList.remove('is-open');d.setAttribute('aria-hidden','true');d.inert=true;
 $('profileSettingsBackdrop').classList.remove('is-open');$('profileMore').setAttribute('aria-expanded','false');
 document.body.classList.remove('zyro-settings-open');
 if(profileMenuLastFocus?.isConnected)profileMenuLastFocus.focus({preventScroll:true});
}
let inviteeExpandedId=null;
function renderInvitedPeople(){
 const root=$('savedInvitees');if(!root||!current)return;
 const sig=JSON.stringify([current.me.id,current.me.sharing,current.me.sos,current.me.sosAudioConsent,current.me.premiumPlan,current.me.gpsRecipients,current.me.sosRecipients,current.me.sosAudioRecipients,current.me.pickRemoteRingContacts,current.me.pickRemoteLockContacts,current.me.speedGrants,current.me.premiumActive,(current.circles||[]).map(c=>[c.name,(c.members||[]).map(m=>[m.id,m.name,m.avatar||'',m.invitedByMe])])]);
 if(root._zyroSig===sig&&root.children.length)return;
 root._zyroSig=sig;
 const byId=new Map();
 for(const circle of current.circles||[])for(const member of circle.members||[]){
   if(member.id===current.me.id)continue;
   if(!byId.has(member.id))byId.set(member.id,{member,circles:new Set()});
   byId.get(member.id).circles.add(circle.name);
 }
 root.replaceChildren();
 // Il consenso generale all'audio SOS è accessibile nelle opzioni del contatto, non in un riquadro separato.
 if(!byId.size){
   const p=document.createElement('p');p.className='zyro-invitees-empty';
   p.textContent='Nessuna persona collegata. Invita amici e familiari dalla sezione Cerchie.';
   root.append(p);return;
 }
 const gpsInfo=document.createElement('div');gpsInfo.className='zyro-invitees-intro';
 const description=document.createElement('p');description.textContent='Condividi la tua posizione soltanto con i contatti che autorizzi.';
 const gpsButton=document.createElement('button');gpsButton.type='button';gpsButton.id='zyroInviteesGpsGlobal';
 gpsButton.className='btn btn-outline btn-wide';gpsButton.textContent=current.me.sharing?'Disattiva GPS LIVE':'Attiva GPS LIVE';
 gpsButton.disabled=!!current.me.sos;
 const status=document.createElement('strong');status.className='zyro-access-status';
 status.textContent=current.me.sharing?'Posizione LIVE attiva':'Posizione LIVE disattivata';
 const hint=document.createElement('small');hint.textContent='I permessi dei contatti non attivano automaticamente il GPS LIVE.';
 gpsInfo.append(description,status,gpsButton,hint);root.append(gpsInfo);
 const sets={gps:new Set(current.me.gpsRecipients||[]),sos:new Set(current.me.sosRecipients||[]),audio:new Set(current.me.sosAudioRecipients||[]),ring:new Set(current.me.pickRemoteRingContacts||[]),lock:new Set(current.me.pickRemoteLockContacts||[])};
 for(const {member,circles} of byId.values()){
   const card=document.createElement('article');card.className='zyro-access-card zyro-access-card-compact';
   const top=document.createElement('div');top.className='zyro-access-top';
   const avatar=document.createElement('span');avatar.className='zyro-invitee-avatar';avatar.innerHTML=avatarHTML(member);
   const name=document.createElement('div');name.className='zyro-access-name';
   const title=document.createElement('strong');title.textContent=member.name;
   const meta=document.createElement('small');meta.textContent=[...circles].join(' · ');
   name.append(title,meta);
   const flag=document.createElement('span');flag.className='zyro-invitee-flag';
   flag.textContent=member.invitedByMe?'Invitato da te':'Nella cerchia';
   top.append(avatar,name,flag);card.append(top);
   const expand=document.createElement('button');expand.type='button';
   expand.className='zyro-invitee-expand';expand.dataset.accessExpand=member.id;
   expand.setAttribute('aria-expanded',String(inviteeExpandedId===member.id));
   expand.textContent=inviteeExpandedId===member.id?'Nascondi opzioni':'Abilita opzioni';
   card.append(expand);
   const options=document.createElement('div');options.className='zyro-invitee-options';
   options.dataset.accessOptions=member.id;options.hidden=inviteeExpandedId!==member.id;
   const family=hasFamilyPlan();
   const available=family?['gps','sos','audio','ring','lock']:['gps','sos'];
   const enabledCount=available.filter(key=>sets[key].has(member.id)).length;
   const allLabel=document.createElement('label');allLabel.className='zyro-access-toggle zyro-access-all';
   const allText=document.createElement('span');
   const allTitle=document.createElement('strong');allTitle.textContent='Abilita tutte le opzioni';
   const allHint=document.createElement('small');
   allHint.textContent='Oppure disattivale tutte. Le opzioni sotto restano modificabili singolarmente.';
   allText.append(allTitle,allHint);
   const all=document.createElement('input');all.type='checkbox';
   all.dataset.accessAll=member.id;all.checked=enabledCount===available.length;
   all.indeterminate=enabledCount>0&&enabledCount<available.length;
   all.disabled=!!current.me.sos&&enabledCount===0;
   all.setAttribute('aria-label','Abilita o disabilita tutte le autorizzazioni per '+member.name);
   allLabel.append(allText,all);options.append(allLabel);
   const addToggle=(type,labelText,help,checked)=>{
     const row=document.createElement('label');row.className='zyro-access-toggle';
     const info=document.createElement('span');
     const bold=document.createElement('strong');bold.textContent=labelText;
     const sub=document.createElement('small');sub.textContent=help;
     info.append(bold,sub);
     const input=document.createElement('input');input.type='checkbox';
     input.dataset.accessUser=member.id;input.dataset.accessType=type;
     input.checked=checked;
     input.disabled=(!!current.me.sos&&!checked)||(type==='audio'&&!family)||
       ((type==='ring'||type==='lock')&&!family);
     input.setAttribute('aria-label',labelText+' per '+member.name);
     row.append(info,input);options.append(row);
   };
   addToggle('gps','Può vedere il mio GPS','Solo quando attivo la posizione LIVE.',sets.gps.has(member.id));
   addToggle('sos','Riceve i miei SOS','Notifiche di emergenza selezionate da te.',sets.sos.has(member.id));
   addToggle('audio','Può ascoltare il mio microfono durante SOS','Piano unico ZYRO 360: consenso valido solo durante un SOS attivo e revocabile.',sets.audio.has(member.id)&&current.me.sosAudioConsent===true);
   addToggle('ring','Può far squillare il mio telefono','Solo durante un allarme con Protezione avanzata attiva. Permesso revocabile in qualsiasi momento.',sets.ring.has(member.id));
   addToggle('lock','Può bloccare il mio telefono da remoto','Solo durante un allarme con Protezione avanzata attiva e autorizzazione Android. Permesso revocabile.',sets.lock.has(member.id));
   const grant=current.me.speedGrants?.[member.id];
   const speedSave=async(enabled,threshold)=>{await post('/api/settings/speed-access',{userId:member.id,enabled,threshold});await refresh();toast('Permessi Ultra Live Speed aggiornati.');};
   function speedOption(title,hint,checked,disabled,save){const row=document.createElement('label');row.className='zyro-access-toggle';const info=document.createElement('span'),strong=document.createElement('strong'),small=document.createElement('small'),input=document.createElement('input');strong.textContent=title;small.textContent=hint;info.append(strong,small);input.type='checkbox';input.checked=checked;input.disabled=disabled;input.addEventListener('change',()=>void action(async()=>{try{await save(input.checked);}catch(e){input.checked=!input.checked;throw e;}}));row.append(info,input);options.append(row);}
   speedOption('Può vedere i miei km/h','Ultra Live Speed · solo quando condividi il GPS con questa persona. Abbonamento unico.',!!grant,!grant&&(!current.me.premiumActive||!sets.gps.has(member.id)),on=>speedSave(on,grant?.threshold??null));
   if(grant){speedOption('Avviso superamento velocità','Invia una notifica a '+member.name+' quando superi la soglia.',Number.isInteger(grant.threshold),false,on=>speedSave(true,on?100:null));if(Number.isInteger(grant.threshold)){const label=document.createElement('label');label.className='zyro-access-toggle';label.textContent='Soglia (km/h)';const input=document.createElement('input');input.type='number';input.min='10';input.max='350';input.step='1';input.value=String(grant.threshold);input.style.maxWidth='90px';const button=document.createElement('button');button.type='button';button.className='btn btn-outline';button.textContent='Salva soglia';button.addEventListener('click',()=>void action(async()=>{if(!input.checkValidity()||!input.value)throw Error('Scegli una soglia tra 10 e 350 km/h.');await speedSave(true,Number(input.value));}));label.append(input);options.append(label,button);}}
   card.append(options);root.append(card);
 }
 if(current.me.sos){const n=document.createElement('p');n.className='setting-description';
   n.textContent='Per modificare le autorizzazioni, termina prima il SOS attivo.';root.append(n);}
}
async function changeAllContactAccess(target){
 if(!current)return;
 const id=target.dataset.accessAll,contact=uniqueContacts().find(c=>c.id===id);
 if(!contact){await refresh();throw Error('Questo contatto non appartiene più alla tua cerchia.');}
 const enabled=target.checked,family=hasFamilyPlan();
 const confirmed=await zyroOwnerDialog({
  title:enabled?'Autorizza tutte le funzioni':'Revoca tutte le autorizzazioni',
  description:enabled
   ?'Stai per autorizzare '+contact.name+' a utilizzare tutte le funzioni del tuo piano (GPS, SOS'+(family?', ascolto audio in diretta solo DURANTE SOS e controllo remoto Pick Pocket':'')+'). Confermando concedi esplicitamente anche il consenso audio; la persona dovrà scegliere Ascolta. Il microfono resta disattivato fuori da SOS e puoi revocare il permesso.'
   :'Vuoi revocare tutte le autorizzazioni di '+contact.name+'? Potrai riabilitarle tutte insieme o singolarmente in qualsiasi momento.',
  submitLabel:enabled?'Conferma autorizzazioni':'Disabilita tutte'
 });
 if(!confirmed){
  target.checked=!enabled;
  $('savedInvitees')._zyroSig=null;
  renderInvitedPeople();
  return;
 }
 const response=await post('/api/settings/contact-access',{
   userId:id,shareGps:enabled,receiveSos:enabled,
   listenSosAudio:enabled&&family,consentSosAudio:enabled&&family,remoteRing:enabled&&family,remoteLock:enabled&&family
 });
 current.me.gpsRecipients=response.gpsRecipients;
 current.me.sosRecipients=response.sosRecipients;
 current.me.sosAudioRecipients=response.sosAudioRecipients;
 current.me.pickRemoteRingContacts=response.pickRemoteRingContacts;
 current.me.pickRemoteLockContacts=response.pickRemoteLockContacts;
 sosPending=null;await refresh();
 toast(enabled?'Autorizzazioni aggiornate. Audio disponibile solo durante SOS.':'Tutte le autorizzazioni del contatto disabilitate.');
}
async function changeContactAccess(target){
 if(!current)return;
 const id=target.dataset.accessUser, kind=target.dataset.accessType;
 if(!uniqueContacts().some(c=>c.id===id)){
   await refresh();throw Error('Questo contatto non appartiene più alla tua cerchia.');
 }
 const gps=new Set(current.me.gpsRecipients||[]);
 const sos=new Set(current.me.sosRecipients||[]);
 const audio=new Set(current.me.sosAudioRecipients||[]);
 const ring=new Set(current.me.pickRemoteRingContacts||[]);
 const lock=new Set(current.me.pickRemoteLockContacts||[]);
 const groups={gps,sos,audio,ring,lock};
 if(!Object.hasOwn(groups,kind))throw Error('Permesso sconosciuto.');
 if(kind==='audio'&&target.checked){
   const contact=uniqueContacts().find(u=>u.id===id);
   const allowed=await zyroOwnerDialog({
     title:'Consenso ascolto microfono SOS',
     description:'Confermi che '+(contact?.name||'questo contatto')+' potrà ascoltare il tuo microfono esclusivamente quando attivi SOS e soltanto dopo aver premuto «Ascolta»? Puoi revocare il permesso in qualsiasi momento.',
     submitLabel:'Autorizza ascolto'
   });
   if(!allowed){target.checked=false;return;}
   sos.add(id);
 }
 groups[kind][target.checked?'add':'delete'](id);
 if(!sos.has(id))audio.delete(id);
 const response=await post('/api/settings/contact-access',{
   userId:id,shareGps:gps.has(id),receiveSos:sos.has(id),
   listenSosAudio:audio.has(id),consentSosAudio:kind==='audio'&&target.checked,remoteRing:ring.has(id),remoteLock:lock.has(id)
 });
 current.me.gpsRecipients=response.gpsRecipients;
 current.me.sosRecipients=response.sosRecipients;
 current.me.sosAudioRecipients=response.sosAudioRecipients;
 current.me.pickRemoteRingContacts=response.pickRemoteRingContacts;
 current.me.pickRemoteLockContacts=response.pickRemoteLockContacts;
 sosPending=null;
 await refresh();
 if(kind==='gps'&&target.checked&&!current.me.sharing)
   toast('Contatto autorizzato. Premi «Attiva GPS LIVE» per condividere la posizione.');
 else toast('Permessi del contatto aggiornati.');
}

async function copyAccountId(id){
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(id);return;}catch{}}
 const control=document.createElement('textarea');control.value=id;control.readOnly=true;control.style.position='fixed';control.style.top='-9999px';document.body.append(control);
 try{control.select();if(!document.execCommand('copy'))throw Error('Copy blocked');}finally{control.remove();}
}


function zyroDueLocalValue(d){
 const pad=x=>String(x).padStart(2,'0');
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
}
let zyroDueSelectedDay=null,zyroDueVisibleMonth=null,zyroDueReturnFocus=null;
function updateZyroDueTrigger(){
 const input=$('journeyDueAt'),text=$('journeyDueText');
 if(!input||!text)return;
 const date=input.value?new Date(input.value):null;
 text.textContent=date&&Number.isFinite(date.getTime())
   ?date.toLocaleString('it-IT',{weekday:'short',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
   :'Seleziona data e ora';
}
function renderZyroDueCalendar(){
 if(!zyroDueSelectedDay||!zyroDueVisibleMonth)return;
 const year=zyroDueVisibleMonth.getFullYear(),month=zyroDueVisibleMonth.getMonth();
 const first=new Date(year,month,1),last=new Date(year,month+1,0).getDate();
 const min=new Date(Date.now()+5*60000);
 $('zyroDueMonth').textContent=first.toLocaleDateString('it-IT',{month:'long',year:'numeric'});
 const previous=new Date(year,month-1,1),next=new Date(year,month+1,1);
 $('zyroDuePrev').disabled=previous.getFullYear()*12+previous.getMonth()<min.getFullYear()*12+min.getMonth();
 $('zyroDueNext').disabled=next.getFullYear()>9999;
 const offset=(first.getDay()+6)%7;
 let html='<span class="zyro-due-day-empty" aria-hidden="true"></span>'.repeat(offset);
 for(let day=1;day<=last;day++){
   const start=new Date(year,month,day),end=new Date(year,month,day,23,59,59,999);
   const available=end>=min && year<=9999;
   const selected=day===zyroDueSelectedDay.getDate()&&year===zyroDueSelectedDay.getFullYear()&&month===zyroDueSelectedDay.getMonth();
   const iso=zyroDueLocalValue(start).slice(0,10);
   html+='<button type="button" data-zyro-day="'+iso+'"'+(available?'':' disabled')+
     (selected?' class="selected" aria-pressed="true"':' aria-pressed="false"')+' aria-label="'+
     start.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})+'">'+day+'</button>';
 }
 const grid=$('zyroDueDayGrid');grid.innerHTML=html;
 grid.querySelectorAll('[data-zyro-day]').forEach(b=>b.addEventListener('click',()=>{
   const [y,m,d]=b.dataset.zyroDay.split('-').map(Number);
   zyroDueSelectedDay=new Date(y,m-1,d);
   renderZyroDueCalendar();
 }));
}
function closeZyroDuePicker(){
 const dialog=$('zyroJourneyDueDialog');if(!dialog||dialog.hidden)return;
 dialog.hidden=true;document.body.classList.remove('zyro-due-open');
 zyroDueReturnFocus?.focus?.();zyroDueReturnFocus=null;
}
function openZyroDuePicker(){
 const value=$('journeyDueAt').value;
 const old=value?new Date(value):null;
 const initial=old&&Number.isFinite(old.getTime())&&old.getTime()>=Date.now()+5*60000&&old.getTime()<=253402300799999?old:new Date(Date.now()+60*60000);
 zyroDueSelectedDay=new Date(initial.getFullYear(),initial.getMonth(),initial.getDate());
 zyroDueVisibleMonth=new Date(initial.getFullYear(),initial.getMonth(),1);
 $('zyroDueHour').value=String(initial.getHours()).padStart(2,'0');
 $('zyroDueMinute').value=String(initial.getMinutes()).padStart(2,'0');
 zyroDueReturnFocus=document.activeElement;
 $('zyroJourneyDueDialog').hidden=false;document.body.classList.add('zyro-due-open');
 renderZyroDueCalendar();$('zyroDueClose').focus();
}
function confirmZyroDuePicker(){
 if(!zyroDueSelectedDay)return;
 const hours=Number($('zyroDueHour').value),minutes=Number($('zyroDueMinute').value);
 if(!Number.isInteger(hours)||hours<0||hours>23||!Number.isInteger(minutes)||minutes<0||minutes>59){
   toast('Inserisci un orario valido tra 00:00 e 23:59.',true);return;
 }
 const date=new Date(zyroDueSelectedDay.getFullYear(),zyroDueSelectedDay.getMonth(),zyroDueSelectedDay.getDate(),hours,minutes);
 if(!Number.isSafeInteger(date.getTime())||date.getHours()!==hours||date.getMinutes()!==minutes||date.getTime()<Date.now()+5*60000||date.getTime()>253402300799999){
   toast('Scegli una data e un orario validi, almeno 5 minuti da adesso.',true);return;
 }
 $('journeyDueAt').value=zyroDueLocalValue(date);
 $('journeyDueAt').dispatchEvent(new Event('change',{bubbles:true}));
 updateZyroDueTrigger();closeZyroDuePicker();
}
function initZyroDuePicker(){
 if(!$('journeyDueOpen')||!$('zyroJourneyDueDialog'))return;
 $('journeyDueOpen').addEventListener('click',openZyroDuePicker);
 for(const id of ['zyroDueClose','zyroDueCancel'])$(id).addEventListener('click',closeZyroDuePicker);
 $('zyroJourneyDueDialog').querySelector('[data-due-close]').addEventListener('click',closeZyroDuePicker);
 $('zyroDueConfirm').addEventListener('click',confirmZyroDuePicker);
 $('zyroDueClear').addEventListener('click',()=>{
   $('journeyDueAt').value='';$('journeyDueAt').dispatchEvent(new Event('change',{bubbles:true}));
   updateZyroDueTrigger();closeZyroDuePicker();
 });
 $('zyroDuePrev').addEventListener('click',()=>{zyroDueVisibleMonth.setMonth(zyroDueVisibleMonth.getMonth()-1);renderZyroDueCalendar();});
 $('zyroDueNext').addEventListener('click',()=>{zyroDueVisibleMonth.setMonth(zyroDueVisibleMonth.getMonth()+1);renderZyroDueCalendar();});
 $('journeyDueAt').addEventListener('change',updateZyroDueTrigger);
 $('zyroJourneyDueDialog').addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();closeZyroDuePicker();return;}
   if(event.key!=='Tab')return;
   const focusable=[...$('zyroJourneyDueDialog').querySelectorAll('button:not([disabled]),input:not([disabled])')];
   if(!focusable.length)return;
   if(event.shiftKey&&document.activeElement===focusable[0]){event.preventDefault();focusable.at(-1).focus();}
   else if(!event.shiftKey&&document.activeElement===focusable.at(-1)){event.preventDefault();focusable[0].focus();}
 });
 updateZyroDueTrigger();
}

// 2115 boot compatibility: old Android entry pages can load the shared, newer JS.
function ensureJourneyMarkup2115(){
 const ids=["journeyConfirmAddress2115","journeyUseCurrent2109","journeyConfirmGps2115","journeyActivate2115"];
 if(ids.some(id=>!document.getElementById(id))){
  const panel=document.getElementById('journeyPanel');
  if(!panel)throw Error('Interfaccia Accompagnami non disponibile. Ricarica la pagina.');
  const template=document.createElement('template');template.innerHTML="<section class=\"zyro-v15-panel\" id=\"journeyPanel\">\n        <div class=\"zyro-v15-heading zyro-heading-v55\"><span class=\"zyro-v15-symbol\">↗</span><div class=\"zyro-heading-copy\"><p class=\"eyebrow muted\">VIAGGIA CON PIÙ TRANQUILLITÀ</p><h2>Accompagnami</h2></div><p class=\"zyro-heading-description\">Invia una richiesta in chat. Quando almeno un contatto accetta, avvia Accompagnami. Puoi confermare l’arrivo o annullare in qualsiasi momento.</p></div>\n        <div id=\"journeyActive\" class=\"hidden zyro-v15-active zyro-journey-active-card\" aria-live=\"polite\">\n          <strong id=\"journeyStatus\">Percorso in corso</strong>\n          <p id=\"journeyDetail\"></p>\n          <div class=\"zyro-v15-actions\">\n            <button id=\"journeyActivate2115\" type=\"button\" class=\"zyro-v15-primary\" hidden>Avvia accompagnami</button><button id=\"journeyArrived\" type=\"button\" class=\"zyro-v15-primary\">Destinazione raggiunta</button>\n            <button id=\"journeyCancel\" type=\"button\" class=\"zyro-v15-secondary\">Annulla</button>\n          </div>\n          <small>Il destinatario riceve la richiesta in chat. Il monitoraggio del viaggio e l’eventuale controllo SOS iniziano solo dopo Avvia accompagnami.</small>\n        </div>\n        <details id=\"zyroJourneyOptions\" class=\"zyro-mode-details\">\n          <summary><span class=\"zyro-mode-summary-label\">Prepara il percorso<small>Destinazione e contatti fidati</small></span><span class=\"zyro-mode-chevron\" aria-hidden=\"true\">⌄</span></summary>\n        <div id=\"journeyInactive\">\n          <div class=\"zyro-journey-address\">\n            <h3>Dove vuoi andare?</h3>\n            <p>Cerca e conferma la destinazione oppure usa la posizione attuale.</p>\n            <label class=\"zyro-v15-field\">Via e numero civico<input id=\"journeyStreet\" maxlength=\"110\" placeholder=\"Es. Via Roma 5\" autocomplete=\"street-address\"></label>\n            <div class=\"zyro-journey-address-grid\">\n              <label class=\"zyro-v15-field\">Città<input id=\"journeyCity\" maxlength=\"90\" placeholder=\"Es. Torino\" autocomplete=\"address-level2\"></label>\n              <label class=\"zyro-v15-field\">CAP<input id=\"journeyPostal\" maxlength=\"10\" inputmode=\"text\" placeholder=\"Es. 10100\" autocomplete=\"postal-code\"></label>\n            </div>\n            <div class=\"journey2115-pair\"><button id=\"journeyFindAddress\" type=\"button\" class=\"zyro-v15-secondary\">Cerca percorso</button><button id=\"journeyConfirmAddress2115\" type=\"button\" class=\"zyro-v15-primary\" disabled>Conferma percorso</button></div>\n            <div id=\"journeyAddressResults\" hidden aria-live=\"polite\"></div>\n            <div class=\"journey2115-pair\"><button id=\"journeyUseCurrent2109\" type=\"button\" class=\"zyro-v15-secondary\">Usa posizione attuale</button><button id=\"journeyConfirmGps2115\" type=\"button\" class=\"zyro-v15-primary\" disabled>Conferma posizione attuale</button></div>\n            <button id=\"journeyViewMap\" type=\"button\" class=\"zyro-v15-secondary\" hidden disabled>Verifica sulla mappa</button>\n            <button id=\"journeySetTarget\" type=\"button\" class=\"zyro-v15-secondary\" hidden>Scegli manualmente sulla mappa</button>\n            <span id=\"journeyTargetInfo\" role=\"status\">Nessuna destinazione confermata</span>\n            <p class=\"zyro-journey-provider-note\">La ricerca invia l'indirizzo inserito al fornitore di geocodifica. Dati cartografici © OpenStreetMap contributors.</p>\n          </div>\n          <input id=\"journeyDestination\" type=\"hidden\" maxlength=\"70\">\n          <div class=\"zyro-v15-destination\">\n            <div class=\"zyro-journey-deadline-label\">\n              <strong id=\"journeyDueLabel\">Orario previsto di arrivo (facoltativo)</strong>\n              <input id=\"journeyDueAt\" type=\"datetime-local\" step=\"60\" hidden aria-describedby=\"journeyDeadlineHelp\">\n              <button id=\"journeyDueOpen\" class=\"zyro-due-trigger\" type=\"button\" aria-haspopup=\"dialog\" aria-controls=\"zyroJourneyDueDialog\" aria-labelledby=\"journeyDueLabel journeyDueText\">\n                <span class=\"zyro-due-trigger-icon\" aria-hidden=\"true\">▦</span><span id=\"journeyDueText\">Seleziona data e ora</span><span class=\"zyro-due-chevron\" aria-hidden=\"true\">›</span>\n              </button>\n            </div>\n            <small id=\"journeyDeadlineHelp\">Per il controllo alla scadenza scegli data e ora (almeno 5 minuti da adesso, anche nei mesi successivi). Se l’arrivo non è stato confermato o rilevato dal GPS, il server tenterà un SOS automatico. Servono database persistente, notifiche configurate e server sempre attivo. Il GPS può non funzionare in background; l’avviso non sostituisce il 112.</small>\n            \n          </div>\n          <p class=\"zyro-v15-subhead\">Chi può seguire il tuo percorso?</p><div id=\"journeyRecipients\" class=\"zyro-v15-contacts\"></div>\n          <button id=\"journeyStart\" type=\"button\" class=\"zyro-v15-primary\">Manda richiesta</button>\n        </div>\n        </details>\n        <div id=\"journeyContactsStatus\" class=\"zyro-v15-feed\"></div>\n      </section>";
  panel.replaceWith(template.content.firstElementChild);
 }
 if(!document.getElementById('journey2115-layout')){
  const style=document.createElement('style');style.id='journey2115-layout';style.textContent="\nhtml[data-theme] body #appScreen #journeyPanel .journey2115-pair{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;margin:8px 0!important;}\nhtml[data-theme] body #appScreen #journeyPanel .journey2115-pair button{width:100%!important;min-width:0!important;min-height:48px!important;height:auto!important;line-height:1.3!important;white-space:normal!important;overflow-wrap:anywhere!important;font-size:13px!important;padding:8px!important;margin:0!important;text-align:center!important;}\nhtml[data-theme] body #appScreen #journeyPanel .journey2115-pair button.zyro-v15-primary:not(:disabled),html[data-theme] body #appScreen #journeyPanel :is(#journeyStart,#journeyActivate2115,#journeyArrived):not(:disabled){background:linear-gradient(115deg,#4259b5,#7650c5)!important;color:white!important;-webkit-text-fill-color:white!important;}\nhtml[data-theme] body #appScreen #journeyPanel .journey2115-pair button:disabled{opacity:.5!important;}\nhtml[data-theme] body #appScreen #journeyPanel :is(#journeyViewMap,#journeySetTarget,#journeyRetryAddress2109,#journeyPendingActions),html[data-theme] body #appScreen #journeyPanel :is(#journeyActivate2115,#journeyArrived)[hidden]{display:none!important;}\nhtml[data-theme] body #appScreen #journeyPanel #journeyTargetInfo{display:block!important;line-height:1.4!important;margin:8px 0!important;}\nhtml[data-zyro-keyboard2115=\"1\"] body #appScreen#appScreen>.bottom-nav.bottom-nav{display:none!important;visibility:hidden!important;pointer-events:none!important;}\n";
  document.head.append(style);
 }
}
async function init(){
  ensureJourneyMarkup2115();
  installJourneyTransport2159();
  initZyroDuePicker();
  applyZyroTheme('light',true);
  // Keep the native loading screen until session startup and initial UI settle.
  // Tema unico chiaro, senza selettore o riattivazione della modalita scura.
  $('mapRetry')?.addEventListener('click',()=>{stableAttempts=0;removeStableMap();mapHideFailure();ensureStableMap();});
  window.addEventListener('online',()=>{if(current){stableAttempts=0;removeStableMap();renderMap();}});
  const params=new URLSearchParams(location.search);inviteFromLink=params.get('invite');
  inviteFromLink=null;
  document.querySelectorAll('.auth-tab').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  setupAccountPin();
  void setupGoogleAccess2096();
  $('authForm').addEventListener('submit',e=>{e.preventDefault();action(async()=>{
    const payload={email:$('email').value.trim(),password:$('password').value,device:currentDeviceInfo()};if(authMode==='register'){payload.name=$('name').value.trim();}
    $('authSubmit').disabled=true;try{if(!await loginWithAccountPin(authMode,payload))return;const data=await api('/api/state');setState(data);connectSocket();closeProfileSettings();showView('home');showZyroTour2079();}finally{delete payload.password;delete payload.pin;delete payload.pinConfirm;clearRegistrationPin();$('password').value='';$('authSubmit').disabled=false;}
  });});
  document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
  setupProfileSettings();
  ZyroSupport2100.start();
  installSosIllustrations2101();
  setInterval(()=>{if(!document.hidden&&activeView==='modes')installSosIllustrations2101();},750);
  $('zyroOpenSubscriptionPlans')?.addEventListener('click',()=>openProfileSettings('premium'));
  const permissionsHost=document.querySelector('.zyro-permission-panel');
  permissionsHost?.addEventListener('click',event=>{
    const type=event.target.closest('button[data-zyro-permission]')?.dataset.zyroPermission;
    if(type)void action(()=>handleZyroPermission(type));
  });
  window.addEventListener('zyro:fcm-status',()=>{void refreshPermissionStates();});
  window.addEventListener('zyro:android-notification-permission',()=>{void refreshPermissionStates();});
  window.addEventListener('zyro:android-microphone-permission',()=>{void refreshPermissionStates();});
  window.addEventListener('zyro:android-ready',()=>{
    if(hasZyroNativeBridge())void readNativeSafetyStatus().catch(()=>{});
  });
  window.addEventListener('zyro:android-safety-state',event=>{
    const status=event.detail||{};
    if(status.pick && !theftTriggered)pickArmed=true;
    else if(!status.pick && isZyroNativeAvailable())pickArmed=false;
    renderPickControls();
    renderNativeDiagnostic();
  });
  window.addEventListener('zyro:android-location-permission',event=>{
    if(event?.detail?.granted===false){zyroLocationFix=null;clearHomeGpsCamera();}
    else if(event?.detail?.granted===true)restartGeoAfterPermission();
    void refreshPermissionStates();
  });
  $('savedInvitees').addEventListener('change',e=>{
    if(e.target.matches('input[data-sos-audio-consent]')){
      const input=e.target, enabled=input.checked;
      if(enabled&&!hasFamilyPlan()){input.checked=false;toast('L’audio SOS richiede un abbonamento ZYRO 360 attivo.',true);return;}
      input.disabled=true;
      // Launch the permission check in this tap; never store or send test audio.
      const probe=enabled?testSOSMicrophone().then(()=>null,error=>sosMicErrorMessage(error)):null;
      void action(async()=>{
        try{
          await post('/api/settings/sos-audio',{enabled});
          if(!enabled && localStream)stopAudio();
          sosAudioError='';
          await refresh();
          const issue=probe?await probe:null;
          if(issue)toast('Preferenza salvata, ma il microfono non è pronto: '+issue,true);
          else toast(enabled?'Ascolto SOS automatico consentito. Si attiverà quando premi SOS.':'Ascolto ambientale SOS disattivato.');
        }catch(err){
          if(input.isConnected){input.checked=!enabled;input.disabled=false;}
          throw err;
        }
      });
      return;
    }
    if(e.target.matches('input[data-access-all]')){
      const input=e.target;input.disabled=true;
      void action(async()=>{try{await changeAllContactAccess(input);}catch(err){input.checked=!input.checked;throw err;}
        finally{if(input.isConnected)input.disabled=false;}});
      return;
    }
    if(!e.target.matches('input[data-access-user]'))return;
    const input=e.target;input.disabled=true;
    void action(async()=>{
      try{await changeContactAccess(input);}
      catch(err){input.checked=!input.checked;throw err;}
      finally{if(input.isConnected)input.disabled=false;}
    });
  });
  $('savedInvitees').addEventListener('click',e=>{
    const expand=e.target.closest('button[data-access-expand]');
    if(expand){
      inviteeExpandedId=inviteeExpandedId===expand.dataset.accessExpand?null:expand.dataset.accessExpand;
      $('savedInvitees').querySelectorAll('[data-access-options]').forEach(node=>{
        node.hidden=node.dataset.accessOptions!==inviteeExpandedId;
      });
      $('savedInvitees').querySelectorAll('button[data-access-expand]').forEach(button=>{
        const open=button.dataset.accessExpand===inviteeExpandedId;
        button.textContent=open?'Nascondi opzioni':'Abilita opzioni';
        button.setAttribute('aria-expanded',String(open));
      });
      return;
    }
    if(e.target.id!=='zyroTestMic'&&e.target.id!=='zyroMicNativeCheck')return;
    const button=e.target,native=e.target.id==='zyroMicNativeCheck';
    button.disabled=true;
    void action(async()=>{
      const result=$('zyroMicDiagnosticResult');
      if(result){result.hidden=false;result.dataset.status='pending';result.textContent='Test audio in corso…';}
      try{
        const message=native?await testZyroNativeMicrophone()
          :(await testSOSMicrophone(),'✓ Microfono WebView verificato. Nessun audio salvato o trasmesso.');
        if(result){result.hidden=false;result.dataset.status='ok';result.textContent=message;}
        toast(message);
      }catch(err){
        const message='⚠ '+(native?err.message:sosMicErrorMessage(err));
        if(result){result.hidden=false;result.dataset.status='error';result.textContent=message;}
        toast(message,true);
      }finally{if(button.isConnected)button.disabled=false;}
    });
  });
  $('savedInvitees').addEventListener('click',e=>{
    if(e.target.id!=='zyroInviteesGpsGlobal')return;
    void action(async()=>{
      if(current?.me?.sos)throw Error('Termina prima il tuo SOS.');
      const enabled=!current.me.sharing;
       if(enabled){geoPermissionBlocked=false;mapLocateNextAt=0;}
      await setGpsSharingUltra(enabled);
      if(enabled)updateGeo(null,true);
      toast(enabled?'GPS attivo per i contatti autorizzati.':'Condivisione GPS disattivata.');
    });
  });
  $('mapZoomIn').addEventListener('click',()=>{if(stableMap)stableMap.zoomTo(Math.min(18,stableMap.getZoom()+1),{duration:250});});
  $('mapZoomOut').addEventListener('click',()=>{if(stableMap)stableMap.zoomTo(Math.max(2,stableMap.getZoom()-1),{duration:250});});
  $('locateMe').addEventListener('click',()=>action(async()=>{mapTracking=true;ownCentered=false;geoPermissionBlocked=false;mapLocateNextAt=0;if(!mapValidPoint(lastCoords)){clearGeoWatch();geoRetryDelay=5000;}void orientationPermission();updateGeo(null,true);if(lastCoords){focusStableMap(lastCoords.lat,lastCoords.lon,16);ownCentered=true;renderMap();}else toast('Ricerca posizione in corso. Consenti l’accesso al GPS se richiesto.');}));
  $('pickNotify').addEventListener('change',()=>{savePick2118();renderPickControls();});
  $('pickRecipientsList').addEventListener('change',e=>{if(!e.target.matches('[data-pickcontact]'))return;const id=e.target.dataset.pickcontact;if(e.target.checked)pickSelected.add(id);else pickSelected.delete(id);savePick2118();});
  $('zyroNativeCheck')?.addEventListener('click',()=>action(async()=>{
    await readNativeSafetyStatus();
    toast('Stato del servizio Android aggiornato.');
  }));
  $('zyroNativeBattery')?.addEventListener('click',()=>action(async()=>await openNativeBatterySettings()));
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'){
      verifySocketPresence();
      queueGpsBackgroundRecovery2181();
      if(current&&!geoPermissionBlocked){if(geoTrackingWanted())updateGeo(null,true);else requestHomeMapLocationOnce();}
      if(isZyroNativeAvailable())
        void readNativeSafetyStatus().catch(e=>console.warn('Android monitor:',e.message));
    }
  });
  window.addEventListener('focus',verifySocketPresence);
  // Quick actions jump to the correct settings without resetting or toggling protections.
  $('modesView').addEventListener('click',event=>{
    const button=event.target.closest('button[data-mode-target]');
    if(!button||!$('modesView').contains(button))return;
    const allowed={sosRecipientsPanel:'zyroSosOptions',pickPanel:null,journeyPanel:'zyroJourneyOptions',checkinPanel:'zyroCheckinOptions'};
    const targetName=button.dataset.modeTarget;
    if(!Object.hasOwn(allowed,targetName))return;
    const target=$(targetName);
    if(!target)return;
    const panelId=allowed[targetName];
    // The SOS contacts and inactive journey/check-in settings open directly.
    if(panelId){
      const details=$(panelId);
      const active=targetName==='journeyPanel'?!$('journeyActive').classList.contains('hidden')
        :targetName==='checkinPanel'?!$('checkinActive').classList.contains('hidden'):false;
      if(details&&!active)details.open=true;
    }
    // Native mode navigation already switches the visible panel. Do not trigger a second layout/scroll in the same click.
    if(!$('modesView').dataset.zyroModePage)target.scrollIntoView({behavior:'instant',block:'start'});
  });
  $('pickArm').addEventListener('click',()=>action(armPick));
  $('pickTest').addEventListener('click',()=>action(previewSiren));
  $('theftStop').addEventListener('click',()=>action(stopTheft));
  $('createCircleForm').addEventListener('submit',e=>{e.preventDefault();action(async()=>{const kind=$('circleType').value;const picker=$('zyroGroupInvitePicker2009');const inviteUserIds=kind==='group'?[...(picker?.querySelectorAll('input:checked')||[])].map(e=>e.value):[];const result=await post('/api/circles',{name:$('circleName').value,kind,inviteUserIds});picker?.querySelectorAll('input:checked').forEach(e=>e.checked=false);$('circleName').value='';if($('profileInviteMode'))$('profileInviteMode').value=kind;await refresh();if(kind==='group')window.dispatchEvent(new CustomEvent('zyro:group-created2117',{detail:{circleId:result.circleId}}));toast(kind==='direct'?'Cerchia singola creata. Ora invita il tuo contatto tramite ID.':'Gruppo creato. '+(result.invitedCount?result.invitedCount+' inviti inviati; attendi le risposte.':'Puoi invitare fino a 19 persone.'));});});
  $('circleType')?.addEventListener('change',renderGroupInvitePicker);
  $('profileInviteMode')?.addEventListener('change',renderCircles);
  $('zyroGroupCodeJoinForm').addEventListener('submit',e=>{e.preventDefault();void action(async()=>{
    const code=$('zyroGroupCodeInput').value.trim();
    if(!/^C[A-F0-9]{18}$/i.test(code.replace(/[\s-]/g,'')))throw Error('Inserisci il codice completo della cerchia, che inizia per C.');
    const result=await post('/api/circles/group-code/join',{code});
    $('zyroGroupCodeInput').value='';
    await refresh();
    showView('circles');
    toast('Sei entrato nella cerchia «'+result.circleName+'». GPS e autorizzazioni restano sotto il tuo controllo.');
  });});
  $('zyroGroupCodeCopy').addEventListener('click',()=>void action(async()=>{
    await copyInvite($('zyroGroupCodeIssuedValue').textContent,'Codice della cerchia copiato.');
  }));
  $('zyroGroupCodeShare').addEventListener('click',()=>void action(async()=>{
    const code=$('zyroGroupCodeIssuedValue').textContent;
    if(!code)throw Error('Prima genera un codice valido.');
    const circleName=$('zyroGroupCodeIssuedName').textContent.replace(/^Codice: /,'');
    const message='Entra nella mia cerchia '+circleName+' su ZYRO 360 con questo codice: '+code+' (valido 24 ore). La posizione non è condivisa automaticamente.';
    if(navigator.share){try{await navigator.share({title:'Invito cerchia ZYRO 360',text:message});return;}catch(err){if(err?.name==='AbortError')return;}}
    await copyInvite(message,'Invito della cerchia copiato.');
  }));
  $('zyroGroupCodeRevoke').addEventListener('click',()=>void action(async()=>{
    if(!zyroGroupCodeLastCircleId)throw Error('Nessun codice da revocare.');
    await post('/api/circles/group-code/revoke',{circleId:zyroGroupCodeLastCircleId});
    zyroGroupCodeLastCircleId='';
    $('zyroGroupCodeIssuedValue').textContent='';
    $('zyroGroupCodeIssued').hidden=true;
    toast('Codice revocato. Nessun altro potrà usarlo.');
  }));

  $('sendProfileInviteForm').addEventListener('submit',e=>{e.preventDefault();void action(async()=>{
  const profileId=$('profileInviteId').value.trim().toUpperCase();
  const mode=$('profileInviteMode').value;
  const circleId=mode==='group' ? $('profileInviteCircle').value : '';
  if(mode==='group'&&!circleId)throw Error('Scegli una cerchia di gruppo.');
  if(!/^[A-Z0-9]{2,20}-[A-F0-9]{16}$/.test(profileId))throw Error('Inserisci l’ID completo che inizia con il nome registrato, seguito da 16 caratteri.');
  const sent=await post('/api/profile-invites',mode==='direct'?{profileId,mode:'direct'}:{profileId,circleId,mode:'group'});
  $('profileInviteId').value='';await refresh();
  toast('Invito inviato a '+sent.recipientName+'. '+(mode==='direct'?'La cerchia privata nascerà dopo l’accettazione.':'Potrà entrare nel gruppo dopo aver accettato.'));
 });});
  $('shareToggle').addEventListener('change',async e=>{const enabled=e.target.checked;await action(async()=>{if(enabled){geoPermissionBlocked=false;mapLocateNextAt=0;}await setGpsSharingUltra(enabled);toast(enabled?'GPS abilitato':'GPS disabilitato');});if(current)$('shareToggle').checked=!!current.me.sharing;});
  $('journeyRecipients').addEventListener('change',e=>{if(e.target.matches('[data-journey-to]')){e.target.checked?journeySelected.add(e.target.dataset.journeyTo):journeySelected.delete(e.target.dataset.journeyTo);}});
  $('checkinRecipients').addEventListener('change',e=>{if(e.target.matches('[data-checkin-to]')){e.target.checked?checkinSelected.add(e.target.dataset.checkinTo):checkinSelected.delete(e.target.dataset.checkinTo);}});
  // Editing the address invalidates any previously selected map point.
  for(const id of ['journeyStreet','journeyCity','journeyPostal']){
   $(id).addEventListener('input',()=>{
    ++journeySearchSequence2110;journeyCandidate2115=null;syncJourneyChoice2115();$('journeyUseCurrent2109').disabled=false; $('journeyFindAddress').disabled=false;$('journeyFindAddress').textContent='Cerca percorso';
    journeyAddressChoice=null;journeyAddressResults=[];journeyTarget=null;$('journeyDestination').value='';
    $('journeyViewMap').disabled=true;
    $('journeyAddressResults').hidden=true;
    $('journeyAddressResults').replaceChildren();
    $('journeyTargetInfo').textContent='Nessuna meta GPS impostata';
   });
  }
  $('journeyFindAddress').addEventListener('click',()=>void action(searchJourneyAddress));
  $('journeyAddressResults').addEventListener('click',e=>{
   const item=e.target.closest('[data-journey-address-index]');if(!item)return;
   const index=Number(item.dataset.journeyAddressIndex);
   stageJourney2115(journeyAddressResults[index],'address');
   $('journeyAddressResults').querySelectorAll('[data-journey-address-index]').forEach(button=>button.setAttribute('aria-pressed',String(button===item)));
  });
  $('journeyViewMap').addEventListener('click',()=>{if(journeyAddressChoice)openJourneyMapPreview(journeyAddressChoice,true);});
  $('journeySetTarget').addEventListener('click',()=>openJourneyMapPreview(journeyTarget||lastCoords||DEFAULT_CENTER,false));
  window.addEventListener('resize',positionJourneyPreviewDialog,{passive:true});
  $('journeyPreviewCancel').addEventListener('click',()=>closeJourneyMapPreview(false));
  $('journeyPreviewSet').addEventListener('click',()=>action(()=>closeJourneyMapPreview(true)));
  $('journeyContactsStatus').addEventListener('click',e=>{
   const dismiss=e.target.closest('[data-dismiss-mode]');
   if(dismiss){dismiss.disabled=true;void action(async()=>{try{await dismissCompletedMode(dismiss);}finally{dismiss.disabled=false;}});return;}
   const reply=e.target.closest('[data-journey-answer]');
   if(reply){reply.disabled=true;void action(async()=>{try{await answerJourney(reply);}finally{reply.disabled=false;}});return;}
   const map=e.target.closest('[data-journey-map]');
   if(map){
    const j=(current?.journeys||[]).find(x=>x.userId===map.dataset.journeyMap&&x.response==='accepted');
    if(j&&mapValidPoint(j.currentPoint)){showView('home');requestAnimationFrame(()=>focusStableMap(j.currentPoint.lat,j.currentPoint.lon,14));}
   }
  });
  $('chatMessages').addEventListener('click',e=>{
   const b=e.target.closest('[data-journey-chat-id]');if(!b)return;
   e.preventDefault();
   const m=chatHistory.messages.find(x=>x.id===b.dataset.journeyChatId),i=m?.journeyInvite;
   const who=current?.me?.id,room=chatHistory.room,yes=b.dataset.journeyChatChoice==='yes';
   if(!i||!who||i.recipientId!==who||journeyChatBusy2113.has(i.id)||!(i.status==='pending'||i.status==='accepted'&&!yes))return;
   journeyChatBusy2113.add(i.id);renderChatHistory();
   void action(async()=>{
    try{
     const response=await post('/api/journey/respond',{userId:i.ownerId,journeyId:i.id,accept:yes});
     if(!response?.ok)throw Error('Risposta non confermata dal server.');
     if(current?.me?.id!==who||chatHistory.room!==room)return;
     for(const msg of chatHistory.messages)if(msg.journeyInvite?.id===i.id)msg.journeyInvite.status=yes?'accepted':'declined';
     toast(yes?'Accompagnamento accettato. Se il viaggio non è ancora iniziato, attendi la partenza.':'Non seguirai il percorso.');
     await refresh();await loadChat();
    }catch(error){if(current?.me?.id===who&&chatHistory.room===room)try{await loadChat();}catch{}throw error;}
    finally{journeyChatBusy2113.delete(i.id);if(current?.me?.id===who&&chatHistory.room===room)renderChatHistory();}
   });
  });
  $('journeyConfirmAddress2115').addEventListener('click',()=>action(()=>commitJourney2115('address')));
  $('journeyUseCurrent2109').addEventListener('click',()=>action(journeyGps2115));
  $('journeyConfirmGps2115').addEventListener('click',()=>action(()=>commitJourney2115('gps')));
  $('journeyActivate2115').addEventListener('click',()=>action(activateJourney2115));
  $('journeyStart').addEventListener('click',()=>action(v15JourneyStart));
  $('journeyArrived').addEventListener('click',()=>action(()=>v15JourneyEnd(true)));
  $('journeyCancel').addEventListener('click',()=>action(()=>v15JourneyEnd(false)));
  $('checkinContactsStatus').addEventListener('click',e=>{
    const dismiss=e.target.closest('[data-dismiss-mode]');if(!dismiss)return;
    dismiss.disabled=true;void action(async()=>{try{await dismissCompletedMode(dismiss);}finally{dismiss.disabled=false;}});
  });
  $('checkinStart').addEventListener('click',()=>action(v15CheckinStart));
  $('checkinConfirm').addEventListener('click',()=>action(()=>v15CheckinEnd(true)));
  $('checkinCancel').addEventListener('click',()=>action(()=>v15CheckinEnd(false)));
  $('premiumDetails').addEventListener('click',()=>{const panel=$('zyroPlanHelp'),button=$('premiumDetails');panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));button.querySelector('span').textContent=panel.hidden?'＋':'−';});
  for(const toggle of document.querySelectorAll('.zyro-quick-sos-optin'))toggle.addEventListener('change',event=>{
    const control=event.currentTarget,key=zyroQuickSOSStorageKey();
    if(!key||!(current?.me?.premiumActive || current?.me?.creatorPremium)||
       window.ZyroAndroidQuickSOSSupported!==true){
      control.checked=false;renderQuickSOSSettings();return;
    }
    try{if(control.checked)localStorage.setItem(key,'yes');else localStorage.removeItem(key);}
    catch{control.checked=false;toast('Impossibile salvare la preferenza SOS su questo dispositivo.',true);}
    renderQuickSOSSettings();
    if(control.checked)void action(requestZyroQuickSosTile);
  });
  for(const button of document.querySelectorAll('[data-zyro-add-tile]'))
    button.addEventListener('click',()=>void action(requestZyroQuickSosTile));
  $('zyroQuickSosReadGuide')?.addEventListener('click',()=>{
    openProfileSettings('help');
    const help=$('zyroHelpQuickSOS');if(help)help.open=true;
  });
  $('sosButton').addEventListener('click',()=>action(startSOS));
  $('stopSOS').addEventListener('click',()=>action(stopSOS));

  $('sosRecipientList').addEventListener('change',()=>{sosPending=[...$('sosRecipientList').querySelectorAll('[data-sos-to]:checked')].map(x=>x.dataset.sosTo);});
  $('saveSOSRecipients').addEventListener('click',()=>action(async()=>{const recipients=[...$('sosRecipientList').querySelectorAll('[data-sos-to]:checked')].map(x=>x.dataset.sosTo);await post('/api/settings/sos-recipients',{recipients});sosPending=null;await refresh();toast('Destinatari SOS salvati.');}));
  $('avatarGallery').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)action(()=>saveAvatar(file));e.target.value='';});
  $('avatarRemove').addEventListener('click',()=>action(async()=>{await post('/api/profile/avatar',{avatar:null});await refresh();toast('Foto profilo rimossa.');}));
  document.querySelectorAll('[data-chat-filter]').forEach(b=>b.addEventListener('click',()=>{chatCategory=b.dataset.chatFilter;document.querySelectorAll('[data-chat-filter]').forEach(t=>{const on=t===b;t.classList.toggle('active',on);t.setAttribute('aria-pressed',String(on));});renderChatRooms();}));
  $('chatManageCircles')?.addEventListener('click',()=>showView('circles'));
  let chatSearchFrame=0;
  $('chatSearch').addEventListener('input',e=>{chatSearch=e.target.value.trim();if(chatSearchFrame)return;chatSearchFrame=requestAnimationFrame(()=>{chatSearchFrame=0;if(current&&activeView==='chats')renderChatRooms();});});
  $('chatGroupInviteButton').addEventListener('click',()=>void action(makeChatGroupInvite));
  $('chatGroupCopy').addEventListener('click',()=>void action(async()=>{
    await copyInvite($('chatGroupInviteCode').textContent,'Codice del gruppo copiato.');
  }));
  $('chatGroupShare').addEventListener('click',()=>void action(async()=>{
    const code=$('chatGroupInviteCode').textContent;
    if(!/^G[A-F0-9]{18}$/.test(code))throw Error('Genera prima un codice gruppo.');
    if(navigator.share){try{await navigator.share({text:code});return;}catch(err){if(err?.name==='AbortError')return;}}
    await copyInvite(code,'Codice copiato. Puoi condividerlo con i membri del gruppo.');
  }));
  $('chatClose').addEventListener('click',()=>{closeChat();animateZyroScreen($('chatsView'));});
  $('chatForm').addEventListener('submit',e=>{e.preventDefault();action(async()=>{if(window.ZyroMediaComposer?.pending())return window.ZyroMediaComposer.send();const text=$('chatText').value.trim();if(!text&&!chatPhotoData)return;await sendChat(text,chatPhotoData);});});
  $('chatPhoto').addEventListener('change',e=>{if(window.ZyroMediaComposer)return;const file=e.target.files?.[0];if(file)action(async()=>{chatPhotoData=await imageData(file,520,105000);$('chatPendingPhoto').textContent='📷 '+file.name+' pronta da inviare';});});
  document.querySelectorAll('[data-quick]').forEach(b=>b.addEventListener('click',()=>action(()=>sendChat(b.dataset.quick,null,true))));
  $('reportSubmit').addEventListener('click',()=>action(submitReport));
  $('adminLoad').addEventListener('click',()=>{if(adminTab==='support')void ZyroSupport2100.loadStaff(true);else void action(adminLoad);});
  $('adminArchiveToggle').addEventListener('click',()=>{if(!current?.me?.isAdmin||adminTab==='recovery')return;adminArchivedView=!adminArchivedView;renderAdminLists();if(adminTab==='support'){ZyroSupport2100.renderStaff(true);void ZyroSupport2100.loadStaff(true);}else void action(adminLoad);});
  $('adminArchiveAll').addEventListener('click',()=>action(adminArchiveAll));
  document.querySelectorAll('[data-admin-tab]').forEach(b=>b.addEventListener('click',()=>showAdminTab(b.dataset.adminTab)));
  let adminFilterFrame=0;
  $('adminFilter').addEventListener('input',()=>{if(adminFilterFrame)return;adminFilterFrame=requestAnimationFrame(()=>{adminFilterFrame=0;if(current?.me?.isAdmin)renderAdminUsers();});});
  $('copyMyId').addEventListener('click',async()=>{if(!current)return;try{await copyAccountId(current.me.profileId);toast('ID profilo copiato.');}catch{toast('Copia non disponibile. Seleziona il codice e copialo manualmente.',true);}});
  $('pushButton').addEventListener('click',()=>action(enablePush));
  $('pushTestButton').addEventListener('click',()=>action(sendPushTest));
  $('closeListen').addEventListener('click',stopListening);
  $('deleteAccountForm').addEventListener('submit',event=>{
    event.preventDefault();
    void action(async()=>{
      if(!current)return;
      if(theftTriggered)throw Error('Prima ferma l’antifurto con la tua password.');
      if(!confirm('Eliminare definitivamente account e dati ZYRO 360? Posizione, SOS e protezioni si interromperanno. Questa operazione non può essere annullata.'))return;
      const button=event.currentTarget?.querySelector('button')||$('deleteAccountForm').querySelector('button');button.disabled=true;
      try{
        const pin=current.me.accountPinConfigured?await pinDialog('Conferma eliminazione','Inserisci il tuo PIN personale.',[{key:'pin',label:'PIN personale',pin:true}],'Conferma'):{};
        if(!pin)return;
        await post('/api/account/delete',{email:current.me.email,password:$('deleteAccountPassword').value,confirmation:$('deleteAccountConfirmation').value,...pin});
        stopListening();stopAudio();stopSiren();
        try{if(isZyroNativeAvailable())await nativeBackgroundSync({sharing:false,pick:false});}catch{}
        pickArmed=false;window.removeEventListener('devicemotion',motionListener);
        clearGeoWatch();++mapLocateSequence;mapLocateRequested=false;lastCoords=null;clearHomeGpsCamera();clearHeadingMotion();mapTracking=false;ownCentered=false;
        resetChatMemory();current=null;ZyroSupport2100.reset();window.ZyroModeration?.reset();socket?.close();socket=null;clearTimeout(wsRetry);clearInterval(refreshTimer);
        location.replace('/');
      }finally{button.disabled=false;$('deleteAccountPassword').value='';}
    });
  });
  $('logoutButton').addEventListener('click',()=>action(async()=>{if(theftTriggered)throw Error('Prima ferma l’antifurto usando la password del proprietario.');if(current?.me.sos && !confirm('Il tuo SOS è ancora attivo. Vuoi uscire? L’allarme resterà aperto ma GPS e microfono si interromperanno su questo dispositivo.'))return;stopListening();stopAudio();
    if(isZyroNativeAvailable())await nativeBackgroundSync({sharing:false,pick:false});
    pickArmed=false;window.removeEventListener('devicemotion',motionListener);await post('/api/logout');closeProfileSettings();showView('home');clearGeoWatch();++mapLocateSequence;mapLocateRequested=false;lastCoords=null;clearHomeGpsCamera();clearHeadingMotion();mapTracking=false;ownCentered=false;removeStableMap();mapHideFailure();resetChatMemory();current=null;ZyroSupport2100.reset();closeZyroTour2079();closeSubscriptionThanks2095();clearCreatorSubscriptions2095();window.ZyroModeration?.reset();chatRoom=null;sosPending=null;socket?.close();socket=null;deviceSyncKey='';clearInterval(refreshTimer);$('appScreen').classList.add('hidden');$('authScreen').classList.remove('hidden');connection(false);$('password').value='';toast('Sei uscito dal tuo account.');}));
  if('serviceWorker'in navigator && location.protocol==='https:')navigator.serviceWorker.register('/sw.js?v=zyro-chat-media-1212').then(reg=>reg.update().catch(()=>{})).catch(()=>{});
  try{const data=await api('/api/state');setState(data);closeProfileSettings();showView('home');connectSocket();}
  catch(err){
    if(err.status!==401) toast('Impossibile recuperare il profilo dal server: '+err.message,true);
    // 401 indicates a missing/expired session; a returning user signs in
    // with the same credentials. Never store passwords in localStorage.
  }
  // The authenticated Home (or sign-in screen) is usable before map tiles arrive.
  // Keep the map's own loading/error state and retries; do not hold the entire
  // app behind the native splash while the independent tile requests settle.
  await zyroWelcomeBeforeStart();
  announceZyroStartupReady();
  refreshTimer=setInterval(async()=>{if(current){try{await refresh();}catch{/* WebSocket reconnection is handled separately. */}}},45000);
  setInterval(verifySocketPresence,15000);
  window.addEventListener('online',()=>{if(current){verifySocketPresence();refresh().catch(()=>{});}});
  window.addEventListener('pagehide',()=>{ /* Browsers may suspend GPS, sensors and audio: never promise background safety. */ });
}
// Startup is invoked after onboarding declarations below.



// V41: swipe on page content, including cards and buttons; inputs/maps keep their gestures.
(() => {
 const order=['home','circles','modes','chats','settings'];
 let g=null, suppressUntil=0;
 function available(){return activeView!=='settings' && !$('appScreen').classList.contains('hidden') &&
  !document.body.classList.contains('zyro-settings-open') &&
  !Array.from(document.querySelectorAll('[aria-modal="true"]')).some(el=>
   el.getAttribute('aria-hidden')!=='true' && !el.inert && !el.closest('.hidden,[hidden]') && el.getClientRects().length>0);}
 function swipeSurface(el){
  if(!available())return false;
  for(let n=el;n && !n.matches('.view,.bottom-nav');n=n.parentElement){
   if(n.scrollWidth>n.clientWidth+4 && /auto|scroll/.test(getComputedStyle(n).overflowX))return false;
  }
  return true;
 }
 document.addEventListener('touchstart',e=>{
  // A new physical touch must not be blocked by a previous swipe's ghost-click guard.
  // Normal taps and vertical scrolls must never force modal/layout measurements.
   g=null;suppressUntil=0;if(e.touches.length!==1 || activeView==='settings' || $('appScreen').classList.contains('hidden') || document.body.classList.contains('zyro-settings-open'))return;
  const el=e.target instanceof Element?e.target:e.target.parentElement;
  if(!el?.closest('.view,.bottom-nav') || el.closest('input,textarea,select,[contenteditable="true"],audio,video,#liveMap,[role="slider"]'))return;
  const t=e.touches[0];if(t.clientX<24 || t.clientX>innerWidth-24)return;
  if(el.closest('[aria-modal="true"],.zw-hours'))return;
  g={id:t.identifier,x:t.clientX,y:t.clientY,time:performance.now(),view:activeView,axis:null,target:el};
 },{passive:true,capture:true});
 document.addEventListener('touchmove',e=>{
  if(!g)return;const t=e.touches.length===1&&e.touches[0].identifier===g.id?e.touches[0]:null;
  if(e.touches.length!==1 || !t){g=null;return;}
  const dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.axis && Math.max(Math.abs(dx),Math.abs(dy))>10){
   if(Math.abs(dx)>Math.abs(dy)*1.35&&swipeSurface(g.target))g.axis='x';else{g=null;return;}
  }
  // CSS touch-action:pan-y handles horizontal gestures; no scroll-blocking preventDefault.
 },{passive:true,capture:true});
 document.addEventListener('touchcancel',()=>{g=null;},{passive:true,capture:true});
 document.addEventListener('touchend',e=>{
  const s=g;g=null;if(!s || e.touches.length || activeView!==s.view)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===s.id);if(!t)return;
  const dx=t.clientX-s.x,dy=t.clientY-s.y;
  if(performance.now()-s.time>1200 || Math.abs(dx)<46 || Math.abs(dx)<Math.abs(dy)*1.35)return;
  if(s.axis==='x'?!available():!swipeSurface(s.target))return;
  const next=order[order.indexOf(activeView)+(dx<0?1:-1)];if(!next)return;
  suppressUntil=performance.now()+400;showView(next);
 },{passive:true,capture:true});
 document.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
})();


// Resume visual map updates when the app returns to the foreground.
document.addEventListener('visibilitychange',()=>{if(!document.hidden && activeView==='home'){stableMap?.resize();renderHeadingOnly();}});









let zyroThanksDialog2095=null,zyroThanksKey2095='',zyroThanksSaving2095=false;
function closeSubscriptionThanks2095(){
 const d=zyroThanksDialog2095;zyroThanksDialog2095=null;zyroThanksKey2095='';
 if(d){if(d.open)d.close();d.remove();}
}
function showSubscriptionThanks2095(){
 const me=current?.me,pending=me?.subscriptionThanksPending;
 if(!me||!pending?.id||!me.premiumActive||me.sos||me.alertKind==='pickpocket'||current?.alerts?.some(a=>a.userId!==me.id)||me.firstRegistrationTourPending){
  closeSubscriptionThanks2095();return;
 }
 const key=me.id+':'+pending.id;
 if(zyroThanksKey2095===key&&zyroThanksDialog2095?.open)return;
 if(document.querySelector('dialog[open],.zyro-owner-dialog-backdrop'))return;
 closeSubscriptionThanks2095();
 const d=document.createElement('dialog');d.id='zyroSubscriptionThanks2095';d.setAttribute('aria-labelledby','zyroThanksTitle2095');
 d.innerHTML='<div class="zyro-thanks-check" aria-hidden="true">✓</div><small>ZYRO 360</small><h2 id="zyroThanksTitle2095">Grazie per la tua fiducia!</h2><p>Il tuo abbonamento è attivo. Ora puoi utilizzare le funzioni incluse nel tuo piano per restare vicino alle persone che ami.</p><p>Configura i destinatari, i permessi e prova le modalità di protezione in sicurezza.</p><p data-thanks-error role="alert"></p><button type="button" data-thanks-continue>Inizia a usare Zyro 360</button>';
 const button=d.querySelector('[data-thanks-continue]');
 button.onclick=async()=>{
  if(zyroThanksSaving2095||current?.me?.id!==me.id)return;
  zyroThanksSaving2095=true;button.disabled=true;
  try{
   const result=await post('/api/billing/thanks/seen',{id:pending.id});
   if(result.ok!==true)throw Error('Conferma non disponibile.');
   if(current?.me?.id===me.id&&current.me.subscriptionThanksPending?.id===pending.id)current.me.subscriptionThanksPending=null;
   if(zyroThanksDialog2095===d)closeSubscriptionThanks2095();
  }catch{d.querySelector('[data-thanks-error]').textContent='Impossibile salvare la conferma. Riprova.';}
  finally{zyroThanksSaving2095=false;button.disabled=false;}
 };
 d.addEventListener('cancel',e=>{e.preventDefault();button.click();});
 document.body.append(d);zyroThanksDialog2095=d;zyroThanksKey2095=key;
 try{d.showModal();}catch{closeSubscriptionThanks2095();}
}
function renderBillingActions(){
 const android=window.ZyroBillingSupported===true&&hasZyroNativeBridge();
 const ready=!!current?.billingReady;
 document.querySelectorAll('[data-billing-open]').forEach(b=>{
  const creator=!!current?.me?.creatorPremium,gift=!!current?.me?.premiumGiftLifetime;
  if(b.hasAttribute('data-creator2195')!==creator)b.toggleAttribute('data-creator2195',creator);
  const panel=b.closest('#premiumPanel[data-single2195]');
  if(panel){const role=creator?'creator':gift?'gift':current?.me?.premiumActive?'active':'regular';if(panel.dataset.subRole2196!==role)panel.dataset.subRole2196=role;if(b.hidden!==(creator||gift))b.hidden=creator||gift;}
  const disabled=creator||gift||!(android&&ready);if(b.disabled!==disabled)b.disabled=disabled;
  setZyroTextIfChanged(b,creator?'👑 Zyro Creator · Accesso completo':gift?'✓ Accesso completo a vita':!ready?'Acquisti non disponibili':android?(current.me.premiumActive?'Gestisci abbonamento':'Attiva ZYRO 360 · 2,99 €/mese'):'Acquista dall’app Android');
 });
}
async function openPlayBilling(){
 if(!current?.billingReady)throw Error('Il prodotto ZYRO 360 2,99 €/mese non è ancora attivo su Google Play.');
 if(window.ZyroBillingSupported!==true)throw Error('Per gli acquisti installa la versione Android aggiornata.');
 await zyroNativeRequest('billing');
}
document.querySelectorAll('[data-billing-open]').forEach(b=>b.addEventListener('click',()=>action(openPlayBilling)));
window.addEventListener('zyro:android-ready',renderBillingActions);
window.addEventListener('focus',()=>{if(current)void action(refresh);});





function announceZyroStartupReady(){
 if(window.ZyroStartupReady)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  window.ZyroStartupReady=true;
  document.body.classList.remove('zyro-await-intro');
 }));
}

// Replaces the obsolete bundled first-registration guide on compatible Android releases.
window.ZyroRegistrationGuide1118=true;
const zyroTour2079=[
 ['welcome','Ora fai parte di ZYRO 360','Le persone che contano, sempre più vicine. Scopri come configurare la tua protezione e comunicare con la tua cerchia.','Il tuo account è pronto'],
 ['circle','Cerchie e posizione','Invita i tuoi contatti tramite ID e crea gruppi. Gli inviti devono essere accettati. Attiva la posizione solo quando vuoi condividerla con le persone autorizzate.','Connessione e privacy'],
 ['chat','Chat, chiamate e batteria','Scambia messaggi, effettua chiamate quando il servizio è disponibile e condividi la percentuale di batteria con i contatti autorizzati. La batteria degli amici è gratuita.','Funzioni gratuite'],
 ['sos','SOS: chiedi aiuto','Configura i destinatari in Modalità. Con l’abbonamento puoi inviare SOS manuale, rapido, Shake o Back Tap. Esegui prima la prova sicura dei gesti; servono permessi e un dispositivo compatibile.','Protezione in abbonamento'],
 ['pick','Pick Pocket · Antifurto','Attiva la protezione e scegli i destinatari. Un movimento sospetto può attivare sirena e avvisi. Le opzioni avanzate di blocco e squillo richiedono attivazione e autorizzazione.','Protezione in abbonamento'],
 ['map','Mappa e percorsi','Consulta la mappa, calcola un percorso e segui le indicazioni disponibili. Con la protezione attiva puoi individuare un contatto in SOS o con un avviso antifurto, se la sua posizione è disponibile.','GPS e connessione'],
 ['journey','Accompagnami e Check-in','Con l’abbonamento condividi un tragitto con i contatti che accettano la richiesta, oppure conferma di stare bene entro l’orario stabilito. In caso di ritardo possono partire avvisi.','Protezione in abbonamento'],
 ['places','I miei luoghi','Con l’abbonamento salva casa, scuola o lavoro e scegli chi può ricevere avvisi di arrivo. Puoi disattivare la funzione quando vuoi.','Protezione in abbonamento'],
 ['plan','Un unico abbonamento','Le modalità di protezione richiedono il piano unico da 2,99 €/mese. Prezzo e disponibilità si confermano su Google Play. Chat, batteria e assistenza di base restano gratuite.','Scegli liberamente'],
 ['ready','Tutto pronto per iniziare','Rispetta la privacy, non inviare falsi SOS e conserva password e PIN in modo sicuro. Le funzioni dipendono da permessi, connessione e dispositivo. In caso di emergenza chiama il 112: ZYRO 360 non sostituisce i soccorsi.','Usa ZYRO 360 responsabilmente']
];
const zyroTourArt2079={
 welcome:'<path d="M160 35 218 59v48c0 41-29 66-58 80-29-14-58-39-58-80V59Z" fill="#e1dcff" stroke="#7051cb" stroke-width="5"/><path class="zt-draw" d="m134 108 18 18 35-40" fill="none" stroke="#7051cb" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>',
 circle:'<path d="M55 150 160 62l105 88" stroke="#6684ce" stroke-width="4" stroke-dasharray="8 8" fill="none"/><g class="zt-pulse"><circle cx="160" cy="62" r="36" fill="#dcd7ff"/><circle cx="160" cy="62" r="22" fill="#7758cc"/></g><circle cx="55" cy="150" r="26" fill="#57bfce"/><circle cx="265" cy="150" r="26" fill="#71c99e"/><g fill="white"><circle cx="160" cy="57" r="7"/><path d="M146 77q14-22 28 0"/><circle cx="55" cy="145" r="6"/><path d="M44 161q11-18 22 0"/><circle cx="265" cy="145" r="6"/><path d="M254 161q11-18 22 0"/></g>',
 chat:'<g class="zt-float"><rect x="38" y="45" width="157" height="70" rx="22" fill="#6a75d3"/><path d="m60 108 0 20 24-20" fill="#6a75d3"/><g fill="white"><circle cx="86" cy="80" r="5"/><circle cx="116" cy="80" r="5"/><circle cx="146" cy="80" r="5"/></g></g><rect x="131" y="127" width="150" height="49" rx="13" fill="#b9e8d1"/><rect x="154" y="141" width="92" height="22" rx="5" fill="#effbf4"/><rect class="zt-charge" x="158" y="145" width="72" height="14" rx="3" fill="#30a877"/><rect x="247" y="148" width="6" height="9" rx="2" fill="#30a877"/>',
 sos:'<circle class="zt-pulse" cx="160" cy="105" r="73" fill="#ffd7df"/><circle cx="160" cy="105" r="52" fill="#e92e54"/><text x="160" y="115" text-anchor="middle" fill="white" font-size="29" font-weight="800">SOS</text><path d="M55 63q-35 42 0 84m210-84q35 42 0 84" stroke="#e92e54" stroke-width="5" fill="none" stroke-linecap="round"/>',
 pick:'<rect x="108" y="23" width="104" height="162" rx="22" fill="#284f83" transform="rotate(-8 160 105)"/><rect x="121" y="36" width="78" height="133" rx="13" fill="#d7efff" transform="rotate(-8 160 105)"/><g class="zt-pulse"><path d="M160 61 199 76v26q0 34-39 52-39-18-39-52V76Z" fill="#349bcf" stroke="#fff" stroke-width="3"/><rect x="146" y="101" width="28" height="25" rx="6" fill="white"/><path d="M151 101v-9a9 9 0 0 1 18 0v9" fill="none" stroke="white" stroke-width="4"/></g>',
 map:'<path d="m25 56 86-27 98 37 86-27v130l-86 27-98-37-86 27Z" fill="#cfe9de" stroke="#88c9bb" stroke-width="3"/><path d="M111 29v130m98-93v130M25 121l86-27 98 37 86-27" stroke="white" stroke-width="5" fill="none"/><path class="zt-route" d="M58 141 111 94l98 37 49-58" fill="none" stroke="#7657d5" stroke-width="7" stroke-linecap="round" stroke-dasharray="12 8"/><circle cx="58" cy="141" r="11" fill="#28a7e0" stroke="white" stroke-width="4"/><path d="M258 39a21 21 0 0 1 21 21c0 16-21 34-21 34s-21-18-21-34a21 21 0 0 1 21-21Z" fill="#7757cf"/><circle cx="258" cy="60" r="7" fill="white"/>',
 journey:'<circle cx="104" cy="105" r="68" fill="#dce8ff" stroke="#87a0df" stroke-width="4"/><path d="M104 61v44l30 19" fill="none" stroke="#5576c9" stroke-width="7" stroke-linecap="round"/><g class="zt-float"><circle cx="226" cy="133" r="45" fill="#3ba98b"/><path d="m206 133 14 14 26-30" stroke="white" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>',
 places:'<circle class="zt-pulse" cx="160" cy="105" r="83" fill="#d7eee7"/><path d="m98 98 62-53 62 53v73H98Z" fill="#5a9ec5"/><rect x="144" y="127" width="32" height="44" rx="4" fill="white"/><path d="m88 103 72-61 72 61" stroke="#426baf" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="234" cy="157" r="28" fill="#48b68b"/><path d="m222 157 8 8 16-18" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>',
 plan:'<rect class="zt-float" x="66" y="48" width="188" height="120" rx="23" fill="#6957bf"/><path d="M66 79h188" stroke="#bcb2f0" stroke-width="13"/><rect x="91" y="118" width="53" height="29" rx="6" fill="#e1d5ff"/><path d="M205 132h22" stroke="white" stroke-width="6" stroke-linecap="round"/>',
 ready:'<circle class="zt-pulse" cx="160" cy="105" r="79" fill="#d7f0e2"/><circle cx="160" cy="105" r="55" fill="#38a981"/><path class="zt-draw" d="m129 106 21 22 44-48" stroke="white" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
};
let zyroTourDialog2079=null,zyroTourAccount2079='',zyroTourFinishing2079=false;
function closeZyroTour2079(){
 const d=zyroTourDialog2079;zyroTourDialog2079=null;zyroTourAccount2079='';
 if(d){if(d.open)d.close();d.remove();}
}
function showZyroTour2079(){
 const me=current?.me;
 if(!me?.firstRegistrationTourPending||me.alertKind==='pickpocket'||me.sos||current?.alerts?.some(a=>a.active)){closeZyroTour2079();return;}
 if(zyroTourAccount2079===me.id&&zyroTourDialog2079?.open)return;
 closeZyroTour2079();
 const account=me.id,d=document.createElement('dialog');d.id='zyroTour2079';d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','zyroTourTitle2079');
 d.innerHTML='<header><b>ZYRO <span>360</span></b><small data-step></small></header><main><div data-art aria-hidden="true"></div><p data-kicker></p><h1 id="zyroTourTitle2079" tabindex="-1"></h1><p data-copy></p><p data-legal hidden></p><p data-error role="alert"></p></main><footer><div data-dots aria-hidden="true"></div><div data-actions><button type="button" data-prev>Indietro</button><button type="button" data-next>Continua</button></div></footer>';
 let index=-1,legalVersion='',legalBusy=false,legalAccepted=false;
 const q=sel=>d.querySelector(sel);
 const legal=document.createElement('section');
 legal.setAttribute('data-registration-terms','2093');
 legal.innerHTML='<p class="zyro-legal-intro">Leggi i documenti qui sotto. Scorri per consultarli integralmente e confermare la tua scelta.</p><div data-legal-documents aria-live="polite"></div><label class="zyro-legal-consent"><input type="checkbox" data-accept-terms disabled>Dichiaro di aver letto e accetto i Termini e condizioni e di aver preso visione dell’informativa Privacy.</label><button type="button" class="zyro-legal-retry" data-legal-retry hidden>Riprova a caricare i documenti</button>';
 q('[data-copy]').after(legal);
 const checkbox=legal.querySelector('[data-accept-terms]');
 const retry=legal.querySelector('[data-legal-retry]');
 const documents=legal.querySelector('[data-legal-documents]');
 function syncLegal(){
  checkbox.disabled=legalBusy||!legalVersion;
  q('[data-next]').disabled=legalBusy||!legalVersion||!checkbox.checked;
  q('[data-prev]').disabled=legalBusy;
 }
 async function loadDocument(url,title,operator){
  const res=await fetch(url,{credentials:'same-origin',cache:'no-store'});
  if(!res.ok)throw Error('Documento non disponibile.');
  const doc=new DOMParser().parseFromString(await res.text(),'text/html');
  const body=doc.querySelector('#documentBody');
  if(!body)throw Error('Documento non valido.');
  for(const field of body.querySelectorAll('[data-legal]')){
   const key=field.dataset.legal;
   if(!['name','address','email'].includes(key)||!operator?.[key])throw Error('Dati del gestore non disponibili.');
   field.textContent=String(operator[key]);
  }
  const sections=[...body.querySelectorAll('section')];
  if(!sections.length)throw Error('Documento vuoto.');
  const article=document.createElement('article');
  const heading=document.createElement('h2');heading.textContent=title;article.append(heading);
  for(const section of sections){
   for(const node of section.querySelectorAll('h2,p')){
    const el=document.createElement(node.tagName==='H2'?'h3':'p');
    el.textContent=node.textContent.trim();
    if(el.textContent)article.append(el);
   }
  }
  return article;
 }
 async function loadLegal(){
  if(legalBusy||current?.me?.id!==account||index!==-1)return;
  legalBusy=true;legalVersion='';checkbox.checked=false;retry.hidden=true;q('[data-error]').textContent='';documents.textContent='Caricamento dei documenti…';syncLegal();
  try{
   const status=await api('/api/legal/status',{cache:'no-store'});
   if(current?.me?.id!==account||!d.isConnected)return;
   if(!status.authenticated||!status.ready||!status.version)throw Error('Documenti non disponibili. Riprova.');
   if(status.accepted===true){legalAccepted=true;index=0;render();return;}
   const articles=await Promise.all([
    loadDocument('/terms.html','Termini e condizioni',status.operator),
    loadDocument('/privacy.html','Informativa Privacy',status.operator)
   ]);
   if(current?.me?.id!==account||!d.isConnected)return;
   documents.replaceChildren(...articles);
   legalVersion=String(status.version);
  }catch{if(d.isConnected){documents.textContent='';q('[data-error]').textContent='Impossibile caricare i documenti ufficiali. Riprova.';retry.hidden=false;}}
  finally{legalBusy=false;if(index===-1&&d.isConnected)syncLegal();}
 }
 checkbox.onchange=syncLegal;retry.onclick=()=>void loadLegal();
 function render(){
  legal.hidden=index!==-1;
  d.toggleAttribute('data-legal-mode',index===-1);
  q('[data-art]').hidden=index===-1;
  q('[data-kicker]').hidden=index===-1;
  q('[data-copy]').hidden=index===-1;
  if(index===-1){
   q('[data-step]').textContent='Prima di iniziare';
   q('[data-art]').innerHTML='';q('h1').textContent='Termini e Privacy';q('[data-legal]').hidden=true;
   q('[data-dots]').innerHTML='';q('[data-prev]').textContent='Esci';q('[data-next]').textContent='Accetta e continua';syncLegal();q('main').scrollTop=0;q('h1').focus({preventScroll:true});return;
  }
  q('[data-error]').textContent='';q('[data-next]').disabled=false;q('[data-prev]').textContent='Indietro';
  const [art,title,copy,kicker]=zyroTour2079[index];
  q('[data-step]').textContent=(index+1)+' / '+zyroTour2079.length;
  q('[data-art]').innerHTML='<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg"><ellipse cx="160" cy="105" rx="145" ry="99" fill="#edf1ff"/>'+zyroTourArt2079[art]+'</svg>';
  q('[data-kicker]').textContent=kicker;q('h1').textContent=title;q('[data-copy]').textContent=copy;
  q('[data-legal]').hidden=true;
  q('[data-dots]').innerHTML=zyroTour2079.map((_,i)=>'<i'+(i===index?' class="on"':'')+'></i>').join('');
  q('[data-prev]').disabled=index===0;q('[data-next]').textContent=index===zyroTour2079.length-1?'Inizia ad usare l’app':'Continua →';
  q('main').scrollTop=0;q('h1').focus({preventScroll:true});
 }
 q('[data-prev]').onclick=()=>{if(index===-1){if(!legalBusy&&current?.me?.id===account)$('logoutButton')?.click();return;}if(index>0&&!zyroTourFinishing2079){index--;render();}};
 q('[data-next]').onclick=async()=>{
  if(zyroTourFinishing2079||current?.me?.id!==account)return;
  if(index===-1){
   if(legalBusy||!legalVersion||!checkbox.checked)return;
   legalBusy=true;syncLegal();q('[data-error]').textContent='';
   try{
    const result=await post('/api/legal/accept',{version:legalVersion,accepted:true});
    if(result.ok!==true||result.version!==legalVersion)throw Error('Accettazione non confermata.');
    if(current?.me?.id===account&&d.isConnected){legalAccepted=true;index=0;render();}
   }catch{q('[data-error]').textContent='Impossibile salvare l’accettazione. Riprova.';retry.hidden=false;}
   finally{legalBusy=false;if(index===-1)syncLegal();}
   return;
  }
  if(!legalAccepted)return;
  if(index<zyroTour2079.length-1){index++;render();return;}
  zyroTourFinishing2079=true;q('[data-next]').disabled=true;q('[data-error]').textContent='';
  try{const result=await post('/api/account/first-registration-tour/complete',{});if(result.ok!==true)throw Error('Riprova.');if(current?.me?.id===account){current.me.firstRegistrationTourPending=false;closeZyroTour2079();}}
  catch{q('[data-error]').textContent='Impossibile salvare il completamento. Riprova.';}
  finally{zyroTourFinishing2079=false;q('[data-next]').disabled=false;}
 };
 d.addEventListener('cancel',e=>{e.preventDefault();if(index>0&&!zyroTourFinishing2079){index--;render();}});
 document.body.append(d);zyroTourDialog2079=d;zyroTourAccount2079=account;
 try{d.showModal();render();void loadLegal();}catch{closeZyroTour2079();}
}
async function zyroWelcomeBeforeStart(){showZyroTour2079();}

// Copy compatibility for already-installed Android releases: the advanced
// Pick Pocket panel is inserted asynchronously by its native WebView asset.
(function zyroUnifiedPickPocketCopy(){
 const updated="La protezione avanzata blocca automaticamente lo schermo in caso di possibile furto. Soltanto se è attiva, i contatti da te autorizzati possono richiedere squillo o blocco da remoto durante l’allarme. Gestisci e revoca i singoli permessi in Profilo → Impostazioni aggiuntive → Persone invitate. Tutto è facoltativo.";
 function patch(){
   const panel=document.getElementById('zyroPickAdvancedV137');
   if(!panel)return false;
   const desc=panel.querySelector('p');
   if(desc && desc.textContent.includes('Premium e Family'))desc.textContent=updated;
   return true;
 }
 function watch(){
   if(patch())return;
   const host=document.getElementById('pickPanel');
   if(!host)return;
   const observer=new MutationObserver(()=>{if(patch())observer.disconnect();});
   observer.observe(host,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});
 else watch();
})();

// Support UI uses textContent for every user/staff message.
const ZyroSupport2100=(()=>{
 const by=id=>document.getElementById(id);
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(label,fn)=>{const b=node('button',label,'btn btn-outline');b.type='button';b.onclick=fn;return b;};
 const owner=()=>String(current?.me?.id||'');
 const staff=()=>current?.me?.isAdmin===true;
 const date=t=>new Date(t).toLocaleString('it-IT');
 const label=s=>({open:'Ricevuta',in_review:'In revisione',answered:'Risposta inviata',closed:'Conclusa'})[s]||'Ricevuta';
 const nonce=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 let account='',mine=[],admin=[],pending=null,loading=false,staffLoading=false,lastLoad=0,lastStaff=0,notice=null,pausedUntil=0,serial=0,staffRevision=0,staffQueued=false;
 const isMine=()=>activeSettingsPane==='support'&&by('profileSettingsDrawer')?.classList.contains('is-open');
 const isStaff=()=>staff()&&activeSettingsPane==='admin'&&adminTab==='support'&&by('profileSettingsDrawer')?.classList.contains('is-open');
 function reset(){
  serial++;staffRevision++;staffQueued=false;account=owner();mine=[];admin=[];pending=null;loading=false;staffLoading=false;lastLoad=0;lastStaff=0;pausedUntil=0;
  notice?.remove();notice=null;
  for(const id of ['zyroSupportMine2100','zyroSupportStaffList2100'])by(id)?.replaceChildren();
  if(by('zyroSupportCount2100'))by('zyroSupportCount2100').textContent='—';
  if(by('zyroSupportStaffList2100'))by('zyroSupportStaffList2100').hidden=true;
  if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=!staff()||adminTab!=='support';
  if(by('zyroSupportMessage2100'))by('zyroSupportMessage2100').value='';
  if(by('zyroSupportStatus2100'))by('zyroSupportStatus2100').textContent='';
 }
 function check(){if(account!==owner())reset();if(!staff()){admin=[];lastStaff=0;if(by('zyroSupportStaffList2100'))by('zyroSupportStaffList2100').hidden=true;if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=true;by('zyroSupportStaffList2100')?.replaceChildren();}}
 function showMessage(title,body,ack){
  if(notice||document.querySelector('dialog[open]'))return false;
  const d=node('dialog',null,'zyro-support-notice2100');d.setAttribute('aria-label',title);
  const icon=node('div','✉','zyro-support-seal2100'),h=node('h2',title),p=node('p',body),error=node('p','','setting-description');
  const ok=button('Ho letto',async()=>{if(ok.disabled)return;ok.disabled=true;try{if(ack)await ack();d.close();}catch(e){error.textContent=e.message;}finally{ok.disabled=false;}});
  const later=button('Più tardi',()=>{pausedUntil=Date.now()+60000;d.close();});
  d.append(icon,node('small','ASSISTENZA ZYRO 360'),h,p,error,ok);if(ack)d.append(later);
  d.addEventListener('cancel',e=>{e.preventDefault();if(ack)later.click();else ok.click();});
  d.addEventListener('close',()=>{if(notice===d)notice=null;d.remove();});
  document.body.append(d);notice=d;try{d.showModal();return true;}catch{notice=null;d.remove();return false;}
 }
 function safeNotice(){
  if(!account||document.hidden||notice||Date.now()<pausedUntil||!by('appScreen')||by('appScreen').classList.contains('hidden')||current?.me?.sos||current?.me?.alertKind==='pickpocket'||current?.alerts?.some(a=>a.userId!==account)||current?.me?.firstRegistrationTourPending||current?.me?.subscriptionThanksPending||document.querySelector('dialog[open],.zyro-owner-dialog-backdrop')||!by('theftOverlay')?.classList.contains('hidden'))return;
  const item=mine.flatMap(t=>t.replies.filter(m=>!m.seenAt).map(m=>({t,m}))).sort((a,b)=>a.m.at-b.m.at)[0];
  if(!item)return;
  const id=account;
  showMessage('Hai una risposta dall’assistenza',item.m.body,async()=>{
   if(owner()!==id)throw Error('Account cambiato.');
   await post('/api/support/read',{ticketId:item.t.id,messageId:item.m.id});
   if(owner()===id){item.m.seenAt=Date.now();renderMine();}
  });
 }
 function renderMine(){
  const root=by('zyroSupportMine2100');if(!root)return;
  root.replaceChildren(node('h3','Le mie richieste'));
  if(!mine.length){root.append(node('p','Non hai ancora inviato richieste.','setting-description'));return;}
  for(const t of mine){
   const c=node('article',null,'zyro-support-card2100');
   c.append(node('strong',t.category+' · '+label(t.status)),node('small',date(t.at)),node('p',t.message));
   for(const m of t.replies){const b=node('div',null,'zyro-support-reply2100');b.append(node('strong','Assistenza Zyro 360'),node('small',date(m.at)),node('p',m.body));c.append(b);}
   root.append(c);
  }
 }
 async function loadMine(force=false){
  check();if(!account||loading||!force&&Date.now()-lastLoad<30000)return;
  const id=account,version=serial;loading=true;lastLoad=Date.now();
  try{const x=await api('/api/support/mine');if(owner()!==id||serial!==version)return;mine=x.tickets||[];if(isMine())renderMine();safeNotice();}
  catch(e){if(owner()===id&&isMine())by('zyroSupportStatus2100').textContent=e.message;}
  finally{if(serial===version)loading=false;}
 }
 function renderStaff(force=false){
  if(!isStaff())return;
  const root=by('zyroSupportStaffList2100');if(!force&&(root.querySelector('textarea:focus')||Array.from(root.querySelectorAll('textarea')).some(e=>e.value.trim())))return;
  const expanded=new Set(Array.from(root.querySelectorAll('details[open]')).map(e=>e.dataset.ticket));root.replaceChildren();
  const visible=admin.filter(t=>(t.status==='closed')===adminArchivedView);
  if(!visible.length){root.append(node('p','Nessuna richiesta.','setting-description'));return;}
  for(const t of visible){
   const c=node('article',null,'zyro-support-card2100');c.append(node('strong',t.sender.name),node('small',t.sender.email),node('small',t.category+' · '+label(t.status)+' · '+date(t.at))); const info=node('details',null,'zyro2101-identity');info.dataset.ticket=t.id;info.open=expanded.has(t.id);info.append(node('summary','Dati identificativi'));for(const [k,v] of [['ID profilo',t.sender.profileId],['ID interno',t.sender.id],['IP registrazione',t.sender.registrationIp],['Ultimo IP rilevato',t.sender.lastLoginIp]])info.append(node('p',k+': '+(v||'Non disponibile')));c.append(info,node('p',t.message));
   for(const m of t.replies)c.append(node('p','Risposta · '+date(m.at)+'\n'+m.body,'zyro-support-reply2100'));
   if(t.status==='open')c.append(button('Prendi in carico',async()=>{if(!staff())return;try{await post('/api/admin/support/review',{ticketId:t.id});await loadStaff(true);}catch(e){toast(e.message,true);}}));
   if(t.status!=='closed'){
    const box=node('textarea');box.rows=4;box.maxLength=2000;box.placeholder='Scrivi la risposta dopo la verifica';box.setAttribute('aria-label','Risposta al ticket di '+t.sender.name);
    const status=node('p','','setting-description'),checkBox=node('input');checkBox.type='checkbox';checkBox.checked=true;const lab=node('label','Concludi la pratica dopo la risposta');lab.prepend(checkBox);
    let reqId='',sentBody='';
    const send=button('Invia risposta',async()=>{if(!staff()||send.disabled)return;const id=owner(),body=box.value.trim();if(body.length<3){status.textContent='Scrivi almeno 3 caratteri.';return;}if(sentBody!==body){reqId=nonce();sentBody=body;}send.disabled=true;try{await post('/api/admin/support/reply',{ticketId:t.id,body,requestId:reqId,close:checkBox.checked});if(owner()===id&&staff()){box.value='';status.textContent='Risposta inviata.';staffRevision++;if(checkBox.checked){t.status='closed';by('zyroSupportCount2100').textContent=String(admin.filter(t=>t.status!=='closed').length);renderAdminArchiveControls();renderStaff(true);}await loadStaff(true);}}catch(e){status.textContent=e.message;}finally{send.disabled=false;}});
    c.append(box,lab,send,status);
   }
   root.append(c);
  }
 }
 async function loadStaff(force=false){
  check();if(!account||!staff())return;if(staffLoading){if(force)staffQueued=true;return;}if(!force&&Date.now()-lastStaff<30000)return;
  const id=account,version=serial,revision=staffRevision;staffLoading=true;lastStaff=Date.now();
  try{const x=await api('/api/admin/support');if(owner()!==id||serial!==version||!staff())return;if(revision!==staffRevision){staffQueued=true;return;}admin=x.tickets||[];by('zyroSupportCount2100').textContent=String(x.pending||0);if(adminTab==='support')renderAdminArchiveControls();if(isStaff())renderStaff(false);}
  catch(e){if(isStaff())toast(e.message,true);}
  finally{if(serial===version){staffLoading=false;if(staffQueued){staffQueued=false;void loadStaff(true);}}}
 }
 function install(){
  const menu=by('zyroSettingsMenu'),host=by('zyroSettingsPanels');if(!menu||!host||by('zyroSupportPane2100'))return;
  const entry=node('button');entry.id='zyroSupportMenu2100';entry.type='button';entry.dataset.settingsTarget='support';const glyph=node('span','✉','zyro-settings-glyph'),copy=node('span','Assistenza prioritaria Zyro 360');copy.append(node('small','Problemi tecnici, richieste e risposte'));entry.append(glyph,copy,node('b','›'));
  const help=menu.querySelector('[data-settings-target="help"]');if(help)help.after(entry);else menu.append(entry);
  entry.onclick=()=>{showProfileSettingsPane('support');renderMine();void loadMine(true);};
  const pane=node('section',null,'zyro-settings-pane zyro-support-pane2100');pane.id='zyroSupportPane2100';pane.dataset.pane='support';pane.hidden=true;
  const intro=node('p','Descrivi un problema o inviaci una richiesta. La segnalazione è privata e sarà consultabile soltanto da te e dallo staff autorizzato. Non inserire password, PIN o dati di pagamento. In emergenza chiama il 112.');
  const form=node('form'),category=node('select');category.setAttribute('aria-label','Categoria');for(const c of ['SOS','Pick Pocket','GPS e mappa','Chat e chiamate','Account e abbonamento','Altro']){const o=node('option',c);o.value=c;category.append(o);}
  const message=node('textarea');message.id='zyroSupportMessage2100';message.rows=6;message.maxLength=2000;message.required=true;message.placeholder='Spiega cosa è successo…';message.setAttribute('aria-label','Descrizione del problema');
  const send=node('button','Invia segnalazione','btn btn-primary btn-wide');send.type='submit';const status=node('p','','setting-description');status.id='zyroSupportStatus2100';status.setAttribute('role','status');
  form.append(node('label','Categoria'),category,node('label','Messaggio'),message,send,status);
  form.onsubmit=async e=>{e.preventDefault();check();if(!account||send.disabled)return;const id=account,m=message.value.trim(),cat=category.value;if(m.length<10){status.textContent='Scrivi almeno 10 caratteri.';return;}if(!pending||pending.message!==m||pending.category!==cat)pending={message:m,category:cat,requestId:nonce()};send.disabled=true;
   try{const result=await post('/api/support/create',pending);if(owner()!==id)return;if(result.ok!==true)throw Error('Invio non confermato.');pending=null;message.value='';status.textContent=result.message;void loadMine(true);showMessage('Segnalazione ricevuta',result.message,null);}
   catch(err){if(owner()===id)status.textContent=err.message;}finally{send.disabled=false;}
  };
  const history=node('div');history.id='zyroSupportMine2100';pane.append(intro,form,history);host.append(pane);
  const panel=by('zyroAdminPanel'),tabs=panel?.querySelector('.zyro-admin-tabs');if(tabs){
   const section=node('section',null,'zyro-support-staff2100');section.id='zyroSupportStaff2100';section.hidden=true;
   const b=button('Assistenza prioritaria',()=>{if(!staff())return;void loadStaff(true);});b.dataset.adminTab='support';b.setAttribute('aria-controls','zyroSupportStaffList2100');b.setAttribute('aria-pressed','false');const count=node('b','—');count.id='zyroSupportCount2100';b.append(document.createTextNode(' · '),count);const list=node('div');list.id='zyroSupportStaffList2100';list.hidden=true;section.append(list);tabs.append(b);by('adminRecoveryRequests').after(section);
  }
 }
 function tick(){
  check();if(!account||document.hidden)return;
  const menu=by('zyroSettingsMenu'),entry=by('zyroSupportMenu2100'),help=menu?.querySelector('[data-settings-target="help"]');if(menu?.dataset.auroraGrouped&&entry&&help&&help.nextElementSibling!==entry)help.after(entry);
  if(notice&&(current?.me?.sos||current?.me?.alertKind==='pickpocket'||current?.alerts?.some(a=>a.userId!==account))){pausedUntil=Date.now()+15000;notice.close();}
  if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=!staff()||adminTab!=='support';
  void loadMine();if(staff())void loadStaff();safeNotice();
 }
 function start(){install();window.addEventListener('zyro:presence-state',tick);window.addEventListener('zyro:android-resume',()=>{void loadMine(true);void loadStaff(true);tick();});setInterval(tick,2500);}
 return {start,reset,tick,renderStaff,loadStaff,archiveCount:()=>admin.filter(t=>t.status==='closed').length,notify(type){if(type==='support-message')void loadMine(true);if(type==='support-new'&&staff())void loadStaff(true);}};
})();

// Decorative illustrations only; never simulate an actual alert or change SOS controls.
function installSosIllustrations2101(){
 // This is decorative; do not rebuild strings or inspect inserted artwork on every timer tick.
 const needsArt=['zyroQuickSos2006','zyroShakeSos2001'].some(id=>{
  const panel=document.getElementById(id);return panel&&!panel.querySelector(':scope > .zyro-sos-art2101');
 });
 if(!needsArt)return;
 const phone='<rect x="61" y="12" width="58" height="96" rx="14" fill="#183653"/><rect x="65" y="16" width="50" height="88" rx="11" fill="#f9fcff"/><rect x="80" y="22" width="20" height="4" rx="2" fill="#a3b3c7"/><rect x="78" y="96" width="24" height="3" rx="1.5" fill="#a3b3c7"/>';
 const quick='<g class="zyro2101-quick-phone">'+phone+'<rect x="70" y="32" width="40" height="53" rx="6" fill="#e1e9fa"/><rect x="74" y="38" width="12" height="10" rx="3" fill="#b3c5e1"/><rect x="94" y="38" width="12" height="10" rx="3" fill="#b3c5e1"/><rect x="74" y="53" width="32" height="24" rx="6" fill="#d6315d"/><text x="90" y="68" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="10" font-weight="800">SOS</text></g><circle class="zyro2101-tap" cx="105" cy="72" r="13" fill="#da4975" opacity=".3"/><g class="zyro2101-tap-hand"><path d="M108 100V75c0-6-8-6-8 0v9l-4-3c-4-2-7 2-4 6l12 15q5 7 15 3l8-5V83q-1-5-6-3-2-6-7-2v-3q-1-5-6-3" fill="#fff4f7" stroke="#a92b57" stroke-width="1.8" stroke-linejoin="round"/></g><path d="M39 32v32m-6-6 6 6 6-6" fill="none" stroke="#6375bd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
 const shake='<g class="zyro2101-shake-phone">'+phone+'<path d="M90 39l17 8v14c0 12-10 20-17 24-7-4-17-12-17-24V47z" fill="#d6315d"/><text x="90" y="63" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="800">SOS</text></g><g fill="none" stroke="#d6315d" stroke-width="3" stroke-linecap="round" class="zyro2101-shake-waves"><path d="M47 42q-10 16 0 32m-10-37q-15 21 0 42M133 42q10 16 0 32m10-37q15 21 0 42"/></g>';
 for(const [id,body,kind] of [['zyroQuickSos2006',quick,'quick'],['zyroShakeSos2001',shake,'shake']]){
  const panel=document.getElementById(id);if(!panel||panel.querySelector(':scope > .zyro-sos-art2101'))continue;
  const n=document.createElement('div');n.className='zyro-sos-art2101';n.dataset.kind=kind;n.setAttribute('aria-hidden','true');
  n.innerHTML='<svg viewBox="0 0 180 120" focusable="false"><ellipse cx="90" cy="63" rx="73" ry="48" fill="#e5d7fa" opacity=".7"/>'+body+'</svg>';
  const header=panel.querySelector(':scope > header');if(header)header.after(n);else panel.prepend(n);
 }
}


// Private-circle removal is not an SOS action. Installed Android wrappers
// classify native confirm() by the presence of the word SOS in its message.
// Use the existing accessible web dialog for this one action, keeping the
// same authenticated endpoints, duplicate-link handling and group warning.
function installPrivateCircleRemoval2104(){
 let pending=false;
 const peerOf=(c,me)=>{
  const ids=[...new Set((c?.members||[]).map(m=>m.id).filter(Boolean))];
  return c?.kind==='direct'&&ids.length===2&&ids.includes(me)?ids.find(id=>id!==me):null;
 };
 const snapshot=(me,peer)=>{
  const all=current?.circles||[];
  const links=all.filter(c=>peerOf(c,me)===peer);
  const shared=all.some(c=>c.kind!=='direct'&&(c.members||[]).some(m=>m.id===me)&&(c.members||[]).some(m=>m.id===peer));
  return {links,shared,key:JSON.stringify([shared,links.map(c=>[c.id,Boolean(c.mine)]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))])};
 };
 document.addEventListener('click',async event=>{
  const button=event.target?.closest?.('#circlesView button.zyro1116-remove');
  if(!button)return;
  // Stop the old native confirm handler before it can classify this as SOS.
  event.preventDefault();event.stopImmediatePropagation();
  if(pending||button.disabled)return;
  const me=current?.me?.id;
  const circleId=button.closest('.circle-card')?.dataset.circle;
  const circle=(current?.circles||[]).find(c=>c.id===circleId);
  const peer=me&&peerOf(circle,me);
  if(!peer){toast('Collegamento non disponibile. Aggiorna la cerchia e riprova.',true);return;}
  const before=snapshot(me,peer);
  if(!before.links.length)return;
  const name=circle.members.find(m=>m.id===peer)?.name||'questo contatto';
  const description='Vuoi rimuovere '+name+' dalla tua cerchia privata?\n\n'+
   (before.shared?'Il collegamento privato verrà interrotto. Poiché avete anche un gruppo in comune, SOS, posizione, chat e altre autorizzazioni potrebbero rimanere disponibili tramite quel gruppo. Controlla i permessi del gruppo e quelli individuali.':'Non potrete più ricevere gli SOS l’uno dell’altro, condividere la posizione o utilizzare le altre funzioni riservate ai contatti della cerchia. I permessi collegati verranno revocati dal server.')+
   '\n\nPer ripristinare il collegamento privato dovrai inviare un nuovo invito e attendere che venga accettato.';
  pending=true;
  let completed=0;
  try{
   if(!await zyroOwnerDialog({title:'Rimuovi dalla cerchia',description,submitLabel:'Rimuovi',danger:true,eyebrow:'ZYRO 360 · CERCHIE'}))return;
   if(current?.me?.id!==me||snapshot(me,peer).key!==before.key){
    toast('Il collegamento è cambiato. Controlla la cerchia e riprova.',true);return;
   }
   for(const c of before.links){
    if(current?.me?.id!==me)throw Error('Account cambiato. Operazione interrotta.');
    await post(c.mine?'/api/circles/delete':'/api/circles/leave',{circleId:c.id});completed++;
   }
   if(current?.me?.id!==me)return;
   await refresh();
   toast('Collegamento privato rimosso.');
  }catch(error){
   if(current?.me?.id!==me)return;
   try{await refresh();}catch{}
   toast(completed?'Rimozione parziale. Controlla i collegamenti rimasti e riprova.':(error?.message||'Rimozione non riuscita.'),true);
  }finally{pending=false;}
 },true);
}
installPrivateCircleRemoval2104();

init();





// Places compatibility: shared app.js is loaded by all installed Android entry pages.
(()=>{const load=()=>{if(!document.getElementById('modesView'))return;
 if(!document.querySelector('link[href^="/zyro-places-consent.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/zyro-places-consent.css?v=2';document.head.append(l);}
 if(!window.ZyroPlaces&&!document.querySelector('script[src^="/zyro-places-consent.js"]')){const s=document.createElement('script');s.src='/zyro-places-consent.js?v=2';document.head.append(s);}
};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true});else load();})();


// 2121: ID-only circle invites; old QR links are ignored.
;(()=>{
'use strict';
const idInput=document.getElementById('profileInviteId');
if(!idInput)return;
const who=()=>current?.me?.id||'';
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n;};
const u=new URL(location.href);if(u.searchParams.has('qrInvite')){u.searchParams.delete('qrInvite');try{history.replaceState(null,'',u.pathname+u.search+u.hash);}catch{}}
if(idInput){
 idInput.removeAttribute('readonly');idInput.removeAttribute('disabled');
 idInput.style.setProperty('user-select','text','important');idInput.style.setProperty('-webkit-user-select','text','important');
 const wrap=el('div',null,'zq2120-id-row'),paste=el('button','Incolla','zq2120-secondary');paste.type='button';idInput.before(wrap);wrap.append(idInput,paste);
 paste.onclick=async()=>{
  const me=who();if(!me)return;
  try{
   let value='';
   if(isZyroNativeAvailable())try{const q=await zyroNativeRequest('device2120-paste-id',{});value=q.id||'';}catch{}
   if(!value&&navigator.clipboard?.readText)value=await navigator.clipboard.readText();
   if(me!==who())return;
   value=String(value||'').trim().toUpperCase();
   if(!/^[A-Z0-9]{2,20}-[A-F0-9]{16}$/.test(value))throw Error('Copia prima un ID profilo Zyro 360 completo.');
   idInput.value=value;idInput.dispatchEvent(new Event('input',{bubbles:true}));idInput.focus();idInput.setSelectionRange(value.length,value.length);
  }catch(e){idInput.focus();toast(e.message||'Tieni premuto sul campo ID e scegli Incolla.',true);}
 };
}

const st=el('style');st.textContent='#circlesView .zq2120-id-row{display:flex;align-items:center;gap:8px;min-width:0}#circlesView .zq2120-id-row input{flex:1;min-width:0}#circlesView .zq2120-id-row button{width:auto!important;flex:none;min-height:44px;background:linear-gradient(130deg,#e3f2ff,#e9e2fc)!important;color:#425795!important;border-radius:12px!important}';document.head.append(st);
})();

// 2119: explicit voice recording with local preview, and live quick-message reactions.
;(()=>{
'use strict';
const form=document.getElementById('chatForm'),conv=document.getElementById('chatConversation');
if(!form||!conv||window.ZyroVoice2119)return;
const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(cls)n.className=cls;return n;};
const makeButton=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b;};
const mic=makeButton('',()=>void begin());mic.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 10v1.5a6.5 6.5 0 0 0 13 0V10M12 18v3.5m-3 0h6"/></svg>';mic.id='zyroVoiceMic2119';mic.setAttribute('aria-label','Registra messaggio vocale');mic.title='Registra messaggio vocale';
form.insertBefore(mic,document.getElementById('chatSend'));
const panel=el('section',null,'zv2119-record'),status=el('p',''),preview=el('audio');status.setAttribute('role','status');preview.controls=true;preview.hidden=true;
const stop=makeButton('',()=>finish()),send=makeButton('',()=>void upload()),discard=makeButton('',cancel),play=makeButton('',()=>{if(preview.paused)void preview.play().catch(()=>toast('Audio non disponibile.',true));else preview.pause();});
const glyph=(d)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
function actionIcon(b,label,art,cls){b.innerHTML=glyph(art);b.setAttribute('aria-label',label);b.title=label;b.className=cls;}
actionIcon(stop,'Termina registrazione','<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>','zv2120-stop');
actionIcon(send,'Invia vocale','<path d="m3 11 18-8-7 18-3-7-8-3Zm8 3 10-11"/>','zv2120-send');
actionIcon(discard,'Annulla vocale','<path d="m6 6 12 12M18 6 6 18"/>','zv2120-discard');
const playArt='<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>';
const pauseArt='<path d="M9 5v14m6-14v14" stroke-width="4"/>';
actionIcon(play,'Ascolta anteprima',playArt,'zv2120-play');
play.hidden=true;preview.controls=false;preview.hidden=true;
preview.addEventListener('play',()=>{play.innerHTML=glyph(pauseArt);play.setAttribute('aria-label','Metti in pausa');});
for(const event of ['pause','ended'])preview.addEventListener(event,()=>{play.innerHTML=glyph(playArt);play.setAttribute('aria-label','Ascolta anteprima');});
const middle=el('div',null,'zv2120-middle'),wave=el('div',null,'zv2120-wave');
wave.setAttribute('aria-hidden','true');
for(let i=0;i<24;i++){const bar=el('i');bar.style.setProperty('--h','3px');bar.style.setProperty('--i',String(i));wave.append(bar);}
middle.append(wave,status);panel.append(discard,play,middle,preview,stop,send);panel.hidden=true;form.append(panel);
const css=el('style');css.textContent=
'html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm{display:grid!important;grid-template-columns:minmax(0,1fr) 40px 40px auto!important;gap:5px!important;align-items:center!important;}'+
'html[data-theme] body #chatConversation #zyroVoiceMic2119{min-width:0!important;width:40px!important;height:44px!important;padding:0!important;border-radius:13px!important;background:#f0edff!important;color:#5143a3!important;-webkit-text-fill-color:#5143a3!important;font-size:19px!important;}'+
'#chatConversation .zv2119-record{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:linear-gradient(130deg,#f6fbff,#eeeaff);border:1px solid #d2d7ed;border-radius:15px;padding:8px;flex-shrink:0;color:#354575;}#chatConversation .zv2119-record p,#chatConversation .zv2119-record audio{width:100%;margin:0;}#chatConversation .zv2119-record button{flex:1;min-width:0;min-height:40px;font-size:12px;white-space:normal;}'+
'html[data-theme] body #appScreen #chatConversation .zv2119-record [hidden],html[data-theme] body #appScreen #chatConversation .zv2119-record[hidden]{display:none!important;}'+
'#chatMessages .zv2119-bubble{display:grid;gap:5px;max-width:100%;min-width:0;}#chatMessages .zv2119-bubble audio{width:min(235px,100%);height:42px;max-width:100%;}'+
'.zv2119-reaction{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;z-index:2147482000;}.zv2119-reaction span{font-size:76px;line-height:1;filter:drop-shadow(0 5px 16px #45529533);animation:zv2119Pop 1.5s ease both;}@keyframes zv2119Pop{0%{opacity:0;transform:scale(.45) translateY(18px)}20%{opacity:1;transform:scale(1.12)}40%{transform:scale(.96) rotate(-8deg)}65%{transform:scale(1.05) rotate(5deg)}85%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.85) translateY(-30px)}}@media(prefers-reduced-motion:reduce){.zv2119-reaction span{animation:none}}';
css.textContent+="\nhtml[data-theme] body #appScreen #chatsView #chatConversation #chatForm #zyroVoiceMic2119{display:grid!important;place-items:center!important;background:linear-gradient(145deg,#e4f2ff,#e6defb)!important;border:1px solid #cad4ef!important;color:#425fa8!important;box-shadow:none!important;border-radius:14px!important;}\n#zyroVoiceMic2119 svg{width:24px;height:24px;}\nhtml[data-theme] body #appScreen #chatsView #chatConversation #chatForm.zv2120-recording{display:block!important;padding:5px!important;}\nhtml[data-theme] body #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>:not(.zv2119-record){display:none!important;}\nhtml[data-theme] body #appScreen #chatsView #chatConversation #chatForm .zv2119-record:not([hidden]){display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:8px!important;background:linear-gradient(140deg,#f6fbff,#e9e4fc)!important;border:1px solid #d5d9ee!important;border-radius:18px!important;padding:9px!important;min-height:54px!important;color:#3b4a81!important;}\nhtml[data-theme] body #appScreen #chatsView #chatConversation #chatForm .zv2119-record button{flex:none!important;display:grid;place-items:center!important;width:40px!important;height:40px!important;min-height:40px!important;min-width:40px!important;border-radius:50%!important;padding:0!important;margin:0!important;border:1px solid #cdd7ec!important;box-shadow:none!important;background:#fff!important;color:#4b578e!important;-webkit-text-fill-color:#4b578e!important;}\nhtml[data-theme] body #appScreen #chatConversation #chatForm .zv2119-record button[hidden],#chatConversation #chatForm .zv2119-record audio{display:none!important;}\nhtml[data-theme] body #appScreen #chatConversation #chatForm .zv2119-record button.zv2120-stop{background:#ffedf3!important;color:#b83860!important;-webkit-text-fill-color:#b83860!important;border-color:#efc7d7!important;}\nhtml[data-theme] body #appScreen #chatConversation #chatForm .zv2119-record button.zv2120-send{background:linear-gradient(140deg,#237ab6,#6352b9)!important;color:white!important;-webkit-text-fill-color:white!important;border:0!important;}\n#chatForm .zv2119-record svg{width:23px;height:23px;}\n.zv2120-middle{display:grid;gap:3px;flex:1;min-width:0;}\n#chatConversation .zv2120-middle p{font-size:11px!important;line-height:1.3!important;font-variant-numeric:tabular-nums;white-space:normal!important;margin:0!important;}\n.zv2120-wave{display:flex;align-items:center;justify-content:center;gap:3px;height:28px;overflow:hidden;}\n.zv2120-wave i{display:block;width:3px;min-width:2px;height:var(--h);border-radius:3px;background:linear-gradient(#3da5d0,#7056b4);transform-origin:center;}\n.zv2119-record[data-phase=\"recording\"] .zv2120-wave i{animation:zv2120Wave .68s ease-in-out infinite alternate;animation-delay:calc(var(--i)*-45ms);}\n@keyframes zv2120Wave{from{transform:scaleY(.28)}to{transform:scaleY(1)}}\n.zv2119-reaction.zv2120-rain{position:fixed;inset:auto;display:block;overflow:hidden;pointer-events:none;z-index:2147482000;}\n.zv2119-reaction.zv2120-rain span{position:absolute;bottom:-48px;left:var(--x);font-size:var(--size);line-height:1;opacity:0;animation:zv2120Rise var(--duration) cubic-bezier(.16,.67,.38,1) var(--delay) both;will-change:transform,opacity;filter:drop-shadow(0 3px 6px #485aa233);}\n@keyframes zv2120Rise{0%{opacity:0;transform:translate(0,10px) scale(.65) rotate(-12deg)}12%{opacity:1}72%{opacity:1}100%{opacity:0;transform:translate(var(--drift),calc(-1 * var(--height))) scale(1.05) rotate(15deg)}}\n@media(prefers-reduced-motion:reduce){.zv2119-record .zv2120-wave i{animation:none!important;}.zv2119-reaction.zv2120-rain span{bottom:42%;opacity:1;animation:none!important;}}\n";
document.head.append(css);
const liveStyle=el('style');liveStyle.textContent='#chatConversation .zv2119-record .zv2120-wave i{animation:none!important;transform:none!important;transition:height 80ms linear;height:var(--h,3px)!important;}';document.head.append(liveStyle);
let session=null,serial=0,visual=null;
function stopVoiceMeter(s){if(s.meterFrame!=null)cancelAnimationFrame(s.meterFrame);s.meterFrame=null;try{s.meterSource?.disconnect();}catch{}if(s.meterCtx)void s.meterCtx.close().catch(()=>{});s.meterCtx=null;s.meterSource=null;}
function prepareVoiceMeter(s){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;s.meterCtx=new AC();void s.meterCtx.resume().catch(()=>{});}catch{}}
function startVoiceMeter(s){try{const ctx=s.meterCtx;if(!ctx)return;const analyser=ctx.createAnalyser();analyser.fftSize=1024;const source=ctx.createMediaStreamSource(s.stream);s.meterSource=source;source.connect(analyser);const data=new Float32Array(analyser.fftSize),bars=[...wave.children];let last=0;const levels=Array(bars.length).fill(3);const tick=t=>{if(!valid(s)||s.rec?.state!=='recording')return;if(t-last>=50){last=t;analyser.getFloatTimeDomainData(data);let energy=0;for(let i=0;i<data.length;i++)energy+=data[i]*data[i];const rms=Math.sqrt(energy/data.length);const level=Math.max(0,Math.min(1,(rms-.003)*9));levels.shift();levels.push(3+level*25);bars.forEach((bar,i)=>bar.style.setProperty('--h',levels[i].toFixed(1)+'px'));}s.meterFrame=requestAnimationFrame(tick);};s.meterFrame=requestAnimationFrame(tick);void ctx.resume().catch(()=>{});}catch{stopVoiceMeter(s);}}
function release(s){stopVoiceMeter(s);clearTimeout(s.timer);clearInterval(s.clock);s.stream?.getTracks().forEach(t=>t.stop());if(s.url)URL.revokeObjectURL(s.url);}
function cancel(){const s=session;session=null;serial++;if(s){s.cancelled=true;if(s.rec?.state==='recording')try{s.rec.stop();}catch{}release(s);}preview.pause();preview.removeAttribute('src');preview.hidden=true;play.hidden=true;panel.hidden=true;form.classList.remove('zv2120-recording');panel.dataset.phase='';mic.disabled=false;send.disabled=false;}
function valid(s){return session===s&&!s.cancelled&&current?.me?.id===s.owner&&chatRoom===s.room&&!document.hidden;}
async function begin(){
 if(session||!chatRoom||!current?.me)return;
 const mime='audio/webm;codecs=opus';
 if(!window.MediaRecorder||!MediaRecorder.isTypeSupported(mime)||!navigator.mediaDevices?.getUserMedia){toast('Registrazione Opus non disponibile. Aggiorna Android System WebView.',true);return;}
 if(document.getElementById('zyroCallDialog1117')?.open||window.ZyroCalls1117?.isActive?.()){toast('Termina prima la chiamata.',true);return;}
 const s={owner:current.me.id,room:chatRoom,chunks:[],bytes:0,cancelled:false};session=s;wave.querySelectorAll('i').forEach(bar=>bar.style.setProperty('--h','3px'));prepareVoiceMeter(s);mic.disabled=true;panel.hidden=false;form.classList.add('zv2120-recording');panel.dataset.phase='waiting';play.hidden=true;status.textContent='Microfono…';stop.hidden=true;send.hidden=true;preview.hidden=true;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:{ideal:1},sampleRate:{ideal:48000},echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  if(!valid(s)){stream.getTracks().forEach(t=>t.stop());if(session===s)cancel();return;}s.stream=stream;
  s.rec=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:96000});
  s.rec.ondataavailable=e=>{if(!valid(s)||!e.data.size)return;s.bytes+=e.data.size;if(s.bytes>350000){cancel();toast('Vocale troppo grande. Riprova con una registrazione più breve.',true);return;}s.chunks.push(e.data);};
  s.rec.onerror=()=>{if(session===s){cancel();toast('Registrazione interrotta.',true);}};
  s.rec.onstop=()=>{stopVoiceMeter(s);clearTimeout(s.timer);clearInterval(s.clock);s.stream?.getTracks().forEach(t=>t.stop());if(!valid(s))return;const blob=new Blob(s.chunks,{type:'audio/webm'});if(blob.size<100||blob.size>350000){cancel();toast('Vocale non valido. Riprova.',true);return;}s.blob=blob;s.url=URL.createObjectURL(blob);preview.src=s.url;preview.hidden=true;play.hidden=false;stop.hidden=true;send.hidden=false;panel.dataset.phase='preview';status.textContent='Vocale pronto · '+Math.min(25,Math.max(1,Math.round((Date.now()-s.started)/1000)))+' s';};
  s.rec.start(250);startVoiceMeter(s);s.started=Date.now();stop.hidden=false;panel.dataset.phase='recording';status.textContent='● 0:00 · HD';s.clock=setInterval(()=>{if(valid(s))status.textContent='● 0:'+String(Math.min(25,Math.floor((Date.now()-s.started)/1000))).padStart(2,'0')+' · HD';},250);s.timer=setTimeout(finish,25000);
 }catch(e){if(session===s){cancel();toast('Microfono non disponibile. Controlla i permessi Android.',true);}}
}
function finish(){const s=session;if(s?.rec?.state==='recording'){stopVoiceMeter(s);clearTimeout(s.timer);clearInterval(s.clock);stop.disabled=true;try{s.rec.stop();}finally{stop.disabled=false;}}}
async function upload(){
 const s=session;if(!s?.blob||!valid(s)||s.sending)return;s.sending=true;send.disabled=true;status.textContent='Invio vocale…';
 try{
  const voice=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(s.blob);});
  if(!valid(s))return;
  await post('/api/chat/'+encodeURIComponent(s.room.type)+'/'+encodeURIComponent(s.room.id),{voice});
  if(session===s){cancel();await loadChat();}
 }catch(e){if(session===s){status.textContent=e?.message||'Invio non riuscito. Riprova.';s.sending=false;send.disabled=false;}}
}
const icons={arrived:'✅',home:'🏠',okay:'❤️',call:'📞',battery:'🔋'},seen=new Set();let seenOwner='';
function animate(m){
 const who=current?.me?.id;if(!who||document.hidden||!icons[m?.quick]||typeof m.messageId!=='string'||Date.now()-Number(m.at)>15000||!chatRoom||conv.classList.contains('hidden')||activeView!=='chats')return;
 if(m.chatType&&(m.chatType!==chatRoom.type||m.target!==chatRoom.id))return;
 if(seenOwner!==who){seenOwner=who;seen.clear();}
 if(seen.has(m.messageId))return;seen.add(m.messageId);if(seen.size>200)seen.delete(seen.values().next().value);
 visual?.remove();
 const reaction=el('div',null,'zv2119-reaction zv2120-rain');reaction.dataset.kind=m.quick;reaction.setAttribute('aria-hidden','true');
 const messages=document.getElementById('chatMessages'),rect=messages?.getBoundingClientRect();if(!rect||rect.height<100)return;
 Object.assign(reaction.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
 reaction.classList.add('zv2122-effect');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,count=reduced?1:12;
 const artwork={arrived:'<circle cx="16" cy="16" r="13" fill="#e1fff1" stroke="#319b79"/><path d="m9 16 5 5 9-11" stroke="#248c6d" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',home:'<path d="m3 15 13-11 13 11v12H19v-8h-6v8H5V15" fill="#e4edff" stroke="#4b72b4" stroke-width="2" stroke-linejoin="round"/>',okay:'<path d="M16 28 5 17C-3 6 10 0 16 9 22 0 35 6 27 17Z" fill="#e784a9" stroke="#b94f85" stroke-width="1.5"/>',call:'<circle cx="16" cy="16" r="14" fill="#e2efff" stroke="#5b7abc"/><path d="M10 7c-5 5 5 16 11 17l4-5-6-4-3 3-5-5 2-3z" fill="#4a70b5"/>',battery:'<rect x="7" y="5" width="18" height="25" rx="5" fill="#e0fff1" stroke="#2d9a83" stroke-width="2"/><path d="M12 3h8" stroke="#2d9a83" stroke-width="3" stroke-linecap="round"/><path d="m17 9-6 10h5l-1 7 7-11h-5z" fill="#2d9a83"/>'};
 for(let i=0;i<count;i++){
  const n=el('span');n.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true">'+artwork[m.quick]+'</svg>';
  const lane=i%4, x=[8,25,72,89][lane]+((i*7%9)-4),rise=rect.height*(.65+(i*11%31)/100),drift=(i%2?1:-1)*(10+i*3%24);
  n.style.setProperty('--x',(reduced?50:x)+'%');n.style.setProperty('--size',(22+i*7%13)+'px');
  n.style.setProperty('--delay',(Math.floor(i/4)*580+lane*160+i*19%90)+'ms');n.style.setProperty('--duration',(3000+i*113%900)+'ms');
  n.style.setProperty('--rise',(-rise)+'px');n.style.setProperty('--half',(-rise*.48)+'px');n.style.setProperty('--drift',drift+'px');n.style.setProperty('--reverse',(-drift)+'px');n.style.setProperty('--q1',(-rise*.23)+'px');n.style.setProperty('--q3',(-rise*.76)+'px');n.style.setProperty('--sway',(drift*1.65)+'px');n.style.setProperty('--spin',(i%2?1:-1)*20+'deg');reaction.append(n);
 }
 document.body.append(reaction);visual=reaction;
 if(!window.ZyroCalls1117?.isActive?.()&&!session)try{void zyroNativeRequest('device2120-reaction-sound',{kind:m.quick}).catch(()=>{});}catch{}
 setTimeout(()=>{reaction.remove();if(visual===reaction)visual=null;},6200);
}
window.addEventListener('zyro:chat-new',e=>animate(e.detail));
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
window.addEventListener('pagehide',cancel);
window.addEventListener('zyro:presence-state',()=>{if(session&&!valid(session))cancel();});
new MutationObserver(()=>{if(conv.classList.contains('hidden')&&session)cancel();}).observe(conv,{attributes:true,attributeFilter:['class']});
window.ZyroVoice2119={cancel,animate,isRecording:()=>!!session};
})();

/* 2121: accessible custom audio transport, five distinct slow motions. */
;(()=>{
const st=document.createElement('style');st.textContent=`
#chatMessages .zv2121-player{display:flex!important;align-items:center;gap:12px!important;width:clamp(170px,52vw,255px);max-width:100%;padding:5px 0}
#chatMessages .zv2121-player audio{display:none!important}
#chatMessages .zv2121-player button.zv2121-play{flex:0 0 44px;width:44px!important;height:44px!important;min-height:44px!important;padding:0!important;display:grid;place-items:center;border:0!important;border-radius:50%!important;background:linear-gradient(145deg,#2687ba,#6354b5)!important;color:white!important;-webkit-text-fill-color:white!important}
.zv2121-play svg{width:24px;height:24px}.zv2121-track{flex:1;min-width:0;display:grid;gap:4px}.zv2121-track strong{font-size:12px;color:inherit}.zv2121-time{display:flex;justify-content:space-between;font-size:11px;font-variant-numeric:tabular-nums}
#chatMessages .zv2121-seek{width:100%!important;min-height:20px!important;height:20px!important;margin:0!important;padding:0!important;accent-color:#5557ad;background:transparent!important;box-shadow:none!important;border:0!important}
.zv2119-reaction.zv2120-rain[data-kind="okay"] span{animation-name:zv2121Heart;animation-timing-function:ease-in-out}
.zv2119-reaction.zv2120-rain[data-kind="home"] span{animation-name:zv2121Home;animation-timing-function:ease-in-out}
.zv2119-reaction.zv2120-rain[data-kind="battery"] span{animation-name:zv2121Battery;animation-timing-function:linear}
.zv2119-reaction.zv2120-rain[data-kind="call"] span{animation-name:zv2121Call;animation-timing-function:ease-in-out}
.zv2119-reaction.zv2120-rain[data-kind="arrived"] span{animation-name:zv2121Arrive;animation-timing-function:ease-out}
@keyframes zv2121Heart{0%{opacity:0;transform:translateY(0) scale(.5)}15%{opacity:1}35%{transform:translate(calc(var(--drift) * .5),calc(var(--height) * -.35)) scale(1.25)}65%{transform:translate(calc(var(--drift) * -.6),calc(var(--height) * -.68)) scale(.9);opacity:1}100%{opacity:0;transform:translate(var(--drift),calc(var(--height) * -1)) scale(1.15)}}
@keyframes zv2121Home{0%{opacity:0;transform:translateY(0) rotate(-8deg)}15%{opacity:1}40%{transform:translate(40px,calc(var(--height) * -.35)) rotate(7deg)}75%{transform:translate(-25px,calc(var(--height) * -.7));opacity:1}100%{opacity:0;transform:translateY(calc(var(--height) * -1))}}
@keyframes zv2121Battery{0%{opacity:0;transform:translateY(0) scale(.85)}14%{opacity:1}60%{opacity:1;transform:translateY(calc(var(--height) * -.6)) scale(1)}100%{opacity:0;transform:translateY(calc(var(--height) * -1)) scale(1.12)}}
@keyframes zv2121Call{0%{opacity:0;transform:translateY(0) rotate(-24deg)}15%{opacity:1;transform:translateY(calc(var(--height) * -.15)) rotate(20deg)}35%{transform:translateY(calc(var(--height) * -.35)) rotate(-20deg)}60%{transform:translateY(calc(var(--height) * -.6)) rotate(16deg)}80%{opacity:1}100%{opacity:0;transform:translateY(calc(var(--height) * -1)) rotate(0)}}
@keyframes zv2121Arrive{0%{opacity:0;transform:translateY(0) scale(.3)}22%{opacity:1;transform:translate(var(--drift),calc(var(--height) * -.45)) scale(1.2)}48%{transform:translate(var(--drift),calc(var(--height) * -.5)) scale(.95)}75%{opacity:1}100%{opacity:0;transform:translate(var(--drift),calc(var(--height) * -1)) scale(.8)}}
@media(prefers-reduced-motion:reduce){.zv2119-reaction.zv2120-rain span{animation:none!important}}
`;document.head.append(st);
const root=document.getElementById('chatMessages');if(!root)return;
const fmt=t=>Number.isFinite(t)&&t>=0?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'—';
function sync(a){const p=a.closest('.zv2121-player');if(!p)return;const b=p.querySelector('button'),seek=p.querySelector('input'),times=p.querySelectorAll('.zv2121-time span'),d=a.duration,valid=Number.isFinite(d)&&d>0;b.setAttribute('aria-label',a.paused?'Riproduci vocale':'Pausa vocale');b.querySelector('path').setAttribute('d',a.paused?'M8 5v14l12-7z':'M6 5h4v14H6z M14 5h4v14h-4z');seek.disabled=!valid;if(valid)seek.value=String(Math.round(1000*a.currentTime/d));times[0].textContent=fmt(a.currentTime);times[1].textContent=fmt(d);}
root.addEventListener('click',e=>{const b=e.target.closest?.('.zv2121-play');if(!b)return;const a=b.closest('.zv2121-player').querySelector('audio');if(!a.paused){a.pause();return;}for(const other of root.querySelectorAll('.zv2121-player audio'))if(other!==a)other.pause();void a.play().catch(()=>toast('Impossibile riprodurre il vocale.',true));});
root.addEventListener('input',e=>{if(!e.target.matches('.zv2121-seek'))return;const a=e.target.closest('.zv2121-player').querySelector('audio');if(Number.isFinite(a.duration)&&a.duration>0)a.currentTime=Number(e.target.value)*a.duration/1000;});
for(const event of ['loadedmetadata','durationchange','timeupdate','play','pause','ended'])root.addEventListener(event,e=>{if(e.target.matches?.('.zv2121-player audio'))sync(e.target);},true);
})();

/* 2122: compact audio waveform and staggered, light vector effects. */
;(()=>{
const style=document.createElement('style');style.textContent=`
html[data-theme] body #appScreen #chatsView #chatConversation #chatMessages .zv2122-player{display:flex!important;align-items:center!important;gap:10px!important;width:clamp(175px,55vw,245px)!important;max-width:100%!important;padding:2px 0!important;min-height:48px!important}
html[data-theme] body #appScreen #chatMessages .zv2122-player .zv2121-track{display:grid!important;min-width:0!important;gap:1px!important;flex:1}
html[data-theme] body #appScreen #chatMessages .zv2122-player .zv2121-play{width:39px!important;height:39px!important;min-height:39px!important;flex-basis:39px!important;background:linear-gradient(145deg,#287eb7,#6652ae)!important;color:white!important}
.zv2122-wave{position:relative;min-width:0;height:32px;display:grid;align-items:center}
.zv2122-bars{display:flex;align-items:center;justify-content:space-between;gap:2px;height:30px;overflow:hidden}
.zv2122-bars i{display:block;flex:1;min-width:2px;max-width:4px;height:calc(27px * var(--amp));border-radius:8px;background:#8fa4bf;transform-origin:center}
.zv2122-bars i.done{background:linear-gradient(180deg,#287fba,#6a55bc)}
.zv2122-player[data-playing="1"] .zv2122-bars i{animation:zv2122Pulse .7s ease-in-out infinite alternate;animation-delay:calc(var(--i) * -60ms)}
@keyframes zv2122Pulse{from{transform:scaleY(.75)}to{transform:scaleY(1.13)}}
html[data-theme] body #appScreen #chatMessages .zv2122-player .zv2121-seek{position:absolute!important;inset:0!important;opacity:0!important;height:32px!important;width:100%!important;cursor:pointer!important;z-index:1!important}
.zv2122-wave:focus-within{outline:2px solid #6255a9;outline-offset:2px;border-radius:4px}
html[data-theme] body #appScreen #chatMessages .zv2122-player .zv2121-time,html[data-theme] body #appScreen #chatMessages .zv2122-player .zv2121-time span{font-size:10px!important;line-height:1.2!important;color:#31486c!important;-webkit-text-fill-color:#31486c!important}
.zv2119-reaction.zv2122-effect span{bottom:-36px;opacity:0;filter:none;animation-name:zv2122Float!important;animation-timing-function:linear!important}
.zv2122-effect svg{width:100%;height:100%;display:block;filter:drop-shadow(0 2px 5px #556d9b24)}
.zv2119-reaction.zv2122-effect[data-kind="okay"] span{animation-name:zv2122Heart!important}
.zv2119-reaction.zv2122-effect[data-kind="call"] span{animation-name:zv2122Call!important}
.zv2119-reaction.zv2122-effect[data-kind="arrived"] span{animation-name:zv2122Check!important}
.zv2119-reaction.zv2122-effect[data-kind="battery"] span{animation-name:zv2122Charge!important}
@keyframes zv2122Float{0%{opacity:0;transform:translate(0,0) scale(.8)}15%{opacity:.82}50%{transform:translate(var(--drift),var(--half)) rotate(7deg)}80%{opacity:.65}100%{opacity:0;transform:translate(var(--reverse),var(--rise)) rotate(-5deg)}}
@keyframes zv2122Heart{0%{opacity:0;transform:translateY(0) scale(.65)}18%{opacity:.8}50%{transform:translate(var(--drift),var(--half)) scale(1.12)}80%{opacity:.65}100%{opacity:0;transform:translate(var(--reverse),var(--rise)) scale(.9)}}
@keyframes zv2122Call{0%{opacity:0;transform:translateY(0) rotate(-16deg)}17%{opacity:.8}50%{transform:translate(var(--drift),var(--half)) rotate(16deg)}80%{opacity:.65}100%{opacity:0;transform:translate(var(--reverse),var(--rise)) rotate(-8deg)}}
@keyframes zv2122Check{0%{opacity:0;transform:translateY(0) scale(.4)}18%{opacity:.85}50%{transform:translate(var(--drift),var(--half)) scale(1.06)}80%{opacity:.6}100%{opacity:0;transform:translate(var(--reverse),var(--rise)) scale(.7)}}
@keyframes zv2122Charge{0%{opacity:0;transform:translateY(0) scale(.7)}15%{opacity:.8}50%{transform:translateY(var(--half)) scale(1)}80%{opacity:.6}100%{opacity:0;transform:translateY(var(--rise)) scale(.95)}}
@media(prefers-reduced-motion:reduce){.zv2122-player .zv2122-bars i,.zv2119-reaction.zv2122-effect span{animation:none!important}.zv2119-reaction.zv2122-effect span{bottom:42%;opacity:.8}}
`;document.head.append(style);
const root=document.getElementById('chatMessages');if(!root)return;
const waveCache=new Map();
async function waveform(a){
 const p=a.closest('.zv2122-player');if(!p||p.dataset.waveLoaded)return;p.dataset.waveLoaded='1';
 const src=a.getAttribute('src');let data=waveCache.get(src);
 if(!data){
  data=(async()=>{let ctx;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;const res=await fetch(src,{credentials:'same-origin'});if(!res.ok)return null;const raw=await res.arrayBuffer();if(raw.byteLength>300000)return null;ctx=new AC();const audio=await ctx.decodeAudioData(raw);const samples=audio.getChannelData(0),values=[];for(let i=0;i<32;i++){const start=Math.floor(i*samples.length/32),end=Math.floor((i+1)*samples.length/32);let sum=0;for(let j=start;j<end;j++)sum+=samples[j]*samples[j];values.push(Math.sqrt(sum/Math.max(1,end-start)));}const peak=Math.max(.001,...values);return {duration:audio.duration,values:values.map(v=>.16+.84*v/peak)};}catch{return null;}finally{if(ctx)void ctx.close().catch(()=>{});}})();
  waveCache.set(src,data);if(waveCache.size>64)waveCache.delete(waveCache.keys().next().value);
 }
 const result=await data;if(!result||!p.isConnected)return;p.dataset.duration=String(result.duration);p.querySelectorAll('.zv2122-bars i').forEach((bar,i)=>bar.style.setProperty('--amp',String(result.values[i])));paint(a);
}
function paint(a){const p=a.closest('.zv2122-player');if(!p)return;const d=Number.isFinite(a.duration)&&a.duration>0?a.duration:Number(p.dataset.duration),valid=Number.isFinite(d)&&d>0,progress=valid?Math.min(1,a.currentTime/d):0;p.dataset.playing=a.paused?'0':'1';p.querySelectorAll('.zv2122-bars i').forEach((bar,i)=>bar.classList.toggle('done',i/32<progress));if(valid){const seek=p.querySelector('input');seek.disabled=false;seek.value=String(Math.round(progress*1000));const times=p.querySelectorAll('.zv2121-time span');times[1].textContent=Math.floor(d/60)+':'+String(Math.floor(d%60)).padStart(2,'0');}}
for(const event of ['loadedmetadata','durationchange','timeupdate','play','pause','ended'])root.addEventListener(event,e=>{if(e.target.matches?.('.zv2122-player audio')){paint(e.target);if(event==='play')void waveform(e.target);}},true);
root.addEventListener('input',e=>{if(!e.target.matches('.zv2122-player .zv2121-seek'))return;const p=e.target.closest('.zv2122-player'),a=p.querySelector('audio'),d=Number.isFinite(a.duration)?a.duration:Number(p.dataset.duration);if(Number.isFinite(d)&&d>0)try{a.currentTime=Number(e.target.value)*d/1000;}catch{}});
})();

/* 2123: independent motion paths, readable centered section headings, real unread counters. */
;(()=>{
const style=document.createElement('style');style.textContent=`
.zv2119-reaction.zv2122-effect span{width:var(--size)!important;height:var(--size)!important;animation-timing-function:cubic-bezier(.42,0,.58,1)!important}
.zv2119-reaction.zv2122-effect[data-kind="home"] span{animation-name:zv2123Home!important}
.zv2119-reaction.zv2122-effect[data-kind="okay"] span{animation-name:zv2123Heart!important}
.zv2119-reaction.zv2122-effect[data-kind="call"] span{animation-name:zv2123Call!important}
.zv2119-reaction.zv2122-effect[data-kind="arrived"] span{animation-name:zv2123Arrival!important}
.zv2119-reaction.zv2122-effect[data-kind="battery"] span{animation-name:zv2123Battery!important}
@keyframes zv2123Home{0%{opacity:0;transform:translate(0,0) rotate(-5deg) scale(.8)}15%{opacity:.82}25%{transform:translate(var(--sway),var(--q1)) rotate(7deg)}50%{transform:translate(var(--reverse),var(--half)) rotate(-6deg)}75%{transform:translate(var(--drift),var(--q3)) rotate(4deg);opacity:.72}100%{opacity:0;transform:translate(0,var(--rise)) rotate(0) scale(.94)}}
@keyframes zv2123Heart{0%{opacity:0;transform:translate(0,0) scale(.45)}15%{opacity:.9}25%{transform:translate(var(--drift),var(--q1)) scale(1.13)}50%{transform:translate(var(--sway),var(--half)) scale(.85)}75%{transform:translate(var(--drift),var(--q3)) scale(1.16);opacity:.75}100%{opacity:0;transform:translate(var(--sway),var(--rise)) scale(.65)}}
@keyframes zv2123Call{0%{opacity:0;transform:translateY(0) rotate(-16deg) scale(.8)}14%{opacity:.85}25%{transform:translate(var(--drift),var(--q1)) rotate(15deg)}50%{transform:translate(0,var(--half)) rotate(-13deg)}75%{transform:translate(var(--reverse),var(--q3)) rotate(12deg);opacity:.7}100%{opacity:0;transform:translateY(var(--rise)) rotate(0) scale(.85)}}
@keyframes zv2123Arrival{0%{opacity:0;transform:translateY(0) scale(.35)}20%{opacity:.9;transform:translate(var(--drift),var(--q1)) scale(1.16)}42%{transform:translate(var(--drift),var(--half)) scale(.92)}65%{transform:translate(var(--sway),var(--q3)) scale(1.06)}80%{opacity:.7}100%{opacity:0;transform:translate(var(--sway),var(--rise)) scale(.55)}}
@keyframes zv2123Battery{0%{opacity:0;transform:translateY(0) scale(.75)}15%{opacity:.85}25%{transform:translateY(var(--q1)) scale(1)}50%{transform:translateY(var(--half)) scale(1.08)}75%{transform:translateY(var(--q3)) scale(.94);opacity:.75}100%{opacity:0;transform:translateY(var(--rise)) scale(.9)}}
.zv2122-effect[data-kind="battery"] svg{animation:zv2123Glow 1.15s ease-in-out infinite alternate}
@keyframes zv2123Glow{from{filter:drop-shadow(0 0 1px #29a88a30)}to{filter:drop-shadow(0 0 5px #29a88a88)}}
@media(prefers-reduced-motion:reduce){.zv2119-reaction.zv2122-effect span,.zv2122-effect svg{animation:none!important}}
html[data-theme] body #appScreen #chatsView .chat-room .zyro-chat-badge,html[data-theme] body #appScreen .nav-item[data-view="chats"] .zyro-chat-total{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:22px!important;height:22px!important;box-sizing:border-box!important;padding:0 6px!important;border-radius:12px!important;background:linear-gradient(135deg,#237ab6,#6951b5)!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-size:11px!important;line-height:1!important;font-weight:800!important;font-variant-numeric:tabular-nums;box-shadow:0 2px 6px #3856a530!important;border:1px solid #fff!important}
html[data-theme] body #appScreen .nav-item[data-view="chats"]{position:relative!important}
html[data-theme] body #appScreen .nav-item[data-view="chats"] .zyro-chat-total{position:absolute!important;top:3px!important;right:9px!important;z-index:2;min-width:20px!important;height:20px!important}
html[data-theme] body #appScreen #chatsView .chat-room:has(.zyro-chat-badge) .chat-room-dot{display:none!important}
html[data-theme] body #appScreen #circlesView .page-heading{text-align:center!important;align-items:center!important}
html[data-theme] body #appScreen #circlesView .page-heading :is(h1,p,.eyebrow){text-align:center!important;margin-inline:auto!important;width:100%!important}
`;document.head.append(style);
})();

/* 2125: the same authenticated check-in request in chat, modes and map. */
function canAnswerCheckin2125(x){return x?.response==='pending'&&(['requested','pending'].includes(x.status))&&(x.status==='requested'?Number(x.requestExpiresAt)>Date.now():Number(x.dueAt)>Date.now());}
function checkinActions2125(owner,id){return '<div class="zc2125-actions"><button type="button" class="zc2125-yes" data-zc2125-choice="yes" data-zc2125-owner="'+escapeHtml(owner)+'" data-zc2125-id="'+escapeHtml(id)+'">Accetta</button><button type="button" class="zc2125-no" data-zc2125-choice="no" data-zc2125-owner="'+escapeHtml(owner)+'" data-zc2125-id="'+escapeHtml(id)+'">Rifiuta</button></div>';}
function checkinChatCard2125(m){
 const i=m.checkinInvite;if(!i)return '';
 const mine=i.ownerId===current?.me?.id,live=(current?.checkins||[]).find(x=>x.id===i.id&&x.userId===i.ownerId);
 const phase=live?.status||i.phase,response=mine?i.status:(live?.response||i.status),dueAt=live?.dueAt||i.dueAt,expires=live?.requestExpiresAt||i.requestExpiresAt,minutes=live?.minutes||i.minutes;
 const item={status:phase,response,dueAt,requestExpiresAt:expires};
 const available=canAnswerCheckin2125(item);
 const label=phase==='confirmed'?'Check-in confermato':phase==='cancelled'?'Check-in concluso o annullato':phase==='unavailable'?'Richiesta non disponibile':response==='declined'?'Richiesta rifiutata':phase==='late'?'Check-in scaduto':response==='accepted'?'Check-in accettato':available?(mine?'In attesa di risposta':'Risposta richiesta'):'Richiesta non più disponibile';
 const when=phase==='requested'&&minutes?minutes+' min dalla prima accettazione':dueAt?'Entro '+v15Time(dueAt):'';
 return '<section class="zc2125-card"><div class="zc2125-title"><span class="zc2125-icon" aria-hidden="true">✓</span><strong>Richiesta Check-in</strong></div><span class="zc2125-status">'+escapeHtml(label)+'</span>'+(when?'<p>'+escapeHtml(when)+'</p>':'')+(!mine&&available?'<p>Se il mittente non conferma di stare bene entro la scadenza, potresti ricevere un SOS.</p>'+checkinActions2125(i.ownerId,i.id):'')+'</section>';
}
;(()=>{
const style=document.createElement('style');style.textContent=`
html[data-theme] body .zc2125-card{display:grid!important;gap:7px!important;min-width:0;background:linear-gradient(145deg,#fff,#e4f6f1)!important;border:1px solid #bddfd5!important;border-radius:15px!important;padding:10px!important;color:#215b57!important}
html[data-theme] body .zc2125-card :is(strong,p,span){color:#215b57!important;-webkit-text-fill-color:#215b57!important;text-align:left!important;margin:0!important}
html[data-theme] body .zc2125-title{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:800}
html[data-theme] body .zc2125-card .zc2125-icon{display:grid;place-items:center;flex:none;width:24px;height:24px;border-radius:8px;background:#d0f0e5!important;color:#17795e!important}
html[data-theme] body .zc2125-card .zc2125-status{font-size:11px;font-weight:800;line-height:1.3}
html[data-theme] body .zc2125-card p{font-size:12px!important;line-height:1.35!important}
html[data-theme] body .zc2125-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px!important;width:100%!important}
html[data-theme] body #appScreen .zc2125-actions button{min-height:34px!important;min-width:0!important;width:100%!important;max-width:none!important;border-radius:10px!important;padding:6px 5px!important;font-size:11px!important;line-height:1.2!important}
html[data-theme] body #appScreen .zc2125-actions .zc2125-yes{background:linear-gradient(145deg,#188d79,#11746b)!important;color:white!important;-webkit-text-fill-color:white!important;border:0!important}
html[data-theme] body #appScreen .zc2125-actions .zc2125-no{background:#fff0f2!important;color:#a63450!important;-webkit-text-fill-color:#a63450!important;border:1px solid #ebc8d1!important}
#liveMap #zyroSpeed2037 .zc2125-map{grid-column:1/-1;pointer-events:auto;min-width:0;padding:7px!important;max-height:min(34dvh,180px);overflow-y:auto;overscroll-behavior:contain}
#liveMap #zyroSpeed2037 .zc2125-map[hidden]{display:none!important}
#liveMap #zyroSpeed2037 .zc2125-map-head{display:flex;align-items:center;justify-content:space-between;gap:4px}
html[data-theme] body #appScreen #liveMap #zyroSpeed2037 .zc2125-toggle{min-height:26px!important;border-radius:8px!important;width:auto!important;flex:none!important;color:#215b57!important;-webkit-text-fill-color:#215b57!important}
#liveMap #zyroSpeed2037 .zc2125-map-body[hidden]{display:none!important}
`;document.head.append(style);
const busy=new Set();let collapsed=true,owner='',signature='',mapCard=null,details=null,mapSig='';
async function answer(button){
 const who=current?.me?.id,id=button.dataset.zc2125Id,peer=button.dataset.zc2125Owner,key=who+':'+id;if(!who||busy.has(key))return;
 busy.add(key);button.disabled=true;
 try{await post('/api/checkin/respond',{userId:peer,checkinId:id,accept:button.dataset.zc2125Choice==='yes'});if(current?.me?.id!==who)return;await refresh();if(activeView==='chats'&&chatRoom)await loadChat();toast(button.dataset.zc2125Choice==='yes'?'Check-in accettato.':'Check-in rifiutato.');}
 catch(e){if(current?.me?.id===who)toast(e.message||'Operazione non riuscita.',true);}
 finally{busy.delete(key);button.disabled=false;tick();}
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-zc2125-choice]');if(!b)return;e.preventDefault();void answer(b);});
function tick(){
 const who=current?.me?.id||'',root=document.querySelector('#liveMap #zyroSpeed2037');if(owner!==who){owner=who;collapsed=true;signature='';mapSig='';}
 if(!root)return;
 const items=who?(current?.checkins||[]).filter(x=>x.userId!==who&&(canAnswerCheckin2125(x)||x.response==='accepted'&&x.status==='pending'&&x.dueAt>Date.now())):[];
 const sig=items.map(x=>x.id+':'+x.response+':'+x.status).join('|');if(sig!==signature){signature=sig;collapsed=!items.some(x=>canAnswerCheckin2125(x));mapSig='';}
 if(!mapCard||mapCard.parentElement!==root){
  mapCard=document.createElement('section');mapCard.className='zc2125-card zc2125-map';mapCard.hidden=true;
  const header=document.createElement('div');header.className='zc2125-map-head';const label=document.createElement('strong');label.textContent='Check-in';
  const toggle=document.createElement('button');toggle.type='button';toggle.className='zc2125-toggle';toggle.addEventListener('click',()=>{collapsed=!collapsed;mapSig='';tick();});header.append(label,toggle);
  details=document.createElement('div');details.className='zc2125-map-body';mapCard.append(header,details);root.append(mapCard);mapSig='';
 }
 const hideCard=!items.length||activeView!=='home';if(mapCard.hidden!==hideCard)mapCard.hidden=hideCard;if(mapCard.hidden)return;
 const pending=items.filter(canAnswerCheckin2125).length;
 const label=pending?'Check-in · '+pending+' richieste':'Check-in attivo';
 setZyroTextIfChanged(mapCard.querySelector('.zc2125-map-head strong'),label);
 const toggle=mapCard.querySelector('.zc2125-toggle');setZyroTextIfChanged(toggle,collapsed?'Apri ›':'Chiudi');const expanded=String(!collapsed);if(toggle.getAttribute('aria-expanded')!==expanded)toggle.setAttribute('aria-expanded',expanded);if(details.hidden!==collapsed)details.hidden=collapsed;
 if(collapsed)return;
 const now=Date.now(),content=items.map(x=>{const waiting=canAnswerCheckin2125(x),seconds=Math.max(0,Math.ceil((Number(x.dueAt)-now)/1000)),remain=Number.isFinite(seconds)?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'—';return '<div class="zc2125-item"><strong>'+escapeHtml(x.name)+'</strong><p>'+escapeHtml(x.status==='requested'?(x.minutes+' min dalla prima accettazione'):('Tempo rimanente: '+remain))+'</p>'+(waiting?checkinActions2125(x.userId,x.id):'')+'</div>';}).join('');
 if(content!==mapSig){const focused=details.querySelector(':focus');if(!focused&&!busy.size){details.innerHTML=content;mapSig=content;}}
}
window.addEventListener('zyro:presence-state',()=>{tick();if(activeView==='chats'&&chatRoom&&chatHistory.messages.some(m=>m.checkinInvite))renderChatHistory();});window.addEventListener('zyro:android-resume',tick);setInterval(tick,1000);tick();
})();


/* 2147: official service announcements; no emergency overlay or billing dependency. */
;(()=>{
 'use strict';
 if(window.ZyroAnnouncements2147)return;window.ZyroAnnouncements2147=true;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const by=id=>document.getElementById(id);
 const me=()=>{try{return current?.me||null;}catch{return null;}};
 const owner=()=>me()?.isOwner===true;
 let who='',data=[],last=0,busy=false,epoch=0,signature='';
 const tile=el('button','','zr2147-owner-menu');tile.type='button';tile.hidden=true;tile.dataset.settingsTarget='announcements2147';
 const label=el('span','Invia un avviso a tutti');label.append(el('small','Comunicazioni ufficiali di Zyro 360'));
 tile.append(el('span','♢','zyro-settings-glyph'),label,el('b','›'));
 const pane=el('section','','zyro-settings-pane');pane.dataset.pane='announcements2147';pane.hidden=true;
 const box=el('div','','panel zr2147-compose');box.append(el('h3','Avviso generale'),el('p','Pubblica un messaggio nella Home di tutti gli account. I destinatari potranno confermare con Ho letto.'));
 function field(label,tag,max,type){const wrap=el('label','','field'),n=el(tag);if(type)n.type=type;if(max)n.maxLength=max;wrap.append(el('span',label),n);box.append(wrap);return n;}
 const title=field('Titolo','input',90,'text'),body=field('Messaggio','textarea',1200),days=field('Durata avviso','select'),pw=field('Password del Creator','input',256,'password');
 pw.autocomplete='current-password';body.rows=5;for(const d of [1,3,7,30]){const opt=el('option',d+(d===1?' giorno':' giorni'));opt.value=String(d);days.append(opt);}days.value='7';
 const submit=el('button','Invia un avviso a tutti','btn btn-primary btn-wide');submit.type='button';const feedback=el('p');feedback.setAttribute('role','status');box.append(submit,feedback);pane.append(box);
 tile.onclick=()=>{if(owner())showProfileSettingsPane('announcements2147');};
 submit.onclick=async()=>{
  if(!owner()||submit.disabled)return;
  if(!title.value.trim()||!body.value.trim()||!pw.value){toast('Compila titolo, messaggio e password.',true);return;}
  if(!confirm('Pubblicare questo avviso per tutti gli utenti di Zyro 360?'))return;
  const account=me()?.id, payload={title:title.value.trim(),body:body.value.trim(),days:Number(days.value),password:pw.value};pw.value='';submit.disabled=true;
  try{const r=await post('/api/announcements2147/publish',payload);if(me()?.id!==account)return;feedback.textContent='Avviso pubblicato per '+r.accounts+' account. Notifiche accettate dal servizio: '+r.accepted+' su '+r.attempted+'. Consegna non confermata.';title.value=body.value='';last=0;void poll();}
  catch(e){if(me()?.id===account){feedback.textContent=e.message;toast(e.message,true);}}finally{submit.disabled=false;}
 };
 const notice=el('section','','zr2147-home-notice');notice.hidden=true;notice.setAttribute('aria-label','Avviso ufficiale Zyro 360');
 function render(){
  const m=me(),id=m?.id||'';
  if(who!==id){who=id;epoch++;data=[];last=0;signature='';title.value=body.value=pw.value=feedback.textContent='';notice.replaceChildren();}
  if(!tile.isConnected&&by('zyroSettingsMenu'))by('zyroSettingsMenu').append(tile);
  if(!pane.isConnected&&by('zyroSettingsPanels'))by('zyroSettingsPanels').append(pane);
  if(!notice.isConnected&&by('appScreen'))by('appScreen').append(notice);
  const isOwner=owner(),tileDisplay=isOwner?'':'none';if(tile.hidden===isOwner)tile.hidden=!isOwner;if(tile.style.display!==tileDisplay)tile.style.display=tileDisplay;
  if(!isOwner){if(pw.value)pw.value='';if(!pane.hidden)pane.hidden=true;if(typeof activeSettingsPane!=='undefined'&&activeSettingsPane==='announcements2147')showProfileSettingsMenu();}
  if(typeof activeSettingsPane!=='undefined'&&activeSettingsPane!=='announcements2147'&&pw.value)pw.value='';
  const next=data.find(n=>n.expires>Date.now()),show=!!id&&!!next&&!document.hidden&&activeView==='home'&&!m?.sos&&!current?.alerts?.length&&!by('profileSettingsDrawer')?.classList.contains('is-open');
  if(notice.hidden===show)notice.hidden=!show;const noticeDisplay=show?'':'none';if(notice.style.display!==noticeDisplay)notice.style.display=noticeDisplay;
  const sig=JSON.stringify([id,next]);
  if(!show||sig===signature)return;signature=sig;
  notice.replaceChildren(el('strong','AVVISO UFFICIALE · ZYRO 360','zr2147-eyebrow'),el('h3',next.title),el('p',next.body));
  const read=el('button','Ho letto','btn btn-primary btn-wide');read.type='button';
  read.onclick=async()=>{if(read.disabled||me()?.id!==id)return;read.disabled=true;try{await post('/api/announcements2147/read',{id:next.id});if(me()?.id!==id)return;data=data.filter(n=>n.id!==next.id);signature='';render();}catch(e){toast(e.message,true);}finally{read.disabled=false;}};
  notice.append(read);
 }
 async function poll(){render();if(!me()?.id||document.hidden||busy||Date.now()-last<20000)return;const account=me().id,e=epoch;last=Date.now();busy=true;try{const r=await api('/api/announcements2147');if(me()?.id===account&&e===epoch){data=Array.isArray(r.notices)?r.notices:[];render();}}catch{}finally{busy=false;}}
 const style=el('style');style.textContent='.zr2147-home-notice:not([hidden]){position:fixed;z-index:140;top:calc(100px + env(safe-area-inset-top,0px));left:12px;right:12px;max-width:480px;margin:auto;background:#f7f9ff;color:#293d68;border:1px solid #aebfe8;border-radius:20px;padding:14px;box-shadow:0 6px 25px #344c7533;box-sizing:border-box;max-height:42dvh;overflow:auto;pointer-events:auto}.zr2147-home-notice h3{margin:8px 0;color:#293d68}.zr2147-home-notice p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45;color:#33496f}.zr2147-eyebrow{font-size:11px;letter-spacing:.08em;color:#5266a9}.zr2147-compose{display:grid;gap:12px}.zr2147-compose textarea{width:100%;box-sizing:border-box;resize:vertical}.zr2147-owner-menu[hidden],.zr2147-home-notice[hidden]{display:none!important}';
 document.head.append(style);
 setInterval(()=>{void poll();},1500);document.addEventListener('visibilitychange',()=>{last=0;void poll();});window.addEventListener('zyro:android-resume',()=>{last=0;void poll();});void poll();
})();

// Quick SOS copy only: the installed Android client injects this card after loading the web app.
(function updateQuickSosExplanation(doc, Observer) {
  const parent=doc.getElementById('sosRecipientsPanel');
  if(!parent)return;
  const previous='La configurazione non invia SOS. Su Android puoi anche aprire la tendina → Modifica e aggiungere ZYRO SOS.';
  const replacement='Con SOS rapido attivo, ogni volta che tocchi ZYRO SOS nella tendina Android, l’app si apre e avvia subito l’invio dell’SOS ai contatti autorizzati. Per aggiungere il pulsante, apri la tendina → Modifica.';
  const refresh=()=>{
    const note=parent.querySelector('#zyroQuickSos2006 > small');
    if(note&&note.textContent===previous)note.textContent=replacement;
  };
  refresh();
  new Observer(refresh).observe(parent,{childList:true});
})(document, MutationObserver);

// Chat composer: two-row glass dock, with existing actions and recording flow preserved.
;(()=>{
 const form=document.getElementById('chatForm');
 if(!form)return;
 const photo=form.querySelector('.chat-photo-label'),mic=form.querySelector('#zyroVoiceMic2119'),send=form.querySelector('#chatSend');
 if(!photo||!mic||!send)return;
 function label(node,value){
  const span=document.createElement('span');span.className='zyro-compose-caption';span.textContent=value;node.append(span);
 }
 label(photo,'Manda foto');label(mic,'Messaggio vocale');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const arrow=document.createElementNS('http://www.w3.org/2000/svg','path');arrow.setAttribute('d','m3 11 18-8-7 18-3-7-8-3Zm8 3 10-11');svg.append(arrow);
 send.prepend(svg);
 const style=document.createElement('style');style.id='zyro-chat-composer-compact';
 style.textContent=`
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording){
  display:grid!important;grid-template-columns:minmax(0,1.08fr) minmax(0,1.12fr) minmax(0,.9fr)!important;
  grid-template-rows:auto auto!important;align-items:center!important;gap:7px!important;
  padding:9px 9px max(9px,env(safe-area-inset-bottom))!important;min-height:0!important;
  width:100%!important;box-sizing:border-box!important;border:1px solid #ffffffdd!important;
  border-radius:23px!important;background:linear-gradient(145deg,#e1f4ffed,#e9e4faed)!important;
  box-shadow:0 3px 14px #6679aa24!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>#chatText{
  grid-column:1/-1!important;grid-row:1!important;width:100%!important;min-width:0!important;
  height:46px!important;min-height:46px!important;margin:0!important;padding:0 14px!important;
  border-radius:24px!important;font-size:15px!important;box-sizing:border-box!important;
  background:linear-gradient(145deg,#fff,#f5f4ff)!important;border:1px solid #c1d6ef!important;color:#293d68!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>.chat-photo-label,
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>#zyroVoiceMic2119,
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>#chatSend{
  display:flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;
  grid-row:2!important;height:46px!important;min-height:46px!important;width:100%!important;
  min-width:0!important;max-width:100%!important;margin:0!important;padding:0 5px!important;
  border-radius:24px!important;box-sizing:border-box!important;align-self:center!important;
  font-size:11px!important;line-height:1.12!important;font-weight:700!important;text-align:center!important;
  white-space:normal!important;box-shadow:0 2px 6px #6679aa1c!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>.chat-photo-label{
  grid-column:1!important;background:linear-gradient(140deg,#f0fcff,#ccecf8)!important;color:#087d89!important;
  -webkit-text-fill-color:#087d89!important;border:1px solid #b5dcea!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>#zyroVoiceMic2119{
  grid-column:2!important;background:linear-gradient(145deg,#f5f0ff,#ddd5fa)!important;color:#5143a3!important;
  -webkit-text-fill-color:#5143a3!important;border:1px solid #d5c9f3!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>#chatSend{
  grid-column:3!important;background:linear-gradient(125deg,#169ec0,#434fc8 65%,#6934c9)!important;
  color:#fff!important;-webkit-text-fill-color:#fff!important;border:1px solid #718ae8!important;font-size:13px!important;
 }
 #chatForm .zyro-compose-caption{display:block;min-width:0;white-space:normal;line-height:1.12;pointer-events:none}
 /* Recording mode overrides the older ID-specific composer rules. */
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording{
  display:block!important;grid-template-columns:none!important;grid-template-rows:none!important;
  width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;
  padding:7px 8px max(7px,env(safe-area-inset-bottom))!important;gap:0!important;box-sizing:border-box!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>#chatText,
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.chat-photo-label,
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>#zyroVoiceMic2119,
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>#chatSend{
  display:none!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.zv2119-record:not([hidden]){
  display:flex!important;position:relative!important;flex-wrap:nowrap!important;align-items:center!important;
  width:100%!important;min-width:0!important;max-width:100%!important;min-height:58px!important;height:auto!important;
  margin:0!important;padding:8px!important;gap:8px!important;box-sizing:border-box!important;
  border-radius:20px!important;background:linear-gradient(140deg,#f6fbff,#e9e4fc)!important;
  overflow:hidden!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.zv2119-record>.zv2120-middle{
  flex:1 1 0%!important;min-width:0!important;width:auto!important;overflow:hidden!important;
 }
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.zv2119-record>button[hidden],
 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.zv2119-record[hidden]{
  display:none!important;
 }
 @media(max-width:350px){
  html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zv2120-recording>.zv2119-record:not([hidden]){gap:5px!important;padding:5px!important;}
 }

 html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>:is(.chat-photo-label,#zyroVoiceMic2119,#chatSend)>svg{
  width:21px!important;height:21px!important;flex:0 0 21px!important;pointer-events:none;
 }
 @media(max-width:350px){
  html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording){gap:4px!important;padding-left:6px!important;padding-right:6px!important;}
  html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>:is(.chat-photo-label,#zyroVoiceMic2119,#chatSend){gap:3px!important;padding:0 3px!important;font-size:10px!important;}
  html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm:not(.zv2120-recording)>:is(.chat-photo-label,#zyroVoiceMic2119,#chatSend)>svg{width:17px!important;height:17px!important;flex-basis:17px!important;}
 }
 `;
 document.head.append(style);
})();


// Chat header call button: appearance only; the native client supplies the existing action.
;(()=>{
 const style=document.createElement('style');style.id='zyro-chat-call-glass';
 style.textContent=`
 html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117:not([hidden]){
  display:grid!important;place-items:center!important;flex:0 0 46px!important;
  width:46px!important;min-width:46px!important;max-width:46px!important;
  height:46px!important;min-height:46px!important;padding:0!important;
  border-radius:17px!important;border:1px solid #ffffffa6!important;
  background:linear-gradient(145deg,#29bad1 0%,#4272c8 48%,#6e46c6 100%)!important;
  color:#fff!important;-webkit-text-fill-color:#fff!important;
  box-shadow:inset 0 1px 2px #ffffff69,0 3px 9px #435ec34a!important;
  transition:transform .14s ease,filter .14s ease!important;
 }
 html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117:not([hidden]) svg{
  width:24px!important;height:24px!important;stroke:#fff!important;color:#fff!important;
 }
 html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117:not([hidden]) svg :is(path,line,polyline){
  stroke:#fff!important;
 }
 html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117:not([hidden]):not(:disabled):active{
  transform:scale(.94)!important;filter:brightness(.91)!important;
 }
 html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117[hidden]{display:none!important;}
 @media(prefers-reduced-motion:reduce){
  html[data-theme] body #appScreen #chatsView #chatConversation .chat-header #zyroChatCall1117{transition:none!important;}
 }
 `;
 document.head.append(style);
})();


// Native gesture audio handoff: only the same authenticated Android session,
// a newly recorded gesture SOS and a visible app may use the existing audio path.
;(()=>{
 let checked='',busy=false;
 async function inspectGestureAudio(){
  const me=current?.me;
  if(busy||document.hidden||document.visibilityState!=='visible'||!hasZyroNativeBridge()||
    !me?.id||!me.sos||me.alertKind!=='sos'||!hasFamilyPlan()||me.sosAudioConsent!==true||localStream||micBusy||quickSosAudioRequest)return;
  const account=me.id,alertId=me.sos,key=account+':'+alertId;
  if(checked===key)return;
  busy=true;
  try{
   const result=await post('/api/sos/gesture-audio-handoff',{alertId});
   checked=key;
   if(result?.eligible!==true||result.alertId!==alertId||current?.me?.id!==account||current.me.sos!==alertId||
      current.me.alertKind!=='sos'||!hasFamilyPlan()||current.me.sosAudioConsent!==true||localStream||micBusy||quickSosAudioRequest)return;
   scheduleQuickSosForegroundAudio(account,alertId);
  }catch{checked=key;}finally{busy=false;}
 }
 window.addEventListener('zyro:presence-state',()=>void inspectGestureAudio());
 window.addEventListener('zyro:android-ready',()=>void inspectGestureAudio());
 window.addEventListener('zyro:android-resume',()=>void inspectGestureAudio());
 document.addEventListener('visibilitychange',()=>void inspectGestureAudio());
})();

/* 2175: server-authorized recovery consent in private chat. */
function recoveryChatCard2175(m){
 const i=m.recoveryInvite;if(!i)return '';
 const who=current?.me?.id;
 if(![i.from,i.to].includes(who))return '';
 const status=i.status==='pending'&&Number(i.expires)<=Date.now()?'expired':i.status;
 const labels={pending:who===i.to?'Richiesta da confermare':'In attesa di risposta',accepted:'Richiesta accettata',declined:'Richiesta rifiutata',revoked:'Autorizzazione revocata',expired:'Richiesta scaduta',unavailable:'Richiesta non disponibile'};
 const permissions=[i.location?'Posizione già condivisa':null,i.ring?'Squillo remoto':null,i.lock?'Blocco schermo Android':null].filter(Boolean).join(' · ');
 const incoming=status==='pending'&&who===i.to;
 const controls=incoming?(i.canAccept?'<label class="zf2175-pw">Conferma la password del tuo account<input type="password" maxlength="256" autocomplete="current-password" aria-label="Password account Zyro"></label>':'<p>Per accettare occorre un abbonamento idoneo per entrambe le persone.</p>')+'<div class="zf2175-actions"><button type="button" class="zf2175-no" data-find-chat-decision="decline" data-find-chat-message="'+escapeHtml(m.id)+'">Rifiuta</button>'+(i.canAccept?'<button type="button" class="zf2175-yes" data-find-chat-decision="accept" data-find-chat-message="'+escapeHtml(m.id)+'">Accetta</button>':'')+'</div>':'';
 return '<section class="zf2175-card"><strong>◈ Zyro Find · Protezione dispositivo</strong><span class="zf2175-status">'+escapeHtml(labels[status]||labels.unavailable)+'</span><p>'+escapeHtml(permissions||'Nessun permesso attivo')+'</p>'+(!i.deviceReady&&['pending','accepted'].includes(status)?'<p>Il proprietario deve configurare il telefono prima che i comandi siano disponibili.</p>':'')+(incoming?'<p>Accettando confermi soltanto i permessi indicati. Puoi revocarli in Zyro Find.</p>':'')+controls+'</section>';
}
;(()=>{
 const style=document.createElement('style');style.textContent=`
 html[data-theme] body .zf2175-card{display:grid!important;gap:8px!important;min-width:0;background:linear-gradient(145deg,#fff,#edf0ff)!important;border:1px solid #c9d3ee!important;border-radius:16px!important;padding:12px!important;color:#374775!important}
 html[data-theme] body .zf2175-card :is(strong,p,span,label){color:#374775!important;-webkit-text-fill-color:#374775!important;text-align:left!important;margin:0!important;white-space:normal!important;overflow-wrap:anywhere!important}
 html[data-theme] body .zf2175-card strong{font-size:13px;font-weight:800}
 html[data-theme] body .zf2175-status{font-size:12px;font-weight:700}
 html[data-theme] body .zf2175-card p{font-size:12px!important;line-height:1.45!important}
 html[data-theme] body .zf2175-pw{display:grid;gap:5px;font-size:12px}
 html[data-theme] body .zf2175-pw input{box-sizing:border-box;width:100%;min-width:0;min-height:42px;border:1px solid #c9d3ee;border-radius:12px;background:white;color:#314575}
 html[data-theme] body .zf2175-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px!important}
 html[data-theme] body #appScreen .zf2175-actions button{width:100%!important;min-width:0!important;min-height:40px!important;padding:6px!important;font-size:12px!important;border-radius:12px!important}
 html[data-theme] body #appScreen .zf2175-actions .zf2175-yes{background:linear-gradient(135deg,#237ab7,#6652bd)!important;color:white!important;-webkit-text-fill-color:white!important;border:0!important}
 html[data-theme] body #appScreen .zf2175-actions .zf2175-no{background:#fff0f3!important;color:#a43451!important;-webkit-text-fill-color:#a43451!important;border:1px solid #edcbd6!important}
 `;document.head.append(style);
 const node=$('chatMessages');if(!node)return;
 node.addEventListener('click',e=>{
  const b=e.target.closest('[data-find-chat-message]');if(!b||b.disabled)return;
  const who=current?.me?.id,room=chatHistory.room,m=chatHistory.messages.find(x=>x.id===b.dataset.findChatMessage),i=m?.recoveryInvite;
  const decision=b.dataset.findChatDecision,accept=decision==='accept';
  if(!i||i.to!==who||i.status!=='pending'||!['accept','decline'].includes(decision)||Number(i.expires)<=Date.now())return;
  const card=b.closest('.zf2175-card'),input=card?.querySelector('input[type=password]');
  if(accept&&(!i.canAccept||!input?.value)){toast('Conferma la password del tuo account Zyro.',true);return;}
  if(accept&&!confirm('Accetti le autorizzazioni Zyro Find indicate nella richiesta? Puoi revocarle in qualsiasi momento.'))return;
  const password=accept?input.value:'';if(input)input.value='';
  const buttons=[...card.querySelectorAll('button')];buttons.forEach(x=>x.disabled=true);
  void action(async()=>{
   try{
    const r=await post('/api/recovery2140/respond',{ownerId:i.ownerId,id:i.id,decision,consent:accept,password});
    if(!r?.ok)throw Error('Risposta non confermata.');
    if(current?.me?.id!==who||chatHistory.room!==room)return;
    i.status=accept?'accepted':'declined';renderChatHistory();
    toast(accept?'Richiesta Zyro Find accettata.':'Richiesta Zyro Find rifiutata.');
    await loadChat();
   }finally{if(current?.me?.id===who&&chatHistory.room===room)buttons.forEach(x=>x.disabled=false);}
  });
 });
})();

/* SOS configuration tiles: adapt the existing Android mode menu, never recreate its actions. */
function findZyroSosTileGroup(root,labels){
 const names=['SOS e destinatari','SOS rapido','SOS Shake','SOS Back Tap'];
 const groups=new Map();
 for(const {name,node} of labels){
  if(!names.includes(name))continue;
  for(let card=node;card&&card!==root;card=card.parentElement){
   const parent=card.parentElement;if(!parent)break;
   // Small navigation cards only, not the live settings panels or emergency controls.
   if((card.textContent||'').trim().length>220||card.querySelector('input,textarea,select,form'))continue;
   if(card.querySelectorAll('button,a[href],[role="button"],summary').length>1)continue;
   let byName=groups.get(parent);if(!byName)groups.set(parent,byName=new Map());
   if(!byName.has(name))byName.set(name,{card,node});
  }
 }
 for(const [parent,byName] of groups){
  if(byName.size!==4)continue;
  const items=names.map(n=>byName.get(n));if(new Set(items.map(x=>x.card)).size!==4)continue;
  const children=Array.from(parent.children),positions=items.map(x=>children.indexOf(x.card)).sort((a,b)=>a-b);
  if(positions[0]<0||positions[3]-positions[0]!==3)continue;
  // Do not reparent the cards: existing delegated handlers and DOM order are preserved.
  return {parent,items};
 }
 return null;
}
(function installZyroSosTileGrid(){
 const root=document.getElementById('modesView');if(!root)return;
 const names=new Set(['SOS e destinatari','SOS rapido','SOS Shake','SOS Back Tap']);
 let group=null,frame=0;
 const accents=new Map([['Pick Pocket','blue'],['Accompagnami','violet'],['Check-in','mint'],['Check in','mint'],['Batteria degli amici','green'],['I miei luoghi','amber']]);
 const normalizeTileText=s=>String(s||'').replace(/[\s\u200b\u200c\u200d\ufeff]+/g,' ').trim();
 function decorateOtherModes(){
  if(!group)return;
  // Retain the actual generated menu for Energy Share, including late loads.
  window.ZyroModesMenuParent=group.parent;
  for(const card of group.parent.children){
   if(card.classList.contains('zyro-sos-tile1211')||card.id==='zyroWeather'||card.dataset.zyroModeNeon)continue;
   if(normalizeTileText(card.textContent).length>240||card.querySelector('input,textarea,select,form'))continue;
   if(card.querySelectorAll('button,a[href],[role="button"],summary').length>1)continue;
   const walker=document.createTreeWalker(card,NodeFilter.SHOW_TEXT);let leaf,accent;
   while((leaf=walker.nextNode())){accent=accents.get(normalizeTileText(leaf.nodeValue));if(accent)break;}
   if(accent&&card.dataset.zyroModeNeon!==accent)card.dataset.zyroModeNeon=accent;
  }
  window.ZyroEnergyShare?.mountMenu?.(group.parent);
 }
 function clear(){
  if(!group)return;
  group.parent.classList.remove('zyro-sos-grid1211');
  for(const child of group.parent.children)if(child.dataset.zyroModeNeon)delete child.dataset.zyroModeNeon;
  for(const {card} of group.items){
   card.classList.remove('zyro-sos-tile1211');delete card.dataset.zyroSosKind;
   for(const node of card.querySelectorAll('.zyro-sos-tile-copy1211,.zyro-sos-tile-icon1211,.zyro-sos-tile-arrow1211,.zyro-sos-tile-title1211,.zyro-sos-tile-description1211,.zyro-sos-tile-state1211,.zyro-sos-empty1211'))node.classList.remove('zyro-sos-tile-copy1211','zyro-sos-tile-icon1211','zyro-sos-tile-arrow1211','zyro-sos-tile-title1211','zyro-sos-tile-description1211','zyro-sos-tile-state1211','zyro-sos-empty1211');
  }
  group=null;
 }
 function sync(){
  frame=0;if(root.hidden||root.classList.contains('hidden')||root.hasAttribute('data-zw-other-mode')||root.hasAttribute('data-zw-detail'))return;
  if(group&&root.contains(group.parent)&&group.items.every(x=>x.card.parentElement===group.parent&&x.card.contains(x.node)&&x.card.classList.contains('zyro-sos-tile1211'))){decorateOtherModes();return;}
  clear();
  const labels=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text;
  while((text=walker.nextNode())){
   const name=text.nodeValue.trim().replace(/\s+/g,' ');if(names.has(name))labels.push({name,node:text.parentElement});
  }
  group=findZyroSosTileGroup(root,labels);if(!group)return;
  for(const {card,node} of group.items){
   card.classList.add('zyro-sos-tile1211');
   card.dataset.zyroSosKind=String(group.items.findIndex(item=>item.card===card));
   const children=Array.from(card.children),copy=children.find(x=>x===node||x.contains(node));
   if(copy)copy.classList.add('zyro-sos-tile-copy1211');
   node.classList.add('zyro-sos-tile-title1211');
   const descriptionPatterns=/^(Salva i contatti da avvisare|Un tocco dalla tendina Android|Tre scuotimenti forti e leggermente distanziati|Tre colpetti decisi)$/i;
   const statePatterns=/^(Configura|Premium|Non attivo|Non attiva|Attivo|Attiva|Disabilitato|Abilitato|Disattivato|Disattiva|Abbonamento richiesto)$/i;
   const walker=document.createTreeWalker(card,NodeFilter.SHOW_TEXT);let leaf;
   while((leaf=walker.nextNode())){
    const value=leaf.nodeValue.trim().replace(/\s+/g,' '),el=leaf.parentElement;
    if(el===card||el===node||el.contains(node))continue;
    if(descriptionPatterns.test(value))el.classList.add('zyro-sos-tile-description1211');
    if(statePatterns.test(value))el.classList.add('zyro-sos-tile-state1211');
   }
   const icon=children.find(x=>x!==copy&&(x.matches('svg,img')||x.querySelector('svg,img')));
   if(icon)icon.classList.add('zyro-sos-tile-icon1211');
   if(card.dataset.zyroSosKind==='0'){
    // A blank, noninteractive status placeholder is not a second action.
    for(const el of card.querySelectorAll('span,small,div')){
     if(el===copy||el===icon||el.contains(node)||(icon&&el.contains(icon))||el.querySelector('svg,img,button,a,input,select,textarea,[role],[tabindex],[aria-label],[aria-live]')||el.matches('[role],[tabindex],[aria-label],[aria-live],[id],[onclick]'))continue;
     if(!normalizeTileText(el.textContent)&&!el.children.length)el.classList.add('zyro-sos-empty1211');
    }
   }
   const last=children.at(-1);
   if(last&&last!==copy&&last!==icon&&(/^[›»→❯>]+$/.test(last.textContent.trim())||last.matches('svg')||last.querySelector('svg')))last.classList.add('zyro-sos-tile-arrow1211');
  }
  // Native menu retains its original layout; the marker only colors the cards.
  decorateOtherModes();
 }
 function schedule(){if(!frame&&!root.hidden&&!root.classList.contains('hidden')&&!root.hasAttribute('data-zw-other-mode')&&!root.hasAttribute('data-zw-detail'))frame=requestAnimationFrame(sync);}
 new MutationObserver(records=>{
  if(root.hidden||root.classList.contains('hidden')||root.hasAttribute('data-zw-other-mode')||root.hasAttribute('data-zw-detail'))return;
  if(group){
   // Ignore live status and unrelated detail changes without scanning all cards.
   if(!root.contains(group.parent)){schedule();return;}
   if(!records.some(r=>r.target===group.parent||group.items.some(x=>x.card===r.target||x.card.contains(r.target))))return;
   if(group.items.every(x=>x.card.parentElement===group.parent&&x.card.contains(x.node))){
    if(records.some(r=>r.target===group.parent))schedule();
    return;
   }
   schedule();return;
  }
  if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&[...names].some(name=>n.textContent.includes(name)))))schedule();
 }).observe(root,{childList:true,subtree:true});
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['class','hidden','data-zw-other-mode','data-zw-detail']});
 schedule();
})();

/* Immediate physical-press feedback, without dispatching a click or changing confirmation logic. */
(function installZyroPressFeedback(){
 const selector='#appScreen button:not(:disabled),#appScreen summary,#appScreen a[href],#appScreen [role="button"],#appScreen .zyro-sos-tile1211,#appScreen [data-zyro-mode-neon],#profileSettingsDrawer button:not(:disabled),#profileSettingsDrawer summary';
 let pressed=null,pointer=null;
 function clear(){pressed?.classList.remove('zyro-pressed1211');pressed=null;pointer=null;}
 document.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  clear();const node=event.target.closest?.(selector);
  if(!node||node.closest('[disabled],[aria-disabled="true"],[inert],#liveMap')||node.matches('input,textarea,select'))return;
  // Mode rows already use CSS :active. Avoid two DOM mutations per tap
  // that also wake the native/Weather mode observers.
  if(node.closest('#modesView'))return;
  pressed=node;pointer=event.pointerId;node.classList.add('zyro-pressed1211');
 },{capture:true,passive:true});
 document.addEventListener('pointerup',event=>{
  if(event.pointerId!==pointer)return;
  clear();
 },{capture:true,passive:true});
 document.addEventListener('pointercancel',event=>{if(event.pointerId===pointer)clear();},{capture:true,passive:true});
 window.addEventListener('blur',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
})();

/* Ensure Energy Share is styled even in cached Android WebViews. */
(function(){if(document.getElementById('zyroEnergyVisual12'))return;const style=document.querySelector('style[id^="zyroEnergyVisual"]')||document.createElement('style');style.id='zyroEnergyVisual12';style.textContent="\n\n/* Energy Share: self-contained visual skin, loaded with the main document. */\nhtml body #appScreen #modesView #zyroEnergyCard{box-sizing:border-box!important;width:100%!important;max-width:none!important;min-width:0!important;align-self:stretch!important;justify-self:stretch!important;flex:0 0 100%!important;grid-column:1/-1!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;margin:0 0 10px!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-card{box-sizing:border-box!important;display:grid!important;grid-template-columns:52px minmax(0,1fr) 16px!important;align-items:center!important;gap:12px!important;width:100%!important;max-width:none!important;min-width:0!important;min-height:106px!important;margin:0!important;padding:14px!important;border:1.5px solid #42c69a!important;border-radius:22px!important;background:linear-gradient(120deg,#f8fffc,#e7f8f2 60%,#d4f1e8)!important;box-shadow:0 0 10px #1ba87f20!important;color:#135b49!important;text-align:left!important;touch-action:manipulation!important;cursor:pointer!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-card:active{transform:scale(.985)!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-icon{display:grid!important;place-items:center!important;visibility:visible!important;opacity:1!important;box-sizing:border-box!important;width:52px!important;height:52px!important;max-width:none!important;border-radius:15px!important;background:#ffffffc9!important;padding:5px!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-icon svg{display:block!important;visibility:visible!important;opacity:1!important;width:42px!important;height:42px!important;max-width:none!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label{display:grid!important;gap:5px!important;min-width:0!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label strong{display:block!important;font-size:16px!important;font-weight:800!important;line-height:1.25!important;color:#135b49!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label small{display:block!important;font-size:13px!important;font-weight:500!important;line-height:1.35!important;color:#344d59!important;white-space:normal!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label::after{content:\"Configura\";justify-self:start;padding:4px 8px;border-radius:12px;background:#ffffffb8;font-size:12px;font-weight:750;color:#135b49;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-arrow{display:block!important;font-size:28px!important;font-weight:650!important;color:#135b49!important;line-height:1!important;}\nhtml body #appScreen #modesView:is(.zp-open,[data-zw-detail],[data-zw-other-mode]) #zyroEnergyCard{display:none!important;}\nhtml body dialog#zyroEnergyDialog:not([open]){display:none!important;}\nhtml body dialog#zyroEnergyDialog[open]{display:block!important;box-sizing:border-box!important;position:fixed!important;inset:0!important;margin:auto!important;width:calc(100% - 24px)!important;max-width:440px!important;height:auto!important;max-height:calc(100% - 32px)!important;max-height:calc(100dvh - 32px)!important;overflow:auto!important;overscroll-behavior:contain!important;padding:16px!important;border:1px solid #9ddbc6!important;border-radius:26px!important;background:linear-gradient(155deg,#ffffff 5%,#f7fbfa 50%,#edf7f6)!important;color:#213e48!important;box-shadow:0 14px 40px #153c4938!important;text-align:left!important;font:inherit!important;scrollbar-width:thin!important;}\nhtml body dialog#zyroEnergyDialog::backdrop{background:#23374670!important;}\nhtml body #zyroEnergyDialog *,html body #zyroEnergyDialog *::before,html body #zyroEnergyDialog *::after{box-sizing:border-box!important;}\nhtml body #zyroEnergyDialog [hidden]{display:none!important;}\nhtml body #zyroEnergyDialog .ze-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin-bottom:12px!important;}\nhtml body #zyroEnergyDialog .ze-head small{display:block!important;color:#087d68!important;font-size:10px!important;font-weight:800!important;letter-spacing:.13em!important;}\nhtml body #zyroEnergyDialog h2{color:#123f45!important;font-size:23px!important;font-weight:800!important;line-height:1.2!important;margin:4px 0 0!important;}\nhtml body #zyroEnergyDialog button{appearance:none!important;box-sizing:border-box!important;border:1px solid #b9dcd3!important;border-radius:15px!important;min-height:44px!important;padding:10px!important;background:#ffffff!important;color:#123f45!important;font:700 13px/1.3 system-ui,sans-serif!important;white-space:normal!important;cursor:pointer!important;touch-action:manipulation!important;}\nhtml body #zyroEnergyDialog button:active{transform:scale(.98)!important;filter:brightness(.97);}\nhtml body #zyroEnergyDialog button:disabled{opacity:.5!important;cursor:default!important;}\nhtml body #zyroEnergyDialog .ze-close{flex:0 0 42px!important;width:42px!important;height:42px!important;min-height:42px!important;padding:0!important;font-size:25px!important;background:#fff!important;}\nhtml body #zyroEnergyDialog .ze-art{display:grid!important;justify-items:center!important;gap:3px!important;padding:10px!important;margin:0 0 12px!important;border:1px solid #b7dfd9!important;border-radius:20px!important;background:radial-gradient(ellipse at 50% 40%,#f8fffd,#dff6f1 65%,#cfecea)!important;overflow:hidden!important;}\nhtml body #zyroEnergyDialog .ze-art svg{display:block!important;width:min(100%,260px)!important;height:124px!important;margin:0 auto!important;overflow:visible!important;}\nhtml body #zyroEnergyDialog .ze-art span{color:#506d75!important;font-size:11px!important;text-align:center!important;}\nhtml body #zyroEnergyDialog[open] .ze-left{animation:zyroEnergyLeft6 2.8s ease-in-out infinite!important;}\nhtml body #zyroEnergyDialog[open] .ze-right{animation:zyroEnergyRight6 2.8s ease-in-out infinite!important;}\nhtml body #zyroEnergyDialog[open] .ze-pulse{animation:zyroEnergyPulse6 2.8s ease-in-out infinite!important;}\n@keyframes zyroEnergyLeft6{0%,100%{transform:translateX(0)}50%{transform:translateX(8px)}}\n@keyframes zyroEnergyRight6{0%,100%{transform:translateX(0)}50%{transform:translateX(-8px)}}\n@keyframes zyroEnergyPulse6{0%,100%{opacity:.35}50%{opacity:1}}\nhtml body #zyroEnergyDialog .ze-roles{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;}\nhtml body #zyroEnergyDialog .ze-roles button[aria-pressed=true],html body #zyroEnergyDialog .ze-start{background:linear-gradient(120deg,#087d69,#087b83)!important;color:white!important;border-color:transparent!important;box-shadow:0 4px 10px #0b827b25!important;}\nhtml body #zyroEnergyDialog .ze-guide,html body #zyroEnergyDialog .ze-note,html body #zyroEnergyDialog .ze-result{font-size:13px!important;line-height:1.5!important;color:#38525e!important;margin:12px 0!important;}\nhtml body #zyroEnergyDialog .ze-readout{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;gap:8px!important;background:#ffffffc9!important;border:1px solid #d4e5e3!important;border-radius:19px!important;padding:14px!important;}\nhtml body #zyroEnergyDialog .ze-readout>span{font-size:13px!important;font-weight:650!important;color:#4d6770!important;}\nhtml body #zyroEnergyDialog .ze-level{font-size:29px!important;font-weight:850!important;color:#087d68!important;line-height:1!important;letter-spacing:-.7px!important;}\nhtml body #zyroEnergyDialog .ze-meter{appearance:none!important;grid-column:1/-1!important;display:block;width:100%!important;height:10px!important;border:0!important;border-radius:8px!important;overflow:hidden!important;background:#e2eeed!important;accent-color:#18b892!important;}\nhtml body #zyroEnergyDialog .ze-meter::-webkit-progress-bar{background:#e2eeed;border-radius:8px;}\nhtml body #zyroEnergyDialog .ze-meter::-webkit-progress-value{background:linear-gradient(90deg,#0d9c77,#7ee3b2);border-radius:8px;}\nhtml body #zyroEnergyDialog .ze-state{grid-column:1/-1!important;color:#536e76!important;font-size:12px!important;line-height:1.4!important;margin:0!important;}\nhtml body #zyroEnergyDialog .ze-goal{display:grid!important;gap:7px!important;margin:12px 0!important;color:#344f59!important;font-size:13px!important;font-weight:650!important;}\nhtml body #zyroEnergyDialog select{appearance:auto!important;width:100%!important;min-height:44px!important;border:1px solid #c6dddb!important;border-radius:12px!important;padding:9px 12px!important;background:#fff!important;color:#123f45!important;font:700 14px system-ui,sans-serif!important;}\nhtml body #zyroEnergyDialog .ze-result:empty{display:none!important;}\nhtml body #zyroEnergyDialog .ze-start,html body #zyroEnergyDialog .ze-stop{display:block;width:100%!important;min-height:46px!important;font-size:14px!important;}\nhtml body #zyroEnergyDialog .ze-note{font-size:12px!important;background:#f0f6f7!important;padding:12px!important;border:1px solid #d7e5e7!important;border-radius:14px!important;margin-bottom:0!important;}\nhtml body #zyroEnergyDialog .ze-chat-actions{display:grid!important;gap:8px!important;margin-top:12px!important;}\nhtml body #zyroEnergyDialog .ze-chat-actions button{width:100%!important;}\n@media(prefers-reduced-motion:reduce){html body #zyroEnergyDialog[open] :is(.ze-left,.ze-right,.ze-pulse){animation:none!important;}}\n\n#chatMessages .ze-incoming{display:block;margin-top:7px;padding:8px 11px;border:1px solid #a6d9cd;border-radius:12px;background:#edf9f5;color:#12634f;font-weight:700;touch-action:manipulation;}\n\n\n/* Emerald and aqua on neutral glass; vivid accents are small and intentional. */\nhtml body #appScreen #modesView #zyroEnergyCard .ze-card{border:1.5px solid #42c69a!important;background:linear-gradient(120deg,#f8fffc,#e4f8ef 60%,#d1f1e7)!important;box-shadow:0 0 9px #27b78c23!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label strong,html body #appScreen #modesView #zyroEnergyCard .ze-arrow{color:#145c4d!important;-webkit-text-fill-color:#145c4d!important;}\nhtml body #appScreen #modesView #zyroEnergyCard .ze-label small{color:#344d59!important;-webkit-text-fill-color:#344d59!important;}\nhtml body #zyroEnergyDialog .ze-head small{color:#087d68!important;}\nhtml body #zyroEnergyDialog .ze-close{color:#17665b!important;}\nhtml body #zyroEnergyDialog .ze-roles button[aria-pressed=true]{background:linear-gradient(120deg,#e0f8ee,#d4f4ed)!important;color:#075c4f!important;border-color:#38bb99!important;box-shadow:inset 0 0 0 1px #38bb9920!important;}\nhtml body #zyroEnergyDialog .ze-roles button[aria-pressed=false]{background:#fff!important;color:#38525e!important;border-color:#d1e1e3!important;}\nhtml body #zyroEnergyDialog .ze-start{background:linear-gradient(120deg,#087d69,#087b83)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 4px 12px #0b827b28!important;}\nhtml body #zyroEnergyDialog .ze-art{background:radial-gradient(ellipse at 50% 42%,#fafffd 0%,#e0f6ee 57%,#d3edf1 100%)!important;border-color:#bbded8!important;}\nhtml body #zyroEnergyDialog .ze-note{border-left:3px solid #54c7aa!important;}\nhtml body #zyroEnergyDialog[open] .ze-flow{animation:zyroEnergyFlow7 1.8s linear infinite;}\n@keyframes zyroEnergyFlow7{to{stroke-dashoffset:-32}}\n@media(prefers-reduced-motion:reduce){html body #zyroEnergyDialog[open] .ze-flow{animation:none!important;}}\n\nhtml body #zyroEnergyDialog .ze-settings{width:100%!important;min-height:44px!important;margin:0 0 10px!important;background:#f0fbf7!important;color:#087d69!important;border:1px solid #65cdb0!important;font-weight:750!important;}\nhtml body #zyroEnergyDialog .ze-settings-status{font-size:12px!important;line-height:1.45!important;color:#38525e!important;margin:0 0 12px!important;}\nhtml body #zyroEnergyDialog .ze-settings-status:empty{display:none!important;}\n\nhtml body #zyroEnergyDialog .ze-goal-options{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:6px!important;}\nhtml body #zyroEnergyDialog .ze-goal-options button{min-width:0!important;min-height:44px!important;padding:8px 2px!important;background:#fff!important;color:#28575b!important;border:1px solid #c5dfd9!important;border-radius:13px!important;font-size:15px!important;font-weight:800!important;}\nhtml body #zyroEnergyDialog .ze-goal-options button[aria-pressed=true]{background:linear-gradient(135deg,#087d69,#087b83)!important;color:#fff!important;border-color:transparent!important;}\nhtml body #zyroEnergyDialog .ze-goal>small{font-size:11px!important;font-weight:500!important;color:#536e76!important;line-height:1.35!important;}\nhtml body #zyroEnergyDialog .ze-head{position:sticky!important;top:0!important;z-index:3!important;background:#f7fbfa!important;padding:6px 0!important;}\n";if(!style.isConnected)document.head.append(style);})();
/* Energy Share boot fallback: works even if a stale WebView omits the separate script. */
(function(){function initZyroEnergyFallback(){if(window.ZyroEnergyShare)return;
(()=>{'use strict';
const modes=document.getElementById('modesView');
if(!modes||window.ZyroEnergyShare)return;
const card=document.getElementById('zyroEnergyCard')||document.createElement('section');card.id='zyroEnergyCard';
card.innerHTML='<button type="button" class="ze-card" aria-haspopup="dialog"><span class="ze-icon" aria-hidden="true"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="12" width="21" height="40" rx="6" fill="#effff9" stroke="#167a69" stroke-width="2"/><rect x="35" y="12" width="19" height="40" rx="6" fill="#b7e9dd" stroke="#167a69" stroke-width="2"/><circle cx="20" cy="33" r="6" fill="none" stroke="#25b99a" stroke-width="2"/><circle cx="44" cy="33" r="6" fill="none" stroke="#25b99a" stroke-width="2"/><path d="m34 19-12 16h10l-3 12 15-19H34z" fill="#75eb9d" stroke="#146e62" stroke-width="1.2"/></svg></span><span class="ze-label"><strong>Ricarica Wireless</strong><small>Energy Share · Condividi energia da vicino</small></span><span aria-hidden="true" class="ze-arrow">›</span></button>';
const weather=document.getElementById('zyroWeather'),nav=modes.querySelector('.zyro-modes-quicknav');
if(weather?.parentElement===modes)weather.after(card);else if(nav?.parentElement===modes)nav.after(card);else modes.append(card);
const dialog=document.createElement('dialog');dialog.id='zyroEnergyDialog';dialog.setAttribute('aria-labelledby','zeTitle');
dialog.innerHTML='<div class="ze-head"><div><small>ZYRO ENERGY SHARE</small><h2 id="zeTitle">Ricarica Wireless</h2></div><button type="button" class="ze-close" aria-label="Chiudi">×</button></div><div class="ze-art" aria-hidden="true"><svg viewBox="0 0 300 154" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="zePhone7" x2="1" y2="1"><stop stop-color="#f8fffd"/><stop offset="1" stop-color="#c3e8e4"/></linearGradient><linearGradient id="zePhoneB7" x2="1" y2="1"><stop stop-color="#e9fff7"/><stop offset="1" stop-color="#81cdbd"/></linearGradient><linearGradient id="zePower7" x2="1" y2="1"><stop stop-color="#b4ff9a"/><stop offset="1" stop-color="#27d3a0"/></linearGradient></defs><ellipse cx="150" cy="132" rx="113" ry="9" fill="#137e7525"/><g class="ze-left"><rect x="39" y="12" width="78" height="118" rx="15" fill="#478f88"/><rect x="34" y="9" width="78" height="118" rx="15" fill="url(#zePhone7)" stroke="#328a83" stroke-width="2"/><rect x="41" y="16" width="28" height="29" rx="8" fill="#cce8e7"/><g fill="#254b57" stroke="#8ec8c2" stroke-width="1.2"><circle cx="49" cy="24" r="5"/><circle cx="61" cy="35" r="5"/></g><circle cx="73" cy="76" r="25" fill="#7ee7c440" stroke="#80c6b7" stroke-width="2"/><circle cx="73" cy="76" r="19" fill="none" stroke="#1aa88c" stroke-width="2.5"/><path d="M66 76h14m-7-7v14" stroke="#128777" stroke-width="2.5" stroke-linecap="round"/><rect x="64" y="112" width="18" height="3" rx="1.5" fill="#91bab9"/></g><g class="ze-right"><rect x="194" y="12" width="78" height="118" rx="15" fill="#327e77"/><rect x="189" y="9" width="78" height="118" rx="15" fill="url(#zePhoneB7)" stroke="#328a83" stroke-width="2"/><rect x="196" y="16" width="28" height="29" rx="8" fill="#bce3d9"/><g fill="#254b57" stroke="#8ec8c2" stroke-width="1.2"><circle cx="204" cy="24" r="5"/><circle cx="216" cy="35" r="5"/></g><circle cx="228" cy="76" r="25" fill="#c8fae8" stroke="#77ccb6" stroke-width="2"/><circle cx="228" cy="76" r="19" fill="none" stroke="#18ab90" stroke-width="2.5"/><path d="m228 65-7 12h7l-2 10 10-14h-7z" fill="#107e70"/><rect x="219" y="112" width="18" height="3" rx="1.5" fill="#68a89f"/></g><g class="ze-pulse" fill="none" stroke-linecap="round"><circle cx="150" cy="73" r="35" stroke="#64e9b9" stroke-width="2" opacity=".35"/><circle cx="150" cy="73" r="26" stroke="#34cda5" stroke-width="2" opacity=".65"/><path class="ze-flow" d="M108 60Q150 32 192 60M108 91Q150 114 192 91" stroke="#1ccca0" stroke-width="3" stroke-dasharray="6 10"/></g><path d="m155 43-25 34h18l-7 27 33-41h-19z" fill="url(#zePower7)" stroke="#168a75" stroke-width="1.5" stroke-linejoin="round"/></svg><span>Illustrazione della ricarica inversa</span></div><div class="ze-roles" role="group" aria-label="Scegli il tuo ruolo"><button type="button" data-ze-role="receive" aria-pressed="true">Ricevi energia</button><button type="button" data-ze-role="give" aria-pressed="false">Condividi energia</button></div><p class="ze-guide"></p><button type="button" class="ze-settings">Apri impostazioni batteria ›</button><p class="ze-settings-status" role="status" aria-live="polite"></p><div class="ze-readout"><span>Batteria del tuo telefono</span><strong class="ze-level">—</strong><progress class="ze-meter" max="100" value="0" hidden></progress><p class="ze-state" role="status" aria-live="polite">Monitoraggio non avviato.</p></div><div class="ze-goal"><span id="zeGoalLabel">Obiettivo di ricarica</span><div class="ze-goal-options" role="group" aria-labelledby="zeGoalLabel"><button type="button" data-ze-goal="5" aria-pressed="false">+5%</button><button type="button" data-ze-goal="10" aria-pressed="true">+10%</button><button type="button" data-ze-goal="15" aria-pressed="false">+15%</button><button type="button" data-ze-goal="20" aria-pressed="false">+20%</button></div><small>Incremento della batteria in punti percentuali</small></div><p class="ze-result" role="status" aria-live="polite"></p><button type="button" class="ze-start">Avvia monitoraggio</button><button type="button" class="ze-stop" hidden>Termina monitoraggio</button><p class="ze-note">Occorrono due telefoni compatibili, a contatto sul retro. La ricarica inversa si attiva sul telefono donatore. Zyro monitora la batteria, ma non attiva o disattiva la ricarica e non ne verifica la sorgente. Se i telefoni si scaldano, separali.</p>';
document.body.append(dialog);
const q=s=>dialog.querySelector(s), state=q('.ze-state'),level=q('.ze-level'),meter=q('.ze-meter'),result=q('.ze-result'),goal=q('.ze-goal'),start=q('.ze-start'),stop=q('.ze-stop');
let role='receive', battery=null, baseline=null, monitoring=false, generation=0,goalValue=10;
function showBattery(){
 if(!dialog.open||!battery)return;
 const n=Number(battery.level);if(!Number.isFinite(n)||n<0||n>1)return;
 const p=Math.round(n*100);level.textContent=p+'%';meter.hidden=false;meter.value=p;
 state.textContent=battery.charging?'Ricarica rilevata · sorgente non verificabile':role==='give'?'Ricarica inversa non verificabile da Zyro':'Nessuna ricarica rilevata';
 if(role==='give'&&p<=20)state.textContent='Batteria al 20% o meno: interrompi manualmente la condivisione.';
 if(!monitoring||baseline===null)return;
 const delta=p-baseline;
 if(role==='receive'){
  const target=Math.min(100,baseline+goalValue);
  result.textContent='Variazione misurata: '+(delta>=0?'+':'')+delta+' punti · obiettivo '+target+'%.';
  if(p>=target&&target>baseline){result.textContent+=' Obiettivo raggiunto: separa i telefoni o disattiva la ricarica inversa.';finish(false);}
 }else result.textContent='Variazione della tua batteria: '+(delta>=0?'+':'')+delta+' punti. Non indica quanta energia è arrivata al destinatario.';
}
function detach(){if(battery){battery.removeEventListener('levelchange',showBattery);battery.removeEventListener('chargingchange',showBattery);}battery=null;}
function setGoalDisabled(disabled){goal.querySelectorAll('[data-ze-goal]').forEach(b=>{b.disabled=disabled;});}
function finish(clear=true){monitoring=false;baseline=null;start.hidden=false;stop.hidden=true;setGoalDisabled(false);if(clear)result.textContent='';}
async function connect(){
 const seq=++generation;detach();level.textContent='—';meter.hidden=true;state.textContent='Lettura della batteria…';start.disabled=true;
 try{
  if(typeof navigator.getBattery!=='function')throw Error('unavailable');
  const b=await navigator.getBattery();if(seq!==generation||!dialog.open)return;
  battery=b;b.addEventListener('levelchange',showBattery);b.addEventListener('chargingchange',showBattery);start.disabled=false;showBattery();
 }catch{if(seq===generation&&dialog.open)state.textContent='Lettura batteria non disponibile su questo dispositivo. Puoi usare la guida e controllare la percentuale nelle impostazioni.';}
}
function setRole(next){
 role=next;finish();dialog.querySelectorAll('[data-ze-role]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zeRole===role)));goal.hidden=role==='give';
 q('.ze-guide').textContent=role==='give'?'Apri le impostazioni batteria e attiva la ricarica wireless inversa, se disponibile. Appoggia i telefoni schiena contro schiena. Evita di condividere energia sotto il 20%.':'Il telefono ricevente deve supportare la ricarica wireless Qi. Sul telefono donatore attiva la ricarica inversa, poi allinea il retro dei due telefoni. La ricezione Qi di solito non richiede un interruttore.';
 showBattery();
}
function openAuthorized(next='receive'){
 if(dialog.open)return;
 q('.ze-settings-status').textContent='';
 setRole(next);dialog.showModal();q(".ze-close").focus({preventScroll:true});dialog.scrollTop=0;void connect();
}
q('.ze-close').onclick=()=>dialog.close();
goal.querySelectorAll('[data-ze-goal]').forEach(b=>b.onclick=()=>{if(monitoring)return;const value=Number(b.dataset.zeGoal);if(![5,10,15,20].includes(value))return;goalValue=value;goal.querySelectorAll('[data-ze-goal]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));});
dialog.addEventListener('close',()=>{++generation;detach();finish();q('.ze-settings-status').textContent='';});
dialog.querySelectorAll('[data-ze-role]').forEach(b=>b.onclick=()=>setRole(b.dataset.zeRole));
start.onclick=async()=>{if(!battery||accessPending)return;accessPending=true;try{if(!await verifyAccess()||!dialog.open||current?.me?.id!==accessOwner||!battery)return;}finally{accessPending=false;}const p=Math.round(battery.level*100);if(role==='give'&&p<=20){result.textContent='Batteria troppo bassa: non avviare la condivisione.';return;}if(role==='receive'&&p>=100){result.textContent='La batteria risulta già carica.';return;}baseline=p;monitoring=true;start.hidden=true;stop.hidden=false;setGoalDisabled(true);showBattery();};
stop.onclick=()=>{finish(false);result.textContent='Monitoraggio terminato. Se la ricarica inversa è attiva, spegnila manualmente.';};
let accessPending=false,accessOwner=null;
function entitled(){return current?.me?.features?.energyShare===true;}
function refreshAccess(){
 const me=current?.me,allowed=entitled(),known=typeof me?.features?.energyShare==='boolean';
 const label=card.querySelector('.ze-label small');
 const copy=allowed?'Energy Share · Condividi energia da vicino':known?'Inclusa nell’abbonamento unico · 2,99 €/mese':'Energy Share · Condividi energia da vicino';
 if(label.textContent!==copy)label.textContent=copy;
 if(card.dataset.zeLocked!==String(known&&!allowed))card.dataset.zeLocked=String(known&&!allowed);
 if(dialog.open&&(!allowed||me?.id!==accessOwner)){++generation;detach();finish();dialog.close();}
}
async function verifyAccess(){
 const owner=current?.me?.id;if(!owner)return false;
 try{const response=await api('/api/energy-share/access',{cache:'no-store'});return response.allowed===true&&current?.me?.id===owner;}
 catch(e){if(e.status===402&&current?.me?.id===owner){toast('Ricarica Wireless è inclusa nell’abbonamento unico da 2,99 €/mese.');showView('settings');openProfileSettings('premium');}else toast(e.message||'Verifica accesso non riuscita.',true);return false;}
}
card.querySelector('button').onclick=async e=>{e.stopPropagation();if(accessPending||dialog.open)return;accessPending=true;const owner=current?.me?.id;try{if(await verifyAccess()&&owner===current?.me?.id){accessOwner=owner;openAuthorized();}}finally{accessPending=false;}};
window.addEventListener('zyro:presence-state',refreshAccess);
refreshAccess();
q('.ze-settings').onclick=async()=>{
 const button=q('.ze-settings'),status=q('.ze-settings-status');
 if(accessPending)return;accessPending=true;try{if(!await verifyAccess()||!dialog.open||current?.me?.id!==accessOwner)return;}finally{accessPending=false;}
 const manual='Apri Impostazioni → Batteria e cerca Ricarica wireless inversa, Condivisione batteria o Wireless PowerShare. Se la voce manca, verifica la compatibilità del modello.';
 if(typeof zyroNativeRequest!=='function'||typeof window.ZyroNative?.postMessage!=='function'){status.textContent=manual;return;}
 button.disabled=true;
 try{
  const response=await zyroNativeRequest('energy-battery-settings');
  status.textContent=response.result==='battery-settings'?'Nelle impostazioni batteria cerca la ricarica wireless inversa. Se non è presente, verifica la compatibilità del modello.':'Cerca Batteria nelle impostazioni del telefono. '+manual;
 }catch{status.textContent='Il collegamento diretto richiede una versione Android di Zyro compatibile. '+manual;}
 finally{button.disabled=false;}
};
window.ZyroEnergyShare={cardHtml(){return '';}}; // Compatibility with older cached chat renderer.
document.addEventListener('visibilitychange',()=>{if(!dialog.open)return;if(document.hidden){++generation;detach();}else void (async()=>{if(await verifyAccess()&&dialog.open&&current?.me?.id===accessOwner)void connect();else if(dialog.open)dialog.close();})();});

// Match the visible navigation cards themselves, not version-specific CSS markers.
let layoutFrame=0,modeMenu=null,lastOrderedChildren=null;
const keys=new Map([['accompagnami','journey'],['i miei luoghi','places'],['batteria degli amici','friends'],['check-in','checkin'],['check in','checkin'],['pick pocket','pick'],['sos e destinatari','sos'],['sos rapido','rapid'],['sos shake','shake'],['sos back tap','backtap']]);
const norm=t=>String(t||'').replace(/[\s\u200b\u200c\u200d\ufeff]+/g,' ').trim().toLowerCase();
function visible(n){return n.getClientRects().length>0&&getComputedStyle(n).visibility!=='hidden';}
function findMenu(preferred){
 // The SOS decorator already identifies the actual installed menu. Reuse
 // its parent and card accent markers instead of trying to infer its layout.
 if(preferred&&modes.contains(preferred)){
  const g=new Map();
  const colors={blue:'pick',violet:'journey',mint:'checkin',green:'friends',amber:'places'};
  const sosKeys=['sos','rapid','shake','backtap'];
  for(const n of preferred.children){
   if(n===card||n.id==='zyroWeather')continue;
   const kind=n.dataset?.zyroSosKind,accent=n.dataset?.zyroModeNeon;
   let key=kind!==undefined?sosKeys[Number(kind)]:colors[accent];
   if(!key){
    const walk=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let leaf;
    while((leaf=walk.nextNode())){key=keys.get(norm(leaf.nodeValue));if(key)break;}
   }
   if(key&&!g.has(key))g.set(key,n);
  }
  if(g.has('journey')&&g.has('places')&&g.has('friends'))return {parent:preferred,g};
 }
 const groups=new Map(),walk=document.createTreeWalker(modes,NodeFilter.SHOW_TEXT);let leaf;
 while((leaf=walk.nextNode())){
  const k=keys.get(norm(leaf.nodeValue));if(!k||!leaf.parentElement)continue;
  for(let n=leaf.parentElement;n&&n!==modes;n=n.parentElement){
   const p=n.parentElement;if(!p||!modes.contains(p))break;
   if(!visible(n)||n.querySelector('input,textarea,select,form')||norm(n.textContent).length>300)continue;
   // Nested decorative controls must not exclude an otherwise valid card. Reject only containers with multiple mode titles below.
   let g=groups.get(p);if(!g)groups.set(p,g=new Map());
   if(!g.has(k))g.set(k,n);
  }
 }
 let best=null,score=-1;
 for(const [parent,g] of groups){
  if(!g.has('journey')||!g.has('places')||!g.has('friends'))continue;
  if(new Set(g.values()).size!==g.size)continue;
  if(g.size>score){best={parent,g};score=g.size;}
 }
 return best;
}
function reorderModes(preferred){
 layoutFrame=0;
 if(modes.hidden||modes.classList.contains('hidden')||modes.hasAttribute('data-zw-detail')||modes.classList.contains('zp-open'))return;
 if(modeMenu&&modes.contains(modeMenu)&&lastOrderedChildren&&modeMenu.children.length===lastOrderedChildren.length&&lastOrderedChildren.every((n,i)=>modeMenu.children[i]===n)&&!modes.hasAttribute('data-zw-other-mode')&&!card.hidden)return;
 const found=findMenu(preferred?.nodeType===1?preferred:modeMenu||window.ZyroModesMenuParent);if(!found){
  // Older builds may put the weather entry outside the generated card list.
  // Keep the new feature accessible there until the real list is mounted.
  const w=document.getElementById('zyroWeather')||weather;
  if(w?.isConnected&&visible(w)&&!modes.hasAttribute('data-zw-other-mode')&&w.nextElementSibling!==card)w.after(card);
  return;
 }
 const {parent:menu,g}=found;modeMenu=menu;
 // A visible list is stronger evidence than stale native back-button markers.
 modes.removeAttribute('data-zw-other-mode');
 const w=document.getElementById('zyroWeather')||weather;
 const journey=g.get('journey'),places=g.get('places'),friends=g.get('friends');
 const all=[...menu.children].filter(n=>[...g.values()].includes(n));
 const first=all[0];if(!first)return;
 if(w&&w!==first.previousElementSibling)menu.insertBefore(w,first);
 if(journey.nextElementSibling!==places)journey.after(places);
 const last=[...menu.children].filter(n=>n!==friends&&[...g.values()].includes(n)).at(-1)||places;
 if(last.nextElementSibling!==card)last.after(card);
 if(card.nextElementSibling!==friends)card.after(friends);
 // Some Android layouts use explicit flex/grid order. Synchronize visual and DOM order.
 const ordered=[...menu.children];
 for(let k=0;k<ordered.length;k++){const n=ordered[k];if(n.style.getPropertyValue('order')!==String(k)||n.style.getPropertyPriority('order')!=='important')n.style.setProperty('order',String(k),'important');}
 card.hidden=false;card.removeAttribute('aria-hidden');card.classList.remove('hidden');
 modes.dataset.zyroEnergyMenu='ready';
 lastOrderedChildren=Array.from(menu.children);
}
function scheduleModeOrder(){if(!layoutFrame&&!modes.classList.contains('hidden'))layoutFrame=requestAnimationFrame(reorderModes);}
new MutationObserver(records=>{
 if(records.some(r=>r.target===modes||r.target===modeMenu||r.type==='childList'&&(!modeMenu||!modes.contains(modeMenu))&&[...r.addedNodes].some(n=>n.nodeType===1)))scheduleModeOrder();
}).observe(modes,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','data-zw-detail','data-zw-other-mode']});
modes.addEventListener('zyro:weather-closed',()=>{lastOrderedChildren=null;scheduleModeOrder();});
// Structural mutations and mode visibility already schedule layout. Never rescan on ordinary taps.
window.addEventListener('zyro:presence-state',()=>{if(!modeMenu||!modes.contains(modeMenu))scheduleModeOrder();});
window.ZyroEnergyShare.mountMenu=reorderModes;
scheduleModeOrder();
})();
}if(document.readyState==='complete')initZyroEnergyFallback();else document.addEventListener('DOMContentLoaded',initZyroEnergyFallback,{once:true});})();
