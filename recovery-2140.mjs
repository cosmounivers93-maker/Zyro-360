// Opt-in recovery. Separate from SOS and Pick Pocket. No background GPS activation.
// Staff entitlement is scoped to recovery; it never grants permissions to another user's device.
export const recoveryEntitled=(u,isAdmin,premiumActive)=>!!u&&!u.bannedAt&&(isAdmin(u)||premiumActive(u));
export function installRecovery2140(app,d){
 const {db,requireAuth,limit,now,hash,token,sessionKey,verifyPassword,fcmEntriesFor,familyActive,sharedCircle,privateContactBlocked,mayViewSharedGps,save,push,enabled}=d;
 const fixes=new Map(), batteries=new Map();
 const previewOwner=typeof d.previewOwner==='function'?d.previewOwner:()=>false;
 const enabledFor=u=>enabled()||previewOwner(u);
 const fresh=p=>p&&Number.isFinite(p.updatedAt)&&p.updatedAt<=now()&&now()-p.updatedAt<=86400000;
 const pilotOwner=typeof d.pilotOwner==='function'?d.pilotOwner:()=>false;
 const safe=(u)=>!!u&&!u.bannedAt&&familyActive(u);
 const related=(u,v)=>!!u&&!!v&&!u.bannedAt&&!v.bannedAt&&u.id!==v.id&&sharedCircle(u.id,v.id)&&!privateContactBlocked(u,v);
 const peer=(u,v)=>enabled()&&safe(u)&&safe(v)&&related(u,v);
 const record=u=>u?.recovery2140;
 const resolveUser=id=>typeof id==='string'&&id.length>0&&id.length<=120?(typeof d.resolveUser==='function'?d.resolveUser(id):(Object.hasOwn(db.users,id)?db.users[id]:null)):null;
 const grants=u=>(record(u)?.grants||[]).filter(g=>Number.isFinite(g.acceptedAt)&&g.acceptedAt>0);
 const invitations=u=>(record(u)?.invitations||[]).filter(i=>i.expires>now()&&i.status==='pending');
 const notify=async(id,text)=>{try{const r=typeof d.notify==='function'?await d.notify(id,text):null;return {attempted:Number(r?.attempted)||0,accepted:Number(r?.accepted)||0};}catch{return {attempted:0,accepted:0};}};
 const device=u=>{const r=record(u);return r?.session&&r?.tokenHash&&safe(u)&&pilotOwner(u)&&enabledFor(u)?fcmEntriesFor(u.id).find(e=>e.session===r.session&&hash(e.token)===r.tokenHash):null;};
 const gate=(req,res,next)=>enabledFor(req.user)?next():res.status(503).json({error:'Zyro Find temporaneamente non disponibile.'});
 const publicGate=(req,res,next)=>enabled()?next():res.status(503).json({error:'Zyro Find temporaneamente non disponibile.'});
 const password=(req,res)=>{const p=req.body?.password;let verified=false;try{verified=typeof p==='string'&&p.length>=1&&p.length<=256&&verifyPassword(p,req.user);}catch{}if(!verified){res.status(403).json({error:'Conferma la password del tuo account.'});return false;}return true;};
 const can=(owner,actor,action)=>!!device(owner)&&safe(actor)&&['ring','lock'].includes(action)&&(owner.id===actor.id?record(owner)[action]===true:peer(owner,actor)&&record(owner)[action]===true&&grants(owner).some(g=>g.id===actor.id&&g[action]===true));
 const publicFix=(u,viewer)=>{if(!device(u)||!u.sharing||!(viewer.id===u.id||(peer(u,viewer)&&grants(u).some(g=>g.id===viewer.id&&g.location)&&mayViewSharedGps(u,viewer.id))))return null;const r=record(u);const live=fixes.get(u.id);const stored=viewer.id===u.id&&r.keepLastFix===true?r.lastFix:null;const p=fresh(live)&&live.session===r.session?live:stored;return fresh(p)&&p.session===r.session?{lat:p.lat,lon:p.lon,accuracy:p.accuracy,updatedAt:p.updatedAt}:null;};
 const publicBattery=(u,viewer)=>{
  const p=batteries.get(u.id);
  if(!device(u)||!u.batterySharing?.enabled||!fresh(p)||p.session!==record(u).session)return null;
  if(u.id!==viewer.id&&(!peer(u,viewer)||!grants(u).some(g=>g.id===viewer.id&&g.location)||!d.readContactBattery?.(u,viewer.id)))return null;
  return {level:p.level,charging:p.charging,updatedAt:p.updatedAt};
 };
 const target=(u,viewer)=>({id:u.id,name:u.name,own:u.id===viewer.id,ring:can(u,viewer,'ring'),lock:can(u,viewer,'lock'),position:publicFix(u,viewer),battery:publicBattery(u,viewer)});
 const audit=(r,cmd,status)=>{const list=r.audit??=[];const item=list.find(x=>x.id===cmd.id);if(item)item.status=status;else list.unshift({id:cmd.id,action:cmd.action,by:cmd.by,at:cmd.at,status});if(list.length>30)list.length=30;};
 app.get('/api/recovery2140/state',requireAuth,(req,res)=>{
  res.set('Cache-Control','no-store');const u=req.user,r=record(u),sid=sessionKey(req);
  if(!enabledFor(u)){if(typeof d.previewOwner!=='function')return res.status(503).json({error:'Recupero Zyro non ancora disponibile.'});return res.json({ok:true,available:false,publicEnabled:false,registered:!!r?.session,active:false,local:false,requests:[],inviteable:[],targets:[],receivedGrants:[],settings:r?{grants:[],audit:[]}:null});}
  const local=safe(u)&&pilotOwner(u)&&fcmEntriesFor(u.id).filter(e=>e.session===sid).length===1;
  const targets=[];if(device(u)&&r.session!==sid)targets.push(target(u,u));
  for(const other of Object.values(db.users))if(peer(other,u)&&device(other)&&grants(other).some(g=>g.id===u.id))targets.push(target(other,u));
  const requests=[];if(enabled())for(const other of Object.values(db.users))if(record(other))for(const i of invitations(other))if((other.id===u.id||i.helper===u.id)&&related(other,db.users[i.helper]))requests.push({id:i.id,ownerId:other.id,helperId:i.helper,from:i.from,to:i.to,name:db.users[i.from]?.name||'Contatto',peerName:db.users[other.id===u.id?i.helper:other.id]?.name||'Contatto',location:i.location,ring:i.ring,lock:i.lock,expires:i.expires,incoming:i.to===u.id,canAccept:peer(other,db.users[i.helper]),deviceReady:!!device(other)});
  const inviteable=(enabled()?Object.values(db.users):[]).filter(h=>related(u,h)).map(h=>({id:h.id,name:h.name||'Contatto',entitled:safe(h)}));
  const receivedGrants=(enabled()?Object.values(db.users):[]).filter(other=>related(other,u)&&grants(other).some(g=>g.id===u.id)).map(other=>({id:other.id,name:other.name,available:!!device(other)&&peer(other,u)}));
  res.json({ok:true,available:true,publicEnabled:enabled(),preview:!enabled(),inviteable,receivedGrants,entitled:safe(u)&&pilotOwner(u),requests,requestable:Object.values(db.users).filter(other=>peer(other,u)&&device(other)&&!grants(other).some(g=>g.id===u.id)).map(other=>({id:other.id,name:other.name,ring:record(other).ring===true,lock:record(other).lock===true})),pilot:pilotOwner(u),local,registered:!!r?.session,active:!!device(u),onThisPhone:!!r?.session&&r.session===sid,settings:r?{ring:r.ring,lock:r.lock,message:r.message,keepLastFix:r.keepLastFix===true,grants:grants(u).filter(g=>related(u,db.users[g.id])),audit:r.audit||[]}:null,targets});
 });
 app.post('/api/recovery2140/config',requireAuth,limit,(req,res)=>{
  const u=req.user,b=req.body||{};
  if(b.enabled===false){const r=record(u),pending=invitations(u);if(pending.length)u.recovery2140={grants:[],invitations:pending,lastInviteAt:r?.lastInviteAt||0};else delete u.recovery2140;fixes.delete(u.id);batteries.delete(u.id);save();return res.json({ok:true});}
  if(!enabledFor(u))return res.status(503).json({error:'Zyro Find non ancora disponibile.'});
  if(!safe(u)||!pilotOwner(u)||b.enabled!==true||b.consent!==true||!password(req,res))return res.headersSent?undefined:res.status(403).json({error:'Consenso e abbonamento necessari.'});
  const sid=sessionKey(req),entries=fcmEntriesFor(u.id).filter(e=>e.session===sid);
  if(entries.length!==1)return res.status(409).json({error:'Configura il recupero sul telefono Android registrato.'});
  if(typeof b.ring!=='boolean'||typeof b.lock!=='boolean'||typeof b.message!=='string'||b.message.length>160||!Array.isArray(b.grants)||b.grants.length>30)return res.status(400).json({error:'Configurazione non valida.'});
  if(b.grants.length)return res.status(400).json({error:'Invia una richiesta di consenso separata a ogni contatto.'});
  const old=record(u),same=old?.session===sid&&old.tokenHash===hash(entries[0].token);
  if(device(u)&&old.session!==sid)return res.status(409).json({error:'Disabilita prima il dispositivo già registrato.'});
  u.recovery2140={session:sid,tokenHash:hash(entries[0].token),ring:b.ring,lock:b.lock,message:b.message.trim(),keepLastFix:b.keepLastFix===true,grants:same||!old?.session?grants(u).filter(g=>peer(u,db.users[g.id])).map(g=>({...g,ring:g.ring&&b.ring,lock:g.lock&&b.lock})).filter(g=>g.location||g.ring||g.lock):[],invitations:invitations(u),lastInviteAt:old?.lastInviteAt||0,audit:old?.audit||[],lastAt:old?.lastAt||0};
  fixes.delete(u.id);batteries.delete(u.id);save();res.json({ok:true});
 });
 // Mutual consent: either participant may request; the other must accept.
 app.post('/api/recovery2140/invite',requireAuth,publicGate,limit,async(req,res)=>{
  const a=req.user,b=req.body||{},u=resolveUser(b.ownerId),h=resolveUser(b.helperId);
  if(!related(u,h)||![u.id,h.id].includes(a.id))return res.status(403).json({error:'Il contatto non è più autorizzabile nella tua cerchia.'});
  if(!safe(a))return res.status(403).json({error:'Per usare il recupero serve l’abbonamento unico Zyro 360.'});
  if(!['location','ring','lock'].every(k=>typeof b[k]==='boolean')||!(b.location||b.ring||b.lock)||(device(u)&&((b.ring&&!record(u).ring)||(b.lock&&!record(u).lock))))return res.status(400).json({error:'Permessi cambiati. Riapri la modalità e riprova.'});
  // Sending an invitation is not permission to control a phone. Session authentication is sufficient.
  const to=a.id===u.id?h.id:u.id;
  const r=record(u)||{grants:[],invitations:[]};
  const pending=invitations(u);
  if(grants(u).some(g=>g.id===h.id))return res.status(409).json({error:'Consenso già accettato. Revocalo prima di modificare i permessi.'});
  const existing=pending.find(i=>i.helper===h.id);
  if(existing){
   if(existing.from!==a.id)return res.status(409).json({error:'Hai già ricevuto una richiesta da questo contatto.'});
   if(existing.location!==b.location||existing.ring!==b.ring||existing.lock!==b.lock)return res.status(409).json({error:'Richiesta in attesa con permessi diversi. Annullala prima di cambiarli.'});
   if(typeof d.createChatInvite!=='function')return res.status(409).json({error:'Richiesta già in attesa. Usa Reinvia notifica.'});
   if(now()-(existing.notifiedAt||existing.expires-86400000)<60000)return res.json({ok:true,alreadyPending:true,delivery:{attempted:0,accepted:0}});
   const event=d.createChatInvite(u,existing);
   if(!event)return res.status(403).json({error:'Chat privata non disponibile per questo contatto.'});
   existing.notifiedAt=now();save();
   const delivery=await d.publishChatInvite(event);
   return res.json({ok:true,delivery,alreadyPending:true});
  }
  if(pending.length>=30||now()-(r.lastInviteAt||0)<10000)return res.status(429).json({error:'Attendi prima di inviare un’altra richiesta.'});
  const i={id:token(16),helper:h.id,from:a.id,to,location:b.location,ring:b.ring,lock:b.lock,expires:now()+86400000,status:'pending'};
  const event=typeof d.createChatInvite==='function'?d.createChatInvite(u,i):null;
  if(typeof d.createChatInvite==='function'&&!event)return res.status(403).json({error:'Chat privata non disponibile per questo contatto.'});
  u.recovery2140=r;r.invitations=[...pending,i];r.lastInviteAt=now();save();
  const delivery=event?await d.publishChatInvite(event):await notify(to,String(a.name||'Un contatto').slice(0,60)+' ti chiede il consenso per il recupero dispositivo. Apri Zyro 360 per accettare o rifiutare.');
  res.json({ok:true,delivery});
 });
 app.post('/api/recovery2140/remind',requireAuth,publicGate,limit,async(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u),i=invitations(u).find(x=>x.id===b.id);
  if(!i||i.from!==a.id||!safe(a)||!related(u,db.users[i.helper]))return res.status(403).json({error:'Richiesta non disponibile.'});
  if(now()-(i.notifiedAt||i.expires-86400000)<60000)return res.status(429).json({error:'Attendi un minuto prima di reinviare la notifica.'});
  const event=typeof d.createChatInvite==='function'?d.createChatInvite(u,i):null;
  if(typeof d.createChatInvite==='function'&&!event)return res.status(403).json({error:'Chat privata non disponibile per questo contatto.'});
  i.notifiedAt=now();save();
  const delivery=event?await d.publishChatInvite(event):await notify(i.to,String(a.name||'Un contatto').slice(0,60)+' attende la tua risposta per il recupero dispositivo. Apri Zyro 360 per accettare o rifiutare.');
  res.json({ok:true,delivery});
 });
 app.post('/api/recovery2140/respond',requireAuth,publicGate,limit,(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u),i=invitations(u).find(x=>x.id===b.id),h=db.users[i?.helper];
  if(!i||i.to!==a.id||!related(u,h)||!['accept','decline'].includes(b.decision))return res.status(403).json({error:'Richiesta non disponibile.'});
  if(b.decision==='accept'){
   if(!peer(u,h))return res.status(403).json({error:'Per accettare e usare il recupero serve l’abbonamento unico Zyro 360, salvo il Creator.'});
   if(b.consent!==true)return res.status(403).json({error:'Conferma il consenso esplicito.'});
   if(!password(req,res))return;
   if(device(u)&&(i.ring&&!r.ring||i.lock&&!r.lock))return res.status(409).json({error:'Permessi modificati: invia una nuova richiesta.'});
   if(grants(u).length>=30)return res.status(409).json({error:'Limite contatti raggiunto.'});
   r.grants=[...grants(u).filter(g=>g.id!==h.id),{id:h.id,inviteId:i.id,location:i.location,ring:i.ring,lock:i.lock,acceptedAt:now()}];
  }
  r.invitations=invitations(u).filter(x=>x.id!==i.id);
  d.changeChatInvite?.(u,i,b.decision==='accept'?'accepted':'declined');save();
  void notify(i.from,'Richiesta recupero dispositivo '+(b.decision==='accept'?'accettata':'rifiutata')+'.');
  res.json({ok:true});
 });
 app.post('/api/recovery2140/revoke',requireAuth,limit,(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u);
  if(!r||![u.id,b.helperId].includes(a.id))return res.status(403).json({error:'Operazione non autorizzata.'});
  const removed=invitations(u).filter(i=>i.helper===b.helperId);
  r.grants=grants(u).filter(g=>g.id!==b.helperId);r.invitations=invitations(u).filter(i=>i.helper!==b.helperId);
  for(const i of removed)d.changeChatInvite?.(u,i,'revoked');
  if(r.pending?.by===b.helperId)delete r.pending;save();res.json({ok:true});
 });
 app.post('/api/recovery2140/request',requireAuth,gate,limit,async(req,res)=>{
  const a=req.user,b=req.body||{},action=b.action;
  const u=resolveUser(b.ownerId);
  const fail=(code,error)=>res.status(403).json({code,error});
  if(!['ring','lock'].includes(action))return fail('INVALID_ACTION','Comando Zyro Find non valido.');
  if(!u||!safe(a)||!safe(u))return fail('NOT_ELIGIBLE','Verifica l’accesso a Zyro Find e l’abbonamento.');
  if(u.id!==a.id&&(!peer(u,a)||!grants(u).some(g=>g.id===a.id&&g[action]===true)))return fail('CONSENT_REQUIRED','Il proprietario non ha autorizzato questa funzione o ha revocato il consenso.');
  const r=record(u),e=device(u);
  if(!r?.session||!r?.tokenHash)return fail('NOT_REGISTERED','Il telefono da proteggere non è più registrato in Zyro Find.');
  if(u.id===a.id&&r.session===sessionKey(req))return fail('SAME_DEVICE','Usa un altro telefono, senza disconnettere quello protetto.');
  if(r[action]!==true)return fail('ACTION_DISABLED','Questa funzione è disattivata sul telefono protetto.');
  if(!e)return fail('DEVICE_SESSION','Collegamento del telefono protetto non valido. Riapri Zyro Find sul telefono protetto.');
  if(!can(u,a,action))return fail('NOT_AUTHORIZED','Il comando non è autorizzato dalle impostazioni attuali.');
  if(!password(req,res))return;
  if(r.pending&&r.pending.expires>now()||now()-(r.lastAt||0)<60000)return res.status(429).json({error:'Attendi un minuto prima di ripetere il comando.'});
  const c={id:token(16),action,by:a.id,at:now(),expires:now()+90000,consumed:false};r.pending=c;r.lastAt=now();audit(r,c,'in attesa');save();
  try{await push(e.token,c.id);}
  catch{if(record(u)===r&&r.pending===c&&!c.consumed){delete r.pending;audit(r,c,'non consegnato');save();}return res.status(503).json({error:'Invio non riuscito.'});}
  if(record(u)!==r)return res.status(409).json({error:'Autorizzazione revocata.'});
  res.json({ok:true,queued:true});
 });
 app.post('/api/recovery2140/consume',requireAuth,gate,(req,res)=>{
  const u=req.user,r=record(u),c=r?.pending;
  if(!device(u)||r.session!==sessionKey(req)||!c||c.consumed||c.id!==req.body?.id||c.expires<=now()||!can(u,db.users[c.by],c.action))return res.json({ok:false});
  c.consumed=true;audit(r,c,'ricevuto dal telefono');save();res.json({ok:true,action:c.action,message:r.message});
 });
 app.post('/api/recovery2140/ack',requireAuth,gate,(req,res)=>{
  const u=req.user,r=record(u),c=r?.pending;
  if(!device(u)||r.session!==sessionKey(req)||!c?.consumed||c.id!==req.body?.id||c.expires<=now()||!['eseguito','non eseguito'].includes(req.body?.status))return res.json({ok:false});
  audit(r,c,req.body.status);delete r.pending;save();res.json({ok:true});
 });
 return {
  chatInviteView(inv,viewer){
   if(!inv||![inv.from,inv.to].includes(viewer))return undefined;
   const u=db.users[inv.ownerId],h=db.users[inv.helperId];
   const i=invitations(u).find(x=>x.id===inv.id&&x.helper===inv.helperId&&x.from===inv.from&&x.to===inv.to);
   const g=grants(u).find(x=>x.id===inv.helperId&&x.inviteId===inv.id);
   let status='unavailable';
   if(enabled()&&related(u,h)){
    if(i)status='pending';
    else if(g)status='accepted';
    else if(['declined','revoked'].includes(inv.outcome))status=inv.outcome;
    else if(inv.expires<=now()&&inv.outcome!=='accepted')status='expired';
    else status='revoked';
   }
   const source=i||g||inv;
   return {id:inv.id,ownerId:inv.ownerId,helperId:inv.helperId,from:inv.from,to:inv.to,status,expires:inv.expires,location:source.location===true,ring:source.ring===true,lock:source.lock===true,deviceReady:!!device(u),canAccept:status==='pending'&&viewer===inv.to&&peer(u,h)};
  },
  capture(req,p){
   const u=req.user,r=record(u);
   if(!enabledFor(u)||!u.sharing||!device(u)||r.session!==sessionKey(req)||!fresh(p))return;
   const fix={lat:p.lat,lon:p.lon,accuracy:p.accuracy,updatedAt:p.updatedAt,session:r.session};
   const previous=fixes.get(u.id);if(previous&&previous.updatedAt>=fix.updatedAt)return;
   fixes.set(u.id,fix);
   if(r.keepLastFix===true&&(!r.lastFix||fix.updatedAt-r.lastFix.updatedAt>=60000)){r.lastFix=fix;save();}
  },
  captureBattery(req,p){
   const u=req.user,r=record(u);
   if(enabledFor(u)&&u.batterySharing?.enabled&&device(u)&&r.session===sessionKey(req)&&fresh(p))batteries.set(u.id,{level:p.level,charging:p.charging,updatedAt:p.updatedAt,session:r.session});
  },
  clearBattery(id){batteries.delete(id);},
  clear(id){fixes.delete(id);batteries.delete(id);const r=record(db.users[id]);if(r)delete r.lastFix;},
  sweep(){let changed=false;for(const u of Object.values(db.users)){const r=record(u);if(r?.lastFix&&(!device(u)||!u.sharing||r.keepLastFix!==true||!fresh(r.lastFix))){delete r.lastFix;changed=true;}}for(const m of [fixes,batteries])for(const [id,p] of m)if(!db.users[id]||!device(db.users[id])||!fresh(p))m.delete(id);return changed;}
 };
}
