// Separate technical assistance, with server-side ownership and staff authorization.
export const RECEIPT='Grazie per aver contattato l’Assistenza prioritaria Zyro 360. Abbiamo ricevuto la tua segnalazione e la esamineremo con attenzione. Ti informeremo tramite l’app non appena avremo un aggiornamento. Grazie per la collaborazione!';
export function installPrioritySupport({app,getDb,requireAuth,requireAdmin,limit,now,token,save,recordAction,notify,staffIdentity=u=>({id:u.id,name:u.name,email:u.email})}){
 const categories=['SOS','Pick Pocket','GPS e mappa','Chat e chiamate','Account e abbonamento','Altro'];
 const all=()=>getDb().supportTickets ||= [];
 const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
 const visible=(t,staff=false)=>({id:t.id,at:t.at,category:t.category,message:t.message,status:t.status,updatedAt:t.updatedAt,replies:(t.replies||[]).map(m=>({id:m.id,body:m.body,at:m.at,seenAt:m.seenAt||null})),...(staff?{sender:staffIdentity(getDb().users[t.userId])}:{})});
 const send=(res,data)=>res.set('Cache-Control','no-store').json(data);
 const own=(req)=>all().find(t=>t.id===req.body?.ticketId&&t.userId===req.user.id);
 app.get('/api/support/mine',requireAuth,(req,res)=>send(res,{tickets:all().filter(t=>t.userId===req.user.id).map(t=>visible(t)).reverse()}));
 app.post('/api/support/create',requireAuth,limit,(req,res)=>{
  const category=req.body?.category,message=text(req.body?.message,2000),requestId=text(req.body?.requestId,80);
  if(!categories.includes(category)||message.length<10||!requestId)return res.status(400).json({error:'Scegli una categoria e scrivi almeno 10 caratteri.'});
  const mine=all().filter(t=>t.userId===req.user.id),previous=mine.find(t=>t.requestId===requestId);
  if(previous)return send(res,{ok:true,ticket:visible(previous),message:RECEIPT});
  if(mine.filter(t=>t.at>now()-86400000).length>=5||mine.filter(t=>t.status!=='closed').length>=10)return res.status(429).json({error:'Hai raggiunto il limite di richieste. Attendi una risposta alle pratiche aperte.'});
  const t={id:token(12),userId:req.user.id,requestId,category,message,at:now(),updatedAt:now(),status:'open',replies:[]};
  all().push(t);save();notify(null,'support-new');return send(res,{ok:true,ticket:visible(t),message:RECEIPT});
 });
 app.get('/api/admin/support',requireAuth,requireAdmin,(req,res)=>{
  const tickets=all().filter(t=>getDb().users[t.userId]).slice().sort((a,b)=>b.updatedAt-a.updatedAt);
  send(res,{pending:tickets.filter(t=>t.status!=='closed').length,archived:tickets.filter(t=>t.status==='closed').length,tickets:tickets.map(t=>visible(t,true))});
 });
 app.post('/api/admin/support/review',requireAuth,requireAdmin,limit,(req,res)=>{
  const t=all().find(t=>t.id===req.body?.ticketId);
  if(!t||!getDb().users[t.userId])return res.status(404).json({error:'Pratica non disponibile.'});
  if(t.status==='closed')return res.status(409).json({error:'Pratica già conclusa.'});
  t.status='in_review';t.updatedAt=now();recordAction('support-review',req.user.id,t.userId,t.id);save();notify(null,'support-new');send(res,{ok:true});
 });
 app.post('/api/admin/support/reply',requireAuth,requireAdmin,limit,(req,res)=>{
  const t=all().find(t=>t.id===req.body?.ticketId),body=text(req.body?.body,2000),requestId=text(req.body?.requestId,80);
  if(!t||!getDb().users[t.userId])return res.status(404).json({error:'Pratica non disponibile.'});
  if(body.length<3||!requestId||typeof req.body?.close!=='boolean')return res.status(400).json({error:'Scrivi una risposta di almeno 3 caratteri.'});
  if(t.replies.some(m=>m.requestId===requestId&&m.by===req.user.id))return send(res,{ok:true});
  if(t.status==='closed'||t.replies.length>=100)return res.status(409).json({error:'Pratica conclusa o limite di risposte raggiunto.'});
  t.replies.push({id:token(12),by:req.user.id,requestId,body,at:now(),seenAt:null});
  t.status=req.body.close?'closed':'answered';t.updatedAt=now();
  recordAction('support-reply',req.user.id,t.userId,t.id);save();notify(t.userId,'support-message');notify(null,'support-new');send(res,{ok:true});
 });
 app.post('/api/support/read',requireAuth,limit,(req,res)=>{
  const t=own(req),m=t?.replies.find(m=>m.id===req.body?.messageId);
  if(!m)return res.status(404).json({error:'Messaggio non disponibile.'});
  if(!m.seenAt){m.seenAt=now();save();}send(res,{ok:true});
 });
}
