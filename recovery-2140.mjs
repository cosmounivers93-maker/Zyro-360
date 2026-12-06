// Opt-in recovery. Separate from SOS and Pick Pocket. No background GPS activation.
export function installRecovery2140(app,d){
 const {db,requireAuth,limit,now,hash,token,sessionKey,verifyPassword,fcmEntriesFor,familyActive,sharedCircle,privateContactBlocked,mayViewSharedGps,save,push,enabled}=d;
 const fixes=new Map();
 const pilotOwner=typeof d.pilotOwner==='function'?d.pilotOwner:()=>false;
 const safe=(u)=>!!u&&!u.bannedAt&&familyActive(u);
 const peer=(u,v)=>safe(u)&&safe(v)&&u.id!==v.id&&sharedCircle(u.id,v.id)&&!privateContactBlocked(u,v);
 const record=u=>u?.recovery2140;
 const device=u=>{const r=record(u);return r&&safe(u)&&pilotOwner(u)?fcmEntriesFor(u.id).find(e=>e.session===r.session&&hash(e.token)===r.tokenHash):null;};
 const gate=(req,res,next)=>enabled()?next():res.status(503).json({error:'Recupero Zyro non ancora disponibile.'});
 const password=(req,res)=>{const p=req.body?.password;let verified=false;try{verified=typeof p==='string'&&p.length>=1&&p.length<=256&&verifyPassword(p,req.user);}catch{}if(!verified){res.status(403).json({error:'Conferma la password del tuo account.'});return false;}return true;};
 const can=(owner,actor,action)=>!!device(owner)&&safe(actor)&&['ring','lock'].includes(action)&&(owner.id===actor.id?record(owner)[action]===true:peer(owner,actor)&&record(owner).grants?.some(g=>g.id===actor.id&&g[action]===true));
 const publicFix=(u,viewer)=>{if(!device(u)||!u.sharing||!(viewer.id===u.id||(peer(u,viewer)&&record(u).grants?.some(g=>g.id===viewer.id&&g.location)&&mayViewSharedGps(u,viewer.id))))return null;const p=fixes.get(u.id);return p&&p.session===record(u).session&&now()-p.updatedAt<=86400000?{lat:p.lat,lon:p.lon,accuracy:p.accuracy,updatedAt:p.updatedAt}:null;};
 const target=(u,viewer)=>({id:u.id,name:u.name,own:u.id===viewer.id,ring:can(u,viewer,'ring'),lock:can(u,viewer,'lock'),position:publicFix(u,viewer)});
 const audit=(r,cmd,status)=>{const list=r.audit??=[];const item=list.find(x=>x.id===cmd.id);if(item)item.status=status;else list.unshift({id:cmd.id,action:cmd.action,by:cmd.by,at:cmd.at,status});if(list.length>30)list.length=30;};
 app.get('/api/recovery2140/state',requireAuth,gate,(req,res)=>{
  res.set('Cache-Control','no-store');const u=req.user,r=record(u),sid=sessionKey(req);
  const local=pilotOwner(u)&&fcmEntriesFor(u.id).filter(e=>e.session===sid).length===1;
  const targets=[];if(device(u)&&r.session!==sid)targets.push(target(u,u));
  for(const other of Object.values(db.users))if(peer(other,u)&&device(other)&&record(other).grants?.some(g=>g.id===u.id))targets.push(target(other,u));
  res.json({ok:true,pilot:pilotOwner(u),local,active:!!device(u),onThisPhone:!!r&&r.session===sid,settings:r?{ring:r.ring,lock:r.lock,message:r.message,grants:r.grants.filter(g=>peer(u,db.users[g.id])),audit:r.audit||[]}:null,targets});
 });
 app.post('/api/recovery2140/config',requireAuth,limit,(req,res)=>{
  const u=req.user,b=req.body||{};
  if(b.enabled===false){delete u.recovery2140;fixes.delete(u.id);save();return res.json({ok:true});}
  if(!enabled())return res.status(503).json({error:'Recupero Zyro non ancora disponibile.'});
  if(!safe(u)||!pilotOwner(u)||b.enabled!==true||b.consent!==true||!password(req,res))return res.headersSent?undefined:res.status(403).json({error:'Consenso e abbonamento necessari.'});
  const sid=sessionKey(req),entries=fcmEntriesFor(u.id).filter(e=>e.session===sid);
  if(entries.length!==1)return res.status(409).json({error:'Configura il recupero sul telefono Android registrato.'});
  if(typeof b.ring!=='boolean'||typeof b.lock!=='boolean'||typeof b.message!=='string'||b.message.length>160||!Array.isArray(b.grants)||b.grants.length>30)return res.status(400).json({error:'Configurazione non valida.'});
  const ids=new Set();
  for(const g of b.grants){if(!g||typeof g.id!=='string'||ids.has(g.id)||!peer(u,db.users[g.id])||!['location','ring','lock'].every(k=>typeof g[k]==='boolean')||(g.ring&&!b.ring)||(g.lock&&!b.lock))return res.status(400).json({error:'Autorizzazioni non valide.'});ids.add(g.id);}
  u.recovery2140={session:sid,tokenHash:hash(entries[0].token),ring:b.ring,lock:b.lock,message:b.message.trim(),grants:b.grants.map(({id,location,ring,lock})=>({id,location,ring,lock})),audit:record(u)?.audit||[],lastAt:0};
  fixes.delete(u.id);save();res.json({ok:true});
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
