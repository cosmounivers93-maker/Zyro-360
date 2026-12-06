// Opt-in recovery. Separate from SOS and Pick Pocket. No background GPS activation.
// Staff entitlement is scoped to recovery; it never grants permissions to another user's device.
export const recoveryEntitled=(u,isAdmin,premiumActive)=>!!u&&!u.bannedAt&&(isAdmin(u)||premiumActive(u));
export function installRecovery2140(app,d){
 const {db,requireAuth,limit,now,hash,token,sessionKey,verifyPassword,fcmEntriesFor,familyActive,sharedCircle,privateContactBlocked,mayViewSharedGps,save,push,enabled}=d;
 const fixes=new Map();
 const pilotOwner=typeof d.pilotOwner==='function'?d.pilotOwner:()=>false;
 const safe=(u)=>!!u&&!u.bannedAt&&familyActive(u);
 const related=(u,v)=>!!u&&!!v&&!u.bannedAt&&!v.bannedAt&&u.id!==v.id&&sharedCircle(u.id,v.id)&&!privateContactBlocked(u,v);
 const peer=(u,v)=>safe(u)&&safe(v)&&related(u,v);
 const record=u=>u?.recovery2140;
 const grants=u=>(record(u)?.grants||[]).filter(g=>Number.isFinite(g.acceptedAt)&&g.acceptedAt>0);
 const invitations=u=>(record(u)?.invitations||[]).filter(i=>i.expires>now()&&i.status==='pending');
 const notify=async(id,text)=>{try{const r=typeof d.notify==='function'?await d.notify(id,text):null;return {attempted:Number(r?.attempted)||0,accepted:Number(r?.accepted)||0};}catch{return {attempted:0,accepted:0};}};
 const device=u=>{const r=record(u);return r&&safe(u)&&pilotOwner(u)?fcmEntriesFor(u.id).find(e=>e.session===r.session&&hash(e.token)===r.tokenHash):null;};
 const gate=(req,res,next)=>enabled()?next():res.status(503).json({error:'Recupero Zyro non ancora disponibile.'});
 const password=(req,res)=>{const p=req.body?.password;let verified=false;try{verified=typeof p==='string'&&p.length>=1&&p.length<=256&&verifyPassword(p,req.user);}catch{}if(!verified){res.status(403).json({error:'Conferma la password del tuo account.'});return false;}return true;};
 const can=(owner,actor,action)=>!!device(owner)&&safe(actor)&&['ring','lock'].includes(action)&&(owner.id===actor.id?record(owner)[action]===true:peer(owner,actor)&&grants(owner).some(g=>g.id===actor.id&&g[action]===true));
 const publicFix=(u,viewer)=>{if(!device(u)||!u.sharing||!(viewer.id===u.id||(peer(u,viewer)&&grants(u).some(g=>g.id===viewer.id&&g.location)&&mayViewSharedGps(u,viewer.id))))return null;const p=fixes.get(u.id);return p&&p.session===record(u).session&&now()-p.updatedAt<=86400000?{lat:p.lat,lon:p.lon,accuracy:p.accuracy,updatedAt:p.updatedAt}:null;};
 const target=(u,viewer)=>({id:u.id,name:u.name,own:u.id===viewer.id,ring:can(u,viewer,'ring'),lock:can(u,viewer,'lock'),position:publicFix(u,viewer)});
 const audit=(r,cmd,status)=>{const list=r.audit??=[];const item=list.find(x=>x.id===cmd.id);if(item)item.status=status;else list.unshift({id:cmd.id,action:cmd.action,by:cmd.by,at:cmd.at,status});if(list.length>30)list.length=30;};
 app.get('/api/recovery2140/state',requireAuth,gate,(req,res)=>{
  res.set('Cache-Control','no-store');const u=req.user,r=record(u),sid=sessionKey(req);
  const local=safe(u)&&pilotOwner(u)&&fcmEntriesFor(u.id).filter(e=>e.session===sid).length===1;
  const targets=[];if(device(u)&&r.session!==sid)targets.push(target(u,u));
  for(const other of Object.values(db.users))if(peer(other,u)&&device(other)&&grants(other).some(g=>g.id===u.id))targets.push(target(other,u));
  const requests=[];for(const other of Object.values(db.users))if(record(other))for(const i of invitations(other))if((other.id===u.id||i.helper===u.id)&&related(other,db.users[i.helper]))requests.push({id:i.id,ownerId:other.id,helperId:i.helper,from:i.from,to:i.to,name:db.users[i.from]?.name||'Contatto',peerName:db.users[other.id===u.id?i.helper:other.id]?.name||'Contatto',location:i.location,ring:i.ring,lock:i.lock,expires:i.expires,incoming:i.to===u.id,canAccept:!!device(other)&&peer(other,db.users[i.helper]),deviceReady:!!device(other)});
  const inviteable=Object.values(db.users).filter(h=>related(u,h)).map(h=>({id:h.id,name:h.name||'Contatto',entitled:safe(h)}));
  const receivedGrants=Object.values(db.users).filter(other=>related(other,u)&&grants(other).some(g=>g.id===u.id)).map(other=>({id:other.id,name:other.name,available:!!device(other)&&peer(other,u)}));
  res.json({ok:true,inviteable,receivedGrants,entitled:safe(u)&&pilotOwner(u),requests,requestable:Object.values(db.users).filter(other=>peer(other,u)&&device(other)&&!grants(other).some(g=>g.id===u.id)).map(other=>({id:other.id,name:other.name,ring:record(other).ring===true,lock:record(other).lock===true})),pilot:pilotOwner(u),local,active:!!device(u),onThisPhone:!!r&&r.session===sid,settings:r?{ring:r.ring,lock:r.lock,message:r.message,grants:grants(u).filter(g=>related(u,db.users[g.id])),audit:r.audit||[]}:null,targets});
 });
 app.post('/api/recovery2140/config',requireAuth,limit,(req,res)=>{
  const u=req.user,b=req.body||{};
  if(b.enabled===false){delete u.recovery2140;fixes.delete(u.id);save();return res.json({ok:true});}
  if(!enabled())return res.status(503).json({error:'Recupero Zyro non ancora disponibile.'});
  if(!safe(u)||!pilotOwner(u)||b.enabled!==true||b.consent!==true||!password(req,res))return res.headersSent?undefined:res.status(403).json({error:'Consenso e abbonamento necessari.'});
  const sid=sessionKey(req),entries=fcmEntriesFor(u.id).filter(e=>e.session===sid);
  if(entries.length!==1)return res.status(409).json({error:'Configura il recupero sul telefono Android registrato.'});
  if(typeof b.ring!=='boolean'||typeof b.lock!=='boolean'||typeof b.message!=='string'||b.message.length>160||!Array.isArray(b.grants)||b.grants.length>30)return res.status(400).json({error:'Configurazione non valida.'});
  if(b.grants.length)return res.status(400).json({error:'Invia una richiesta di consenso separata a ogni contatto.'});
  const old=record(u),same=old?.session===sid&&old.tokenHash===hash(entries[0].token);
  if(device(u)&&old.session!==sid)return res.status(409).json({error:'Disabilita prima il dispositivo già registrato.'});
  u.recovery2140={session:sid,tokenHash:hash(entries[0].token),ring:b.ring,lock:b.lock,message:b.message.trim(),grants:same?grants(u).filter(g=>peer(u,db.users[g.id])).map(g=>({...g,ring:g.ring&&b.ring,lock:g.lock&&b.lock})).filter(g=>g.location||g.ring||g.lock):[],invitations:[],audit:old?.audit||[],lastAt:old?.lastAt||0};
  fixes.delete(u.id);save();res.json({ok:true});
 });
 // Mutual consent: either participant may request; the other must accept.
 app.post('/api/recovery2140/invite',requireAuth,gate,limit,async(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],h=db.users[b.helperId],r=record(u);
  if(!device(u))return res.status(409).json({error:'Il telefono da proteggere non è più registrato. Disabilita e riattiva il recupero sul telefono interessato.'});
  if(!related(u,h)||![u.id,h.id].includes(a.id))return res.status(403).json({error:'Il contatto non è più autorizzabile nella tua cerchia.'});
  if(!safe(a))return res.status(403).json({error:'Per usare il recupero serve l’abbonamento unico Zyro 360.'});
  if(!['location','ring','lock'].every(k=>typeof b[k]==='boolean')||!(b.location||b.ring||b.lock)||(b.ring&&!r.ring)||(b.lock&&!r.lock))return res.status(400).json({error:'Permessi cambiati. Riapri la modalità e riprova.'});
  if(a.id===u.id&&r.session!==sessionKey(req))return res.status(403).json({error:'Invia la richiesta dal telefono registrato.'});
  if(!password(req,res))return;
  const to=a.id===u.id?h.id:u.id;
  const pending=invitations(u);
  if(pending.some(i=>i.helper===h.id)||grants(u).some(g=>g.id===h.id))return res.status(409).json({error:'Richiesta o autorizzazione già presente. Revocala prima di inviarne una nuova.'});
  if(pending.length>=30||now()-(r.lastInviteAt||0)<10000)return res.status(429).json({error:'Attendi prima di inviare un’altra richiesta.'});
  const i={id:token(16),helper:h.id,from:a.id,to,location:b.location,ring:b.ring,lock:b.lock,expires:now()+86400000,status:'pending'};
  r.invitations=[...pending,i];r.lastInviteAt=now();save();
  const delivery=await notify(to,String(a.name||'Un contatto').slice(0,60)+' ti chiede il consenso per il recupero dispositivo. Apri Zyro 360 per accettare o rifiutare.');
  res.json({ok:true,delivery});
 });
 app.post('/api/recovery2140/remind',requireAuth,gate,limit,async(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u),i=invitations(u).find(x=>x.id===b.id);
  if(!i||i.from!==a.id||!safe(a)||!device(u)||!related(u,db.users[i.helper]))return res.status(403).json({error:'Richiesta non disponibile.'});
  if(now()-(i.notifiedAt||i.expires-86400000)<60000)return res.status(429).json({error:'Attendi un minuto prima di reinviare la notifica.'});
  i.notifiedAt=now();save();
  const delivery=await notify(i.to,String(a.name||'Un contatto').slice(0,60)+' attende la tua risposta per il recupero dispositivo. Apri Zyro 360 per accettare o rifiutare.');
  res.json({ok:true,delivery});
 });
 app.post('/api/recovery2140/respond',requireAuth,gate,limit,(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u),i=invitations(u).find(x=>x.id===b.id),h=db.users[i?.helper];
  if(!i||i.to!==a.id||!related(u,h)||!['accept','decline'].includes(b.decision))return res.status(403).json({error:'Richiesta non disponibile.'});
  if(b.decision==='accept'){
   if(!device(u))return res.status(409).json({error:'Il proprietario deve riattivare il dispositivo prima di accettare.'});
   if(!peer(u,h))return res.status(403).json({error:'Per accettare e usare il recupero serve l’abbonamento unico Zyro 360, salvo Creator e Admin.'});
   if(b.consent!==true||a.id===u.id&&r.session!==sessionKey(req))return res.status(403).json({error:'Conferma dal telefono registrato.'});
   if(!password(req,res))return;
   if(i.ring&&!r.ring||i.lock&&!r.lock)return res.status(409).json({error:'Permessi modificati: invia una nuova richiesta.'});
   if(grants(u).length>=30)return res.status(409).json({error:'Limite contatti raggiunto.'});
   r.grants=[...grants(u).filter(g=>g.id!==h.id),{id:h.id,location:i.location,ring:i.ring,lock:i.lock,acceptedAt:now()}];
  }
  r.invitations=invitations(u).filter(x=>x.id!==i.id);save();
  void notify(i.from,'Richiesta recupero dispositivo '+(b.decision==='accept'?'accettata':'rifiutata')+'.');
  res.json({ok:true});
 });
 app.post('/api/recovery2140/revoke',requireAuth,limit,(req,res)=>{
  const a=req.user,b=req.body||{},u=db.users[b.ownerId],r=record(u);
  if(!r||![u.id,b.helperId].includes(a.id))return res.status(403).json({error:'Operazione non autorizzata.'});
  r.grants=grants(u).filter(g=>g.id!==b.helperId);r.invitations=invitations(u).filter(i=>i.helper!==b.helperId);
  if(r.pending?.by===b.helperId)delete r.pending;save();res.json({ok:true});
 });
 app.post('/api/recovery2140/request',requireAuth,gate,limit,async(req,res)=>{
  const u=db.users[req.body?.ownerId],a=req.user,action=req.body?.action,r=record(u),e=device(u);
  if(!u||!e||!can(u,a,action)||(u.id===a.id&&r.session===sessionKey(req)))return res.status(403).json({error:'Comando non autorizzato.'});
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
 return {capture(req,p){const u=req.user,r=record(u);if(enabled()&&u.sharing&&device(u)&&r.session===sessionKey(req))fixes.set(u.id,{...p,session:r.session});},clear(id){fixes.delete(id);}};
}
