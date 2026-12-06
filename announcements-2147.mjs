// Creator-only maintenance announcements, stored with per-account read receipts.
export function installAnnouncements2147(app,d){
 const {db,requireAuth,requireOwner,limit,verifyPassword,now,token,save,notify,audit}=d;
 const notices=()=>db.announcements2147??=[];
 const visible=u=>notices().filter(n=>n.expires>now()&&!n.withdrawn&&!((u.announcementRead2147||[]).includes(n.id))).slice(0,20).map(({id,title,body,at,expires})=>({id,title,body,at,expires}));
 app.get('/api/announcements2147',requireAuth,(req,res)=>{res.set('Cache-Control','no-store');res.json({ok:true,notices:visible(req.user)});});
 app.post('/api/announcements2147/read',requireAuth,limit,(req,res)=>{
  const id=req.body?.id;if(typeof id!=='string'||!notices().some(n=>n.id===id))return res.status(404).json({error:'Avviso non disponibile.'});
  const u=req.user;u.announcementRead2147=[...new Set([...(u.announcementRead2147||[]).filter(x=>notices().some(n=>n.id===x)),id])].slice(-50);save();res.json({ok:true});
 });
 app.post('/api/announcements2147/publish',requireAuth,requireOwner,limit,async(req,res)=>{
  const {title,body,password,days=7}=req.body||{};
  if(typeof title!=='string'||!title.trim()||title.length>90||typeof body!=='string'||!body.trim()||body.length>1200||![1,3,7,30].includes(days))return res.status(400).json({error:'Titolo, messaggio o durata non validi.'});
  let verified=false;try{verified=typeof password==='string'&&password.length<=256&&verifyPassword(password,req.user);}catch{}
  if(!verified)return res.status(403).json({error:'Conferma la password del Creator.'});
  if(notices().some(n=>now()-n.at<60000))return res.status(429).json({error:'Attendi un minuto prima di pubblicare un altro avviso.'});
  const live=notices().filter(n=>n.expires>now()&&!n.withdrawn);
  if(live.length>=20)return res.status(409).json({error:'Troppi avvisi attivi.'});
  const n={id:token(16),title:title.trim(),body:body.trim(),at:now(),expires:now()+days*86400000};
  db.announcements2147=[n,...live];audit?.('announcement-publish',req.user.id,'all',n.id);save();
  const ids=Object.values(db.users).filter(u=>u&&!u.bannedAt).map(u=>u.id);
  // Persist first; an unavailable push provider must not lose the Home notice.
  let attempted=0,accepted=0;
  try{for(let i=0;i<ids.length;i+=100){const r=await notify(ids.slice(i,i+100),n.title,'Nuovo avviso ufficiale Zyro 360. Apri la Home per leggerlo.');attempted+=Number(r?.attempted)||0;accepted+=Number(r?.accepted)||0;}}catch{}
  res.json({ok:true,id:n.id,accounts:ids.length,attempted,accepted});
 });
}
